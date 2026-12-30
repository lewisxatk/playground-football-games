import { readFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const root = new URL("../public/data/game-pools/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));
assert.equal(manifest.format, "playground-mobile-game-pool-manifest");
assert.equal(manifest.version, 2);
assert.equal(manifest.source, "OpenFootballBase-Data");
assert.ok(manifest.sourceRelease && manifest.sourceAssetSha256);
assert.ok(manifest.rawPlayerCount >= 50000 && manifest.rawShardCount >= 32);
assert.deepEqual(Object.keys(manifest.pools).sort(), ["mysteryPlayer", "teammateBridge", "undercard"]);

const specs = {
  undercard: { count: 1800, minimumEligible: 500 },
  mysteryPlayer: { count: 1800, minimumEligible: 500 },
  teammateBridge: { count: 2400, minimumEligible: 500 },
};
function countBridgeRoutes(players) {
  const buckets = new Map();
  for (const player of players) {
    for (const spell of player.spells ?? []) {
      if (!spell.clubId || !Number.isInteger(spell.startYear)) continue;
      const start = Math.max(1880, spell.startYear);
      const end = Math.min(2026, Number.isInteger(spell.endYear) ? spell.endYear : start, start + 12);
      for (let year = start; year <= end; year++) {
        const key = spell.clubId + "|" + year;
        if (!buckets.has(key)) buckets.set(key, new Set());
        buckets.get(key).add(player.id);
      }
    }
  }
  const graph = new Map();
  for (const members of buckets.values()) {
    if (members.size < 2 || members.size > 45) continue;
    const ids = [...members];
    for (let i = 0; i < ids.length; i++) {
      if (!graph.has(ids[i])) graph.set(ids[i], new Set());
      for (let j = i + 1; j < ids.length; j++) {
        if (!graph.has(ids[j])) graph.set(ids[j], new Set());
        graph.get(ids[i]).add(ids[j]);
        graph.get(ids[j]).add(ids[i]);
      }
    }
  }
  let routes = 0;
  for (const start of graph.keys()) {
    const queue = [[start]];
    const visited = new Set([start]);
    while (queue.length) {
      const path = queue.shift();
      if (path.length >= 3) { routes++; break; }
      if (path.length >= 4) continue;
      for (const next of graph.get(path[path.length - 1]) ?? []) {
        if (!visited.has(next)) { visited.add(next); queue.push([...path, next]); }
      }
    }
    if (routes >= 100) break;
  }
  return routes;
}

const allowedConfidence = new Set([
  "verified_external_id",
  "provisional_composite",
  "ambiguous_name_only",
  "ambiguous_collision",
]);

for (const [poolName, spec] of Object.entries(specs)) {
  const entry = manifest.pools[poolName];
  assert.ok(entry && typeof entry.file === "string");
  assert.ok(Number.isInteger(entry.count) && entry.count === spec.count);
  assert.ok(Number.isInteger(entry.eligibleCount) && entry.eligibleCount >= spec.minimumEligible);
  assert.ok(entry.file.startsWith("players-") && entry.file.endsWith(".json"));
  assert.ok(entry.sha256 && Number.isInteger(entry.bytes) && entry.bytes > 0);
  assert.ok(Number.isInteger(entry.gzipBytes) && entry.gzipBytes > 0 && entry.gzipBytes < entry.bytes);

  const bytes = await readFile(new URL(entry.file, root));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), entry.sha256, poolName + " checksum mismatch");
  assert.equal(bytes.length, entry.bytes, poolName + " byte count mismatch");
  assert.ok(gzipSync(bytes, { level: 9 }).length > 0, poolName + " gzip compression failed");
  const payload = JSON.parse(bytes.toString("utf8"));
  assert.equal(payload.format, "playground-mobile-game-pool");
  assert.equal(payload.version, 2);
  assert.equal(payload.pool, poolName);
  assert.equal(payload.source, manifest.source);
  assert.equal(payload.sourceRelease, manifest.sourceRelease);
  assert.equal(payload.sourceAssetSha256, manifest.sourceAssetSha256);
  assert.ok(Array.isArray(payload.players));
  assert.equal(payload.players.length, entry.count);

  const ids = new Set();
  let eligible = 0;
  let english = 0;
  let international = 0;
  const expectedEnglish = Math.round(spec.count * 0.9);
  const expectedInternational = spec.count - expectedEnglish;
  assert.deepEqual(entry.regionCounts, { ENGLISH: expectedEnglish, INTERNATIONAL: expectedInternational },
    poolName + " manifest must declare the 90/10 player-content mix");
  assert.deepEqual(payload.distribution, { ENGLISH: expectedEnglish, INTERNATIONAL: expectedInternational },
    poolName + " payload must declare the 90/10 player-content mix");
  for (const player of payload.players) {
    assert.ok(player.id && player.canonicalId && player.id === player.canonicalId, poolName + " player needs canonical ID");
    assert.ok(!ids.has(player.canonicalId), poolName + " contains duplicate canonical IDs");
    ids.add(player.canonicalId);
    assert.ok(player.legacyId && Array.isArray(player.sourceIds) && player.sourceIds.length > 0, "Legacy source identity missing");
    assert.ok(allowedConfidence.has(player.identityConfidence), "Unknown identity confidence");
    assert.equal(typeof player.identityCollision, "boolean", "collision state must be explicit");
    assert.equal(player.identityCollision, false, "ambiguous same-name identities must not enter a guess pool");
    assert.ok(player.name && Array.isArray(player.aliases) && Array.isArray(player.clubs) && Array.isArray(player.spells));
    assert.ok(player.region === "ENGLISH" || player.region === "INTERNATIONAL", poolName + " player needs a supported region classification");
    if (player.region === "ENGLISH") english++; else international++;
    assert.ok(player.sourceIds.some(source => source.source === "OpenFootballBase-Data" && source.id === player.legacyId));
    if (poolName !== "undercard") {
      assert.ok(player.spells.length >= 2, poolName + " player needs at least two career spells");
      assert.ok(player.spells.every(spell => spell.spellId && spell.clubId), "Career spells need stable fact and club IDs");
    }
    if (poolName === "undercard" && Number(player.leagueAppearanceRows) > 0 && player.leagueAppearances !== null && player.leagueAppearances !== undefined) eligible++;
    if (poolName === "mysteryPlayer" && player.nationality && player.position && player.spells.length >= 2) eligible++;
    if (poolName === "teammateBridge" && player.spells.length >= 2) eligible++;
  }
  assert.equal(eligible, entry.count, poolName + " contains a player outside its eligibility rules");
  assert.equal(english, expectedEnglish, poolName + " must contain exactly 90% English-football players");
  assert.equal(international, expectedInternational, poolName + " must contain exactly 10% major-international players");
  if (poolName === "teammateBridge") {
    const routeCount = countBridgeRoutes(payload.players);
    assert.ok(routeCount >= 10, "Teammate Bridge pool must generate at least ten dated multi-hop routes");
    console.log(" - Teammate Bridge route audit:", routeCount, "valid start-player routes found");
  }
}

console.log("Mobile game pools validation passed:");
for (const [name, entry] of Object.entries(manifest.pools)) {
  console.log(" -", name + ":", entry.count, "eligible records;", entry.bytes.toLocaleString("en-GB"), "raw bytes;", entry.gzipBytes.toLocaleString("en-GB"), "gzip bytes");
}
console.log(" -", manifest.rawPlayerCount.toLocaleString("en-GB"), "raw archive players across", manifest.rawShardCount, "verified shards");
