#!/usr/bin/env python3
"""Build a compact, mobile-ready Career File special-player archive.

The expensive Parquet classification runs in GitHub Actions, never in a
player's browser. Output is committed as public/data/career-file-special-pools.json.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import pathlib
import shutil
import tempfile
import urllib.parse
import urllib.request

import duckdb

from build_player_shards import RELEASES_API, request_json, download_verified, extract_release_tables

CACHE = pathlib.Path(".cache/openfootballbase-data.tar.gz")

DATA_SITE = "https://florentfougeres.github.io/OpenFootballBase/"
MANIFEST_URL = urllib.parse.urljoin(DATA_SITE, "data/manifest.json")
RELEASE_API = "https://api.github.com/repos/florentfougeres/OpenFootballBase-Data/releases/latest"
TABLES = ("career", "club", "competition_club", "competition", "player_profile", "birth", "national")
POOL_LIMIT = 300
USER_AGENT = "PLAYGROUND-CareerFile-PoolBuilder/1.0"


def request(url: str, token: str | None = None):
    headers = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    if token:
        headers["Authorization"] = "Bearer " + token
    return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=180)


def download(url: str, destination: pathlib.Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    with request(url) as response, destination.open("wb") as output:
        shutil.copyfileobj(response, output, length=1024 * 1024)


def rows_as_dicts(cursor):
    columns = [item[0] for item in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def safe_int(value):
    if value is None:
        return None
    try:
        return int(value)
    except (TypeError, ValueError, OverflowError):
        return None


def safe_float(value):
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError, OverflowError):
        return None


def safe_text(value):
    return "" if value is None else str(value)


def season_years(start, end):
    if start is not None and end is not None:
        return str(start) if start == end else f"{start}–{end}"
    if start is not None:
        return f"{start}–"
    if end is not None:
        return f"–{end}"
    return ""


def in_query(connection, sql_prefix: str, ids: list[str]):
    if not ids:
        return []
    marks = ",".join("?" for _ in ids)
    return rows_as_dicts(connection.execute(sql_prefix.format(marks=marks), ids))


def main() -> None:
    release = request_json(RELEASES_API)
    asset = next((item for item in release.get("assets", []) if item.get("name") == "openfootballbase-data.tar.gz"), None)
    if asset is None:
        raise RuntimeError("Latest upstream release has no expected data archive.")
    digest = str(asset.get("digest") or "")
    if not digest.startswith("sha256:"):
        raise RuntimeError("Latest upstream release does not publish a SHA-256 checksum.")
    expected = digest.split(":", 1)[1]
    if not CACHE.exists() or hashlib.sha256(CACHE.read_bytes()).hexdigest().lower() != expected.lower():
        download_verified(asset["browser_download_url"], CACHE, expected)

    with tempfile.TemporaryDirectory(prefix="playground-career-pools-") as temp:
        manifest, extracted = extract_release_tables(CACHE, pathlib.Path(temp))
        player_manifest_path = pathlib.Path("public/data/player-shards/manifest.json")
        if player_manifest_path.exists():
            player_manifest = json.loads(player_manifest_path.read_text(encoding="utf-8"))
            if player_manifest.get("sourceRelease") != release.get("tag_name"):
                raise RuntimeError("Career File pools and player shards must use the same upstream release.")
        connection = duckdb.connect(database=":memory:")
        connection.execute("SET threads=4")
        for table in TABLES:
            path = extracted.get(table)
            if path is None:
                raise RuntimeError("Pinned upstream archive is missing table: " + table)
            literal = str(path).replace("'", "''")
            connection.execute(f"CREATE VIEW {table} AS SELECT * FROM read_parquet('{literal}')")

        candidate_sql = """
        WITH evidence AS (
          SELECT cr.player_qid, comp.country_code, comp.level
          FROM career cr
          JOIN club c ON (
            (coalesce(trim(cr.club_qid),'')<>'' AND c.wikidata_qid=cr.club_qid)
            OR (coalesce(trim(cr.club_qid),'')='' AND lower(trim(c.wikipedia_title))=lower(trim(cr.club_link)))
          )
          JOIN competition_club cc ON cc.club=c.wikipedia_title
          JOIN competition comp ON comp.code=cc.competition
          WHERE coalesce(trim(cr.player_qid),'')<>''
            AND cr.start_year IS NOT NULL AND cr.end_year IS NOT NULL
            AND comp.level BETWEEN 1 AND 4
            AND try_cast(substr(cc.season,1,4) AS INTEGER) BETWEEN cr.start_year-1 AND cr.end_year
        ), flags AS (
          SELECT player_qid,
            BOOL_OR(country_code='ENG' AND level=1) AS has_pl,
            BOOL_OR(country_code='ENG' AND level BETWEEN 2 AND 4) AS has_efl,
            BOOL_OR(country_code<>'ENG' AND level=1) AS has_non_english
          FROM evidence GROUP BY player_qid
        ), career_totals AS (
          SELECT player_qid, any_value(player) AS name,
            SUM(apps) AS appearances,
            SUM(goals) AS goals,
            COUNT(DISTINCT club_name) AS clubs
          FROM career
          WHERE coalesce(trim(player_qid),'')<>''
          GROUP BY player_qid
          HAVING SUM(apps)>=20
            AND length(trim(any_value(player)))>1
            AND lower(trim(any_value(player))) NOT IN ('unknown','unknown player','unnamed','unnamed player','n/a','tbd')
        ), categorized AS (
          SELECT totals.*, flags.has_pl, flags.has_efl, flags.has_non_english,
            CASE WHEN flags.has_efl AND NOT flags.has_pl THEN 'EFL' ELSE 'WORLD' END AS category
          FROM career_totals totals
          JOIN flags ON flags.player_qid=totals.player_qid
          WHERE (flags.has_efl AND NOT flags.has_pl)
             OR (flags.has_non_english AND NOT flags.has_pl AND NOT flags.has_efl)
        ), ranked AS (
          SELECT *, ROW_NUMBER() OVER (
            PARTITION BY category ORDER BY appearances DESC, clubs DESC, player_qid
          ) AS pool_rank
          FROM categorized
        )
        SELECT player_qid, category, name, appearances, goals, clubs,
          has_pl, has_efl, has_non_english
        FROM ranked WHERE pool_rank<=?
        ORDER BY category, pool_rank
        """
        candidate_rows = rows_as_dicts(connection.execute(candidate_sql, [POOL_LIMIT]))
        efl_candidates = [row for row in candidate_rows if row["category"] == "EFL"]
        world_candidates = [row for row in candidate_rows if row["category"] == "WORLD"]
        print(f"Verified historical candidates: EFL={len(efl_candidates)}, world={len(world_candidates)}")
        if not efl_candidates or not world_candidates:
            raise RuntimeError("The source returned an empty EFL or world pool; refusing to publish an unusable archive.")

        ids = [str(row["player_qid"]) for row in candidate_rows]
        career_rows = in_query(
            connection,
            "SELECT player_qid,player,seq,club_name,start_year,end_year,club_link,club_qid,loan,apps,goals,source_title,source_revid "
            "FROM career WHERE player_qid IN ({marks}) ORDER BY player_qid,seq",
            ids,
        )
        career_by_id: dict[str, list[dict]] = {}
        for row in career_rows:
            career_by_id.setdefault(str(row["player_qid"]), []).append(row)

        profiles = in_query(
            connection,
            "SELECT player_qid,any_value(full_name) AS full_name,any_value(birth_place) AS birth_place,any_value(height_cm) AS height_cm "
            "FROM player_profile WHERE player_qid IN ({marks}) GROUP BY player_qid",
            ids,
        )
        profile_by_id = {str(row["player_qid"]): row for row in profiles}

        births = in_query(
            connection,
            "SELECT player_qid,any_value(birth_date) AS birth_date,any_value(precision) AS precision "
            "FROM birth WHERE player_qid IN ({marks}) GROUP BY player_qid",
            ids,
        )
        birth_by_id = {str(row["player_qid"]): row for row in births}

        internationals = in_query(
            connection,
            "SELECT player_qid,"
            "SUM(caps) FILTER (WHERE coalesce(trim(team_name),'')<>'' AND NOT regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS caps,"
            "SUM(caps) FILTER (WHERE regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS youth_caps,"
            "SUM(goals) FILTER (WHERE coalesce(trim(team_name),'')<>'' AND NOT regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS international_goals,"
            "SUM(goals) FILTER (WHERE regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS youth_international_goals,"
            "arg_max(team_name,caps) FILTER (WHERE coalesce(trim(team_name),'')<>'' AND NOT regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS senior_team,"
            "list(team_name) FILTER (WHERE coalesce(trim(team_name),'')<>'' AND NOT regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS teams,"
            "list(team_name) FILTER (WHERE regexp_matches(coalesce(team_name,''),'(?i)(^|[^a-z0-9])(u[- ]?(1[0-9]|2[0-3])|under[- ]?(1[0-9]|2[0-3]))([^0-9]|$)')) AS youth_teams "
            "FROM national WHERE player_qid IN ({marks}) GROUP BY player_qid",
            ids,
        )
        international_by_id = {str(row["player_qid"]): row for row in internationals}

        current_club_qids = []
        current_rows: dict[str, dict] = {}
        for player_id, rows in career_by_id.items():
            current = max(
                rows,
                key=lambda row: (safe_int(row.get("end_year")) or safe_int(row.get("start_year")) or 0,
                                 safe_int(row.get("seq")) or 0),
            )
            current_rows[player_id] = current
            qid = safe_text(current.get("club_qid")).strip()
            if qid:
                current_club_qids.append(qid)
        current_club_qids = sorted(set(current_club_qids))
        club_by_qid = {}
        if current_club_qids:
            clubs = in_query(
                connection,
                "SELECT wikidata_qid,any_value(country) AS country,any_value(league) AS league,any_value(division) AS division "
                "FROM club WHERE wikidata_qid IN ({marks}) GROUP BY wikidata_qid",
                current_club_qids,
            )
            club_by_qid = {str(row["wikidata_qid"]): row for row in clubs}

        players_by_category = {"EFL": [], "WORLD": []}
        for candidate in candidate_rows:
            player_id = str(candidate["player_qid"])
            rows = career_by_id.get(player_id, [])
            if not rows:
                continue
            spells = []
            clubs = []
            for index, row in enumerate(rows):
                club_name = safe_text(row.get("club_name")).strip()
                if not club_name:
                    continue
                start_year = safe_int(row.get("start_year"))
                end_year = safe_int(row.get("end_year"))
                spells.append({
                    "seq": safe_int(row.get("seq")) if safe_int(row.get("seq")) is not None else index,
                    "years": season_years(start_year, end_year),
                    "club": club_name,
                    "startYear": start_year,
                    "endYear": end_year,
                    "clubLink": safe_text(row.get("club_link")),
                    "clubQid": safe_text(row.get("club_qid")),
                    "loan": bool(row.get("loan")),
                    "apps": safe_int(row.get("apps")),
                    "goals": safe_int(row.get("goals")),
                    "sourceTitle": safe_text(row.get("source_title")),
                    "sourceRevision": safe_int(row.get("source_revid")),
                })
                if club_name not in clubs:
                    clubs.append(club_name)
            if not spells:
                continue

            current = current_rows.get(player_id, rows[-1])
            current_qid = safe_text(current.get("club_qid")).strip()
            club_info = club_by_qid.get(current_qid, {})
            profile = profile_by_id.get(player_id, {})
            birth = birth_by_id.get(player_id, {})
            international = international_by_id.get(player_id, {})
            teams = [safe_text(team) for team in (international.get("teams") or []) if safe_text(team)]
            source_row = next((row for row in rows if row.get("source_title")), rows[0])
            first_years = [safe_int(row.get("start_year")) for row in rows if safe_int(row.get("start_year")) is not None]
            last_years = [safe_int(row.get("end_year")) for row in rows if safe_int(row.get("end_year")) is not None]

            player = {
                "id": player_id,
                "name": safe_text(candidate.get("name")),
                "fullName": safe_text(profile.get("full_name")) or safe_text(candidate.get("name")),
                "nationality": safe_text(international.get("senior_team")),
                "position": "",
                "clubs": clubs,
                "spells": spells,
                "currentClub": safe_text(current.get("club_name")),
                "appearances": safe_int(candidate.get("appearances")),
                "goals": safe_int(candidate.get("goals")),
                "leagueAppearanceRows": 0,
                "leagueGoalRows": 0,
                "leagueAppearances": 0,
                "leagueGoals": 0,
                "leagueGoalSeasons": 0,
                "leagueAssists": 0,
                "leagueAssistSeasons": 0,
                "seasons": 0,
                "firstYear": min(first_years) if first_years else None,
                "lastYear": max(last_years) if last_years else None,
                "caps": safe_int(international.get("caps")),
                "internationalGoals": safe_int(international.get("international_goals")),
                "youthCaps": safe_int(international.get("youth_caps")),
                "youthInternationalGoals": safe_int(international.get("youth_international_goals")),
                "youthNationalTeams": [safe_text(team) for team in (international.get("youth_teams") or []) if safe_text(team)],
                "nationalRows": len(teams),
                "nationalTeams": teams,
                "birthDate": safe_text(birth.get("birth_date")),
                "birthPrecision": safe_int(birth.get("precision")),
                "birthPlace": safe_text(profile.get("birth_place")),
                "heightCm": safe_float(profile.get("height_cm")),
                "currentCountry": safe_text(club_info.get("country")),
                "currentLeague": safe_text(club_info.get("league")),
                "currentDivision": safe_int(club_info.get("division")),
                "careerSourceTitle": safe_text(source_row.get("source_title")),
                "careerSourceRevision": safe_int(source_row.get("source_revid")),
                "hasEflCareer": bool(candidate.get("has_efl")),
                "hasPremierLeagueCareer": bool(candidate.get("has_pl")),
                "hasNonEnglishCareer": bool(candidate.get("has_non_english")),
            }
            players_by_category[candidate["category"]].append(player)

        payload = {
            "format": "playground-career-file-special-pools",
            "version": 1,
            "meta": {
                "source": "OpenFootballBase-Data",
                "sourceUrl": "https://github.com/florentfougeres/OpenFootballBase-Data",
                "sourceRelease": release.get("tag_name"),
                "sourceAssetSha256": expected,
                "sourceDate": release.get("published_at") or release.get("created_at", ""),
                "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
                "license": "CC BY-SA 4.0",
                "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
                "attribution": "OpenFootballBase-Data; Wikipedia-derived career text under CC BY-SA 4.0; Wikidata-derived fields CC0.",
                "eflCount": len(players_by_category["EFL"]),
                "worldCount": len(players_by_category["WORLD"]),
                "notes": "Career infobox appearances and goals are source-reported and may be incomplete; unavailable season-level statistics are left blank. EFL means English competition tiers 2–4; Premier League tier 1 is excluded.",
            },
            "eflPlayers": players_by_category["EFL"],
            "worldPlayers": players_by_category["WORLD"],
        }

        output = pathlib.Path("public/data/career-file-special-pools.json")
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print("Wrote", output, "bytes", output.stat().st_size, "EFL", payload["meta"]["eflCount"], "world", payload["meta"]["worldCount"])
        if not payload["eflPlayers"] or not payload["worldPlayers"]:
            raise RuntimeError("The generated archive is missing a category; refusing to publish it.")


if __name__ == "__main__":
    main()
