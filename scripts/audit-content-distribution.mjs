import { readFile, mkdir, writeFile } from "node:fs/promises";
const readJson = async path => JSON.parse(await readFile(new URL("../" + path, import.meta.url), "utf8"));
const footle = await readJson("public/data/footle-dictionary.json");
const quiz = await readJson("public/data/question-bank.json");
const competition = await readJson("public/data/competition-quiz-bank.json");
const grid = await readJson("reports/football-grid-board-audit.json");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };
const summarize = (records, regionField = "region") => {
  const english = records.filter(row => row[regionField] === "ENGLISH" || row.englishLeague === true).length;
  const international = records.length - english;
  return {
    total: records.length,
    english,
    majorInternational: international,
    englishPercent: records.length ? Number((english / records.length * 100).toFixed(2)) : 0,
    internationalPercent: records.length ? Number((international / records.length * 100).toFixed(2)) : 0
  };
};

const footleMix = summarize(footle.answers, "region");
const footleWords = new Set(footle.answers.map(row => row.word));
const footleIds = new Set(footle.answers.map(row => row.id));
const accepted = new Set(footle.acceptedWords);
const footleMissing = footle.answers.filter(row => !row.name || !row.nationality || !row.position || !row.league || !Array.isArray(row.clubs)).length;
check(footle.answers.length >= 500, "Footle has fewer than 500 unique answers.");
check(footleWords.size === footle.answers.length, "Footle has duplicate normalized answer words.");
check(footleIds.size === footle.answers.length, "Footle has duplicate canonical player IDs.");
check(footle.answers.every(row => accepted.has(row.word)), "Footle accepted-guess dictionary is missing an answer.");
check(footleMissing === 0, "Footle answer records contain missing clue fields.");
check(footleMix.english === Math.round(footleMix.total * 0.9), "Footle does not meet the 90/10 English/major-international target.");

const quickQuiz = {};
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const rows = quiz.tiers?.[tier] ?? [];
  const mix = summarize(rows);
  const questionIds = new Set(rows.map(row => row.id));
  const anchors = new Set(rows.map(row => row.playerId));
  const participants = new Set(rows.flatMap(row => row.playerIds?.length ? row.playerIds : [row.playerId]));
  const missing = rows.filter(row => !row.question || !row.answer || !row.explanation || !row.source ||
    !Array.isArray(row.options) || !row.options.includes(row.answer) ||
    new Set(row.options).size !== row.options.length).length;
  quickQuiz[tier] = {
    ...mix,
    uniqueQuestionIds: questionIds.size,
    uniqueAnchorPlayers: anchors.size,
    uniqueParticipants: participants.size,
    missingOrInvalidRecords: missing,
    duplicateQuestionIds: rows.length - questionIds.size,
    duplicateAnchorPlayers: rows.length - anchors.size
  };
  check(rows.length === 800, tier + " Quick Quiz player bank does not contain 800 questions.");
  check(mix.english === 720 && mix.majorInternational === 80, tier + " Quick Quiz player bank does not meet the 90/10 target.");
  check(questionIds.size === rows.length, tier + " Quick Quiz contains duplicate question IDs.");
  check(anchors.size === rows.length, tier + " Quick Quiz reuses a question anchor player.");
  check(participants.size === 980, tier + " Quick Quiz participant uniqueness is below 980.");
  check(missing === 0, tier + " Quick Quiz contains a missing answer, option, explanation or source.");
}

const mobileManifest = await readJson("public/data/game-pools/manifest.json");
const mobilePools = {};
for (const [poolName, entry] of Object.entries(mobileManifest.pools ?? {})) {
  const payload = await readJson("public/data/game-pools/" + entry.file);
  const rows = payload.players ?? [];
  const mix = summarize(rows);
  const ids = new Set(rows.map(row => row.canonicalId ?? row.id));
  const missingRegion = rows.filter(row => !["ENGLISH", "INTERNATIONAL"].includes(row.region)).length;
  mobilePools[poolName] = {
    ...mix,
    uniqueCanonicalPlayers: ids.size,
    missingRegionRecords: missingRegion,
    declaredRegionCounts: entry.regionCounts ?? payload.distribution ?? {}
  };
  check(rows.length === entry.count, poolName + " mobile player pool count does not match its manifest.");
  check(ids.size === rows.length, poolName + " mobile player pool contains duplicate canonical identities.");
  check(missingRegion === 0, poolName + " mobile player pool contains unclassified records.");
  check(mix.english === Math.round(mix.total * 0.9), poolName + " mobile player pool does not meet the 90/10 target.");
  check(mix.majorInternational === mix.total - Math.round(mix.total * 0.9),
    poolName + " mobile player pool does not contain the exact 10% major-international slice.");
}

const competitionResults = Object.fromEntries(["EASY", "MEDIUM", "HARD", "EXTREME"].map(tier => {
  const rows = competition.tiers?.[tier] ?? [];
  const english = rows.filter(row => row.region === "ENGLISH").length;
  const international = rows.filter(row => row.region === "INTERNATIONAL").length;
  return [tier, {
    total: rows.length, english, international,
    uniqueMatches: new Set(rows.map(row => row.playerId)).size,
    byCompetition: competition.meta?.competitionTypes?.[tier] ?? {}
  }];
}));

const report = {
  format: "playground-phase3-content-distribution",
  version: 1,
  generatedAt: new Date().toISOString(),
  policy: {
    playerKnowledge: "90% English/Premier League football; 10% recognisable major international club careers.",
    note: "Competition-result questions are reported separately because they are match-result knowledge, not player-answer pools."
  },
  source: {
    playerArchiveRelease: footle.sourceRelease,
    playerArchiveSha256: footle.sourceAssetSha256,
    questionBankRelease: quiz.sourceRelease
  },
  playerKnowledgePools: {
    Footle: {
      ...footleMix,
      uniqueAnswerWords: footleWords.size,
      uniqueCanonicalPlayers: footleIds.size,
      acceptedGuessWords: accepted.size,
      missingClueRecords: footleMissing
    },
    QuickQuiz: quickQuiz
  },
  mobilePools,
  competitionResults,
  footballGrid: grid,
  checks: { passed: failures.length === 0, failures },
  status: failures.length === 0 ? "PASS" : "FAIL"
};

await mkdir(new URL("../reports/", import.meta.url), { recursive: true });
await writeFile(new URL("../reports/phase3-content-distribution.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (failures.length) throw new Error("Phase 3 content-distribution audit failed: " + failures.join(" | "));
