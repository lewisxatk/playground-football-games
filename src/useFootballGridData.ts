import {useCallback,useEffect,useState} from "react";

export type GridArchivePlayer={
  archiveId:string;
  name:string;
  fullName:string;
  surname:string;
  nationality:string;
  club:string;
};

export type GridCatalogueBoard={
  id:string;
  difficulty:"EASY"|"HARD";
  kind:"PREM_PREM"|"PREM_EUROPE"|"PREM_NATION"|"NATION_PREM";
  rowKind:"club"|"nation";
  rows:string[];
  columns:string[];
  columnKind:"nation"|"club";
  answers:string[][][];
  solutionIds:string[];
  clueSignature:string;
  minimumCandidates:number;
  maximumCandidates:number;
};

export type FootballGridManifest={
  format:string;
  source:string;
  sourceRelease:string;
  sourceReleaseUrl?:string;
  sourceAssetSha256:string;
  dataLicence:string;
  archivePlayerCount:number;
  candidateDirectoryCount:number;
  boardCount:number;
  targetPerCombination:number;
  combinations:{difficulty:string;kind:string;count:number}[];
  indexFile:string;
  indexSha256:string;
  indexBytes:number;
  warnings?:string[];
};

export type FootballGridData={
  manifest:FootballGridManifest;
  players:GridArchivePlayer[];
  boards:GridCatalogueBoard[];
};

type RawPlayer={id:string;name:string;fullName?:string;nationality?:string;club?:string};
type RawCatalogue={
  format:string;
  source:string;
  sourceRelease:string;
  sourceAssetSha256:string;
  archivePlayerCount:number;
  players:RawPlayer[];
  boards:GridCatalogueBoard[];
};

let cataloguePromise:Promise<FootballGridData>|null=null;

async function loadCatalogue():Promise<FootballGridData>{
  const manifestResponse=await fetch("/data/football-grid/manifest.json",{cache:"no-cache"});
  if(!manifestResponse.ok)throw new Error("The Football Grid catalogue is not available ("+manifestResponse.status+").");
  const manifest=await manifestResponse.json() as FootballGridManifest;
  if(manifest.format!=="playground-football-grid-catalogue-v1"||
    manifest.source!=="OpenFootballBase-Data"||
    manifest.dataLicence!=="CC BY-SA 4.0 (Wikipedia-derived text); Wikidata-derived fields are CC0"||
    !manifest.sourceRelease||!manifest.sourceAssetSha256||
    !Array.isArray(manifest.combinations)||!Array.isArray(manifest.warnings)||
    !/^catalog-v1-[a-f0-9]{12}\.json$/.test(manifest.indexFile??"")) {
    throw new Error("The Football Grid catalogue manifest is incomplete or uses an unsupported source.");
  }
  const response=await fetch("/data/football-grid/"+manifest.indexFile,{cache:"force-cache"});
  if(!response.ok)throw new Error("The full-archive Football Grid data could not be loaded ("+response.status+").");
  const bytes=await response.arrayBuffer();
  if(globalThis.crypto?.subtle){
    const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
    const actualHash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
    if(actualHash!==manifest.indexSha256)throw new Error("The Football Grid catalogue failed its integrity check. Reload the page to retry.");
  }
  const raw=JSON.parse(new TextDecoder().decode(bytes)) as RawCatalogue;
  if(raw.format!==manifest.format||raw.source!==manifest.source||
    raw.sourceRelease!==manifest.sourceRelease||raw.sourceAssetSha256!==manifest.sourceAssetSha256||
    raw.archivePlayerCount!==manifest.archivePlayerCount||
    !Array.isArray(raw.players)||raw.players.length!==manifest.candidateDirectoryCount||
    !Array.isArray(raw.boards)||raw.boards.length!==manifest.boardCount) {
    throw new Error("The Football Grid data does not match its versioned manifest. Refresh the page to retry.");
  }
  const players=raw.players.map(player=>{
    const name=String(player.name??"").trim();
    const fullName=String(player.fullName??"").trim();
    return {
      archiveId:String(player.id),
      name,
      fullName,
      surname:(name.split(/\s+/).filter(Boolean).at(-1)??name),
      nationality:String(player.nationality??""),
      club:String(player.club??"")
    };
  }).filter(player=>player.archiveId&&player.name);
  const ids=new Set(players.map(player=>player.archiveId));
  if(ids.size!==players.length||players.length!==manifest.archivePlayerCount) {
    throw new Error("The player directory has duplicate IDs or does not cover the full archive.");
  }
  return {manifest,players,boards:raw.boards.map(board=>({...board,rowKind:board.rowKind??(board.kind==="NATION_PREM"?"nation":"club")}))};
}

export function useFootballGridData(enabled=true){
  const [data,setData]=useState<FootballGridData|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!enabled){setLoading(false);return;}
    let live=true;
    setLoading(true);setError("");
    if(!cataloguePromise)cataloguePromise=loadCatalogue().catch(problem=>{cataloguePromise=null;throw problem;});
    cataloguePromise.then(result=>{if(live)setData(result);})
      .catch(problem=>{if(live)setError(problem instanceof Error?problem.message:"Football Grid data could not be opened.");})
      .finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[enabled,attempt]);
  const retry=useCallback(()=>{
    cataloguePromise=null;
    setData(null);setError("");setAttempt(value=>value+1);
  },[]);
  return {data,loading,error,retry};
}
