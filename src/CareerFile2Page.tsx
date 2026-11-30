import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { getArchiveEflGamePlayers, getArchiveGamePlayersByNames, getWikidataCareerPlayersByNames, getCareerFileV2Enrichment, type CareerFileV2Enrichment, type Candidate, type Player, type ArchiveGamePlayer, type CareerDifficulty, type PlayerPoolCategory } from "./careerFileData";
import { getQuizFcCareerCandidates, getQuizFcCareerPlayer, getQuizFcStatEligibleCandidates } from "./quizFcCareerData";
import { ClubBadge, CountryFlag } from "./ClubBadge";
import "./career-file-v2.css";

type Mode = CareerDifficulty;
type Row = { id:string; season:string; club:string; clubKey:string; loan:boolean; apps:number|null; goals:number|null; assists:number|null; covered:boolean };
type Hint = { id:string; label:string; cost:number; value:string; available:boolean; flag?:boolean };

function archivePlayerToCareerFile(raw:ArchiveGamePlayer):Player{
 const spells=(raw.spells??[]).map((spell,index)=>({
   seq:Number(spell.seq??index),
   years:String(spell.years??""),
   start:spell.startYear??null,
   end:spell.endYear??null,
   club:String(spell.club??""),
   clubLink:String(spell.clubLink??""),
   clubQid:String(spell.clubQid??""),
   loan:Boolean(spell.loan),
   apps:spell.apps??null,
   goals:spell.goals??null,
   sourceTitle:String(spell.sourceTitle??raw.careerSourceTitle??""),
   sourceRevision:spell.sourceRevision??raw.careerSourceRevision??null
 }));
 const sourceStats=raw.seasonStats??raw.stats??[];
 const stats=sourceStats.map(stat=>({
   club:String(stat.club??""),
   clubLink:String(stat.clubLink??""),
   clubQid:String(stat.clubQid??""),
   season:String(stat.season??""),
   apps:stat.apps??null,
   goals:stat.goals??null,
   assists:stat.assists??null
 }));
 const article=(raw.careerSourceTitle||spells.find(spell=>spell.sourceTitle)?.sourceTitle||"").trim();
 return {
   id:raw.id,
   name:raw.name,
   fullName:raw.fullName??raw.name,
   nationality:raw.nationality??"",
   position:raw.position??"",
   height:raw.heightCm??null,
   birthDate:raw.birthDate??"",
   birthPrecision:raw.birthPrecision??null,
   birthplace:raw.birthPlace??"",
   spells,
   stats,
   caps:raw.caps??null,
   internationalGoals:raw.internationalGoals??null,
   teams:raw.nationalTeams??[],
   wikipediaUrl:article?"https://en.wikipedia.org/wiki/"+encodeURIComponent(article.replace(/ /g,"_")):raw.id.startsWith("Q")?"https://www.wikidata.org/wiki/"+raw.id:"",
   statsScope:"Wikipedia senior-career club-spell totals (unverified; may include more than league appearances)",
   hasEflCareer:raw.hasEflCareer,
   hasPremierLeagueCareer:raw.hasPremierLeagueCareer,
   hasNonEnglishCareer:raw.hasNonEnglishCareer
 };
}
function wikidataPlayerCandidate(player:Player,poolCategory:PlayerPoolCategory):Candidate{
 const clubs=new Set(player.spells.map(spell=>spell.clubQid||clean(spell.clubLink||spell.club)).filter(Boolean));
 return {id:player.id,name:player.name,apps:0,spells:player.spells.length,clubs:clubs.size,statSeasons:player.spells.length,
   region:player.hasEflCareer||player.hasPremierLeagueCareer?"ENGLISH":player.hasNonEnglishCareer?"INTERNATIONAL":undefined,source:"wikidata",poolCategory};
}
function archivePlayerCandidate(player:Player,raw:ArchiveGamePlayer,poolCategory:PlayerPoolCategory):Candidate{
 const country=clean(raw.currentCountry??"");
 const league=clean(raw.currentLeague??"");
 const normalisedLeague=league.replace(/[^a-z]/g,"");
 const englishLeague=normalisedLeague.startsWith("efl")||normalisedLeague.includes("englishfootball")||
   ["premierleague","championship","leagueone","leaguetwo","nationalleague"].includes(normalisedLeague);
 const currentRegion:Candidate["region"]=country.includes("england")||country.includes("angleterre")?"ENGLISH":
   country.includes("united kingdom")||country.includes("great britain")||country.includes("royaume uni")||country==="uk"||country==="gb"? (englishLeague?"ENGLISH":"INTERNATIONAL"):
   country?"INTERNATIONAL":league.replace(/[^a-z]/g,"").startsWith("eng")||league.includes("englishfootball")?"ENGLISH":
   league?"INTERNATIONAL":undefined;
 const region:Candidate["region"]=raw.hasEflCareer||raw.hasPremierLeagueCareer?"ENGLISH":raw.hasNonEnglishCareer?"INTERNATIONAL":currentRegion;
 return {
   id:player.id,
   name:player.name,
   apps:raw.appearances??0,
   spells:player.spells.length,
   clubs:new Set(player.spells.map(spell=>spell.clubQid||clean(spell.clubLink||spell.club)).filter(Boolean)).size,
   statSeasons:raw.seasons??0,
   region, source:"openfootballbase", poolCategory
 };
}

const EFL_LEGEND_NAMES = [
 "Bartosz Bialkowski","Richard Keogh","Aden Flint","Tom Lees","Jed Wallace","Lewis McGugan",
 "Paul McKenna","Sean Scannell","Fernando Forestieri","Lee Trundle","Ross McCormack",
 "Britt Assombalonga","Dele Adebola","Will Grigg","Billy Paynter","Brett Pitman",
 "Robin Friday","Steve Fletcher","Simon Garner","Graham Ford","Geoff Bradford",
 "Wilf Kirkham","Dean Lewington","Steve Bull","Tommy Tynan","Jimmy Chamberlain",
 "Billy Sharp","Rickie Lambert","Kevin Davies","Peter Beardsley","Chris Waddle",
 "Alan Shearer","Les Ferdinand","Stan Collymore","Sadio Mané","Jamie Vardy",
 "Jack Lester","Neil Warnock","Gareth Ainsworth","Ian Holloway","Paul Peschisolido",
 "Lee Hughes","Andy Ritchie","Andy Booth","Dean Windass","David Healy",
 "Michael Chopra","Marcus Stewart","Nicky Maynard","Jason Roberts","Nathan Ellington",
 "Ade Akinbiyi","Iwan Roberts","Robert Earnshaw","Craig Bellamy","John Hartson",
 "Nathan Tyson","Grant Holt","Adam Le Fondre","Jordan Rhodes",
 "Chris O'Grady","Leon Clarke","Sam Winnall","Marlon King","Darius Henderson",
 "Sylvan Ebanks-Blake","Michael Kightly","Matt Le Tissier","Gordon Strachan","Chris Sutton",
 "Duncan Ferguson","Teddy Sheringham","Troy Deeney","Micky Quinn","Peter Crouch",
 "Shaun Goater","Paolo Di Canio","Benjani","Yakubu","Aiyegbeni Yakubu",
 "Rafael van der Vaart","Kevin Phillips","Bobby Zamora","Clinton Morrison","Leroy Lita",
 "Steve Howard","James Beattie","David Nugent","Neil Mellor","Tommy Smith",
 "Paul Dickov","Andy Johnson","Jason Koumas","Gary McSheffrey","Lee Bowyer",
 "Stephen Hunt","Keith Gillespie","Gary Speed","Robbie Blake","Michael Ricketts",
 "Darren Huckerby","Geoff Horsfield","Dean Ashton","Danny Graham","Chris Iwelumo",
 "Michael Reddy","Paul Furlong","Steve Claridge","Darren Byfield","Paul Rideout",
 "John Aldridge","Frank Worthington","Peter Osgood","Bobby Charlton","Tom Finney",
 "Jimmy Greaves","Nat Lofthouse","Billy Wright","Stanley Matthews","Dixie Dean",
 "Jackie Milburn","Kevin Keegan","Peter Shilton","Tony Cottee","Mark Hughes",
 "John Barnes","Chris Kamara","Alan Smith","Brian Deane","Andy Cole",
 "Robbie Fowler","Ian Wright","David Platt","Paul Merson","Steve McManaman"
];
const WORLD_LEGEND_NAMES = [
 "Lionel Messi","Diego Maradona","Zinedine Zidane","Ronaldinho","Xavi","Andrés Iniesta",
 "Paolo Maldini","Gianluigi Buffon","Andrea Pirlo","Francesco Totti","Alessandro Del Piero",
 "Johan Cruyff","Franz Beckenbauer","Eusébio","Michel Platini","Roberto Baggio",
 "Hristo Stoichkov","Luís Figo","Zico","Iker Casillas","Raúl","Juan Román Riquelme",
 "Gabriel Batistuta","Miroslav Klose","Lothar Matthäus","Rivaldo","Neymar","Karim Benzema",
 "Robert Lewandowski","Cristiano Ronaldo","Ronaldo Nazário","Romário","Kaká","Cafu",
 "Roberto Carlos","Dunga","Sócrates","Jairzinho","Garrincha","Carlos Valderrama",
 "Mario Kempes","Daniel Passarella","Enzo Francescoli","Diego Forlán","Luis Suárez",
 "Edinson Cavani","Sergio Agüero","Ángel Di María","Juan Sebastián Verón","Pablo Aimar",
 "Carlos Tevez","Gabriel Heinze","Javier Zanetti","Esteban Cambiasso","Hernán Crespo",
 "Zlatan Ibrahimović","Henrik Larsson","George Weah","Didier Drogba","Samuel Eto'o",
 "Yaya Touré","Abedi Pele","Roger Milla","Jay-Jay Okocha","Nwankwo Kanu",
 "Sadio Mané","Mohamed Salah","Riyad Mahrez","Son Heung-min","Park Ji-sung",
 "Hidetoshi Nakata","Shinji Kagawa","Ali Daei","Cha Bum-kun","Tim Cahill",
 "Harry Kewell","Christian Vieri","Filippo Inzaghi","Gennaro Gattuso","Fabio Cannavaro",
 "Gianluca Zambrotta","Alessandro Nesta","Franco Baresi","Dino Zoff","Gigi Riva",
 "Giuseppe Meazza","Gianni Rivera","Roberto Mancini","Ruud Gullit","Marco van Basten",
 "Dennis Bergkamp","Clarence Seedorf","Edgar Davids","Patrick Kluivert","Arjen Robben",
 "Wesley Sneijder","Robin van Persie","Virgil van Dijk","Ruud van Nistelrooy","Patrick Vieira",
 "Thierry Henry","Eric Cantona","David Trezeguet","Just Fontaine",
 "Jean-Pierre Papin","Michel Laudrup","Brian Laudrup","Peter Schmeichel","Michael Laudrup",
 "Preben Elkjær","Pavel Nedvěd","Tomáš Rosický","Petr Čech","Andriy Shevchenko",
 "Oleksandr Shovkovskyi","Davor Šuker","Luka Modrić","Ivan Rakitić","Nemanja Vidić",
 "Dejan Stanković","Dragan Stojković","Siniša Mihajlović","Gheorghe Hagi","Gheorghe Popescu",
 "Rui Costa","Deco","Fernando Torres","David Villa","Iker Muniain",
 "Sergio Ramos","Gerard Piqué","Carles Puyol","David Silva","Cesc Fàbregas",
 "Luis Enrique","Fernando Hierro","Emilio Butragueño","Telmo Zarra","Guti",
 "Raúl González","Rivaldo","Romário","Hugo Sánchez","Rafael Márquez",
 "Cuauhtémoc Blanco","Claudio Pizarro","Iván Zamorano","Marcelo Salas","Elias Figueroa",
 "Enzo Scifo","Eden Hazard","Kevin De Bruyne","Jan Ceulemans","Jean-Marie Pfaff",
 "Michael Ballack","Bastian Schweinsteiger","Philipp Lahm","Thomas Müller","Toni Kroos",
 "Mesut Özil","Mats Hummels","Mario Götze","Luca Toni","Claude Makélélé",
 "Fernando Redondo","Diego Milito","Radamel Falcao","James Rodríguez","Antoine Griezmann",
 "Juninho Pernambucano","David Trezeguet","Javier Saviola","Diego Godín","Diego Costa",
 "László Kubala","Ferenc Puskás","Sándor Kocsis","Nándor Hidegkuti","Lev Yashin",
 "Oleg Blokhin","Rinat Dasayev","George Best","Bobby Charlton","Bobby Moore",
 "Gordon Banks","Kenny Dalglish","Graeme Souness","Denis Law","Eusébio"
];
const MODES: { name:Mode; note:string; colour:string }[] = [
  {name:"EASY",note:"Well-known Premier League careers and major clubs",colour:"lime"},
  {name:"MEDIUM",note:"Established Premier League players with less obvious paths",colour:"blue"},
  {name:"HARD",note:"Less familiar players and deeper Premier League knowledge",colour:"orange"},
  {name:"EXTREME",note:"Shorter, older or specialist Premier League careers",colour:"violet"}
];

const clean=(s:string)=>s.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const yearOf=(s:string):number|null=>{const m=s.match(/(?:19|20)\d{2}/);return m?Number(m[0]):null;};
const fmt=(v:number|null|undefined)=>v==null?"—":v.toLocaleString("en-GB");
const ordered=(p:Player)=>[...p.spells].sort((a,b)=>(a.start??9999)-(b.start??9999)||a.seq-b.seq);
function stableHash(value:string):number{
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return hash>>>0;
}
function poolCategoryForSlot(slot:number,_mode:Mode):PlayerPoolCategory{
  // The agreed mix is identical at every difficulty: exactly 95 PL, 3 EFL
  // and 2 world-legend slots in each complete 100-file practice cycle.
  const position=((Math.trunc(slot)%100)+100)%100;
  if(position<95)return "PREMIER_LEAGUE";
  if(position<98)return "EFL_LEGEND";
  return "WORLD_LEGEND";
}
function seededRandom(seed:number){let state=seed>>>0;return()=>{state+=0x6D2B79F5;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function shuffleCandidates<T>(items:T[],limit:number,seed?:string):T[]{
  const copy=[...items];const random=seed?seededRandom(stableHash(seed)):Math.random;
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy.slice(0,limit);
}
const RECENT_PLAYER_KEY="playground.career-file-2.recent.v1";
const DRAW_COUNT_KEY="playground.career-file-2.practice-draw-count.v1";
function loadPracticeDrawCount():number{
  try{
    const value=Number(localStorage.getItem(DRAW_COUNT_KEY)||"0");
    return Number.isFinite(value)?Math.max(0,Math.floor(value)):0;
  }catch{return 0;}
}
function persistPracticeDrawCount(value:number){
  try{localStorage.setItem(DRAW_COUNT_KEY,String(value));}catch{/* private browsing may disable storage */}
}
function loadRecentCareerIds():Set<string>{
  try{
    const value=JSON.parse(localStorage.getItem(RECENT_PLAYER_KEY)||"[]");
    return new Set(Array.isArray(value)?value.filter((id):id is string=>typeof id==="string").slice(-600):[]);
  }catch{return new Set();}
}
function persistRecentCareerIds(ids:Set<string>){
  try{localStorage.setItem(RECENT_PLAYER_KEY,JSON.stringify(Array.from(ids).slice(-600)));}catch{/* private browsing may disable storage */}
}
function makeRows(p:Player):Row[]{
 const rows:Row[]=[];
 for(const spell of ordered(p)){
   const start=spell.start??yearOf(spell.years);
   const matchingStats=p.stats.filter(stat=>{
     const statYear=yearOf(stat.season);
     if(statYear===null||start===null||statYear<start||(spell.end!==null&&statYear>spell.end))return false;
     if(spell.clubQid&&stat.clubQid&&spell.clubQid===stat.clubQid)return true;
     if(spell.clubLink&&stat.clubLink&&clean(spell.clubLink)===clean(stat.clubLink))return true;
     return clean(spell.club)===clean(stat.club);
   });
   const knownYears=matchingStats.map(stat=>yearOf(stat.season)).filter((year):year is number=>year!==null);
   const firstYear=start??(knownYears.length?Math.min(...knownYears):null);
   const lastYear=spell.end??(knownYears.length?Math.max(...knownYears):firstYear);
   const total=(key:"apps"|"goals"|"assists")=>{
     if(p.statsScope)return key==="assists"?null:spell[key]??null;
     if(!matchingStats.length)return key==="assists"?null:spell[key]??null;
     if(matchingStats.some(stat=>stat[key]===null||stat[key]===undefined))return null;
     if(key==="apps"&&matchingStats.some(stat=>stat.statsLevel!==undefined&&stat.statsLevel!=="full"))return null;
     if(key==="goals"&&matchingStats.some(stat=>stat.statsLevel==="none"))return null;
     return matchingStats.reduce((sum,stat)=>sum+(stat[key]??0),0);
   };
   rows.push({
     id:"club-"+spell.seq,
     season:firstYear===null?"Dates not recorded":lastYear===null||lastYear===firstYear?String(firstYear):firstYear+"–"+lastYear,
     club:spell.club,
     clubKey:spell.clubQid||clean(spell.clubLink||spell.club),
     loan:spell.loan,
     apps:total("apps"),
     goals:total("goals"),
     assists:total("assists"),
     covered:matchingStats.length>0||(p.statsScope!==undefined&&(p.statsScope.startsWith("Wikidata")||spell.apps!==null||spell.goals!==null))
   });
 }
 return rows.filter(row=>row.club.trim().length>0);
}
const ageOf=(p:Player)=>{
  if(!p.birthDate||p.birthPrecision!==11)return "";
  const d=new Date(p.birthDate+"T00:00:00Z");if(Number.isNaN(d.getTime()))return "";
  const now=new Date();let age=now.getUTCFullYear()-d.getUTCFullYear();
  if(now.getUTCMonth()<d.getUTCMonth()||(now.getUTCMonth()===d.getUTCMonth()&&now.getUTCDate()<d.getUTCDate()))age--;
  return String(age);
};
function fits(c:Candidate,m:Mode){
  // The small EFL/global pools are curated legends and stay eligible at every difficulty;
  // the difficulty bands are driven by the much larger Premier League core.
  if(c.poolCategory==="EFL_LEGEND"||c.poolCategory==="WORLD_LEGEND")return true;
  if(c.source==="quizfc-pl"&&c.fameRank!==undefined){
    // Source-provided prominence rank: lower ranks indicate more recognisable players.
    // Keep the four fame bands disjoint. The old Easy/Medium ranges
    // overlapped (301–600), which made the level counts misleading.
    if(m==="EASY")return c.fameRank<=600;
    if(m==="MEDIUM")return c.fameRank>600&&c.fameRank<=1497;
    if(m==="HARD")return c.fameRank>1497&&c.fameRank<=2476;
    return c.fameRank>2476;
  }
  // Legacy archive fallback uses disjoint recorded-appearance bands.
  if(m==="EASY")return c.apps>=450&&c.clubs>=2;
  if(m==="MEDIUM")return c.apps>=250&&c.apps<450&&c.clubs>=2;
  if(m==="HARD")return c.apps>=100&&c.apps<250&&c.clubs>=2;
  return c.apps>=20&&c.apps<100&&c.clubs>=2;
}
function positionLabel(raw:string){
  const value=raw.toUpperCase().replace(/[_-]+/g," ").replace(/\s+/g," ").trim();
  if(/\b(GK|GOALKEEPER|KEEPER)\b/.test(value))return "Goalkeeper";
  if(/\b(DF|DEF|DEFENDER|CENTRE BACK|CENTER BACK|FULL BACK|WING BACK|LEFT BACK|RIGHT BACK)\b/.test(value))return "Defender";
  if(/\b(MF|MID|MIDFIELDER|CENTRAL MIDFIELD|WINGER|WIDE MIDFIELD|ATTACKING MIDFIELD)\b/.test(value))return "Midfielder";
  if(/\b(FW|FWD|FORWARD|STRIKER|CENTRE FORWARD|CENTER FORWARD|SECOND STRIKER)\b/.test(value))return "Forward";
  return "";
}
function hasOneUsablePLRow(rows:Row[]):boolean{
 return rows.some(row=>row.covered&&row.apps!==null&&row.goals!==null);
}
function hasUsableSpecialCareer(rows:Row[]):boolean{
 const usable=rows.filter(row=>row.covered&&row.clubKey);
 const clubs=new Set(usable.map(row=>row.clubKey));
 if(clubs.size>=2)return true;
 // Genuine one-club legends (e.g. long single-club careers) are valid files too.
 // Require a sourced statistic or a recorded year range; never invent a second club.
 return usable.some(row=>row.apps!==null||row.goals!==null||yearOf(row.season)!==null);
}
function surnameForms(value:string){
  const bits=clean(value).split(" ").filter(Boolean);
  if(!bits.length)return [];
  const particles=new Set(["van","von","de","del","di","da","dos","das","du","la","le","ter","den","der"]);
  const forms=[bits[bits.length-1]];
  if(bits.length>1&&particles.has(bits[bits.length-2]))forms.push(bits.slice(-2).join(" "));
  if(bits.length>2&&particles.has(bits[bits.length-3]))forms.push(bits.slice(-3).join(" "));
  return forms;
}
function matches(input:string,p:Player){
  const g=clean(input);if(!g)return false;
  const names=[p.name,p.fullName,...(p.aliases??[])].map(clean).filter(Boolean);
  // Full names and explicit aliases are always safe to accept.
  if(names.includes(g))return true;
  // A surname is accepted only when it uniquely identifies one player in the
  // loaded candidate pool; this prevents a different player's surname/alias
  // from accidentally cracking the current file.
  const targetSurnames=new Set([p.name,p.fullName,...(p.aliases??[])].flatMap(surnameForms));
  return targetSurnames.has(g);
}
function careerHint(p:Player):Hint[]{
 const name=(p.fullName||p.name).trim().split(/\s+/).filter(Boolean);
 const firstInitial=name[0]?.[0]?.toUpperCase()??"";
 const surnameInitial=name[name.length-1]?.[0]?.toUpperCase()??"";
 const age=ageOf(p);
 return [
  {id:"position",label:"Position",cost:60,value:positionLabel(p.position)||"Position not recorded",available:!!positionLabel(p.position)},
  {id:"firstInitial",label:"First-name initial",cost:100,value:firstInitial||"Initial not recorded",available:!!firstInitial},
  {id:"surnameInitial",label:"Surname initial",cost:100,value:surnameInitial||"Initial not recorded",available:!!surnameInitial},
  {id:"age",label:"Current age",cost:110,value:age?age+" years old":"Full birth date not recorded",available:!!age},
  {id:"international",label:"International caps",cost:150,value:p.caps===null?"International caps not recorded":fmt(p.caps)+(p.statsScope?" senior caps (source unverified)":" senior international caps"),available:p.caps!==null},
  {id:"nationality",label:"Nationality",cost:200,value:p.nationality||"Nationality not recorded",available:!!p.nationality,flag:!!p.nationality}
 ];
}

export default function CareerFile2Page({dailyDone=false,onDailyComplete}:{dailyDone?:boolean;onDailyComplete?:(score:number)=>void}){
  const [mode,setMode]=useState<Mode>("EASY");
  const [pool,setPool]=useState<Candidate[]>([]);
  const [player,setPlayer]=useState<Player|null>(null);
  const [enrichment,setEnrichment]=useState<CareerFileV2Enrichment|null>(null);
  const [enrichmentLoading,setEnrichmentLoading]=useState(false);
  const [rows,setRows]=useState<Row[]>([]);
  const [guess,setGuess]=useState("");
  const [attempts,setAttempts]=useState(0);
  const [score,setScore]=useState(1000);
  const [revealed,setRevealed]=useState<string[]>([]);
  const [opened,setOpened]=useState<string[]>([]);
  const [unlockedClubs,setUnlockedClubs]=useState<string[]>([]);
  const [status,setStatus]=useState<"playing"|"won"|"lost">("playing");
  const [busy,setBusy]=useState(true);
  const [loadingStage,setLoadingStage]=useState("CONNECTING TO THE PLAYER ARCHIVE");
  const [loadingPlayer,setLoadingPlayer]=useState(false);
  const [error,setError]=useState("");
  const [round,setRound]=useState(0);
  const [note,setNote]=useState("");
  const [copied,setCopied]=useState(false);
  const outcomeRef=useRef<HTMLDivElement|null>(null);
  // Keep the daily-completion flag current without changing the player-loader
  // callback identity. Changing that callback used to rerun the round-reset
  // effect and erase the just-won result when the daily score was awarded.
  const dailyDoneRef=useRef(dailyDone);
  useEffect(()=>{dailyDoneRef.current=dailyDone;},[dailyDone]);
  const seen=useRef<Set<string>>(loadRecentCareerIds());
  // Keep the 95/3/2 practice rotation independent of the capped no-repeat
  // history. Otherwise a reload at 600 recent IDs would reset the slot to 0.
  const practiceDrawCount=useRef<number>(loadPracticeDrawCount());
  const staticPlayers=useRef<Map<string,Player>>(new Map());

  const newPlayer=useCallback(async(deck:Candidate[],selectedMode:Mode)=>{
    const dailyDraw=!dailyDoneRef.current;
    const today=new Date().toISOString().slice(0,10);
    // Stable per-day seed keeps the daily category fixed across reloads.
    const dailySeed="PLAYGROUND-CAREER-FILE:"+today+":"+selectedMode+":MIXED";
    const slot=dailyDraw?Math.floor(Date.parse(today+"T00:00:00Z")/86400000)%100:practiceDrawCount.current%100;
    const desiredPool=poolCategoryForSlot(slot,selectedMode);
    let options:Candidate[]=[];
    let selectedPool=desiredPool;
    staticPlayers.current.clear();
    setLoadingPlayer(true);setLoadingStage("SELECTING A PLAYER FILE");
    if(desiredPool==="PREMIER_LEAGUE"){
      options=deck.filter(candidate=>candidate.poolCategory==="PREMIER_LEAGUE"&&fits(candidate,selectedMode));
    }else{
      const names=desiredPool==="EFL_LEGEND"?EFL_LEGEND_NAMES:WORLD_LEGEND_NAMES;
      setLoadingStage("SEARCHING THE LEGENDS ARCHIVE");
      setNote(desiredPool==="EFL_LEGEND"?"Searching dated English league records and curated EFL legends…":"Loading the curated world legend files…");
      // Both loaders query the same DuckDB-WASM connection. Run them in
      // sequence so prepared statements cannot contend on a single connection.
      // EFL draws are sourced from every historical English tier 2–4 squad
      // record in the archive, not just the curated name list. The curated
      // names remain an additional route for older legends outside squad
      // coverage. Both paths require dated, sourced career records.
      // Start the independent Wikidata request while DuckDB resolves the
      // archive records. The DuckDB reads themselves remain sequential because
      // they share one connection.
      const wikidataPromise=getWikidataCareerPlayersByNames(names).catch(()=>[]);
      const historicalEflRows=desiredPool==="EFL_LEGEND"
        ?await getArchiveEflGamePlayers(400).catch(()=>[])
        :[];
      const curatedArchiveRows=await getArchiveGamePlayersByNames(names,true).catch(()=>[]);
      const archiveRows=Array.from(new Map([...historicalEflRows,...curatedArchiveRows].map(raw=>[raw.id,raw])).values());
      const wikidataRows=await wikidataPromise;
      const archiveById=new Map(archiveRows.map(raw=>[raw.id,raw]));
      const playerById=new Map(wikidataRows.map(player=>[player.id,player]));
      for(const raw of archiveRows){
        const player=archivePlayerToCareerFile(raw);
        if(hasUsableSpecialCareer(makeRows(player)))playerById.set(player.id,player);
      }
      staticPlayers.current=playerById;
      // Keep the weighted categories distinct: a player already present in
      // the Premier League history pool must not be redrawn as an EFL/global
      // special. QIDs are the primary identity key, so this also catches
      // spelling/alias variants across the curated name lists.
      const premierLeagueIds = new Set(deck.map(candidate => candidate.id));
      options=Array.from(playerById.values()).map(player=>{
        const raw=archiveById.get(player.id);
        return raw&&player.statsScope?.startsWith("Wikipedia")?archivePlayerCandidate(player,raw,desiredPool):wikidataPlayerCandidate(player,desiredPool);
      }).filter(candidate=>!premierLeagueIds.has(candidate.id))
        // A name list is not proof of category. EFL files need historical
        // English tier 2–4 evidence and no Premier League evidence; world files
        // need a sourced non-English league or squad record.
        .filter(candidate=>{
          if(desiredPool==="EFL_LEGEND"){
            const raw=archiveById.get(candidate.id);
            // Current club metadata is not evidence of a player's past division.
            // Require a dated career spell overlapping an English tier 2–4 club
            // season, and reject anyone with a documented Premier League spell.
            const player=staticPlayers.current.get(candidate.id);
            const hasEflCareer=raw?.hasEflCareer??player?.hasEflCareer;
            const hasPremierLeagueCareer=raw?.hasPremierLeagueCareer??player?.hasPremierLeagueCareer;
            return (candidate.source==="openfootballbase"||candidate.source==="wikidata")&&
              hasEflCareer===true&&hasPremierLeagueCareer!==true;
          }
          return candidate.region==="INTERNATIONAL";
        })
        .filter(candidate=>{
          if(desiredPool!=="WORLD_LEGEND")return true;
          const player=staticPlayers.current.get(candidate.id);
          const birthYear=player?.birthDate?Number(player.birthDate.slice(0,4)):null;
          return !birthYear||birthYear>=1955;
        })
        .filter(candidate=>fits(candidate,selectedMode))
        .filter(candidate=>{const player=staticPlayers.current.get(candidate.id);return Boolean(player&&hasUsableSpecialCareer(makeRows(player)));});
      if(!options.length){
        setLoadingPlayer(false);
        const category=desiredPool==="EFL_LEGEND"?"EFL-only career files":"international legend files";
        throw new Error("No verified "+category+" are currently available in this difficulty pool. No player from another category has been substituted. Please retry after the archive refresh.");
      }
    }
    if(!options.length){setLoadingPlayer(false);throw new Error("There are no verified player files for "+selectedMode+". Choose another difficulty.");}
    const unused=options.filter(candidate=>!seen.current.has(candidate.id));
    const source=dailyDraw?options:(unused.length?unused:options);
    if(!dailyDraw&&!unused.length){seen.current.clear();persistRecentCareerIds(seen.current);setNote("You have worked through this player pool. The draw has restarted.");}
    const draw=shuffleCandidates(source,Math.min(180,source.length),dailyDraw?dailySeed+":"+selectedPool:undefined);
    setNote("Picking a "+(selectedPool==="PREMIER_LEAGUE"?"Premier League":selectedPool==="EFL_LEGEND"?"EFL legend":"world legend")+" career…");
    try{
      setLoadingStage("CHECKING CAREER RECORDS");
      const eligible=selectedPool==="PREMIER_LEAGUE"
        ?getQuizFcStatEligibleCandidates(draw)
        :draw.filter(candidate=>{const cached=staticPlayers.current.get(candidate.id);return Boolean(cached&&hasUsableSpecialCareer(makeRows(cached)));});
      const ranked=[...eligible].sort((a,b)=>b.statSeasons-a.statSeasons||a.id.localeCompare(b.id));
      let lastProblem="No player in this category had enough sourced career rows.";
      for(const choice of ranked.slice(0,36)){
        setLoadingStage("BUILDING THE CAREER TIMELINE");
        try{
          let record=staticPlayers.current.get(choice.id)??await getQuizFcCareerPlayer(choice.id);
          if(selectedPool==="PREMIER_LEAGUE"){
            try{
              const archiveRows=await getArchiveGamePlayersByNames([record.name]);
              const raw=archiveRows.find(item=>clean(item.name)===clean(record.name));
              if(raw){
                const archiveRecord=archivePlayerToCareerFile(raw);
                const known=new Set(record.spells.map(spell=>clean(spell.club)));
                const extra=archiveRecord.spells.filter(spell=>!known.has(clean(spell.club)));
                record={...record,spells:[...record.spells,...extra].sort((a,b)=>(a.start??9999)-(b.start??9999)||a.seq-b.seq)};
              }
            }catch{/* Retain the validated PL pathway if wider career data is unavailable. */}
          }
          const timeline=makeRows(record);
          const usable=selectedPool==="PREMIER_LEAGUE"?hasOneUsablePLRow(timeline):hasUsableSpecialCareer(timeline);
          if(!timeline.length||!usable){lastProblem="This career did not have enough usable, sourced club records.";continue;}
          seen.current.add(choice.id);persistRecentCareerIds(seen.current);
          if(!dailyDraw){practiceDrawCount.current+=1;persistPracticeDrawCount(practiceDrawCount.current);}
          setPlayer(record);setRows(timeline);setRevealed([]);setOpened([]);
          const firstVisible=timeline[Math.floor(Math.random()*timeline.length)];
          setUnlockedClubs(firstVisible?[firstVisible.id]:[]);
          setRound(n=>n+1);setStatus("playing");setNote("");setGuess("");setAttempts(0);setScore(1000);
          return;
        }catch(problem){lastProblem=problem instanceof Error?problem.message:"Could not read this player's career file.";}
      }
      throw new Error("This draw did not contain a complete player file. Choose Next Player to draw again. "+lastProblem);
    }finally{setLoadingPlayer(false);}
  },[]);
  useEffect(()=>{
    let live=true;setBusy(true);setError("");setLoadingStage("CONNECTING TO THE PLAYER ARCHIVE");
    setPlayer(null);setRows([]);setOpened([]);setUnlockedClubs([]);setRevealed([]);
    setGuess("");setAttempts(0);setScore(1000);setStatus("playing");setNote("");setRound(0);
    (async()=>{
      const list=await getQuizFcCareerCandidates();
      if(!live)return;
      setLoadingStage("PLAYER INDEX READY · PICKING YOUR FILE");
      if(!live)return;
      staticPlayers.current.clear();
      setPool(list);
      await newPlayer(list,mode);
    })().catch(e=>{if(live){setLoadingPlayer(false);setError(e instanceof Error?e.message:"Could not open the player archive.");}})
      .finally(()=>{if(live)setBusy(false);});
    return()=>{live=false;};
  },[mode,newPlayer]);
  useEffect(()=>{
    if(status!=="playing"&&outcomeRef.current){
      outcomeRef.current.scrollIntoView({behavior:"smooth",block:"nearest"});
    }
  },[status]);
  useEffect(()=>{
    if(!player){setEnrichment(null);return;}
    let live=true;setEnrichmentLoading(true);setEnrichment(null);
    getCareerFileV2Enrichment(player.id).then(value=>{if(live)setEnrichment(value);})
      .catch(()=>{if(live)setEnrichment({seasons:[],honours:[],teammates:[]});})
      .finally(()=>{if(live)setEnrichmentLoading(false);});
    return()=>{live=false;};
  },[player?.id]);
  const hints=useMemo(()=>{
    const base=player?careerHint(player):[];
    if(!player||!enrichment)return base;
    const positionCounts=new Map<string,number>();
    for(const season of enrichment.seasons){const label=positionLabel(season.position);if(label)positionCounts.set(label,(positionCounts.get(label)??0)+1);}
    const bestPosition=[...positionCounts.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0];
    const positionHint=base.find(item=>item.id==="position");
    if(positionHint&&bestPosition){positionHint.value=bestPosition+" · most frequently recorded squad position";positionHint.available=true;}
    const latest=[...enrichment.seasons].sort((a,b)=>b.season.localeCompare(a.season))[0];
    const shirt=latest?.shirtNumber;
    const honourText=enrichment.honours.slice(0,5).map(item=>item.kind==="NATIONAL_TITLE"
      ? item.label.replace(/_/g," ")+" "+item.year+" · "+item.detail+" (squad listing, appearance not confirmed)"
      : item.kind==="CLUB_TITLE"
        ? item.label.replace(/_/g," ")+" "+item.year+" · "+item.detail+" (club honour, individual medal not confirmed)"
        : item.label.replace(/_/g," ")+" "+item.year+" · "+item.detail).join("\n");
    const notable=["cristiano ronaldo","lionel messi","wayne rooney","zlatan ibrahimovic","thierry henry","david beckham","ronaldinho","zinedine zidane","kaka","luis suarez","sergio ramos","xavi","andres iniesta","andrea pirlo","steven gerrard","frank lampard","didier drogba","samuel eto'o","neymar","karim benzema","gareth bale","paul scholes","ryan giggs","rio ferdinand","carlos tevez"];
    const teammate=enrichment.teammates.find(item=>notable.includes(item.name.toLocaleLowerCase()))??enrichment.teammates.find(item=>item.name&&item.club&&item.season);
    return [...base,
      {id:"shirtNumber",label:"Shirt number",cost:100,value:shirt===null||shirt===undefined?"Shirt number not recorded":"No. "+shirt+" · "+(latest?.club??"Club not recorded")+" · "+(latest?.season??"Season not recorded"),available:shirt!==null&&shirt!==undefined},
      {id:"sharedSquad",label:"Shared squad clue",cost:140,value:teammate?teammate.name+" · "+teammate.club+" · "+teammate.season:"No shared squad clue recorded",available:!!teammate},
      {id:"honours",label:"Honours & awards",cost:180,value:honourText||"No sourced honours or award records found",available:!!honourText}
    ];
  },[player,enrichment]);
  const visibleRows=rows.filter(row=>unlockedClubs.includes(row.id));
  const goalsAvailable=visibleRows.some(row=>row.goals!==null);
  const assistsAvailable=visibleRows.some(row=>row.assists!==null);
  const left=Math.max(0,10-attempts);
  const unlockClub=(row:Row)=>{
    if(!player||status!=="playing"||unlockedClubs.includes(row.id))return;
    setUnlockedClubs(current=>[...current,row.id]);
    setScore(current=>Math.max(0,current-100));
  };
  const unlock=(hint:Hint)=>{
    if(!player||opened.includes(hint.id)||!hint.available||status!=="playing")return;
    setOpened(v=>[...v,hint.id]);setScore(v=>Math.max(0,v-hint.cost));
  };
  const revealStat=(key:"goals"|"assists")=>{
    if(!player||revealed.includes(key)||status!=="playing")return;
    const cost=100;
    setRevealed(v=>[...v,key]);
    setScore(v=>Math.max(0,v-cost));
  };
  const submit=(event:FormEvent)=>{
    event.preventDefault();if(!player||!guess.trim()||status!=="playing")return;
    if(matches(guess,player)){setStatus("won");setNote("CORRECT — FILE CRACKED. Nice read.");setGuess("");if(!dailyDone)onDailyComplete?.(score);return;}
    const next=attempts+1;setAttempts(next);setScore(v=>Math.max(0,v-50));setNote("NOT QUITE — that name doesn't match. Try another answer.");setGuess("");
    if(next>=10){setStatus("lost");setRevealed(["goals","assists"]);if(!dailyDone)onDailyComplete?.(0);}
  };
  const next=async()=>{
    if(!pool.length)return;
    setPlayer(null);setRows([]);setGuess("");setAttempts(0);setScore(1000);setRevealed([]);setOpened([]);setUnlockedClubs([]);
    setStatus("playing");setNote("");setCopied(false);setError("");
    try{await newPlayer(pool,mode);}catch(e){setLoadingPlayer(false);setError(e instanceof Error?e.message:"Could not load another player.");}
  };
  const share=async()=>{
    const text="PLAYGROUND CAREER FILE 2.0 · "+(player?.name??"Mystery player")+" · "+attempts+"/10 wrong guesses · "+score+" points";
    try{if(navigator.share)await navigator.share({title:"PLAYGROUND Career File 2.0",text});
      else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);setCopied(true);}}
    catch{/* sharing may be cancelled */}
  };

  return <main className="cf-page" id="top">
    <div className="cf-grain" aria-hidden="true"/>
    <header className="cf-compact-header"><a className="cf-brand" href="/">PLAY<span>GROUND</span><b>®</b></a><span>CAREER FILE 2.0 / THE PLAYER ARCHIVE</span></header>
    <section className="cf-mode-area">
      <div className="cf-mode-title"><span>CHOOSE YOUR LEVEL</span><span>THE ARCHIVE SPANS ENGLAND AND EUROPE</span></div>
      <div className="cf-mode-grid">{MODES.map((m,i)=><motion.button key={m.name}
        className={"cf-mode-card "+m.colour+(mode===m.name?" chosen":"")} onClick={()=>setMode(m.name)}
        whileHover={{y:-5,rotate:i%2?1:-1}} whileTap={{scale:.98}}>
        <strong>{m.name}</strong><small>{m.note}</small><small className="cf-mode-count">{pool.length?pool.filter(c=>fits(c,m.name)).length+" PREMIER LEAGUE FILES":"READING PLAYER POOL"}</small><i>{mode===m.name?"SELECTED ✓":"SELECT ↗"}</i>
      </motion.button>)}</div>
    </section>
    <section className="cf-game-area cf-game-area-compact">
      <div className="cf-game-heading cf-game-heading-compact"><div><span>CAREER FILE 2.0 · THE ARCHIVE EDITION</span><strong>Identify the player</strong></div><div className="cf-round-count"><small>ROUND</small><strong>{String(round||1).padStart(3,"0")}</strong></div></div>
      {!error&&(busy||loadingPlayer)&&<div className="cf-loading cf-v2-loading">
        <div className="cf-v2-loader-brand">PLAY<span>GROUND</span><i>®</i></div>
        <b>{loadingStage}</b>
        <div className="cf-v2-progress" role="progressbar" aria-label="Loading player archive"><span/><i>⚽</i></div>
        <small>LOADING YOUR NEXT CAREER FILE</small>
        <p>We’re checking the player archive and building a verified career pathway. This can take a moment on mobile.</p>
      </div>}
      {error&&<div className="cf-error"><strong>THE ARCHIVE HIT A SNAG</strong><p>{error}</p><button onClick={()=>{setError("");setBusy(true);setLoadingStage("RECONNECTING TO THE PLAYER ARCHIVE");getQuizFcCareerCandidates().then(list=>{setPool(list);return newPlayer(list,mode);}).catch(e=>{setLoadingPlayer(false);setError(e instanceof Error?e.message:"Could not open the player archive.");}).finally(()=>setBusy(false));}}>TRY AGAIN ↗</button></div>}
      {player&&!busy&&!loadingPlayer&&<div className="cf-layout">
        <section className="cf-record">
          <div className="cf-record-head"><span>CONFIDENTIAL / FOOTBALL CAREER PATHWAY</span><span>SUBJECT: ████████</span></div>
          <div className="cf-subject"><div><small>IDENTITY HIDDEN</small><strong>THE<br/><em>JOURNEY.</em></strong><span>ONE CLUB SHOWN · OTHERS LOCKED</span></div><div className="cf-crest-stack"><span>PG</span><span>?</span><span>90</span></div></div>
          <div className="cf-timeline-toolbar cf-pathway-toolbar">
            <div><b>CLUB PATHWAY</b><small>ONE CAREER CLUB REVEALED AT RANDOM · UNLOCK THE REST</small></div>
            <div className="cf-stat-unlocks">
              <button onClick={()=>revealStat("goals")} disabled={status!=="playing"||revealed.includes("goals")||!goalsAvailable}> {revealed.includes("goals")?"GOALS SHOWN ✓":goalsAvailable?"REVEAL GOALS · −100 PTS":"GOALS NOT RECORDED"}</button>
              <button onClick={()=>revealStat("assists")} disabled={status!=="playing"||revealed.includes("assists")||!assistsAvailable}> {revealed.includes("assists")?"ASSISTS SHOWN ✓":assistsAvailable?"REVEAL ASSISTS · −100 PTS":"ASSISTS NOT RECORDED"}</button>
            </div>
          </div>
          <div className="cf-table-wrap"><table className="cf-table cf-pathway-table"><thead><tr><th>CLUB PATHWAY</th><th>APPS</th><th>GOALS</th><th>ASSISTS</th></tr></thead>
            <tbody>{rows.map((r,i)=>{
              const isVisible=unlockedClubs.includes(r.id);
              return <motion.tr key={r.id} className={isVisible?"":"cf-locked-row"}
                initial={{opacity:0,x:-8}} animate={{opacity:1,x:0}} transition={{delay:Math.min(i*.025,.35)}}>
                <td>{isVisible?<><span className="cf-v2-clubline"><ClubBadge name={r.club} size={34}/><strong>{r.club}</strong></span><small className="cf-pathway-years">{r.season}</small>{r.loan&&<small className="cf-loan">LOAN</small>}</>:<button type="button" className="cf-club-unlock" onClick={()=>unlockClub(r)} disabled={status!=="playing"} aria-label="Unlock hidden club and dates for 100 points"><span className="cf-club-unlock-copy"><strong>HIDDEN CLUB</strong><small>DATES LOCKED</small></span><span className="cf-club-unlock-cost"><b>−100</b><small>PTS</small><i>↗</i></span></button>}</td>
                <td>{isVisible?fmt(r.apps):"•••"}</td>
                <td>{isVisible?<span className={status!=="playing"||revealed.includes("goals")||r.goals===null?"":"cf-blur"}>{fmt(r.goals)}</span>:"•••"}</td>
                <td>{isVisible?<span className={status!=="playing"||revealed.includes("assists")||r.assists===null?"":"cf-blur"}>{fmt(r.assists)}</span>:"•••"}</td>
              </motion.tr>;
            })}</tbody></table></div>
          <section className="cf-v2-timeline">
            <div className="cf-v2-timeline-head"><span>CAREER TIMELINE</span><small>{visibleRows.length} / {rows.length} CLUB SPELLS REVEALED</small></div>
            <div className="cf-v2-timeline-track">{visibleRows.map((row,index)=><div className="cf-v2-timeline-stop" key={row.id}>
              <span className="cf-v2-timeline-node"><ClubBadge name={row.club} size={42}/></span>
              <strong>{row.club}</strong><small>{row.season}</small>{row.loan&&<i>LOAN</i>}
              {index<visibleRows.length-1&&<span className="cf-v2-timeline-link"/>}
            </div>)}</div>
            {player.nationality&&<div className="cf-v2-nationality"><CountryFlag name={player.nationality}/><span>PLAYER NATIONALITY</span><b>{player.nationality}</b></div>}
          </section>
          <div className="cf-record-foot"><span>{player.statsScope?.startsWith("Wikidata")?"APPS / GOALS / ASSISTS: NOT IN WIKIDATA CAREER RECORD":player.statsScope?"APPS / GOALS: WIKIPEDIA CLUB-SPELL TOTALS · UNVERIFIED":"APPS / GOALS / ASSISTS: PREMIER LEAGUE LEAGUE TOTALS"}</span><span>— = NOT RECORDED</span></div>
          <div className="cf-source-note">{player.statsScope?.startsWith("Wikidata")?"This career pathway uses Wikidata club-membership records. Club affiliations and dates may be incomplete; appearances, goals and assists are not provided by this source.":player.statsScope?"EFL and world-legend appearances and goals are sourced from Wikipedia senior-career club-spell infoboxes. These figures are unverified and are not directly comparable with Premier League league-only statistics. Assists are not included for these files until complete, comparable data is available.":"Premier League league appearances, goals and assists (1992/93 onward). Cup, European and EFL figures are excluded. Club dates are first and last recorded PL seasons, not exact transfer dates; gaps remain unrecorded. Missing figures remain unrecorded."} <a href={player.wikipediaUrl} target="_blank" rel="noreferrer">OPEN PLAYER IDENTITY ↗</a></div>
        </section>
        <aside className="cf-side">
          <div className="cf-scorecard"><div><small>YOUR SCORE</small><strong>{score.toLocaleString("en-GB")}<i> PTS</i></strong></div><div><small>GUESSES LEFT</small><strong>{left}<i> / 10</i></strong></div>
            <div className="cf-score-track"><motion.i animate={{width:score/1000*100+"%"}}/></div></div>
          <section className="cf-side-panel cf-guess-panel"><span className="cf-side-kicker">MAKE YOUR CALL</span><label htmlFor="cf-guess">WHO IS THE PLAYER?</label>
            <form onSubmit={submit} className="cf-answer-form"><input id="cf-guess" type="text" autoFocus value={guess} onChange={e=>setGuess(e.target.value)}
                onKeyDown={event=>{if(event.key==="Enter"&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}
                placeholder="Full name or surname…" disabled={status!=="playing"} autoComplete="off" enterKeyHint="go" aria-label="Enter the player's full name or surname"
                style={{background:"#f3f5ed",color:"#14201d",caretColor:"#14201d",WebkitTextFillColor:"#14201d",opacity:1}}/>
              <button type="submit" disabled={!guess.trim()||status!=="playing"}
                style={{background:guess.trim()&&status==="playing"?"#d5ff67":"#64746a",color:guess.trim()&&status==="playing"?"#14201d":"#f3f5ed",opacity:1}}>LOCK IT IN ↗</button></form>
            <div className="cf-guess-rules"><span>10 GUESSES</span><span>−50 PTS / WRONG ANSWER</span></div>
            {note&&<motion.p className={"cf-message "+(status==="won"?"correct":"")} role="status" aria-live="polite" aria-atomic="true" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}}>{note}</motion.p>}
            {status!=="playing"&&<div ref={outcomeRef} className={"cf-outcome "+status} role="status" aria-live="polite"><span>{status==="won"?"CORRECT ANSWER · FILE CRACKED":"CASE CLOSED"}</span><strong>{player.name}</strong>
              <p>{status==="won"?"You found the player with "+score+" points.":"The player was "+player.name+". The complete record is now revealed."}</p>
              <button onClick={share}>{copied?"COPIED ✓":"SHARE RESULT ↗"}</button></div>}
          </section>
          <section className="cf-side-panel cf-hints"><div className="cf-hint-head"><span className="cf-side-kicker">THE INTELLIGENCE ROOM</span><span>{enrichmentLoading?"SYNCING ARCHIVE…":"SPEND TO REVEAL"}</span></div>
            {hints.filter(h=>h.available).map(h=><div className="cf-hint-row" key={h.id}><div><b>{h.label}</b>{opened.includes(h.id)&&<p>{h.flag&&<CountryFlag name={h.value} className="cf-hint-flag"/>}{h.value}</p>}</div>
              <button onClick={()=>unlock(h)} disabled={!h.available||opened.includes(h.id)||status!=="playing"}>{opened.includes(h.id)?"UNLOCKED ✓":h.available?"−"+h.cost+" PTS ↗":"NO DATA"}</button></div>)}
          </section>
          <div className="cf-side-actions"><button onClick={next} disabled={busy||loadingPlayer||!pool.length}>{loadingPlayer?"LOADING…":"NEXT PLAYER ↗"}</button><span>USED FILES ARE AVOIDED UNTIL THE DRAW REFRESHES.</span></div>
        </aside>
      </div>}
    </section>
    <footer className="cf-footer cf-footer-compact"><a href="/">PLAYGROUND®</a><span>FOOTBALL, PLAYED DIFFERENTLY.</span></footer>
  </main>;
}
