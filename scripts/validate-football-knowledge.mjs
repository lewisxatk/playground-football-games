import { readFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";

const base = new URL("../public/data/football-knowledge/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", base), "utf8"));
assert.equal(manifest.format, "playground-football-knowledge-manifest");
assert.equal(manifest.version, 1);
assert.ok(manifest.sourceRelease && /^[a-f0-9]{64}$/i.test(manifest.sourceAssetSha256));
assert.ok(manifest.clubCount >= 200, "Club archive is below the minimum for its declared coverage scope.");
assert.equal(manifest.clubsFile.path, "clubs.json");
const bytes = await readFile(new URL(manifest.clubsFile.path, base));
assert.equal(bytes.length, manifest.clubsFile.bytes);
assert.equal(createHash("sha256").update(bytes).digest("hex"), manifest.clubsFile.sha256);
const payload = JSON.parse(bytes.toString("utf8"));
assert.equal(payload.format, "playground-club-archive");
assert.equal(payload.version, 1);
assert.equal(payload.sourceRelease, manifest.sourceRelease);
assert.equal(payload.sourceAssetSha256, manifest.sourceAssetSha256);
assert.ok(Array.isArray(payload.clubs) && payload.clubs.length === manifest.clubCount);
const ids = new Set();
const qids = new Set();
for (const club of payload.clubs) {
  assert.ok(club.id && club.canonicalId === club.id && club.name);
  assert.ok(!ids.has(club.id), "duplicate club canonical ID: " + club.id);
  ids.add(club.id);
  assert.ok(["verified_external_id", "provisional_composite"].includes(club.identityConfidence));
  if (club.wikidataQid) {
    assert.match(club.wikidataQid, /^Q[1-9][0-9]*$/);
    assert.equal(club.id, "wikidata:" + club.wikidataQid);
    assert.ok(!qids.has(club.wikidataQid), "duplicate Wikidata club ID");
    qids.add(club.wikidataQid);
  }
  assert.ok(Array.isArray(club.aliases) && club.aliases.includes(club.name));
  assert.ok(Array.isArray(club.competitionHistory));
  assert.ok(Array.isArray(club.clubHonours), "club-level winner records must remain attached to clubs");
  for (const honour of club.clubHonours) {
    assert.ok(honour.competition && Number.isInteger(honour.seasonStart));
    assert.equal(typeof honour.winnerName, "string");
  }
  for (const record of club.competitionHistory) {
    assert.ok(record.code && record.name && record.season);
    assert.ok(Number.isInteger(record.level) || record.level === null);
  }
  assert.ok(!("logoUrl" in club) && !("photoUrl" in club), "image rights metadata must not be bypassed");
}
const english = payload.clubs.filter(club => club.competitionHistory.some(row => row.countryCode === "ENG" || String(row.code ?? "").startsWith("ENG-")));
assert.ok(english.length > 50, "English competition coverage is unexpectedly small: " + english.length);
for (const countryCode of ["ESP", "ITA", "DEU", "FRA"]) {
  const count = payload.clubs.filter(club => club.competitionHistory.some(row => row.countryCode === countryCode && row.level === 1)).length;
  assert.ok(count > 10, countryCode + " first-division coverage is unexpectedly small: " + count);
}
const championsLeagueClubs = payload.clubs.filter(club => club.competitionHistory.some(row => row.code === "UEFA-CL")).length;
assert.ok(championsLeagueClubs > 10, "UEFA Champions League participation coverage is unexpectedly small");
assert.ok(payload.warnings.some(warning => warning.includes("image rights")));
// Validate the shared player shards used by Career File and the compact game pools.
const playerBase = new URL("../public/data/player-shards/", import.meta.url);
const playerIndex = JSON.parse(await readFile(new URL("manifest.json", playerBase), "utf8"));
assert.equal(playerIndex.format, "playground-player-shards-v2");
assert.equal(playerIndex.dataSchemaVersion, 2);
assert.equal(playerIndex.sourceRelease, manifest.sourceRelease);
assert.equal(playerIndex.sourceAssetSha256, manifest.sourceAssetSha256);
assert.ok(playerIndex.playerCount >= 50000);
assert.equal(playerIndex.tableCoverage?.stat_national?.present, true);
assert.equal(playerIndex.tableCoverage?.award?.present, true);
assert.equal(playerIndex.tableCoverage?.transfer?.present, true);
assert.ok(Array.isArray(playerIndex.fieldProvenance?.wikipediaDerived));
const playerIds = new Set();
let seenPlayers = 0;
for (const shard of playerIndex.shards) {
  const raw = await readFile(new URL(shard.file, playerBase));
  assert.equal(raw.length, shard.bytes);
  assert.equal(createHash("sha256").update(raw).digest("hex"), shard.sha256);
  const shardPayload = JSON.parse(raw.toString("utf8"));
  assert.equal(shardPayload.source, "OpenFootballBase-Data");
  assert.equal(shardPayload.releaseTag, playerIndex.sourceRelease);
  assert.equal(shardPayload.licence, "CC BY-SA 4.0");
  const players = shardPayload.players;
  assert.ok(Array.isArray(players), "player shard must use the versioned envelope format");
  assert.equal(players.length, shard.count);
  for (const player of players) {
    assert.ok(typeof player.id === "string" && player.id.length > 1);
    assert.ok(!playerIds.has(player.id), "duplicate player identity across shards: " + player.id);
    playerIds.add(player.id);
    const hasQid = /^Q[1-9][0-9]*$/.test(player.id);
    assert.ok(hasQid || player.id.startsWith("name:"), "legacy player ID must be QID or explicit source name key");
    assert.ok(typeof player.canonicalId === "string" && player.canonicalId.length > 8);
    assert.equal(typeof player.identityCollision, "boolean", "name collision state must be explicit");
    assert.equal(player.legacyId, player.id);
    assert.ok(Array.isArray(player.sourceIds) && player.sourceIds.length > 0);
    if (hasQid) {
      assert.equal(player.canonicalId, "wikidata:" + player.id);
      assert.equal(player.identityConfidence, "verified_external_id");
      assert.ok(player.sourceIds.some(source => source.source === "Wikidata" && source.id === player.id));
    } else {
      assert.ok(player.canonicalId.startsWith("unresolved:name:"));
      assert.equal(player.identityConfidence, "ambiguous_name_only");
      assert.ok(!player.aliases?.length, "name-only records must not receive QID article aliases");
    }
    for (const value of ["individualAwards", "nationalTitles", "topScorerRecords", "transfers", "nationalSeasonStats", "aliases", "seniorNationalTeams", "youthNationalTeams"]) {
      assert.ok(Array.isArray(player[value]), "missing cross-game " + value + " array on " + player.id);
    }
    if (player.aliases.length) assert.ok(hasQid, "aliases must be linked by exact QID only");
    for (const spell of player.spells ?? []) {
      assert.ok(typeof spell.clubId === "string" && spell.clubId.length > 8, "career spells need a stable club ID");
      assert.ok(["verified_external_id", "provisional_composite"].includes(spell.clubIdentityConfidence));
    }
    assert.ok(player.caps === null || (Number.isFinite(player.caps) && player.caps >= 0));
    assert.ok(player.youthCaps === null || (Number.isFinite(player.youthCaps) && player.youthCaps >= 0));
    assert.ok(Number.isInteger(player.nationalRows) && player.nationalRows >= 0);
    assert.ok(Number.isInteger(player.youthNationalRows) && player.youthNationalRows >= 0);
    assert.ok(player.birthPrecision == null || Number.isInteger(player.birthPrecision));
    if (player.birthPrecision !== 11) {
      // The UI may show a partial birth date but must not calculate an exact age from it.
      assert.ok(player.birthPrecision == null || player.birthPrecision < 11);
    }
    for (const move of player.transfers) {
      assert.ok(["transfer", "loan"].includes(move.kind));
      assert.ok(move.feeKind == null || ["", "fee", "free", "undisclosed", "loan", "swap"].includes(move.feeKind));
      assert.ok(move.feeEurApprox == null || (Number.isFinite(move.feeEurApprox) && move.feeEurApprox >= 0));
    }
  }
  seenPlayers += players.length;
}
assert.equal(seenPlayers, playerIndex.playerCount);
console.log("Player knowledge validation passed:", seenPlayers, "players; senior and youth caps are separate; QID enrichment is identity-safe.");

console.log("Football knowledge validation passed:", ids.size, "clubs;", qids.size, "QID identities;", english.length, "English pyramid clubs;", manifest.sourceRelease);
