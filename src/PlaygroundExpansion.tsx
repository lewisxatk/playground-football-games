import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { getCompactGamePlayers, getStaticArchivePlayers, type MobileGamePoolName } from "./useArchivePlayers";
import type { ArchiveGamePlayer } from "./careerFileData";

type ExpansionProps = { dailyDone: boolean; dailyScore?: number; onDailyComplete: (score: number) => void };
type Mode = "daily" | "practice";
const POOL_SEED = "PLAYGROUND-GAME-POOL-2026-11";
const PRACTICE_HISTORY_LIMIT = 60;
function readPracticeHistory(key:string):string[]{
 try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"):[];}
 catch{return [];}
}
function savePracticeHistory(key:string,value:string){
 try{const history=readPracticeHistory(key);localStorage.setItem(key,JSON.stringify([...history.filter(item=>item!==value),value].slice(-PRACTICE_HISTORY_LIMIT)));}
 catch{/* repeat protection is best-effort when storage is unavailable */}
}
function freshPracticeChoice<T>(items:T[],seed:string,key:(item:T)=>string,historyKey:string,mode:Mode):T|null{
 if(!items.length)return null;
 const start=hash(seed)%items.length;
 if(mode==="daily")return items[start];
 const recent=new Set(readPracticeHistory(historyKey));
 for(let offset=0;offset<items.length;offset++){
  const item=items[(start+offset)%items.length];
  if(!recent.has(key(item)))return item;
 }
 return items[start];
}

const dayKey = () => new Date().toISOString().slice(0, 10);
const normalise = (value: string) => value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
function hash(value: string) { let h=2166136261; for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);} return h>>>0; }
function seededShuffle<T>(items:T[], seed:string):T[] { const result=[...items]; let s=hash(seed)||1; for(let i=result.length-1;i>0;i--){s=(s*1664525+1013904223)>>>0;const j=s%(i+1);[result[i],result[j]]=[result[j],result[i]];} return result; }
function answerMatches(input:string, player:ArchiveGamePlayer, pool:ArchiveGamePlayer[]) {
 const key=normalise(input);
 if(!key)return false;
 const aliasNames=(player.aliases??[]).map(alias=>typeof alias==="string"?alias:(alias.title??"")).filter(Boolean);
 const names=[player.name,player.fullName??"",...aliasNames].filter(Boolean);
 if(names.some(name=>normalise(name)===key))return true;
 const surname=normalise(player.name.trim().split(/\s+/).at(-1)??"");
 return key===surname && pool.filter(p=>normalise(p.name.trim().split(/\s+/).at(-1)??"")===surname).length===1;
}
function useExpansionPool(poolName:MobileGamePoolName) {
 const fallbackLimit=poolName==="teammateBridge"?2400:1800;
 const [players,setPlayers]=useState<ArchiveGamePlayer[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let live=true;
  setLoading(true);setError("");
  getCompactGamePlayers(poolName).catch(async compactError=>{
   // Backward-compatible fallback while the first compact pool is being generated.
   const fallback=await getStaticArchivePlayers(POOL_SEED,fallbackLimit);
   if(fallback?.length)return fallback;
   throw compactError;
  }).then(result=>{if(live)setPlayers(result);}).catch(problem=>{
   if(live)setError(problem instanceof Error?problem.message:"Player database unavailable.");
  }).finally(()=>{if(live)setLoading(false);});
  return()=>{live=false;};
 },[attempt,poolName]);
 const retry=useCallback(()=>{setPlayers([]);setError("");setAttempt(value=>value+1);},[]);
 return {players,loading,error,retry};
}
function ExpansionFrame({title,eyebrow,description,children}:{title:string;eyebrow:string;description:string;children:React.ReactNode}) {
 return <div className="arc-shell arc-expansion"><header className="arc-top"><a className="arc-brand" href="/">PLAY<span>GROUND</span><b>®</b></a><div className="arc-top-center">FOOTBALL / DAILY ARCADE</div><div className="arc-top-right"><a className="arc-streak-pill" href="/locker-room">LOCKER ROOM ↗</a><a className="arc-menu-button" href="/">ALL GAMES</a></div></header><main className="arc-main"><div className="arc-page-heading"><div className="arc-eyebrow"><span/>{eyebrow}</div><div className="arc-heading-line"><div><h1>{title}</h1><p>{description}</p></div></div></div>{children}</main><footer className="arc-footer"><a href="/">PLAYGROUND®</a><span>DAILY CHALLENGES RESET AT 00:00 GMT</span><a href="/locker-room">LOCKER ROOM ↗</a></footer></div>;
}
function ModeTabs({mode,setMode,dailyDone}:{mode:Mode;setMode:(mode:Mode)=>void;dailyDone:boolean}) {
 return <div className="arc-mode-switch"><button className={mode==="daily"?"active":""} onClick={()=>setMode("daily")}>TODAY'S CHALLENGE {dailyDone?"✓":""}</button><button className={mode==="practice"?"active":""} onClick={()=>setMode("practice")}>PRACTICE / UNLIMITED</button><span>UTC / {dayKey()}</span></div>;
}
function LoadingPanel({error,retry}:{error:string;retry:()=>void}) {
 return <section className="arc-card exp-panel"><div className="exp-loading-ball">⚽</div><h2>{error?"ARCHIVE UNAVAILABLE":"BUILDING THE PLAYER POOL"}</h2><p>{error||"Loading a compact, cached sample of the verified career archive. The game reuses the shared browser cache."}</p>{error&&<button className="arc-button" onClick={retry}>RETRY ARCHIVE ↗</button>}</section>;
}
function CompletePanel({title,detail,score,onAgain}:{title:string;detail:string;score:number;onAgain:()=>void}) {
 return <motion.section className="arc-card exp-panel exp-complete" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}><span className="arc-result-tick">✓</span><small>FULL-TIME</small><h2>{title}</h2><p>{detail}</p><strong>{score.toLocaleString("en-GB")} PTS</strong><button className="arc-button" onClick={onAgain}>PLAY AGAIN ↻</button></motion.section>;
}

type UndercardOption={player:ArchiveGamePlayer;appearances:number};
function buildUndercardRounds(players:ArchiveGamePlayer[],seed:string,count:number):UndercardOption[][] {
 const pool=players.filter((p):p is ArchiveGamePlayer & {leagueAppearances:number}=>Boolean(p.name)&&Number(p.leagueAppearanceRows??0)>0&&p.leagueAppearances!==null&&p.leagueAppearances!==undefined&&Number.isFinite(p.leagueAppearances)&&p.leagueAppearances>=0);
 const rounds:UndercardOption[][]=[];const used=new Set<string>();
 for(let round=0;round<count;round++){
  let found:UndercardOption[]|null=null;
  for(let attempt=0;attempt<160;attempt++){
   const candidates=seededShuffle(pool.filter(p=>!used.has(p.id)),seed+":"+round+":"+attempt).slice(0,4);
   if(candidates.length<4)break;
   const values=candidates.map(player=>({player,appearances:player.leagueAppearances})).sort((a,b)=>a.appearances-b.appearances);
   if(values[0].appearances<values[1].appearances){found=seededShuffle(values,seed+":display:"+round);break;}
  }
  if(!found)break;
  found.forEach(option=>used.add(option.player.id));rounds.push(found);
 }
 return rounds;
}
export function UndercardPage({dailyDone,dailyScore,onDailyComplete}:ExpansionProps) {
 const {players,loading,error,retry}=useExpansionPool("undercard");
 const [mode,setMode]=useState<Mode>("daily"),[practiceSeed,setPracticeSeed]=useState("practice-1"),[round,setRound]=useState(0),[chosen,setChosen]=useState<string|null>(null),[score,setScore]=useState(0),[finished,setFinished]=useState(false);
 const seed=mode==="daily"?"OFF RADAR:"+dayKey():"OFF RADAR:"+practiceSeed;
 const rounds=useMemo(()=>{
  if(mode==="daily")return buildUndercardRounds(players,seed,5);
  const recent=new Set(readPracticeHistory("playground.undercard.practice-history.v1"));
  for(let attempt=0;attempt<24;attempt++){
   const candidate=buildUndercardRounds(players,seed+":"+attempt,5);
   const key=candidate.map(round=>round.map(option=>option.player.id).sort().join(",")).join("|");
   if(candidate.length===5&&!recent.has(key))return candidate;
  }
  return buildUndercardRounds(players,seed,5);
 },[players,seed,mode]);
 const roundHistoryKey=useMemo(()=>rounds.map(round=>round.map(option=>option.player.id).sort().join(",")).join("|"),[rounds]);
 useEffect(()=>{if(mode==="practice"&&finished&&rounds.length===5)savePracticeHistory("playground.undercard.practice-history.v1",roundHistoryKey);},[mode,finished,rounds.length,roundHistoryKey]);
 const options=rounds[round]??[];
 const answer=options.length?[...options].sort((a,b)=>a.appearances-b.appearances)[0]:null;
 const correct=chosen!==null&&answer?.player.id===chosen;
 const next=()=>{
  if(chosen===null)return;
  const gain=correct&&answer?100+Math.min(200,Math.round(200*(1-(answer.appearances/(Math.max(1,options.map(x=>x.appearances).sort((a,b)=>a-b)[1])))))):0;
  const total=score+gain;
  if(round+1>=rounds.length){setScore(total);setFinished(true);if(mode==="daily"&&!dailyDone)onDailyComplete(total);return;}
  setScore(total);setRound(v=>v+1);setChosen(null);
 };
 const restart=(nextMode:Mode)=>{
  setMode(nextMode);setRound(0);setChosen(null);setScore(0);setFinished(false);
  if(nextMode==="practice")setPracticeSeed("practice-"+Math.random().toString(36).slice(2));
 };
 return <ExpansionFrame title="OFF RADAR." eyebrow="RARITY RUN / PLAYER KNOWLEDGE" description="Four footballers. One has the fewest recorded league appearances. Spot the less obvious name and bank the rarity bonus.">
  <ModeTabs mode={mode} setMode={restart} dailyDone={dailyDone}/>
  {dailyDone&&mode==="daily"?<CompletePanel title="TODAY'S RUN IS BANKED." detail="Your daily Off Radar result is already saved. Practice runs remain unlimited." score={dailyScore??score} onAgain={()=>restart("practice")}/>:
  loading&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  error&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  finished?<CompletePanel title="RUN COMPLETE." detail={"You identified the lowest recorded appearance total in "+rounds.length+" rounds."} score={dailyScore??score} onAgain={()=>restart(mode)}/>:
  rounds.length<5?<section className="arc-card exp-panel"><h2>NOT ENOUGH VERIFIED STAT ROWS</h2><p>The archive could not build five four-player rounds with a unique lowest total. No fallback answers will be invented.</p><button className="arc-button" onClick={retry}>RETRY ARCHIVE ↗</button></section>:
  <section className="arc-card exp-panel"><div className="arc-game-meta"><span>{mode==="daily"?"DAILY RARITY RUN":"PRACTICE / UNLIMITED"}</span><b>ROUND {round+1} / 5</b></div><div className="exp-scoreline"><span>YOUR SCORE</span><strong>{score.toLocaleString("en-GB")} PTS</strong></div><h2>WHO HAS FEWER RECORDED LEAGUE APPEARANCES?</h2><p className="arc-muted">Choose the player with the smaller archive-recorded league appearance total. Figures are source-dependent and may not cover every competition or season.</p><div className="exp-options">{options.map(option=><button key={option.player.id} disabled={chosen!==null} className={chosen===option.player.id?(option.player.id===answer?.player.id?"correct":"wrong"):""} onClick={()=>setChosen(option.player.id)}><small>{option.player.nationality||"NATIONALITY UNLISTED"}</small><strong>{option.player.name}</strong><span>{option.player.currentClub||"Club not listed"}</span>{chosen!==null&&<b>{option.appearances.toLocaleString("en-GB")} APPS</b>}</button>)}</div>{chosen!==null&&<div className="arc-feedback"><b>{correct?"GOOD SCOUTING.":"NOT OFF RADAR."}</b><p>{answer?.player.name} has the fewest recorded league appearances in this group: {answer?.appearances.toLocaleString("en-GB")}.</p><button className="arc-button" onClick={next}>{round===4?"BANK RESULT":"NEXT ROUND ↗"}</button></div>}</section>}
 </ExpansionFrame>;
}

type BridgeEdge={club:string;year:number};
type BridgeGraph=Map<string,Map<string,BridgeEdge>>;
type BridgePuzzle={path:ArchiveGamePlayer[];edges:BridgeEdge[]};
function buildBridgeGraph(players:ArchiveGamePlayer[]):BridgeGraph {
 const buckets=new Map<string,Map<string,ArchiveGamePlayer>>();
 for(const player of players)for(const spell of player.spells??[]){
  if(!spell.club||spell.startYear===null||!Number.isFinite(spell.startYear))continue;
  const start=Math.max(1880,spell.startYear),end=Math.min(2026,spell.endYear??spell.startYear,start+12);
  const club=spell.clubId||spell.clubQid||normalise(spell.club);
  for(let year=start;year<=end;year++){
   const key=club+"|"+year;const bucket=buckets.get(key)??new Map<string,ArchiveGamePlayer>();bucket.set(player.id,player);buckets.set(key,bucket);
  }
 }
 const graph:BridgeGraph=new Map();
 for(const [key,bucket] of buckets){
  const rows=[...bucket.values()];if(rows.length<2||rows.length>45)continue;
  const [clubPart,yearPart]=key.split("|");const edge={club:rows[0].spells.find(s=>(s.clubId||s.clubQid||normalise(s.club))===clubPart)?.club??clubPart,year:Number(yearPart)};
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const left=graph.get(rows[i].id)??new Map<string,BridgeEdge>();const right=graph.get(rows[j].id)??new Map<string,BridgeEdge>();
   if(!left.has(rows[j].id))left.set(rows[j].id,edge);if(!right.has(rows[i].id))right.set(rows[i].id,edge);
   graph.set(rows[i].id,left);graph.set(rows[j].id,right);
  }
 }
 return graph;
}
function findBridgePuzzle(players:ArchiveGamePlayer[],graph:BridgeGraph,seed:string):BridgePuzzle|null {
 const byId=new Map(players.map(p=>[p.id,p]));
 const starts=seededShuffle(players.filter(p=>(graph.get(p.id)?.size??0)>=2),seed+":starts");
 for(const start of starts.slice(0,180)){
  const queue:string[][]=[[start.id]],seen=new Set([start.id]);
  while(queue.length){
   const path=queue.shift()!;if(path.length>4)continue;
   const last=path[path.length-1];
   if(path.length>=3&&last!==start.id){
    const nodes=path.map(id=>byId.get(id)).filter(Boolean) as ArchiveGamePlayer[];
    const edges=path.slice(0,-1).map((id,i)=>graph.get(id)?.get(path[i+1])).filter(Boolean) as BridgeEdge[];
    if(nodes.length===path.length&&edges.length===path.length-1)return {path:nodes,edges};
   }
   if(path.length===4)continue;
   for(const next of graph.get(last)?.keys()??[]){if(!seen.has(next)){seen.add(next);queue.push([...path,next]);}}
  }
 }
 return null;
}
export function TeammateBridgePage({dailyDone,dailyScore,onDailyComplete}:ExpansionProps) {
 const {players,loading,error,retry}=useExpansionPool("teammateBridge");
 const [mode,setMode]=useState<Mode>("daily"),[practiceSeed,setPracticeSeed]=useState("bridge-1"),[step,setStep]=useState(0),[guess,setGuess]=useState(""),[mistakes,setMistakes]=useState(0),[hints,setHints]=useState(0),[feedback,setFeedback]=useState(""),[finished,setFinished]=useState(false),[showRoute,setShowRoute]=useState(false);
 const graph=useMemo(()=>buildBridgeGraph(players),[players]);
 const seed=mode==="daily"?"BRIDGE:"+dayKey():"BRIDGE:"+practiceSeed;
 const puzzle=useMemo(()=>{
  if(mode==="daily")return findBridgePuzzle(players,graph,seed);
  const key=(candidate:ReturnType<typeof findBridgePuzzle>)=>candidate?.path.map(player=>player.id).join(">")??"";
  const recent=new Set(readPracticeHistory("playground.teammate-bridge.practice-history.v1"));
  for(let attempt=0;attempt<24;attempt++){
   const candidate=findBridgePuzzle(players,graph,seed+":"+attempt);
   if(candidate&&!recent.has(key(candidate)))return candidate;
  }
  return findBridgePuzzle(players,graph,seed);
 },[players,graph,seed,mode]);
 useEffect(()=>{if(mode==="practice"&&finished&&puzzle)savePracticeHistory("playground.teammate-bridge.practice-history.v1",puzzle.path.map(player=>player.id).join(">"));},[mode,finished,puzzle]);
 const intermediates=puzzle?.path.slice(1,-1)??[];
 const score=Math.max(100,1000-mistakes*100-hints*150);
 const current=puzzle?.path[step]??null;
 const expected=intermediates[step]??null;
 const submit=()=>{
  if(!guess.trim()||!expected||!puzzle)return;
  if(answerMatches(guess,expected,players)){
   setFeedback("Correct link. Shared club: "+puzzle.edges[step].club+" ("+puzzle.edges[step].year+").");
   const next=step+1;setStep(next);setGuess("");
   if(next>=intermediates.length){setFinished(true);if(mode==="daily"&&!dailyDone)onDailyComplete(score);}
  }else{setMistakes(v=>v+1);setFeedback("That player is not the next verified link. Check the club overlap and try again.");}
 };
 const reveal=()=>{
  if(!puzzle||finished)return;setHints(v=>v+2);setShowRoute(true);setFinished(true);if(mode==="daily"&&!dailyDone)onDailyComplete(Math.max(100,score-300));
 };
 const restart=(nextMode:Mode)=>{
  setMode(nextMode);setStep(0);setGuess("");setMistakes(0);setHints(0);setFeedback("");setFinished(false);setShowRoute(false);
  if(nextMode==="practice")setPracticeSeed("bridge-"+Math.random().toString(36).slice(2));
 };
 return <ExpansionFrame title="TEAMMATE BRIDGE." eyebrow="CAREER CONNECTIONS / SHARED CLUBS" description="Connect two footballers through one or two players with a shared recorded club-year. The archive does not prove a specific matchday or month-level overlap.">
  <ModeTabs mode={mode} setMode={restart} dailyDone={dailyDone}/>
  {dailyDone&&mode==="daily"?<CompletePanel title="TODAY'S BRIDGE IS COMPLETE." detail="Your daily route has already been banked. Practice another connection whenever you like." score={dailyScore??score} onAgain={()=>restart("practice")}/>:
  loading&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  error&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  !puzzle?<section className="arc-card exp-panel"><h2>NO VERIFIED BRIDGE FOUND</h2><p>The current cached sample did not produce a valid two- or three-link route. We won't invent a teammate connection. Retry the archive or try a practice seed.</p><button className="arc-button" onClick={()=>{retry();restart(mode);}}>REBUILD BRIDGE ↗</button></section>:
  finished?<CompletePanel title={showRoute?"ROUTE REVEALED.":"CONNECTION MADE."} detail={puzzle.path.map(p=>p.name).join("  →  ")} score={score} onAgain={()=>restart(mode)}/>:
  <section className="arc-card exp-panel"><div className="arc-game-meta"><span>{mode==="daily"?"TODAY'S CONNECTION":"PRACTICE ROUTE"}</span><b>{intermediates.length} BRIDGE PLAYER{intermediates.length===1?"":"S"}</b></div><div className="exp-bridge-pair"><div><small>START</small><strong>{puzzle.path[0].name}</strong><span>{puzzle.path[0].nationality||"Nationality unlisted"}</span></div><i>↔</i><div><small>DESTINATION</small><strong>{puzzle.path.at(-1)?.name}</strong><span>{puzzle.path.at(-1)?.nationality||"Nationality unlisted"}</span></div></div><div className="exp-bridge-progress">{intermediates.map((player,i)=><div key={player.id} className={i<step?"done":""}><span>{i<step?"✓":String(i+1).padStart(2,"0")}</span><b>{i<step?player.name:"WHO CONNECTS?"}</b></div>)}</div><h2>WHO SHARES A RECORDED CLUB-YEAR WITH {current?.name.toLocaleUpperCase()} AND TAKES YOU CLOSER TO {puzzle.path.at(-1)?.name.toLocaleUpperCase()}?</h2><form className="exp-answer-form" onSubmit={e=>{e.preventDefault();submit();}}><input value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Enter the next teammate…" autoComplete="off"/><button className="arc-button" disabled={!guess.trim()}>SUBMIT LINK ↗</button></form>{feedback&&<div className="arc-feedback"><p>{feedback}</p></div>}<div className="exp-bridge-actions"><span>{mistakes} WRONG LINKS · {hints} HINTS</span><button className="arc-quiet" onClick={()=>{setHints(v=>v+1);setFeedback("The next link has a recorded spell at "+puzzle.edges[step].club+" in "+puzzle.edges[step].year+". The source records club-years, not match appearances.");}}>CLUE −150</button><button className="arc-quiet" onClick={reveal}>REVEAL ROUTE</button></div><p className="arc-muted">A connection means both players have a recorded spell at the same club in an overlapping year. Source dates are often year-level, so this does not prove month-level overlap or appearance in the same match.</p></section>}
 </ExpansionFrame>;
}

const PREMIER_LEAGUE_CLUB_KEYS = new Set([
 "arsenal","astonvilla","birminghamcity","blackburnrovers","blackpool","boltonwanderers",
 "bournemouth","afcbournemouth","bradfordcity","brentford","brightonandhovealbion","brightonhovealbion","brightonhovealbionfc","brighton",
 "burnley","cardiffcity","charltonathletic","chelsea","coventrycity","crystalpalace",
 "derbycounty","everton","fulham","huddersfieldtown","hullcity","ipswichtown",
 "leedsunited","leicestercity","liverpool","lutontown","manchestercity",
 "manchesterunited","middlesbrough","newcastleunited","norwichcity","nottinghamforest",
 "oldhamathletic","portsmouth","queensparkrangers","qpr","reading","sheffieldunited",
 "sheffieldwednesday","southampton","stokecity","sunderland","swanseacity",
 "tottenhamhotspur","watford","westbromwichalbion","westhamunited","wiganathletic",
 "wimbledon","wolves","wolverhamptonwanderers"
].map(normalise));
function isPremierLeaguePlayer(player:ArchiveGamePlayer){
 return (player.spells??[]).some(spell=>PREMIER_LEAGUE_CLUB_KEYS.has(normalise(spell.club??"")));
}
export function MysteryPlayerPage({dailyDone,dailyScore,onDailyComplete}:ExpansionProps) {
 const {players,loading,error,retry}=useExpansionPool("mysteryPlayer");
 const [mode,setMode]=useState<Mode>("daily"),[practiceSeed,setPracticeSeed]=useState("mystery-1"),[guess,setGuess]=useState(""),[revealed,setRevealed]=useState(0),[attempts,setAttempts]=useState(0),[feedback,setFeedback]=useState(""),[finished,setFinished]=useState(false),[won,setWon]=useState(false);
 const seed=mode==="daily"?"MYSTERY:"+dayKey():"MYSTERY:"+practiceSeed;
 // Every answer must have a recorded spell at a club that has played in the Premier League.
 const pool=useMemo(()=>players.filter(p=>p.name&&p.nationality&&p.position&&p.spells?.length>=1&&isPremierLeaguePlayer(p)),[players]);
 const target=useMemo(()=>freshPracticeChoice(pool,seed,p=>p.id,"playground.mystery-player.practice-history.v1",mode),[pool,seed,mode]);
 useEffect(()=>{if(mode==="practice"&&finished&&target)savePracticeHistory("playground.mystery-player.practice-history.v1",target.id);},[mode,finished,target]);
 const clues=useMemo(()=>{
  if(!target)return [];
  const spells=(target.spells??[]).filter(spell=>PREMIER_LEAGUE_CLUB_KEYS.has(normalise(spell.club??""))).sort((a,b)=>(a.startYear??9999)-(b.startYear??9999));
  const first=spells[0],last=spells.at(-1);
  const available=[
   {label:"NATIONALITY",value:target.nationality},
   {label:"POSITION",value:target.position},
   {label:"PREMIER LEAGUE CLUB",value:first?.club??"Not recorded"},
   {label:"ANOTHER PL CLUB",value:last?.club??first?.club??"Not recorded"},
   {label:"CAREER SPAN",value:first?.startYear&&last?.endYear?first.startYear+"–"+last.endYear:"Dates incomplete"},
   {label:"RECORDED LEAGUE APPEARANCES",value:target.leagueAppearanceRows&&target.leagueAppearances!==null&&Number.isFinite(target.leagueAppearances)?target.leagueAppearances.toLocaleString("en-GB"):"Not available"}
  ].filter(clue=>clue.value&&clue.value!=="Not recorded"&&clue.value!=="Dates incomplete"&&clue.value!=="Not available");
  return seededShuffle(available,seed+":"+target.id+":clue-order");
 },[target,seed]);
 const freeClues=3;
 const visibleCount=Math.min(clues.length,freeClues+revealed);
 const score=Math.max(100,1000-revealed*100-attempts*80);
 const finish=(success:boolean,finalScore=score)=>{
  setWon(success);setFinished(true);if(mode==="daily"&&!dailyDone)onDailyComplete(finalScore);
 };
 const submit=()=>{
  if(!guess.trim()||!target||finished)return;
  if(answerMatches(guess,target,pool)){finish(true);setFeedback("Player identified.");}
  else {const next=attempts+1;setAttempts(next);setFeedback("Not quite. Check the clues and try again.");if(next>=5)finish(false,Math.max(100,1000-revealed*100-next*80));}
  setGuess("");
 };
 const restart=(nextMode:Mode)=>{
  setMode(nextMode);setGuess("");setRevealed(0);setAttempts(0);setFeedback("");setFinished(false);setWon(false);
  if(nextMode==="practice")setPracticeSeed("mystery-"+Math.random().toString(36).slice(2));
 };
 return <ExpansionFrame title="MYSTERY PLAYER." eyebrow="PREMIER LEAGUE / PLAYER IDENTIFICATION" description="One Premier League footballer. Three free clues. Five guesses. Work out the player before spending points on extra information.">
  <ModeTabs mode={mode} setMode={restart} dailyDone={dailyDone}/>
  {dailyDone&&mode==="daily"?<CompletePanel title="TODAY'S PLAYER IS LOCKED." detail="Your daily mystery has already been completed. Switch to practice for another Premier League player." score={dailyScore??score} onAgain={()=>restart("practice")}/>:
  loading&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  error&&players.length===0?<LoadingPanel error={error} retry={retry}/>:
  !target?<section className="arc-card exp-panel"><h2>PLAYER FILE UNAVAILABLE</h2><p>The current archive sample does not contain enough verified Premier League player profiles to build a fair mystery. No unsupported clue will be shown.</p><button className="arc-button" onClick={retry}>RETRY ARCHIVE ↗</button></section>:
  finished?<CompletePanel title={won?"PLAYER IDENTIFIED.":"FILE REVEALED."} detail={target.name+" · "+target.nationality+" · "+target.position} score={score} onAgain={()=>restart(mode)}/>:
  <section className="arc-card exp-panel"><div className="arc-game-meta"><span>{mode==="daily"?"DAILY PREMIER LEAGUE FILE":"PRACTICE / UNLIMITED"}</span><b>{5-attempts} GUESSES LEFT</b></div><div className="exp-mystery-card"><span>?</span><small>PREMIER LEAGUE / IDENTITY REDACTED</small></div><div className="exp-scoreline"><span>AVAILABLE SCORE</span><strong>{score.toLocaleString("en-GB")} PTS</strong></div><div className="exp-clues">{clues.slice(0,visibleCount).map((clue,i)=><motion.div key={clue.label} initial={{opacity:0,x:-8}} animate={{opacity:1,x:0}}><span>{String(i+1).padStart(2,"0")}</span><b>{clue.label}</b><strong>{clue.value}</strong>{i<freeClues&&<em>FREE</em>}</motion.div>)}</div><div className="exp-mystery-actions"><span>{Math.max(0,clues.length-visibleCount)} CLUES HIDDEN · FIRST 3 FREE</span><button className="arc-quiet" disabled={visibleCount>=clues.length} onClick={()=>setRevealed(v=>v+1)}>REVEAL EXTRA CLUE −100 PTS</button></div><form className="exp-answer-form" onSubmit={e=>{e.preventDefault();submit();}}><input value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Player full name or unique surname…" autoComplete="off"/><button className="arc-button" disabled={!guess.trim()}>IDENTIFY ↗</button></form>{feedback&&<div className="arc-feedback"><p>{feedback}</p></div>}<p className="arc-muted">All answers have a recorded Premier League club spell. The three opening clues are free and randomly ordered each round. Extra clues cost points; wrong guesses also reduce your score.</p></section>}
 </ExpansionFrame>;
}

type LockerGame={id:string;title:string};
type CollectionCard={id:string;name:string;nationality:string;position:string;club:string;appearances:number|null;rarity:"COMMON"|"UNCOMMON"|"RARE"|"ICON"};
type LockerAccount={nickname:string;createdAt:string;streak:number;bestStreak:number;daily:Record<string,Record<string,number>>;totals:Record<string,number>};
function utcDaysAgo(offset:number){const d=new Date();d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-offset);return d.toISOString().slice(0,10);}
function completionCount(account:LockerAccount){return Object.values(account.totals).reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0);}
function totalPoints(account:LockerAccount){return Object.values(account.daily).reduce((sum,day)=>sum+Object.values(day).reduce((n,value)=>n+(Number(value)||0),0),0);}
export function LockerRoomDashboard({account,games}:{account:LockerAccount;games:readonly LockerGame[]}) {
 const [collection,setCollection]=useState<CollectionCard[]>([]);
 const [packsOpened,setPacksOpened]=useState(0);
 const [collectionLoaded,setCollectionLoaded]=useState(false);
 const [packState,setPackState]=useState<"idle"|"opening"|"revealed">("idle");
 const [packReveal,setPackReveal]=useState<CollectionCard[]>([]);
 const [packError,setPackError]=useState("");
 const [shareMessage,setShareMessage]=useState("");
 useEffect(()=>{
  const loadCollection=()=>{
   try{
    const saved=JSON.parse(localStorage.getItem("playground-player-collection-v1")||"[]");
    if(Array.isArray(saved))setCollection(saved.filter((card:any)=>card&&typeof card.id==="string"&&typeof card.name==="string"));
    setPacksOpened(Math.max(0,Math.floor(Number(localStorage.getItem("playground-packs-opened-v1"))||0)));
   }catch{/* Keep the Locker Room usable if local storage is unavailable. */}
   setCollectionLoaded(true);
  };
  loadCollection();
  window.addEventListener("playground-collection-updated",loadCollection);
  return()=>window.removeEventListener("playground-collection-updated",loadCollection);
 },[]);
 useEffect(()=>{
  if(!collectionLoaded)return;
  try{
   localStorage.setItem("playground-player-collection-v1",JSON.stringify(collection));
   localStorage.setItem("playground-packs-opened-v1",String(packsOpened));
  }catch{/* The active session remains usable if storage is full or disabled. */}
 },[collection,collectionLoaded,packsOpened]);
 const total=completionCount(account),xp=totalPoints(account)+total*40,level=Math.max(1,Math.floor(Math.sqrt(xp/300))+1);
 const currentFloor=(level-1)*(level-1)*300,nextFloor=level*level*300,progress=Math.min(100,Math.max(0,(xp-currentFloor)/Math.max(1,nextFloor-currentFloor)*100));
 const today=account.daily[dayKey()]??{},todayGames=Object.keys(today).length,todayPoints=Object.values(today).reduce((sum,value)=>sum+value,0);
 const weekly=Array.from({length:7},(_,i)=>({day:utcDaysAgo(6-i),score:Object.values(account.daily[utcDaysAgo(6-i)]??{}).reduce((sum,value)=>sum+value,0),games:Object.keys(account.daily[utcDaysAgo(6-i)]??{}).length}));
 const weeklyPoints=weekly.reduce((sum,row)=>sum+row.score,0),weeklyGames=weekly.reduce((sum,row)=>sum+row.games,0);
 const recentDays=Array.from({length:30},(_,i)=>{const day=utcDaysAgo(29-i);const scores=account.daily[day]??{};return {day,score:Object.values(scores).reduce((sum,value)=>sum+value,0),games:Object.keys(scores).length};});
 const packsEarned=Math.floor(total/5),packsAvailable=Math.max(0,packsEarned-packsOpened);
 const shareChallenge=async()=>{
  const url=window.location.origin+"/";
  const message="Can you beat my PLAYGROUND matchday? I scored "+todayPoints.toLocaleString("en-GB")+" points across "+todayGames+" daily games and I'm on a "+account.streak+"-day streak. Today's challenges are the same for everyone: "+url;
  try{
   if(typeof navigator!=="undefined"&&navigator.share){await navigator.share({title:"PLAYGROUND matchday challenge",text:message,url});setShareMessage("Challenge shared.");}
   else if(typeof navigator!=="undefined"&&navigator.clipboard){await navigator.clipboard.writeText(message);setShareMessage("Challenge copied to clipboard.");}
   else setShareMessage(url);
  }catch{/* A dismissed share sheet is not an error. */}
 };
 const openPlayerPack=async()=>{
  if(packsAvailable<=0||packState==="opening")return;
  setPackError("");setPackState("opening");
  try{
   const pool=await getCompactGamePlayers("mysteryPlayer").catch(async()=>await getStaticArchivePlayers(POOL_SEED,1600));
   if(!pool?.length)throw new Error("The player card archive is unavailable. Try again after the player pool refresh.");
   const owned=new Set(collection.map(card=>card.id));
   const picked=seededShuffle(pool.filter(player=>!owned.has(player.canonicalId??player.id)),"LOCKER-PACK:"+packsOpened+":"+dayKey()).slice(0,3);
   if(picked.length<3)throw new Error("Your current player pool does not contain three new cards.");
   const cards:CollectionCard[]=picked.map(player=>{
    const apps=player.leagueAppearances;
    const rarity:CollectionCard["rarity"]=apps!==null&&apps>=250?"ICON":apps!==null&&apps>=100?"RARE":apps!==null&&apps>=30?"UNCOMMON":"COMMON";
    return {id:player.canonicalId??player.id,name:player.name,nationality:player.nationality||"Unknown nationality",position:player.position||"Position unlisted",club:player.currentClub||player.spells?.[0]?.club||"Club unlisted",appearances:apps,rarity};
   });
   setPackReveal(cards);setCollection(old=>[...old,...cards]);setPacksOpened(value=>value+1);setPackState("revealed");
  }catch(problem){setPackError(problem instanceof Error?problem.message:"Could not open the player pack.");setPackState("idle");}
 };
 const mastery=[...games].map(game=>({ ...game,count:account.totals[game.id]??0,bestScore:Math.max(0,...Object.values(account.daily).map(day=>Number(day[game.id]??0))) })).sort((a,b)=>b.count-a.count);
 const achievements=[
  {name:"FIRST KICK",detail:"Complete your first daily game.",unlocked:total>=1,icon:"⚽"},
  {name:"HAT-TRICK",detail:"Complete three games in one day.",unlocked:todayGames>=3,icon:"🎩"},
  {name:"TEN IN THE BAG",detail:"Complete ten games overall.",unlocked:total>=10,icon:"🔟"},
  {name:"CENTURION",detail:"Complete one hundred games.",unlocked:total>=100,icon:"🏅"},
  {name:"THREE-DAY RUN",detail:"Build a three-day streak.",unlocked:account.bestStreak>=3,icon:"🔥"},
  {name:"WEEK WARRIOR",detail:"Build a seven-day streak.",unlocked:account.bestStreak>=7,icon:"🏆"},
  {name:"MONTH OF FOOTBALL",detail:"Build a thirty-day streak.",unlocked:account.bestStreak>=30,icon:"👑"},
  {name:"PERFECT MATCHDAY",detail:"Complete every daily game.",unlocked:todayGames>=games.length,icon:"💯"}
 ];
 const objectives=[
  {name:"MATCHDAY STARTER",detail:"Complete three different daily games.",done:todayGames>=3,progress:Math.min(3,todayGames),target:3},
  {name:"POINTS ON THE BOARD",detail:"Bank 500 points today.",done:todayPoints>=500,progress:Math.min(500,todayPoints),target:500},
  {name:"FIVE-A-SIDE",detail:"Complete five daily games.",done:todayGames>=5,progress:Math.min(5,todayGames),target:5}
 ];
 const rewardCards=[
  {name:"ACADEMY DEBUT",unlock:1,description:"Your first matchday reward."},
  {name:"FIRST TEAM",unlock:3,description:"Three daily games completed."},
  {name:"CLUB LEGEND",unlock:5,description:"Five daily games completed."},
  {name:"CUP WINNER",unlock:10,description:"Ten total game completions."},
  {name:"HALL OF FAME",unlock:20,description:"Twenty total game completions."},
  {name:"ICON STATUS",unlock:50,description:"Fifty total game completions."}
 ];
 return <section className="locker2-dashboard">
  <div className="locker2-hero"><div><small>THE PLAYER DEVELOPMENT CENTRE</small><h2>{account.nickname}</h2><p>LEVEL {level} · {total.toLocaleString("en-GB")} GAME COMPLETIONS</p></div><div className="locker2-level"><strong>{level}</strong><span>LEVEL</span></div><div className="locker2-xp"><div><span>EXPERIENCE</span><b>{xp.toLocaleString("en-GB")} XP</b></div><div className="locker2-progress"><i style={{width:progress+"%"}}/></div><small>{Math.max(0,nextFloor-xp).toLocaleString("en-GB")} XP TO LEVEL {level+1}</small></div></div>
  <div className="locker2-stat-grid"><div><small>CURRENT STREAK</small><strong>🔥 {account.streak}</strong><span>BEST {account.bestStreak} DAYS</span></div><div><small>TODAY'S POINTS</small><strong>{todayPoints.toLocaleString("en-GB")}</strong><span>{todayGames}/{games.length} DAILY GAMES</span></div><div><small>THIS WEEK</small><strong>{weeklyPoints.toLocaleString("en-GB")}</strong><span>{weeklyGames} COMPLETIONS</span></div><div><small>CAREER XP</small><strong>{xp.toLocaleString("en-GB")}</strong><span>ALL-TIME PROGRESSION</span></div></div>
  <div className="locker2-columns"><section className="arc-card"><small className="arc-card-kicker">01 / DAILY OBJECTIVES · UTC RESET</small><h3>YOUR MATCHDAY MISSIONS</h3>{objectives.map(item=><div className="locker2-objective" key={item.name}><div><b>{item.name}</b><span>{item.detail}</span></div><strong>{item.done?"✓":item.progress+"/"+item.target}</strong></div>)}</section><section className="arc-card"><small className="arc-card-kicker">02 / WEEKLY FORM</small><h3>YOUR LAST SEVEN DAYS</h3><div className="locker2-week">{weekly.map(row=><div key={row.day}><span>{new Date(row.day+"T00:00:00Z").toLocaleDateString("en-GB",{weekday:"short",timeZone:"UTC"})}</span><i style={{height:Math.max(4,Math.min(100,row.score/Math.max(1,Math.max(...weekly.map(x=>x.score)))*100))+"%"}}/><b>{row.score}</b></div>)}</div><p className="arc-muted">Personal weekly form. A shared global leaderboard requires player accounts and a server-side score store; local browser scores are never presented as global rankings.</p><button className="arc-button" onClick={()=>void shareChallenge()}>CHALLENGE A MATE ↗</button>{shareMessage&&<p className="arc-muted" role="status">{shareMessage}</p>}</section></div>
  <section className="arc-card"><small className="arc-card-kicker">03 / YOUR COLLECTION</small><h3>REWARD CARDS & ACHIEVEMENTS</h3><p className="arc-muted">Milestone cards unlock through play. Your collection is tied to your saved player record.</p><div className="locker2-rewards">{rewardCards.map(card=>{const unlocked=total>=card.unlock;return <div key={card.name} className={unlocked?"unlocked":""}><span>{unlocked?"✦":"?"}</span><b>{card.name}</b><small>{unlocked?"UNLOCKED":"UNLOCK AT "+card.unlock+" COMPLETIONS"}</small><p>{card.description}</p></div>;})}</div><div className="locker2-achievements">{achievements.map(item=><div key={item.name} className={item.unlocked?"unlocked":""}><span>{item.icon}</span><div><b>{item.name}</b><small>{item.detail}</small></div><strong>{item.unlocked?"EARNED":"LOCKED"}</strong></div>)}</div></section>
  <section className="arc-card locker2-pack-section"><small className="arc-card-kicker">04 / CULTURE & COLLECTION</small><h3>PLAYER CARD ALBUM</h3><div className="locker2-pack-banner"><div><b>{packsAvailable>0?packsAvailable+" PACK"+(packsAvailable===1?"":"S")+" READY":"EARN YOUR NEXT PACK"}</b><span>One player pack every five completed daily games · three unique cards per pack.</span></div><button className="arc-button" disabled={packsAvailable<=0||packState==="opening"} onClick={()=>void openPlayerPack()}>{packState==="opening"?"OPENING…":"OPEN PLAYER PACK ↗"}</button></div>{packError&&<p className="arc-muted" role="status">{packError}</p>}{packState==="opening"&&<motion.div className="locker2-pack-opening" initial={{scale:.85,rotate:-5,opacity:0}} animate={{scale:1,rotate:0,opacity:1}}><span>⚽</span><b>PLAYGROUND PLAYER PACK</b><small>REVEALING THREE NEW CARDS…</small></motion.div>}{packState==="revealed"&&<div className="locker2-pack-reveal">{packReveal.map((card,i)=><motion.div key={card.id} className={"locker2-player-card "+card.rarity.toLowerCase()} initial={{opacity:0,rotateY:90,y:16}} animate={{opacity:1,rotateY:0,y:0}} transition={{delay:i*.16,duration:.35}}><small>{card.rarity} / NEW CARD</small><strong>{card.name}</strong><span>{card.position} · {card.nationality}</span><b>{card.club}</b></motion.div>)}</div>}<div className="locker2-album-head"><b>YOUR ALBUM</b><span>{collection.length.toLocaleString("en-GB")} CARDS COLLECTED</span></div>{collection.length===0?<p className="arc-muted">Your album is waiting. Complete five daily games to earn your first pack.</p>:<div className="locker2-album">{collection.slice().reverse().map(card=><div key={card.id} className={"locker2-player-card "+card.rarity.toLowerCase()}><small>{card.rarity}</small><strong>{card.name}</strong><span>{card.position} · {card.nationality}</span><b>{card.club}</b></div>)}</div>}</section>
  <section className="arc-card"><small className="arc-card-kicker">05 / GAME MASTERY</small><h3>YOUR GAME-BY-GAME RECORD</h3><div className="locker2-mastery">{mastery.map(game=>{const tier=game.count>=50?"ICON":game.count>=25?"ELITE":game.count>=10?"PRO":game.count>=5?"REGULAR":game.count>=1?"ROOKIE":"UNPLAYED";return <div key={game.id}><span>{game.title}</span><b>{game.count}</b><small>{tier} · PB {game.bestScore.toLocaleString("en-GB")} PTS</small><i><em style={{width:Math.min(100,game.count/50*100)+"%"}}/></i></div>;})}</div></section>
  <section className="arc-card"><small className="arc-card-kicker">06 / PERSONAL LEADERBOARD</small><h3>YOUR MOST-PLAYED GAMES</h3><div className="locker2-leaderboard">{mastery.slice(0,5).map((game,i)=><div key={game.id}><b>{String(i+1).padStart(2,"0")}</b><span>{game.title}</span><strong>{game.count} COMPLETIONS</strong></div>)}</div></section>
  <section className="arc-card"><small className="arc-card-kicker">07 / DAILY ARCHIVE · LAST 30 DAYS</small><h3>YOUR RECENT MATCHDAYS</h3><div className="locker2-archive">{recentDays.slice().reverse().map(row=><div key={row.day}><span>{row.day}</span><b>{row.games} GAMES</b><strong>{row.score.toLocaleString("en-GB")} PTS</strong></div>)}</div></section>
 </section>;
}
