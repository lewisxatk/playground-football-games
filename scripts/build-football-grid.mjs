import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {buildGridPuzzle,archiveSeedHash,gridGenerationDiagnostics,displayNationLabel} from "../src/footballGridCore.js";

const root=path.resolve("public/data/player-shards");
const manifest=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
const sha256=value=>createHash("sha256").update(value).digest("hex");
const validLicence = manifest.format==="playground-player-shards-v1"
  ? manifest.dataLicence==="CC BY-SA 4.0"
  : manifest.format==="playground-player-shards-v2" && String(manifest.dataLicence??"").startsWith("Mixed: CC BY-SA 4.0");
if(manifest.source!=="OpenFootballBase-Data"||!validLicence||!manifest.sourceRelease||!manifest.sourceAssetSha256) {
  throw new Error("Player archive manifest is missing its source, release, licence or immutable asset hash.");
}
const shards=manifest.shards.map(shard=>{
  const raw=fs.readFileSync(path.join(root,shard.file),"utf8");
  if(sha256(raw)!==shard.sha256)throw new Error("Player archive shard hash mismatch: "+shard.file);
  const payload=JSON.parse(raw);
  if(payload.source!=="OpenFootballBase-Data"||payload.releaseTag!==manifest.sourceRelease||
    payload.licence!=="CC BY-SA 4.0"||payload.players.length!==shard.count) {
    throw new Error("Invalid archive shard: "+shard.file);
  }
  return payload.players;
});
const unique=[...new Map(shards.flat().filter(p=>p?.id&&typeof p.name==="string"&&p.name.trim()).map(p=>[String(p.id),p])).values()];
if(unique.length!==manifest.playerCount)throw new Error("Archive count mismatch: "+unique.length+" vs "+manifest.playerCount);
const normalise=value=>String(value??"").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
const nameCounts=new Map();
for(const player of unique){const key=normalise(player.name);nameCounts.set(key,(nameCounts.get(key)??0)+1);}
const ambiguousNamesExcluded=unique.filter(player=>(nameCounts.get(normalise(player.name))??0)>1).length;
const players=unique.filter(player=>(nameCounts.get(normalise(player.name))??0)===1).map(p=>({...p,archiveId:String(p.id)}));
const premNames=["Arsenal","Aston Villa","Barnsley","Birmingham City","Blackburn Rovers","Blackpool","Bolton Wanderers","Bournemouth","AFC Bournemouth","Bradford City","Brighton","Brighton and Hove Albion","Burnley","Cardiff City","Charlton Athletic","Chelsea","Coventry City","Crystal Palace","Derby County","Everton","Fulham","Huddersfield Town","Hull City","Ipswich Town","Leeds United","Leicester City","Liverpool","Manchester City","Manchester United","Middlesbrough","Newcastle United","Norwich City","Nottingham Forest","Oldham Athletic","Portsmouth","Queens Park Rangers","Reading","Sheffield United","Sheffield Wednesday","Southampton","Stoke City","Sunderland","Swansea City","Tottenham Hotspur","Watford","West Bromwich Albion","West Ham United","Wigan Athletic","Wimbledon","Wolverhampton Wanderers"];
const clubKey=value=>normalise(value).replace(/(?:footballclub|fc|afc)$/,"");
const premKeys=new Set(premNames.map(clubKey));
const nationClubCounts=new Map();
let playersWithPremClub=0,playersWithPremClubAndNation=0;
for(const player of players){
 const clubs=[...new Set((player.clubs??[]).map(clubKey).filter(key=>premKeys.has(key)))];
 if(clubs.length)playersWithPremClub++;
 if(clubs.length&&player.nationality&&player.nationality!=="Unlisted"){
  playersWithPremClubAndNation++;
  const nation=normalise(player.nationality);
  const clubSet=nationClubCounts.get(nation)??new Map();
  for(const club of clubs)clubSet.set(club,(clubSet.get(club)??0)+1);
  nationClubCounts.set(nation,clubSet);
 }
}
console.log("Football Grid source coverage:",JSON.stringify({
 generationPlayers:players.length,playersWithPremClub,playersWithPremClubAndNation,
 premierLeagueClubsPresent:new Set([...nationClubCounts.values()].flatMap(m=>[...m.keys()])).size,
 topNations:[...nationClubCounts].map(([nation,clubs])=>({nation,clubs:clubs.size,players:[...clubs.values()].reduce((a,b)=>a+b,0)})).sort((a,b)=>b.clubs-a.clubs||b.players-a.players).slice(0,20)
},null,2));
const targetPerCombination=260;
const maxSeedAttempts=targetPerCombination*5;
const combinations=[];
const allBoards=[];
const playerIndex=unique.map(p=>({
  id:String(p.id),
  name:p.name.trim(),
  fullName:typeof p.fullName==="string"?p.fullName.trim():"",
  nationality:typeof p.nationality==="string"?displayNationLabel(p.nationality):"",
  club:typeof p.currentClub==="string"?p.currentClub:""
}));
const results=[];
for(const difficulty of ["EASY","HARD"]){
 for(const kind of ["PREM_PREM","PREM_EUROPE","PREM_NATION"]){
  const seen=new Set();
  const boards=[];
  let seedsTried=0,failedSeeds=0,duplicateSeeds=0,invalidBoards=0,sparseBoards=0;
  while(boards.length<targetPerCombination&&seedsTried<maxSeedAttempts){
    const attempt=seedsTried++;
    const seed=archiveSeedHash("PLAYGROUND-FOOTBALL-GRID:"+manifest.sourceAssetSha256+":"+difficulty+":"+kind+":"+attempt);
    const puzzle=buildGridPuzzle(players,difficulty,kind,seed);
    if(!puzzle){failedSeeds++;continue;}
    const flat=puzzle.answers.flat();
    const solutionIds=puzzle.solutions.map(p=>String(p.archiveId));
    if(flat.length!==16||solutionIds.length!==16||new Set(solutionIds).size!==16||
      flat.some(cell=>!cell.length)||flat.some((cell,i)=>!cell.some(p=>String(p.archiveId)===solutionIds[i]))) {
      invalidBoards++;continue;
    }
    const clueSignature=kind+"|"+[...puzzle.rows].map(x=>x.toLocaleLowerCase()).sort().join(",")+"|"+[...puzzle.columns].map(x=>x.toLocaleLowerCase()).sort().join(",");
    if(seen.has(clueSignature)){duplicateSeeds++;continue;}
    seen.add(clueSignature);
    const candidateIds=puzzle.answers.map(row=>row.map(cell=>[...new Set(cell.map(p=>String(p.archiveId)))]));
    const counts=candidateIds.flat().map(cell=>cell.length);
    if(counts.some(count=>count<2))sparseBoards++;
    const board={
      id:difficulty.toLowerCase()+"-"+kind.toLowerCase()+"-"+String(boards.length+1).padStart(3,"0"),
      difficulty,kind,rows:puzzle.rows,columns:puzzle.columns,rowKind:puzzle.rowKind??"club",columnKind:puzzle.columnKind,
      answers:candidateIds,solutionIds,clueSignature,
      minimumCandidates:Math.min(...counts),
      maximumCandidates:Math.max(...counts)
    };
    boards.push(board);
  }
  if(boards.length<targetPerCombination){
    console.error("Football Grid generation diagnostics:",JSON.stringify(gridGenerationDiagnostics));
    throw new Error("Could not build "+targetPerCombination+" unique "+difficulty+" "+kind+" boards. Built "+boards.length+" after "+seedsTried+" seeds.");
  }
  combinations.push({difficulty,kind,count:boards.length});
  allBoards.push(...boards);
  results.push({
    difficulty,kind,target:targetPerCombination,boards:boards.length,seedsTried,
    failedSeeds,duplicateSeeds,invalidBoards,sparseBoards,
    uniqueClueBoards:new Set(boards.map(b=>b.clueSignature)).size,
    minimumCandidates:Math.min(...boards.map(b=>b.minimumCandidates))
  });
 }
}
// Add the reverse Nations × Premier League Clubs orientation by transposing
// verified PREM × NATIONS boards. This preserves the exact same candidate cells
// and 16 unique assigned players, rather than generating or inventing new answers.
const nationPremBoards = allBoards.filter(board => board.kind === "PREM_NATION").map((board, index) => {
  const rows = [...board.columns];
  const columns = [...board.rows];
  const answers = Array.from({length:4}, (_, r) => Array.from({length:4}, (_, c) => board.answers[c][r]));
  const solutionIds = Array.from({length:4}, (_, r) => Array.from({length:4}, (_, c) => board.solutionIds[c * 4 + r])).flat();
  const clueSignature = "NATION_PREM|" + [...rows].map(value => String(value).toLowerCase()).sort().join(",") + "|" +
    [...columns].map(value => String(value).toLowerCase()).sort().join(",");
  return {
    id: board.difficulty.toLowerCase() + "-nation-prem-" + String(index % targetPerCombination + 1).padStart(3, "0"),
    difficulty: board.difficulty,
    kind: "NATION_PREM",
    rows,
    columns,
    rowKind: "nation",
    columnKind: "club",
    answers,
    solutionIds,
    clueSignature,
    minimumCandidates: board.minimumCandidates,
    maximumCandidates: board.maximumCandidates
  };
});
for (const difficulty of ["EASY","HARD"]) {
  const boards = nationPremBoards.filter(board => board.difficulty === difficulty);
  if (boards.length !== targetPerCombination) throw new Error("Nations × Premier League catalogue is incomplete: " + difficulty + " has " + boards.length);
  combinations.push({difficulty,kind:"NATION_PREM",count:boards.length});
  allBoards.push(...boards);
  results.push({
    difficulty,kind:"NATION_PREM",target:targetPerCombination,boards:boards.length,
    seedsTried:boards.length,failedSeeds:0,duplicateSeeds:0,invalidBoards:0,sparseBoards:0,
    uniqueClueBoards:new Set(boards.map(board=>board.clueSignature)).size,
    minimumCandidates:Math.min(...boards.map(board=>board.minimumCandidates))
  });
}
const generatedAt=new Date().toISOString();
const data={
  format:"playground-football-grid-catalogue-v1",
  source:manifest.source,
  sourceRelease:manifest.sourceRelease,
  sourceReleaseUrl:manifest.sourceReleaseUrl??manifest.releaseUrl,
  sourceAssetSha256:manifest.sourceAssetSha256,
  dataLicence:manifest.licence,
  attribution:"OpenFootballBase-Data. Wikipedia-derived career text is CC BY-SA 4.0; Wikidata-derived fields are CC0.",
  archivePlayerCount:unique.length,
  players:playerIndex,
  boards:allBoards
};
const outputDir=path.resolve("public/data/football-grid");
fs.mkdirSync(outputDir,{recursive:true});
const dataText=JSON.stringify(data);
const indexSha256=sha256(dataText);
const file="catalog-v1-"+indexSha256.slice(0,12)+".json";
for(const existing of fs.readdirSync(outputDir)){
  if(existing.startsWith("catalog-v1-")&&existing.endsWith(".json")&&existing!==file)fs.unlinkSync(path.join(outputDir,existing));
}
fs.writeFileSync(path.join(outputDir,file),dataText);
const outputManifest={
  format:data.format,source:data.source,sourceRelease:data.sourceRelease,
  sourceReleaseUrl:data.sourceReleaseUrl,sourceAssetSha256:data.sourceAssetSha256,
  dataLicence:data.dataLicence,archivePlayerCount:unique.length,
  candidateDirectoryCount:playerIndex.length,boardCount:allBoards.length,
  targetPerCombination,combinations,indexFile:file,indexSha256,
  indexBytes:Buffer.byteLength(dataText),generationPoolPlayers:players.length,
  ambiguousNamesExcluded,
  generatedAt,
  warnings:manifest.warnings??[]
};
fs.writeFileSync(path.join(outputDir,"manifest.json"),JSON.stringify(outputManifest,null,2)+"\n");
const answerSetSignatures=new Set(allBoards.map(board=>board.clueSignature+"|"+board.answers.map(row=>row.map(cell=>cell.join(".")).join(",")).join(";")));
const report={
  generatedAt,source:data.source,release:data.sourceRelease,
  archivePlayers:unique.length,playerDirectoryEntries:playerIndex.length,
  generationPoolPlayers:players.length,ambiguousNamesExcluded,
  shardCount:shards.length,targetPerCombination,boardCount:allBoards.length,
  uniqueClueBoards:new Set(allBoards.map(board=>board.clueSignature)).size,
  uniqueBoardAnswerSets:answerSetSignatures.size,
  results,manifest:outputManifest
};
fs.mkdirSync("reports",{recursive:true});
fs.writeFileSync("reports/football-grid-board-audit.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report,null,2));
