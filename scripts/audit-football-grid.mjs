import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {assignDistinctAnswers,canCompleteGridAfterPick,gridBoardHistoryKey} from "../src/footballGridCore.js";

const sampleA={archiveId:"matcher-a"},sampleB={archiveId:"matcher-b"},sampleC={archiveId:"matcher-c"};
const historyClue="PREM_EUROPE|arsenal,aston villa|barcelona,real madrid";
if(gridBoardHistoryKey("EASY",historyClue)!=="EASY|"+historyClue)throw new Error("Grid history key is not using the catalogue clue signature verbatim.");
const matching=assignDistinctAnswers([[sampleA,sampleB],[sampleA],[sampleB,sampleC]]);
if(!matching||new Set(matching.map(player=>player.archiveId)).size!==3)throw new Error("Distinct-answer matcher failed its reallocation test.");
if(assignDistinctAnswers([[sampleA],[sampleA]])!==null)throw new Error("Distinct-answer matcher accepted an impossible assignment.");
if(!Array.isArray(assignDistinctAnswers([]))||assignDistinctAnswers([]).length!==0)throw new Error("Distinct-answer matcher does not handle a completed board.");
const overlapCells=[[sampleA,sampleB],[sampleA],[sampleB,sampleC]];
if(canCompleteGridAfterPick(overlapCells,0,[],sampleA.archiveId))throw new Error("Grid completion guard allowed a valid-looking pick that strands another cell.");
if(!canCompleteGridAfterPick(overlapCells,0,[],sampleB.archiveId))throw new Error("Grid completion guard rejected a pick with a valid remaining assignment.");
const completedCellRegression=[[sampleA],[sampleB],[sampleC]];
if(!canCompleteGridAfterPick(completedCellRegression,1,[sampleA.archiveId],sampleB.archiveId,[0])) {
 throw new Error("Grid completion guard incorrectly treated an already completed cell as unfinished.");
}

const root=path.resolve("public/data/football-grid");
const manifest=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
const fail=message=>{console.error("Football Grid catalogue audit failed: "+message);process.exitCode=1;};
const expected=["EASY:PREM_PREM","EASY:PREM_EUROPE","EASY:PREM_NATION","EASY:NATION_PREM","HARD:PREM_PREM","HARD:PREM_EUROPE","HARD:PREM_NATION","HARD:NATION_PREM"];
if(manifest.format!=="playground-football-grid-catalogue-v1")throw new Error("Unsupported Football Grid catalogue format.");
if(manifest.source!=="OpenFootballBase-Data"||manifest.dataLicence!=="CC BY-SA 4.0 (Wikipedia-derived text); Wikidata-derived fields are CC0") {
  throw new Error("Football Grid source attribution or data licence is missing.");
}
if(!manifest.indexFile||!/^catalog-v1-[a-f0-9]{12}\.json$/.test(manifest.indexFile))throw new Error("Versioned catalogue filename is invalid.");
const raw=fs.readFileSync(path.join(root,manifest.indexFile),"utf8");
const hash=createHash("sha256").update(raw).digest("hex");
if(hash!==manifest.indexSha256)throw new Error("Football Grid catalogue SHA-256 does not match its manifest.");
const data=JSON.parse(raw);
if(data.format!==manifest.format||data.sourceRelease!==manifest.sourceRelease||
  data.sourceAssetSha256!==manifest.sourceAssetSha256||data.archivePlayerCount!==manifest.archivePlayerCount) {
  throw new Error("Football Grid catalogue metadata does not match its manifest.");
}
if(!Array.isArray(data.players)||data.players.length!==manifest.candidateDirectoryCount||
  data.players.length!==manifest.archivePlayerCount)throw new Error("The full archive player directory is incomplete.");
if(!Array.isArray(data.boards)||data.boards.length!==manifest.boardCount)throw new Error("The board catalogue count is inconsistent.");
const playersById=new Map(data.players.map(player=>[String(player.id),player]));
if(playersById.size!==data.players.length)throw new Error("Duplicate player IDs exist in the full archive directory.");
const counts=new Map(),seenClues=new Set(),seenAnswerSets=new Set();
let candidateRefs=0,sparseBoards=0,minCandidates=Infinity,maxCandidates=0;
for(const board of data.boards){
  const key=board.difficulty+":"+board.kind;
  counts.set(key,(counts.get(key)??0)+1);
  if(!expected.includes(key))throw new Error("Unexpected board combination: "+key);
  const expectedRowKind=board.kind==="NATION_PREM"?"nation":"club";
  const expectedColumnKind=board.kind==="PREM_NATION"?"nation":"club";
  if(board.rowKind!==expectedRowKind||board.columnKind!==expectedColumnKind)throw new Error("Grid axis direction does not match variant "+board.id);
  if(!Array.isArray(board.rows)||board.rows.length!==4||!Array.isArray(board.columns)||board.columns.length!==4) {
    throw new Error("Board does not have four row and four column clues: "+board.id);
  }
  if(!Array.isArray(board.answers)||board.answers.length!==4||
    board.answers.some(row=>!Array.isArray(row)||row.length!==4))throw new Error("Board does not have sixteen answer cells: "+board.id);
  if(!Array.isArray(board.solutionIds)||board.solutionIds.length!==16||
    new Set(board.solutionIds.map(String)).size!==16)throw new Error("Board does not have sixteen distinct solution identities: "+board.id);
  const ids=board.answers.flat();
  if(ids.length!==16||ids.some(cell=>!Array.isArray(cell)||cell.length===0))throw new Error("Board contains an empty intersection: "+board.id);
  let boardMin=Infinity,boardMax=0;
  ids.forEach((cell,index)=>{
    const distinct=[...new Set(cell.map(String))];
    if(distinct.length!==cell.length)throw new Error("Duplicate candidates in a cell: "+board.id+" / "+index);
    for(const id of distinct)if(!playersById.has(id))throw new Error("Unknown player ID in candidate cell: "+id);
    const solution=String(board.solutionIds[index]);
    if(!distinct.includes(solution))throw new Error("The assigned solution is not a valid candidate: "+board.id+" / "+index);
    candidateRefs+=distinct.length;boardMin=Math.min(boardMin,distinct.length);boardMax=Math.max(boardMax,distinct.length);
  });
  if(boardMin<2)throw new Error("Board contains a single-answer cell; every cell must have at least two valid players: "+board.id);
  if(boardMin<2)sparseBoards++;
  minCandidates=Math.min(minCandidates,boardMin);maxCandidates=Math.max(maxCandidates,boardMax);
  const clueSignature=board.kind+"|"+[...board.rows].map(x=>String(x).toLowerCase()).sort().join(",")+"|"+[...board.columns].map(x=>String(x).toLowerCase()).sort().join(",");
  if(clueSignature!==board.clueSignature)throw new Error("Stored clue signature does not match the visible clues: "+board.id);
  if(seenClues.has(key+"|"+clueSignature))throw new Error("Duplicate clue board found in one variant: "+board.id);
  seenClues.add(key+"|"+clueSignature);
  seenAnswerSets.add(key+"|"+clueSignature+"|"+ids.map(cell=>cell.map(String).join(".")).join(";"));
}
for(const key of expected){
  const actual=counts.get(key)??0;
  if(actual!==manifest.targetPerCombination)fail(key+" has "+actual+" boards; expected "+manifest.targetPerCombination+".");
}
if(manifest.archivePlayerCount!==60711)console.warn("Archive player count differs from the measured 60,711 baseline:",manifest.archivePlayerCount);
if(process.exitCode===1)throw new Error("One or more variant targets were not met.");
const report={
  status:"PASS",
  source:manifest.source,
  sourceRelease:manifest.sourceRelease,
  dataLicence:manifest.dataLicence,
  archivePlayers:manifest.archivePlayerCount,
  playerDirectoryEntries:data.players.length,
  boards:data.boards.length,
  uniqueClueBoards:seenClues.size,
  uniqueBoardAnswerSets:seenAnswerSets.size,
  variantCounts:Object.fromEntries(expected.map(key=>[key,counts.get(key)??0])),
  candidateReferences:candidateRefs,
  minimumCandidatesPerCell:minCandidates,
  maximumCandidatesPerCell:maxCandidates,
  boardsWithAnySingleAnswerCell:sparseBoards,
  catalogueBytes:manifest.indexBytes,
  catalogueSha256:hash,
  verifiedAt:new Date().toISOString()
};
fs.mkdirSync("reports",{recursive:true});
fs.writeFileSync("reports/football-grid-board-audit.json",JSON.stringify(report,null,2)+"\\n");
console.log(JSON.stringify(report,null,2));
