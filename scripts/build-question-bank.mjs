import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const manifestPath = resolve(root, "public/data/player-shards/manifest.json");
const outputPath = resolve(root, "public/data/question-bank.json");
const TARGET = 800;
const ENGLISH_TARGET = 720;
const INTERNATIONAL_TARGET = 80;
const ODD_ENGLISH = 48;
const ODD_INTERNATIONAL = 12;
const SOURCE = "OpenFootballBase-Data player/career archive";
const DISCLAIMER = "Source records are unverified and coverage varies; missing values are not zero.";

const normalise = value => String(value ?? "").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const stableNumber = value => parseInt(createHash("sha256").update(String(value)).digest("hex").slice(0, 8), 16);
const shuffled = (items, seed) => {
  const copy = [...items];
  let state = stableNumber(seed) || 1;
  for (let index = copy.length - 1; index > 0; index--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const at = state % (index + 1);
    [copy[index], copy[at]] = [copy[at], copy[index]];
  }
  return copy;
};
const unique = values => [...new Set(values.map(value => String(value ?? "").trim()).filter(Boolean))];
const number = value => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const ENGLISH_CLUB_MARKERS = ["arsenal", "aston villa", "barnsley", "birmingham city", "blackburn rovers", "blackpool", "bolton wanderers", "bournemouth", "brighton", "brentford", "burnley", "cardiff city", "charlton athletic", "chelsea", "coventry city", "crystal palace", "derby county", "everton", "fulham", "huddersfield town", "hull city", "ipswich town", "leeds united", "leicester city", "liverpool", "luton town", "manchester city", "manchester united", "middlesbrough", "newcastle united", "norwich city", "nottingham forest", "portsmouth", "qpr", "reading", "sheffield united", "sheffield wednesday", "southampton", "stoke city", "sunderland", "swansea city", "tottenham", "watford", "west bromwich", "west ham", "wigan athletic", "wolves", "bristol city", "bristol rovers", "doncaster rovers", "exeter city", "grimsby town", "lincoln city", "mansfield town", "millwall", "northampton town", "notts county", "oxford united", "peterborough united", "plymouth argyle", "port vale", "rotherham united", "stockport county", "walsall", "wycombe wanderers"].map(normalise);
const MAJOR_INTERNATIONAL_CLUB_MARKERS = ["real madrid", "barcelona", "bayern munich", "paris saint germain", "juventus", "inter milan", "ac milan", "atletico madrid", "borussia dortmund", "ajax", "benfica", "porto", "sporting cp", "napoli", "roma", "psv", "feyenoord"].map(normalise);
const hasClubMarker = (player, markers) => unique([...(player.clubs ?? []), player.currentClub, ...(player.spells ?? []).map(spell => spell.club)])
  .map(normalise).some(name => markers.some(marker => name.includes(marker)));
const regionOf = player => {
  const country = normalise(player.currentCountry);
  const league = normalise(player.currentLeague);
  const englishLeague = league.startsWith("efl") || league.includes("englishfootball") ||
    ["premierleague", "championship", "leagueone", "leaguetwo", "nationalleague"].includes(league);
  if (country.includes("england") || country.includes("angleterre") || englishLeague ||
      league.startsWith("eng") || hasClubMarker(player, ENGLISH_CLUB_MARKERS)) return "ENGLISH";
  if (hasClubMarker(player, MAJOR_INTERNATIONAL_CLUB_MARKERS)) return "INTERNATIONAL";
  return null;
};
const positionLabel = raw => {
  const p = normalise(raw);
  if (p.includes("goalkeeper") || p === "gk" || p === "keeper") return "Goalkeeper";
  if (p.includes("defender") || p.includes("defence") || p.includes("back") || p === "df") return "Defender";
  if (p.includes("midfielder") || p.includes("midfield") || p === "mf") return "Midfielder";
  if (p.includes("forward") || p.includes("striker") || p.includes("winger") || p.includes("attack") || p === "fw") return "Forward";
  return "";
};
const countryLabels = new Map([
  ["royaumeuni", "United Kingdom"], ["angleterre", "England"], ["ecosse", "Scotland"],
  ["paysdegalles", "Wales"], ["irlandedunord", "Northern Ireland"], ["italie", "Italy"],
  ["allemagne", "Germany"], ["espagne", "Spain"], ["bresil", "Brazil"],
  ["etatsunis", "United States"], ["turquie", "Türkiye"], ["paysbas", "Netherlands"],
  ["russie", "Russia"], ["argentine", "Argentina"], ["belgique", "Belgium"],
  ["grece", "Greece"], ["suisse", "Switzerland"], ["japon", "Japan"],
  ["arabiesaoudite", "Saudi Arabia"], ["republiquedecoree", "South Korea"],
  ["cotedivoire", "Ivory Coast"], ["republiquetcheque", "Czechia"]
]);
const displayCountry = value => {
  const raw = String(value ?? "").trim();
  return countryLabels.get(normalise(raw)) ?? raw;
};
const leagueLabels = new Map([
  ["fussballbundesliga", "Bundesliga"], ["2fussballbundesliga", "2. Bundesliga"],
  ["primeradivisiondeespana", "La Liga"], ["segundadivisiondeespana", "Segunda División"],
  ["championnatdefrancedefootball", "Ligue 1"],
  ["championnatdefrancedefootballdedeuxiemedivision", "Ligue 2"],
  ["campeonatobrasileiroseriea", "Brazilian Série A"], ["campeonatobrasileiroserieb", "Brazilian Série B"],
  ["primeiraliga", "Primeira Liga"], ["eredivisie", "Eredivisie"], ["superlig", "Süper Lig"],
  ["majorleaguesoccer", "Major League Soccer"], ["saudiproleague", "Saudi Pro League"],
  ["premierleague", "Premier League"], ["seriea", "Serie A"], ["serieb", "Serie B"],
  ["seriec", "Serie C"], ["seried", "Serie D"], ["eflchampionship", "EFL Championship"],
  ["eflleagueone", "EFL League One"], ["eflleaguetwo", "EFL League Two"]
]);
const displayLeague = value => {
  const raw = String(value ?? "").trim();
  return leagueLabels.get(normalise(raw)) ?? raw;
};

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (manifest.source !== "OpenFootballBase-Data" || !Array.isArray(manifest.shards) || manifest.playerCount < 50000) {
  throw new Error("The pinned player-shard manifest is missing or invalid.");
}
try {
  const existing = JSON.parse(await readFile(outputPath, "utf8"));
  if (existing.version === 5 && existing.sourceRelease === manifest.sourceRelease &&
      existing.meta?.targetPerTier === TARGET &&
      ["EASY", "MEDIUM", "HARD", "EXTREME"].every(tier =>
        existing.tiers?.[tier]?.length === TARGET &&
        existing.meta?.distribution?.[tier]?.english === ENGLISH_TARGET &&
        existing.meta?.distribution?.[tier]?.international === INTERNATIONAL_TARGET &&
        existing.meta?.distribution?.[tier]?.uniquePlayers >= 980 &&
        existing.meta?.distribution?.[tier]?.uniqueQuestions === TARGET &&
        existing.meta?.formatCounts?.[tier]?.oddOneOut === ODD_ENGLISH + ODD_INTERNATIONAL &&
        Object.keys(existing.meta?.categoryCounts?.[tier] ?? {}).length >= 4)) {
    console.log("Question bank already matches the current archive release and targets.");
    process.exit(0);
  }
} catch { /* Generate a fresh bank. */ }

const players = [];
for (const shard of manifest.shards) {
  const payload = JSON.parse(await readFile(resolve(root, "public/data/player-shards", shard.file), "utf8"));
  if (payload.source !== "OpenFootballBase-Data" || payload.releaseTag !== manifest.sourceRelease ||
      payload.licence !== "CC BY-SA 4.0" || !Array.isArray(payload.players) || payload.players.length !== shard.count) {
    throw new Error("Invalid player shard: " + shard.file);
  }
  players.push(...payload.players);
}
if (players.length !== manifest.playerCount) throw new Error("Player count does not match the static archive manifest.");
const normalizedNameCounts = new Map();
for (const player of players) {
  const key = normalise(player.name);
  if (key) normalizedNameCounts.set(key, (normalizedNameCounts.get(key) ?? 0) + 1);
}


const clubs = unique(players.flatMap(player => [...(player.clubs ?? []), player.currentClub]));
const nationalities = unique(players.map(player => player.nationality));
const leagues = unique(players.map(player => displayLeague(player.currentLeague)));
const countries = unique(players.map(player => displayCountry(player.currentCountry)));
const sortedNumbers = values => [...new Set(values.filter(value => value !== null).map(String))].sort((a, b) => Number(a) - Number(b));
const careerApps = sortedNumbers(players.map(player => number(player.appearances)));
const careerGoals = sortedNumbers(players.map(player => number(player.goals)));
const leagueGoals = sortedNumbers(players.map(player => number(player.leagueGoals)));
const caps = sortedNumbers(players.map(player => number(player.caps)));
const internationalGoals = sortedNumbers(players.map(player => number(player.internationalGoals)));
const careerYears = sortedNumbers(players.flatMap(player => [number(player.firstYear), number(player.lastYear)]));
const careerSpans = sortedNumbers(players.map(player => {
  const first = number(player.firstYear), last = number(player.lastYear);
  return first !== null && last !== null && last >= first ? last - first + 1 : null;
}));
const clubCounts = sortedNumbers(players.map(player => unique(player.clubs ?? []).length));
const spellCounts = sortedNumbers(players.map(player => (player.spells ?? []).length).filter(value => value > 0));

const pools = Object.fromEntries(["EASY", "MEDIUM", "HARD", "EXTREME"].map(tier => [tier, { ENGLISH: [], INTERNATIONAL: [] }]));
const add = (tier, player, region, idSuffix, category, question, answer, optionsSource, explanation, numeric = false) => {
  if (!answer || !player?.id || !player?.name || !Array.isArray(optionsSource) || !optionsSource.length) return;
  const answerText = String(answer).trim();
  const answerKey = normalise(answerText);
  let distractors = [];
  if (numeric) {
    const target = Number(answerText);
    let low = 0, high = optionsSource.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (Number(optionsSource[middle]) < target) low = middle + 1;
      else high = middle;
    }
    let left = low - 1, right = low;
    const used = new Set([answerKey]);
    while (distractors.length < 4 && (left >= 0 || right < optionsSource.length)) {
      const leftValue = left >= 0 ? optionsSource[left] : null;
      const rightValue = right < optionsSource.length ? optionsSource[right] : null;
      const takeLeft = leftValue !== null && (rightValue === null ||
        Math.abs(Number(leftValue) - target) <= Math.abs(Number(rightValue) - target));
      const candidate = String(takeLeft ? leftValue : rightValue);
      if (takeLeft) left--; else right++;
      const key = normalise(candidate);
      if (key && !used.has(key)) { used.add(key); distractors.push(candidate); }
    }
  } else {
    let state = stableNumber(player.id + ":" + idSuffix) || 1;
    const used = new Set([answerKey]);
    let attempts = 0;
    while (distractors.length < 4 && attempts < Math.min(128, optionsSource.length * 2)) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const candidate = String(optionsSource[state % optionsSource.length] ?? "").trim();
      const key = normalise(candidate);
      if (key && !used.has(key)) { used.add(key); distractors.push(candidate); }
      attempts++;
    }
    if (distractors.length < 4) {
      for (const raw of optionsSource) {
        const candidate = String(raw ?? "").trim();
        const key = normalise(candidate);
        if (key && !used.has(key)) { used.add(key); distractors.push(candidate); }
        if (distractors.length === 4) break;
      }
    }
  }
  if (distractors.length < 4) return;
  const options = shuffled([answerText, ...distractors], player.id + ":" + idSuffix + ":choices");
  pools[tier][region].push({
    id: player.id + ":" + idSuffix,
    tier, playerId: String(player.id), playerIds: [String(player.id)], format: "STANDARD", region, category,
    question, answer: answerText, options,
    explanation,
    source: SOURCE + " (CC BY-SA 4.0) · " + DISCLAIMER
  });
};
const isUsablePlayer = player => player.id && player.name && player.name !== "Unknown player" && !/^name:/i.test(player.id) && player.identityCollision !== true && player.identityConfidence !== "ambiguous_name_only" && player.identityConfidence !== "ambiguous_collision" && normalizedNameCounts.get(normalise(player.name)) === 1;
const EASY_TOP_LEAGUES = new Set([
  "premierleague", "eflchampionship", "eflleagueone", "eflleaguetwo", "fussballbundesliga", "seriea", "primadivisiondeespana",
  "primeradivisiondeespana", "championnatdefrancedefootball", "primeiraliga",
  "eredivisie", "superlig", "majorleaguesoccer", "saudiproleague",
  "campeonatobrasileiroseriea", "ligamx"
]);
const easyEligible = player => EASY_TOP_LEAGUES.has(normalise(player.currentLeague)) &&
  ((number(player.appearances) ?? 0) >= 100 || (number(player.goals) ?? 0) >= 25 ||
   (number(player.caps) ?? 0) >= 15 || (number(player.leagueGoals) ?? 0) >= 15);
const mediumEligible = player => (number(player.appearances) ?? 0) >= 120 || (player.clubs?.length ?? 0) >= 3;
const hardEligible = player => (player.careerGoalRows ?? player.goalRows ?? 0) > 0 ||
  (player.leagueGoalRows ?? 0) > 0 || (player.nationalRows ?? 0) > 0 || (number(player.appearances) ?? 0) >= 80;
const extremeEligible = player => number(player.firstYear) !== null ||
  number(player.internationalGoals) !== null || number(player.appearances) !== null || (player.spells?.length ?? 0) >= 2;

const diagnostics = {
  regionPlayers: { ENGLISH: 0, INTERNATIONAL: 0, UNCLASSIFIED: 0 },
  easyEligible: { ENGLISH: 0, INTERNATIONAL: 0 },
  countrySamples: new Map(),
  leagueSamples: new Map(),
  clubSamples: new Map()
};
for (const player of players) {
  if (!isUsablePlayer(player)) continue;
  const region = regionOf(player);
  diagnostics.regionPlayers[region ?? "UNCLASSIFIED"]++;
  const countryKey = String(player.currentCountry ?? "(blank)");
  const leagueKey = String(player.currentLeague ?? "(blank)");
  const clubKey = String(player.currentClub ?? "(blank)");
  diagnostics.countrySamples.set(countryKey, (diagnostics.countrySamples.get(countryKey) ?? 0) + 1);
  diagnostics.leagueSamples.set(leagueKey, (diagnostics.leagueSamples.get(leagueKey) ?? 0) + 1);
  diagnostics.clubSamples.set(clubKey, (diagnostics.clubSamples.get(clubKey) ?? 0) + 1);
  if (!region) continue;
  const careerClubs = unique(player.clubs ?? []);
  const latestClub = String(player.currentClub ?? "").trim();
  const firstClub = String(player.spells?.[0]?.club ?? careerClubs[0] ?? "").trim();
  const nationality = String(player.nationality ?? "").trim();
  const position = positionLabel(player.position);
  const league = displayLeague(player.currentLeague);
  const country = displayCountry(player.currentCountry);
  const appearances = number(player.appearances);
  const goals = number(player.goals);
  const recordedLeagueGoals = number(player.leagueGoals);
  const recordedCaps = number(player.caps);
  const recordedInternationalGoals = number(player.internationalGoals);
  const firstYear = number(player.firstYear);
  const lastYear = number(player.lastYear);
  const clubCount = careerClubs.length;
  const spellCount = (player.spells ?? []).length;

  if (easyEligible(player)) {
    diagnostics.easyEligible[region]++;
    if (nationality) add("EASY", player, region, "nationality", "PLAYER BASICS",
      "Which nationality is listed for " + player.name + "?", nationality, nationalities,
      player.name + " is listed with " + nationality + " nationality. The question uses the archive's latest available squad record.");
    if (latestClub) add("EASY", player, region, "latest-club", "PLAYER & CLUBS",
      "Which club is listed as " + player.name + "'s latest recorded club?", latestClub, clubs,
      latestClub + " is the latest club recorded for " + player.name + ". It is an archive record, not a live squad feed.");
    if (position) add("EASY", player, region, "position", "PLAYER BASICS",
      latestClub ? "Which position group is recorded for " + player.name + " at " + latestClub + "?" : "Which position group is recorded for " + player.name + "?",
      position, ["Goalkeeper", "Defender", "Midfielder", "Forward", "Utility player"],
      player.name + " is listed as a " + position.toLowerCase() + " in the source's squad record.");
    if (latestClub && league) add("EASY", player, region, "easy-latest-league", "LEAGUES",
      "Which league is listed for " + latestClub + ", the latest recorded club of " + player.name + "?", league, leagues,
      "The archive lists " + latestClub + " in " + league + ". This reflects the latest available club metadata.");
    if (latestClub && country) add("EASY", player, region, "easy-club-country", "LEAGUES",
      "Which country is listed for " + latestClub + ", the latest recorded club of " + player.name + "?", country, countries,
      "The archive lists " + latestClub + " in " + country + ". This reflects the latest available club metadata.");
  }

  if (mediumEligible(player)) {
    if (firstClub) add("MEDIUM", player, region, "earliest-club", "CAREER PATH",
      "Which club appears earliest in " + player.name + "'s available career record?", firstClub, clubs,
      firstClub + " is the earliest club in the available record for " + player.name + ". This is not necessarily their first-ever senior club.");
    if (clubCount >= 2) add("MEDIUM", player, region, "club-count", "CAREER STATISTICS",
      "How many distinct clubs are listed in " + player.name + "'s recorded career?", String(clubCount), clubCounts,
      player.name + " has " + clubCount + " distinct club names in the available career record.", true);
    if (league) add("MEDIUM", player, region, "latest-league", "LEAGUES",
      "Which league is listed for " + player.name + "'s latest recorded club?", league, leagues,
      "The archive associates " + latestClub + " with " + league + " in its latest club metadata.");
    if (country && latestClub) add("MEDIUM", player, region, "club-country", "CLUB GEOGRAPHY",
      "Which country is listed for " + latestClub + " in " + player.name + "'s latest club record?", country, countries,
      "The source's latest-club metadata associates " + latestClub + " with " + country + ".");
  }

  if (hardEligible(player)) {
    if (recordedLeagueGoals !== null && (player.leagueGoalRows ?? 0) > 0) add("HARD", player, region, "league-goals", "LEAGUE STATISTICS",
      "How many league goals are recorded for " + player.name + " across the available club-season rows?", String(recordedLeagueGoals), leagueGoals,
      "The source records " + recordedLeagueGoals + " league goals across the player's available league rows; this is not guaranteed to be a complete career total.", true);
    if (goals !== null && (player.careerGoalRows ?? player.goalRows ?? 0) > 0) add("HARD", player, region, "career-goals", "CAREER STATISTICS",
      "What career-goal total is recorded for " + player.name + " in the source's career rows?", String(goals), careerGoals,
      "The source records " + goals + " career-spell goals for " + player.name + "; coverage is not guaranteed complete.", true);
    if (recordedCaps !== null && (player.nationalRows ?? 0) > 0) add("HARD", player, region, "international-caps", "INTERNATIONAL RECORD",
      "How many international caps are recorded for " + player.name + "?", String(recordedCaps), caps,
      "The national-team rows record " + recordedCaps + " caps for " + player.name + ". National-team coverage varies.", true);
    if (appearances !== null && (player.careerAppearanceRows ?? player.appearanceRows ?? 0) > 0) add("HARD", player, region, "career-appearances", "CAREER STATISTICS",
      "What career-appearance total is recorded for " + player.name + " in the source's career rows?", String(appearances), careerApps,
      "The source records " + appearances + " career-spell appearances for " + player.name + "; coverage is not guaranteed complete.", true);
  }

  if (extremeEligible(player)) {
    if (firstYear !== null) add("EXTREME", player, region, "first-year", "CAREER CHRONOLOGY",
      "In which year does " + player.name + "'s earliest recorded career spell begin?", String(firstYear), careerYears,
      "The earliest career start year recorded for " + player.name + " is " + firstYear + ". Archive coverage varies by player.", true);
    if (lastYear !== null) add("EXTREME", player, region, "last-year", "CAREER CHRONOLOGY",
      "What is the latest year recorded in " + player.name + "'s career spells?", String(lastYear), careerYears,
      "The latest career year recorded for " + player.name + " is " + lastYear + ". Archive coverage varies by player.", true);
    if (firstYear !== null && lastYear !== null && lastYear >= firstYear) add("EXTREME", player, region, "career-span", "CAREER CHRONOLOGY",
      "Across how many calendar years does " + player.name + "'s recorded career span?", String(lastYear - firstYear + 1), careerSpans,
      "The available career record runs from " + firstYear + " to " + lastYear + ". This is a span, not necessarily continuous playing years.", true);
    if (recordedInternationalGoals !== null && (player.nationalRows ?? 0) > 0) add("EXTREME", player, region, "international-goals", "INTERNATIONAL RECORD",
      "How many international goals are recorded for " + player.name + "?", String(recordedInternationalGoals), internationalGoals,
      "The national-team rows record " + recordedInternationalGoals + " international goals for " + player.name + ". Coverage varies.", true);
    if (clubCount >= 2) add("EXTREME", player, region, "spell-count", "CLUB SPELLS",
      "How many separate club spells are listed for " + player.name + "?", String(spellCount), spellCounts,
      "The available career timeline lists " + spellCount + " club spells for " + player.name + ".", true);
  }
}

const tierEligibility = {
  EASY: easyEligible,
  MEDIUM: mediumEligible,
  HARD: hardEligible,
  EXTREME: extremeEligible
};
function buildOddOneOut(tier, region, count) {
  const eligible = players.filter(player => isUsablePlayer(player) && regionOf(player) === region &&
    tierEligibility[tier](player) && positionLabel(player.position) &&
    String(player.name ?? "").trim() && String(player.name).trim().length > 2);
  const used = new Set();
  const result = [];
  const names = new Set();
  for (let index = 0; index < count; index++) {
    const dimension = index % 2 === 0 ? "position" : "nationality";
    const traitOf = player => dimension === "position" ? positionLabel(player.position) : String(player.nationality ?? "").trim();
    const grouped = new Map();
    for (const player of shuffled(eligible.filter(player => !used.has(String(player.id))), tier + ":" + region + ":" + dimension + ":" + index)) {
      const trait = traitOf(player);
      const nameKey = normalise(player.name);
      if (!trait || !nameKey || names.has(nameKey)) continue;
      if (!grouped.has(trait)) grouped.set(trait, []);
      grouped.get(trait).push(player);
    }
    const major = [...grouped.entries()].filter(([, rows]) => rows.length >= 3)
      .sort((a, b) => b[1].length - a[1].length)[0];
    if (!major) break;
    const minor = [...grouped.entries()].filter(([trait, rows]) => trait !== major[0] && rows.length)
      .sort((a, b) => a[1].length - b[1].length)[0];
    if (!minor) break;
    const trio = major[1].slice(0, 3);
    const odd = minor[1][0];
    const group = [...trio, odd];
    if (group.some(player => used.has(String(player.id))) || new Set(group.map(player => normalise(player.name))).size !== 4) continue;
    group.forEach(player => { used.add(String(player.id)); names.add(normalise(player.name)); });
    const majorLabel = major[0];
    const minorLabel = minor[0];
    const clue = dimension === "position" ? "position" : "nationality";
    const explanation = trio.map(player => player.name).join(", ") + " are recorded as " + majorLabel +
      "; " + odd.name + " is recorded as " + minorLabel + ". The comparison uses the archive's " + clue + " field.";
    result.push({
      id: "odd:" + group.map(player => player.id).join(":"),
      tier, playerId: String(group[0].id), playerIds: group.map(player => String(player.id)),
      format: "ODD_ONE_OUT", region,
      category: "ODD ONE OUT / " + dimension.toUpperCase(),
      question: "Which player is the odd one out? Three are recorded as " + majorLabel + " by " + clue + ".",
      answer: odd.name,
      options: shuffled(group.map(player => player.name), "odd-options:" + group.map(player => player.id).join(":")),
      explanation,
      source: SOURCE + " (CC BY-SA 4.0) · " + DISCLAIMER
    });
  }
  if (result.length !== count) throw new Error(tier + " " + region + " Odd One Out shortfall: " + result.length + "/" + count);
  return { questions: result, playerIds: used };
}

const tiers = {};
const distribution = {};
const categoryCounts = {};
const formatCounts = {};
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const oneQuestionPerPlayer = (items, salt) => {
    const byPlayer = new Map();
    for (const item of items) {
      if (!byPlayer.has(item.playerId)) byPlayer.set(item.playerId, []);
      byPlayer.get(item.playerId).push(item);
    }
    const uniqueQuestions = [];
    for (const [playerId, candidates] of byPlayer) {
      uniqueQuestions.push(shuffled(candidates, salt + ":" + playerId)[0]);
    }
    return shuffled(uniqueQuestions, salt);
  };
  const oddEnglish = buildOddOneOut(tier, "ENGLISH", ODD_ENGLISH);
  const oddInternational = buildOddOneOut(tier, "INTERNATIONAL", ODD_INTERNATIONAL);
  const reserved = new Set([...oddEnglish.playerIds, ...oddInternational.playerIds]);
  const english = oneQuestionPerPlayer(pools[tier].ENGLISH.filter(item => !reserved.has(item.playerId)), "ENGLISH:" + tier).slice(0, ENGLISH_TARGET - ODD_ENGLISH);
  const international = oneQuestionPerPlayer(pools[tier].INTERNATIONAL.filter(item => !reserved.has(item.playerId)), "INTERNATIONAL:" + tier).slice(0, INTERNATIONAL_TARGET - ODD_INTERNATIONAL);
  if (english.length < ENGLISH_TARGET - ODD_ENGLISH || international.length < INTERNATIONAL_TARGET - ODD_INTERNATIONAL) {
    const top = map => [...map.entries()].sort((a,b) => b[1] - a[1]).slice(0,18).map(([value,count]) => value + " (" + count + ")");
    throw new Error(tier + " bank shortfall after Odd One Out reservation: " + english.length + "/" + (ENGLISH_TARGET - ODD_ENGLISH) +
      " English and " + international.length + "/" + (INTERNATIONAL_TARGET - ODD_INTERNATIONAL) +
      " standard questions. Diagnostics: regionPlayers=" + JSON.stringify(diagnostics.regionPlayers) +
      "; easyEligible=" + JSON.stringify(diagnostics.easyEligible) +
      "; countries=" + top(diagnostics.countrySamples).join(", ") +
      "; leagues=" + top(diagnostics.leagueSamples).join(", ") +
      "; clubs=" + top(diagnostics.clubSamples).join(", "));
  }
  const allEnglish = [...english, ...oddEnglish.questions];
  const allInternational = [...international, ...oddInternational.questions];
  tiers[tier] = shuffled([...allEnglish, ...allInternational], "PLAYGROUND-QUESTION-BANK-V3:" + tier);
  const participantIds = new Set(tiers[tier].flatMap(question => question.playerIds ?? [question.playerId]));
  const anchorIds = new Set(tiers[tier].map(question => question.playerId));
  if (tiers[tier].length !== TARGET || anchorIds.size !== TARGET || participantIds.size !== TARGET + ODD_ENGLISH * 3 + ODD_INTERNATIONAL * 3) {
    throw new Error(tier + " bank integrity failure: unexpected question, anchor or participant counts.");
  }
  categoryCounts[tier] = Object.fromEntries([...new Set(tiers[tier].map(question => question.category))].sort().map(category => [category, tiers[tier].filter(question => question.category === category).length]));
  formatCounts[tier] = { standard: tiers[tier].filter(question => question.format !== "ODD_ONE_OUT").length, oddOneOut: tiers[tier].filter(question => question.format === "ODD_ONE_OUT").length };
  distribution[tier] = { english: allEnglish.length, international: allInternational.length, total: tiers[tier].length, uniquePlayers: participantIds.size, uniqueQuestions: anchorIds.size };
}

const bank = {
  version: 5,
  source: manifest.source,
  sourceRelease: manifest.sourceRelease,
  sourceReleaseUrl: manifest.sourceReleaseUrl ?? manifest.releaseUrl,
  licence: manifest.licence,
  warnings: manifest.warnings ?? manifest.caveats ?? [],
  meta: {
    targetPerTier: TARGET,
    distribution,
    categoryCounts,
    formatCounts,
    regionalRule: "90% English-football records are identified through England/English competition metadata or a recorded English club career; the 10% international slice is restricted to major European clubs such as Real Madrid, Barcelona, Bayern Munich and Paris Saint-Germain.",
    identityRule: "Only source IDs with a unique normalized player name are eligible; name-only, duplicate-name and explicitly ambiguous identities are excluded.",
    note: "This is a player-knowledge mix, not a nationality split. Lesser-known overseas leagues are excluded from the international slice; mixed competition-result questions are reported separately."
  },
  tiers
};
await writeFile(outputPath, JSON.stringify(bank));
console.log("Built PLAYGROUND question bank:", distribution);
for (const tier of ["EASY", "MEDIUM", "HARD", "EXTREME"]) {
  const examples = tiers[tier].slice(0, 2).map(question => question.question + " → " + question.answer);
  console.log(tier + " examples:", examples.join(" | "));
}
