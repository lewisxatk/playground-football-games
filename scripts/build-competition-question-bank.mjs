import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const bankPath = resolve(root, "public/data/question-bank.json");
const sourcePath = resolve(root, "public/data/competition-quiz-bank.json");
const tiers = ["EASY", "MEDIUM", "HARD", "EXTREME"];
const source = JSON.parse(await readFile(sourcePath, "utf8"));
const bank = JSON.parse(await readFile(bankPath, "utf8"));

if (bank.version !== 4 || !bank.tiers) throw new Error("Build the v4 player question bank before importing competition results.");
if (source.version !== 3 || !source.tiers || source.meta?.uniqueMatchIdsAcrossAllTiers !== 1200 || !source.meta?.competitionTypes) {
  throw new Error("Pinned competition question source is missing or has an unexpected schema.");
}
for (const tier of tiers) {
  const questions = source.tiers[tier] ?? [];
  const counts = source.meta.counts?.[tier];
  const ids = new Set(questions.map(question => question.playerId));
  if (questions.length !== 300 || ids.size !== 300 ||
      counts?.english !== 225 || counts?.international !== 75 ||
      counts?.total !== 300 || counts?.uniqueMatches !== 300 ||
      source.meta.competitionTypes?.[tier]?.premierLeague !== 125 ||
      source.meta.competitionTypes?.[tier]?.championship !== 50 ||
      source.meta.competitionTypes?.[tier]?.leagueOne !== 25 ||
      source.meta.competitionTypes?.[tier]?.leagueTwo !== 25 ||
      source.meta.competitionTypes?.[tier]?.championsLeague !== 25 ||
      source.meta.competitionTypes?.[tier]?.europeanChampionship !== 25 ||
      source.meta.competitionTypes?.[tier]?.worldCup !== 25) {
    throw new Error(tier + " competition bank must contain 225 English and 75 World Cup questions from 300 unique matches.");
  }
  for (const question of questions) {
    if (!question.id || !question.question || !question.answer || !question.explanation ||
        !question.source || question.options?.length !== 5 ||
        !["PREMIER_LEAGUE", "CHAMPIONSHIP", "LEAGUE_ONE", "LEAGUE_TWO", "CHAMPIONS_LEAGUE", "EUROPEAN_CHAMPIONSHIP", "WORLD_CUP"].includes(question.competitionType) ||
        new Set(question.options.map(option => String(option).trim().toLowerCase())).size !== 5 ||
        !question.options.includes(question.answer) ||
        !Array.isArray(question.participantIds) || question.participantIds.length !== 1 ||
        question.participantIds[0] !== question.playerId ||
        !["ENGLISH", "INTERNATIONAL"].includes(question.region) ||
        question.format !== "STANDARD") {
      throw new Error("Invalid competition result question: " + (question.id ?? "missing id"));
    }
  }
}
const allIds = tiers.flatMap(tier => source.tiers[tier].map(question => question.playerId));
if (new Set(allIds).size !== 1200) throw new Error("Competition matches must not repeat across difficulty tiers.");

bank.competitions = source.tiers;
bank.meta.competitionCounts = source.meta.counts;
bank.meta.competitionSources = source.sources;
bank.meta.competitionTypes = source.meta.competitionTypes;
await writeFile(bankPath, JSON.stringify(bank));
console.log("Imported 1,200 pinned CC0 competition-result questions:", source.meta.counts);
