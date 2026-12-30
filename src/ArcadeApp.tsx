import { Fragment, useEffect, useMemo, useState, useRef, type FormEvent, type ReactNode } from "react";
import { motion, AnimatePresence, Reorder, MotionConfig } from "motion/react";
import {
  PLAYER_DATABASE, LEAGUE_GOALS, STRANDS_PACKS,
  type Player
} from "./playerData";
import { ClubBadge, CountryFlag } from "./ClubBadge";
import { useArchivePlayers } from "./useArchivePlayers";
import { useFootballGridData, type GridArchivePlayer } from "./useFootballGridData";
import { canCompleteGridAfterPick, gridBoardHistoryKey } from "./footballGridCore.js";
import { useQuestionBank, makeQuestionRound, type QuizTier, type QuizQuestion, type QuestionBank } from "./questionBank";
import { getWorldCupLineups } from "./tournamentNationData";
import { loadFootleDictionary, type FootleDictionary } from "./footleData";
import type { ArchiveGamePlayer, ArchiveCareerSpell, ArchiveGameStat } from "./careerFileData";
import CareerFilePage from "./CareerFilePage";
import CareerFile2Page from "./CareerFile2Page";
import { LockerRoomDashboard, MysteryPlayerPage, TeammateBridgePage, UndercardPage } from "./PlaygroundExpansion";
import { getCareerClubsAtYear } from "./careerFileData";
import {
  STRANDS_THEME_LIBRARY, isStrandsBonusWord, strandsScoutHint,
  type StrandsHintTier
} from "./strandsEngine";
import { getNextPlaygroundReset, getPlaygroundDayKey } from "./dailyClock";
import "./arcade.css";
import "./phase4-premium.css";
import "./homepage-editorial.css";

type Mode = "daily" | "practice";
type Account = {
  nickname: string;
  createdAt: string;
  streak: number;
  bestStreak: number;
  lastDailyDate: string;
  daily: Record<string, Record<string, number>>;
  totals: Record<string, number>;
};
const STORAGE_KEY = "playground.local-account.v1";
const STRANDS_COLLECTION_KEY = "playground.strands-collection.v1";
const FOOTLE_PRACTICE_HISTORY_KEY = "playground.footle.practice-history.v1";
const CONNECTIONS_PRACTICE_HISTORY_KEY = "playground.connections.practice-history.v1";
const difficultyLabel=(level:string)=>level==="STANDARD"?"MEDIUM / STANDARD":level;
const difficultyDescription=(level:string)=>({
 EASY:"Well-known players, major clubs and straightforward football facts.",
 MEDIUM:"Established careers, familiar records and less obvious choices.",
 HARD:"Tighter statistics, tougher career clues and specialist football knowledge.",
 EXTREME:"Rare records, detailed career chronology and questions for serious obsessives."
} as Record<string,string>)[level]??"";
const ARCHIVE_POOL_SEED = "PLAYGROUND-GAME-POOL-2026-11";
const EMPTY_ACCOUNT: Account = { nickname:"PLAYER 01", createdAt:new Date().toISOString(), streak:0, bestStreak:0, lastDailyDate:"", daily:{}, totals:{} };
const GAME_LINKS = [
  {id:"lowball",title:"LOWBALL",sub:"Higher or lower. No second guesses.",tone:"lime",tag:"QUICK FIRE"},
  {id:"the-climb",title:"THE CLIMB",sub:"Five questions. Three lives.",tone:"orange",tag:"SURVIVAL"},
  {id:"draft-xi",title:"DRAFT XI",sub:"Build an XI inside the game budget.",tone:"blue",tag:"SQUAD BUILDER"},
  {id:"career-file",title:"CAREER FILE",sub:"Follow a Premier League career. Find the player.",tone:"pink",tag:"MYSTERY"},
  {id:"career-file-2",title:"CAREER FILE 2.0",sub:"The upgraded global player archive.",tone:"lime",tag:"NEW ARCHIVE"},
  {id:"footle",title:"FOOTLE",sub:"A footballer surname in six tries.",tone:"lime",tag:"WORD GAME"},
  {id:"connections",title:"THE CONNECTION",sub:"Four groups. Sixteen names.",tone:"violet",tag:"PUZZLE"},
  {id:"football-grid",title:"FOOTBALL GRID",sub:"Sixteen squares. Sixteen football answers.",tone:"blue",tag:"GRID"},
  {id:"ladder",title:"THE LADDER",sub:"Put five players in stat order.",tone:"orange",tag:"RANKING"},
  {id:"the-reveal",title:"THE REVEAL",sub:"Uncover the mystery player, clue by clue.",tone:"pink",tag:"DEDUCTION"},
  {id:"football-501",title:"FOOTBALL 501",sub:"Count down without busting.",tone:"lime",tag:"COUNTDOWN"},
  {id:"link-up",title:"THE LINK UP",sub:"Find the player who connects two stars.",tone:"violet",tag:"CONNECTION"},
  {id:"missing-xi",title:"MISSING XI",sub:"One name is missing from a famous line-up.",tone:"blue",tag:"LINE-UP"},
  {id:"strands",title:"FOOTBALL STRANDS",sub:"Find the surnames. Find the GAME WINNER route.",tone:"orange",tag:"WORD SEARCH"},
  {id:"scout-signal",title:"SCOUT SIGNAL",sub:"Guess the footballer. Watch the attributes light up.",tone:"pink",tag:"ATTRIBUTE HUNT"},
  {id:"tournament-nation",title:"TOURNAMENT NATION",sub:"Name the country from a historic World Cup starting XI.",tone:"blue",tag:"INTERNATIONAL"},
  {id:"timed-quiz",title:"THE QUICK QUIZ",sub:"Seventeen daily questions. Four levels. No VAR.",tone:"orange",tag:"TIMED QUIZ"},
  {id:"the-undercard",title:"OFF RADAR",sub:"Find the player with the fewest recorded league appearances.",tone:"violet",tag:"RARITY RUN"},
  {id:"teammate-bridge",title:"TEAMMATE BRIDGE",sub:"Connect two footballers through shared teammates.",tone:"blue",tag:"CAREER CONNECTION"},
  {id:"mystery-player",title:"MYSTERY PLAYER",sub:"Six clues. Five guesses. Identify the hidden footballer.",tone:"pink",tag:"PLAYER FILE"}
] as const;
type GameId = typeof GAME_LINKS[number]["id"];
const normalise = (v:string) => v.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
const utcDay = getPlaygroundDayKey
const previousDay = (day:string) => { const d=new Date(day+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()-1); return d.toISOString().slice(0,10); };
const hashSeed = (s:string) => { let h=2166136261; for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);} return h>>>0; };
function rng(seed:number){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function shuffle<T>(items:T[],seed:number){const a=[...items],r=rng(seed);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function loadAccount():Account{
  try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const parsed=JSON.parse(raw) as Partial<Account>;return {...EMPTY_ACCOUNT,...parsed,daily:parsed.daily??{},totals:parsed.totals??{}};}}
  catch{/* local saves can be unavailable in private browsing */}
  return EMPTY_ACCOUNT;
}
function awardDaily(account:Account,game:GameId,score:number):Account{
  const day=utcDay();const existing=account.daily[day]??{};
  if(existing[game]!==undefined)return account;
  const streak=account.lastDailyDate===day?account.streak:account.lastDailyDate===previousDay(day)?account.streak+1:1;
  return {...account,streak,bestStreak:Math.max(account.bestStreak,streak),lastDailyDate:day,
    daily:{...account.daily,[day]:{...existing,[game]:score}},totals:{...account.totals,[game]:(account.totals[game]??0)+1}};
}
function todayGames(account:Account){return Object.keys(account.daily[utcDay()]??{}).length;}

type GamePlayer = Player & {
  archiveId:string;
  careerSpells:ArchiveCareerSpell[];
  seasonStats:ArchiveGameStat[];
  careerAppsRecorded:boolean;
  careerGoalsRecorded:boolean;
  leagueAppsRecorded:boolean;
  leagueGoalsRecorded:boolean;
  careerApps:number|null;
  careerGoals:number|null;
  leagueApps:number|null;
  leagueGoals:number|null;
  leagueGoalSeasons:number;
  leagueAssists:number|null;
  leagueAssistSeasons:number;
  statSeasons:number;
  firstYear:number|null;
  lastYear:number|null;
  caps:number|null;
  internationalGoals:number|null;
  birthDate:string;
  currentCountry:string;
  currentDivision:number|null;
  individualAwards?:{award?:string;year?:number;rank?:number|null;points?:number|null}[];
  nationalTitles?:{competition?:string;year?:number;team?:string}[];
  topScorerRecords?:{competition?:string;season?:string;rank?:number|null;goals?:number|null}[];
  transfers?:{season?:string;from?:string;to?:string;feeText?:string;feeKind?:string;kind?:string}[];
};
function positionCode(raw:string):Player["position"]{
  const p=raw.toUpperCase();
  if(p.includes("GK")||p.includes("GOALKEEPER"))return "GK";
  if(p.includes("DF")||p.includes("DEFENDER")||p.includes("BACK"))return "DEF";
  if(p.includes("MF")||p.includes("MID"))return "MID";
  if(p.includes("FW")||p.includes("FORWARD")||p.includes("STRIKER"))return "FWD";
  return "" as Player["position"];
}
function archivePlayerToGamePlayer(p:ArchiveGamePlayer):GamePlayer{
  const name=p.name.trim();
  const parts=name.split(/\s+/).filter(Boolean);
  const surname=parts.slice(-1)[0]??name;
  const birth=p.birthDate?new Date(p.birthDate+"T00:00:00Z"):null;
  const age=birth&&p.birthPrecision===11&&!Number.isNaN(birth.getTime())?new Date().getUTCFullYear()-birth.getUTCFullYear():null;
  const ageBand=age===null?"Unknown":age<20?"Teens":age<30?"20s":age<40?"30s":age<50?"40s":age<60?"50s":"60s+";
  return {
    name,surname:surname.toLocaleUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Z]/g,""),
    nationality:p.nationality||"Unlisted",position:positionCode(p.position),
    club:p.currentClub||"Unknown club",league:p.currentLeague||p.currentCountry||"Unlisted",
    active:p.lastYear!==null&&p.lastYear>=new Date().getUTCFullYear()-1,
    ageBand,clubs:p.clubs,aliases:[name,surname,...(p.aliases??[]).map(alias=>typeof alias==="string"?alias:(alias.title??""))].filter(Boolean),
    archiveId:p.id,careerSpells:p.spells??[],seasonStats:p.seasonStats??p.stats??[],
    careerAppsRecorded:(p.careerAppearanceRows??0)>0,careerGoalsRecorded:(p.careerGoalRows??0)>0,
    leagueAppsRecorded:(p.leagueAppearanceRows??0)>0,leagueGoalsRecorded:(p.leagueGoalRows??0)>0,
    careerApps:p.appearances,careerGoals:p.goals,leagueApps:p.leagueAppearances,
    leagueGoals:p.leagueGoals,leagueGoalSeasons:p.leagueGoalSeasons,leagueAssists:p.leagueAssists??null,leagueAssistSeasons:p.leagueAssistSeasons??0,statSeasons:p.seasons,firstYear:p.firstYear,lastYear:p.lastYear,
    caps:p.caps,internationalGoals:p.internationalGoals,birthDate:p.birthDate,
    currentCountry:p.currentCountry,currentDivision:p.currentDivision,
    individualAwards:(p.individualAwards??[]) as GamePlayer["individualAwards"],
    nationalTitles:(p.nationalTitles??[]) as GamePlayer["nationalTitles"],
    topScorerRecords:(p.topScorerRecords??[]) as GamePlayer["topScorerRecords"],
    transfers:(p.transfers??[]) as GamePlayer["transfers"]
  };
}
function archiveGuess(input:string,players:GamePlayer[]):GamePlayer|undefined{
  const key=normalise(input);
  if(!key)return undefined;
  // Never resolve a surname or alias by whichever record happens to appear first.
  // Exact full-name/alias matches must identify one player in the active answer pool.
  const matches=players.filter(player=>[player.name,player.surname??"",...(player.aliases??[])].some(alias=>normalise(alias)===key));
  return matches.length===1?matches[0]:undefined;
}
function answerMatches(input:string,player:GamePlayer,pool:GamePlayer[]):boolean{
  const match=archiveGuess(input,pool);
  return Boolean(match&&match.archiveId===player.archiveId);
}
function acceptedName(input:string,accepted:string[]){const value=normalise(input);return accepted.some(x=>normalise(x)===value);}
function pageFromPath(path:string){return path.replace(/^\/|\/$/g,"").split("/")[0]||"home";}

function Brand(){return <a className="arc-brand" href="/" aria-label="PLAYGROUND home">PLAY<span>GROUND</span><b>®</b></a>;}
const NAV_GROUPS = [
  {title:"DAILY PICKS",note:"Today's main events",ids:["footle","football-grid","career-file","timed-quiz"]},
  {title:"PLAYER FILES",note:"Know your footballers",ids:["mystery-player","career-file-2","scout-signal","the-undercard","teammate-bridge","tournament-nation"]},
  {title:"PUZZLES & CHALLENGES",note:"Different ways to play",ids:["connections","strands","the-reveal","link-up","missing-xi","ladder","lowball","the-climb","draft-xi","football-501"]}
] as const;
function Menu({account}:{account:Account}){
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const matches=(game:typeof GAME_LINKS[number])=>normalise(game.title+" "+game.sub+" "+game.tag).includes(normalise(query));
  const visibleCount=GAME_LINKS.filter(matches).length;
  return <div className="arc-menu-wrap">
    <button className={"arc-menu-button"+(open?" is-open":"")} onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="arc-game-menu" aria-label={open?"Close games menu":"Open games menu"}><span>GAMES</span><b>{open?"×":"+"}</b></button>
    <AnimatePresence>{open&&<motion.nav id="arc-game-menu" className="arc-menu arc-menu-mega" initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} aria-label="Game navigation">
      <div className="arc-menu-top"><div><small>THE PLAYGROUND / GAME DIRECTORY</small><strong>Choose your next game.</strong></div><button onClick={()=>setOpen(false)} aria-label="Close games menu">CLOSE ×</button></div>
      <label className="arc-menu-search"><span>⌕</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search games, formats or categories…" aria-label="Search games"/></label>
      <div className="arc-menu-groups">
        {NAV_GROUPS.map(group=>{const games=GAME_LINKS.filter(game=>(group.ids as readonly string[]).includes(game.id)&&matches(game));return games.length?<section className="arc-menu-group" key={group.title}><div className="arc-menu-group-head"><b>{group.title}</b><span>{group.note}</span></div>{games.map(game=><a key={game.id} href={"/"+game.id} onClick={()=>setOpen(false)}><span>{String(GAME_LINKS.findIndex(g=>g.id===game.id)+1).padStart(2,"0")}</span><b>{game.title}</b><small>{game.tag}</small></a>)}</section>:null;})}
        {visibleCount===0&&<p className="arc-menu-empty">No games match that search. Try a title or game type.</p>}
      </div>
      <div className="arc-menu-bottom"><a href="/#all-games" onClick={()=>setOpen(false)}>VIEW THE FULL GAME DIRECTORY</a><a href="/locker-room" onClick={()=>setOpen(false)}><span>LOCKER ROOM</span><strong>{account.nickname}</strong></a></div>
    </motion.nav>}</AnimatePresence>
  </div>;
}
function TopBar({account}:{account:Account}){
  const path=window.location.pathname.replace(/^\/+|\/+$/g,"");
  return <><header className="arc-top arc-top-premium">
    <Brand/>
    <nav className="arc-primary-nav" aria-label="Primary navigation">
      <a href="/" aria-current={!path?"page":undefined} className={!path?"is-current":""}>HOME</a>
      <a href="/#all-games" aria-current={path==="#all-games"?"page":undefined}>THE GAMES</a>
      <a href="/footle" className={path==="footle"?"is-current":""}>DAILY PLAY</a>
      <a href="/locker-room" className={path==="locker-room"?"is-current":""}>LOCKER ROOM</a>
    </nav>
    <div className="arc-top-right"><a className="arc-streak-pill" href="/locker-room"><span>STREAK</span><b>{account.streak}</b><i> DAYS</i></a><Menu account={account}/></div>
  </header>
  <nav className="arc-mobile-dock" aria-label="Quick navigation">
    <a href="/" className={!path?"is-current":""}><span>⌂</span><b>HOME</b></a>
    <a href="/#all-games"><span>▦</span><b>GAMES</b></a>
    <a href="/footle" className={path==="footle"?"is-current":""}><span>F</span><b>DAILY</b></a>
    <a href="/locker-room" className={path==="locker-room"?"is-current":""}><span>◉</span><b>PROFILE</b></a>
  </nav></>;
}
function GameHeading({eyebrow,title,description,number}:{eyebrow:string;title:string;description:string;number:string}){
  return <div className="arc-page-heading"><div className="arc-eyebrow"><span/>{eyebrow}</div><div className="arc-heading-line"><div><h1>{title}</h1><p>{description}</p></div><div className="arc-file-no"><small>GAME FILE</small><b>{number}</b></div></div></div>;
}
function ModeSwitch({mode,setMode,complete}:{mode:Mode;setMode:(m:Mode)=>void;complete:boolean}){
  return <div className="arc-mode-switch"><button className={mode==="daily"?"active":""} onClick={()=>setMode("daily")}>TODAY'S CHALLENGE {complete?"✓":""}</button><button className={mode==="practice"?"active":""} onClick={()=>setMode("practice")}>PRACTICE / UNLIMITED</button><span>DAILY CLOCK · 12:00 GMT</span></div>;
}
function Frame({account,children,game,eyebrow,title,description,number,mode,setMode}:{account:Account;children:ReactNode;game:GameId;eyebrow:string;title:string;description:string;number:string;mode:Mode;setMode:(m:Mode)=>void}){
  const done=account.daily[utcDay()]?.[game]!==undefined;
  return <div className={"arc-shell arc-"+game}><TopBar account={account}/><motion.main className="arc-main" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.32,ease:"easeOut"}}><GameHeading eyebrow={eyebrow} title={title} description={description} number={number}/><ModeSwitch mode={mode} setMode={setMode} complete={done}/>{children}</motion.main><footer className="arc-footer"><a href="/">PLAYGROUND®</a><span>THE DAILY CHANGES AT 12:00 GMT · DAILY SCORES & STREAK SAVED ON THIS DEVICE</span><a href="/locker-room">LOCKER ROOM ↗</a></footer></div>;
}
function useMode(){return useState<Mode>("daily");}
function Success({title,detail,button,onAgain}:{title:string;detail:string;button:string;onAgain:()=>void}){
  return <motion.div className="arc-result" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}}><span className="arc-result-tick">✓</span><small>CHALLENGE COMPLETE</small><h2>{title}</h2><p>{detail}</p><button className="arc-button" onClick={onAgain}>{button} ↻</button></motion.div>;
}
function Card({children,className=""}:{children:React.ReactNode;className?:string}){return <section className={"arc-card "+className}>{children}</section>;}

function HomePage({account}:{account:Account}){
  const done=todayGames(account);
  const featuredIds=["footle","football-grid","career-file","timed-quiz"];
  const featured=featuredIds.map(id=>GAME_LINKS.find(game=>game.id===id)).filter((game):game is typeof GAME_LINKS[number]=>Boolean(game));
  const categories=[
    {title:"Daily games",intro:"A fresh challenge to come back to each day.",ids:["footle","football-grid","career-file","timed-quiz"]},
    {title:"Player knowledge",intro:"Careers, clues, connections and scouting.",ids:["mystery-player","career-file-2","scout-signal","the-undercard","teammate-bridge","tournament-nation"]},
    {title:"Football puzzles",intro:"Patterns, rankings, squad-building and more.",ids:["connections","strands","the-reveal","link-up","missing-xi","ladder","lowball","the-climb","draft-xi","football-501"]}
  ];
  const today=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/London"});
  const featureCopy:Record<string,string>={
    footle:"Identify the footballer in six surname guesses.",
    "football-grid":"Fill the grid with players who fit every connection.",
    "career-file":"Follow a player's career and work out who it is.",
    "timed-quiz":"Test your football knowledge against the clock."
  };
  const ArrowUpRight=({className=""}:{className?:string})=><svg className={"arc-arrow-icon "+className} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 17 17 7M7 7h10v10"/></svg>;
  const MiniPreview=({id}:{id:string})=>{
    if(id==="footle") return <div className="arc-game-preview arc-preview-footle" aria-hidden="true"><div className="arc-preview-kicker">GUESS THE PLAYER</div><div className="arc-preview-tiles">{["F","O","O","T","?"].map((x,i)=><span key={i}>{x}</span>)}</div><div className="arc-preview-caption">SIX GUESSES TO GET IT RIGHT</div></div>;
    if(id==="football-grid") return <div className="arc-game-preview arc-preview-grid" aria-hidden="true"><div className="arc-preview-kicker">COMPLETE THE GRID</div><div className="arc-preview-cells">{Array.from({length:16},(_,i)=><span key={i}>{i===5?"PL":i===10?"ENG":""}</span>)}</div><div className="arc-preview-caption">ONE PLAYER PER SQUARE</div></div>;
    if(id==="career-file") return <div className="arc-game-preview arc-preview-career" aria-hidden="true"><div className="arc-preview-kicker">PLAYER CAREER</div><div className="arc-preview-career-row"><b>2009–12</b><span>CLUB HISTORY</span><i/></div><div className="arc-preview-career-row"><b>2012–16</b><span>CLUB HISTORY</span><i/></div><div className="arc-preview-career-row"><b>2016–20</b><span>CLUB HISTORY</span><i/></div></div>;
    return <div className="arc-game-preview arc-preview-quiz" aria-hidden="true"><div className="arc-preview-kicker">QUICK QUESTION</div><strong>Who won the league?</strong><div className="arc-preview-answer">A&nbsp;&nbsp; Manchester City</div><div className="arc-preview-answer">B&nbsp;&nbsp; Liverpool</div><div className="arc-preview-answer">C&nbsp;&nbsp; Arsenal</div></div>;
  };
  return <div className="arc-shell arc-home arc-home-editorial arc-home-ice arc-home-clean">
    <TopBar account={account}/>
    <main className="arc-home-main">
      <div className="arc-home-datebar"><span>PLAYGROUND / FOOTBALL, PLAYED DIFFERENTLY</span><b>{today}</b><span>YOUR NEXT CHALLENGE STARTS HERE</span></div>
      <motion.section className="arc-home-hero" initial={{opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.65,ease:[.22,.8,.25,1]}}>
        <div className="arc-home-copy">
          <div className="arc-eyebrow"><span/> A DIFFERENT KIND OF FOOTBALL FIXTURE</div>
          <h1>KNOW<br/><em>YOUR GAME.</em></h1>
          <p>From iconic careers to the details only proper football people remember. Pick a challenge, trust your knowledge and see how far it takes you.</p>
          <div className="arc-hero-actions">
            <a className="arc-button" href="/footle">TAKE TODAY'S CHALLENGE <ArrowUpRight/></a>
            <a className="arc-text-link" href="#all-games">EXPLORE THE GAMES <span className="arc-down-mark" aria-hidden="true"/></a>
          </div>
          <div className="arc-home-proof"><span><b>{GAME_LINKS.length}</b> WAYS TO PLAY</span><span><b>DAILY</b> NEW CHALLENGES</span><span><b>ANYTIME</b> PRACTICE GAMES</span></div>
        </div>
        <motion.a className="arc-home-feature" href="/footle" aria-label="Play today's Footle" whileHover={{y:-5}} whileTap={{scale:.985}}>
          <div className="arc-home-feature-top"><span>PLAYGROUND DAILY</span><span>WORD GAME · SIX GUESSES</span></div>
          <div className="arc-home-feature-art" aria-hidden="true">
            <div className="arc-footle-art-heading"><span>THE FOOTBALLER</span><strong>YOU KNOW<br/>THE NAME.</strong></div>
            <div className="arc-footle-letterboard"><i/><i/><i/><i/><i/><i/></div>
            <span className="arc-footle-art-note">ONE SURNAME. SIX CHANCES.</span>
          </div>
          <div className="arc-home-feature-bottom"><div><small>TODAY'S WORD CHALLENGE</small><h2>FOOTLE<span>®</span></h2><p>Six guesses to identify the footballer. Today's name is waiting.</p></div><span className="arc-feature-arrow" aria-hidden="true"><ArrowUpRight/></span></div>
          <div className="arc-home-feature-foot"><span>OPEN TODAY'S EDITION</span><span>2–3 MINUTES</span></div>
        </motion.a>
      </motion.section>

      <motion.section className="arc-daily-strip" aria-label="Your daily record" initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:.55}}>
        <div><small>TODAY'S PROGRESS</small><strong>{done}<i> / {GAME_LINKS.length}</i></strong><span>DAILY CHALLENGES PLAYED</span></div>
        <div><small>CURRENT STREAK</small><strong>{account.streak}<i> DAYS</i></strong><span>BEST: {account.bestStreak} DAYS</span></div>
        <div><small>PLAYER PROFILE</small><strong className="nickname-stat">{account.nickname}</strong><span>YOUR LOCAL PLAYER CARD</span></div>
        <a href="/locker-room">YOUR FULL RECORD <ArrowUpRight/></a>
      </motion.section>

      <section id="all-games" className="arc-game-directory arc-game-library arc-clean-library">
        <motion.div className="arc-section-title arc-library-heading" initial={{opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.25}} transition={{duration:.55}}>
          <div><span>THE GAME COLLECTION</span><h2>FIND YOUR<br/><em>GAME.</em></h2></div>
          <p>Twenty ways to test what you know. Pick a daily challenge, explore a player's career or try something completely different.</p>
        </motion.div>
        <div className="arc-library-featured">
          <div className="arc-library-section-label"><span>FEATURED GAMES</span><b>START WITH A FAVOURITE</b></div>
          <div className="arc-featured-games">
            {featured.map(game=><motion.a href={"/"+game.id} key={game.id} className={"arc-feature-card arc-feature-card--"+game.id} initial={{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.4}} whileHover={{y:-3}} whileTap={{scale:.99}}>
              <div className="arc-feature-card-head"><span>{game.tag}</span><span>FEATURED</span></div>
              <div className="arc-feature-card-art"><MiniPreview id={game.id}/></div>
              <div className="arc-feature-card-copy"><div><h3>{game.title}</h3><p>{featureCopy[game.id]??game.sub}</p></div><span className="arc-feature-play">PLAY <ArrowUpRight/></span></div>
            </motion.a>)}
          </div>
        </div>
        <div className="arc-library-directory-head"><div><span>ALL GAMES</span><strong>{GAME_LINKS.length} GAMES</strong></div><p>Choose a collection and find your next challenge.</p></div>
        <div className="arc-library-categories">
          {categories.map(category=>{
            const games=category.ids.map(id=>GAME_LINKS.find(game=>game.id===id)).filter((game):game is typeof GAME_LINKS[number]=>Boolean(game));
            return <section className="arc-library-category" key={category.title}>
              <header className="arc-library-category-head"><div><h3>{category.title}</h3><p>{category.intro}</p></div></header>
              <div className="arc-library-game-list">
                {games.map(game=><motion.a href={"/"+game.id} key={game.id} className={"arc-library-game arc-library-game--"+game.id} initial={{opacity:0,y:8}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.12}} transition={{duration:.25}}>
                  <span className="arc-library-game-copy"><strong>{game.title}</strong><small>{game.sub}</small></span>
                  <span className="arc-library-game-tag">{game.tag}</span>
                  <span className="arc-library-game-action"><ArrowUpRight/></span>
                </motion.a>)}
              </div>
            </section>;
          })}
        </div>
      </section>

      <motion.section className="arc-home-bottom" initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:.6}}>
        <div><small>YOUR PLAYGROUND / YOUR RECORD</small><h2>MAKE IT<br/><em>COUNT.</em></h2><p>Your nickname, daily results and streak stay saved in this browser. Build a record that tells your story.</p><a href="/locker-room" className="arc-button">STEP INTO YOUR LOCKER ROOM <ArrowUpRight/></a></div>
        <div className="arc-home-score"><span>STREAK</span><strong>{account.streak}</strong><small>CONSECUTIVE DAYS</small></div>
      </motion.section>
    </main>
    <footer className="arc-footer"><a href="/">PLAYGROUND®</a><span>FOOTBALL KNOWLEDGE. MADE PLAYABLE.</span><a href="/locker-room">YOUR RECORD <ArrowUpRight/></a></footer>
  </div>;
}
function AccountPage({account,setAccount}:{account:Account;setAccount:(a:Account)=>void}){
 const [name,setName]=useState(account.nickname);
 const [saveMessage,setSaveMessage]=useState("");
 const update=(e:FormEvent)=>{e.preventDefault();setAccount({...account,nickname:name.trim().slice(0,18)||"PLAYER 01"});};
 const exportSave=()=>{
   const payload={format:"PLAYGROUND-LOCAL-SAVE",version:2,exportedAt:new Date().toISOString(),account,collection:JSON.parse(localStorage.getItem("playground-player-collection-v1")||"[]"),packsOpened:Math.max(0,Math.floor(Number(localStorage.getItem("playground-packs-opened-v1"))||0))};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
   const url=URL.createObjectURL(blob);const link=document.createElement("a");
   link.href=url;link.download="playground-save-"+utcDay()+".json";link.click();
   window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   setSaveMessage("Your local player card has been exported.");
 };
 const importSave=async(e:React.ChangeEvent<HTMLInputElement>)=>{
   const file=e.target.files?.[0];if(!file)return;
   try{
     if(file.size>2_000_000)throw new Error("That save file is unexpectedly large.");
     const parsed=JSON.parse(await file.text());
     const incoming=parsed?.format==="PLAYGROUND-LOCAL-SAVE"?parsed.account:parsed;
     if(!incoming||typeof incoming!=="object"||typeof incoming.nickname!=="string"||
       !incoming.daily||typeof incoming.daily!=="object"||Array.isArray(incoming.daily)||
       !incoming.totals||typeof incoming.totals!=="object"||Array.isArray(incoming.totals)||
       !Number.isFinite(Number(incoming.streak))||!Number.isFinite(Number(incoming.bestStreak)))
       throw new Error("This file is not a valid PLAYGROUND local save.");
     const restored:Account={
       ...EMPTY_ACCOUNT,
       nickname:incoming.nickname.trim().slice(0,18)||"PLAYER 01",
       createdAt:typeof incoming.createdAt==="string"?incoming.createdAt:new Date().toISOString(),
       streak:Math.max(0,Math.floor(Number(incoming.streak))),
       bestStreak:Math.max(0,Math.floor(Number(incoming.bestStreak))),
       lastDailyDate:typeof incoming.lastDailyDate==="string"?incoming.lastDailyDate:"",
       daily:incoming.daily,
       totals:Object.fromEntries(Object.entries(incoming.totals).map(([key,value])=>[key,Math.max(0,Math.floor(Number(value)||0))]))
     };
     setAccount(restored);setName(restored.nickname);
     if(parsed?.format==="PLAYGROUND-LOCAL-SAVE"){
      try{localStorage.setItem("playground-player-collection-v1",JSON.stringify(Array.isArray(parsed.collection)?parsed.collection:[]));localStorage.setItem("playground-packs-opened-v1",String(Math.max(0,Math.floor(Number(parsed.packsOpened)||0))));window.dispatchEvent(new Event("playground-collection-updated"));}catch{/* The account save still restores even if collection storage is unavailable. */}
     }
     setSaveMessage("Save restored on this device. Your streak, scorecard and player album are back.");
   }catch(problem){
     setSaveMessage(problem instanceof Error?problem.message:"Could not read this save file.");
   }finally{e.target.value="";}
 };
 return <div className="arc-shell arc-locker"><TopBar account={account}/><main className="arc-main"><GameHeading eyebrow="THE CLUBHOUSE / YOUR SAVE" title="LOCKER ROOM." description="Your local player card. Your nickname, daily scores and streak stay in this browser." number="PROFILE"/><LockerRoomDashboard account={account} games={GAME_LINKS}/>
  <Card className="arc-profile-card"><div className="arc-profile-mark">PG</div><div className="arc-profile-details"><small>PLAYER CARD / LOCAL SAVE</small><h2>{account.nickname}</h2><p>PLAYER SINCE {new Date(account.createdAt).toLocaleDateString("en-GB",{month:"long",year:"numeric"})}</p></div><div className="arc-profile-stats"><div><b>{account.streak}</b><span>STREAK</span></div><div><b>{account.bestStreak}</b><span>BEST</span></div><div><b>{Object.values(account.totals).reduce((n,v)=>n+v,0)}</b><span>GAMES</span></div></div></Card>
  <Card><small className="arc-card-kicker">01 / YOUR PLAYER NAME</small><form className="arc-name-form" onSubmit={update}><input value={name} onChange={e=>setName(e.target.value)} maxLength={18} placeholder="Choose a nickname"/><button className="arc-button">SAVE NAME ↗</button></form><p className="arc-muted">This is a local save on this device and browser. It does not currently sync between phones or computers.</p></Card>
  <Card><small className="arc-card-kicker">02 / TODAY'S SCORECARD · {utcDay()} GMT</small><div className="arc-score-list">{GAME_LINKS.map(g=><div key={g.id}><span>{g.title}</span><b>{account.daily[utcDay()]?.[g.id]!==undefined?account.daily[utcDay()][g.id]+" PTS":"NOT PLAYED"}</b></div>)}</div></Card>
  <Card><small className="arc-card-kicker">03 / YOUR RECORD</small><div className="arc-record-grid">{GAME_LINKS.map(g=><div key={g.id}><span>{g.title}</span><strong>{account.totals[g.id]??0}</strong><small>COMPLETIONS</small></div>)}</div></Card>
  <Card className="arc-save-tools"><small className="arc-card-kicker">04 / BACK UP YOUR PLAYER CARD</small><p className="arc-muted">Export a small JSON backup to move your nickname, streak and game history to another phone or browser. Importing a save replaces the current local player card.</p><div className="arc-save-actions"><button className="arc-button" type="button" onClick={exportSave}>EXPORT LOCAL SAVE ↓</button><label className="arc-button arc-import-button">IMPORT SAVE ↑<input type="file" accept="application/json,.json" onChange={importSave}/></label></div>{saveMessage&&<p className="arc-save-message" role="status">{saveMessage}</p>}</Card>
  <p className="arc-muted">Daily streaks roll over at exactly 12:00 GMT (UTC), not local phone midnight. Practice rounds do not affect your streak. Clearing browser data can erase this local save; export a backup before changing devices.</p>
 </main><footer className="arc-footer"><a href="/">PLAYGROUND®</a><span>YOUR GAME. YOUR SAVE.</span><a href="/">BACK TO ARCADE ↑</a></footer></div>;
}

function LowballPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [step,setStep]=useState(0);
 const [score,setScore]=useState(0);
 const [pick,setPick]=useState<number|null>(null);
 const [runDone,setRunDone]=useState(false);
 const [used,setUsed]=useState<string[]>([]);
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const done=account.daily[utcDay()]?.lowball!==undefined;
 const seed=mode==="daily"?"LOWBALL:"+utcDay():"LOWBALL:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading:poolLoading,error:poolError,retry:retryPool}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const archivePool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer)
   .filter(p=>p.leagueGoals!==null&&p.leagueGoalSeasons>=2&&p.leagueGoals>=0&&p.name!=="Unknown player"),[archivePlayers]);
 type DuelStatPlayer={name:string;value:number;club:string;seasons:number;id:string};
 const fallbackPool:DuelStatPlayer[]=LEAGUE_GOALS.map(p=>({name:p.name,value:p.value,club:"Premier League archive",seasons:1,id:p.name}));
 const sourcePool:DuelStatPlayer[]=archivePool.length>=2
   ?archivePool.map(p=>({name:p.name,value:p.leagueGoals??-1,club:p.club,seasons:p.leagueGoalSeasons,id:p.archiveId}))
   :fallbackPool;
 const level=Math.min(3,Math.floor(step/5));
 const levelNames=["EASY","MEDIUM / STANDARD","HARD","EXTREME"];
 const metric=archivePool.length>=2?"RECORDED LEAGUE GOALS":"PREMIER LEAGUE GOALS";
 const pair=useMemo(()=>{
   const candidates=sourcePool.filter(p=>!used.includes(p.id));
   const available=candidates.length>=2?candidates:sourcePool;
   const randomized=shuffle(available,hashSeed(seed+":DUEL:"+step));
   const minGap=[.28,.12,.04,0][level];
   const maxGap=[1,.28,.12,.04][level];
   let selectedPair:[DuelStatPlayer,DuelStatPlayer]|null=null;
   for(let i=0;i<randomized.length&&!selectedPair;i++){
     for(let j=i+1;j<randomized.length;j++){
       const high=Math.max(randomized[i].value,randomized[j].value);
       const low=Math.min(randomized[i].value,randomized[j].value);
       if(high===low&&level<3)continue;
       // Avoid comparing totals built from radically different amounts of recorded data.
       if(Math.abs(randomized[i].seasons-randomized[j].seasons)>3)continue;
       const gap=(high-low)/Math.max(1,high);
       if(gap>=minGap&&(level===3?gap<=.04:gap<maxGap)){
         selectedPair=[randomized[i],randomized[j]];
         break;
       }
     }
   }
   if(!selectedPair&&randomized.length>=2){
     // If a tier has no pair inside the preferred coverage window, use the
     // closest available season-coverage match rather than arbitrary first rows.
     let closestGap=Infinity;
     for(let i=0;i<randomized.length;i++)for(let j=i+1;j<randomized.length;j++){
       const coverageGap=Math.abs(randomized[i].seasons-randomized[j].seasons);
       if(coverageGap<closestGap){closestGap=coverageGap;selectedPair=[randomized[i],randomized[j]];}
     }
   }
   return selectedPair??(randomized.length>=2?[randomized[0],randomized[1]]:[fallbackPool[0],fallbackPool[1]]);
 },[sourcePool,used,seed,step,level]);
 const correct=pair[0].value>pair[1].value?0:1;
 const choose=(i:number)=>{
   if(pick!==null||runDone||done&&mode==="daily")return;
   setPick(i);
   if(i===correct){
     setScore(v=>v+100+(level*50));
     setUsed(v=>[...v,pair[0].id,pair[1].id]);
   }else{
     setRunDone(true);
     if(mode==="daily")onDaily("lowball",score);
   }
 };
 const next=()=>{
   if(pick===null)return;
   if(step+1>=10&&mode==="daily"){
     setRunDone(true);onDaily("lowball",score+100+(level*50));return;
   }
   setStep(v=>v+1);setPick(null);
 };
 const restart=(newMode:Mode=mode)=>{
   setStep(0);setScore(0);setPick(null);setRunDone(false);setUsed([]);
   if(newMode==="practice"){setPracticeSeed(String(Math.floor(Math.random()*1e12)));}
 };
 return <Frame account={account} game="lowball" eyebrow="STAT FACE-OFF / QUICK FIRE" title="WHO'S GOT MORE?" description="Two players. One number. Pick the bigger recorded league goal total. Your streak gets harder every five correct answers." number="01" mode={mode} setMode={m=>{setMode(m);restart(m);}}>
  {done&&mode==="daily"&&!runDone?<Success title="DAILY DONE." detail="Today's ten-duel challenge is banked. Practice runs are unlimited." button="PRACTICE" onAgain={()=>{setMode("practice");restart("practice");}}/>:
   poolLoading&&archivePlayers.length===0?<Card className="lb-panel lb-loading"><motion.div className="lb-loading-ball" animate={{y:[0,-12,0],rotate:[0,180,360]}} transition={{duration:1.2,repeat:Infinity,ease:"easeInOut"}}>⚽</motion.div><b>SCOUTING THE ARCHIVE</b><p>Building a fresh pool of footballers and recorded stats…</p><span>THE FIRST LOAD CAN TAKE A LITTLE LONGER. NEXT VISITS USE A LOCAL CACHE.</span></Card>:
   runDone?<Success title={pick===null?"RUN COMPLETE.":"STREAK ENDED."} detail={"You reached "+step+" correct in a row and banked "+score+" points."} button="NEW RUN" onAgain={()=>restart(mode)}/>:
   <Card className="lb-panel">
    <div className="arc-game-meta"><span>{mode==="daily"?"DAILY DUEL "+(step+1)+" / 10":"STREAK "+step+" · "+levelNames[level]}</span><motion.b key={score} initial={{opacity:0,y:8,scale:.9}} animate={{opacity:1,y:0,scale:1}} transition={{type:"spring",stiffness:320,damping:18}}>{score} PTS</motion.b></div>
    <div className="lb-streak-meter">{[0,1,2,3].map(i=><span key={i} className={i<=level?"on":""}>{i===0?"EASY":i===1?"MED":i===2?"HARD":"EXTREME"}</span>)}</div>
    <div className="lb-vs">
     <div className="lb-player"><small>PLAYER A</small><strong>{pair[0].name}</strong><span>{pick!==null&&<motion.span initial={{opacity:0,y:12,scale:.92}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.3}}>{pair[0].value.toLocaleString("en-GB")} GOALS</motion.span>}{pick===null?"— — —":""}</span><i>{pair[0].club}</i><small className="lb-coverage">{pair[0].seasons} RECORDED SEASONS</small></div>
     <div className="lb-vs-mark">VS</div>
     <div className="lb-player"><small>PLAYER B</small><strong>{pair[1].name}</strong><span>{pick!==null&&<motion.span initial={{opacity:0,y:12,scale:.92}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.3}}>{pair[1].value.toLocaleString("en-GB")} GOALS</motion.span>}{pick===null?"— — —":""}</span><i>{pair[1].club}</i><small className="lb-coverage">{pair[1].seasons} RECORDED SEASONS</small></div>
    </div>
    <div className="lb-actions">{pair.map((p,i)=><button key={p.id} onClick={()=>choose(i)} disabled={pick!==null} className={pick===null?"":i===correct?"correct":"wrong"}>MORE GOALS ↗</button>)}</div>
    {pick!==null&&<motion.div className={"arc-feedback "+(pick===correct?"quiz-goal":"quiz-miss")} initial={{opacity:0,y:14,scale:.97}} animate={{opacity:1,y:0,scale:1}} transition={{type:"spring",stiffness:240,damping:22}}><b>{pick===correct?"YOU CALLED IT. ⚽":"STREAK OVER."}</b><p>{pair[correct].name} has {pair[correct].value.toLocaleString("en-GB")} recorded league goals in the source records.</p><button className="arc-button" onClick={pick===correct?next:()=>{if(mode==="daily")onDaily("lowball",score);setRunDone(true);}}>{pick===correct?(mode==="daily"&&step===9?"BANK DAILY SCORE":"NEXT DUEL"):"SEE RUN RESULT"} ↗</button></motion.div>}
    <div className="lb-data-note"><b>{metric}</b><span>{archivePool.length>=2?"Source rows with recorded league statistics; season coverage varies by player.":"Starter fallback list while the shared archive is unavailable."}</span>{poolError&&<button onClick={retryPool}>RETRY ARCHIVE</button>}</div>
   </Card>}
 </Frame>;
}

function ClimbPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [difficulty,setDifficulty]=useState<QuizTier>("EASY");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [step,setStep]=useState(0);const [lives,setLives]=useState(3);const [score,setScore]=useState(0);const [answer,setAnswer]=useState("");const [ended,setEnded]=useState(false);
 const done=account.daily[utcDay()]?.["the-climb"]!==undefined;
 const seed=mode==="daily"?"CLIMB:"+utcDay()+":"+difficulty:"CLIMB:PRACTICE:"+practiceSeed+":"+difficulty;
 const {bank,loading,error,retry}=useQuestionBank();
 const questions=useMemo(()=>bank?makeQuestionRound(bank,difficulty,hashSeed(seed),5):[],[bank,difficulty,seed]);
 const question=questions[step];
 const choose=(value:string)=>{
   if(answer||ended||!question)return;
   setAnswer(value);
   if(value===question.answer)setScore(v=>v+100+lives*25);
   else setLives(v=>v-1);
 };
 const next=()=>{
   if(lives<=0||step===4){setEnded(true);if(mode==="daily")onDaily("the-climb",score);return;}
   setStep(v=>v+1);setAnswer("");
 };
 const restart=(newMode:Mode=mode,newDifficulty:QuizTier=difficulty)=>{
   setDifficulty(newDifficulty);setStep(0);setLives(3);setScore(0);setAnswer("");setEnded(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 const levels:QuizTier[]=["EASY","MEDIUM","HARD","EXTREME"];
 return <Frame account={account} game="the-climb" eyebrow="SURVIVAL QUIZ / FIVE QUESTIONS" title="KEEP CLIMBING." description="Five source-backed football questions. Three lives. Every round mixes English football with the other major European leagues." number="02" mode={mode} setMode={m=>{setMode(m);restart(m);}}>
 {done&&mode==="daily"?<Success title="RUN COMPLETE." detail="Your daily climb is banked. Unlimited practice has fresh questions." button="PRACTICE RUN" onAgain={()=>{setMode("practice");restart("practice");}}/>:
  loading&&!bank?<Card className="climb-loading"><motion.div animate={{y:[0,-10,0],rotate:[0,180,360]}} transition={{duration:1.4,repeat:Infinity}}>⚽</motion.div><b>OPENING THE QUESTION ARCHIVE</b><span>CHECKING FOUR DIFFICULTY POOLS…</span></Card>:
  error||!bank?<Card className="arc-feedback"><b>QUESTION BANK UNAVAILABLE</b><p>{error||"The validated football question bank could not be opened."}</p><button className="arc-button" onClick={retry}>RETRY QUESTION BANK ↗</button></Card>:
  <Card className="climb-play">
   <div className="arc-game-meta"><span>QUESTION {step+1} / 5</span><b>{lives} LIVES · {score} PTS</b></div>
   <div className="grid-difficulty">{levels.map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>restart(mode,level)}>{level==="MEDIUM"?"MEDIUM / STANDARD":level}</button>)}</div>
   <p className="difficulty-note">{difficultyDescription(difficulty)}</p>
   <div className="climb-life-track">{[0,1,2].map(i=><i key={i} className={i<lives?"alive":""}/>)}</div>
   <div className="climb-source-line"><span>{question?.category??"FOOTBALL"}</span><span>{question?.competitionType==="WORLD_CUP"?"WORLD CUP":question?.competitionType==="EUROPEAN_CHAMPIONSHIP"?"EUROS":question?.competitionType==="CHAMPIONS_LEAGUE"?"CHAMPIONS LEAGUE":question?.competitionType==="CHAMPIONSHIP"?"EFL CHAMPIONSHIP":question?.competitionType==="LEAGUE_ONE"?"EFL LEAGUE ONE":question?.competitionType==="LEAGUE_TWO"?"EFL LEAGUE TWO":question?.region==="ENGLISH"?"ENGLISH FOOTBALL":"INTERNATIONAL FOOTBALL"}</span></div>
   <h2>{ended?"RUN COMPLETE.":question?.question??"No question available."}</h2>
   {ended?<div className="arc-feedback"><p>You climbed {step+1} questions and banked {score} points.</p><button className="arc-button" onClick={()=>restart(mode)}>RUN IT BACK ↻</button></div>:
    <><div className="climb-options">{question?.options.map(option=><motion.button key={option} whileTap={{scale:.985}} onClick={()=>choose(option)} disabled={!!answer} className={answer===option?(option===question.answer?"correct":"wrong"):""}>{option}<i>↗</i></motion.button>)}</div>
     {answer&&<motion.div className={"arc-feedback "+(answer===question.answer?"quiz-goal":"quiz-miss")} initial={{opacity:0,y:12,scale:.98}} animate={{opacity:1,y:0,scale:1}}><b>{answer===question.answer?"GOAL! RIGHT ANSWER.":"NOT THIS TIME."}</b><p>{question.explanation}</p><small>{question.source}</small><button className="arc-button" onClick={next}>{step===4||lives<=0?"SEE RESULT":"NEXT QUESTION"} ↗</button></motion.div>}
    </>}
   <p className="arc-muted">Question bank: 1,100+ per difficulty. Every run uses a 75% English-football / 25% international mix.</p>
   <div className="arc-game-foot"><span>5 QUESTIONS · 3 LIVES</span><span>{bank.meta.distribution[difficulty].total} IN THIS TIER</span></div>
  </Card>}
 </Frame>;
}

type DraftDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
type DraftCandidate=GamePlayer&{cost:number;rating:number};
const DRAFT_LEVELS:DraftDifficulty[]=["EASY","STANDARD","HARD","EXTREME"];
const FALLBACK_DRAFT=[
 {name:"Alisson",pos:"GK",cost:8},{name:"Trent Alexander-Arnold",pos:"DEF",cost:9},{name:"Virgil van Dijk",pos:"DEF",cost:10},{name:"Rúben Dias",pos:"DEF",cost:9},{name:"Andrew Robertson",pos:"DEF",cost:8},{name:"Rodri",pos:"MID",cost:10},{name:"Kevin De Bruyne",pos:"MID",cost:10},{name:"Jude Bellingham",pos:"MID",cost:10},{name:"Bukayo Saka",pos:"FWD",cost:9},{name:"Erling Haaland",pos:"FWD",cost:11},{name:"Mohamed Salah",pos:"FWD",cost:11},{name:"Declan Rice",pos:"MID",cost:8},{name:"William Saliba",pos:"DEF",cost:8},{name:"Son Heung-min",pos:"FWD",cost:9},{name:"Bruno Fernandes",pos:"MID",cost:9},{name:"Ederson",pos:"GK",cost:7}
];
function draftCost(p:GamePlayer):number{
 const experience=Math.sqrt(Math.max(0,p.careerApps??0))/9;
 const output=Math.sqrt(Math.max(0,p.careerGoals??0))/5;
 const leagueGoals=Math.sqrt(Math.max(0,p.leagueGoals??0))/7;
 return Math.max(4,Math.min(14,Math.round(4+experience+output+leagueGoals)));
}
function DraftPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<DraftDifficulty>("STANDARD");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [picked,setPicked]=useState<string[]>([]);const [locked,setLocked]=useState(false);
 const done=account.daily[utcDay()]?.["draft-xi"]!==undefined;
 const seed=mode==="daily"?"DRAFT:"+utcDay()+":"+difficulty:"DRAFT:PRACTICE:"+practiceSeed+":"+difficulty;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const archivePool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer)
   .filter(p=>["GK","DEF","MID","FWD"].includes(p.position)&&p.name.trim()&&p.club!=="Unknown club")
   .map(p=>({...p,cost:draftCost(p),rating:Math.min(99,Math.round(35+Math.sqrt(Math.max(0,p.careerApps??0))*2+Math.sqrt(Math.max(0,p.careerGoals??0))*1.5))} as DraftCandidate)),[archivePlayers]);
 const fallbackPool=useMemo(()=>FALLBACK_DRAFT.map((p,i)=>({
   ...PLAYER_DATABASE.find(x=>normalise(x.name)===normalise(p.name))!,
   name:p.name,surname:p.name.split(" ").slice(-1)[0],position:p.pos as Player["position"],
   club:"Starter roster",league:"Starter game",active:true,ageBand:"Unknown",clubs:["Starter roster"],aliases:[p.name],
   archiveId:"fallback-"+i,careerSpells:[],seasonStats:[],careerAppsRecorded:false,careerGoalsRecorded:false,leagueAppsRecorded:false,leagueGoalsRecorded:false,careerApps:0,careerGoals:0,leagueApps:0,leagueGoals:0,leagueGoalSeasons:0,leagueAssists:0,leagueAssistSeasons:0,
   statSeasons:0,firstYear:null,lastYear:null,caps:null,internationalGoals:null,birthDate:"",currentCountry:"",currentDivision:null,
   cost:p.cost,rating:60
 } as DraftCandidate)),[]);
 const basePool=archivePool.length>=25?archivePool:fallbackPool;
 const roster=useMemo(()=>shuffle(basePool,hashSeed(seed+":ROSTER")).slice(0,72),[basePool,seed]);
 const budget=({EASY:105,STANDARD:85,HARD:75,EXTREME:65} as Record<DraftDifficulty,number>)[difficulty];
 const selected=roster.filter(p=>picked.includes(p.archiveId));
 const spent=selected.reduce((n,p)=>n+p.cost,0);
 const counts={
   GK:selected.filter(p=>p.position==="GK").length,
   DEF:selected.filter(p=>p.position==="DEF").length,
   MID:selected.filter(p=>p.position==="MID").length,
   FWD:selected.filter(p=>p.position==="FWD").length
 };
 const valid=counts.GK===1&&counts.DEF===4&&counts.MID===3&&counts.FWD===3&&picked.length===11&&spent<=budget;
 const sortedSelected=[...selected].sort((a,b)=>["GK","DEF","MID","FWD"].indexOf(a.position)-["GK","DEF","MID","FWD"].indexOf(b.position));
 const reset=(newMode:Mode=mode,newDifficulty:DraftDifficulty=difficulty)=>{
   setDifficulty(newDifficulty);setPicked([]);setLocked(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 const toggle=(id:string)=>{
   if(locked)return;
   setPicked(old=>old.includes(id)?old.filter(x=>x!==id):old.length<11?[...old,id]:old);
 };
 const score=Math.max(0,1000-(spent*4)+selected.reduce((n,p)=>n+Math.floor(p.rating/10),0));
 return <Frame account={account} game="draft-xi" eyebrow="SQUAD BUILDER / 4—3—3" title="PICK YOUR XI." description="Build a 4—3—3 from a fresh archive player pool. Credits are game values based on recorded career output, not market prices or transfer valuations." number="03" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="SQUAD SUBMITTED." detail="Your daily Draft XI is banked. Unlimited practice draws a fresh squad pool." button="BUILD AGAIN" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  <Card className="draft-game">
   <div className="arc-game-meta"><span>{picked.length} / 11 SELECTED</span><b>{counts.GK} GK · {counts.DEF} DEF · {counts.MID} MID · {counts.FWD} FWD</b></div>
   <div className="grid-difficulty">{DRAFT_LEVELS.map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level)}>{difficultyLabel(level)}</button>)}</div>
   <div className="draft-budget"><div><small>GAME CREDITS USED</small><strong>{spent}<i> / {budget} credits</i></strong></div><span>{budget-spent} LEFT</span><div className="draft-budget-line"><i style={{width:Math.min(100,spent/budget*100)+"%"}}/></div></div>
   {loading&&archivePool.length===0?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>BUILDING THE PLAYER MARKET</b><span>SELECTING A FRESH 4—3—3 PLAYER POOL…</span></div>:
    <div className="draft-game-layout">
     <div className="draft-game-pitch"><span>4 — 3 — 3 / {sortedSelected.length} PLAYERS</span><div className="draft-midline"/><div className="draft-circle"/>
      {sortedSelected.map((p,i)=><div className={"draft-player dp"+i} key={p.archiveId}><b>{p.position}</b><small>{p.surname}</small></div>)}
     </div>
     <div className="draft-pick-list">{roster.map(p=><button key={p.archiveId} onClick={()=>toggle(p.archiveId)} className={picked.includes(p.archiveId)?"chosen":""} disabled={!picked.includes(p.archiveId)&&(picked.length>=11||spent+p.cost>budget||locked)}>
       <span><b>{p.name}</b><small><ClubBadge name={p.club} size={17}/> {p.club} · {p.position}</small></span><strong>{p.cost}</strong><i>{picked.includes(p.archiveId)?"−":"+"}</i>
      </button>)}</div>
    </div>}
   <div className="arc-game-foot"><span>{locked?"YOUR XI IS LOCKED":valid?"SQUAD RULES MET":"1 GK · 4 DEF · 3 MID · 3 FWD REQUIRED"}</span><button className="arc-button" disabled={!valid||locked} onClick={()=>{setLocked(true);if(mode==="daily")onDaily("draft-xi",score);}}>LOCK IN XI ↗</button><button className="arc-quiet" onClick={()=>reset(mode)}>RESET</button><button className="arc-quiet" onClick={()=>{retry();reset(mode);}}>NEW POOL ↻</button></div>
   {locked&&<div className="arc-feedback"><b>SQUAD LOCKED · {score} POINTS</b><p>{spent} of {budget} game credits used. This is a custom game rating, not a real transfer-value ranking.</p><button className="arc-button" onClick={()=>reset(mode)}>BUILD ANOTHER SIDE ↗</button></div>}
   <p className="arc-muted">{archivePool.length>=25?"Players and clubs are drawn from the shared archive pool.":"The archive pool is unavailable; a small starter roster is active."} Game credits are derived from recorded appearances and goals, where available. They are not monetary fees.</p>
   {error&&<div className="arc-feedback"><b>ARCHIVE FALLBACK</b><p>{error}</p><button className="arc-quiet" onClick={retry}>RETRY PLAYER POOL</button></div>}
  </Card>}
 </Frame>;
}


function wordleEval(guess:string,target:string){
 const result=Array(target.length).fill("absent");
 const letters=target.split("");
 for(let i=0;i<target.length;i++){if(guess[i]===target[i]){result[i]="correct";letters[i]="";}}
 for(let i=0;i<target.length;i++){if(result[i]==="correct")continue;const at=letters.indexOf(guess[i]);if(at>=0){result[i]="present";letters[at]="";}}
 return result;
}
function FootlePage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [typed,setTyped]=useState("");const [guesses,setGuesses]=useState<string[]>([]);
 const [end,setEnd]=useState(false);const [wordError,setWordError]=useState("");
 const [revealedHints,setRevealedHints]=useState(0);const [hintPulse,setHintPulse]=useState(0);
 const done=account.daily[utcDay()]?.footle!==undefined;
 const seed=mode==="daily"?"FOOTLE:"+utcDay():"FOOTLE:PRACTICE:"+practiceSeed;
 const [dictionary,setDictionary]=useState<FootleDictionary|null>(null);
 const [dictionaryLoading,setDictionaryLoading]=useState(true);
 const [dictionaryError,setDictionaryError]=useState("");
 const [dictionaryAttempt,setDictionaryAttempt]=useState(0);

 useEffect(()=>{
   let live=true;
   setDictionaryLoading(true);setDictionaryError("");
   loadFootleDictionary(dictionaryAttempt>0).then(data=>{if(live)setDictionary(data);})
     .catch(problem=>{if(live)setDictionaryError(problem instanceof Error?problem.message:"Footle's verified surname deck could not be loaded.");})
     .finally(()=>{if(live)setDictionaryLoading(false);});
   return()=>{live=false;};
 },[dictionaryAttempt]);
 const answerPool=dictionary?.answers??[];
 const acceptedWords=useMemo(()=>new Set(dictionary?.acceptedWords??[]),[dictionary]);
 const targetAnswer=useMemo(()=>{
   if(!answerPool.length)return null;
   const start=hashSeed(seed+":answer")%answerPool.length;
   if(mode==="daily")return answerPool[start];
   let recent=new Set<string>();
   try{const saved=JSON.parse(localStorage.getItem(FOOTLE_PRACTICE_HISTORY_KEY)||"[]");if(Array.isArray(saved))recent=new Set(saved.filter((word):word is string=>typeof word==="string"));}
   catch{/* practice remains playable without storage */}
   for(let offset=0;offset<answerPool.length;offset++){
     const candidate=answerPool[(start+offset)%answerPool.length];
     if(!recent.has(candidate.word))return candidate;
   }
   return answerPool[start];
 },[answerPool,seed,mode]);
 useEffect(()=>{
   if(mode!=="practice"||!end||!targetAnswer)return;
   try{
     const saved=JSON.parse(localStorage.getItem(FOOTLE_PRACTICE_HISTORY_KEY)||"[]");
     const history=Array.isArray(saved)?saved.filter((word):word is string=>typeof word==="string"):[];
     localStorage.setItem(FOOTLE_PRACTICE_HISTORY_KEY,JSON.stringify([...history.filter(word=>word!==targetAnswer.word),targetAnswer.word].slice(-100)));
   }catch{/* practice remains playable without storage */}
 },[mode,end,targetAnswer,seed]);
 const target=targetAnswer?.word??"";
 const wordLength=target.length||5;
 const win=Boolean(target&&guesses.includes(target));
 const baseClue=useMemo(()=>{
   if(!targetAnswer)return "Premier League footballer.";
   if(targetAnswer.englishLeague)return targetAnswer.firstYear!==null&&targetAnswer.lastYear!==null
     ?"Played in English league football between "+targetAnswer.firstYear+" and "+targetAnswer.lastYear+"."
     :"Has an English league connection.";
   if(targetAnswer.firstYear!==null&&targetAnswer.lastYear!==null)return "Played professionally between "+targetAnswer.firstYear+" and "+targetAnswer.lastYear+".";
   return targetAnswer.league&&targetAnswer.league!=="Not listed"&&targetAnswer.league!=="Retired"?"Played in "+targetAnswer.league+".":"A recognised footballer from the player archive.";
 },[targetAnswer]);
 const hintList=useMemo(()=>{
   if(!targetAnswer)return [];
   const clubs=targetAnswer.clubs;
   const firstClub=clubs.find(Boolean);
   const laterClub=[...clubs].reverse().find(Boolean);
   const era=targetAnswer.firstYear!==null&&targetAnswer.lastYear!==null?"Career span: "+targetAnswer.firstYear+"–"+targetAnswer.lastYear+".":null;
   return [
     targetAnswer.nationality&&targetAnswer.nationality!=="Not listed"?"Nationality: "+targetAnswer.nationality+".":null,
     targetAnswer.position&&targetAnswer.position!=="Not listed"?"Position: "+targetAnswer.position+".":null,
     firstClub?"Career club: "+firstClub+".":null,
     laterClub&&laterClub!==firstClub?"Also played for: "+laterClub+".":era
   ].filter((value):value is string=>Boolean(value));
 },[targetAnswer]);
 const submitWord=()=>{
   const word=typed.toUpperCase();
   if(word.length!==wordLength||guesses.includes(word)||end)return;
   if(!acceptedWords.has(word)){setWordError("That surname isn't in the football guess dictionary. Try a recognised player.");return;}
   setWordError("");
   const next=[...guesses,word];setGuesses(next);setTyped("");
   if(word===target||next.length===6){
     setEnd(true);
     if(mode==="daily")onDaily("footle",word===target?Math.max(100,700-next.length*75-revealedHints*75):0);
   }
 };
 const keyStatus=(letter:string)=>{
   let status="";
   for(const guess of guesses){
     if(!guess.includes(letter))continue;
     const colours=wordleEval(guess,target);
     if([...guess].some((value,i)=>value===letter&&colours[i]==="correct"))return "correct";
     if([...guess].some((value,i)=>value===letter&&colours[i]==="present"))status="present";
     else if(!status)status="absent";
   }
   return status;
 };
 const keyRows=["QWERTYUIOP","ASDFGHJKL","ZXCVBNM"];
 const restart=(newMode:Mode=mode)=>{
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
   setTyped("");setGuesses([]);setEnd(false);setWordError("");setRevealedHints(0);
 };
 const updateTyped=(value:string)=>{setWordError("");setTyped(value.replace(/[^a-z]/gi,"").slice(0,wordLength));};
 const revealHint=()=>{if(!end&&revealedHints<hintList.length){setRevealedHints(v=>Math.min(v+1,hintList.length));setHintPulse(v=>v+1);}};
 return <Frame account={account} game="footle" eyebrow="THE FIVE & SIX-LETTER FOOTBALL WORD" title="FOOTLE." description="Solve a recognised football surname in six guesses. Five- and six-letter answers, with scouting clues when you need a hand." number="05" mode={mode} setMode={m=>{setMode(m);restart(m);}}>
 {done&&mode==="daily"?<Success title="TODAY'S FOOTLE IS DONE." detail="One shared daily word. Unlimited practice uses the verified surname deck." button="UNLIMITED PRACTICE" onAgain={()=>{setMode("practice");restart("practice");}}/>:
  dictionaryLoading&&!dictionary?<Card className="footle-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>SCOUTING THE FOOTBALL ARCHIVE</b><span>BUILDING TODAY'S PLAYER CLUE…</span></Card>:
  dictionaryError&&!dictionary?<Card className="arc-feedback"><b>FOOTLE DICTIONARY UNAVAILABLE</b><p>{dictionaryError}</p><button className="arc-button" onClick={()=>setDictionaryAttempt(value=>value+1)}>RETRY DICTIONARY ↻</button></Card>:
  !targetAnswer?<Card className="arc-feedback"><b>FOOTLE ANSWER DECK UNAVAILABLE</b><p>No valid answer was loaded. The game will not substitute an invented player.</p><button className="arc-button" onClick={()=>setDictionaryAttempt(value=>value+1)}>RELOAD ANSWER DECK ↻</button></Card>:
  <Card className="footle-game">
   <div className="arc-game-meta"><span>6 GUESSES / {wordLength} LETTERS</span><b>{answerPool.length.toLocaleString()} VERIFIED ANSWERS</b></div>
   <section className="footle-clues" aria-label="Football clues">
    <div className="footle-clue-heading"><span>YOUR SCOUTING REPORT</span><b>{revealedHints+1} / {hintList.length+1} CLUES</b></div>
    <motion.span key={hintPulse} className="footle-points-float" initial={{opacity:0,y:8,scale:.8}} animate={{opacity:[0,1,0],y:-22,scale:1}} transition={{duration:.75}}>{hintPulse>0?"−75 PTS":""}</motion.span>
    <div className="footle-clue"><small>FREE STARTING CLUE</small><p>{baseClue}</p></div>
    {hintList.slice(0,revealedHints).map((hint,index)=><motion.div className="footle-clue footle-clue-reveal" key={index} initial={{opacity:0,y:10,scale:.985}} animate={{opacity:1,y:0,scale:1}} transition={{type:"spring",stiffness:260,damping:22}}><small>HINT {index+2}</small><p>{hint}</p></motion.div>)}
    {!end&&<div className="footle-hint-actions"><span>{hintList.length-revealedHints} hints remaining · each costs 75 points · {revealedHints*75} points used</span><motion.button type="button" className="arc-quiet" whileTap={{scale:.97}} onClick={revealHint} disabled={revealedHints>=hintList.length}>REVEAL NEXT HINT ↗</motion.button></div>}
   </section>
   <div className="footle-board" style={{"--footle-cols":wordLength} as React.CSSProperties}>{Array.from({length:6},(_,r)=><div className="footle-row" key={r} style={{gridTemplateColumns:`repeat(${wordLength}, minmax(0, 1fr))`}}>{Array.from({length:wordLength},(_,c)=>{const word=guesses[r];const colour=word?wordleEval(word,target)[c]:"";const character=word?.[c]??(r===guesses.length?typed[c]??"":"");return <motion.div key={r+"-"+c+"-"+character} initial={{opacity:.65,rotateX:character?70:0,y:character?-3:0}} animate={{opacity:1,rotateX:0,y:0}} transition={{duration:.24,delay:word?c*.07:0}} className={"footle-cell "+colour}>{character}</motion.div>;})}</div>)}</div>
   {end&&<motion.div className={"arc-feedback "+(win?"footle-win":"footle-over")} initial={{opacity:0,y:14,scale:.97}} animate={{opacity:1,y:0,scale:1}} transition={{duration:.28}}><b>{win?"GOAL! YOU GOT IT.":"THE WORD WAS "+target}</b><p>{win?"A proper bit of football knowledge. That's in the back of the net.":"One for the next round. Keep your streak alive."}</p>{!win&&targetAnswer&&<p>{targetAnswer.name} · {targetAnswer.nationality} · {targetAnswer.position}</p>}{win&&<motion.span className="footle-goal-ball" initial={{scale:0,rotate:-160,x:-34,y:12}} animate={{scale:[0,1.2,1],rotate:360,x:0,y:0}} transition={{duration:.72,ease:[.2,.8,.2,1]}}>⚽</motion.span>}{mode==="practice"&&<button className="arc-button" onClick={()=>restart("practice")}>NEXT WORD ↗</button>}</motion.div>}
   <form className="footle-entry" onSubmit={e=>{e.preventDefault();submitWord();}}><input type="text" inputMode="text" enterKeyHint="go" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={typed} onChange={e=>updateTyped(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"||e.key==="Go"||e.key==="NumpadEnter"){e.preventDefault();e.currentTarget.form?.requestSubmit();}}} placeholder={"TYPE ANY "+wordLength+" LETTERS"} maxLength={wordLength} disabled={end}/><button className="arc-button" type="submit" disabled={typed.length!==wordLength||end||guesses.includes(typed.toUpperCase())}>ENTER ↵</button></form>
   {wordError&&<p className="footle-word-error" role="status">{wordError}</p>}
   <div className="footle-keyboard" aria-label="On-screen keyboard">{keyRows.map((row,i)=><div className={"footle-key-row footle-key-row-"+(i+1)} key={row}>{i===2&&<button type="button" className="footle-action-key footle-enter-key" onClick={submitWord} disabled={end||typed.length!==wordLength||guesses.includes(typed.toUpperCase())} aria-label="Submit guess">ENTER</button>}{row.split("").map(letter=><button type="button" key={letter} className={"footle-letter-key "+keyStatus(letter)} aria-label={letter+" key"} onClick={()=>!end&&updateTyped(typed+letter)} disabled={end}>{letter}</button>)}{i===2&&<button type="button" className="footle-action-key footle-delete-key" aria-label="Delete last letter" onClick={()=>updateTyped(typed.slice(0,-1))} disabled={end}><span aria-hidden="true">⌫</span><small>DELETE</small></button>}</div>)}</div>
   <div className="footle-note">GREEN = RIGHT LETTER / RIGHT PLACE · AMBER = RIGHT LETTER / WRONG PLACE · GREY = NOT IN THE WORD · VALID FOOTBALL SURNAMES ONLY</div>
   <p className="arc-muted">Answer deck: {dictionary?.meta.englishAnswers.toLocaleString("en-GB")} English-football surnames and {dictionary?.meta.internationalAnswers.toLocaleString("en-GB")} international surnames · {dictionary?.meta.uniqueAcceptedGuesses.toLocaleString("en-GB")} accepted source-linked guesses · release {dictionary?.sourceRelease}.</p>
  </Card>}
 </Frame>;
}
type ConnectionsDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
type DynamicGroup={name:string;color:string;members:GamePlayer[]};
function buildConnectionsGroups(players:GamePlayer[],difficulty:ConnectionsDifficulty,seed:number):DynamicGroup[]{
 const datedSpells=(p:GamePlayer)=>[...(p.careerSpells??[])].filter(spell=>spell.club&&spell.startYear!==null).sort((a,b)=>(a.startYear??9999)-(b.startYear??9999)||(a.seq??0)-(b.seq??0));
 const firstRecordedClub=(p:GamePlayer)=>datedSpells(p)[0]?.club??"";
 const latestRecordedClub=(p:GamePlayer)=>datedSpells(p).at(-1)?.club??"";
 const dimensions:{label:string;get:(p:GamePlayer)=>string}[]=[
   {label:"NATIONALITY",get:p=>p.nationality!=="Unlisted"?p.nationality:""},
   {label:"POSITION",get:p=>p.position},
   {label:"LATEST RECORDED LEAGUE",get:p=>p.league!=="Unlisted"?p.league:""},
   {label:"CAREER START DECADE",get:p=>p.firstYear===null?"":Math.floor(p.firstYear/10)*10+"s"},
   {label:"FIRST RECORDED CLUB",get:firstRecordedClub},
   {label:"LATEST RECORDED CLUB",get:latestRecordedClub},
   {label:"CAREER CLUB COUNT",get:p=>p.clubs.length===1?"ONE CLUB":p.clubs.length<=3&&p.clubs.length>1?"2–3 CLUBS":p.clubs.length>=4?"4+ CLUBS":""}
 ];
 const limits:{min:number;max:number}={
   EASY:{min:45,max:Number.POSITIVE_INFINITY},
   STANDARD:{min:16,max:90},
   HARD:{min:7,max:35},
   EXTREME:{min:4,max:16}
 }[difficulty];
 type GroupOption={dimension:string;value:string;members:GamePlayer[];key:string};
 const options:GroupOption[]=[];
 for(const dimension of dimensions){
   const buckets=new Map<string,GamePlayer[]>();
   for(const player of players){
     const value=dimension.get(player);if(!value)continue;
     const list=buckets.get(value)??[];
     if(!list.some(p=>p.archiveId===player.archiveId))list.push(player);
     buckets.set(value,list);
   }
   for(const [value,members] of buckets){
     if(members.length<limits.min||members.length>limits.max)continue;
     const selected=shuffle(members,seed+dimension.label.length*41+value.length*17).slice(0,4);
     if(selected.length!==4||new Set(selected.map(p=>p.archiveId)).size!==4)continue;
     options.push({dimension:dimension.label,value,members:selected,key:dimension.label+":"+value});
   }
 }
 if(options.length<4)return [];
 const ordered=shuffle(options,seed);
 const selected:GroupOption[]=[];
 const usedPlayers=new Set<string>();
 const search=(depth:number,usedDimensions:Set<string>):boolean=>{
   if(depth===4)return true;
   for(const option of ordered){
     if(selected.some(item=>item.key===option.key))continue;
     // Prefer four different types of connection, then allow repeats only when data coverage requires it.
     if(usedDimensions.has(option.dimension)&&ordered.some(item=>item.dimension!==option.dimension&&!usedDimensions.has(item.dimension)))continue;
     if(option.members.some(player=>usedPlayers.has(player.archiveId)))continue;
     selected.push(option);option.members.forEach(player=>usedPlayers.add(player.archiveId));
     const nextDimensions=new Set(usedDimensions);nextDimensions.add(option.dimension);
     if(search(depth+1,nextDimensions))return true;
     selected.pop();option.members.forEach(player=>usedPlayers.delete(player.archiveId));
   }
   return false;
 };
 if(!search(0,new Set())){
   selected.length=0;usedPlayers.clear();
   for(const option of ordered){
     if(selected.some(item=>item.key===option.key)||option.members.some(player=>usedPlayers.has(player.archiveId)))continue;
     selected.push(option);option.members.forEach(player=>usedPlayers.add(player.archiveId));
     if(selected.length===4)break;
   }
 }
 if(selected.length!==4||usedPlayers.size!==16)return [];
 const colours=["gold","blue","pink","green"];
 return selected.map((option,index)=>({
   name:option.dimension+" · "+option.value.toUpperCase(),
   color:colours[index],
   members:option.members
 }));
}
function ConnectionsPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<ConnectionsDifficulty>("STANDARD");
 const [selected,setSelected]=useState<string[]>([]);const [found,setFound]=useState<number[]>([]);
 const [mistakes,setMistakes]=useState(0);const [finished,setFinished]=useState(false);
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [notice,setNotice]=useState("");const done=account.daily[utcDay()]?.connections!==undefined;
 const seed=mode==="daily"?"CONNECTIONS:"+utcDay():"CONNECTIONS:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer),[archivePlayers]);
 const groups=useMemo(()=>{
   if(pool.length<32)return [];
   let recent=new Set<string>();
   if(mode==="practice"){
     try{const saved=JSON.parse(localStorage.getItem(CONNECTIONS_PRACTICE_HISTORY_KEY)||"[]");if(Array.isArray(saved))recent=new Set(saved.filter((value):value is string=>typeof value==="string"));}
     catch{/* repeat protection is best-effort when browser storage is unavailable */}
   }
   const build=(attempt:number)=>buildConnectionsGroups(pool,difficulty,hashSeed(seed+":"+difficulty+":"+attempt));
   const signature=(candidate:DynamicGroup[])=>candidate.map(group=>group.members.map(player=>player.archiveId).sort().join(",")).sort().join("|");
   for(let attempt=0;attempt<24;attempt++){
     const candidate=build(attempt);
     if(candidate.length===4&&(mode!=="practice"||!recent.has(signature(candidate))))return candidate;
   }
   return build(0);
 },[pool,difficulty,seed,mode]);
 const connectionsSignature=useMemo(()=>groups.length===4?groups.map(group=>group.members.map(player=>player.archiveId).sort().join(",")).sort().join("|"):"",[groups]);
 useEffect(()=>{
   if(mode!=="practice"||!connectionsSignature)return;
   try{
     const saved=JSON.parse(localStorage.getItem(CONNECTIONS_PRACTICE_HISTORY_KEY)||"[]");
     const history=Array.isArray(saved)?saved.filter((value):value is string=>typeof value==="string"):[];
     localStorage.setItem(CONNECTIONS_PRACTICE_HISTORY_KEY,JSON.stringify([...history.filter(value=>value!==connectionsSignature),connectionsSignature].slice(-60)));
   }catch{/* practice remains playable without storage */}
 },[mode,connectionsSignature]);
 const tilePlayers=useMemo(()=>shuffle(groups.flatMap(g=>g.members),hashSeed(seed+":TILES:"+difficulty)),[groups,seed,difficulty]);
 const selectedGroup=()=>groups.findIndex(g=>selected.length===4&&selected.every(id=>g.members.some(p=>p.archiveId===id)));
 const submit=()=>{
   if(selected.length!==4||finished)return;
   const group=selectedGroup();
   if(group>=0&&!found.includes(group)){
     const next=[...found,group];setFound(next);setSelected([]);setNotice("");
     if(next.length===4){setFinished(true);if(mode==="daily")onDaily("connections",1000-mistakes*150);}
   }else{
     const oneAway=groups.some(group=>selected.filter(id=>group.members.some(player=>player.archiveId===id)).length===3);
     const nextMistakes=mistakes+1;setMistakes(nextMistakes);setSelected([]);
     setNotice(oneAway?"ONE AWAY — three of those four names belong together.":"Not quite — those four names do not share one football connection.");
     if(nextMistakes>=4){setFinished(true);if(mode==="daily")onDaily("connections",0);}
   }
 };
 const reset=(newMode:Mode=mode,newDifficulty:ConnectionsDifficulty=difficulty)=>{
   setDifficulty(newDifficulty);setSelected([]);setFound([]);setMistakes(0);setFinished(false);setNotice("");
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 return <Frame account={account} game="connections" eyebrow="SORT THE TOUCHLINE / 16 TILES" title="FIND THE CONNECTION." description="Sixteen footballers. Four hidden football connections — clubs, nationality, position, league, club count or career era. Find all four sets." number="06" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="GROUPS FOUND." detail="Today's Connections board is complete. Go again in unlimited practice." button="PRACTICE" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  <Card className="connections-game">
   <div className="arc-game-meta"><span>GROUPS FOUND {found.length}/4</span><b>MISTAKES {mistakes}/4</b></div>
   <div className="grid-difficulty">{(["EASY","STANDARD","HARD","EXTREME"] as ConnectionsDifficulty[]).map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level)}>{difficultyLabel(level)}</button>)}</div>
   {loading&&groups.length===0?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>BUILDING CONNECTIONS</b><span>Finding four distinct football groups in the archive.</span></div>:
    groups.length!==4?<div className="arc-feedback"><b>{error?"PLAYER ARCHIVE UNAVAILABLE":"NOT ENOUGH MATCHING PLAYERS"}</b><p>{error||"The current data draw doesn't contain four groups at this difficulty. Try another level or draw again."}</p><button className="arc-button" onClick={()=>{retry();reset(mode,difficulty);}}>RETRY DATABASE ↗</button></div>:
    <>
     <div className="connections-found">{found.map(i=><motion.div layout key={i} className={groups[i].color}><small>{groups[i].name}</small><b>{groups[i].members.map(p=>p.name).join(" · ")}</b></motion.div>)}</div>
     <div className="connections-grid">{tilePlayers.filter(p=>!found.some(i=>groups[i].members.some(g=>g.archiveId===p.archiveId))).map(p=><motion.button layout key={p.archiveId} onClick={()=>setSelected(v=>v.includes(p.archiveId)?v.filter(x=>x!==p.archiveId):v.length<4?[...v,p.archiveId]:v)} className={selected.includes(p.archiveId)?"selected":""} whileTap={{scale:.96}}>{p.name}</motion.button>)}</div>
     <div className="arc-game-foot"><span>{selected.length} / 4 SELECTED</span><button className="arc-button" onClick={submit} disabled={selected.length!==4||finished}>SUBMIT GROUP ↗</button><button className="arc-quiet" onClick={()=>setSelected([])}>CLEAR</button></div>
     {notice&&<div className="arc-feedback"><b>KEEP THINKING.</b><p>{notice}</p></div>}
     {finished&&<div className="arc-feedback"><b>BOARD REVEALED</b>{groups.map(g=><p key={g.name}>{g.name}: {g.members.map(p=>p.name).join(", ")}</p>)}<button className="arc-button" onClick={()=>reset(mode)}>NEW BOARD ↗</button></div>}
     <p className="arc-muted">Group logic uses the archive's recorded nationality field. The player names are drawn afresh from the shared data pool; different practice rounds produce new combinations.</p>
    </>}
  </Card>}
 </Frame>;
}

type GridDifficulty="EASY"|"HARD";
type GridKind="PREM_PREM"|"PREM_EUROPE"|"PREM_NATION"|"NATION_PREM";
const GRID_LEVELS:GridDifficulty[]=["EASY","HARD"];
const GRID_ATTEMPTS:Record<GridDifficulty,number>={EASY:8,HARD:5};
const GRID_VARIANT_TARGET=260;
type GridPuzzleView={
 clueSignature:string;
 rows:string[];
 columns:string[];
 rowKind:"club"|"nation";
 columnKind:"nation"|"club";
 answers:GridArchivePlayer[][][];
 solutions:GridArchivePlayer[];
};
function findGridPlayer(input:string,candidates:GridArchivePlayer[]):GridArchivePlayer|undefined{
 const key=normalise(input);
 if(!key)return undefined;
 const exactName=candidates.filter(player=>normalise(player.name)===key);
 if(exactName.length===1)return exactName[0];
 if(exactName.length>1)return undefined;
 const exactFullName=candidates.filter(player=>normalise(player.fullName)===key);
 if(exactFullName.length===1)return exactFullName[0];
 if(exactFullName.length>1)return undefined;
 const surnames=candidates.filter(player=>normalise(player.surname)===key);
 return surnames.length===1?surnames[0]:undefined;
}
function readRecentGridBoards():string[]{
 try{
  const saved=JSON.parse(localStorage.getItem("playground.grid.recent-boards.v1")??"[]");
  return Array.isArray(saved)?saved.filter((value):value is string=>typeof value==="string"):[];
 }catch{return [];}
}
function GridPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [difficulty,setDifficulty]=useState<GridDifficulty>("EASY");
 const [kind,setKind]=useState<GridKind>("PREM_NATION");
 const [values,setValues]=useState<string[]>(Array(16).fill(""));
 const [usedPlayerIds,setUsedPlayerIds]=useState<string[]>([]);
 const [opened,setOpened]=useState<number[]>([]);
 const [active,setActive]=useState<number|null>(null);
 const [guess,setGuess]=useState("");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [gridNotice,setGridNotice]=useState("");
 const [attempts,setAttempts]=useState(0);
 const [score,setScore]=useState(1000);
 const [finished,setFinished]=useState(false);
 const [showSolutions,setShowSolutions]=useState(false);
 const [hintUsed,setHintUsed]=useState<number[]>([]);
 const done=account.daily[utcDay()]?.["football-grid"]!==undefined;
 const seed=mode==="daily"?hashSeed("GRID:"+utcDay()+":"+difficulty+":"+kind):hashSeed("GRID:practice:"+practiceSeed+":"+difficulty+":"+kind);
 const {data,loading,error,retry}=useFootballGridData();
 const playerPool=data?.players??[];
 const puzzle=useMemo<GridPuzzleView|null>(()=>{
  if(!data)return null;
  const variant=data.boards.filter(board=>board.difficulty===difficulty&&board.kind===kind);
  if(!variant.length)return null;
  let options=variant;
  if(mode==="practice"){
   const recent=new Set(readRecentGridBoards());
   const fresh=variant.filter(board=>!recent.has(gridBoardHistoryKey(difficulty,board.clueSignature)));
   if(fresh.length)options=fresh;
  }
  const board=options[seed%options.length];
  const byId=new Map(playerPool.map(player=>[player.archiveId,player]));
  const answers=board.answers.map(row=>row.map(cell=>cell.map(id=>byId.get(String(id))).filter((player):player is GridArchivePlayer=>Boolean(player))));
  const solutions=board.solutionIds.map(id=>byId.get(String(id))).filter((player):player is GridArchivePlayer=>Boolean(player));
  if(answers.length!==4||answers.some(row=>row.length!==4||row.some(cell=>cell.length===0))||solutions.length!==16)return null;
  return {clueSignature:board.clueSignature,rows:board.rows,columns:board.columns,rowKind:board.rowKind??(board.kind==="NATION_PREM"?"nation":"club"),columnKind:board.columnKind,answers,solutions};
 },[data,playerPool,difficulty,kind,mode,seed]);
 const boardSignature=puzzle?gridBoardHistoryKey(difficulty,puzzle.clueSignature):"";
 useEffect(()=>{
  if(mode!=="practice"||!boardSignature)return;
  const history=readRecentGridBoards();
  const historyLimit=data?.manifest.boardCount??GRID_VARIANT_TARGET*6;
  try{localStorage.setItem("playground.grid.recent-boards.v1",JSON.stringify([...history.filter(value=>value!==boardSignature),boardSignature].slice(-historyLimit)));}catch{/* practice remains usable without local storage */}
 },[mode,boardSignature,data?.manifest.boardCount]);
 const maxAttempts=GRID_ATTEMPTS[difficulty];
 const finish=(finalScore:number)=>{
  setFinished(true);setActive(null);
  if(mode==="daily")onDaily("football-grid",Math.max(0,finalScore));
 };
 const check=()=>{
  if(active===null||!guess.trim()||!puzzle||finished)return;
  const row=Math.floor(active/4),col=active%4;
  const accepted=puzzle.answers[row][col];
  const player=findGridPlayer(guess,accepted);
  if(player){
   if(usedPlayerIds.includes(player.archiveId)){
    setGridNotice("You've already used that player. Each footballer can only fill one square.");return;
   }
   if(!canCompleteGridAfterPick(puzzle.answers.flat(),active,usedPlayerIds,player.archiveId,opened)){
    setGridNotice("That player fits this square, but using them here would leave another square without a distinct player. Choose a different valid answer.");
    setGuess("");return;
   }
   const rarity=Math.min(150,Math.max(10,Math.round(150/Math.sqrt(accepted.length))));
   const next=[...opened,active];const nextScore=score+rarity;
   setValues(v=>v.map((x,i)=>i===active?player.name:x));
   setUsedPlayerIds(ids=>[...ids,player.archiveId]);
   setOpened(next);setActive(null);setGuess("");setGridNotice("Correct — "+player.name+" fits both clues. +"+rarity+" points.");
   setScore(nextScore);
   if(next.length===16)finish(nextScore);
  }else{
   const nextAttempts=attempts+1;const nextScore=Math.max(0,score-50);
   setAttempts(nextAttempts);setScore(nextScore);setGridNotice("That player doesn't fit both recorded clues. −50 points. Enter a full name when a surname is shared by more than one player.");
   setGuess("");
   if(nextAttempts>=maxAttempts)finish(nextScore);
  }
 };
 const revealHint=()=>{
  if(active===null||!puzzle||finished||hintUsed.includes(active)||opened.includes(active))return;
  const row=Math.floor(active/4),col=active%4;
  const preferred=puzzle.solutions[active];
  const candidates=[preferred,...puzzle.answers[row][col]];
  const answer=[...new Map(candidates.map(player=>[player.archiveId,player])).values()]
   .find(player=>!usedPlayerIds.includes(player.archiveId)&&
    canCompleteGridAfterPick(puzzle.answers.flat(),active,usedPlayerIds,player.archiveId,opened));
  if(!answer){
   setGridNotice("No unused distinct answer can safely reveal this square. Start a new grid.");
   return;
  }
  const next=[...opened,active];const nextScore=Math.max(0,score-100);
  setValues(v=>v.map((x,i)=>i===active?answer.name:x));
  setUsedPlayerIds(ids=>ids.includes(answer.archiveId)?ids:[...ids,answer.archiveId]);
  setOpened(next);setHintUsed(v=>[...v,active]);setScore(nextScore);setGridNotice("Revealed "+answer.name+" for −100 points.");setActive(null);
  if(next.length===16)finish(nextScore);
 };
 const shareResult=async()=>{
  const summary="PLAYGROUND FOOTBALL GRID · "+difficulty+" · "+({PREM_PREM:"PREM × PREM",PREM_EUROPE:"PREM × EUROPE",PREM_NATION:"PREM × NATIONS",NATION_PREM:"NATIONS × PREM"}[kind])+" · "+opened.length+"/16 cells · "+score+" points";
  try{if(navigator.share)await navigator.share({title:"PLAYGROUND Football Grid",text:summary});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(summary);setGridNotice("Your grid result has been copied to the clipboard.");}}
  catch{/* sharing may be cancelled */}
 };
 const reset=(newMode:Mode=mode,newDifficulty:GridDifficulty=difficulty,newKind:GridKind=kind)=>{
  setValues(Array(16).fill(""));setUsedPlayerIds([]);setOpened([]);setActive(null);setGuess("");setGridNotice("");setAttempts(0);setScore(1000);setFinished(false);setShowSolutions(false);setHintUsed([]);
  if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
  setDifficulty(newDifficulty);setKind(newKind);
 };
 const query=normalise(guess);
 const activeCandidates=active!==null&&puzzle?puzzle.answers[Math.floor(active/4)][active%4]:[];
 const suggestions=query.length>=2?activeCandidates.filter(player=>!usedPlayerIds.includes(player.archiveId)&&[player.name,player.fullName,player.surname].some(value=>normalise(value).includes(query)))
  .sort((a,b)=>Number(!normalise(a.name).startsWith(query))-Number(!normalise(b.name).startsWith(query))||a.name.localeCompare(b.name)):[];
 return <Frame account={account} game="football-grid" eyebrow="THE EDITORIAL FOOTBALL PUZZLE / 4 × 4" title="FOOTBALL GRID." description="Premier League clubs against each other, Europe’s biggest sides, nations against clubs or clubs against nations. Past and present players. Sixteen different footballers." number="07" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="TODAY'S GRID IS COMPLETE." detail="Your daily result is saved. Play unlimited practice from the full archive board catalogue." button="PRACTICE GRID" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  <Card className="grid-game grid-editorial">
   <div className="grid-editorial-hero"><div><small>THE FOOTBALL KNOWLEDGE TEST</small><h2>FOOTBALL GRID <em>4 × 4</em></h2><p>CONNECT THE CLUBS AND NATIONS</p></div><span className="grid-hero-mark">PG / 07<br/>{data?.manifest.targetPerCombination??260} VERIFIED BOARDS<br/>PER VARIANT</span></div>
   <div className="grid-mode-row"><button className={kind==="PREM_PREM"?"active":""} onClick={()=>reset(mode,difficulty,"PREM_PREM")}>PREM × PREM</button><button className={kind==="PREM_EUROPE"?"active":""} onClick={()=>reset(mode,difficulty,"PREM_EUROPE")}>PREM × EUROPE</button><button className={kind==="PREM_NATION"?"active":""} onClick={()=>reset(mode,difficulty,"PREM_NATION")}>PREM × NATIONS</button><button className={kind==="NATION_PREM"?"active":""} onClick={()=>reset(mode,difficulty,"NATION_PREM")}>NATIONS × PREM</button></div>
   <div className="grid-difficulty">{GRID_LEVELS.map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level,kind)}>{level==="EASY"?"EASY / STANDARD":"HARD"}</button>)}</div><p className="arc-muted">{difficulty==="EASY"?"Familiar Premier League clubs and well-known players from across the full career archive.":"Harder-to-spot past and present Premier League players, with rarer European and international links."}</p>
   <div className="grid-editorial-stats"><span><small>SCORE</small><b>{score.toLocaleString("en-GB")} PTS</b></span><span><small>ATTEMPTS</small><b>{attempts}/{maxAttempts}</b></span><span><small>CELLS</small><b>{opened.length}/16</b></span><span><small>ARCHIVE</small><b>{data?data.manifest.archivePlayerCount.toLocaleString("en-GB")+" PLAYERS":"LOADING"}</b></span></div>
   {loading&&!data?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>OPENING THE FULL PLAYER ARCHIVE</b><span>Loading the compact, pre-verified grid catalogue built from all {"60,711"} source players. The 300 MB raw shard set is not sent to your phone.</span></div>:
    puzzle?<><div className="grid-editorial-entry">{active!==null?<><div><small>SELECTED INTERSECTION · {activeCandidates.length} VALID ARCHIVE ANSWERS</small><b>{puzzle.rows[Math.floor(active/4)]} × {puzzle.columns[active%4]}</b></div><input value={guess} onChange={e=>setGuess(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")check();}} placeholder="Type a player's name…" autoComplete="off"/>{suggestions.length>0&&<div className="grid-autocomplete">{suggestions.map(player=><button key={player.archiveId} type="button" onClick={()=>setGuess(player.name)}>{player.name}<small>{player.nationality||"Nationality not listed"} · {player.club?"Current club: "+player.club:"Current club not listed"}</small></button>)}</div>}<button className="arc-button" onClick={check} disabled={!guess.trim()}>SUBMIT ↗</button><button className="arc-quiet" onClick={revealHint}>HINT −100</button></>:<p>SELECT ANY EMPTY SQUARE TO START · PLAYER SEARCH APPEARS HERE</p>}</div>
     <div className="grid-editorial-board"><div className="grid-corner">PLAYER<br/>↓</div>{puzzle.columns.map(column=><div className="grid-col-head" key={column}>{puzzle.columnKind==="nation"?<CountryFlag name={column}/>:<ClubBadge name={column} size={30}/>}<span>{column}</span></div>)}{puzzle.rows.map((row,ri)=><Fragment key={row}><div className="grid-row-head">{puzzle.rowKind==="nation"?<CountryFlag name={row}/>:<ClubBadge name={row} size={32}/>}<span>{row}</span></div>{puzzle.columns.map((column,ci)=>{const id=ri*4+ci;const doneCell=opened.includes(id);const count=puzzle.answers[ri][ci].length;return <button key={id} className={"grid-cell "+(doneCell?"filled ":"")+(active===id?"active":"")} disabled={doneCell||finished} onClick={()=>{setActive(id);setGuess("");setGridNotice("");}}><small>{puzzle.rows[ri]} × {column}</small><b>{values[id]||"?"}</b>{doneCell&&<i>{hintUsed.includes(id)?"HINT":"+"+Math.min(150,Math.max(10,Math.round(150/Math.sqrt(count))))+" PTS"}</i>}</button>;})}</Fragment>)}</div>
     {gridNotice&&<div className="arc-feedback"><b>{gridNotice.startsWith("Correct")?"CORRECT ANSWER":"GRID UPDATE"}</b><p>{gridNotice}</p></div>}
     <div className="grid-editorial-actions"><button onClick={()=>setShowSolutions(v=>!v)}>SOLUTIONS / {showSolutions?"HIDE":"REVEAL"}</button><button onClick={()=>{if(active!==null)revealHint();else setGridNotice("Select an empty square first to reveal its answer.");}}>HINT</button><button onClick={shareResult}>SHARE RESULT ↗</button><button onClick={()=>reset(mode,difficulty,kind)}>NEW GRID ↻</button></div>
     {showSolutions&&<div className="grid-solution-list"><b>VALID ASSIGNED ANSWERS FOR THIS GRID</b>{puzzle.solutions.map((player,i)=><div key={i}><b>{player.name}</b><small>{puzzle.rows[Math.floor(i/4)]} × {puzzle.columns[i%4]}</small></div>)}</div>}
     {finished&&<div className="arc-feedback"><b>{opened.length===16?"GRID COMPLETE":"TIME TO REVIEW THE GRID"}</b><p>{opened.length}/16 cells · {attempts} wrong attempts · {score} points</p><button className="arc-button" onClick={()=>setShowSolutions(true)}>REVEAL ALL ANSWERS ↗</button><button className="arc-quiet" onClick={()=>reset("practice",difficulty,kind)}>NEW PRACTICE GRID</button></div>}
     <p className="arc-muted">Every answer list and all sixteen assigned solutions are built from the full {data?.manifest.archivePlayerCount.toLocaleString("en-GB")}‑player archive. The search menu includes every non-ambiguous player match for the selected square, not a random sample. Each player has a stable archive ID and can fill only one cell. Source release: {data?.manifest.sourceRelease} · {data?.manifest.dataLicence}. Career links and nationality are shown as recorded; missing or ambiguous names are not guessed.</p>
    </>:
    <div className="arc-feedback"><b>{error?"PLAYER ARCHIVE UNAVAILABLE":"NO VERIFIED GRID FOR THIS FORMAT"}</b><p>{error||"The full-archive catalogue does not contain a verified board for this format and difficulty. Try another selection or reload the archive."}</p><button className="arc-button" onClick={()=>{retry();reset(mode,difficulty,kind);}}>RETRY / RELOAD ARCHIVE ↗</button></div>}
  </Card>}
 </Frame>;
}

type LadderMetric="leagueGoals"|"careerApps"|"careerGoals"|"caps";
type LadderDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
type LadderEntry={id:string;name:string;value:number};
const LADDER_METRICS:{id:LadderMetric;label:string;short:string}[]=[
 {id:"leagueGoals",label:"Recorded league goals",short:"LEAGUE GOALS"},
 {id:"careerApps",label:"Recorded career appearances",short:"CAREER APPS"},
 {id:"careerGoals",label:"Recorded career goals",short:"CAREER GOALS"},
 {id:"caps",label:"International caps",short:"INTERNATIONAL CAPS"}
];
function makeLadderSet(players:GamePlayer[],metric:LadderMetric,difficulty:LadderDifficulty,seed:number):LadderEntry[]{
 const eligible=players.map(p=>({id:p.archiveId,name:p.name,value:(metric==="leagueGoals"?p.leagueGoals:metric==="careerApps"?p.careerApps:metric==="careerGoals"?p.careerGoals:p.caps)??-1,coverage:metric==="leagueGoals"?p.leagueGoalSeasons:metric==="caps"?p.caps??0:p.statSeasons}))
   .filter(p=>p.value>=0&&(metric!=="leagueGoals"||p.coverage>=2));
 if(eligible.length<5)return [];
 const thresholds:{min:number;max:number}={EASY:{min:.45,max:1},STANDARD:{min:.22,max:.6},HARD:{min:.08,max:.32},EXTREME:{min:0,max:.16}}[difficulty];
 let best:LadderEntry[]=[];
 let bestScore=-Infinity;
 for(let attempt=0;attempt<1200;attempt++){
   const sample=shuffle(eligible,seed+attempt*23).slice(0,5);
   if(new Set(sample.map(p=>p.value)).size<5)continue;
   const sorted=[...sample].sort((a,b)=>b.value-a.value);
   const range=(sorted[0].value-sorted[4].value)/Math.max(1,sorted[0].value);
   const quality=difficulty==="EASY"?range*1000: difficulty==="STANDARD"?-Math.abs(range-.38)*1000:difficulty==="HARD"?-Math.abs(range-.18)*1000:-range*1000;
   if(range>=thresholds.min&&range<=thresholds.max)return sample.map(({id,name,value})=>({id,name,value}));
   if(quality>bestScore){bestScore=quality;best=sample.map(({id,name,value})=>({id,name,value}));}
 }
 return best;
}
function LadderPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [difficulty,setDifficulty]=useState<LadderDifficulty>("STANDARD");
 const [metric,setMetric]=useState<LadderMetric>("leagueGoals");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [players,setPlayers]=useState<LadderEntry[]>([]);
 const [submitted,setSubmitted]=useState(false);
 const done=account.daily[utcDay()]?.ladder!==undefined;
 const seed=mode==="daily"?"LADDER:"+utcDay():"LADDER:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer),[archivePlayers]);
 const generated=useMemo(()=>pool.length>=5?makeLadderSet(pool,metric,difficulty,hashSeed(seed+":"+metric+":"+difficulty)):[],[pool,metric,difficulty,seed]);
 useEffect(()=>{setPlayers(generated);setSubmitted(false);},[generated]);
 const move=(i:number,dir:number)=>setPlayers(old=>{const next=[...old],j=i+dir;if(j<0||j>=next.length)return old;[next[i],next[j]]=[next[j],next[i]];return next;});
 const expected=[...players].sort((a,b)=>b.value-a.value);
 const score=players.filter((p,i)=>p.id===expected[i]?.id).length*200;
 const submit=()=>{if(players.length!==5||submitted)return;setSubmitted(true);if(mode==="daily")onDaily("ladder",score);};
 const reset=(newMode:Mode=mode,newDifficulty:LadderDifficulty=difficulty,newMetric:LadderMetric=metric)=>{
   setDifficulty(newDifficulty);setMetric(newMetric);setSubmitted(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 const metricLabel=LADDER_METRICS.find(x=>x.id===metric)?.label??"Recorded statistic";
 return <Frame account={account} game="ladder" eyebrow="ORDER THE NUMBERS / PLAYER ARCHIVE" title="THE LADDER." description="Drag five footballers into order. Pick the stat and difficulty. The closest five-player sets make the harder rounds." number="08" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="TODAY'S ORDER IS LOCKED." detail="The daily Ladder has been completed. Unlimited practice uses fresh archive players." button="PRACTICE" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  <Card className="ladder-game">
   <div className="arc-game-meta"><span>{players.length}/5 PLAYERS LOADED</span><b>{difficulty} · {metricLabel.toUpperCase()}</b></div>
   <div className="grid-difficulty">{(["EASY","STANDARD","HARD","EXTREME"] as LadderDifficulty[]).map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level,metric)}>{difficultyLabel(level)}</button>)}</div>
   <div className="ladder-control-row"><label>STAT<select value={metric} onChange={e=>reset(mode,difficulty,e.target.value as LadderMetric)}>{LADDER_METRICS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label><span>HIGHEST → LOWEST</span></div>
   {loading&&pool.length===0?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>SCOUTING THE LADDER</b><span>Building a fresh set from the player archive.</span></div>:
    players.length<5?<div className="arc-feedback"><b>{error?"PLAYER ARCHIVE UNAVAILABLE":"NOT ENOUGH RECORDED STATISTICS"}</b><p>{error||"This metric does not have five players with enough coverage in the current pool. Try another statistic or difficulty."}</p><button className="arc-button" onClick={()=>{retry();reset(mode,difficulty,metric);}}>RETRY / NEW SET ↗</button></div>:
    <>
     <Reorder.Group axis="y" values={players} onReorder={setPlayers} className="ladder-list">
      {players.map((p,i)=><Reorder.Item key={p.id} value={p} className="ladder-item" whileDrag={{scale:1.025,boxShadow:"0 10px 24px #0002",zIndex:5}}>
       <strong>{i+1}</strong><span>{p.name}</span><small className="ladder-grab">⠿ DRAG</small>
       <div><button aria-label={"Move "+p.name+" up"} onClick={()=>move(i,-1)} disabled={submitted||i===0}>↑</button><button aria-label={"Move "+p.name+" down"} onClick={()=>move(i,1)} disabled={submitted||i===4}>↓</button></div>
      </Reorder.Item>)}
     </Reorder.Group>
     {submitted?<div className="arc-feedback"><b>{score===1000?"PERFECT ORDER.":"ORDER REVEALED."} · {score}/1000</b>{expected.map((p,i)=><p key={p.id}>{i+1}. {p.name} — {p.value.toLocaleString("en-GB")}</p>)}</div>:<div className="arc-game-foot"><span>{metricLabel.toUpperCase()} / SOURCE COVERAGE VARIES</span><button className="arc-button" onClick={submit}>LOCK THE ORDER ↗</button></div>}
     <div className="arc-game-foot"><span>FRESH PLAYER SET</span><button className="arc-quiet" onClick={()=>reset(mode,difficulty,metric)}>NEW LADDER ↻</button></div>
     <p className="arc-muted">Statistics are the values recorded in the archive, not a guarantee of each player's complete career totals. The metric label states what is being compared.</p>
    </>}
  </Card>}
 </Frame>;
}

function RevealPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [reveal,setReveal]=useState(0);const [guess,setGuess]=useState("");const [tries,setTries]=useState(0);const [end,setEnd]=useState(false);const [won,setWon]=useState(false);
 const done=account.daily[utcDay()]?.["the-reveal"]!==undefined;
 const seed=mode==="daily"?"REVEAL:"+utcDay():"REVEAL:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer).filter(p=>p.nationality!=="Unlisted"&&p.clubs.length>=2),[archivePlayers]);
 const target=pool.length?pool[hashSeed(seed+":target")%pool.length]:null;
 const clues=target?(()=>{
   const base=[
     {label:"Nationality",value:target.nationality},
     {label:"Position",value:target.position||"Position not recorded"},
     {label:"Career path",value:target.clubs.join(" → ")},
     {label:"Career record",value:target.firstYear!==null&&target.lastYear!==null?target.firstYear+"–"+target.lastYear:"Career dates incomplete"},
     {label:"Recorded appearances",value:target.careerApps===null?"Not recorded":target.careerApps.toLocaleString("en-GB")},
     {label:"Recorded goals",value:target.careerGoals===null?"Not recorded":target.careerGoals.toLocaleString("en-GB")}
   ];
   const sourced:{label:string;value:string}[]=[];
   const award=target.individualAwards?.find(row=>row.award&&row.year!=null);
   if(award)sourced.push({label:"SOURCE-LISTED AWARD RECORD",
     value:String(award.award).replace(/_/g," ")+" · "+award.year+" · source rank "+(award.rank??"not stated")});
   const scorer=target.topScorerRecords?.find(row=>row.competition&&row.season);
   if(scorer)sourced.push({label:"TOP-SCORER TABLE LISTING",
     value:String(scorer.competition)+" · "+String(scorer.season)+" · rank "+(scorer.rank??"not stated")+" · "+(scorer.goals??"not stated")+" goals"});
   const squad=target.nationalTitles?.find(row=>row.competition&&row.year!=null);
   if(squad)sourced.push({label:"TOURNAMENT SQUAD LISTING",
     value:String(squad.competition)+" · "+squad.year+" · listed in winning squad; appearance not confirmed"});
   return [...base,...sourced].filter(clue=>Boolean(clue.value));
 })():[];
 const score=Math.max(0,1000-reveal*100-tries*45);
 const restart=(newMode:Mode=mode)=>{
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
   setReveal(0);setGuess("");setTries(0);setEnd(false);setWon(false);
 };
 const submit=(e:FormEvent)=>{
   e.preventDefault();if(end||!guess.trim()||!target)return;
   const next=tries+1;setTries(next);
   if(acceptedName(guess,[target.name,target.surname,...target.aliases])){setWon(true);setEnd(true);if(mode==="daily")onDaily("the-reveal",Math.max(0,1000-reveal*100-next*45));}
   else if(next>=8){setEnd(true);if(mode==="daily")onDaily("the-reveal",0);}
   setGuess("");
 };
 const showNext=()=>{if(reveal<clues.length-1)setReveal(v=>v+1);};
 return <Frame account={account} game="the-reveal" eyebrow="BLUR / CLUE / IDENTIFY" title="THE REVEAL." description="A mystery player from the archive. Use the career clues, reveal more information when you need it, then name the footballer." number="09" mode={mode} setMode={m=>{setMode(m);restart(m);}}>
 {done&&mode==="daily"?<Success title="MYSTERY SOLVED." detail="Today's Reveal is complete. Archive-backed practice has a fresh target." button="PRACTICE" onAgain={()=>{setMode("practice");restart("practice");}}/>:
  loading&&pool.length===0?<Card className="reveal-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>OPENING THE PLAYER DOSSIER</b><span>SCANNING RECORDED CAREERS AND CLUB SPELLS…</span></Card>:
  !target?<Card className="arc-feedback"><b>{error?"PLAYER ARCHIVE UNAVAILABLE":"NO COMPLETE PLAYER FILES FOUND"}</b><p>{error||"The current archive draw did not find enough complete career clues. Try another draw."}</p><button className="arc-button" onClick={()=>{retry();restart(mode);}}>RETRY ARCHIVE ↗</button></Card>:
  <Card className="reveal-game">
   <div className="arc-game-meta"><span>CLUE {Math.min(reveal+1,clues.length)} / {clues.length}</span><b>{Math.max(0,8-tries)} GUESSES · {score} PTS AVAILABLE</b></div>
   <div className="reveal-portrait"><motion.div className={"reveal-silhouette r"+Math.min(3,reveal)} animate={{scale:[1,1.015,1]}} transition={{duration:3,repeat:Infinity,ease:"easeInOut"}}><span>{end?target.name.split(" ").map(x=>x[0]).join("").slice(0,2):"?"}</span></motion.div><small>ARCHIVE PLAYER / PORTRAIT NOT CONNECTED</small></div>
   <div className="reveal-clues">{clues.slice(0,reveal+1).map((c,i)=><motion.p key={c.label} initial={{opacity:0,x:-8}} animate={{opacity:1,x:0}}><span>0{i+1}</span><b>{c.label}:</b> {c.value}</motion.p>)}</div>
   <div className="reveal-actions"><button className="arc-quiet" onClick={showNext} disabled={reveal>=clues.length-1||end}>REVEAL NEXT CLUE −100 PTS</button><span>{clues.length-reveal-1} CLUES HIDDEN</span></div>
   <form className="arc-guess-form" onSubmit={submit}><input value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Full name or surname…" disabled={end}/><button className="arc-button" disabled={!guess.trim()||end}>LOCK IN ↗</button></form>
   {end&&<div className="arc-feedback"><b>{won?"GOT THEM.": "THE PLAYER WAS "+target.name}</b><p>{won?"You identified the archive player.":"The target's recorded career was "+target.clubs.join(" → ")+ "."}</p><button className="arc-button" onClick={()=>restart(mode)}>NEXT PLAYER ↗</button></div>}
   <p className="arc-muted">Career totals and club spells reflect available archive records; they are not guaranteed complete for every player.</p>
  </Card>}
 </Frame>;
}

type CheckoutMetric="leagueGoals"|"caps";
type CheckoutDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
type CheckoutPlayer={id:string;name:string;value:number;label:string};
function FiveOhOnePage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<CheckoutDifficulty>("STANDARD");
 const [metric,setMetric]=useState<CheckoutMetric>("leagueGoals");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [remaining,setRemaining]=useState(501);const [turnStart,setTurnStart]=useState(501);
 const [turnPicks,setTurnPicks]=useState<CheckoutPlayer[]>([]);const [used,setUsed]=useState<string[]>([]);
 const [busts,setBusts]=useState(0);const [bust,setBust]=useState(false);const [finish,setFinish]=useState(false);const [runBanked,setRunBanked]=useState(false);
 const done=account.daily[utcDay()]?.["football-501"]!==undefined;
 const seed=mode==="daily"?"501:"+utcDay():"501:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>{
   const mapped=archivePlayers.map(archivePlayerToGamePlayer).map(p=>({
     id:p.archiveId,name:p.name,
     value:metric==="leagueGoals"?(p.leagueGoals??-1):(p.caps??-1),
     label:metric==="leagueGoals"?"RECORDED LEAGUE GOALS":"INTERNATIONAL CAPS",
     coverage:metric==="leagueGoals"?p.leagueGoalSeasons:(p.caps??0)
   })).filter(p=>p.value>0&&(metric!=="leagueGoals"||p.coverage>=2));
   return mapped.length>=8?mapped:(metric==="leagueGoals"?LEAGUE_GOALS.map(p=>({id:p.name,name:p.name,value:p.value,label:"PREMIER LEAGUE GOALS",coverage:1})):[]);
 },[archivePlayers,metric]);
 const maxValue=difficulty==="EASY"?300:difficulty==="STANDARD"?220:difficulty==="HARD"?130:80;
 const options=useMemo(()=>{
   const valid=pool.filter(p=>!used.includes(p.id)&&p.value<=maxValue);
   const source=valid.length>=6?valid:pool.filter(p=>!used.includes(p.id));
   return shuffle(source,hashSeed(seed+":"+remaining+":"+turnPicks.length+":"+difficulty+":"+metric)).slice(0,6);
 },[pool,used,maxValue,seed,remaining,turnPicks.length,difficulty,metric]);
 const currentVisitTotal=turnPicks.reduce((n,p)=>n+p.value,0);
 const visitEnded=turnPicks.length===3;
 const score=remaining===0?1000:Math.max(0,1000-remaining*2-busts*100);
 const pick=(p:CheckoutPlayer)=>{
   if(finish||runBanked||bust||visitEnded||used.includes(p.id))return;
   const next=remaining-p.value;
   const visitUsed=[...used,p.id];
   if(next<0){
     setUsed(visitUsed);setBusts(v=>v+1);setRemaining(turnStart);setTurnPicks([]);setBust(true);
     return;
   }
   setUsed(visitUsed);setTurnPicks(v=>[...v,p]);setRemaining(next);
   if(next===0){setFinish(true);if(mode==="daily")onDaily("football-501",Math.max(100,1000-(used.length+1)*20-busts*100));}
 };
 const nextVisit=()=>{
   if(turnPicks.length!==3||finish||runBanked)return;
   setTurnStart(remaining);setTurnPicks([]);setBust(false);
 };
 const bankRun=()=>{
   if(used.length===0||finish||runBanked)return;
   setRunBanked(true);if(mode==="daily")onDaily("football-501",score);
 };
 const reset=(newMode:Mode=mode,newDifficulty:CheckoutDifficulty=difficulty,newMetric:CheckoutMetric=metric)=>{
   setDifficulty(newDifficulty);setMetric(newMetric);setRemaining(501);setTurnStart(501);setTurnPicks([]);setUsed([]);setBusts(0);setBust(false);setFinish(false);setRunBanked(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 return <Frame account={account} game="football-501" eyebrow="THREE DARTS / ONE CHECKOUT" title="FOOTBALL 501." description="Choose player-stat darts to work down from 501. Three picks make a visit. Busting below zero wipes the visit." number="10" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="CHECKOUT BANKED." detail="Today's 501 challenge is complete. Practice is unlimited." button="PRACTICE" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  <Card className="checkout-game">
   <div className="arc-game-meta"><span>VISIT / {Math.floor(used.length/3)+1}</span><b>{difficulty} · {metric==="leagueGoals"?"LEAGUE GOALS":"INTERNATIONAL CAPS"}</b></div>
   <div className="grid-difficulty">{(["EASY","STANDARD","HARD","EXTREME"] as CheckoutDifficulty[]).map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level,metric)}>{difficultyLabel(level)}</button>)}</div>
   <div className="checkout-scoreboard">
    <div className="checkout-target"><span>REMAINING</span><strong key={remaining}>{remaining}</strong><small>{remaining===0?"CHECKOUT!":remaining<=170?"ON THE FINISH":"301 / 501 CLUBHOUSE"}</small></div>
    <div className="checkout-dartboard"><div className="dart-ring ring-one"/><div className="dart-ring ring-two"/><div className="dart-ring ring-three"/><div className="dart-bull"/><motion.div className="dart-flight" animate={{x:[-30,6,0],y:[-26,4,0],rotate:[-35,8,0],opacity:[0,1,1]}} transition={{duration:.48,repeat:Infinity,repeatDelay:1.8}}/></div>
   </div>
   <div className="checkout-turn"><div><small>THIS VISIT</small><b>{turnPicks.length} / 3 DARTS</b></div><div className="checkout-dart-slots">{[0,1,2].map(i=><div className={turnPicks[i]?"hit":""} key={i}><small>DART {i+1}</small><b>{turnPicks[i]?turnPicks[i].value:"—"}</b></div>)}</div><div className="checkout-turn-total"><small>VISIT TOTAL</small><strong>{currentVisitTotal}</strong></div></div>
   {loading&&pool.length===0?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.4,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>SCOUTING THE DARTS POOL</b><span>Collecting players with recorded statistics.</span></div>:
    <><div className="arc-game-meta"><span>CHOOSE A PLAYER AS YOUR NEXT DART</span><b>{options.length} OPTIONS</b></div>{options.length===0?<div className="arc-feedback"><b>NOT ENOUGH RECORDED CAPS</b><p>The archive does not currently contain enough distinct, source-recorded senior cap totals for this darts pool. No Premier League goals have been substituted for international caps.</p><button className="arc-quiet" onClick={retry}>RETRY PLAYER DATA</button></div>:<div className="checkout-cards">{options.map(p=><button key={p.id} disabled={turnPicks.length===3||finish||runBanked||bust} onClick={()=>pick(p)}><small>{p.name}</small><b>{p.value.toLocaleString("en-GB")}</b><i>{p.label}</i></button>)}</div>}</>}
   {bust&&<div className="arc-feedback"><b>BUST — VISIT WIPED.</b><p>Your total stays at {turnStart}. The three darts in that visit score zero.</p><button className="arc-button" onClick={()=>setBust(false)}>RESET DARTS ↗</button></div>}
   {visitEnded&&!finish&&<div className="arc-feedback"><b>VISIT COMPLETE · {currentVisitTotal} POINTS</b><p>You are now on {remaining}. Start the next visit when you're ready.</p><button className="arc-button" onClick={nextVisit}>NEXT VISIT ↗</button></div>}
   {(finish||runBanked)&&<div className="arc-feedback"><b>{remaining===0?"CHECKOUT!":"RUN BANKED."} · {score}/1000</b><p>{remaining===0?"Exactly zero — perfect finish.":"You finished "+remaining+" away from zero after "+busts+" busts."}</p><button className="arc-button" onClick={()=>reset(mode)}>ANOTHER RUN ↗</button></div>}
   <div className="arc-game-foot"><span>{used.length} PLAYERS USED · {busts} BUSTS</span><button className="arc-button" disabled={used.length===0||finish||runBanked} onClick={bankRun}>BANK SCORE ↗</button><button className="arc-quiet" onClick={()=>reset(mode)}>RESET</button></div>
   <p className="arc-muted">{metric==="leagueGoals"?"Recorded league-goal rows are incomplete for some players; only player totals with at least two recorded seasons are eligible.":"International caps are aggregated from the career archive and may be incomplete."} This is a custom player-stat darts mode, not official PDC scoring.</p>
   {error&&<div className="arc-feedback"><b>ARCHIVE FALLBACK</b><p>The player-stat archive is unavailable. The starter Premier League goal list is active.</p><button className="arc-quiet" onClick={retry}>RETRY DATABASE</button></div>}
  </Card>}
 </Frame>;
}

type LinkDifficulty="STANDARD"|"HARD"|"EXTREME";
type GeneratedLink={start:GamePlayer;end:GamePlayer;answer:GamePlayer;startClub:string;endClub:string;options:GamePlayer[]};

function buildTeammateGraph(players:GamePlayer[]){
 const byClub=new Map<string,{player:GamePlayer;start:number;end:number;club:string}[]>();
 for(const player of players){
   for(const spell of player.careerSpells){
     if(!spell.club||spell.startYear===null)continue;
     const clubKey=normalise(spell.club);
     const group=byClub.get(clubKey)??[];
     group.push({player,start:spell.startYear,end:spell.endYear??spell.startYear,club:spell.club});
     byClub.set(clubKey,group);
   }
 }
 const graph=new Map<string,Map<string,string[]>>();
 for(const group of byClub.values()){
   const unique=new Map<string,typeof group[number][]>();
   for(const entry of group){const bucket=unique.get(entry.player.archiveId)??[];bucket.push(entry);unique.set(entry.player.archiveId,bucket);}
   const rows=Array.from(unique.values());
   for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
     const a=rows[i][0],b=rows[j][0];
     const overlap=rows[i].some(one=>rows[j].some(two=>one.start<=two.end&&two.start<=one.end));
     if(!overlap)continue;
     const left=graph.get(a.player.archiveId)??new Map<string,string[]>();
     const right=graph.get(b.player.archiveId)??new Map<string,string[]>();
     const leftClubs=left.get(b.player.archiveId)??[];
     const rightClubs=right.get(a.player.archiveId)??[];
     if(!leftClubs.includes(a.club))leftClubs.push(a.club);
     if(!rightClubs.includes(a.club))rightClubs.push(a.club);
     left.set(b.player.archiveId,leftClubs);right.set(a.player.archiveId,rightClubs);
     graph.set(a.player.archiveId,left);graph.set(b.player.archiveId,right);
   }
 }
 return graph;
}
function makeLinkQuestions(players:GamePlayer[],seed:number):GeneratedLink[]{
 const graph=buildTeammateGraph(players);
 const byId=new Map(players.map(p=>[p.archiveId,p]));
 const result:GeneratedLink[]=[];
 for(const target of shuffle(players,seed)){
   if(result.length>=24)break;
   const links=graph.get(target.archiveId);if(!links||links.size<2)continue;
   const teammateIds=shuffle(Array.from(links.keys()),seed+target.archiveId.length*37);
   for(let i=0;i<teammateIds.length&&result.length<24;i++){
     for(let j=i+1;j<teammateIds.length&&result.length<24;j++){
       const startId=teammateIds[i],endId=teammateIds[j];
       const start=byId.get(startId),end=byId.get(endId);
       if(!start||!end)continue;
       const startLinks=graph.get(startId),endLinks=graph.get(endId);
       if(!startLinks||!endLinks)continue;
       const common=[...startLinks.keys()].filter(id=>endLinks.has(id)&&id!==startId&&id!==endId);
       if(common.length!==1||common[0]!==target.archiveId)continue;
       const startClub=links.get(startId)?.[0]??"";
       const endClub=links.get(endId)?.[0]??"";
       const wrong=shuffle(players.filter(p=>p.archiveId!==target.archiveId&&p.archiveId!==startId&&p.archiveId!==endId),seed+i*71+j*13).slice(0,3);
       if(wrong.length!==3)continue;
       result.push({start,end,answer:target,startClub,endClub,options:shuffle([target,...wrong],seed+i*101+j*11)});
     }
   }
 }
 return result;
}
function LinkUpPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<LinkDifficulty>("STANDARD");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [guess,setGuess]=useState("");const [tries,setTries]=useState(0);const [end,setEnd]=useState(false);const [won,setWon]=useState(false);const done=account.daily[utcDay()]?.["link-up"]!==undefined;
 const seed=mode==="daily"?"LINK:"+utcDay():"LINK:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer),[archivePlayers]);
 const questions=useMemo(()=>pool.length>=20?makeLinkQuestions(pool,hashSeed(seed)):[],[pool,seed]);
 const idx=questions.length?hashSeed(seed+":question")%questions.length:0;
 const q=questions[idx];
 const typedMode=difficulty!=="STANDARD";
 const submit=(name:string)=>{
   if(end||!q)return;
   setGuess(name);
   const correct=answerMatches(name,q.answer,pool);
   const next=tries+1;setTries(next);
   if(correct||next>= (difficulty==="EXTREME"?3:5)){
     setWon(correct);setEnd(true);
     if(mode==="daily")onDaily("link-up",correct?Math.max(100,1000-next*150):0);
   }
 };
 const reset=(newMode:Mode=mode,newDifficulty:LinkDifficulty=difficulty)=>{
   setDifficulty(newDifficulty);setGuess("");setTries(0);setEnd(false);setWon(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 return <Frame account={account} game="link-up" eyebrow="SHARED TEAM-MATES / CAREER SPELL MATCH" title="THE LINK UP." description="Two players. One missing team-mate. The answer must have a recorded club-season overlap with both endpoints." number="11" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="LINK MADE." detail="Today's shared-team-mate challenge is banked. Unlimited archive draws are open in practice." button="PRACTICE" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  loading&&pool.length===0?<div className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.4,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>CONNECTING CAREERS</b><span>Finding overlapping club seasons in the archive.</span></div>:
  !q?<Card className="arc-feedback"><b>{error?"PLAYER ARCHIVE UNAVAILABLE":"NO UNIQUE PLAYER BRIDGES FOUND IN THIS DRAW"}</b><p>{error||"This archive sample did not contain enough unambiguous shared-team-mate links. Draw again or change the difficulty."}</p><button className="arc-button" onClick={()=>{retry();reset(mode,difficulty);}}>RETRY LINK ARCHIVE ↗</button></Card>:
  <Card className="link-game">
   <div className="arc-game-meta"><span>{difficulty} · {typedMode?"TYPE THE ANSWER":"PICK THE MISSING LINK"}</span><b>{(difficulty==="EXTREME"?3:5)-tries} GUESSES LEFT</b></div>
   <div className="link-bridge">
    <div><small>START PLAYER</small><strong>{q.start.name}</strong><span className="link-club-evidence"><ClubBadge name={q.startClub} size={22}/>{q.startClub}</span></div>
    <i>↔</i>
    <div><small>END PLAYER</small><strong>{q.end.name}</strong><span className="link-club-evidence"><ClubBadge name={q.endClub} size={22}/>{q.endClub}</span></div>
   </div>
   <div className="link-evidence"><span>THE LINK MUST HAVE OVERLAPPING SPELLS AT BOTH CLUBS.</span><b>ARCHIVE WINDOW / {q.startClub} + {q.endClub}</b></div>
   {!end?(typedMode?<form className="arc-guess-form" onSubmit={e=>{e.preventDefault();submit(guess);}}><input value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Full name or surname…"/><button className="arc-button" disabled={!guess.trim()}>CONNECT ↗</button></form>:
    <div className="missing-options">{q.options.map(p=><button key={p.archiveId} onClick={()=>submit(p.name)}>{p.name}</button>)}</div>):
    <div className="arc-feedback"><b>{won?"BRIDGE FOUND.":"THE ARCHIVE LINK WAS "+q.answer.name.toUpperCase()+"."}</b><p>{q.answer.name} has recorded overlapping career spells with {q.start.name} at {q.startClub}, and with {q.end.name} at {q.endClub}. These are archive career-year overlaps, not minute-level appearance proof.</p><button className="arc-button" onClick={()=>reset(mode)}>NEXT LINK ↗</button></div>}
   <p className="arc-muted">This unique-answer test is within the current archive draw. The underlying careers dataset is incomplete and unverified, so not every real-world teammate relationship will be represented.</p>
  </Card>}
 </Frame>;
}

type MissingDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
const MISSING_LEVELS:MissingDifficulty[]=["EASY","STANDARD","HARD","EXTREME"];
function MissingXIPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<MissingDifficulty>("STANDARD");
 const [data,setData]=useState<Awaited<ReturnType<typeof getWorldCupLineups>>|null>(null);
 const [loadError,setLoadError]=useState("");const [attempts,setAttempts]=useState(0);const [end,setEnd]=useState(false);const [won,setWon]=useState(false);
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const done=account.daily[utcDay()]?.["missing-xi"]!==undefined;
 const seed=mode==="daily"?"MISSING-XI:"+utcDay()+":"+difficulty:"MISSING-XI:PRACTICE:"+practiceSeed+":"+difficulty;
 useEffect(()=>{let live=true;getWorldCupLineups().then(v=>{if(live)setData(v);}).catch(e=>{if(live)setLoadError(e instanceof Error?e.message:"World Cup line-ups unavailable.");});return()=>{live=false;};},[]);
 const lineups=useMemo(()=>data?.matches.filter(m=>m.starters.length===11&&m.year>=1982&&m.year<=2022)??[],[data]);
 const match=useMemo(()=>lineups.length?lineups[hashSeed(seed+":match")%lineups.length]:null,[lineups,seed]);
 const missingIndex=match?hashSeed(seed+":missing")%11:0;
 const missingPlayer=match?.starters[missingIndex]??"";
 const allNames=useMemo(()=>[...new Set(lineups.flatMap(m=>m.starters))],[lineups]);
 const optionCount=difficulty==="EASY"?4:difficulty==="STANDARD"?4:difficulty==="HARD"?6:8;
 const options=useMemo(()=>{
   if(!missingPlayer)return [];
   const decoys=shuffle(allNames.filter(name=>!match?.starters.includes(name)),hashSeed(seed+":decoys")).slice(0,optionCount-1);
   return shuffle([missingPlayer,...decoys],hashSeed(seed+":answers"));
 },[missingPlayer,allNames,match,seed,optionCount]);
 const rows=match?[[0],[1,2,3,4],[5,6,7],[8,9,10]].map(indexes=>indexes.map(i=>({name:match.starters[i],index:i}))):[];
 const choose=(value:string)=>{
   if(end||!match)return;const next=attempts+1;setAttempts(next);
   if(normalise(value)===normalise(missingPlayer)){setWon(true);setEnd(true);if(mode==="daily")onDaily("missing-xi",Math.max(150,1000-(next-1)*220));}
   else if(next>=3){setWon(false);setEnd(true);if(mode==="daily")onDaily("missing-xi",0);}
 };
 const reset=(newMode:Mode=mode,newDifficulty:MissingDifficulty=difficulty)=>{
   setDifficulty(newDifficulty);setAttempts(0);setEnd(false);setWon(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 return <Frame account={account} game="missing-xi" eyebrow="HISTORIC STARTING XI / ONE NAME REMOVED" title="MISSING XI." description="A real World Cup starting line-up from 1982–2022. Ten names remain on the pitch. Find the missing starter." number="12" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="LINE-UP COMPLETE." detail="Today's starting XI has been solved. Unlimited random World Cup practice is open." button="PRACTICE XI" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  loadError?<Card className="arc-feedback"><b>WORLD CUP DATA UNAVAILABLE</b><p>{loadError}</p><button className="arc-button" onClick={()=>{setLoadError("");getWorldCupLineups().then(setData).catch(e=>setLoadError(String(e)));}}>RETRY LINE-UPS ↗</button></Card>:
  !match?<Card className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>OPENING THE WORLD CUP ARCHIVE</b><span>LOADING MATCHES AND STARTING ELEVENS…</span></Card>:
  <Card className="missing-game">
   <div className="arc-game-meta"><span>FIFA WORLD CUP · {match.year}</span><b>{3-attempts} ATTEMPTS LEFT</b></div>
   <div className="grid-difficulty">{MISSING_LEVELS.map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level)}>{difficultyLabel(level)}</button>)}</div>
   <div className="missing-matchline"><div><small>ROUND</small><strong>{match.round||"MATCH"}</strong></div><div><small>OPPONENT</small><strong>{match.opponent}</strong></div><div><small>DATE</small><strong>{match.date}</strong></div><div><small>TEAM</small><strong>??????</strong></div></div>
   <div className="missing-formation-pitch">
    <div className="missing-pitch-markings"><i/><i/><i/><i/></div>
    {rows.map((row,rowIndex)=><div className={"formation-row "+["keeper","defence","midfield","forwards"][rowIndex]} key={rowIndex}>
      {row.map(({name,index})=>{
        const missing=index===missingIndex;
        return <motion.div className={"formation-player "+(missing?"missing-player-slot":"")} key={index} layout initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:index*.018}}>
          <div className="formation-shirt"><b>{missing?"??":String(index+1).padStart(2,"0")}</b></div>
          <div className="formation-club"><small>{missing?end?missingPlayer:"MISSING PLAYER":name}</small></div>
        </motion.div>;
      })}
    </div>)}
    <div className="formation-caption"><span>STARTING XI / 10 NAMES SHOWN</span><span>SCHEMATIC PITCH LAYOUT</span></div>
   </div>
   <p className="arc-muted">The source supplies the starting eleven but not reliable positional coordinates. The pitch is a visual arrangement, not a claim about the historical formation.</p>
   {!end?<><div className="missing-options">{options.map(name=><button key={name} onClick={()=>choose(name)}>{name}<i>↗</i></button>)}</div><div className="arc-game-foot"><span>{difficulty} · {optionCount} CHOICES</span><span>{lineups.length.toLocaleString("en-GB")} LINE-UP RECORDS</span></div></>:
    <div className="arc-feedback"><b>{won?"YOU FOUND THE MISSING PLAYER.":"THE MISSING PLAYER WAS "+missingPlayer.toUpperCase()+"."}</b><p>{missingPlayer} started for {match.team} against {match.opponent} in the {match.year} World Cup {match.round}.</p><button className="arc-button" onClick={()=>reset(mode)}>NEXT LINE-UP ↗</button></div>}
  </Card>}
 </Frame>;
}

function strandsTheme(label:string){
 const curated=STRANDS_THEME_LIBRARY.find(theme=>theme.label===label);
 if(curated)return curated.label;
 const nationNames:Record<string,string>={BRA:"Brazil",ARG:"Argentina",ENG:"England",FRA:"France",ESP:"Spain",GER:"Germany",ITA:"Italy",POR:"Portugal",NED:"Netherlands",URU:"Uruguay",BEL:"Belgium",CRO:"Croatia"};
 if(label.startsWith("NATIONALITY / ")){
   const raw=label.slice("NATIONALITY / ".length);
   const nation=nationNames[raw.toUpperCase()]??raw;
   return nation.toUpperCase()+" INTERNATIONALS";
 }
 if(label.startsWith("CLUB / "))return label.slice(7).toUpperCase()+" CONNECTIONS";
 if(label.startsWith("POSITION / ")){const positions:Record<string,string>={GK:"GOALKEEPERS",DEF:"DEFENDERS",MID:"MIDFIELDERS",FWD:"FORWARDS"};return positions[label.slice(11)]??label.slice(11).toUpperCase();}
 if(label.startsWith("LEAGUE / "))return label.slice(9).toUpperCase()+" PLAYERS";
 return "FOOTBALLER CONNECTIONS";
}
function makeDynamicStrandsPack(players:GamePlayer[],seed:number,difficulty:"EASY"|"MEDIUM"|"HARD"|"EXTREME"="MEDIUM"):typeof STRANDS_PACKS[number]|null{
 const groups:{label:string;members:GamePlayer[]}[]=[];
 const addGroup=(label:string,items:GamePlayer[])=>{
   const unique=[...new Map(items.map(p=>[p.archiveId,p])).values()];
   if(unique.length>=10)groups.push({label,members:unique});
 };
 const byClub=new Map<string,{label:string;members:GamePlayer[]}>();
 const byNation=new Map<string,{label:string;members:GamePlayer[]}>();
 const byPosition=new Map<string,{label:string;members:GamePlayer[]}>();
 const byLeague=new Map<string,{label:string;members:GamePlayer[]}>();
 for(const p of players){
   for(const club of p.clubs){
     const key=normalise(club);if(!key)continue;
     const group=byClub.get(key)??{label:club,members:[]};group.members.push(p);byClub.set(key,group);
   }
   if(p.nationality&&p.nationality!=="Unlisted"){
     const key=normalise(p.nationality);const group=byNation.get(key)??{label:p.nationality,members:[]};
     group.members.push(p);byNation.set(key,group);
   }
   if(p.position){const group=byPosition.get(p.position)??{label:p.position,members:[]};group.members.push(p);byPosition.set(p.position,group);}
   if(p.league&&p.league!=="Unlisted"){const key=normalise(p.league);const group=byLeague.get(key)??{label:p.league,members:[]};group.members.push(p);byLeague.set(key,group);}
 }
 for(const group of byClub.values())addGroup("CLUB / "+group.label,group.members);
 for(const group of byNation.values())addGroup("NATIONALITY / "+group.label,group.members);
 for(const group of byPosition.values())addGroup("POSITION / "+group.label,group.members);
 for(const group of byLeague.values())addGroup("LEAGUE / "+group.label,group.members);
 const premierLeagueClubs=new Set(["Arsenal","Aston Villa","Bournemouth","Brentford","Brighton","Burnley","Chelsea","Crystal Palace","Everton","Fulham","Leeds United","Leicester City","Liverpool","Manchester City","Manchester United","Newcastle United","Nottingham Forest","Southampton","Tottenham","West Ham","Wolverhampton Wanderers","Sunderland","Ipswich Town","Norwich City","Watford","Stoke City","West Bromwich Albion","Swansea City","Cardiff City","Hull City","Middlesbrough","Blackburn Rovers","Bolton Wanderers"]);
 const hasPLSpell=(p:GamePlayer)=>p.clubs.some(club=>premierLeagueClubs.has(club));
 const curatedGroups=[
   ["pl-strikers",players.filter(p=>p.position==="FWD"&&hasPLSpell(p))],
   ["midfield-present",players.filter(p=>p.position==="MID"&&p.active)],
   ["midfield-past",players.filter(p=>p.position==="MID"&&!p.active)],
   ["pl-defenders",players.filter(p=>p.position==="DEF"&&hasPLSpell(p))],
   ["goalkeepers",players.filter(p=>p.position==="GK")],
   ["english-icons",players.filter(p=>p.nationality==="England")],
   ["european-icons",players.filter(p=>["England","France","Spain","Italy","Germany","Portugal","Netherlands","Belgium"].includes(p.nationality))],
   ["liverpool-icons",players.filter(p=>p.clubs.includes("Liverpool"))],
   ["arsenal-icons",players.filter(p=>p.clubs.includes("Arsenal"))],
   ["manchester-icons",players.filter(p=>p.clubs.includes("Manchester United")||p.clubs.includes("Manchester City"))],
   ["chelsea-icons",players.filter(p=>p.clubs.includes("Chelsea"))],
   ["world-stars",players.filter(p=>p.nationality&&p.nationality!=="Unlisted")]
 ] as const;
 for(const [id,members] of curatedGroups){const theme=STRANDS_THEME_LIBRARY.find(item=>item.id===id);if(theme)addGroup(theme.label,[...members]);}
 const orderedGroups=shuffle(groups,seed);
 for(let groupIndex=0;groupIndex<orderedGroups.length;groupIndex++){
   const group=orderedGroups[groupIndex];
   const familiarity=(p:GamePlayer)=>{const bigClubs=["Liverpool","Manchester United","Manchester City","Arsenal","Chelsea","Tottenham","Barcelona","Real Madrid","Bayern Munich","Juventus","AC Milan","Inter"];return (p.clubs.some(c=>bigClubs.includes(c))?2:0)+(p.nationality==="England"?1:0)+(p.active?1:0)+(p.clubs.length>=4?1:0);};
   const rankedMembers=[...group.members].sort((a,b)=>{
     const familiarityDelta=difficulty==="EASY"?familiarity(b)-familiarity(a):difficulty==="MEDIUM"?0:familiarity(a)-familiarity(b);
     const experienceDelta=difficulty==="EXTREME"?((a.careerApps??0)-(b.careerApps??0)):0;
     return familiarityDelta||experienceDelta||hashSeed(a.archiveId+seed)-hashSeed(b.archiveId+seed);
   });
   const orderedMembers=rankedMembers;
   for(const anchor of orderedMembers){
     const spangram=anchor.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z]/g,"");
     if(spangram.length!==13&&spangram.length!==14)continue;
     const target=48-spangram.length;
     const anchorSurname=anchor.surname.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z]/g,"");
     const candidates=[...new Set(orderedMembers.filter(p=>p.archiveId!==anchor.archiveId)
       .map(p=>p.surname.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z]/g,""))
       .filter(word=>word.length>=3&&word.length<=7&&word!==anchorSurname))];
     if(candidates.length<8)continue;
     const dp:Map<number,string[]>[]=Array.from({length:9},()=>new Map<number,string[]>());
     dp[0].set(0,[]);
     for(const word of candidates){
       for(let count=7;count>=0;count--){
         for(const [sum,chosen] of Array.from(dp[count].entries())){
           const next=sum+word.length;
           if(next>target||dp[count+1].has(next))continue;
           dp[count+1].set(next,[...chosen,word]);
         }
       }
     }
     const words=dp[8].get(target);
     if(words&&new Set(words).size===8)return {spangram,words,theme:strandsTheme(group.label)};
   }
 }
 return null;
}

function makeStrandsBoard(pack:typeof STRANDS_PACKS[number],seed:number){
 const baseCells=Array(48).fill("");const basePaths:number[][]=[];
 // Six columns × eight rows. The spangram runs from the top edge to the bottom edge.
 const baseSpine=[0,6,12,18,24,30,36,42,43,44,45,46,47];
 const spine=pack.spangram.length===14?[1,...baseSpine]:baseSpine;
 const spineSet=new Set(spine);const rest:number[]=[];
 // The remaining 35/34 cells form a connected 7×5 serpentine route.
 for(let r=0;r<7;r++){
   const cols=Array.from({length:6},(_,i)=>i);
   if(r%2)cols.reverse();
   for(const c of cols){const cell=r*6+c;if(!spineSet.has(cell))rest.push(cell);}
 }
 const words=[pack.spangram,...pack.words];let at=0;
 words.forEach((word,wi)=>{
   const path=wi===0?spine:rest.slice(at,at+word.length);
   if(wi>0)at+=word.length;
   if(path.length!==word.length)throw new Error("This Strands pack does not fit the 6 × 8 board.");
   basePaths.push(path);word.split("").forEach((letter,i)=>{baseCells[path[i]]=letter;});
 });
 if(baseCells.some(letter=>!letter))throw new Error("A Strands board has an empty letter cell.");
 const flipX=(seed&1)===1,flipY=(Math.floor(seed/2)&1)===1;
 const mapCell=(cell:number)=>{
   let row=Math.floor(cell/6),col=cell%6;
   if(flipX)col=5-col;if(flipY)row=7-row;
   return row*6+col;
 };
 const cells=Array(48).fill("");const paths=basePaths.map(path=>path.map(mapCell));
 paths.forEach((path,wi)=>path.forEach((cell,i)=>{cells[cell]=words[wi][i];}));
 return {cells,paths,words,spangram:pack.spangram};
}
function StrandsPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [boardNo,setBoardNo]=useState(0);const [selected,setSelected]=useState<number[]>([]);const [strandsDifficulty,setStrandsDifficulty]=useState<"EASY"|"MEDIUM"|"HARD"|"EXTREME">("MEDIUM");
 const pathRef=useRef<number[]>([]);const [dragging,setDragging]=useState(false);const pointerIdRef=useRef<number|null>(null);const suppressClickRef=useRef(false);
 const [found,setFound]=useState<number[]>([]);const [bonusWords,setBonusWords]=useState<string[]>([]);const [earnedHints,setEarnedHints]=useState(0);const [usedHints,setUsedHints]=useState<number[]>([]);const [collection,setCollection]=useState<string[]>(()=>{try{const saved=JSON.parse(localStorage.getItem(STRANDS_COLLECTION_KEY)||"[]");return Array.isArray(saved)?saved.filter((x):x is string=>typeof x==="string"):[];}catch{return [];}});const [wrong,setWrong]=useState(0);const [nudges,setNudges]=useState(0);const [hintText,setHintText]=useState("");const [hintCell,setHintCell]=useState<number|null>(null);
 const [finished,setFinished]=useState(false);const [notice,setNotice]=useState("");const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));const done=account.daily[utcDay()]?.strands!==undefined;
 useEffect(()=>{try{localStorage.setItem(STRANDS_COLLECTION_KEY,JSON.stringify(collection));}catch{/* collection remains available for this session */}},[collection]);
 const seed=mode==="daily"?"STRANDS:"+utcDay()+":"+boardNo:"STRANDS:PRACTICE:"+practiceSeed+":"+boardNo;
 const boardSeed=hashSeed(seed);
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const pool=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer),[archivePlayers]);
 const dynamicPack=useMemo(()=>pool.length>=30?makeDynamicStrandsPack(pool,boardSeed,strandsDifficulty):null,[pool,boardSeed,strandsDifficulty]);
 const staticOrder=useMemo(()=>shuffle(STRANDS_PACKS,hashSeed("STRANDS:"+utcDay())),[]);
 const staticPack=mode==="daily"?staticOrder[boardNo%staticOrder.length]:STRANDS_PACKS[boardSeed%STRANDS_PACKS.length];
 const pack=dynamicPack??{...staticPack,theme:"FOOTBALLER SURNAME MIX"};
 const board=useMemo(()=>makeStrandsBoard(pack,boardSeed),[pack,boardSeed]);
 const solved=(index:number)=>found.includes(index);
 const isBlocked=(cell:number)=>board.paths.some((path,idx)=>solved(idx)&&path.includes(cell));
 const extendPath=(cell:number)=>{
   if(finished||isBlocked(cell))return;
   const path=pathRef.current;const existing=path.indexOf(cell);
   if(existing>=0){const clipped=path.slice(0,existing+1);pathRef.current=clipped;setSelected(clipped);return;}
   const last=path[path.length-1];if(last===undefined)return;
   const r=Math.floor(last/6),c=last%6,rr=Math.floor(cell/6),cc=cell%6;
   if(Math.max(Math.abs(r-rr),Math.abs(c-cc))!==1)return;
   const next=[...path,cell];pathRef.current=next;setSelected(next);
 };
 const submitPath=(path:number[])=>{
   if(path.length<2)return;
   const word=path.map(cell=>board.cells[cell]).join("");
   const foundIndex=board.words.findIndex((w,idx)=>!solved(idx)&&(w===word||w.split("").reverse().join("")===word));
   pathRef.current=[];setSelected([]);
   if(foundIndex>=0){
     const next=[...found,foundIndex];setFound(next);setCollection(prev=>prev.includes(board.words[foundIndex])?prev:[...prev,board.words[foundIndex]]);setNotice(foundIndex===0?"GAME WINNER! BEAUTIFULLY PLAYED.":"NAME FOUND. KEEP GOING.");
     setHintCell(null);setHintText("");
     if(next.length===9){setFinished(true);if(mode==="daily"&&boardNo===9)onDaily("strands",Math.max(0,1000-nudges*80-wrong*15));}
   }else if(isStrandsBonusWord(word,pool,board.words)){
     const bonusKey=word.toUpperCase();
     if(bonusWords.includes(bonusKey)){setNotice("BONUS WORD ALREADY FOUND. TRY ANOTHER.");}
     else{const nextBonus=[...bonusWords,bonusKey];setBonusWords(nextBonus);const reward=Math.min(3,Math.floor(nextBonus.length/3));if(reward>earnedHints){setEarnedHints(reward);setNotice("BONUS WORD! SCOUT HINT "+reward+" UNLOCKED.");}else setNotice("BONUS WORD FOUND · "+(nextBonus.length%3||3)+"/3 TOWARDS YOUR NEXT HINT.");}
   }else{setWrong(v=>v+1);setNotice("NOT QUITE. TRY A DIFFERENT LETTER PATH.");}
 };
 const startPointer=(event:React.PointerEvent<HTMLDivElement>)=>{
   const tile=(event.target as HTMLElement).closest<HTMLButtonElement>("[data-strands-cell]");
   if(!tile||finished)return;
   const cell=Number(tile.dataset.strandsCell);if(!Number.isInteger(cell)||isBlocked(cell))return;
   // Once a tap path exists, let subsequent taps extend it instead of restarting
   // the gesture; drag selection remains available from an empty path.
   if(pathRef.current.length>0&&!dragging)return;
   event.preventDefault();pointerIdRef.current=event.pointerId;suppressClickRef.current=false;
   pathRef.current=[cell];setSelected([cell]);setDragging(true);setNotice("");
   try{event.currentTarget.setPointerCapture(event.pointerId);}catch{}
 };
 const movePointer=(event:React.PointerEvent<HTMLDivElement>)=>{
   if(!dragging||pointerIdRef.current!==event.pointerId)return;
   event.preventDefault();
   const under=document.elementFromPoint(event.clientX,event.clientY);
   const tile=under?.closest<HTMLButtonElement>("[data-strands-cell]");
   if(tile){const cell=Number(tile.dataset.strandsCell);if(Number.isInteger(cell))extendPath(cell);}
 };
 const endPointer=(event:React.PointerEvent<HTMLDivElement>)=>{
   if(pointerIdRef.current!==event.pointerId)return;
   pointerIdRef.current=null;setDragging(false);
   try{if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}catch{}
   const path=[...pathRef.current];
   if(path.length>1){suppressClickRef.current=true;submitPath(path);}
 };
 const tapCell=(cell:number)=>{
   if(suppressClickRef.current){suppressClickRef.current=false;return;}
   if(dragging||finished||isBlocked(cell))return;
   setNotice("");
   if(pathRef.current.length===0){pathRef.current=[cell];setSelected([cell]);return;}
   extendPath(cell);
 };
 const cancelPath=()=>{
   pathRef.current=[];pointerIdRef.current=null;setSelected([]);setDragging(false);suppressClickRef.current=false;
 };
 const nextBoard=()=>{
   setBoardNo(v=>v+1);pathRef.current=[];pointerIdRef.current=null;setSelected([]);setFound([]);setBonusWords([]);setEarnedHints(0);setUsedHints([]);setWrong(0);setNudges(0);setHintText("");setHintCell(null);setNotice("");setDragging(false);setFinished(false);
 };
 const hint=(tier:StrandsHintTier)=>{
   if(tier>earnedHints||usedHints.includes(tier)||currentDone)return;
   const index=board.words.findIndex((_word,i)=>i>0&&!solved(i));if(index<0)return;
   const word=board.words[index];setNudges(v=>v+1);setUsedHints(v=>[...v,tier]);
   if(tier===1){
     const cell=board.paths[index][0];setHintCell(cell);
     setHintText("Starting letter: "+word[0]+". The highlighted circle is the first letter of the surname. Follow touching letters to spell the rest.");
   }else if(tier===2){
     setHintCell(null);setHintText(strandsScoutHint(word,pool,1));
   }else{
     setHintCell(null);setHintText(strandsScoutHint(word,pool,2));
   }
 };
 const currentDone=found.length===9;
 return <Frame account={account} game="strands" eyebrow="6 COLUMNS × 8 ROWS / 10 BOARDS" title="FOOTBALL STRANDS." description="Find footballer surnames only — no first names needed. Trace eight names through touching letters, then find the GAME WINNER route." number="13" mode={mode} setMode={m=>{setMode(m);setBoardNo(0);if(m==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));pathRef.current=[];pointerIdRef.current=null;setSelected([]);setFound([]);setBonusWords([]);setEarnedHints(0);setUsedHints([]);setWrong(0);setNudges(0);setHintText("");setHintCell(null);setNotice("");setDragging(false);setFinished(false);}}>
 {done&&mode==="daily"?<Success title="TEN BOARDS CLEARED." detail="Your ten-puzzle Strands run is complete. Unlimited archive-generated practice is open." button="PRACTICE STRANDS" onAgain={()=>{setMode("practice");setPracticeSeed(String(Math.floor(Math.random()*1e12)));nextBoard();}}/>:
  <Card className="strands-game">
   <div className="strands-topline"><span>DAILY FOOTBALL PUZZLE</span><b>{mode==="daily"?"TODAY'S CHALLENGE":"UNLIMITED PRACTICE"}</b></div>
   <div className="strands-title-row"><div><small>FOOTBALL STRANDS</small><h2>FIND THE NAMES.</h2></div><div className="strands-round"><small>PUZZLE</small><b>{String(boardNo+1).padStart(2,"0")}<i>/10</i></b></div></div>
   <div className="strands-progress-head"><b>DAILY RUN</b><span>{boardNo+1} OF 10 BOARDS</span></div>
   <div className="strands-progress">{Array.from({length:10},(_,i)=><span key={i} className={i<boardNo?"complete":i===boardNo?"current":""}/>)}</div>
   <div className="arc-game-meta"><span>BOARD {String(boardNo+1).padStart(2,"0")}</span><b>{found.length}/9 ANSWERS FOUND</b></div>
   <div className="strands-difficulty" aria-label="Puzzle difficulty">{(["EASY","MEDIUM","HARD","EXTREME"] as const).map(level=><button key={level} className={strandsDifficulty===level?"active":""} onClick={()=>{setStrandsDifficulty(level);setBoardNo(0);pathRef.current=[];setSelected([]);setDragging(false);setFound([]);setBonusWords([]);setEarnedHints(0);setUsedHints([]);setWrong(0);setNudges(0);setHintText("");setHintCell(null);setNotice("");setFinished(false);}}>{level}</button>)}</div>
   <div className="strands-theme"><small>THE FOOTBALL CONNECTION / {strandsDifficulty} FILE</small><strong>{pack.theme}</strong><span>{dynamicPack?"A themed group drawn from the verified player archive. Difficulty prioritises more familiar or more specialist career profiles.":"Curated footballer-name practice board. Player-group themes load when the archive is available."}</span></div>
   {loading&&pool.length===0&&<div className="strands-pool-note">LOADING FOOTBALLER ARCHIVE…</div>}
   <div className={"strands-grid "+(dragging?"is-dragging":"")} onPointerDown={startPointer} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={cancelPath} onContextMenu={e=>e.preventDefault()}>
    <svg className="strands-trail" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden="true">
     {found.map(idx=><motion.polyline key={"found-path-"+idx} className={idx===0?"strands-found-trail game-winner-trail":"strands-found-trail"} points={board.paths[idx].map(cell=>{const row=Math.floor(cell/6),col=cell%6;return ((col+.5)/6*600)+","+((row+.5)/8*800);}).join(" ")} fill="none" stroke={idx===0?"#C6ED72":"#28B9A5"} strokeWidth={idx===0?19:16} strokeLinecap="round" strokeLinejoin="round" initial={{pathLength:0,opacity:.5}} animate={{pathLength:1,opacity:1}} transition={{duration:idx===0?.95:.55,ease:"easeInOut"}}/> )}
     {selected.length>1&&<polyline className="strands-selected-trail" points={selected.map(cell=>{const row=Math.floor(cell/6),col=cell%6;return ((col+.5)/6*600)+","+((row+.5)/8*800);}).join(" ")} fill="none" stroke="#FF765E" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round"/>}
    </svg>
    {board.cells.map((letter,i)=>{
      const foundWord=found.findIndex(idx=>board.paths[idx].includes(i));const pathIndex=selected.indexOf(i);
      return <motion.button type="button" key={i} data-strands-cell={i} layout onClick={()=>tapCell(i)}
        className={"strands-tile "+(pathIndex>=0?"selected ":"")+(hintCell===i?"hint-cell ":"")+(foundWord>=0?(foundWord===0?"game-winner":"found"):"")}
        animate={{scale:pathIndex>=0?1.08:1}} transition={{type:"spring",stiffness:430,damping:26}}
        aria-label={"Row "+(Math.floor(i/6)+1)+", column "+(i%6+1)+", letter "+letter}>{letter}</motion.button>;
    })}
   </div>
   <div className="strands-grid-help">{dragging?"KEEP MOVING · RELEASE TO SUBMIT":selected.length>0?"SURNAMES ONLY · TAP THE NEXT TOUCHING LETTER":"SURNAMES ONLY · DRAG OR TAP TOUCHING LETTERS"}</div>
   <div className="strands-actions">
    <button className="strands-control secondary" onClick={cancelPath}>CLEAR</button>
    <button className="strands-control primary" onClick={()=>hint(1)} disabled={earnedHints<1||usedHints.includes(1)||currentDone}>START LETTER <small>{usedHints.includes(1)?"USED":earnedHints>=1?"READY":"3 WORDS"}</small></button>
    {selected.length>1&&!dragging?<button className="strands-control confirm" onClick={()=>submitPath([...pathRef.current])}>CHECK PATH</button>:<button className="strands-control secondary" onClick={nextBoard}>SKIP BOARD ↗</button>}
   </div>
   {notice&&<div className={"strands-feedback "+(notice.startsWith("NOT")?"wrong":"")}>{notice}<button onClick={()=>setNotice("")}>×</button></div>}
   {<div className="strands-scout-report"><div className="strands-scout-head"><b>THE SCOUT REPORT</b><span>{bonusWords.length} BONUS WORDS · {earnedHints}/3 HINTS EARNED</span></div><div className="strands-scout-hints"><button disabled={earnedHints<1||usedHints.includes(1)||currentDone} onClick={()=>hint(1)}><b>01 / START LETTER</b><span>{usedHints.includes(1)?"UNLOCKED · USED":earnedHints>=1?"REVEAL THE FIRST LETTER":"FIND 3 BONUS WORDS"}</span></button><button disabled={earnedHints<2||usedHints.includes(2)||currentDone} onClick={()=>hint(2)}><b>02 / PLAYER PROFILE</b><span>{usedHints.includes(2)?"UNLOCKED · USED":earnedHints>=2?"REVEAL POSITION & NATIONALITY":"FIND 6 BONUS WORDS"}</span></button><button disabled={earnedHints<3||usedHints.includes(3)||currentDone} onClick={()=>hint(3)}><b>03 / CAREER TRAIL</b><span>{usedHints.includes(3)?"UNLOCKED · USED":earnedHints>=3?"REVEAL CLUB CAREER":"FIND 9 BONUS WORDS"}</span></button></div>{hintText&&<div className="strands-hint"><b>SCOUT'S NOTE</b><span>{hintText}</span></div>}</div>}
   {currentDone&&<div className="strands-complete"><small>BOARD {boardNo+1} COMPLETE</small><strong>{board.spangram}</strong><p>{boardNo===9?"TEN-BOARD RUN COMPLETE.":"Every answer found. Ready for the next puzzle?"}</p><button className="strands-control primary" onClick={boardNo===9?()=>{setFinished(true);if(mode==="daily")onDaily("strands",Math.max(0,1000-nudges*80-wrong*15));}:nextBoard}>{boardNo===9?"FINISH DAILY RUN":"NEXT PUZZLE ↗"}</button></div>}
   <div className="strands-found-panel"><div className="strands-found-heading"><b>MATCHDAY COLLECTION</b><span>{collection.length} DISCOVERED</span></div><div className="strands-found-list">{collection.length?collection.map(name=><motion.span layout initial={{opacity:0,y:8,scale:.92}} animate={{opacity:1,y:0,scale:1}} key={name} className={name===board.spangram?"game-winner-tag":""}>{name===board.spangram?"✦ ":"✓ "}{name}</motion.span>):<small>Your footballer collection fills as you solve each board.</small>}</div></div>
   <div className="strands-legend"><span><i className="teal"/> FOUND NAME</span><span><i className="volt"/> GAME WINNER</span></div>
   {error&&<div className="arc-feedback"><b>PLAYER ARCHIVE UNAVAILABLE</b><p>Curated football puzzles remain playable. Retry the archive to unlock more player-group themes.</p><button className="arc-quiet" onClick={retry}>RETRY ARCHIVE</button></div>}
  </Card>}
 </Frame>;
}

type QuizDifficulty=QuizTier;
const QUIZ_LEVELS:QuizDifficulty[]=["EASY","MEDIUM","HARD","EXTREME"];
const QUIZ_TIME:Record<QuizDifficulty,number>={EASY:10,MEDIUM:15,HARD:25,EXTREME:30};
const QUIZ_POINTS:Record<QuizDifficulty,number>={EASY:100,MEDIUM:150,HARD:200,EXTREME:300};
function makeTimedQuiz(bank:QuestionBank,difficulty:QuizDifficulty,seed:number,count=15):QuizQuestion[]{
 return makeQuestionRound(bank,difficulty,seed,count);
}
function makeDailyTimedQuiz(bank:QuestionBank,seed:number):QuizQuestion[]{
 const selected:QuizQuestion[]=[];
 const usedPlayers=new Set<string>();
 const plan:{tier:QuizDifficulty;english:number;international:number}[]=[
  {tier:"EASY",english:4,international:1},
  {tier:"MEDIUM",english:4,international:1},
  {tier:"HARD",english:4,international:1},
  {tier:"EXTREME",english:1,international:1}
 ];
 const pick=(tier:QuizDifficulty,region:"ENGLISH"|"INTERNATIONAL",format:"STANDARD"|"ODD_ONE_OUT",count:number,salt:number)=>{
  const pool=format==="ODD_ONE_OUT"?bank.tiers[tier]:[...bank.tiers[tier],...(bank.competitions?.[tier]??[])];
  const candidates=shuffle(pool.filter(question=>question.region===region&&
    (question.format??"STANDARD")===format),seed+salt);
  const chosen:QuizQuestion[]=[];
  for(const question of candidates){
   const participants=question.participantIds?.length?question.participantIds:question.playerIds?.length?question.playerIds:[question.playerId];
   if(participants.some(id=>usedPlayers.has(id)))continue;
   chosen.push(question);participants.forEach(id=>usedPlayers.add(id));
   if(chosen.length===count)break;
  }
  return chosen;
 };
 plan.forEach((slot,tierIndex)=>{
  const oddRegion=tierIndex%2===0?"ENGLISH":"INTERNATIONAL";
  const regionCounts={ENGLISH:slot.english,INTERNATIONAL:slot.international};
  const odd=pick(slot.tier,oddRegion, "ODD_ONE_OUT",1,1000+tierIndex);
  if(odd.length!==1)return;
  selected.push(...odd);
  for(const region of ["ENGLISH","INTERNATIONAL"] as const){
   const standardNeeded=regionCounts[region]-(region===oddRegion?1:0);
   if(standardNeeded<=0)continue;
   const standard=pick(slot.tier,region,"STANDARD",standardNeeded,2000+tierIndex+(region==="ENGLISH"?31:47));
   selected.push(...standard);
  }
 });
 if(selected.length!==17)return [];
 return shuffle(selected,seed+307);
}
function QuickQuizPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();const [difficulty,setDifficulty]=useState<QuizDifficulty>("EASY");
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [index,setIndex]=useState(0);const [chosen,setChosen]=useState("");const [locked,setLocked]=useState(false);
 const [score,setScore]=useState(0);const [seconds,setSeconds]=useState(10);const [typed,setTyped]=useState("");const [typingDone,setTypingDone]=useState(false);const [finished,setFinished]=useState(false);
 const [responses,setResponses]=useState<{id:string;question:string;answer:string;selected:string;explanation:string;source:string;correct:boolean;timedOut:boolean}[]>([]);
 const done=account.daily[utcDay()]?.["timed-quiz"]!==undefined;
 const seed=mode==="daily"?"QUIZ:"+utcDay():"QUIZ:PRACTICE:"+practiceSeed+":"+difficulty;
 const {bank,loading,error,retry}=useQuestionBank();
 const questions=useMemo(()=>bank?(mode==="daily"?makeDailyTimedQuiz(bank,hashSeed(seed)):makeTimedQuiz(bank,difficulty,hashSeed(seed),15)):[],[bank,mode,difficulty,seed]);
 const question=questions[index];
 const activeTier=question?.tier??difficulty;
 const questionSeconds=QUIZ_TIME[activeTier];
 const progress=question?typed.length/question.question.length:0;
 useEffect(()=>{
  setIndex(0);setChosen("");setLocked(false);setScore(0);setSeconds(10);setTyped("");setTypingDone(false);setFinished(false);setResponses([]);
 },[difficulty,mode,practiceSeed]);
 useEffect(()=>{
  if(!question||finished)return;
  setTyped("");setTypingDone(false);setSeconds(QUIZ_TIME[question.tier]);setChosen("");setLocked(false);
  let cursor=0;
  const characterDelay=Math.max(12,3500/Math.max(1,question.question.length));
  const timer=window.setInterval(()=>{
   cursor+=1;setTyped(question.question.slice(0,cursor));
   if(cursor>=question.question.length){window.clearInterval(timer);setTypingDone(true);}
  },characterDelay);
  return()=>window.clearInterval(timer);
 },[question?.id,finished]);
 useEffect(()=>{
  if(!typingDone||locked||finished)return;
  if(seconds<=0){setLocked(true);setChosen("");setResponses(previous=>[...previous,{id:question.id,question:question.question,answer:question.answer,selected:"",explanation:question.explanation,source:question.source,correct:false,timedOut:true}]);return;}
  const timer=window.setTimeout(()=>setSeconds(v=>Math.max(0,v-1)),1000);
  return()=>window.clearTimeout(timer);
 },[typingDone,locked,finished,seconds]);
 const choose=(value:string)=>{
  if(!typingDone||locked||finished||!question||seconds<=0)return;
  const correct=value===question.answer;
  setResponses(previous=>[...previous,{id:question.id,question:question.question,answer:question.answer,selected:value,explanation:question.explanation,source:question.source,correct,timedOut:false}]);
  setChosen(value);setLocked(true);
  if(correct){
   const speedBonus=Math.max(0,Math.ceil((seconds/questionSeconds)*50));
   setScore(v=>v+QUIZ_POINTS[question.tier]+speedBonus);
  }
 };
 const next=()=>{
  if(index+1>=questions.length){setFinished(true);if(mode==="daily")onDaily("timed-quiz",score);return;}
  setIndex(v=>v+1);
 };
 const restart=(newMode:Mode=mode,newDifficulty:QuizDifficulty=difficulty)=>{
  setDifficulty(newDifficulty);setIndex(0);setChosen("");setLocked(false);setScore(0);setSeconds(10);setTyped("");setTypingDone(false);setFinished(false);setResponses([]);
  if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 const standardCount=questions.length;
 return <Frame account={account} game="timed-quiz" eyebrow={mode==="daily"?"17 QUESTIONS / FOUR DIFFICULTIES":"15 QUESTIONS / CHOOSE YOUR LEVEL"} title="THE QUICK QUIZ." description="Pure football knowledge. Multiple-choice and Odd One Out rounds, a ticking clock and no second go." number="16" mode={mode} setMode={m=>{setMode(m);restart(m);}}>
 {done&&mode==="daily"&&!finished?<Success title="FULL-TIME." detail="Today's 17-question challenge has been banked. Unlimited practice is ready." button="PRACTICE QUIZ" onAgain={()=>{setMode("practice");restart("practice");}}/>:
  loading&&!bank?<Card className="quiz-loading"><motion.div animate={{scale:[1,1.08,1],rotate:[0,12,-12,0]}} transition={{duration:1.4,repeat:Infinity}}>⚽</motion.div><b>THE QUIZMASTER IS PICKING THE QUESTIONS</b><span>CHECKING THE VALIDATED QUESTION ARCHIVE…</span></Card>:
  error||!bank?<Card className="arc-feedback"><b>QUESTION BANK UNAVAILABLE</b><p>{error||"The validated football question bank could not be opened."}</p><button className="arc-button" onClick={retry}>RETRY QUESTION BANK ↗</button></Card>:
  !questions.length?<Card className="arc-feedback"><b>NOT ENOUGH DISTINCT QUESTIONS</b><p>This round could not be built without repeating a player. Retry the question archive or start a fresh practice round.</p><button className="arc-button" onClick={()=>{retry();restart(mode);}}>RETRY QUESTION BANK ↗</button></Card>:
  finished?<><Success title="FULL-TIME." detail={"You scored "+score+" points and answered "+responses.filter(response=>response.correct).length+" of "+standardCount+" questions correctly."} button="NEW QUIZ" onAgain={()=>restart(mode)}/><Card className="quiz-review"><div className="arc-game-meta"><b>YOUR ANSWER REVIEW</b><span>{responses.filter(response=>response.correct).length} CORRECT / {responses.length-responses.filter(response=>response.correct).length} MISSED</span></div>{responses.map((response,i)=><div className="quiz-review-row" key={response.id}><div><b>{String(i+1).padStart(2,"0")} · {response.correct?"CORRECT":"MISSED"}</b><p>{response.question}</p></div><div className="quiz-review-answer"><span>YOUR ANSWER</span><strong>{response.timedOut?"TIME EXPIRED":response.selected}</strong><span>CORRECT ANSWER</span><strong>{response.answer}</strong></div><p>{response.explanation}</p><small>{response.source}</small></div>)}</Card></>:
  <Card className="quiz-game">
   <div className="grid-difficulty">{QUIZ_LEVELS.map(level=><button key={level} disabled={mode==="daily"} className={mode==="daily"?"":difficulty===level?"active":""} onClick={()=>restart(mode,level)}>{level==="MEDIUM"?"MEDIUM / STANDARD":level}</button>)}</div>
   <div className="arc-game-meta"><span>{mode==="daily"?"5 EASY · 5 MEDIUM · 5 HARD · 2 EXTREME":"1,100 QUESTIONS IN THIS TIER"}</span><b>QUESTION {index+1} / {questions.length}</b></div>
   <div className="quiz-scoreboard"><div><small>YOUR SCORE</small><strong>{score}</strong></div><div><small>QUESTION LEVEL</small><b>{activeTier==="MEDIUM"?"MEDIUM / STANDARD":activeTier}</b></div><div><small>TIME LEFT</small><strong className={seconds<=3?"urgent":""}>{typingDone?seconds:"—"}</strong></div></div>
   <div className="quiz-question"><div className="quiz-type-cursor"/>{question.format==="ODD_ONE_OUT"&&<small className="quiz-format-tag">ODD ONE OUT / FOUR PLAYERS</small>}<h2>{typed}{!typingDone&&<i className="quiz-caret"/>}</h2><div className="quiz-progress"><i style={{width:(progress*100)+"%"}}/></div></div>
   {typingDone&&<motion.div className="quiz-options" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}>{question.options.map(option=><motion.button key={option} whileTap={{scale:.985}} onClick={()=>choose(option)} disabled={locked} className={locked&&option===question.answer?"correct":locked&&option===chosen?"wrong":""}>{option}</motion.button>)}</motion.div>}
   {locked&&<motion.div className={"arc-feedback "+(chosen===question.answer?"quiz-goal":"quiz-miss")} initial={{opacity:0,y:12,scale:.98}} animate={{opacity:1,y:0,scale:1}}><b>{chosen===question.answer?"GOAL! CORRECT.":chosen?"NOT THIS TIME.":"TIME'S UP."}</b><p>{question.explanation}</p><small>{question.source}</small><button className="arc-button" onClick={next}>{index+1===questions.length?"SEE FINAL SCORE":"NEXT QUESTION ↗"}</button></motion.div>}
   <div className="arc-game-foot"><span>{question?.category} / {question?.region==="ENGLISH"?"ENGLISH FOOTBALL":question?.category==="WORLD CUP RESULTS"?"WORLD CUP":question?.category==="CHAMPIONS LEAGUE RESULTS"?"CHAMPIONS LEAGUE":question?.category==="EUROPEAN CHAMPIONSHIP RESULTS"?"EUROS":"OTHER LEAGUES"}</span><span>{typingDone?questionSeconds+" SECOND ANSWER WINDOW":"QUESTION REVEAL · 3.5 SECONDS"}</span></div>
  </Card>}
 </Frame>;
}

type TournamentDifficulty="EASY"|"STANDARD"|"HARD"|"EXTREME";
const TOURNAMENT_LEVELS: TournamentDifficulty[]=["EASY","STANDARD","HARD","EXTREME"];
const lineupNameKey=(value:string)=>normalise(value);
function tournamentPositionGroup(raw:string):"keeper"|"defence"|"midfield"|"forwards"|""{
 const value=raw.toLocaleLowerCase();
 if(value.includes("goalkeeper")||value==="gk")return "keeper";
 if(value.includes("defend")||value.includes("back"))return "defence";
 if(value.includes("midfield")||value==="mf")return "midfield";
 if(value.includes("forward")||value.includes("striker")||value.includes("winger")||value.includes("attack"))return "forwards";
 return "";
}
function TournamentNationPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [difficulty,setDifficulty]=useState<TournamentDifficulty>("STANDARD");
 const [data,setData]=useState<Awaited<ReturnType<typeof getWorldCupLineups>>|null>(null);
 const [loadError,setLoadError]=useState("");
 const [clubRows,setClubRows]=useState<Map<string,string>>(new Map());
 const [positionRows,setPositionRows]=useState<Map<string,string>>(new Map());
 const [clubsLoading,setClubsLoading]=useState(false);
 const [clubLookupError,setClubLookupError]=useState("");
 const [clubLookupAttempt,setClubLookupAttempt]=useState(0);
 const [attempts,setAttempts]=useState(0);const [ended,setEnded]=useState(false);const [won,setWon]=useState(false);
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const done=account.daily[utcDay()]?.["tournament-nation"]!==undefined;
 const seed=mode==="daily"?"TOURNAMENT:"+utcDay()+":"+difficulty:"TOURNAMENT:PRACTICE:"+practiceSeed+":"+difficulty;
 useEffect(()=>{let live=true;getWorldCupLineups().then(v=>{if(live)setData(v);}).catch(e=>{if(live)setLoadError(e instanceof Error?e.message:"Tournament data unavailable.");});return()=>{live=false;};},[]);
 const match=useMemo(()=>{
   if(!data?.matches.length)return null;
   const eligible=data.matches.filter(m=>m.year>=1982&&m.year<=2022&&m.starters.length===11);
   return eligible[hashSeed(seed+":match")%eligible.length]??null;
 },[data,seed]);
 useEffect(()=>{
   if(!match){setClubRows(new Map());setPositionRows(new Map());setClubLookupError("");return;}
   let live=true;setClubsLoading(true);setClubRows(new Map());setPositionRows(new Map());setClubLookupError("");
   getCareerClubsAtYear(match.starters,match.year).then(records=>{
     if(!live)return;
     const clubs=new Map<string,string>();const positions=new Map<string,string>();
     for(const name of match.starters){
       const key=lineupNameKey(name);const found=records.get(key)??[];
       const distinctClubs=[...new Set(found.map(x=>x.club).filter(Boolean))];
       const distinctPositions=[...new Set(found.map(x=>x.position).filter(Boolean))];
       if(distinctClubs.length===1)clubs.set(key,distinctClubs[0]);
       if(distinctPositions.length===1)positions.set(key,distinctPositions[0]);
     }
     setClubRows(clubs);setPositionRows(positions);
   }).catch(problem=>{if(live){setClubRows(new Map());setPositionRows(new Map());setClubLookupError(problem instanceof Error?problem.message:"The historical club lookup failed.");}}).finally(()=>{if(live)setClubsLoading(false);});
   return()=>{live=false;};
 },[match?.id,clubLookupAttempt]);
 const teams=useMemo(()=>data?[...new Set(data.matches.map(m=>m.team).filter(Boolean))]:[],[data]);
 const optionCount=difficulty==="EASY"?3:difficulty==="STANDARD"?4:difficulty==="HARD"?6:8;
 const options=useMemo(()=>{
   if(!match)return [];
   const wrong=teams.filter(team=>team!==match.team);
   return shuffle([match.team,...shuffle(wrong,hashSeed(seed+":wrong")).slice(0,optionCount-1)],hashSeed(seed+":options"));
 },[match,teams,seed,optionCount]);
 const clueCount=difficulty==="EASY"?11:difficulty==="STANDARD"?9:difficulty==="HARD"?7:5;
 const clueNames=match?.starters??[];
 const visibleClueCount=clueNames.slice(0,clueCount).filter(name=>clubRows.has(lineupNameKey(name))).length;
 const lineupGroups=useMemo(()=>{
   if(!match)return [] as {name:string;index:number;role:string;club:string;showClue:boolean}[][];
   const players=match.starters.map((name,index)=>({
     name,index,role:positionRows.get(lineupNameKey(name))??"",
     club:clubRows.get(lineupNameKey(name))??"",showClue:index<clueCount
   }));
   const roles=["keeper","defence","midfield","forwards"] as const;
   const grouped=roles.map(role=>players.filter(p=>tournamentPositionGroup(p.role)===role));
   const roleCount=grouped.reduce((count,row)=>count+row.length,0);
   const valid=roleCount===11&&grouped[0].length===1&&grouped[1].length>=3&&grouped[1].length<=5&&grouped[2].length>=2&&grouped[2].length<=5&&grouped[3].length>=1&&grouped[3].length<=4;
   return valid?grouped:[players.slice(0,1),players.slice(1,5),players.slice(5,8),players.slice(8,11)];
 },[match?.id,positionRows,clubRows,clueCount]);
 const positionsVerified=Boolean(match&&match.starters.every(name=>Boolean(positionRows.get(lineupNameKey(name))))&&
   lineupGroups[0]?.length===1&&lineupGroups[1]?.length>=3&&lineupGroups[1]?.length<=5&&lineupGroups[2]?.length>=2&&lineupGroups[2]?.length<=5&&lineupGroups[3]?.length>=1);
 const choose=(team:string)=>{
   if(ended||!match)return;const tries=attempts+1;setAttempts(tries);
   if(team===match.team){setWon(true);setEnded(true);if(mode==="daily")onDaily("tournament-nation",Math.max(150,1000-(tries-1)*220));}
   else if(tries>=3){setWon(false);setEnded(true);if(mode==="daily")onDaily("tournament-nation",0);}
 };
 const reset=(newMode:Mode=mode,newDifficulty:TournamentDifficulty=difficulty)=>{
   setDifficulty(newDifficulty);setAttempts(0);setEnded(false);setWon(false);
   if(newMode==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));
 };
 return <Frame account={account} game="tournament-nation" eyebrow="WORLD CUP ARCHIVE / STARTING XI" title="TOURNAMENT NATION." description="Identify the country from a full historic World Cup starting XI. Each shirt gives you a club clue from that tournament year." number="15" mode={mode} setMode={m=>{setMode(m);reset(m);}}>
 {done&&mode==="daily"?<Success title="NATION IDENTIFIED." detail="Today's tournament challenge is complete. Practice draws from other recorded World Cup line-ups." button="PRACTICE" onAgain={()=>{setMode("practice");reset("practice");}}/>:
  loadError?<Card className="arc-feedback"><b>TOURNAMENT DATA UNAVAILABLE</b><p>{loadError}</p><button className="arc-button" onClick={()=>{setLoadError("");getWorldCupLineups().then(setData).catch(e=>setLoadError(String(e)));}}>RETRY DATA ↗</button></Card>:
  !match||!data?<Card className="grid-loading"><motion.div animate={{rotate:360}} transition={{duration:1.5,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>OPENING THE WORLD CUP ARCHIVE</b><span>Loading 1982–2022 starting line-ups.</span></Card>:
  <Card className="tournament-game">
   <div className="arc-game-meta"><span>FIFA WORLD CUP · {match.year}</span><b>{3-attempts} GUESSES LEFT</b></div>
   <div className="grid-difficulty">{TOURNAMENT_LEVELS.map(level=><button key={level} className={difficulty===level?"active":""} onClick={()=>reset(mode,level)}>{difficultyLabel(level)}</button>)}</div>
   <div className="tournament-match"><div><small>TOURNAMENT</small><b>FIFA WORLD CUP {match.year}</b></div><div><small>ROUND</small><b>{match.round||"MATCH"}</b></div><div><small>OPPONENT</small><b>{match.opponent}</b></div><div><small>DATE</small><b>{match.date}</b></div></div>
   <div className="tournament-pitch"><div className="tournament-pitch-lines"><i/><i/><i/></div>
    <div className="tournament-xi-rows">{lineupGroups.map((row,rowIndex)=><div className={"tournament-xi-row "+["keeper","defence","midfield","forwards"][rowIndex]} key={rowIndex}>
     {row.map(({name,index,role,club,showClue})=><motion.div className="tournament-shirt" key={name} initial={{opacity:0,y:10,scale:.9}} animate={{opacity:1,y:0,scale:1}} transition={{delay:index*.018}}>
       <div className="shirt-shape"><b>{String(index+1).padStart(2,"0")}</b></div>
       <div className="shirt-club">
        {showClue&&club?<><ClubBadge name={club} size={22}/><small>{club}</small></>:
         <small>{showClue?(clubsLoading?"LOOKING UP CLUB":"CLUB NOT RECORDED"):"CLUE HIDDEN"}</small>}
        {role&&<i className="shirt-position">{role}</i>}
       </div>
      </motion.div>)}
    </div>)}</div>
    <div className="tournament-xi-caption"><span>FULL STARTING XI / 11 PLAYERS</span><span>{visibleClueCount} / {Math.min(clueCount,match.starters.length)} CLUBS MATCHED / {match.year}</span></div>
   </div>
   {clubLookupError&&<div className="arc-feedback"><b>CLUB ARCHIVE MATCHING UNAVAILABLE</b><p>{clubLookupError} No unverified club names have been substituted.</p><button className="arc-quiet" onClick={()=>setClubLookupAttempt(value=>value+1)}>RETRY CLUB MATCHING ↻</button></div>}
   <p className="arc-muted">{positionsVerified?"Rows use the archive's broad player-position profiles; these are not confirmed match-day coordinates.":"The source supplies the starting eleven but not reliable match-day positions. The shirts use a clearly marked schematic 4-3-3 until enough profile positions are available."} Only exact player-name/year club matches are shown; missing clubs stay unrecorded.</p>
   {!ended?<><div className="tournament-options">{options.map(team=><button key={team} onClick={()=>choose(team)}>{team}<i>↗</i></button>)}</div><div className="arc-game-foot"><span>{difficulty} · {optionCount} NATIONAL TEAMS</span><span>{visibleClueCount} MATCHED / {Math.min(clueCount,match.starters.length)} CLUE SLOTS</span></div></>:
    <div className="arc-feedback"><b>{won?"YOU GOT THE NATION.":"THE NATION WAS "+match.team.toUpperCase()+"."}</b><p>{match.team} started against {match.opponent} at the {match.round} stage of the {match.year} World Cup.</p><button className="arc-button" onClick={()=>reset(mode)}>NEXT TOURNAMENT ↗</button></div>}
  </Card>}
 </Frame>;
}

function ScoutSignalPage({account,onDaily}:{account:Account;onDaily:(id:GameId,score:number)=>void}){
 const [mode,setMode]=useMode();
 const [practiceSeed,setPracticeSeed]=useState(()=>String(Math.floor(Math.random()*1e12)));
 const [guess,setGuess]=useState("");
 const [history,setHistory]=useState<GamePlayer[]>([]);
 const [end,setEnd]=useState(false);
 const [won,setWon]=useState(false);
 const seed=mode==="daily"?"SCOUT:"+utcDay():"SCOUT:PRACTICE:"+practiceSeed;
 const {players:archivePlayers,loading,error,retry}=useArchivePlayers(true,mode==="daily"?ARCHIVE_POOL_SEED:ARCHIVE_POOL_SEED+":"+practiceSeed,1600);
 const done=account.daily[utcDay()]?.["scout-signal"]!==undefined;
 const archived=useMemo(()=>archivePlayers.map(archivePlayerToGamePlayer)
   .filter(p=>p.nationality!=="Unlisted"&&p.club!=="Unknown club"&&p.clubs.length>0),[archivePlayers]);
 const staticPool=useMemo(()=>PLAYER_DATABASE.map(p=>({
   ...p,archiveId:p.name,careerSpells:[],seasonStats:[],careerAppsRecorded:false,careerGoalsRecorded:false,leagueAppsRecorded:false,leagueGoalsRecorded:false,careerApps:0,careerGoals:0,leagueApps:0,leagueGoals:0,leagueGoalSeasons:0,leagueAssists:0,leagueAssistSeasons:0,
   statSeasons:0,firstYear:null,lastYear:null,caps:null,internationalGoals:null,birthDate:"",
   currentCountry:"",currentDivision:null
 } as GamePlayer)),[]);
 const pool=archived.length>=2?archived:staticPool;
 const target=pool[hashSeed(seed+":target")%pool.length];
 type SignalKey="nationality"|"careerClub"|"latestClub"|"position"|"league"|"capsBand";
 const sharedClubs=(p:GamePlayer)=>p.clubs.filter(c=>target.clubs.some(t=>normalise(t)===normalise(c)));
 const capsBand=(value:number)=>value===0?"0":value<5?"1–4":value<20?"5–19":value<50?"20–49":value<100?"50–99":"100+";
 const category=(key:SignalKey,p:GamePlayer)=>{
   if(key==="nationality")return Boolean(p.nationality&&p.nationality!=="Unlisted")&&p.nationality===target.nationality;
   if(key==="careerClub")return sharedClubs(p).length>0;
   if(key==="latestClub")return Boolean(p.club&&p.club!=="Unknown club")&&normalise(p.club)===normalise(target.club);
   if(key==="position")return Boolean(p.position)&&p.position===target.position;
   if(key==="league")return Boolean(p.league&&p.league!=="Unlisted")&&p.league===target.league;
   return p.caps!==null&&target.caps!==null&&capsBand(p.caps)===capsBand(target.caps);
 };
 const attrs:[SignalKey,string][]=[["nationality","NATION"],["careerClub","SHARED CLUB"],["latestClub","LATEST CLUB"],["position","POSITION"],["league","LEAGUE"],["capsBand","SENIOR CAPS"]];
 const valueFor=(key:SignalKey,p:GamePlayer)=>{
   if(key==="nationality")return <span className="scout-value"><CountryFlag name={p.nationality}/><small>{p.nationality}</small></span>;
   if(key==="careerClub"){
     const common=sharedClubs(p);
     return common.length?<span className="scout-value"><ClubBadge name={common[0]} size={21}/><small>{common[0]}</small>{common.length>1&&<i>+{common.length-1}</i>}</span>:<small className="scout-no-match">NO MATCH</small>;
   }
   if(key==="latestClub")return <span className="scout-value"><ClubBadge name={p.club} size={21}/><small>{p.club}</small></span>;
   if(key==="position")return <small>{p.position}</small>;
   if(key==="league")return <small>{p.league}</small>;
   return <small>{p.caps===null?"NOT RECORDED":capsBand(p.caps)}</small>;
 };
 const submit=(e:FormEvent)=>{
   e.preventDefault();
   const p=archiveGuess(guess,pool);
   if(!p||history.some(x=>x.archiveId===p.archiveId)||end)return;
   const next=[...history,p];setHistory(next);setGuess("");
   if(p.archiveId===target.archiveId){setWon(true);setEnd(true);if(mode==="daily")onDaily("scout-signal",Math.max(100,1000-(next.length-1)*90));}
   else if(next.length>=10){setEnd(true);if(mode==="daily")onDaily("scout-signal",0);}
 };
 const reset=()=>{
   if(mode==="daily"){setMode("practice");setPracticeSeed(String(Math.floor(Math.random()*1e12)));}
   else setPracticeSeed(String(Math.floor(Math.random()*1e12)));
   setGuess("");setHistory([]);setEnd(false);setWon(false);
 };
 const targetReady=archivePlayers.length>=2||Boolean(error);
 return <Frame account={account} game="scout-signal" eyebrow="ATTRIBUTE DEDUCTION / PLAYER HUNT" title="SCOUT SIGNAL." description="Guess the mystery player. Each guess lights up any matching football attributes, including club badges and nationality flags." number="14" mode={mode} setMode={m=>{setMode(m);setGuess("");setHistory([]);setEnd(false);setWon(false);if(m==="practice")setPracticeSeed(String(Math.floor(Math.random()*1e12)));}}>
 {done&&mode==="daily"?<Success title="SCOUTING REPORT COMPLETE." detail="Today's mystery is done. Unlimited practice is open." button="PRACTICE" onAgain={()=>{setMode("practice");setPracticeSeed(String(Math.floor(Math.random()*1e12)));}}/>:
  !targetReady&&loading?<Card className="scout-loading"><motion.div animate={{rotate:360}} transition={{duration:1.6,repeat:Infinity,ease:"linear"}}>⚽</motion.div><b>OPENING THE SCOUTING DATABASE</b><p>Loading a fresh player pool with career clubs, nationalities and recorded details.</p><span>THIS PLAYER POOL IS CACHED ON YOUR DEVICE FOR REPEAT VISITS.</span></Card>:
  <Card className="scout-game">
   <div className="arc-game-meta"><span>{10-history.length} GUESSES LEFT</span><b>{Math.max(0,1000-history.length*90)} PTS AVAILABLE</b></div>
   <div className="scout-target-note"><span>SCOUTING TARGET</span><b>IDENTITY HIDDEN</b><small>{archived.length>=2?archived.length.toLocaleString("en-GB")+" ARCHIVE PLAYERS IN THIS DRAW":"STARTER PLAYER LIST / ARCHIVE UNAVAILABLE"}</small></div>
   <div className="scout-column-head"><span>YOUR GUESS</span>{attrs.map(([,label])=><span key={label}>{label}</span>)}</div>
   <div className="scout-rows">{history.map(p=><motion.div className="scout-row" layout key={p.archiveId} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>
     <b>{p.name}</b>{attrs.map(([key,label])=><span key={label} className={category(key,p)?"lit":"scout-cell"} title={label+": "+(key==="careerClub"?sharedClubs(p).join(", ")||"No shared club":key==="latestClub"?p.club:key==="nationality"?p.nationality:key==="position"?p.position:key==="league"?p.league:p.caps===null?"Not recorded":capsBand(p.caps))}>{valueFor(key,p)}</span>)}
   </motion.div>)}</div>
   <form className="arc-guess-form" onSubmit={submit}><input list="scout-players" value={guess} onChange={e=>setGuess(e.target.value)} placeholder="Try a full name or surname…"/><datalist id="scout-players">{pool.map(p=><option key={p.archiveId} value={p.name}/>)}</datalist><button className="arc-button" disabled={!archiveGuess(guess,pool)||end}>SCAN PLAYER ↗</button></form>
   <p className="arc-muted">A shared club is a club listed in both careers. Latest club uses the archive's latest listed career spell; it is not a live transfer feed.</p>
   {error&&<div className="arc-feedback"><b>ARCHIVE FALLBACK</b><p>The large archive could not be reached, so the starter list is active instead.</p><button className="arc-quiet" onClick={retry}>RETRY DATABASE</button></div>}
   {end&&<div className="arc-feedback"><b>{won?"TARGET FOUND":"THE PLAYER WAS "+target.name}</b><p>{target.nationality} · {target.position} · {target.clubs.join(" → ")}</p><button className="arc-button" onClick={reset}>NEXT SCOUT REPORT ↗</button></div>}
  </Card>}
 </Frame>;
}

function NotFoundPage({account}:{account:Account}) {
 return <div className="arc-shell arc-not-found"><TopBar account={account}/><main className="arc-main">
  <GameHeading eyebrow="THE PLAYGROUND / ROUTE NOT FOUND" title="OFF THE BOARD." description="That page is not one of today's fixtures. The games are still here." number="404"/>
  <Card className="arc-feedback"><b>NO GAME FILE AT THIS ADDRESS</b><p>Check the link or head back to the game directory. Your local player record is unchanged.</p><div className="arc-game-foot"><a className="arc-button" href="/">BACK TO PLAYGROUND ↗</a><a className="arc-quiet" href="/#all-games">BROWSE ALL GAMES</a></div></Card>
 </main><footer className="arc-footer"><a href="/">PLAYGROUND®</a><span>THE DAILY CHANGES AT 12:00 GMT</span><a href="/locker-room">LOCKER ROOM ↗</a></footer></div>;
}

export function ArcadeApp(){
 const [account,setAccount]=useState<Account>(loadAccount);
 useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(account));}catch{/* keep the session usable if storage is unavailable */}},[account]);
 useEffect(()=>{
   const timer=window.setTimeout(()=>window.location.reload(),Math.max(1000,getNextPlaygroundReset()+50-Date.now()));
   return ()=>window.clearTimeout(timer);
 },[]);
 const onDaily=(game:GameId,score:number)=>setAccount(prev=>awardDaily(prev,game,score));
 const path=pageFromPath(window.location.pathname);
 if(path==="locker-room")return <MotionConfig reducedMotion="user"><AccountPage account={account} setAccount={setAccount}/></MotionConfig>;
 const pages:Record<string,React.ReactNode>={
  "lowball":<LowballPage account={account} onDaily={onDaily}/>,
  "the-climb":<ClimbPage account={account} onDaily={onDaily}/>,
  "draft-xi":<DraftPage account={account} onDaily={onDaily}/>,
  "career-file":<CareerFilePage dailyDone={account.daily[utcDay()]?.["career-file"]!==undefined} onDailyComplete={score=>onDaily("career-file",score)}/>,
  "career-file-2":<CareerFile2Page dailyDone={account.daily[utcDay()]?.["career-file-2"]!==undefined} onDailyComplete={score=>onDaily("career-file-2",score)}/>,
  "footle":<FootlePage account={account} onDaily={onDaily}/>,
  "connections":<ConnectionsPage account={account} onDaily={onDaily}/>,
  "football-grid":<GridPage account={account} onDaily={onDaily}/>,
  "ladder":<LadderPage account={account} onDaily={onDaily}/>,
  "the-reveal":<RevealPage account={account} onDaily={onDaily}/>,
  "football-501":<FiveOhOnePage account={account} onDaily={onDaily}/>,
  "link-up":<LinkUpPage account={account} onDaily={onDaily}/>,
  "missing-xi":<MissingXIPage account={account} onDaily={onDaily}/>,
  "strands":<StrandsPage account={account} onDaily={onDaily}/>,
  "scout-signal":<ScoutSignalPage account={account} onDaily={onDaily}/>,
  "tournament-nation":<TournamentNationPage account={account} onDaily={onDaily}/>,
  "timed-quiz":<QuickQuizPage account={account} onDaily={onDaily}/>,
  "the-undercard":<UndercardPage dailyDone={account.daily[utcDay()]?.["the-undercard"]!==undefined} dailyScore={account.daily[utcDay()]?.["the-undercard"]??0} onDailyComplete={score=>onDaily("the-undercard",score)}/>,
  "teammate-bridge":<TeammateBridgePage dailyDone={account.daily[utcDay()]?.["teammate-bridge"]!==undefined} dailyScore={account.daily[utcDay()]?.["teammate-bridge"]??0} onDailyComplete={score=>onDaily("teammate-bridge",score)}/>,
  "mystery-player":<MysteryPlayerPage dailyDone={account.daily[utcDay()]?.["mystery-player"]!==undefined} dailyScore={account.daily[utcDay()]?.["mystery-player"]??0} onDailyComplete={score=>onDaily("mystery-player",score)}/>
 };
 return <MotionConfig reducedMotion="user">{pages[path]??(path==="home"?<HomePage account={account}/>:<NotFoundPage account={account}/>)}</MotionConfig>;
}
