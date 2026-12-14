#!/usr/bin/env python3
"""Build a compact, content-addressed mobile player pool from verified raw shards."""
from __future__ import annotations
import hashlib
import json
import re
import shutil
import unicodedata
from pathlib import Path
from typing import Any

ROOT = Path("public/data/player-shards")
OUT = Path("public/data/game-pools")
MAX_PLAYERS = 6000
SOURCE = "OpenFootballBase-Data"


def norm(value: Any) -> str:
    text = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def digest(value: str, length: int = 24) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:length]


def canonical_identity(player: dict[str, Any]) -> tuple[str, str]:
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


def compact_player(player: dict[str, Any], release: str) -> dict[str, Any]:
    canonical_id, confidence = canonical_identity(player)
    legacy_id = str(player.get("id") or "")
    aliases = sorted({str(v).strip() for v in (player.get("name"), player.get("fullName")) if str(v or "").strip()})
    spells = []
    raw_spells = player.get("spells") if isinstance(player.get("spells"), list) else []
    for spell in raw_spells:
        club = str(spell.get("club") or "")
        club_qid = str(spell.get("clubQid") or "")
        club_id = "wikidata:" + club_qid if re.fullmatch(r"Q[1-9][0-9]*", club_qid) else "club:" + digest(norm(spell.get("clubLink") or club))
        start = spell.get("startYear")
        end = spell.get("endYear")
        seq = spell.get("seq")
        spell_id = "spell:" + digest("|".join([canonical_id, club_id, str(start or ""), str(end or ""), str(seq or "")]))
        spells.append({
            "spellId": spell_id,
            "clubId": club_id,
            "seq": seq,
            "club": club,
            "clubLink": str(spell.get("clubLink") or ""),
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
        "sourceIds": [{"source": SOURCE, "id": legacy_id, "release": release}],
        "aliases": aliases,
        "name": str(player.get("name") or ""),
        "fullName": str(player.get("fullName") or player.get("name") or ""),
        "nationality": str(player.get("nationality") or ""),
        "position": str(player.get("position") or ""),
        "clubs": list(dict.fromkeys(str(v) for v in player.get("clubs", []) if v)),
        "spells": spells,
        "currentClub": str(player.get("currentClub") or ""),
        "leagueAppearances": player.get("leagueAppearances"),
        "leagueAppearanceRows": int(player.get("leagueAppearanceRows") or 0),
        "leagueGoals": player.get("leagueGoals"),
        "firstYear": player.get("firstYear"),
        "lastYear": player.get("lastYear"),
        "birthDate": str(player.get("birthDate") or ""),
        "caps": player.get("caps"),
        "internationalGoals": player.get("internationalGoals"),
        "careerSourceTitle": str(player.get("careerSourceTitle") or ""),
        "careerSourceRevision": player.get("careerSourceRevision"),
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

    undercard = [p for p in all_rows if int(p.get("leagueAppearanceRows") or 0) > 0 and p.get("leagueAppearances") is not None]
    mystery = [p for p in all_rows if p.get("name") and p.get("nationality") and p.get("position") and len(p.get("spells") or []) >= 2]
    bridge = [p for p in all_rows if p.get("name") and len(p.get("spells") or []) >= 2]
    if min(len(undercard), len(mystery), len(bridge)) < 500:
        raise SystemExit("Not enough eligible players to build all mobile game pools.")

    selected: dict[str, dict[str, Any]] = {}
    def take(pool: list[dict[str, Any]], count: int, label: str) -> None:
        ranked = sorted(pool, key=lambda p: digest(label + "|" + str(p.get("id") or ""), 64))
        for player in ranked[:count]:
            selected[str(player.get("id"))] = player

    take(undercard, 2600, "undercard")
    take(mystery, 2600, "mystery")
    take(bridge, 3200, "bridge")
    if len(selected) < 2500:
        raise SystemExit("The compact game pool is unexpectedly small.")

    compact = [compact_player(player, release) for player in selected.values()]
    compact.sort(key=lambda p: digest("playground-mobile-core-v1|" + p["canonicalId"], 64))
    compact = compact[:MAX_PLAYERS]
    ids = [p["canonicalId"] for p in compact]
    if len(ids) != len(set(ids)):
        # Preserve distinct source rows instead of merging a collision silently.
        seen: set[str] = set()
        for player in compact:
            cid = player["canonicalId"]
            if cid in seen:
                player["canonicalId"] = cid + ":" + digest(player["legacyId"], 12)
                player["id"] = player["canonicalId"]
                player["identityConfidence"] = "ambiguous_collision"
            seen.add(player["canonicalId"])
        ids = [p["canonicalId"] for p in compact]
        if len(ids) != len(set(ids)):
            raise SystemExit("Canonical player ID collision could not be resolved.")

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("players-core-*.json"):
        old.unlink()
    payload = {
        "format": "playground-mobile-game-pool",
        "version": 1,
        "source": SOURCE,
        "sourceRelease": release,
        "sourceAssetSha256": source_manifest.get("sourceAssetSha256"),
        "licence": source_manifest.get("licence"),
        "players": compact,
    }
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    sha = hashlib.sha256(raw).hexdigest()
    filename = "players-core-" + sha[:16] + ".json"
    (OUT / filename).write_bytes(raw)
    mobile_manifest = {
        "format": "playground-mobile-game-pool-manifest",
        "version": 1,
        "source": SOURCE,
        "sourceRelease": release,
        "sourceAssetSha256": source_manifest.get("sourceAssetSha256"),
        "licence": source_manifest.get("licence"),
        "playersFile": filename,
        "playersSha256": sha,
        "playersBytes": len(raw),
        "playersCount": len(compact),
        "rawPlayerCount": len(all_rows),
        "rawShardCount": len(shards),
        "eligibleCounts": {"undercard": len(undercard), "mystery": len(mystery), "bridge": len(bridge)},
        "identityConfidenceCounts": {
            key: sum(1 for p in compact if p["identityConfidence"] == key)
            for key in sorted({p["identityConfidence"] for p in compact})
        },
        "generatedAt": source_manifest.get("generatedAt"),
        "warnings": [
            "Wikidata QIDs are used as verified external identity keys where present.",
            "Non-QID identities are deterministic provisional composites, not proof of a real-world identity match.",
            "Ambiguous names must remain flagged and must not be silently merged.",
            "Missing statistics remain null; a zero is only meaningful when source coverage exists.",
            "Wikipedia-derived records remain CC BY-SA 4.0; Wikidata-derived fields are CC0.",
        ],
    }
    (OUT / "manifest.json").write_text(json.dumps(mobile_manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"players":len(compact),"bytes":len(raw),"file":filename,"eligible":mobile_manifest["eligibleCounts"],"identities":mobile_manifest["identityConfidenceCounts"]},ensure_ascii=False))


if __name__ == "__main__":
    main()
