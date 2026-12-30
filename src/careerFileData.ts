import * as duckdb from "@duckdb/duckdb-wasm";

export type LeagueCode = "ALL" | "ENG-PL" | "ESP-LL" | "ITA-SA" | "DEU-BL" | "FRA-L1";
export type CareerDifficulty = "EASY" | "MEDIUM" | "HARD" | "EXTREME";
export type PlayerPoolCategory = "PREMIER_LEAGUE" | "EFL_LEGEND" | "WORLD_LEGEND";
export type Candidate = { id: string; name: string; apps: number; spells: number; clubs: number; statSeasons: number; region?: "ENGLISH" | "INTERNATIONAL"; fameRank?: number; source?: "quizfc-pl" | "openfootballbase" | "wikidata"; poolCategory?: PlayerPoolCategory };
export type Spell = {
  seq: number; years: string; start: number | null; end: number | null; club: string;
  clubLink: string; clubQid: string; loan: boolean; apps: number | null; goals: number | null;
  sourceTitle: string; sourceRevision: number | null;
};
export type Stat = { club: string; clubLink: string; clubQid: string; season: string; apps: number | null; goals: number | null; assists: number | null; seq?: number | null; statsLevel?: "full" | "goals" | "none" };
export type Player = {
  id: string; name: string; fullName: string; nationality: string; position: string;
  height: number | null; birthDate: string; birthPrecision: number | null; birthplace: string;
  spells: Spell[]; stats: Stat[]; caps: number | null; internationalGoals: number | null;
  youthCaps?: number | null; youthInternationalGoals?: number | null; youthTeams?: string[];
  teams: string[]; wikipediaUrl: string; aliases?: string[];
  careerApps?: number | null; careerGoals?: number | null;
  careerAppsComplete?: boolean; careerGoalsComplete?: boolean; statsScope?: string;
  hasEflCareer?: boolean; hasPremierLeagueCareer?: boolean; hasNonEnglishCareer?: boolean;
};
export type Transfer = { year: string; from: string; to: string; fee: string; league: string };

type Archive = { db: any; conn: any; query: (sql: string, params?: unknown[]) => Promise<any[]> };
let dbPromise: Promise<Archive> | undefined;
const CDN = "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/dist/";
const BIG_FIVE = ["ENG-PL", "ESP-LL", "ITA-SA", "DEU-BL", "FRA-L1"];

async function openDb(): Promise<Archive> {
  const [workerRes, manifestRes] = await Promise.all([
    fetch(CDN + "duckdb-browser-eh.worker.js", { cache: "force-cache", signal: AbortSignal.timeout(30000) }),
    fetch("/career-data/data/manifest.json", { cache: "force-cache", signal: AbortSignal.timeout(30000) })
  ]);
  if (!workerRes.ok) throw new Error("Could not load the player archive worker (" + workerRes.status + ").");
  if (!manifestRes.ok) throw new Error("The career archive is not available right now (" + manifestRes.status + ").");
  const manifest = await manifestRes.json();
  const workerUrl = URL.createObjectURL(new Blob([await workerRes.arrayBuffer()], { type: "text/javascript" }));
  const worker = new Worker(workerUrl);
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  await db.instantiate(CDN + "duckdb-eh.wasm");
  URL.revokeObjectURL(workerUrl);
  const conn = await db.connect();
  const extensionRoot = new URL("/career-data/duckdb-ext", location.origin).href;
  await conn.query("SET custom_extension_repository = '" + extensionRoot.replace(/'/g, "''") + "'");
  const root = new URL("/career-data/data/", location.origin);
  const register = async (name: string, path: string) => {
    await db.registerFileURL(name, new URL(path, root).href, duckdb.DuckDBDataProtocol.HTTP, false);
  };
  const tables = ["career", "stat_club", "player_profile", "birth", "national", "club", "competition", "competition_club"];
  for (const table of tables) {
    const path = manifest.tables?.[table]?.path;
    if (!path) throw new Error("The archive is missing the " + table + " table.");
    const file = table + ".parquet";
    await register(file, path);
    await conn.query("CREATE VIEW " + table + " AS SELECT * FROM read_parquet('" + file + "')");
  }
  // Optional enrichment tables add individual awards and national-team title
  // squad records. Keep the core Career File usable if an older archive release
  // does not publish either table.
  for (const table of ["stat_national", "award", "national_title", "winner", "transfer", "top_scorer", "entity_wiki"]) {
    const path = manifest.tables?.[table]?.path;
    if (!path) continue;
    const file = table + ".parquet";
    await register(file, path);
    await conn.query("CREATE VIEW " + table + " AS SELECT * FROM read_parquet('" + file + "')");
  }
  // Nationality and position come from the versioned squad records, not
  // player_profile (which contains name, birthplace, height and photo fields).
  const squadPaths = Object.values(manifest.seasons ?? {})
    .map((season:any) => season.files?.squad?.path)
    .filter((path:any): path is string => typeof path === "string" && path.length > 0);
  if (!squadPaths.length) throw new Error("The archive is missing all season squad files.");
  const squadFiles:string[] = [];
  for (let index = 0; index < squadPaths.length; index++) {
    const file = "squad-" + index + ".parquet";
    await register(file, squadPaths[index]);
    squadFiles.push("'" + file + "'");
  }
  // Squad exports evolve between seasons. Read the registered files together
  // and align their columns by name instead of UNIONing positional schemas.
  await conn.query(
    "CREATE VIEW squad AS SELECT * FROM read_parquet([" + squadFiles.join(",") + "], union_by_name=true)"
  );
  const query = async (sql: string, params: unknown[] = []) => {
    const statement = await conn.prepare(sql);
    try {
      const result = await statement.query(...params);
      return result.toArray().map((row: any) => {
        const item = row.toJSON();
        for (const key of Object.keys(item)) if (typeof item[key] === "bigint") item[key] = Number(item[key]);
        return item;
      });
    } finally { await statement.close(); }
  };
  return { db, conn, query };
}
export const careerArchive = () => {
  if(!dbPromise){
    // A failed first connection must not poison every later Retry attempt.
    // Clear the rejected promise so the next request can reopen DuckDB and
    // re-fetch the manifest/worker instead of immediately throwing again.
    dbPromise=openDb().catch(error=>{dbPromise=undefined;throw error;});
  }
  return dbPromise;
};

export async function getCandidates(league: LeagueCode, difficulty: CareerDifficulty): Promise<Candidate[]> {
  const archive = await careerArchive();
  const codes = league === "ALL" ? BIG_FIVE : [league];
  const marks = codes.map(() => "?").join(",");
  // Apply the difficulty band in SQL BEFORE sampling. Previously the query
  // selected 2,400 players across every tier, then filtered that small sample
  // in the browser. That could leave Easy or Extreme with a tiny accidental pool.
  // Each tier now receives its own deterministic sample of up to 2,400 players.
  const band = difficulty === "EASY"
    ? "SUM(coalesce(cr.apps,0))>=450"
    : difficulty === "MEDIUM"
      ? "SUM(coalesce(cr.apps,0))>=250 AND SUM(coalesce(cr.apps,0))<450"
      : difficulty === "HARD"
        ? "SUM(coalesce(cr.apps,0))>=100 AND SUM(coalesce(cr.apps,0))<250"
        : "SUM(coalesce(cr.apps,0))>=20 AND SUM(coalesce(cr.apps,0))<100";
  const sql =
    "WITH selected_clubs AS (" +
    " SELECT DISTINCT c.wikidata_qid AS club_qid, c.wikipedia_title AS club_title FROM competition_club cc " +
    " JOIN club c ON c.wikipedia_title=cc.club " +
    " WHERE cc.competition IN (" + marks + ") AND coalesce(trim(c.wikidata_qid),'')<>''" +
    ") " +
    "SELECT cr.player_qid AS candidate_id, any_value(cr.player) AS player_name, " +
    "COUNT(*) AS spells, COUNT(DISTINCT coalesce(nullif(cr.club_qid,''),sc.club_qid)) AS clubs, " +
    "SUM(coalesce(cr.apps,0)) AS apps " +
    "FROM career cr JOIN selected_clubs sc ON (sc.club_qid=cr.club_qid OR " +
    "(coalesce(trim(cr.club_qid),'')='' AND lower(trim(cr.club_link))=lower(trim(sc.club_title)))) " +
    "WHERE cr.player_qid IS NOT NULL AND trim(cr.player_qid)<>'' " +
    "AND cr.start_year IS NOT NULL AND (cr.end_year IS NULL OR cr.end_year>=cr.start_year) " +
    "GROUP BY cr.player_qid " +
    "HAVING " + band + " AND COUNT(DISTINCT coalesce(nullif(cr.club_qid,''),sc.club_qid))>=2 " +
    " AND length(trim(any_value(cr.player)))>1 " +
    " AND lower(trim(any_value(cr.player))) NOT IN ('unknown','unknown player','unnamed','unnamed player','n/a','tbd') " +
    " AND NOT starts_with(lower(trim(any_value(cr.player))),'unknown ') " +
    " AND NOT starts_with(lower(trim(any_value(cr.player))),'unnamed ') " +
    "ORDER BY hash(cr.player_qid) LIMIT 2400";
  const rows = await archive.query(sql, codes);
  return rows.map((r: any) => ({
    id: String(r.candidate_id), name: String(r.player_name ?? ""),
    apps: Number(r.apps ?? 0), spells: Number(r.spells ?? 0),
    clubs: Number(r.clubs ?? 0), statSeasons: Number(r.stat_seasons ?? 0)
  }));
}

export type ArchiveCareerSpell={spellId?:string;clubId?:string;seq?:number;years?:string;club:string;startYear:number|null;endYear:number|null;clubLink?:string;clubQid?:string;loan?:boolean;apps?:number|null;goals?:number|null;sourceTitle?:string;sourceRevision?:number|null};
export type ArchiveGameStat={club:string;clubLink:string;clubQid:string;season:string;competitionGroup:string;apps:number|null;goals:number|null;assists:number|null};
export type ArchiveGamePlayer = {
  id: string;
  canonicalId?: string;
  legacyId?: string;
  identityConfidence?: "verified_external_id" | "provisional_composite" | "ambiguous_name_only" | "ambiguous_collision";
  identityCollision?: boolean;
  sourceIds?: { source: string; id: string; release?: string }[];
  aliases?: (string | { title?: string; lang?: string })[];
  name: string;
  fullName?: string;
  nationality: string;
  position: string;
  clubs: string[];
  spells: ArchiveCareerSpell[];
  stats?: ArchiveGameStat[];
  seasonStats?: ArchiveGameStat[];
  currentClub: string;
  appearances: number | null;
  goals: number | null;
  careerAppearanceRows?: number;
  careerGoalRows?: number;
  leagueAppearanceRows?: number;
  leagueGoalRows?: number;
  leagueAppearances: number | null;
  leagueGoals: number | null;
  leagueGoalSeasons: number;
  leagueAssists?: number | null;
  leagueAssistSeasons?: number;
  seasons: number;
  firstYear: number | null;
  lastYear: number | null;
  caps: number | null;
  internationalGoals: number | null;
  youthCaps?: number | null;
  youthInternationalGoals?: number | null;
  youthNationalRows?: number;
  nationalRows?: number;
  nationalTeams?: string[];
  seniorNationalTeams?: string[];
  youthNationalTeams?: string[];
  nationalSeasonStats?: unknown[];
  individualAwards?: unknown[];
  nationalTitles?: unknown[];
  topScorerRecords?: unknown[];
  transfers?: unknown[];
  statSourceCoverage?: { clubRows: number; nationalRows: number };
  birthDate: string;
  birthPrecision?: number | null;
  birthPlace?: string;
  heightCm?: number | null;
  currentCountry: string;
  currentLeague: string;
  currentDivision: number | null;
  hasEflCareer?: boolean;
  hasPremierLeagueCareer?: boolean;
  hasNonEnglishCareer?: boolean;
  careerSourceTitle?: string;
  careerSourceRevision?: number | null;
  statSourceTitle?: string;
  statSourceRevision?: number | null;
};

export type CareerFileSpecialPools = {
  format: "playground-career-file-special-pools";
  version: number;
  meta: {
    sourceRelease?: string;
    sourceDate?: string;
    generatedAt?: string;
    license?: string;
    licenseUrl?: string;
    eflCount?: number;
    worldCount?: number;
    [key: string]: unknown;
  };
  eflPlayers: ArchiveGamePlayer[];
  worldPlayers: ArchiveGamePlayer[];
};

let careerFileSpecialPoolsPromise: Promise<CareerFileSpecialPools> | undefined;

/** Load the prebuilt special-player archive; mobile clients never scan the full Parquet dataset. */
export async function getCareerFileSpecialPools(): Promise<CareerFileSpecialPools> {
  if (!careerFileSpecialPoolsPromise) {
    careerFileSpecialPoolsPromise = (async () => {
      let response: Response;
      try {
        response = await fetch("/data/career-file-special-pools.json", {
          cache: "no-store",
          signal: AbortSignal.timeout(30000)
        });
      } catch {
        throw new Error("The verified EFL and world-player archive could not be reached. Please try again.");
      }
      if (!response.ok) {
        throw new Error("The verified EFL and world-player archive is not available yet (" + response.status + "). Please try again.");
      }
      let payload: CareerFileSpecialPools;
      try {
        payload = await response.json() as CareerFileSpecialPools;
      } catch {
        throw new Error("The special-player archive returned an incomplete file. Please try again.");
      }
      if (payload.format !== "playground-career-file-special-pools" || payload.version !== 1 ||
          !Array.isArray(payload.eflPlayers) || !Array.isArray(payload.worldPlayers)) {
        throw new Error("The special-player archive has an unexpected format.");
      }
      if (!payload.eflPlayers.length || !payload.worldPlayers.length) {
        throw new Error("The verified EFL and world-player archive is still being prepared. Please try again.");
      }
      return payload;
    })().catch(error => {
      careerFileSpecialPoolsPromise = undefined;
      throw error;
    });
  }
  return careerFileSpecialPoolsPromise;
}

const wikidataCareerPromises = new Map<string, Promise<Player[]>>();

async function addHistoricalEnglishLeagueFlags(players:Player[]):Promise<Player[]>{
  if(!players.length)return players;
  const ids=Array.from(new Set(players.map(player=>player.id).filter(Boolean)));
  const spells=players.flatMap(player=>player.spells
    .filter(spell=>spell.clubQid&&spell.start!==null&&spell.end!==null)
    .map(spell=>({playerId:player.id,clubQid:spell.clubQid,start:spell.start as number,end:spell.end as number})));
  const playerValues=ids.map(()=>"(?)").join(",");
  const spellValues=spells.length?spells.map(()=>"(?,?,?,?)").join(","):"";
  const spellCte=spells.length
    ?"SELECT * FROM (VALUES "+spellValues+") AS v(player_qid,club_qid,start_year,end_year)"
    :"SELECT NULL::VARCHAR AS player_qid,NULL::VARCHAR AS club_qid,NULL::INTEGER AS start_year,NULL::INTEGER AS end_year WHERE FALSE";
  // Use dated career-spell/competition overlap for this small curated set.
  // Scanning all 27 season squad Parquet files for every lookup was too slow
  // on mobile; squad snapshots are supplementary, not required for a verified
  // dated career spell.
  const sql=
    "WITH picked(player_qid) AS (VALUES "+playerValues+"), "+
    "dated_spells AS ("+spellCte+"), "+
    "evidence AS ("+
    " SELECT ds.player_qid,comp.level,comp.country_code FROM dated_spells ds "+
    " JOIN club c ON c.wikidata_qid=ds.club_qid "+
    " JOIN competition_club cc ON cc.club=c.wikipedia_title "+
    " JOIN competition comp ON comp.code=cc.competition "+
    " WHERE comp.level BETWEEN 1 AND 4 "+
    " AND try_cast(substr(cc.season,1,4) AS INTEGER) BETWEEN ds.start_year AND ds.end_year"+
    ") "+
    "SELECT player_qid,BOOL_OR(country_code='ENG' AND level=1) AS has_premier_league_career,"+
    "BOOL_OR(country_code='ENG' AND level BETWEEN 2 AND 4) AS has_efl_career,"+
    "BOOL_OR(country_code<>'ENG') AS has_non_english_career FROM evidence GROUP BY player_qid";
  const params=[...ids,...spells.flatMap(spell=>[spell.playerId,spell.clubQid,spell.start,spell.end])];
  const rows=await (await careerArchive()).query(sql,params);
  const flags=new Map(rows.map(row=>[String(row.player_qid),{
    hasEflCareer:Boolean(row.has_efl_career),
    hasPremierLeagueCareer:Boolean(row.has_premier_league_career),
    hasNonEnglishCareer:Boolean(row.has_non_english_career)
  }]));
  return players.map(player=>({...player,...(flags.get(player.id)??{hasEflCareer:false,hasPremierLeagueCareer:false,hasNonEnglishCareer:false})}));
}

/** Fallback career path for curated legends missing from the OpenFootballBase infobox export. */
export async function getWikidataCareerPlayersByNames(names:string[]):Promise<Player[]>{
  const cleanNames=Array.from(new Set(names.map(name=>name.trim()).filter(Boolean)));
  const cacheKey=cleanNames.slice().sort().join("|");
  let pending=wikidataCareerPromises.get(cacheKey);
  if(!pending){
    pending=(async()=>{
      const values=cleanNames.map(name=>JSON.stringify(name)+"@en").join(" ");
      const query=`SELECT ?player ?playerLabel ?club ?clubLabel ?start ?end ?birthDate ?birthPrecision ?nationalityLabel ?positionLabel ?articleTitle WHERE {
        VALUES ?wantedName { ${values} }
        ?player rdfs:label ?wantedName; p:P54 ?statement.
        ?statement ps:P54 ?club.
        ?club wdt:P31/wdt:P279* wd:Q476028.
        FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q6979593. }
        OPTIONAL { ?statement pq:P580 ?start. }
        OPTIONAL { ?statement pq:P582 ?end. }
        OPTIONAL { ?player p:P569/psv:P569 ?birthDateNode. ?birthDateNode wikibase:timeValue ?birthDate; wikibase:timePrecision ?birthPrecision. }
        OPTIONAL { ?player wdt:P27 ?nationality. }
        OPTIONAL { ?player wdt:P413 ?position. }
        OPTIONAL { ?article schema:about ?player; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?articleTitle. }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
      } ORDER BY ?player ?start ?clubLabel`;
      const url="https://query.wikidata.org/sparql?query="+encodeURIComponent(query)+"&format=json";
      const response=await fetch(url,{headers:{Accept:"application/sparql-results+json"},cache:"force-cache",signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw new Error("Wikidata career lookup failed ("+response.status+").");
      const payload=await response.json();
      const grouped=new Map<string,{name:string;birthDate:string;birthPrecision:number;nationality:string;position:string;articleTitle:string;spells:Spell[]}>();
      for(const row of payload.results?.bindings??[]){
        const id=String(row.player?.value??"").split("/").pop()??"";
        if(!/^Q\d+$/.test(id))continue;
        const name=String(row.playerLabel?.value??"").trim();
        const club=String(row.clubLabel?.value??"").trim();
        if(!name||!club)continue;
        let item=grouped.get(id);
        if(!item){item={name,birthDate:"",birthPrecision:0,nationality:"",position:"",articleTitle:"",spells:[]};grouped.set(id,item);}
        item.birthDate ||= String(row.birthDate?.value??"").slice(0,10);
        item.birthPrecision ||= Number(row.birthPrecision?.value??0);
        item.nationality ||= String(row.nationalityLabel?.value??"");
        item.position ||= String(row.positionLabel?.value??"");
        item.articleTitle ||= String(row.articleTitle?.value??"");
        const startValue=String(row.start?.value??"");
        const endValue=String(row.end?.value??"");
        const start=startValue?Number(startValue.slice(0,4)):null;
        const end=endValue?Number(endValue.slice(0,4)):null;
        const clubQid=String(row.club?.value??"").split("/").pop()??"";
        const duplicate=item.spells.some(spell=>spell.clubQid===clubQid&&spell.start===start&&spell.end===end);
        if(!duplicate)item.spells.push({
          seq:item.spells.length,years:start===null?(end===null?"": "–"+end):end===null?start+"–":start===end?String(start):start+"–"+end,
          start,end,club,clubLink:"",clubQid,loan:false,apps:null,goals:null,
          sourceTitle:item.articleTitle||name,sourceRevision:null
        });
      }
      const resolved=Array.from(grouped.entries()).map(([id,item]):Player=>{
        item.spells.sort((a,b)=>(a.start??9999)-(b.start??9999)||a.club.localeCompare(b.club));
        item.spells.forEach((spell,index)=>{spell.seq=index;});
        return {
          id,name:item.name,fullName:item.name,nationality:item.nationality,position:item.position,
          height:null,birthDate:item.birthDate,birthPrecision:item.birthPrecision===11?11:null,
          birthplace:"",spells:item.spells,stats:[],caps:null,internationalGoals:null,teams:[],
          wikipediaUrl:item.articleTitle?"https://en.wikipedia.org/wiki/"+encodeURIComponent(item.articleTitle.replace(/ /g,"_")):"https://www.wikidata.org/wiki/"+id,
          statsScope:"Wikidata club memberships (no verified appearance, goal or assist totals)"
        };
      }).filter(player=>player.spells.length>=1&&player.spells.some(spell=>spell.start!==null||spell.end!==null));
      return addHistoricalEnglishLeagueFlags(resolved);
    })().catch(error=>{wikidataCareerPromises.delete(cacheKey);throw error;});
    wikidataCareerPromises.set(cacheKey,pending);
  }
  return pending;
}

const gamePoolPromises = new Map<string, Promise<ArchiveGamePlayer[]>>();

/**
 * A broad game-ready player sample drawn from OpenFootballBase's career,
 * player-profile, birth, national and club-season statistics tables.
 * A single grouped archive pass replaces the old small hand-maintained pool
 * for random player, stats and career clue games.
 */
export async function getArchiveGamePlayers(limit = 1600, seed = "PLAYGROUND-GAMES-2026-01", names?: string[], playerIds?: string[], lightweightSpecial = false): Promise<ArchiveGamePlayer[]> {
  const requestedNames = names?.map(name => name.trim().toLocaleLowerCase()).filter(Boolean) ?? [];
  const requestedIds = Array.from(new Set((playerIds ?? []).map(id => id.trim()).filter(Boolean)));
  const cacheKey = seed + ":" + limit +
    (requestedNames.length ? ":names:" + requestedNames.join("|") : "") +
    (requestedIds.length ? ":ids:" + requestedIds.join("|") : "") +
    (lightweightSpecial ? ":lightweight-special" : "");
  let gamePoolPromise = gamePoolPromises.get(cacheKey);
  if (!gamePoolPromise) {
    gamePoolPromise = (async () => {
      const a = await careerArchive();
      const sampleSize = Math.max(2400, Math.min(9000, limit * 4));
      const nameFilter = requestedNames.length
        ? " AND lower(trim(player)) IN (" + requestedNames.map(() => "?").join(",") + ")"
        : "";
      const idFilter = requestedIds.length
        ? " AND player_qid IN (" + requestedIds.map(() => "?").join(",") + ")"
        : "";
      const sample = await a.query(
        "SELECT player_qid FROM career WHERE player_qid IS NOT NULL AND trim(player_qid)<>'' " +
        nameFilter + idFilter + " GROUP BY player_qid ORDER BY hash(player_qid || ?) LIMIT ?",
        [...requestedNames, ...requestedIds, seed, sampleSize]
      );
      const ids = sample.map((row: any) => String(row.player_qid)).filter(Boolean);
      if (!ids.length) return [];
      const marks = ids.map(() => "(?)").join(",");
      const englishEvidenceSql = lightweightSpecial
        ? "english_career_evidence AS (" +
          " SELECT cr.player_qid,comp.level,comp.country_code FROM career cr JOIN picked p ON p.player_qid=cr.player_qid " +
          " JOIN club c ON ((coalesce(trim(cr.club_qid),'')<>'' AND c.wikidata_qid=cr.club_qid) " +
          " OR (coalesce(trim(cr.club_link),'')<>'' AND lower(trim(c.wikipedia_title))=lower(trim(cr.club_link)))) " +
          " JOIN competition_club cc ON cc.club=c.wikipedia_title JOIN competition comp ON comp.code=cc.competition " +
          " WHERE comp.level BETWEEN 1 AND 4 AND cr.start_year IS NOT NULL AND cr.end_year IS NOT NULL " +
          " AND try_cast(substr(cc.season,1,4) AS INTEGER) BETWEEN cr.start_year AND cr.end_year" +
          "), "
        : "english_career_evidence AS (" +
          " SELECT cr.player_qid,comp.level,comp.country_code FROM career cr JOIN picked p ON p.player_qid=cr.player_qid " +
          " JOIN club c ON ((coalesce(trim(cr.club_qid),'')<>'' AND c.wikidata_qid=cr.club_qid) " +
          " OR (coalesce(trim(cr.club_link),'')<>'' AND lower(trim(c.wikipedia_title))=lower(trim(cr.club_link)))) " +
          " JOIN competition_club cc ON cc.club=c.wikipedia_title JOIN competition comp ON comp.code=cc.competition " +
          " WHERE comp.level BETWEEN 1 AND 4 AND cr.start_year IS NOT NULL AND cr.end_year IS NOT NULL " +
          " AND try_cast(substr(cc.season,1,4) AS INTEGER) BETWEEN cr.start_year AND cr.end_year " +
          " UNION ALL " +
          " SELECT sq.player_qid,comp.level,comp.country_code FROM squad sq JOIN picked p ON p.player_qid=sq.player_qid " +
          " JOIN competition comp ON comp.code=sq.competition WHERE comp.level BETWEEN 1 AND 4" +
          "), ";
      const statRollupSql = lightweightSpecial
        ? "stat_rollup AS (SELECT NULL::VARCHAR AS player_qid,0::BIGINT AS seasons,0::BIGINT AS league_appearances," +
          "0::BIGINT AS league_goals,0::BIGINT AS league_goal_seasons,0::BIGINT AS league_assists,0::BIGINT AS league_assist_seasons WHERE FALSE), "
        : "stat_rollup AS (" +
          " SELECT st.player_qid, COUNT(DISTINCT coalesce(nullif(st.club_qid,''),nullif(st.club_link,''),st.club)||'|'||st.season) AS seasons, " +
          " SUM(CASE WHEN st.competition_group='League' AND st.apps IS NOT NULL THEN st.apps ELSE 0 END) AS league_appearances, " +
          " SUM(CASE WHEN st.competition_group='League' AND st.goals IS NOT NULL THEN st.goals ELSE 0 END) AS league_goals, " +
          " COUNT(DISTINCT CASE WHEN st.competition_group='League' AND st.goals IS NOT NULL " +
          " THEN coalesce(nullif(st.club_qid,''),nullif(st.club_link,''),st.club)||'|'||st.season END) AS league_goal_seasons, " +
          " SUM(CASE WHEN st.competition_group='League' THEN st.assists END) AS league_assists, " +
          " COUNT(DISTINCT CASE WHEN st.competition_group='League' AND st.assists IS NOT NULL " +
          " THEN coalesce(nullif(st.club_qid,''),nullif(st.club_link,''),st.club)||'|'||st.season END) AS league_assist_seasons " +
          " FROM stat_club st JOIN picked p ON p.player_qid=st.player_qid " +
          " WHERE coalesce(st.competition_group,'')<>'Total' AND coalesce(trim(st.season),'')<>'' GROUP BY st.player_qid" +
          "), ";
      const squadRollupSql = lightweightSpecial
        ? "squad_rollup AS (SELECT NULL::VARCHAR AS player_qid,NULL::VARCHAR AS nationality,NULL::VARCHAR AS position WHERE FALSE), "
        : "squad_rollup AS (" +
          " SELECT sq.player_qid, arg_max(sq.nationality, try_cast(substr(sq.season,1,4) AS INTEGER)) AS nationality, " +
          " arg_max(sq.position, try_cast(substr(sq.season,1,4) AS INTEGER)) AS position " +
          " FROM squad sq JOIN picked p ON p.player_qid=sq.player_qid " +
          " WHERE coalesce(trim(sq.player_qid),'')<>'' GROUP BY sq.player_qid" +
          "), ";
      const sql =
        "WITH picked(player_qid) AS (VALUES " + marks + "), " +
        "career_rollup AS (" +
        " SELECT cr.player_qid, any_value(cr.player) AS name, " +
        " list(DISTINCT cr.club_name) AS clubs, " +
        " list(struct_pack(club := cr.club_name, start_year := cr.start_year, end_year := cr.end_year, apps := cr.apps, goals := cr.goals, source_title := cr.source_title, source_revision := cr.source_revid)) AS career_spells, " +
        " COUNT(DISTINCT cr.club_name) AS club_count, " +
        " SUM(cr.apps) AS appearances, SUM(cr.goals) AS goals, " +
        " COUNT(cr.apps) AS appearance_rows, COUNT(cr.goals) AS goal_rows, " +
        " arg_max(cr.club_name, coalesce(cr.end_year,cr.start_year,0)) AS current_club, " +
        " arg_max(cr.club_qid, coalesce(cr.end_year,cr.start_year,0)) AS current_club_qid, " +
        " MIN(cr.start_year) AS first_year, MAX(cr.end_year) AS last_year " +
        " FROM career cr JOIN picked p ON p.player_qid=cr.player_qid " +
        " GROUP BY cr.player_qid HAVING SUM(coalesce(cr.apps,0))>=10" +
        "), " + englishEvidenceSql +
        "english_career_rollup AS (" +
        " SELECT player_qid,BOOL_OR(country_code='ENG' AND level=1) AS has_premier_league_career, " +
        " BOOL_OR(country_code='ENG' AND level BETWEEN 2 AND 4) AS has_efl_career, " +
        " BOOL_OR(country_code<>'ENG') AS has_non_english_career " +
        " FROM english_career_evidence GROUP BY player_qid" +
        "), " + statRollupSql +
        "profile_rollup AS (" +
        " SELECT pp.player_qid, any_value(pp.full_name) AS full_name, " +
        " any_value(pp.birth_place) AS birth_place, any_value(pp.height_cm) AS height_cm " +
        " FROM player_profile pp JOIN picked p ON p.player_qid=pp.player_qid GROUP BY pp.player_qid" +
        "), " + squadRollupSql +
        "birth_rollup AS (" +
        " SELECT b.player_qid, any_value(b.birth_date) AS birth_date " +
        " FROM birth b JOIN picked p ON p.player_qid=b.player_qid WHERE b.precision=11 GROUP BY b.player_qid" +
        "), national_rollup AS (" +
        " SELECT nt.player_qid, SUM(nt.caps) AS caps, SUM(nt.goals) AS international_goals, " +
        " arg_max(nt.team_name,nt.caps) AS senior_team, list(nt.team_name) AS teams " +
        " FROM national nt JOIN picked p ON p.player_qid=nt.player_qid " +
        " WHERE NOT regexp_matches(coalesce(nt.team_name,''), '(?i)\\bU[- ]?(1[789]|2[0-3])\\b') GROUP BY nt.player_qid" +
        "), club_rollup AS (" +
        " SELECT wikidata_qid, any_value(country) AS country, any_value(league) AS league, " +
        " any_value(division) AS division FROM club GROUP BY wikidata_qid" +
        ") " +
        "SELECT c.player_qid, c.name, c.clubs, c.current_club, c.appearances, c.goals, " +
        "c.first_year, c.last_year, coalesce(c.club_count,0) AS club_count, " +
        "coalesce(st.seasons,0) AS seasons, coalesce(st.league_appearances,0) AS league_appearances, " +
        "coalesce(st.league_goals,0) AS league_goals, coalesce(st.league_goal_seasons,0) AS league_goal_seasons, " +
        "coalesce(st.league_assists,0) AS league_assists, coalesce(st.league_assist_seasons,0) AS league_assist_seasons, " +
        "coalesce(sq.nationality,nt.senior_team,'') AS nationality, coalesce(sq.position,'') AS position, " +
        "coalesce(pp.full_name,'') AS full_name, coalesce(pp.birth_place,'') AS birth_place, pp.height_cm, " +
        "coalesce(c.appearance_rows,0) AS appearance_rows, coalesce(c.goal_rows,0) AS goal_rows, " +
        "b.birth_date, nt.caps, nt.international_goals, nt.teams, " +
        "coalesce(cl.country,'') AS current_country, coalesce(cl.league,'') AS current_league, cl.division AS current_division, " +
        "coalesce(ec.has_efl_career,false) AS has_efl_career, " +
        "coalesce(ec.has_premier_league_career,false) AS has_premier_league_career, " +
        "coalesce(ec.has_non_english_career,false) AS has_non_english_career " +
        "FROM career_rollup c LEFT JOIN stat_rollup st ON st.player_qid=c.player_qid " +
        "LEFT JOIN profile_rollup pp ON pp.player_qid=c.player_qid " +
        "LEFT JOIN squad_rollup sq ON sq.player_qid=c.player_qid " +
        "LEFT JOIN birth_rollup b ON b.player_qid=c.player_qid " +
        "LEFT JOIN national_rollup nt ON nt.player_qid=c.player_qid " +
        "LEFT JOIN english_career_rollup ec ON ec.player_qid=c.player_qid " +
        "LEFT JOIN club_rollup cl ON cl.wikidata_qid=c.current_club_qid " +
        "WHERE c.appearances>=20 ORDER BY hash(c.player_qid) LIMIT ?";
      const rows = await a.query(sql, [...ids, limit]);
      return rows.map((r: any): ArchiveGamePlayer => {
        const spells = Array.isArray(r.career_spells) ? r.career_spells.map((spell:any)=>({
          club:String(spell.club??""),
          startYear:n(spell.start_year),
          endYear:n(spell.end_year),
          apps:n(spell.apps),
          goals:n(spell.goals),
          sourceTitle:String(spell.source_title??""),
          sourceRevision:n(spell.source_revision)
        })).filter((spell:any)=>spell.club).sort((a:any,b:any)=>(a.startYear??9999)-(b.startYear??9999)) : [];
        const chronologicalClubs = Array.from(new Set(spells.map((spell:any)=>spell.club)));
        return {
        id: String(r.player_qid),
        name: String(r.name ?? "Unknown player"),
        nationality: String(r.nationality ?? ""),
        position: String(r.position ?? ""),
        clubs: chronologicalClubs.length ? chronologicalClubs : (Array.isArray(r.clubs) ? r.clubs.map(String).filter(Boolean) : []),
        spells,
        currentClub: String(r.current_club ?? ""),
        appearances: Number(r.appearances ?? 0),
        goals: Number(r.goals ?? 0),
        leagueAppearances: Number(r.league_appearances ?? 0),
        leagueGoals: Number(r.league_goals ?? 0),
        leagueGoalSeasons: Number(r.league_goal_seasons ?? 0),
        leagueAssists: Number(r.league_assists ?? 0),
        leagueAssistSeasons: Number(r.league_assist_seasons ?? 0),
        fullName: String(r.full_name ?? ""),
        birthPlace: String(r.birth_place ?? ""),
        heightCm: n(r.height_cm),
        careerAppearanceRows: Number(r.appearance_rows ?? 0),
        careerGoalRows: Number(r.goal_rows ?? 0),
        seasons: Number(r.seasons ?? 0),
        firstYear: n(r.first_year),
        lastYear: n(r.last_year),
        caps: n(r.caps),
        internationalGoals: n(r.international_goals),
        birthDate: String(r.birth_date ?? ""),
        birthPrecision: r.birth_date ? 11 : null,
        currentCountry: String(r.current_country ?? ""),
        currentLeague: String(r.current_league ?? ""),
        currentDivision: n(r.current_division),
        hasEflCareer: Boolean(r.has_efl_career),
        hasPremierLeagueCareer: Boolean(r.has_premier_league_career)
        };
      });
    })().catch(error => {
      gamePoolPromises.delete(cacheKey);
      throw error;
    });
    gamePoolPromises.set(cacheKey, gamePoolPromise);
  }
  const rows = await gamePoolPromise;
  return rows.slice(0, limit);
}

/** Load a small, explicitly curated set of players from the complete career index. */
export async function getArchiveGamePlayersByNames(names:string[],lightweightSpecial=false):Promise<ArchiveGamePlayer[]>{
  if(!names.length)return [];
  return getArchiveGamePlayers(names.length,"PLAYGROUND-CAREER-FILE-SPECIAL",names,undefined,lightweightSpecial);
}

/**
 * Build a broad EFL-only candidate pool from dated career spells intersecting
 * English competition seasons. Keep this lookup off the 27-file squad scan:
 * the full squad archive is a snapshot source and is too expensive to scan on
 * a phone for every special-category draw.
 */
export async function getArchiveEflGamePlayers(limit=400):Promise<ArchiveGamePlayer[]>{
  const archive=await careerArchive();
  const eligible=await archive.query(
    "WITH evidence AS ("+
    " SELECT cr.player_qid,comp.level FROM career cr "+
    " JOIN club c ON ((coalesce(trim(cr.club_qid),'')<>'' AND c.wikidata_qid=cr.club_qid) "+
    " OR (coalesce(trim(cr.club_link),'')<>'' AND lower(trim(c.wikipedia_title))=lower(trim(cr.club_link)))) "+
    " JOIN competition_club cc ON cc.club=c.wikipedia_title "+
    " JOIN competition comp ON comp.code=cc.competition "+
    " WHERE coalesce(trim(cr.player_qid),'')<>'' AND comp.country_code='ENG' AND comp.level BETWEEN 1 AND 4 "+
    " AND cr.start_year IS NOT NULL AND cr.end_year IS NOT NULL "+
    " AND try_cast(substr(cc.season,1,4) AS INTEGER) BETWEEN cr.start_year AND cr.end_year"+
    "), flags AS ("+
    " SELECT player_qid,BOOL_OR(level=1) AS has_pl,BOOL_OR(level BETWEEN 2 AND 4) AS has_efl "+
    " FROM evidence GROUP BY player_qid"+
    ") SELECT player_qid FROM flags WHERE has_efl AND NOT has_pl ORDER BY hash(player_qid) LIMIT ?",
    [limit]
  );
  const ids=Array.from(new Set(eligible.map(row=>String(row.player_qid??"").trim()).filter(Boolean)));
  if(!ids.length)return [];
  return getArchiveGamePlayers(ids.length,"PLAYGROUND-EFL-HISTORICAL-POOL",undefined,ids,true);
}

const n = (v: unknown): number | null => v == null || v === "" ? null : Number(v);


/**
 * Preflight a small random batch of candidates against the season-stat table.
 * Career File used to fetch six tables for each candidate sequentially; that meant
 * a mobile device could scan the same Parquet source many times before a file appeared.
 * This performs one grouped pass for the whole batch and only opens a full profile
 * after a candidate has at least two usable club/season rows.
 */
export async function getStatEligibleCandidates(candidates: Candidate[], league: LeagueCode = "ENG-PL"): Promise<Candidate[]> {
  if (!candidates.length) return [];
  const archive = await careerArchive();
  const codes = league === "ALL" ? BIG_FIVE : [league];
  const competitionMarks = codes.map(() => "?").join(",");
  const eligible = new Map<string, number>();
  const batchSize = 120;
  for (let offset = 0; offset < candidates.length; offset += batchSize) {
    const batch = candidates.slice(offset, offset + batchSize);
    const ids = batch.map(candidate => candidate.id);
    const playerMarks = ids.map(() => "?").join(",");
    const rows = await archive.query(
      "WITH selected_clubs AS (" +
      " SELECT DISTINCT c.wikidata_qid AS club_qid, c.wikipedia_title AS club_title FROM competition_club cc " +
      " JOIN club c ON c.wikipedia_title=cc.club " +
      " WHERE cc.competition IN (" + competitionMarks + ") AND coalesce(trim(c.wikidata_qid),'')<>''" +
      ") " +
      "SELECT st.player_qid, COUNT(DISTINCT coalesce(nullif(st.club_qid,''), nullif(st.club_link,''), st.club) || '|' || st.season) AS stat_seasons " +
      "FROM stat_club st JOIN selected_clubs sc ON (sc.club_qid=st.club_qid OR (coalesce(trim(st.club_qid),'')='' AND lower(trim(st.club_link))=lower(trim(sc.club_title)))) " +
      "WHERE st.player_qid IN (" + playerMarks + ") " +
      "AND coalesce(st.competition_group,'') <> 'Total' AND st.apps IS NOT NULL AND st.goals IS NOT NULL " +
      "AND coalesce(trim(st.season),'') <> '' GROUP BY st.player_qid " +
      "HAVING COUNT(DISTINCT coalesce(nullif(st.club_qid,''), nullif(st.club_link,''), st.club) || '|' || st.season) >= 2",
      [...codes, ...ids]
    );
    for (const row of rows) eligible.set(String(row.player_qid), Number(row.stat_seasons ?? 0));
  }
  return candidates
    .filter(candidate => eligible.has(candidate.id))
    .map(candidate => ({ ...candidate, statSeasons: eligible.get(candidate.id) ?? 0 }));
}

export async function getPlayer(id: string, league: LeagueCode = "ENG-PL"): Promise<Player> {
  const a = await careerArchive();
  const codes = league === "ALL" ? BIG_FIVE : [league];
  const competitionMarks = codes.map(() => "?").join(",");
  const selectedClubsCte =
    "WITH selected_clubs AS (" +
    " SELECT DISTINCT c.wikidata_qid AS club_qid, c.wikipedia_title AS club_title FROM competition_club cc " +
    " JOIN club c ON c.wikipedia_title=cc.club " +
    " WHERE cc.competition IN (" + competitionMarks + ") AND coalesce(trim(c.wikidata_qid),'')<>''" +
    ") ";
  // Keep both the visible career and its season clues inside the same selected
  // competition. Filtering candidates alone is not enough: it previously allowed
  // one PL club to qualify a player, then exposed every overseas spell in the UI.
  // Run queries sequentially on the shared DuckDB connection; concurrent prepared queries can contend on one connection.
  const spells = await a.query(selectedClubsCte +
    "SELECT cr.* FROM career cr JOIN selected_clubs sc ON sc.club_qid=cr.club_qid " +
    "WHERE cr.player_qid=? AND cr.start_year IS NOT NULL " +
    "AND (cr.end_year IS NULL OR cr.end_year>=cr.start_year) ORDER BY cr.seq", [...codes, id]);
  const stats = await a.query(selectedClubsCte +
    "SELECT st.club,st.club_link,st.club_qid,st.season,SUM(st.apps) apps,SUM(st.goals) goals,SUM(st.assists) assists " +
    "FROM stat_club st JOIN selected_clubs sc ON (sc.club_qid=st.club_qid OR (coalesce(trim(st.club_qid),'')='' AND lower(trim(st.club_link))=lower(trim(sc.club_title)))) " +
    "WHERE st.player_qid=? AND coalesce(st.competition_group,'')<>'Total' " +
    "AND coalesce(trim(st.season),'')<>'' " +
    "GROUP BY st.club,st.club_link,st.club_qid,st.season", [...codes, id]);
  const profile = await a.query("SELECT * FROM player_profile WHERE player_qid=? LIMIT 1", [id]);
  const birth = await a.query("SELECT birth_date,precision FROM birth WHERE player_qid=? LIMIT 1", [id]);
  const national = await a.query("SELECT SUM(caps) caps,SUM(goals) goals,list(team_name) teams, " +
    "arg_max(team_name,caps) FILTER (WHERE NOT regexp_matches(team_name,'(?i)\\bU(1[789]|2[0-3])\\b')) AS senior_team " +
    "FROM national WHERE player_qid=?", [id]);
  const squadInfo = await a.query("SELECT arg_max(position,try_cast(substr(season,1,4) AS INTEGER)) AS position, " +
    "arg_max(nationality,try_cast(substr(season,1,4) AS INTEGER)) AS nationality " +
    "FROM squad WHERE player_qid=?", [id]);
  if (!spells.length) throw new Error("No usable career record for this player. Try the next file.");
  const first = spells[0], info = profile[0] ?? {}, dob = birth[0] ?? {}, intl = national[0] ?? {}, squad = squadInfo[0] ?? {};
  const source = String(first.source_title ?? "");
  const revision = n(first.source_revid);
  return {
    id, name: String(first.player ?? "Unknown"), fullName: String(info.full_name ?? first.player ?? "Unknown"),
    nationality: String(squad.nationality ?? intl.senior_team ?? ""),
    position: String(squad.position ?? ""),
    height: n(info.height_cm), birthDate: String(dob.birth_date ?? ""), birthPrecision: n(dob.precision),
    birthplace: String(info.birth_place ?? ""),
    spells: spells.map((r: any) => ({ seq: Number(r.seq ?? 0), years: String(r.years_raw ?? ""),
      start: n(r.start_year), end: n(r.end_year), club: String(r.club_name ?? "Unknown club"),
      clubLink: String(r.club_link ?? ""), clubQid: String(r.club_qid ?? ""), loan: Boolean(r.loan), apps: n(r.apps), goals: n(r.goals),
      sourceTitle: String(r.source_title ?? source), sourceRevision: n(r.source_revid) ?? revision })),
    stats: stats.map((r: any) => ({ club: String(r.club ?? ""), clubLink: String(r.club_link ?? ""), clubQid: String(r.club_qid ?? ""),
      season: String(r.season ?? ""), apps: n(r.apps), goals: n(r.goals), assists: n(r.assists) })),
    caps: n(intl.caps), internationalGoals: n(intl.goals),
    teams: Array.isArray(intl.teams) ? intl.teams.map(String).filter(Boolean) : [],
    wikipediaUrl: source ? "https://en.wikipedia.org/w/index.php?title=" + encodeURIComponent(source) +
      (revision ? "&oldid=" + revision : "") : "https://en.wikipedia.org/wiki/" + encodeURIComponent(String(first.player ?? ""))
  };
}
type TransferIndex = Map<string, Transfer[]>;
let transferIndexPromise: Promise<TransferIndex> | null = null;

function normaliseTransferName(value: string): string {
  return value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function parseTransferCsvLine(line: string): string[] {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') { value += '"'; i++; }
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { values.push(value); value = ""; }
    else value += char;
  }
  values.push(value);
  return values;
}

async function loadTransferIndex(): Promise<TransferIndex> {
  const response = await fetch("/career-data/transfers.csv", { cache: "force-cache" });
  if (!response.ok || !response.body) {
    if (response.status === 403 || response.status === 429 || response.status >= 500) {
      throw new Error("The optional transfer-history feed is temporarily blocked by its data host (" + response.status + "). No points have been deducted. Player identity, career timeline and all other clues remain available.");
    }
    throw new Error("Transfer history is unavailable (" + response.status + "). No points have been deducted.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const index = new Map<string, Transfer[]>();
  let buffer = "";
  let columns: string[] | null = null;
  let fields: Record<string, number> = {};

  const processLine = (rawLine: string) => {
    const line = rawLine.replace(/\r$/, "");
    if (!line) return;
    const values = parseTransferCsvLine(line);
    if (!columns) {
      columns = values.map((value, i) => i === 0 ? value.replace(/^\uFEFF/, "").trim() : value.trim());
      columns.forEach((column, i) => { fields[column] = i; });
      if (fields.player_name === undefined) throw new Error("Transfer data is missing its player_name column.");
      return;
    }
    const get = (key: string) => values[fields[key] ?? -1] ?? "";
    const playerKey = normaliseTransferName(get("player_name"));
    if (!playerKey) return;
    const rawFee = get("fee").trim();
    const cleaned = get("fee_cleaned").trim();
    const fee = rawFee && rawFee !== "?" && rawFee !== "-"
      ? rawFee
      : cleaned !== "" && Number.isFinite(Number(cleaned))
        ? "Approx. €" + Number(cleaned).toFixed(2) + "m"
        : "Not disclosed";
    const record: Transfer = {
      year: get("year"),
      from: get("source_club"),
      to: get("target_club"),
      fee,
      league: get("source_league") || get("target_league") || get("league")
    };
    const existing = index.get(playerKey);
    if (existing) existing.push(record);
    else index.set(playerKey, [record]);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        processLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer) processLine(buffer);
    if (!columns) throw new Error("The transfer data file was empty.");
  } finally {
    reader.releaseLock();
  }
  return index;
}

export async function getTransferHints(names: string[]): Promise<Transfer[]> {
  if (!transferIndexPromise) {
    transferIndexPromise = loadTransferIndex().catch(error => {
      transferIndexPromise = null;
      throw error;
    });
  }
  const index = await transferIndexPromise;
  const unique = new Map<string, Transfer>();
  for (const name of names) {
    for (const record of index.get(normaliseTransferName(name)) ?? []) {
      unique.set([record.year,record.from,record.to,record.fee].join("|"), record);
    }
  }
  return Array.from(unique.values()).sort((a,b) => a.year.localeCompare(b.year));
}

export type HistoricalClubRecord={player:string;club:string;startYear:number|null;endYear:number|null;position:string};
const normaliseCareerName=(value:string)=>value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");

/**
 * Resolve the club spell recorded for a tournament-year player name.
 * Exact normalised names only: ambiguous/fuzzy surname guesses are intentionally avoided.
 * Missing/overlapping archive coverage is surfaced as unknown by the caller.
 */
export async function getCareerClubsAtYear(names:string[],year:number):Promise<Map<string,HistoricalClubRecord[]>>{
  const unique=Array.from(new Set(names.map(normaliseCareerName).filter(Boolean)));
  const result=new Map<string,HistoricalClubRecord[]>();
  if(!unique.length||!Number.isFinite(year))return result;
  const archive=await careerArchive();
  const values=unique.map(()=>"(?)").join(",");
  const rows=await archive.query(
    "WITH wanted(name_key) AS (VALUES "+values+"), profile AS ("+
    " SELECT player_qid,arg_max(position,try_cast(substr(season,1,4) AS INTEGER)) AS position "+
    " FROM squad WHERE try_cast(substr(season,1,4) AS INTEGER) BETWEEN ? AND ? GROUP BY player_qid"+
    ") "+
    "SELECT cr.player,cr.club_name,cr.start_year,cr.end_year,coalesce(profile.position,'') AS position "+
    "FROM career cr JOIN wanted w ON regexp_replace(strip_accents(lower(cr.player)),'[^a-z0-9]','','g')=w.name_key "+
    "LEFT JOIN profile ON profile.player_qid=cr.player_qid "+
    "WHERE coalesce(cr.start_year,0)<=? AND coalesce(cr.end_year,cr.start_year,0)>=? "+
    "ORDER BY cr.player_qid,cr.start_year,cr.seq",
    [...unique,year-1,year+1,year,year]
  );
  for(const row of rows){
    const player=String(row.player??"");
    const key=normaliseCareerName(player);
    const list=result.get(key)??[];
    list.push({player,club:String(row.club_name??""),startYear:n(row.start_year),endYear:n(row.end_year),position:String(row.position??"")});
    result.set(key,list);
  }
  return result;
}


export type CareerFileV2SeasonClue = {
  season:string; club:string; shirtNumber:number|null; position:string; nationality:string;
};
export type CareerFileV2Honour = {
  kind:"INDIVIDUAL_AWARD"|"NATIONAL_TITLE"|"CLUB_TITLE"|"TOP_SCORER"; label:string; year:number; detail:string; rank:number|null;
};
export type CareerFileV2Teammate = { name:string; club:string; season:string };
export type CareerFileV2Transfer = { season:string; window:string; kind:string; movedOn:string; from:string; to:string; feeText:string; feeKind:string; feeAmount:number|null; feeCurrency:string; feeEurApprox:number|null; sourceTitle:string };
export type CareerFileV2Enrichment = {
  seasons:CareerFileV2SeasonClue[];
  honours:CareerFileV2Honour[];
  teammates:CareerFileV2Teammate[];
  transfers:CareerFileV2Transfer[];
};

/** Evidence-backed Career File 2.0 clues from the season squad and honours tables. */
export async function getCareerFileV2Enrichment(playerQid:string):Promise<CareerFileV2Enrichment>{
  if(!/^Q\d+$/.test(playerQid))return {seasons:[],honours:[],teammates:[],transfers:[]};
  const a=await careerArchive();
  const seasons=await a.query(
    "SELECT season, club, shirt_number, position, nationality FROM squad " +
    "WHERE player_qid=? ORDER BY try_cast(substr(season,1,4) AS INTEGER) DESC, club LIMIT 80",
    [playerQid]
  );
  const teammates=await a.query(
    "SELECT DISTINCT other.player AS name, own.club AS club, own.season AS season " +
    "FROM squad own JOIN squad other ON own.club=other.club AND own.season=other.season " +
    "WHERE own.player_qid=? AND other.player_qid<>? AND coalesce(trim(other.player),'')<>'' " +
    "ORDER BY own.season DESC, other.player LIMIT 80",
    [playerQid,playerQid]
  );
  const honours:CareerFileV2Honour[]=[];
  try{
    const awards=await a.query(
      "SELECT award, year, rank FROM award WHERE player_qid=? ORDER BY year DESC, rank LIMIT 30",
      [playerQid]
    );
    for(const row of awards)honours.push({
      kind:"INDIVIDUAL_AWARD",label:String(row.award??"Individual award").replace(/_/g," "),
      year:Number(row.year),detail:row.rank==null?"Listed in source award table":"Listed · source order/rank "+String(row.rank),
      rank:row.rank==null?null:Number(row.rank)
    });
  }catch{/* Older release or optional table unavailable. */}
  try{
    const titles=await a.query(
      "SELECT competition, year, team FROM national_title WHERE player_qid=? ORDER BY year DESC LIMIT 40",
      [playerQid]
    );
    for(const row of titles)honours.push({
      kind:"NATIONAL_TITLE",label:String(row.competition??"International title").replace(/_/g," "),
      year:Number(row.year),detail:"Listed in winning squad · "+String(row.team??""),
      rank:null
    });
  }catch{/* Older release or optional table unavailable. */}
  try{
    const clubTitles=await a.query(
      "SELECT DISTINCT w.competition, w.season_start, w.winner_name, cc.club " +
      "FROM winner w JOIN competition_club cc ON cc.competition=w.competition " +
      "AND try_cast(substr(cc.season,1,4) AS INTEGER)=w.season_start AND cc.club=w.club " +
      "JOIN squad s ON s.club=cc.club AND s.season=cc.season AND s.player_qid=? " +
      "ORDER BY w.season_start DESC LIMIT 30",
      [playerQid]
    );
    for(const row of clubTitles)honours.push({
      kind:"CLUB_TITLE",label:String(row.competition??"Club honour").replace(/_/g," "),
      year:Number(row.season_start),detail:"Listed in winning club squad · "+String(row.winner_name??"")+". Appearance or medal not confirmed",
      rank:null
    });
  }catch{/* Older release or optional table unavailable. */}
  const topScorers:CareerFileV2Honour[]=[];
  try{
    const rows=await a.query(
      "SELECT competition, season, rank, goals FROM top_scorer WHERE player_qid=? ORDER BY season DESC, rank LIMIT 20",
      [playerQid]
    );
    for(const row of rows){
      const yearMatch=String(row.season??"").match(/(?:19|20)\d{2}/);
      topScorers.push({kind:"TOP_SCORER",label:String(row.competition??"League")+" top scorers",
        year:yearMatch?Number(yearMatch[0]):0,
        detail:"Rank "+String(row.rank??"—")+" · "+String(row.goals??"—")+" league goals · source table",
        rank:row.rank==null?null:Number(row.rank)});
    }
  }catch{/* Optional table unavailable in older releases. */}
  honours.push(...topScorers.filter(item=>item.year>0));
  let transfers:CareerFileV2Transfer[]=[];
  try{
    const rows=await a.query(
      "SELECT season, transfer_window, kind, moved_on, from_club, to_club, fee_text, fee_kind, fee_amount, fee_currency, fee_eur, source_title " +
      "FROM transfer WHERE player_qid=? ORDER BY season DESC, moved_on DESC LIMIT 30",
      [playerQid]
    );
    transfers=rows.map(row=>({
      season:String(row.season??""),window:String(row.transfer_window??""),kind:String(row.kind??""),
      movedOn:row.moved_on==null?"":String(row.moved_on),
      from:String(row.from_club??""),to:String(row.to_club??""),
      feeText:String(row.fee_text??""),feeKind:String(row.fee_kind??""),
      feeAmount:row.fee_amount==null?null:Number(row.fee_amount),feeCurrency:String(row.fee_currency??""),
      feeEurApprox:row.fee_eur==null?null:Number(row.fee_eur),sourceTitle:String(row.source_title??"")
    }));
  }catch{/* Optional table unavailable in older releases. */}
  return {
    seasons:seasons.map(row=>({season:String(row.season??""),club:String(row.club??""),
      shirtNumber:row.shirt_number==null?null:Number(row.shirt_number),position:String(row.position??""),
      nationality:String(row.nationality??"")})),
    honours,
    teammates:teammates.map(row=>({name:String(row.name??""),club:String(row.club??""),season:String(row.season??"")})),
    transfers
  };
}
