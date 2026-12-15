import { readFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";

const worldCup = JSON.parse(await readFile(new URL("../public/data/worldcup-lineups.json", import.meta.url), "utf8"));
const badges = JSON.parse(await readFile(new URL("../public/data/club-badges-index.json", import.meta.url), "utf8"));

assert.equal(worldCup.licence, "CC0", "World Cup data should retain its CC0 metadata");
assert.ok(Array.isArray(worldCup.matches) && worldCup.matches.length >= 1200, "Expected at least 1,200 World Cup team line-ups");
assert.ok(Array.isArray(worldCup.years) && worldCup.years.every(year => year >= 1980), "Tournament data must not predate the 1980s");

const ids = new Set();
for (const match of worldCup.matches) {
  assert.ok(match.id && !ids.has(match.id), "World Cup line-up IDs must be present and unique");
  ids.add(match.id);
  assert.ok(match.year >= 1980 && match.year <= 2022, "World Cup year outside supported range");
  assert.ok(match.team && match.opponent && match.round, "World Cup record missing match context");
  assert.ok(Array.isArray(match.starters) && match.starters.length === 11, "Every record must contain exactly 11 starters");
  assert.ok(match.starters.every(name => typeof name === "string" && name.trim()), "Starter names cannot be blank");
  assert.equal(new Set(match.starters.map(name => name.toLocaleLowerCase())).size, 11, "A starting XI must not duplicate a player");
}
assert.ok(Array.isArray(badges) && badges.length >= 4500, "Expected at least 4,500 club and national badge paths");
assert.ok(badges.every(path => path.startsWith("logos/") && path.endsWith(".svg")), "Badge index contains an invalid path");

console.log("Data validation passed:");
console.log(" -", worldCup.matches.length, "World Cup team line-ups across", worldCup.years.length, "editions");
console.log(" -", badges.length, "club and national badge SVG paths");

const playerIndexPath = new URL("../public/data/player-shards/manifest.json", import.meta.url);
try {
  const index = JSON.parse(await readFile(playerIndexPath, "utf8"));
  assert.ok(index.sourceRelease && index.sourceReleaseUrl, "Player index must record its upstream release");
  assert.ok(index.sourceAssetSha256, "Player index must record the verified upstream archive digest");
  assert.ok(String(index.dataLicence).includes("CC BY-SA 4.0"), "Player index must retain the source licence");
  assert.ok(index.playerCount >= 50000, "Expected a broad player career archive, not a small hand-picked list");
  assert.ok(index.shardCount >= 32 && Array.isArray(index.shards) && index.shards.length === index.shardCount,
    "Player index must contain its declared static shard set");
  let actualPlayers = 0;
  const allIds = new Set();
  for (const shard of index.shards) {
    assert.ok(shard.file && shard.count > 0 && shard.sha256, "Player shard metadata is incomplete");
    const bytes = await readFile(new URL("../public/data/player-shards/" + shard.file, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), shard.sha256, "Player shard checksum mismatch");
    const payload = JSON.parse(bytes.toString("utf8"));
    assert.equal(payload.source, "OpenFootballBase-Data", "Player shard source metadata mismatch");
    assert.equal(payload.releaseTag, index.sourceRelease, "Player shard release metadata mismatch");
    assert.equal(payload.licence, "CC BY-SA 4.0", "Player shard licence metadata mismatch");
    const rows = payload.players;
    assert.ok(Array.isArray(rows) && rows.length === shard.count, "Player shard count mismatch");
    for (const player of rows) {
      assert.ok(player.id && player.name && Array.isArray(player.clubs) && Array.isArray(player.spells),
        "Player record is missing identity or career fields");
      assert.ok(!allIds.has(player.id), "Duplicate player identity across shards");
      allIds.add(player.id);
      assert.ok(Array.isArray(player.seasonStats), "Season-stat coverage should be an array (empty when unrecorded)");
      assert.ok(Number.isInteger(player.careerAppearanceRows) && Number.isInteger(player.careerGoalRows),
        "Career appearance/goal coverage counters must be present");
      assert.ok(Number.isInteger(player.leagueGoalSeasons), "League-goal season coverage must be present");
    }
    actualPlayers += rows.length;
  }
  assert.equal(actualPlayers, index.playerCount, "Player index total does not match its shards");
  assert.ok(index.warnings?.some(note => /unverified/i.test(note)), "Player index must retain the source's unverified-stat caveat");
  assert.ok(index.warnings?.some(note => /Missing statistics/i.test(note)), "Player index must state that absent statistics are not zero");
  console.log(" -", actualPlayers.toLocaleString("en-GB"), "OpenFootballBase players across", index.shardCount, "verified static shards");
} catch (error) {
  if (error?.code === "ENOENT") {
    console.log(" - Static player shards not generated yet; games retain the Parquet fallback.");
  } else {
    throw error;
  }
}


const questionBank = JSON.parse(await readFile(new URL("../public/data/question-bank.json", import.meta.url), "utf8"));
assert.equal(questionBank.version, 5, "Question bank version mismatch");
assert.ok(questionBank.meta?.identityRule?.includes("unique normalized player name"), "Question bank must state its identity safety rule");
assert.equal(questionBank.source, "OpenFootballBase-Data", "Question bank source metadata mismatch");
assert.equal(questionBank.meta?.targetPerTier, 800, "Question bank target must be 800 per tier");
assert.ok(questionBank.meta?.categoryCounts, "Question bank must include category coverage metadata");
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const questions = questionBank.tiers?.[tier];
  const distribution = questionBank.meta?.distribution?.[tier];
  assert.ok(Array.isArray(questions) && questions.length >= 800, tier + " must contain 800 questions");
  assert.deepEqual({ english: distribution?.english, international: distribution?.international, total: distribution?.total, uniqueQuestions: distribution?.uniqueQuestions }, { english: 720, international: 80, total: 800, uniqueQuestions: 800 }, tier + " must preserve the 90/10 player-knowledge balance and 800 unique questions");
  assert.equal(distribution?.uniquePlayers, 980, tier + " must use 980 distinct player participants across standard and odd-one-out questions");
  assert.deepEqual(questionBank.meta.formatCounts?.[tier], { standard: 740, oddOneOut: 60 }, tier + " must contain 740 standard and 60 Odd One Out questions");
  assert.ok(Object.keys(questionBank.meta.categoryCounts[tier] ?? {}).length >= 4, tier + " must cover at least four categories");
  assert.equal(Object.values(questionBank.meta.categoryCounts[tier]).reduce((sum, count) => sum + count, 0), 800, tier + " category counts must total 800");
  assert.equal(questions.length, distribution.total, tier + " count must match metadata");
  const ids = new Set();
  const players = new Set();
  const anchors = new Set();
  const regions = { ENGLISH: 0, INTERNATIONAL: 0 };
  for (const question of questions) {
    assert.ok(question.id && !ids.has(question.id), tier + " question IDs must be unique");
    ids.add(question.id);
    const participants = question.playerIds?.length ? question.playerIds : [question.playerId];
    assert.ok(!anchors.has(question.playerId), tier + " must not repeat question anchor IDs");
    anchors.add(question.playerId);
    for (const playerId of participants) {
      assert.ok(!players.has(playerId), tier + " must not reuse a player across question formats");
      players.add(playerId);
    }
    assert.ok(participants.includes(question.playerId), tier + " anchor must be a participant in its question");
    assert.equal(question.tier, tier, "Question tier mismatch");
    assert.ok(question.playerId && question.question && question.answer, "Question is missing core fields");
    const expectedOptions = question.format === "ODD_ONE_OUT" ? 4 : 5;
    assert.ok(question.options && question.options.length === expectedOptions, "Question option count must match its format");
    if (question.format === "ODD_ONE_OUT") {
      assert.equal(participants.length, 4, "Odd One Out questions must identify four distinct player participants");
      assert.ok(question.category.startsWith("ODD ONE OUT /"), "Odd One Out questions need a visible category label");
    } else {
      assert.equal(question.format ?? "STANDARD", "STANDARD", "Unknown question format");
    }
    assert.ok(question.options.includes(question.answer), "Every question must include its answer in the options");
    assert.equal(new Set(question.options).size, expectedOptions, "Answer options must be unique");
    assert.ok(question.explanation && question.source, "Question needs an explanation and source note");
    assert.ok(Object.hasOwn(regions, question.region), "Question has an invalid regional classification");
    regions[question.region]++;
    if (tier === "EASY" && question.format !== "ODD_ONE_OUT") {
      assert.ok(["PLAYER BASICS", "PLAYER & CLUBS", "LEAGUES"].includes(question.category),
        "Easy questions must use accessible player, club or league basics");
      assert.ok(!/earliest career|earliest.*club|career.?goal total|international caps/i.test(question.question),
        "Easy questions must not use obscure career-history or advanced-stat templates");
    }
  }
  assert.equal(anchors.size, 800, tier + " must contain 800 distinct question anchors");
  assert.equal(players.size, 980, tier + " must contain 980 distinct player participants");
  assert.deepEqual(regions, { ENGLISH: 720, INTERNATIONAL: 80 },
    tier + " question records must actually match the declared 90/10 regional distribution");
}
const competitionIds = new Set();
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const questions = questionBank.competitions?.[tier];
  const counts = questionBank.meta?.competitionCounts?.[tier];
  assert.ok(Array.isArray(questions) && questions.length === 300, tier + " must contain 300 competition-result questions");
  assert.deepEqual(counts, { english: 225, international: 75, total: 300, uniqueMatches: 300 },
    tier + " competition bank must preserve 75/25 balance and unique match coverage");
  const ids = new Set();
  const regions = { ENGLISH: 0, INTERNATIONAL: 0 };
  const types = { PREMIER_LEAGUE: 0, CHAMPIONSHIP: 0, LEAGUE_ONE: 0, LEAGUE_TWO: 0, CHAMPIONS_LEAGUE: 0, EUROPEAN_CHAMPIONSHIP: 0, WORLD_CUP: 0 };
  for (const question of questions) {
    assert.ok(question.id && !ids.has(question.id), tier + " competition question IDs must be unique");
    ids.add(question.id);
    assert.ok(question.playerId && question.participantIds?.length === 1 && question.participantIds[0] === question.playerId,
      "Competition question must retain its unique match participant ID");
    assert.ok(!competitionIds.has(question.playerId), "A match must not be reused across competition difficulty tiers");
    competitionIds.add(question.playerId);
    assert.equal(question.tier, tier, "Competition question tier mismatch");
    assert.equal(question.format, "STANDARD", "Competition questions must use the standard multiple-choice format");
    assert.ok(question.question && question.answer && question.explanation && question.source.includes("CC0 1.0"),
      "Competition question needs a source-backed answer and explanation");
    assert.equal(question.options.length, 5, "Competition questions must have five options");
    assert.equal(new Set(question.options.map(value => String(value).trim().toLocaleLowerCase())).size, 5,
      "Competition answer options must be unique");
    assert.ok(question.options.includes(question.answer), "Competition question must include its answer");
    const expectedCategory = { PREMIER_LEAGUE: "PREMIER LEAGUE RESULTS", CHAMPIONSHIP: "CHAMPIONSHIP RESULTS", LEAGUE_ONE: "LEAGUE ONE RESULTS", LEAGUE_TWO: "LEAGUE TWO RESULTS", CHAMPIONS_LEAGUE: "CHAMPIONS LEAGUE RESULTS", EUROPEAN_CHAMPIONSHIP: "EUROPEAN CHAMPIONSHIP RESULTS", WORLD_CUP: "WORLD CUP RESULTS" }[question.competitionType];
    assert.ok(expectedCategory, "Competition question needs a supported competition type");
    assert.equal(question.category, expectedCategory, "Competition category must match its source");
    assert.equal(question.region, ["PREMIER_LEAGUE", "CHAMPIONSHIP", "LEAGUE_ONE", "LEAGUE_TWO"].includes(question.competitionType) ? "ENGLISH" : "INTERNATIONAL", "Competition region must match its competition type");
    types[question.competitionType]++;
    regions[question.region]++;
  }
  assert.equal(ids.size, 300, tier + " must contain 300 unique matches");
  assert.deepEqual(regions, { ENGLISH: 225, INTERNATIONAL: 75 }, tier + " competition questions must match the declared 75/25 distribution");
  assert.deepEqual(types, { PREMIER_LEAGUE: 125, CHAMPIONSHIP: 50, LEAGUE_ONE: 25, LEAGUE_TWO: 25, CHAMPIONS_LEAGUE: 25, EUROPEAN_CHAMPIONSHIP: 25, WORLD_CUP: 25 }, tier + " must cover Premier League, all EFL divisions, Champions League, Euros and World Cup results");
  assert.deepEqual(questionBank.meta.competitionTypes?.[tier], { premierLeague: 125, championship: 50, leagueOne: 25, leagueTwo: 25, championsLeague: 25, europeanChampionship: 25, worldCup: 25 }, tier + " competition-type metadata mismatch");
}
assert.equal(competitionIds.size, 1200, "Competition bank must use 1,200 unique match records across all tiers");
console.log(" - 3,200 player questions: 740 standard + 60 Odd One Out per tier, 980 unique player participants per tier, 90% English-football / 10% major international");
console.log(" - 1,200 CC0 competition questions from 1,200 unique Premier League, EFL, Champions League, Euros and World Cup matches");


const competitionBank = JSON.parse(await readFile(new URL("../public/data/competition-quiz-bank.json", import.meta.url), "utf8"));
assert.equal(competitionBank.version, 3, "Competition bank version mismatch");
assert.equal(competitionBank.meta?.uniqueMatchIdsAcrossAllTiers, 1200, "Competition bank must have 1,200 unique match records");
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const matches = competitionBank.tiers?.[tier];
  const counts = competitionBank.meta?.counts?.[tier];
  assert.ok(Array.isArray(matches) && matches.length === 300, tier + " competition bank must contain 300 questions");
  assert.deepEqual(counts, { english: 225, international: 75, total: 300, uniqueMatches: 300 }, tier + " competition questions must preserve 75/25 split");
  assert.equal(new Set(matches.map(question => question.playerId)).size, 300, tier + " must not repeat match IDs");
  assert.ok(matches.every(question => question.format === "STANDARD" && question.options?.length === 5 &&
    question.options.includes(question.answer) && question.source && question.explanation &&
    ["PREMIER_LEAGUE", "CHAMPIONSHIP", "LEAGUE_ONE", "LEAGUE_TWO", "CHAMPIONS_LEAGUE", "EUROPEAN_CHAMPIONSHIP", "WORLD_CUP"].includes(question.competitionType)),
    tier + " contains an invalid competition-result question");
}
const competitionMatches = Object.values(competitionBank.tiers).flat().map(question => question.playerId);
assert.equal(new Set(competitionMatches).size, 1200, "Competition match IDs must be unique across tiers");
console.log(" - 1,200 pinned CC0 competition-result questions across English leagues, Champions League, Euros and World Cup");
