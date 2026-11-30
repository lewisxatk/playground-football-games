import { readFile } from "node:fs/promises";

const file = new URL("../public/data/career-file-special-pools.json", import.meta.url);
const archive = JSON.parse(await readFile(file, "utf8"));

if (archive.format !== "playground-career-file-special-pools" || archive.version !== 1) {
  throw new Error("Career File special-player archive format/version is invalid.");
}
if (!archive.meta || !String(archive.meta.license ?? "").includes("CC BY-SA 4.0")) {
  throw new Error("Career File special-player archive is missing CC BY-SA 4.0 attribution.");
}
if (!Array.isArray(archive.eflPlayers) || !Array.isArray(archive.worldPlayers)) {
  throw new Error("Career File special-player archive is missing a player pool.");
}
if (archive.eflPlayers.length < 100 || archive.worldPlayers.length < 100) {
  throw new Error("Career File requires at least 100 EFL and 100 world profiles.");
}
if (archive.meta.eflCount !== archive.eflPlayers.length || archive.meta.worldCount !== archive.worldPlayers.length) {
  throw new Error("Career File archive metadata counts do not match the actual player pools.");
}

const allIds = new Set();
function validatePool(players, category) {
  const localIds = new Set();
  for (const player of players) {
    if (!player.id || !/^Q\d+$/.test(player.id) || !player.name?.trim()) {
      throw new Error(category + " pool contains a player without a valid Wikidata identity/name.");
    }
    if (localIds.has(player.id) || allIds.has(player.id)) {
      throw new Error("Duplicate player identity across Career File special pools: " + player.id);
    }
    localIds.add(player.id);
    allIds.add(player.id);
    if (!Array.isArray(player.spells) || !player.spells.some(spell => spell.club?.trim() && (spell.startYear != null || spell.endYear != null))) {
      throw new Error(category + " pool contains a player without a dated club career: " + player.name);
    }
    if (Number(player.appearances ?? 0) < 20) {
      throw new Error(category + " pool contains a player below the minimum career appearance threshold: " + player.name);
    }
    if (category === "EFL") {
      if (player.hasEflCareer !== true || player.hasPremierLeagueCareer === true) {
        throw new Error("EFL category classification failed for " + player.name);
      }
    } else if (player.hasNonEnglishCareer !== true || player.hasEflCareer === true || player.hasPremierLeagueCareer === true) {
      throw new Error("World category classification failed for " + player.name);
    }
  }
}
validatePool(archive.eflPlayers, "EFL");
validatePool(archive.worldPlayers, "WORLD");

console.log(
  "Career File special archive valid:",
  archive.eflPlayers.length + " EFL,",
  archive.worldPlayers.length + " world,",
  allIds.size + " unique player identities."
);
