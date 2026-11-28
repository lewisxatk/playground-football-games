const normalise = value => String(value ?? "").toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
const CLUB_KEY_ALIASES={
 afcbournemouth:"bournemouth",brighton:"brightonhovealbion",brightonandhovealbion:"brightonhovealbion",
 mancity:"manchestercity",manutd:"manchesterunited",qpr:"queensparkrangers",
 spurs:"tottenhamhotspur",wolves:"wolverhamptonwanderers",
 intermilan:"inter",acmilan:"milan",fcbarcelona:"barcelona",atletico:"atleticomadrid",
 bayern:"bayernmunich",psg:"parissaintgermain",fcporto:"porto"
};
const clubKey=value=>{
 const key=normalise(value).replace(/^afc/,"").replace(/(?:footballclub|fc|afc)$/,"");
 return CLUB_KEY_ALIASES[key]??key;
};
const NATION_LABELS={
 eng:"England",england:"England",sco:"Scotland",scotland:"Scotland",wal:"Wales",wales:"Wales",
 nir:"Northern Ireland",northernireland:"Northern Ireland",irl:"Ireland",ire:"Ireland",ireland:"Ireland",
 fra:"France",france:"France",ned:"Netherlands",netherlands:"Netherlands",usa:"USA",unitedstates:"USA",
 den:"Denmark",denmark:"Denmark",ita:"Italy",italy:"Italy",nor:"Norway",norway:"Norway",esp:"Spain",spain:"Spain",
 nga:"Nigeria",nigeria:"Nigeria",bel:"Belgium",belgium:"Belgium",ger:"Germany",germany:"Germany",
 bra:"Brazil",brazil:"Brazil",arg:"Argentina",argentina:"Argentina",aus:"Australia",australia:"Australia",
 jam:"Jamaica",jamaica:"Jamaica",civ:"Ivory Coast",ivorycoast:"Ivory Coast",sen:"Senegal",senegal:"Senegal",
 gha:"Ghana",ghana:"Ghana",cro:"Croatia",croatia:"Croatia",srb:"Serbia",serbia:"Serbia",
 pol:"Poland",poland:"Poland",swe:"Sweden",sweden:"Sweden",sui:"Switzerland",switzerland:"Switzerland",
 aut:"Austria",austria:"Austria",tur:"Turkey",turkey:"Turkey",mex:"Mexico",mexico:"Mexico",
 jpn:"Japan",japan:"Japan",kor:"South Korea",southkorea:"South Korea",cmr:"Cameroon",cameroon:"Cameroon",
 egy:"Egypt",egypt:"Egypt",rsa:"South Africa",zaf:"South Africa",southafrica:"South Africa",
 can:"Canada",canada:"Canada",col:"Colombia",colombia:"Colombia",uru:"Uruguay",uruguay:"Uruguay",
 chi:"Chile",chile:"Chile",par:"Paraguay",paraguay:"Paraguay",per:"Peru",peru:"Peru",ecu:"Ecuador",ecuador:"Ecuador",
 gre:"Greece",greece:"Greece",por:"Portugal",portugal:"Portugal",slo:"Slovenia",slovenia:"Slovenia",
 svk:"Slovakia",slovakia:"Slovakia",ukr:"Ukraine",ukraine:"Ukraine",rou:"Romania",rom:"Romania",romania:"Romania",
 bul:"Bulgaria",bulgaria:"Bulgaria",hun:"Hungary",hungary:"Hungary",cze:"Czech Republic",czechrepublic:"Czech Republic",
 isr:"Israel",israel:"Israel",mar:"Morocco",morocco:"Morocco",alg:"Algeria",algeria:"Algeria",
 tun:"Tunisia",tunisia:"Tunisia",mli:"Mali",mali:"Mali",gui:"Guinea",guinea:"Guinea",gam:"Gambia",gambia:"Gambia"
};
const nationLabel=value=>NATION_LABELS[normalise(value)]??String(value??"").trim();
export function displayNationLabel(value){return nationLabel(value);}
export function gridBoardHistoryKey(difficulty,clueSignature){return String(difficulty)+"|"+String(clueSignature);}

function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function shuffle(items,seed){const a=[...items],r=rng(seed);for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const PREMIER_LEAGUE_CLUBS=new Set(["arsenal","aston villa","barnsley","birmingham city","blackburn rovers","blackpool","bolton wanderers","bournemouth","afc bournemouth","bradford city","brighton","brighton and hove albion","brighton hove albion","burnley","cardiff city","charlton athletic","chelsea","coventry city","crystal palace","derby county","everton","fulham","huddersfield town","hull city","ipswich town","leeds united","leicester city","liverpool","manchester city","manchester united","man city","man utd","middlesbrough","newcastle united","norwich city","nottingham forest","oldham athletic","portsmouth","queens park rangers","qpr","reading","sheffield united","sheffield wednesday","southampton","stoke city","sunderland","swansea city","tottenham hotspur","spurs","watford","west bromwich albion","west ham united","wigan athletic","wimbledon","wolverhampton wanderers","wolves"].map(clubKey));
export function canCompleteGridAfterPick(cells,chosenCell,usedPlayerIds,chosenPlayerId,completedCellIndices=[]){
 if(!Array.isArray(cells)||chosenCell<0||chosenCell>=cells.length||!Array.isArray(completedCellIndices))return false;
 const unavailable=new Set([...usedPlayerIds,String(chosenPlayerId)]);
 const completed=new Set(completedCellIndices);
 const remaining=cells.filter((_,index)=>index!==chosenCell&&!completed.has(index))
  .map(cell=>cell.filter(player=>player?.archiveId&&!unavailable.has(String(player.archiveId))));
 return assignDistinctAnswers(remaining)!==null;
}
export function assignDistinctAnswers(cells){
 if(!Array.isArray(cells))return null;
 if(cells.length===0)return [];
 if(cells.some(cell=>!Array.isArray(cell)))return null;
 const playerToCell=new Map(),cellToPlayer=Array(cells.length);
 const order=cells.map((c,i)=>({i,candidates:[...new Map(c.filter(p=>p?.archiveId).map(p=>[p.archiveId,p])).values()]})).sort((a,b)=>a.candidates.length-b.candidates.length);
 const assign=(cell,seen)=>{for(const player of order.find(entry=>entry.i===cell).candidates){const id=player.archiveId;if(seen.has(id))continue;seen.add(id);const previous=playerToCell.get(id);if(!previous||assign(previous.cell,seen)){playerToCell.set(id,{player,cell});cellToPlayer[cell]=player;return true;}}return false;};
 for(const entry of order)if(!assign(entry.i,new Set()))return null;
 return cellToPlayer.every(Boolean)?cellToPlayer:null;
}
const gridIndexCache=new WeakMap();
export let gridGenerationDiagnostics=null;
export function buildGridPuzzle(players,difficulty,kind,seed){
 let index=gridIndexCache.get(players);
 if(!index){
 const clubPlayers=new Map(),nationPlayers=new Map(),clubNames=new Map(),nationNames=new Map(),clubPairs=new Map(),clubNationPairs=new Map(),clubNeighbors=new Map();
 for(const player of players){
  const rawClubs=[...new Set((player.clubs??[]).filter(Boolean))];
  const clubs=[...new Set(rawClubs.map(clubKey).filter(Boolean))],rawNation=player.nationality;
  const nation=rawNation&&rawNation!=="Unlisted"?nationLabel(rawNation):"";
  if(nation){const nk=normalise(nation);nationNames.set(nk,nation);const list=nationPlayers.get(nk)??[];list.push(player);nationPlayers.set(nk,list);}
  for(const ck of clubs){
   const display=rawClubs.filter(club=>clubKey(club)===ck).sort((a,b)=>b.length-a.length)[0]??ck;
   if(!clubNames.has(ck)||display.length>(clubNames.get(ck)?.length??0))clubNames.set(ck,display);
   const list=clubPlayers.get(ck)??[];list.push(player);clubPlayers.set(ck,list);
   if(nation){const key=ck+"::"+normalise(nation),matches=clubNationPairs.get(key)??[];matches.push(player);clubNationPairs.set(key,matches);}
  }
  for(let a=0;a<clubs.length;a++)for(let b=a+1;b<clubs.length;b++){const ka=clubs[a],kb=clubs[b];if(!ka||!kb||ka===kb)continue;const key=[ka,kb].sort().join("::"),list=clubPairs.get(key)??[];list.push(player);clubPairs.set(key,list);const as=clubNeighbors.get(ka)??new Set();as.add(kb);clubNeighbors.set(ka,as);const bs=clubNeighbors.get(kb)??new Set();bs.add(ka);clubNeighbors.set(kb,bs);}
 }
 index={clubPlayers,nationPlayers,clubNames,nationNames,clubPairs,clubNationPairs,clubNeighbors};
 gridIndexCache.set(players,index);
 }
 const {clubPlayers,nationPlayers,clubNames,nationNames,clubPairs,clubNationPairs,clubNeighbors}=index;
 const easy=difficulty==="EASY",minPool=easy?3:1;
 const EUROPEAN_CLUBS=new Set(["ajax","psv","feyenoord","real madrid","barcelona","atletico madrid","athletic bilbao","sevilla","valencia","villarreal","bayern munich","borussia dortmund","bayer leverkusen","rb leipzig","schalke 04","juventus","inter","inter milan","ac milan","napoli","roma","lazio","paris saint-germain","psg","marseille","monaco","benfica","porto","sporting cp","celtic","rangers","galatasaray","fenerbahce","besiktas"].map(clubKey));
 const isPrem=key=>PREMIER_LEAGUE_CLUBS.has(clubKey(key)); const isEuropean=key=>EUROPEAN_CLUBS.has(clubKey(key));
 const clubKeys=[...clubPlayers.entries()].filter(([,v])=>v.length>=minPool).map(([k])=>k),nationKeys=[...nationPlayers.entries()].filter(([,v])=>v.length>=minPool).map(([k])=>k);
 const clubRarity=k=>clubPlayers.get(k)?.length??0,nationRarity=k=>nationPlayers.get(k)?.length??0;
 const rowKeys=[...clubKeys].filter(isPrem).sort((a,b)=>easy?clubRarity(b)-clubRarity(a):clubRarity(a)-clubRarity(b));
 const colKeys=kind==="PREM_NATION"?nationKeys.sort((a,b)=>easy?nationRarity(b)-nationRarity(a):nationRarity(a)-nationRarity(b)):[...clubKeys].filter(kind==="PREM_PREM"?isPrem:isEuropean).sort((a,b)=>easy?clubRarity(b)-clubRarity(a):clubRarity(a)-clubRarity(b));
 if(rowKeys.length<4||colKeys.length<4)return null;
 const rowPool=rowKeys.slice(0,easy?120:180),colPool=kind==="PREM_NATION"?colKeys:colKeys.slice(0,180);let best=null;
 // Nation boards are built from nationality columns with at least four
 // Premier League clubs having two/three distinct eligible players each.
 const minCellCandidates=easy?3:2;
 const nationCoverage=new Map();
 if(kind==="PREM_NATION"){
  for(const nation of colPool){
   const rows=rowPool.filter(row=>(clubNationPairs.get(row+"::"+nation)?.length??0)>=minCellCandidates);
   if(rows.length>=4)nationCoverage.set(nation,rows.length);
  }
 }
 const allEligibleNations=[...nationCoverage.keys()];
 const coverageFloor=Math.max(8,Math.ceil(rowPool.length*.45));
 const wellConnectedNations=allEligibleNations.filter(nation=>(nationCoverage.get(nation)??0)>=coverageFloor);
 const eligibleNationPool=(wellConnectedNations.length>=4?wellConnectedNations:allEligibleNations)
  .sort((a,b)=>(nationCoverage.get(b)??0)-(nationCoverage.get(a)??0)||
    (easy?nationRarity(b)-nationRarity(a):nationRarity(a)-nationRarity(b)));
 const attempts=kind==="PREM_NATION"?1200:600;
 const diagnostics={difficulty,kind,eligibleNationCount:eligibleNationPool.length,rowPoolCount:rowPool.length,columnPoolCount:colPool.length,attempts,attemptsWithFourColumns:0,attemptsWithFourRows:0,completeIntersectionBoards:0,distinctAssignments:0};
 for(let attempt=0;attempt<attempts;attempt++){
  let chosenRows=[],chosenCols=[];
  if(kind==="PREM_NATION"){
   const nationWindow=eligibleNationPool.slice(0,Math.min(eligibleNationPool.length,easy?100:120));
   chosenCols=shuffle(nationWindow,seed+attempt*37+7).slice(0,4);
   if(chosenCols.length!==4)continue;
   diagnostics.attemptsWithFourColumns++;
   const commonRows=rowPool.filter(row=>chosenCols.every(nation=>(clubNationPairs.get(row+"::"+nation)?.length??0)>=minCellCandidates));
   if(commonRows.length<4)continue;
   diagnostics.attemptsWithFourRows++;
   chosenRows=shuffle(commonRows,seed+attempt*19+13).slice(0,4);
  }else{
   chosenCols=shuffle(colPool,seed+attempt*37+7).slice(0,4);
   const common=rowPool.filter(row=>chosenCols.every(col=>(clubPairs.get([row,col].sort().join("::"))?.length??0)>=minCellCandidates));
   chosenRows=shuffle(common,seed+attempt*19+13).slice(0,4);
  }
  if(chosenCols.length!==4||chosenRows.length!==4)continue;
  const hasFormerClub=chosenRows.some(key=>PREMIER_LEAGUE_CLUBS.has(key));
  const hasRareNation=kind==="PREM_NATION"&&chosenCols.some(key=>nationRarity(key)<=18);
  const answers=chosenRows.map(row=>chosenCols.map(col=>kind==="PREM_NATION"?(clubNationPairs.get(row+"::"+col)??[]):(clubPairs.get([row,col].sort().join("::"))??[])));
  if(answers.some(row=>row.some(cell=>cell.length<minCellCandidates)))continue;
  diagnostics.completeIntersectionBoards++;
  const flat=answers.flat(),solutions=assignDistinctAnswers(flat);if(!solutions)continue;
  diagnostics.distinctAssignments++;
  const counts=flat.map(cell=>cell.length),min=Math.min(...counts),max=Math.max(...counts),average=counts.reduce((sum,n)=>sum+n,0)/counts.length;
  const quality=easy?-Math.abs(average-7)*12+min*3-max*.2:-max*8+min*3+(hasFormerClub?30:0)+(hasRareNation?18:0);
  const puzzle={rows:chosenRows.map(k=>clubNames.get(k)??k),columns:chosenCols.map(k=>kind==="PREM_NATION"?(nationNames.get(k)??k):(clubNames.get(k)??k)),rowKind:"club",columnKind:kind==="PREM_NATION"?"nation":"club",answers,solutions,quality};
  if(!best||quality>best.quality)best=puzzle;
  if(easy?min>=minCellCandidates&&max<=18&&average>=4&&average<=11:min>=minCellCandidates&&max<=10)break;
 }
 gridGenerationDiagnostics=diagnostics;
 return best;
}
export function archiveSeedHash(value){let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}return hash>>>0;}
export function sampleStaticPlayers(allPlayers,seed,limit=3200){return [...allPlayers].sort((a,b)=>archiveSeedHash(seed+":"+a.id)-archiveSeedHash(seed+":"+b.id)).slice(0,limit).map(p=>({...p,archiveId:p.id}));}
