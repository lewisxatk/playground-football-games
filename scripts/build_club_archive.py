#!/usr/bin/env python3
"""Build a canonical club archive and competition history from OpenFootballBase."""
from __future__ import annotations
import hashlib
import json
import re
import tempfile
import unicodedata
from pathlib import Path

from build_player_shards import (
    RELEASES_API, request_json, download_verified, extract_release_tables
)

CACHE = Path(".cache/openfootballbase-data.tar.gz")
OUT = Path("public/data/football-knowledge")
USER_AGENT = "PLAYGROUND-Football-Knowledge/1.0"

def norm(value):
    text = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()

def main():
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

    with tempfile.TemporaryDirectory(prefix="playground-clubs-") as temp:
        upstream, files = extract_release_tables(CACHE, Path(temp))
        import duckdb
        con = duckdb.connect(":memory:")
        con.execute("SET threads=1")
        for name in ("club", "competition", "competition_club", "winner"):
            path = str(files[name]).replace("'", "''")
            con.execute(f"CREATE VIEW {name} AS SELECT * FROM read_parquet('{path}')")
        winner_rows = con.execute("""
          SELECT winner_qid, competition, season_start, winner_name, club
          FROM winner ORDER BY season_start DESC, competition, winner_name
        """).fetchall()
        winner_columns = [item[0] for item in con.description]
        winners_by_qid = {}
        winners_by_title = {}
        for raw_winner in winner_rows:
            winner = dict(zip(winner_columns, raw_winner))
            record = {
                "competition": str(winner.get("competition") or ""),
                "seasonStart": int(winner["season_start"]) if winner.get("season_start") is not None else None,
                "winnerName": str(winner.get("winner_name") or ""),
                "clubWikipediaTitle": str(winner.get("club") or "")
            }
            qid_key = str(winner.get("winner_qid") or "").strip()
            title_key = str(winner.get("club") or "").strip()
            if qid_key:
                winners_by_qid.setdefault(qid_key, []).append(record)
            if title_key:
                winners_by_title.setdefault(title_key, []).append(record)

        rows = con.execute("""
          SELECT
            c.wikidata_qid, c.wikipedia_title, c.name_en, c.name_fr, c.name_local, c.nickname,
            c.country_code, c.country_iso, c.country, c.city, c.stadium, c.stadium_capacity,
            c.division, c.league, c.founded,
            to_json(list(struct_pack(
              code:=co.code, name:=co.name_en, countryCode:=co.country_code,
              level:=co.level, season:=cc.season
            ) ORDER BY cc.season DESC, co.code)) AS history_json
          FROM club c
          JOIN competition_club cc ON cc.club=c.wikipedia_title
          JOIN competition co ON co.code=cc.competition
          WHERE (
            ((co.country_code='ENG' OR co.code LIKE 'ENG-%') AND co.level BETWEEN 1 AND 4)
            OR (co.country_code IN ('ESP','ITA','DEU','FRA') AND co.level=1)
            OR co.code='UEFA-CL'
          )
          GROUP BY c.wikidata_qid, c.wikipedia_title, c.name_en, c.name_fr, c.name_local, c.nickname,
            c.country_code, c.country_iso, c.country, c.city, c.stadium, c.stadium_capacity,
            c.division, c.league, c.founded
          ORDER BY c.name_en, c.wikipedia_title
        """).fetchall()
        columns = [item[0] for item in con.description]
        records = []
        seen = set()
        for raw in rows:
            row = dict(zip(columns, raw))
            qid = str(row.get("wikidata_qid") or "").strip()
            title = str(row.get("wikipedia_title") or "").strip()
            name = str(row.get("name_en") or row.get("name_local") or title).strip()
            if not name:
                continue
            if qid and re.fullmatch(r"Q[1-9][0-9]*", qid):
                canonical = "wikidata:" + qid
                confidence = "verified_external_id"
            else:
                basis = norm(title or name)
                canonical = "provisional:club:" + hashlib.sha256(basis.encode("utf-8")).hexdigest()[:24]
                confidence = "provisional_composite"
            if canonical in seen:
                raise RuntimeError("Duplicate canonical club ID in archive: " + canonical)
            seen.add(canonical)
            aliases = []
            for value in (name, row.get("name_fr"), row.get("name_local"), row.get("nickname"), title):
                text = str(value or "").strip()
                if text and text not in aliases:
                    aliases.append(text)
            history = json.loads(row.get("history_json") or "[]")
            capacity = row.get("stadium_capacity")
            if capacity is not None:
                capacity = float(capacity)
                capacity = int(capacity) if capacity.is_integer() else capacity
            records.append({
                "id": canonical,
                "canonicalId": canonical,
                "wikidataQid": qid or None,
                "identityConfidence": confidence,
                "sourceIds": ([{"source":"Wikidata","id":qid}] if qid else []) + ([{"source":"OpenFootballBase-Data","id":title}] if title else []),
                "name": name,
                "nameFrench": str(row.get("name_fr") or ""),
                "aliases": aliases,
                "wikipediaTitle": title or None,
                "countryCode": str(row.get("country_code") or ""),
                "countryIso": str(row.get("country_iso") or ""),
                "country": str(row.get("country") or ""),
                "city": str(row.get("city") or ""),
                "stadium": str(row.get("stadium") or ""),
                "stadiumCapacity": capacity,
                "currentDivision": row.get("division"),
                "currentLeague": str(row.get("league") or ""),
                "founded": str(row.get("founded") or ""),
                "competitionHistory": history,
                "clubHonours": winners_by_qid.get(qid, winners_by_title.get(title, []))
            })
        con.close()

    if len(records) < 200:
        raise RuntimeError(f"Club archive unexpectedly small ({len(records)}); refusing to publish.")
    OUT.mkdir(parents=True, exist_ok=True)
    payload = {
        "format":"playground-club-archive",
        "version":1,
        "source":"OpenFootballBase-Data",
        "sourceRelease":release.get("tag_name"),
        "sourceReleaseUrl":release.get("html_url"),
        "sourceAssetSha256":expected,
        "dataLicence":"Mixed: CC BY-SA 4.0 for Wikipedia-derived fields; CC0 for Wikidata-derived fields",
        "fieldLicences":{
            "wikidataQid":"CC0",
            "name":"CC0 when directly from a Wikidata label; otherwise source-linked field provenance applies",
            "wikipediaTitle":"CC BY-SA 4.0 where derived from Wikipedia",
            "aliases":"Mixed; retain source attribution and QID/source links",
            "competitionHistory":"CC BY-SA 4.0 for Wikipedia-derived participation; CC0 for Wikidata-derived competition metadata",
            "clubHonours":"Club-level competition winner records; do not translate these into individual player medals"
        },
        "scope":"English competitions levels 1-4, Spanish/Italian/German/French first divisions, UEFA Champions League participation and club competition winners",
        "warnings":[
            "Club participation records are season/competition facts; current league metadata is not historical league membership.",
            "Name aliases are attached to a QID-backed club identity where available; provisional records are not asserted to be the same legal or sporting entity.",
            "Club crests and photo/logo URLs are deliberately excluded because individual image rights vary."
        ],
        "clubs":records
    }
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    target = OUT / "clubs.json"
    target.write_bytes(data)
    manifest = {
        "format":"playground-football-knowledge-manifest",
        "version":1,
        "source":"OpenFootballBase-Data",
        "sourceRelease":release.get("tag_name"),
        "sourceReleaseUrl":release.get("html_url"),
        "sourceAssetSha256":expected,
        "generatedAt":release.get("published_at") or release.get("created_at"),
        "clubCount":len(records),
        "clubsFile":{
            "path":"clubs.json",
            "bytes":len(data),
            "sha256":hashlib.sha256(data).hexdigest()
        },
        "coverage":{
            "englishPyramidLevels":[1,2,3,4],
            "europeanFirstDivisions":["ESP","ITA","DEU","FRA"],
            "continentalCompetitions":["UEFA-CL"]
        }
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"clubCount":len(records),"release":manifest["sourceRelease"],"bytes":len(data),"sha256":manifest["clubsFile"]["sha256"]}))

if __name__ == "__main__":
    main()
