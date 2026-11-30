import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const bankPath = resolve(root, "public/data/question-bank.json");
const FOOTBALL_COMMIT = "e6744429ee395bc86f247348c6184bb08d4eb361";
const WORLDCUP_COMMIT = "516d3825c3bd23fdc298c4014e84bde78f2d4965";
const TIERS = ["EASY", "MEDIUM", "HARD", "EXTREME"];
const TARGET = { ENGLISH: 225, INTERNATIONAL: 75 };
const tierSeasons = {
  EASY: [2019, 2020, 2021, 2022, 2023, 2024],
  MEDIUM: [2015, 2016, 2017, 2018],
  HARD: [2011, 2012, 2013, 2014],
  EXTREME: [2010, 2011, 2012, 2013, 2014]
};
const tierWorldCups = {
  EASY: [2014, 2018, 2022],
  MEDIUM: [2002, 2006, 2010],
  HARD: [1990, 1994, 1998],
  EXTREME: [1982, 1986]
};
const normalise = value => String(value ?? "").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const hash = value => createHash("sha256").update(String(value)).digest("hex");
const stableNumber = value => parseInt(hash(value).slice(0, 8), 16);
function shuffle(items, seed) {
  const result = [...items];
  let state = stableNumber(seed) || 1;
  for (let i = result.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const at = state % (i + 1);
    [result[i], result[at]] = [result[at], result[i]];
  }
  return result;
}
async function fetchJson(url) {
  const response = await fetch(url, { headers: { "user-agent": "PLAYGROUND-Quick-Quiz-Builder/1.0" } });
  if (!response.ok) throw new Error("Could not fetch pinned OpenFootball source (" + response.status + "): " + url);
  return response.json();
}
function finalScore(match) {
  const raw = Array.isArray(match.score) ? match.score : match.score?.ft;
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const a = Number(raw[0]), b = Number(raw[1]);
  return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 ? [a, b] : null;
}
function seasonName(start) {
  return start + "/" + String(start + 1).slice(-2);
}
function matchIdentity(competition, year, match) {
  return [competition, year, match.date, match.team1, match.team2, match.round ?? ""].map(normalise).join("|");
}
function makeQuestion(match, region, tier, competition, year, allMatches, source) {
  const score = finalScore(match);
  const [goals1, goals2] = score;
  const matchId = hash(matchIdentity(competition, year, match)).slice(0, 20);
  const anchor = "match:" + matchId;
  const scoreText = goals1 + "-" + goals2;
  const teams = [...new Set(allMatches.flatMap(row => [row.team1, row.team2]).filter(Boolean))];
  const scorelines = [...new Set(allMatches.map(row => {
    const result = finalScore(row);
    return result ? result[0] + "-" + result[1] : "";
  }).filter(Boolean))];
  const winner = goals1 === goals2 ? "" : goals1 > goals2 ? match.team1 : match.team2;
  const askWinner = Boolean(winner) && stableNumber(matchId + ":question") % 2 === 0;
  let answer, question, optionsSource, category;
  if (askWinner) {
    answer = winner;
    question = "Which team won the " + competition + " match between " + match.team1 + " and " + match.team2 + " on " + match.date + "?";
    optionsSource = teams;
    category = region === "ENGLISH" ? "PREMIER LEAGUE RESULTS" : "WORLD CUP RESULTS";
  } else {
    answer = scoreText;
    question = "What was the full-time score when " + match.team1 + " played " + match.team2 + " in the " + competition + " on " + match.date + "?";
    optionsSource = scorelines;
    category = region === "ENGLISH" ? "PREMIER LEAGUE RESULTS" : "WORLD CUP RESULTS";
  }
  const used = new Set([normalise(answer)]);
  const distractors = [];
  for (const candidate of shuffle(optionsSource, matchId + ":options")) {
    const key = normalise(candidate);
    if (!key || used.has(key)) continue;
    used.add(key);
    distractors.push(String(candidate));
    if (distractors.length === 4) break;
  }
  if (distractors.length !== 4) throw new Error("Could not create four distinct answer options for " + matchId);
  const options = shuffle([answer, ...distractors], matchId + ":final-options");
  const outcome = goals1 === goals2 ? "The match finished level." : winner + " won.";
  const explanation = "The recorded full-time score was " + scoreText + ": " + match.team1 + " " + scoreText + " " + match.team2 + ". " + outcome +
    " Played " + match.date + (match.round ? " (" + match.round + ")." : ".") + " The question uses the published match-result record.";
  return {
    id: "competition:" + matchId,
    tier,
    playerId: anchor,
    participantIds: [anchor],
    format: "STANDARD",
    region,
    category,
    question,
    answer,
    options,
    explanation,
    source
  };
}

const bank = JSON.parse(await readFile(bankPath, "utf8"));
if (bank.version !== 4 || !bank.tiers) throw new Error("Build the v4 player question bank before importing competition results.");

const englishData = new Map();
for (let start = 2010; start <= 2024; start++) {
  const season = start + "-" + String(start + 1).slice(-2);
  const url = "https://raw.githubusercontent.com/openfootball/football.json/" + FOOTBALL_COMMIT + "/" + season + "/en.1.json";
  const data = await fetchJson(url);
  const rows = (data.matches ?? []).filter(match => finalScore(match) && match.team1 && match.team2);
  if (rows.length < 300) throw new Error("Premier League season is incomplete or malformed: " + season + " (" + rows.length + " scored matches)");
  englishData.set(start, { name: data.name ?? "English Premier League " + seasonName(start), matches: rows });
}
const worldCupData = new Map();
for (const year of [1982, 1986, 1990, 1994, 1998, 2002, 2006, 2010, 2014, 2018, 2022]) {
  const url = "https://raw.githubusercontent.com/openfootball/worldcup.json/" + WORLDCUP_COMMIT + "/" + year + "/worldcup.json";
  const data = await fetchJson(url);
  const rows = (data.matches ?? []).filter(match => finalScore(match) && match.team1 && match.team2);
  if (rows.length < 45) throw new Error("World Cup result set is incomplete or malformed: " + year + " (" + rows.length + " scored matches)");
  worldCupData.set(year, { name: data.name ?? "FIFA World Cup " + year, matches: rows });
}

const usedMatches = new Set();
const competitions = {};
const competitionCounts = {};
for (const tier of TIERS) {
  const englishCandidates = [];
  for (const start of tierSeasons[tier]) {
    const dataset = englishData.get(start);
    englishCandidates.push(...dataset.matches.map(match => ({
      match, year: start, name: dataset.name, allMatches: dataset.matches,
      id: matchIdentity("Premier League", start, match)
    })));
  }
  const internationalCandidates = [];
  for (const year of tierWorldCups[tier]) {
    const dataset = worldCupData.get(year);
    internationalCandidates.push(...dataset.matches.map(match => ({
      match, year, name: dataset.name, allMatches: dataset.matches,
      id: matchIdentity("World Cup", year, match)
    })));
  }
  const select = (rows, count, salt) => {
    const result = [];
    for (const row of shuffle(rows, "PLAYGROUND-COMPETITION:" + tier + ":" + salt)) {
      const id = hash(row.id).slice(0, 20);
      if (usedMatches.has(id)) continue;
      usedMatches.add(id);
      result.push(row);
      if (result.length === count) break;
    }
    if (result.length !== count) throw new Error(tier + " competition pool shortfall: " + result.length + "/" + count);
    return result;
  };
  const english = select(englishCandidates, TARGET.ENGLISH, "ENGLISH");
  const international = select(internationalCandidates, TARGET.INTERNATIONAL, "WORLD-CUP");
  competitions[tier] = [
    ...english.map(row => makeQuestion(row.match, "ENGLISH", tier, row.name, row.year, row.allMatches, "OpenFootball football.json (CC0 1.0) · commit " + FOOTBALL_COMMIT)),
    ...international.map(row => makeQuestion(row.match, "INTERNATIONAL", tier, row.name, row.year, row.allMatches, "OpenFootball worldcup.json (CC0 1.0) · commit " + WORLDCUP_COMMIT))
  ];
  competitionCounts[tier] = {
    english: english.length,
    international: international.length,
    total: competitions[tier].length,
    uniqueMatches: new Set(competitions[tier].map(question => question.playerId)).size
  };
}
bank.competitions = competitions;
bank.meta.competitionCounts = competitionCounts;
bank.meta.competitionSources = {
  footballJson: { repository: "openfootball/football.json", commit: FOOTBALL_COMMIT, licence: "CC0-1.0", seasons: "2010/11–2024/25" },
  worldCupJson: { repository: "openfootball/worldcup.json", commit: WORLDCUP_COMMIT, licence: "CC0-1.0", tournaments: "1982–2022" }
};
await writeFile(bankPath, JSON.stringify(bank));
console.log("Added 1,200 competition-result questions:", competitionCounts);
