import { useCallback, useEffect, useState } from "react";
import { getArchiveGamePlayers, type ArchiveGamePlayer } from "./careerFileData";
import { verifiedJsonBytes } from "./verifiedJson";

const memoryPools = new Map<string, Promise<ArchiveGamePlayer[]>>();
const DB_NAME = "playground-football-cache";
const STORE_NAME = "player-pools";
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const ASSET_TIMEOUT_MS = 20_000;

async function fetchAsset(url:string,cache:RequestCache):Promise<Response>{
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),ASSET_TIMEOUT_MS);
  try{return await fetch(url,{cache,signal:controller.signal});}
  catch(error){
    if(error instanceof DOMException&&error.name==="AbortError")throw new Error("Football data request timed out. Check your connection and retry.");
    throw error;
  }finally{window.clearTimeout(timer);}
}

// Keep game samples stable and safe: a duplicate ID or explicitly ambiguous
// identity must never become a second answer card or silently merge namesakes.
function identitySafePlayers(players: ArchiveGamePlayer[]): ArchiveGamePlayer[] {
  const seen = new Set<string>();
  const safe: ArchiveGamePlayer[] = [];
  for (const player of players) {
    if (!player?.id || !player.name || player.identityCollision === true ||
        player.identityConfidence === "ambiguous_collision" ||
        player.identityConfidence === "ambiguous_name_only" || seen.has(player.id)) continue;
    seen.add(player.id);
    safe.push(player);
  }
  return safe;
}

function openCache(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise(resolve => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

async function readCache(key: string): Promise<ArchiveGamePlayer[] | null> {
  const db = await openCache();
  if (!db) return null;
  return new Promise(resolve => {
    let request:IDBRequest;
    try{request=db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);}
    catch{db.close();resolve(null);return;}
    request.onsuccess = () => {
      const saved = request.result as { at:number; players:ArchiveGamePlayer[] } | undefined;
      resolve(saved && Date.now()-saved.at<CACHE_TTL && Array.isArray(saved.players) ? saved.players : null);
      db.close();
    };
    request.onerror = () => { resolve(null); db.close(); };
  });
}

async function writeCache(key: string, players: ArchiveGamePlayer[]): Promise<void> {
  const db = await openCache();
  if (!db) return;
  await new Promise<void>(resolve => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({ at:Date.now(), players }, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  db.close();
}

type StaticPlayerIndex = {
  source?: string;
  sourceRelease?: string;
  sourceReleaseUrl?: string;
  sourceAssetSha256?: string;
  dataLicence?: string;
  warnings?: string[];
  playerCount?: number;
  shardCount?: number;
  shards?: { file:string; count:number; bytes:number; sha256:string }[];
};

let staticIndexPromise:Promise<StaticPlayerIndex|null>|null=null;

function seededHash(value:string):number{
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return hash>>>0;
}

async function getStaticIndex():Promise<StaticPlayerIndex|null>{
  if(!staticIndexPromise){
    staticIndexPromise=fetchAsset("/data/player-shards/manifest.json","no-cache")
      .then(async response=>{
        if(!response.ok)return null;
        const index=await response.json() as StaticPlayerIndex;
        if(index.source!=="OpenFootballBase-Data"||!index.sourceRelease||!index.sourceAssetSha256||!/^[a-f0-9]{64}$/.test(index.sourceAssetSha256)||
          !Array.isArray(index.shards)||index.shards.length<32||
          !Number.isFinite(index.playerCount)||index.shardCount!==index.shards.length||
          index.shards.some(shard=>!/^players-\d{3}\.json$/.test(shard.file)||!Number.isInteger(shard.count)||shard.count<0||
            !Number.isInteger(shard.bytes)||shard.bytes<1||!/^[a-f0-9]{64}$/.test(shard.sha256))||
          index.shards.reduce((sum,shard)=>sum+shard.count,0)!==index.playerCount)return null;
        return index;
      }).catch(()=>null);
  }
  return staticIndexPromise;
}

async function loadStaticPlayerShard(seed:string,limit:number):Promise<ArchiveGamePlayer[]|null>{
  const index=await getStaticIndex();
  if(!index?.shards?.length)return null;
  const start=seededHash(seed)%index.shards.length;
  const selected:NonNullable<StaticPlayerIndex["shards"]> = [];
  let count=0;
  for(let offset=0;offset<index.shards.length&&count<limit;offset++){
    const shard=index.shards[(start+offset)%index.shards.length];
    if(!shard?.file||!Number.isInteger(shard.count)||shard.count<0)continue;
    selected.push(shard);count+=shard.count;
  }
  if(!selected.length||count<Math.min(limit,500))return null;
  const cacheKey = `static-identity-safe-v3:${index.sourceAssetSha256}:${selected.map(shard => shard.file).join(",")}:${seed}:${limit}`;
  const cached=await readCache(cacheKey);
  if(cached)return identitySafePlayers(cached).slice(0,limit);
  const payloads=await Promise.all(selected.map(async shard=>{
    const response=await fetchAsset("/data/player-shards/"+shard.file,"force-cache");
    if(!response.ok)throw new Error("Static player shard could not be loaded ("+response.status+").");
    const payload=await verifiedJsonBytes(response,shard.bytes,shard.sha256,"Static player shard "+shard.file) as {source?:string;releaseTag?:string;licence?:string;players?:ArchiveGamePlayer[]};
    const rows=payload.players;
    if(payload.source!=="OpenFootballBase-Data"||payload.releaseTag!==index.sourceRelease||
      payload.licence!=="CC BY-SA 4.0"||!Array.isArray(rows)||rows.length!==shard.count)
      throw new Error("Static player shard payload does not match its verified index.");
    return rows;
  }));
  const all=payloads.flat();
  const distinct=identitySafePlayers(Array.from(new Map(all.filter(player=>player?.id&&player.name).map(player=>[player.id,player])).values()));
  const sampled=distinct.sort((a,b)=>seededHash(seed+":"+a.id)-seededHash(seed+":"+b.id)).slice(0,limit);
  if(sampled.length<Math.min(limit,500))throw new Error("Static player sample is too small to start a game.");
  await writeCache(cacheKey,sampled);
  return sampled;
}

export async function getStaticArchivePlayers(seed:string,limit=1600):Promise<ArchiveGamePlayer[]|null>{
  try{return await loadStaticPlayerShard(seed,limit);}catch{return null;}
}

export type MobileGamePoolName = "undercard" | "mysteryPlayer" | "teammateBridge";
type MobileGamePoolEntry = { file:string; sha256:string; bytes:number; count:number; eligibleCount:number };
type MobileGamePoolManifest = {
  format?: string;
  version?: number;
  source?: string;
  sourceRelease?: string;
  sourceAssetSha256?: string;
  pools?: Partial<Record<MobileGamePoolName,MobileGamePoolEntry>>;
};
let mobileGamePoolManifestPromise:Promise<MobileGamePoolManifest>|null=null;
const mobileGamePoolPromises=new Map<MobileGamePoolName,Promise<ArchiveGamePlayer[]>>();
const poolFilename:Record<MobileGamePoolName,string>={undercard:"undercard",mysteryPlayer:"mystery-player",teammateBridge:"teammate-bridge"};

async function getMobileGamePoolManifest():Promise<MobileGamePoolManifest>{
  if(!mobileGamePoolManifestPromise){
    mobileGamePoolManifestPromise=(async()=>{
      const response=await fetchAsset("/data/game-pools/manifest.json","no-cache");
      if(!response.ok)throw new Error("The compact mobile player manifest is not published yet.");
      const manifest=await response.json() as MobileGamePoolManifest;
      if(manifest.format!=="playground-mobile-game-pool-manifest"||manifest.version!==2||
        manifest.source!=="OpenFootballBase-Data"||!manifest.sourceRelease||!manifest.sourceAssetSha256||
        !/^[a-f0-9]{64}$/.test(manifest.sourceAssetSha256)||!manifest.pools||
        !["undercard","mysteryPlayer","teammateBridge"].every(name=>Object.prototype.hasOwnProperty.call(manifest.pools,name)))
        throw new Error("The compact mobile player manifest is invalid.");
      return manifest;
    })().catch(error=>{mobileGamePoolManifestPromise=null;throw error;});
  }
  return mobileGamePoolManifestPromise;
}

/** Fetch only the compact, content-addressed player data needed by the selected game. */
export async function getCompactGamePlayers(poolName:MobileGamePoolName):Promise<ArchiveGamePlayer[]> {
  const existing=mobileGamePoolPromises.get(poolName);
  if(existing)return existing;
  const request=(async()=>{
    const manifest=await getMobileGamePoolManifest();
    const entry=manifest.pools?.[poolName];
    const prefix=poolFilename[poolName];
    if(!entry||!entry.file||!new RegExp("^players-"+prefix+"-[a-f0-9]{16}\\.json$").test(entry.file)||
      !/^[a-f0-9]{64}$/.test(entry.sha256)||!Number.isInteger(entry.bytes)||entry.bytes<1||!Number.isInteger(entry.count)||
      !Number.isInteger(entry.eligibleCount)||entry.eligibleCount<entry.count||entry.count<1||entry.bytes<1)
      throw new Error("The "+poolName+" mobile player pool entry is invalid.");
    const response=await fetchAsset("/data/game-pools/"+entry.file,"force-cache");
    if(!response.ok)throw new Error("The "+poolName+" player data could not be loaded ("+response.status+").");
    const payload=await verifiedJsonBytes(response,entry.bytes,entry.sha256,"The "+poolName+" player pool") as {format?:string;version?:number;pool?:string;sourceRelease?:string;sourceAssetSha256?:string;players?:ArchiveGamePlayer[]};
    if(payload.format!=="playground-mobile-game-pool"||payload.version!==2||payload.pool!==poolName||
      payload.sourceRelease!==manifest.sourceRelease||payload.sourceAssetSha256!==manifest.sourceAssetSha256||
      !Array.isArray(payload.players)||payload.players.length!==entry.count)
      throw new Error("The "+poolName+" player data does not match its manifest.");
    const ids=new Set<string>();
    for(const player of payload.players){
      if(!player?.id||player.id!==player.canonicalId||!player.name||ids.has(player.id))
        throw new Error("The "+poolName+" pool contains an invalid or duplicate player identity.");
      ids.add(player.id);
    }
    return payload.players;
  })().catch(error=>{mobileGamePoolPromises.delete(poolName);throw error;});
  mobileGamePoolPromises.set(poolName,request);
  return request;
}

function poolFor(key: string, limit: number): Promise<ArchiveGamePlayer[]> {
  const existing = memoryPools.get(key);
  if (existing) return existing;
  const request = (async () => {
    try {
      const staticPlayers=await loadStaticPlayerShard(key,limit);
      if(staticPlayers)return staticPlayers;
    } catch(error) {
      // Preserve the existing remote Parquet path as a safety fallback while
      // a new shard set is being deployed or an individual static asset fails.
    }
    const cached = await readCache(key);
    if (cached) return identitySafePlayers(cached).slice(0, limit);
    const players = await getArchiveGamePlayers(limit, key);
    await writeCache(key, players);
    return players;
  })().catch(error => {
    memoryPools.delete(key);
    throw error;
  });
  memoryPools.set(key, request);
  return request;
}

export function useArchivePlayers(enabled = true, seed = "PLAYGROUND-GAMES-2026-01", limit = 1600) {
  const [players, setPlayers] = useState<ArchiveGamePlayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const key = seed + ":" + limit;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    setError("");
    poolFor(key, limit).then(result => {
      if (live) setPlayers(result);
    }).catch(problem => {
      if (live) setError(problem instanceof Error ? problem.message : "Player database unavailable.");
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, [enabled, key, limit, attempt]);

  const retry = useCallback(() => {
    memoryPools.delete(key);
    staticIndexPromise=null;
    mobileGamePoolManifestPromise=null;
    mobileGamePoolPromises.clear();
    setPlayers([]);
    setError("");
    setAttempt(value => value + 1);
  }, [key]);

  return { players, loading, error, retry };
}
