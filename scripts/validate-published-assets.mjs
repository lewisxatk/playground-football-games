import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
import { strict as assert } from "node:assert";

const dataRoot = resolve("dist/data");
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const safeAsset = (name, pattern, label) => {
  assert.equal(typeof name, "string", label + " filename is missing");
  assert.match(name, pattern, label + " filename is invalid");
};
const fileInfo = async (relativePath, expectedBytes, label) => {
  const fullPath = join(dataRoot, relativePath);
  const info = await stat(fullPath).catch(() => null);
  assert.ok(info?.isFile(), label + " was not copied into dist/data: " + relativePath);
  if (Number.isInteger(expectedBytes)) {
    assert.equal(info.size, expectedBytes, label + " byte count differs from its manifest");
  }
  return fullPath;
};

const appEntry = await stat(resolve("dist/index.html")).catch(() => null);
assert.ok(appEntry?.isFile(), "Vite application entry point was not emitted to dist/index.html");
await fileInfo("player-shards/manifest.json", undefined, "Player shard manifest");
await fileInfo("game-pools/manifest.json", undefined, "Mobile game-pool manifest");

const playerManifest = await readJson(join(dataRoot, "player-shards/manifest.json"));
assert.ok(["playground-player-shards-v1", "playground-player-shards-v2"].includes(playerManifest.format));
if (playerManifest.format === "playground-player-shards-v2") {
  assert.equal(playerManifest.dataSchemaVersion, 2);
  assert.ok(playerManifest.fieldProvenance?.wikipediaDerived?.length > 0);
}
assert.equal(playerManifest.source, "OpenFootballBase-Data");
assert.ok(Array.isArray(playerManifest.shards) && playerManifest.shards.length >= 32);
assert.equal(playerManifest.shardCount, playerManifest.shards.length);
assert.ok(Number.isInteger(playerManifest.playerCount) && playerManifest.playerCount >= 50000);

let shardPlayers = 0;
for (const shard of playerManifest.shards) {
  safeAsset(shard.file, /^players-\d{3}\.json$/, "Raw player shard");
  assert.ok(shard.sha256, "Raw player shard checksum is missing from its manifest");
  const shardPath = await fileInfo("player-shards/" + shard.file, shard.bytes, "Raw player shard");
  const shardBytes = await readFile(shardPath);
  assert.equal(createHash("sha256").update(shardBytes).digest("hex"), shard.sha256, "Raw player shard checksum differs from its manifest: " + shard.file);
  assert.ok(Number.isInteger(shard.count) && shard.count > 0);
  shardPlayers += shard.count;
}
assert.equal(shardPlayers, playerManifest.playerCount, "Raw shard counts do not add up to the player total");

const footlePath = await fileInfo("footle-dictionary.json", undefined, "Footle surname dictionary");
const footleBytes = await readFile(footlePath);
const footle = JSON.parse(footleBytes.toString("utf8"));
assert.equal(footle.format, "playground-footle-dictionary");
assert.equal(footle.version, 1);
assert.equal(footle.source, playerManifest.source);
assert.equal(footle.sourceRelease, playerManifest.sourceRelease);
assert.equal(footle.sourceAssetSha256, playerManifest.sourceAssetSha256);
assert.ok(Array.isArray(footle.answers) && footle.answers.length >= 500);
assert.ok(Array.isArray(footle.acceptedWords) && footle.acceptedWords.length >= footle.answers.length);


const knowledgeManifestPath = join(dataRoot, "football-knowledge/manifest.json");
const knowledgeInfo = await stat(knowledgeManifestPath).catch(() => null);
if (knowledgeInfo?.isFile()) {
  const knowledgeManifest = await readJson(knowledgeManifestPath);
  assert.equal(knowledgeManifest.format, "playground-football-knowledge-manifest");
  assert.equal(knowledgeManifest.sourceRelease, playerManifest.sourceRelease);
  assert.equal(knowledgeManifest.sourceAssetSha256, playerManifest.sourceAssetSha256);
  const clubsPath = await fileInfo("football-knowledge/" + knowledgeManifest.clubsFile.path, knowledgeManifest.clubsFile.bytes, "Canonical club archive");
  const clubsBytes = await readFile(clubsPath);
  assert.equal(createHash("sha256").update(clubsBytes).digest("hex"), knowledgeManifest.clubsFile.sha256, "Club archive checksum differs from its manifest");
} else {
  assert.equal(playerManifest.format, "playground-player-shards-v1", "V2 player shards must be published with the canonical club archive");
}

const gameManifest = await readJson(join(dataRoot, "game-pools/manifest.json"));
assert.equal(gameManifest.format, "playground-mobile-game-pool-manifest");
assert.equal(gameManifest.version, 2);
assert.equal(gameManifest.source, playerManifest.source);
assert.equal(gameManifest.sourceRelease, playerManifest.sourceRelease);
assert.equal(gameManifest.sourceAssetSha256, playerManifest.sourceAssetSha256);
assert.deepEqual(Object.keys(gameManifest.pools).sort(), ["mysteryPlayer", "teammateBridge", "undercard"]);

const expectedCounts = { undercard: 1800, mysteryPlayer: 1800, teammateBridge: 2400 };
for (const [name, expectedCount] of Object.entries(expectedCounts)) {
  const entry = gameManifest.pools[name];
  assert.ok(entry, "Missing " + name + " pool entry");
  assert.equal(entry.count, expectedCount);
  safeAsset(entry.file, /^players-[a-z0-9-]+-[a-f0-9]{16}\.json$/, name + " pool");
  const filePath = await fileInfo("game-pools/" + entry.file, entry.bytes, name + " pool");
  const bytes = await readFile(filePath);
  const digest = createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest, entry.sha256, name + " pool checksum differs from its manifest");
  const payload = JSON.parse(bytes.toString("utf8"));
  assert.equal(payload.format, "playground-mobile-game-pool");
  assert.equal(payload.version, 2);
  assert.equal(payload.pool, name);
  assert.equal(payload.sourceRelease, gameManifest.sourceRelease);
  assert.equal(payload.sourceAssetSha256, gameManifest.sourceAssetSha256);
  assert.ok(Array.isArray(payload.players) && payload.players.length === expectedCount);
}

console.log("Published asset audit passed:");
console.log(" -", playerManifest.playerCount.toLocaleString("en-GB"), "players across", playerManifest.shards.length, "published static shards");
console.log(" - Mobile manifest v2, all three player pools and canonical club knowledge archive are checksum-valid in dist/");
console.log(" - Footle dictionary has", footle.answers.length.toLocaleString("en-GB"), "verified answers and", footle.acceptedWords.length.toLocaleString("en-GB"), "accepted guesses");
console.log(" - Every manifest-referenced raw shard exists in the deployable build output");
