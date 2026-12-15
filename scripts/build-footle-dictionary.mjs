import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const dataRoot = path.join(root, "public/data/player-shards");
const manifest = JSON.parse(await readFile(path.join(dataRoot, "manifest.json"), "utf8"));
if (manifest.source !== "OpenFootballBase-Data" || !manifest.sourceRelease || !/^[a-f0-9]{64}$/i.test(manifest.sourceAssetSha256 ?? "")) {
  throw new Error("Footle requires a source-pinned OpenFootballBase player archive.");
}
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const normalise = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, "");
const stable = (value) => createHash("sha256").update(String(value)).digest("hex");
const unique = (values) => [...new Set(values.map(value => String(value ?? "").trim()).filter(Boolean))];
const ENGLISH_CLUBS = new Set([
  "Arsenal","Aston Villa","Barnsley","Birmingham City","Blackburn Rovers","Blackpool","Bolton Wanderers","Bournemouth","Brighton","Brighton and Hove Albion","Brentford","Burnley","Cardiff City","Charlton Athletic","Chelsea","Coventry City","Crystal Palace","Derby County","Everton","Fulham","Huddersfield Town","Hull City","Ipswich Town","Leeds United","Leicester City","Liverpool","Luton Town","Manchester City","Manchester United","Middlesbrough","Newcastle United","Norwich City","Nottingham Forest","Oldham Athletic","Portsmouth","Queens Park Rangers","Reading","Sheffield United","Sheffield Wednesday","Southampton","Stoke City","Sunderland","Swansea City","Tottenham Hotspur","Watford","West Bromwich Albion","West Ham United","Wigan Athletic","Wimbledon","Wolverhampton Wanderers","Accrington Stanley","Blackpool","Bradford City","Bristol City","Bristol Rovers","Burton Albion","Cambridge United","Carlisle United","Cheltenham Town","Colchester United","Crawley Town","Crewe Alexandra","Doncaster Rovers","Exeter City","Fleetwood Town","Gillingham","Grimsby Town","Harrogate Town","Leyton Orient","Lincoln City","Mansfield Town","Milton Keynes Dons","Morecambe","Newport County","Northampton Town","Notts County","Oxford United","Peterborough United","Plymouth Argyle","Port Vale","Rotherham United","Salford City","Shrewsbury Town","Stevenage","Stockport County","Tranmere Rovers","Walsall","Wycombe Wanderers","AFC Wimbledon"
].map(value => normalise(value)));
const EUROPEAN_CLUBS = new Set([
  "Ajax","PSV","Feyenoord","Real Madrid","Barcelona","Atletico Madrid","Athletic Bilbao","Sevilla","Valencia","Villarreal","Bayern Munich","Borussia Dortmund","Bayer Leverkusen","RB Leipzig","Juventus","Inter","Inter Milan","AC Milan","Napoli","Roma","Lazio","Paris Saint-Germain","Marseille","Monaco","Benfica","Porto","Sporting CP","Celtic","Rangers","Galatasaray","Fenerbahce","Besiktas"
].map(value => normalise(value)));
const TOP_LEAGUES = new Set([
  "premierleague","eflchampionship","eflleagueone","eflleaguetwo","championship","leagueone","leaguetwo",
  "laliga","primadivisiondeespana","fussballbundesliga","bundesliga","seriea","ligue1","eredivisie"
]);
function surnameFromName(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  return parts.at(-1) ?? "";
}
function playerRegion(player) {
  const clubs = unique([...(player.clubs ?? []), ...(player.spells ?? []).map(spell => spell.club)]);
  const keys = clubs.map(normalise);
  const league = normalise(player.currentLeague);
  const english = keys.some(club => ENGLISH_CLUBS.has(club)) || ["england","eng","unitedkingdom"].includes(normalise(player.currentCountry)) ||
    ["premierleague","eflchampionship","eflleagueone","eflleaguetwo","championship","leagueone","leaguetwo"].includes(league);
  const international = keys.some(club => EUROPEAN_CLUBS.has(club)) || TOP_LEAGUES.has(league);
  if (english) return "ENGLISH";
  if (international) return "INTERNATIONAL";
  return "";
}
function rank(player) {
  const appearances = Number(player.appearances);
  const spellCount = Array.isArray(player.spells) ? player.spells.length : 0;
  const years = player.firstYear != null && player.lastYear != null && Number.isFinite(Number(player.firstYear)) && Number.isFinite(Number(player.lastYear))
    ? Math.max(0, Number(player.lastYear) - Number(player.firstYear)) : 0;
  return (Number.isFinite(appearances) ? Math.min(10000, appearances) : 0) + spellCount * 90 + years * 6 +
    (player.nationality ? 20 : 0) + (player.position ? 10 : 0);
}
const people = [];
const seenIds = new Set();
for (const shard of manifest.shards ?? []) {
  const raw = await readFile(path.join(dataRoot, shard.file), "utf8");
  if (sha256(raw) !== shard.sha256) throw new Error("Player shard checksum mismatch: " + shard.file);
  const payload = JSON.parse(raw);
  if (payload.releaseTag !== manifest.sourceRelease || payload.source !== manifest.source || !Array.isArray(payload.players) || payload.players.length !== shard.count) {
    throw new Error("Player shard metadata mismatch: " + shard.file);
  }
  for (const player of payload.players) {
    const id = String(player.id ?? "");
    if (!id || seenIds.has(id)) throw new Error("Missing or duplicate player ID while building Footle: " + id);
    seenIds.add(id);
    if (!/^Q[1-9][0-9]*$/.test(id) || player.identityCollision === true) continue;
    const name = String(player.name ?? "").trim();
    const word = normalise(surnameFromName(name));
    if (!name || (word.length !== 5 && word.length !== 6)) continue;
    const region = playerRegion(player);
    if (!region) continue;
    people.push({
      id, word, name,
      nationality: String(player.nationality ?? "").trim() || "Not listed",
      position: String(player.position ?? "").trim() || "Not listed",
      league: String(player.currentLeague ?? "").trim() || String(player.currentCountry ?? "").trim() || "Not listed",
      clubs: unique([...(player.clubs ?? []), ...(player.spells ?? []).map(spell => spell.club)]),
      firstYear: player.firstYear != null && Number.isFinite(Number(player.firstYear)) ? Number(player.firstYear) : null,
      lastYear: player.lastYear != null && Number.isFinite(Number(player.lastYear)) ? Number(player.lastYear) : null,
      englishLeague: region === "ENGLISH",
      rank: rank(player),
      aliases: Array.isArray(player.aliases) ? player.aliases : []
    });
  }
}
const bestByWord = new Map();
for (const player of people) {
  const current = bestByWord.get(player.word);
  if (!current || Number(player.englishLeague) > Number(current.englishLeague) ||
      (player.englishLeague === current.englishLeague && player.rank > current.rank) ||
      (player.englishLeague === current.englishLeague && player.rank === current.rank && player.name.localeCompare(current.name) < 0)) {
    bestByWord.set(player.word, player);
  }
}
const candidates = [...bestByWord.values()];
const english = candidates.filter(player => player.englishLeague).sort((a,b) => b.rank-a.rank || stable(a.id).localeCompare(stable(b.id)));
const international = candidates.filter(player => !player.englishLeague).sort((a,b) => b.rank-a.rank || stable(a.id).localeCompare(stable(b.id)));
const answerCount = Math.min(800, Math.floor(english.length / 0.75), Math.floor(international.length / 0.25));
if (answerCount < 500) {
  throw new Error("Footle needs at least 500 unique QID-backed surnames with a 75/25 English/international mix. Found " +
    JSON.stringify({ uniqueSurnames: candidates.length, english: english.length, international: international.length, possibleAnswers: answerCount }));
}
const englishCount = Math.round(answerCount * 0.75);
const selected = [
  ...english.slice(0, englishCount),
  ...international.slice(0, answerCount - englishCount)
].sort((a,b) => a.word.localeCompare(b.word));
const accepted = new Set();
for (const player of people) {
  accepted.add(player.word);
  for (const alias of player.aliases) {
    const value = normalise(typeof alias === "string" ? alias : alias?.title);
    if (value.length === 5 || value.length === 6) accepted.add(value);
  }
}
for (const player of selected) accepted.add(player.word);
const answers = selected.map(({id,word,name,nationality,position,league,clubs,firstYear,lastYear,englishLeague}) => ({
  id, word, name, nationality, position, league, clubs, firstYear, lastYear, englishLeague
}));
const output = {
  format: "playground-footle-dictionary",
  version: 1,
  source: manifest.source,
  sourceRelease: manifest.sourceRelease,
  sourceReleaseUrl: manifest.sourceReleaseUrl ?? manifest.releaseUrl,
  sourceAssetSha256: manifest.sourceAssetSha256,
  dataLicence: "Mixed: CC BY-SA 4.0 for Wikipedia-derived player career fields; CC0 for Wikidata-derived identities",
  warnings: [
    "Player career details and club associations are source-reported, not independently audited official statistics.",
    "Answer words are unique normalized five- or six-letter surnames linked to exact Wikidata QIDs.",
    "The daily answer deck is 75% English-football career associations and 25% major European-football associations."
  ],
  meta: {
    answerCount: answers.length,
    uniqueAcceptedGuesses: accepted.size,
    englishAnswers: answers.filter(player => player.englishLeague).length,
    internationalAnswers: answers.filter(player => !player.englishLeague).length,
    englishShare: answers.filter(player => player.englishLeague).length / answers.length,
    sourcePlayerCount: people.length,
    sourceUniqueSurnames: candidates.length
  },
  answers,
  acceptedWords: [...accepted].sort()
};
const outputPath = path.join(root, "public/data/footle-dictionary.json");
await writeFile(outputPath, JSON.stringify(output), "utf8");
console.log(JSON.stringify({path:"public/data/footle-dictionary.json",...output.meta,sourceRelease:output.sourceRelease,bytes:Buffer.byteLength(JSON.stringify(output))}));
