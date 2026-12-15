#!/usr/bin/env python3
"""Build small, content-addressed, game-specific mobile player pools."""
from __future__ import annotations
import gzip
import hashlib
import json
import re
import shutil
import unicodedata
from pathlib import Path
from typing import Any

ROOT = Path("public/data/player-shards")
OUT = Path("public/data/game-pools")
SOURCE = "OpenFootballBase-Data"
POOL_SPECS = {
    "undercard": {"filename": "undercard", "limit": 1800, "needs_spells": False},
    "mysteryPlayer": {"filename": "mystery-player", "limit": 1800, "needs_spells": True},
    "teammateBridge": {"filename": "teammate-bridge", "limit": 2400, "needs_spells": True},
}


def norm(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()

ENGLISH_CLUB_MARKERS = tuple(norm(value) for value in [
    "Arsenal", "Aston Villa", "Barnsley", "Birmingham City", "Blackburn Rovers", "Blackpool",
    "Bolton Wanderers", "Bournemouth", "Brighton", "Brentford", "Burnley", "Cardiff City",
    "Charlton Athletic", "Chelsea", "Coventry City", "Crystal Palace", "Derby County", "Everton",
    "Fulham", "Huddersfield Town", "Hull City", "Ipswich Town", "Leeds United", "Leicester City",
    "Liverpool", "Luton Town", "Manchester City", "Manchester United", "Middlesbrough",
    "Newcastle United", "Norwich City", "Nottingham Forest", "Portsmouth", "QPR", "Reading",
    "Sheffield United", "Sheffield Wednesday", "Southampton", "Stoke City", "Sunderland",
    "Swansea City", "Tottenham", "Watford", "West Bromwich", "West Ham", "Wigan Athletic",
    "Wolves", "Bristol City", "Bristol Rovers", "Doncaster Rovers", "Exeter City", "Grimsby Town",
    "Lincoln City", "Mansfield Town", "Millwall", "Northampton Town", "Notts County", "Oxford United",
    "Peterborough United", "Plymouth Argyle", "Port Vale", "Rotherham United", "Stockport County",
    "Walsall", "Wycombe Wanderers",
])
MAJOR_INTERNATIONAL_CLUB_MARKERS = tuple(norm(value) for value in [
    "Real Madrid", "Barcelona", "Bayern Munich", "Paris Saint-Germain", "Juventus", "Inter Milan",
    "AC Milan", "Atletico Madrid", "Borussia Dortmund", "Ajax", "Benfica", "Porto", "Sporting CP",
    "Napoli", "Roma", "PSV", "Feyenoord",
])


def player_region(player: dict[str, Any]) -> str | None:
    clubs = [player.get("currentClub")]
    clubs.extend(player.get("clubs") if isinstance(player.get("clubs"), list) else [])
    spells = player.get("spells") if isinstance(player.get("spells"), list) else []
    clubs.extend(spell.get("club") for spell in spells if isinstance(spell, dict))
    keys = [norm(club) for club in clubs if club]
    country = norm(player.get("currentCountry"))
    league = norm(player.get("currentLeague"))
    english_league = league.startswith("efl") or league.startswith("english") or league in {
        "premierleague", "championship", "leagueone", "leaguetwo", "nationalleague"
    }
    if country in {"england", "angleterre"} or english_league or any(
        marker in club for club in keys for marker in ENGLISH_CLUB_MARKERS
    ):
        return "ENGLISH"
    if any(marker in club for club in keys for marker in MAJOR_INTERNATIONAL_CLUB_MARKERS):
        return "INTERNATIONAL"
    return None


def digest(value: str, length: int = 24) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:length]


def canonical_identity(player: dict[str, Any]) -> tuple[str, str]:
    shared = str(player.get("canonicalId") or "")
    confidence = str(player.get("identityConfidence") or "")
    if re.fullmatch(r"wikidata:Q[1-9][0-9]*", shared):
        return shared, "verified_external_id"
    if shared.startswith("unresolved:name:") and confidence == "ambiguous_name_only":
        return shared, "ambiguous_name_only"
    legacy = str(player.get("id") or "")
    if re.fullmatch(r"Q[1-9][0-9]*", legacy):
        return "wikidata:" + legacy, "verified_external_id"
    spells = player.get("spells") if isinstance(player.get("spells"), list) else []
    ordered = sorted(spells, key=lambda s: (s.get("startYear") or 9999, s.get("seq") or 0))
    first = ordered[0] if ordered else {}
    basis = "|".join([
        norm(player.get("name")),
        norm(player.get("careerSourceTitle")),
        str(player.get("birthDate") or ""),
        norm(player.get("nationality")),
        str(player.get("firstYear") or ""),
        str(first.get("clubQid") or norm(first.get("club"))),
    ])
    confidence = "provisional_composite" if player.get("careerSourceTitle") or player.get("birthDate") else "ambiguous_name_only"
    return "provisional:" + digest(basis), confidence


def build_identity_map(players: list[dict[str, Any]]) -> dict[str, tuple[str, str]]:
    candidates: dict[str, list[tuple[str, str]]] = {}
    for player in players:
        legacy = str(player.get("id") or "")
        canonical, confidence = canonical_identity(player)
        candidates.setdefault(canonical, []).append((legacy, confidence))
    result: dict[str, tuple[str, str]] = {}
    for canonical, rows in candidates.items():
        for legacy, confidence in rows:
            if len(rows) > 1:
                result[legacy] = (canonical + ":" + digest(legacy, 12), "ambiguous_collision")
            else:
                result[legacy] = (canonical, confidence)
    return result


def compact_player(player: dict[str, Any], release: str, identity: tuple[str, str], include_spells: bool, region: str) -> dict[str, Any]:
    canonical_id, confidence = identity
    legacy_id = str(player.get("id") or "")
    alias_values = {str(v).strip() for v in (player.get("name"), player.get("fullName")) if str(v or "").strip()}
    for alias in player.get("aliases", []) if isinstance(player.get("aliases"), list) else []:
        value = alias.get("title") if isinstance(alias, dict) else alias
        if str(value or "").strip():
            alias_values.add(str(value).strip())
    aliases = sorted(alias_values, key=lambda value: (norm(value), value))
    spells = []
    if include_spells:
        raw_spells = player.get("spells") if isinstance(player.get("spells"), list) else []
        for spell in raw_spells:
            if not isinstance(spell, dict):
                continue
            club = str(spell.get("club") or "")
            club_qid = str(spell.get("clubQid") or "")
            club_id = str(spell.get("clubId") or ("wikidata:" + club_qid if re.fullmatch(r"Q[1-9][0-9]*", club_qid) else "provisional:club:" + digest(norm(spell.get("clubLink") or club), 24)))
            seq = spell.get("seq")
            start = spell.get("startYear")
            end = spell.get("endYear")
            spell_id = "spell:" + digest("|".join([canonical_id, club_id, str(start or ""), str(end or ""), str(seq or "")]))
            spells.append({
                "spellId": spell_id,
                "clubId": club_id,
                "seq": seq,
                "club": club,
                "clubQid": club_qid,
                "startYear": start,
                "endYear": end,
                "loan": bool(spell.get("loan")),
            })
    return {
        "id": canonical_id,
        "canonicalId": canonical_id,
        "legacyId": legacy_id,
        "identityConfidence": confidence,
        "identityCollision": bool(player.get("identityCollision")),
        "sourceIds": [{"source": SOURCE, "id": legacy_id, "release": release}],
        "aliases": aliases,
        "name": str(player.get("name") or ""),
        "fullName": str(player.get("fullName") or player.get("name") or ""),
        "nationality": str(player.get("nationality") or ""),
        "position": str(player.get("position") or ""),
        "region": region,
        "clubs": list(dict.fromkeys(str(v) for v in player.get("clubs", []) if v)),
        "spells": spells,
        "currentClub": str(player.get("currentClub") or ""),
        "leagueAppearances": player.get("leagueAppearances"),
        "leagueAppearanceRows": int(player.get("leagueAppearanceRows") or 0),
        "leagueGoals": player.get("leagueGoals"),
        "firstYear": player.get("firstYear"),
        "lastYear": player.get("lastYear"),
        "sourceRelease": release,
    }


def main() -> None:
    manifest_path = ROOT / "manifest.json"
    if not manifest_path.exists():
        raise SystemExit("Raw player shard manifest is missing; run build_player_shards.py first.")
    source_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    release = str(source_manifest.get("sourceRelease") or "")
    shards = source_manifest.get("shards") or []
    if not release or len(shards) < 32:
        raise SystemExit("Raw player shard manifest is incomplete.")
    all_rows: list[dict[str, Any]] = []
    for entry in shards:
        payload = json.loads((ROOT / entry["file"]).read_text(encoding="utf-8"))
        if payload.get("source") != SOURCE or payload.get("releaseTag") != release:
            raise SystemExit("A player shard does not match the verified manifest release.")
        rows = payload.get("players")
        if not isinstance(rows, list) or len(rows) != int(entry["count"]):
            raise SystemExit("A player shard row count does not match its manifest.")
        all_rows.extend(rows)
    if len(all_rows) != int(source_manifest.get("playerCount") or 0):
        raise SystemExit("Combined player count does not match the raw shard manifest.")

    identities = build_identity_map(all_rows)
    eligible = {
        "undercard": [p for p in all_rows if not p.get("identityCollision") and int(p.get("leagueAppearanceRows") or 0) > 0 and p.get("leagueAppearances") is not None and player_region(p)],
        "mysteryPlayer": [p for p in all_rows if not p.get("identityCollision") and p.get("name") and p.get("nationality") and p.get("position") and len(p.get("spells") or []) >= 2 and player_region(p)],
        "teammateBridge": [p for p in all_rows if not p.get("identityCollision") and p.get("name") and len(p.get("spells") or []) >= 2 and player_region(p)],
    }

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("players-*.json"):
        old.unlink()
    pools: dict[str, dict[str, Any]] = {}
    for pool_name, spec in POOL_SPECS.items():
        candidates = eligible[pool_name]
        english_candidates = [p for p in candidates if player_region(p) == "ENGLISH"]
        international_candidates = [p for p in candidates if player_region(p) == "INTERNATIONAL"]
        english_limit = round(spec["limit"] * 0.9)
        international_limit = spec["limit"] - english_limit
        if len(english_candidates) < english_limit or len(international_candidates) < international_limit:
            raise SystemExit(
                f"Not enough eligible 90/10 {pool_name} players: "
                f"English {len(english_candidates)}/{english_limit}; "
                f"major international {len(international_candidates)}/{international_limit}"
            )
        ranked_english = sorted(english_candidates, key=lambda p: digest(pool_name + "|ENGLISH|" + str(p.get("id") or ""), 64))
        ranked_international = sorted(international_candidates, key=lambda p: digest(pool_name + "|INTERNATIONAL|" + str(p.get("id") or ""), 64))
        selected = [(p, "ENGLISH") for p in ranked_english[:english_limit]]
        selected.extend((p, "INTERNATIONAL") for p in ranked_international[:international_limit])
        compact = [compact_player(p, release, identities[str(p.get("id") or "")], spec["needs_spells"], region) for p, region in selected]
        compact.sort(key=lambda p: p["canonicalId"])
        ids = [p["canonicalId"] for p in compact]
        if len(ids) != len(set(ids)):
            raise SystemExit(f"{pool_name} contains duplicate canonical player IDs")
        payload = {
            "format": "playground-mobile-game-pool",
            "version": 2,
            "pool": pool_name,
            "source": SOURCE,
            "sourceRelease": release,
            "sourceAssetSha256": source_manifest.get("sourceAssetSha256"),
            "licence": source_manifest.get("licence"),
            "distribution": {"ENGLISH": english_limit, "INTERNATIONAL": international_limit},
            "players": compact,
        }
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        sha = hashlib.sha256(raw).hexdigest()
        filename = "players-" + spec["filename"] + "-" + sha[:16] + ".json"
        (OUT / filename).write_bytes(raw)
        pools[pool_name] = {
            "file": filename,
            "sha256": sha,
            "bytes": len(raw),
            "gzipBytes": len(gzip.compress(raw, compresslevel=9, mtime=0)),
            "count": len(compact),
            "eligibleCount": len(candidates),
            "regionEligibleCounts": {"ENGLISH": len(english_candidates), "INTERNATIONAL": len(international_candidates)},
            "regionCounts": {"ENGLISH": english_limit, "INTERNATIONAL": international_limit},
            "identityConfidenceCounts": {
                key: sum(1 for p in compact if p["identityConfidence"] == key)
                for key in sorted({p["identityConfidence"] for p in compact})
            },
        }

    mobile_manifest = {
        "format": "playground-mobile-game-pool-manifest",
        "version": 2,
        "source": SOURCE,
        "sourceRelease": release,
        "sourceAssetSha256": source_manifest.get("sourceAssetSha256"),
        "licence": source_manifest.get("licence"),
        "rawPlayerCount": len(all_rows),
        "rawShardCount": len(shards),
        "pools": pools,
        "generatedAt": source_manifest.get("generatedAt"),
        "warnings": [
            "Wikidata QIDs are verified external identity keys where present.",
            "Non-QID identities are deterministic provisional composites, not proof of a real-world identity match.",
            "Ambiguous names must remain flagged and must not be silently merged.",
            "Missing statistics remain null; a zero is only meaningful when source coverage exists.",
            "Career relationship links use recorded club-years and do not prove same-match appearances.",
            "Wikipedia-derived records remain CC BY-SA 4.0; Wikidata-derived fields are CC0.",
        ],
    }
    (OUT / "manifest.json").write_text(json.dumps(mobile_manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "rawPlayers": len(all_rows),
        "pools": {key: {"players": value["count"], "eligible": value["eligibleCount"], "bytes": value["bytes"], "file": value["file"]} for key, value in pools.items()},
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
