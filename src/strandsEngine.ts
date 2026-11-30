export type StrandsHintTier = 1 | 2 | 3;

export const STRANDS_THEME_LIBRARY = [
  { id:"pl-strikers", label:"PREMIER LEAGUE STRIKERS", family:"STRIKERS & GOALSCORERS", description:"Past and present Premier League forwards." },
  { id:"midfield-present", label:"ICONIC MIDFIELDERS: PRESENT", family:"MIDFIELD MASTERS", description:"Midfielders still active in the modern game." },
  { id:"midfield-past", label:"ICONIC MIDFIELDERS: PAST", family:"MIDFIELD MASTERS", description:"Retired midfielders remembered for their influence." },
  { id:"pl-defenders", label:"PREMIER LEAGUE DEFENDERS", family:"DEFENSIVE LEGENDS", description:"Defenders with Premier League club careers." },
  { id:"goalkeepers", label:"GOALKEEPING GREATS", family:"BETWEEN THE STICKS", description:"Recognisable goalkeepers from different eras." },
  { id:"english-icons", label:"ENGLISH FOOTBALL ICONS", family:"ENGLISH GAME", description:"English players from the domestic game." },
  { id:"european-icons", label:"EUROPEAN FOOTBALL ICONS", family:"EUROPEAN NIGHTS", description:"Players with careers across Europe's major leagues." },
  { id:"liverpool-icons", label:"LIVERPOOL CULT HEROES", family:"CLUB FILES", description:"Players whose careers included Liverpool." },
  { id:"arsenal-icons", label:"ARSENAL CULT HEROES", family:"CLUB FILES", description:"Players whose careers included Arsenal." },
  { id:"manchester-icons", label:"MANCHESTER CLUB LEGENDS", family:"CLUB FILES", description:"Players whose careers included a Manchester club." },
  { id:"chelsea-icons", label:"CHELSEA ICONS", family:"CLUB FILES", description:"Players whose careers included Chelsea." },
  { id:"world-stars", label:"WORLD FOOTBALL STARS", family:"INTERNATIONAL", description:"International names from across the football world." }
] as const;

const BONUS_WORDS = new Set([
  "football","soccer","goal","goals","keeper","striker","defender","midfielder","winger","captain","manager","coach","referee","stadium","pitch","grass","match","league","cup","final","semi","derby","rival","tackle","header","penalty","corner","freekick","offside","assist","save","clean","sheet","hat","trick","boot","golden","silver","bronze","transfer","window","loan","contract","academy","youth","reserve","bench","sub","substitute","formation","tactic","press","counter","attack","defence","defense","pass","cross","dribble","finish","volley","brace","winner","champion","champions","europe","european","world","international","england","brazil","france","spain","italy","germany","portugal","argentina","netherlands","belgium","scotland","wales","ireland","liverpool","arsenal","chelsea","tottenham","everton","newcastle","brighton","fulham","brentford","westham","burnley","leeds","sunderland","wolves","nottingham","forest","manchester","united","city","barcelona","madrid","juventus","milan","inter","bayern","dortmund","ajax","porto","benfica","celtic","rangers","villa","palace","bournemouth","sheffield","ipswich","leicester","watford","norwich","middlesbrough","blackburn","bolton","stoke","swansea","cardiff","derby","coventry","reading","qpr","luton","huddersfield","wigan","peterborough","oxford","charlton","portsmouth","plymouth","stockport","barnsley","rooney","gerrard","lampard","henry","shearer","drogba","torres","ronaldo","messi","salah","kane","haaland","foden","saka","rice","beckham","terry","vidic","ferdinand","carragher","owen","fowler","aguero","silva","modric","xavi","iniesta","pirlo","kaka","vieira","pires","bergkamp","zola","cantona","keane","scholes","giggs","cole","defoe","vardy","sterling","rashford","son","mane","firmino","alisson","robertson","trent","rodri","bellingham"
]);

type HintPlayer = {
  name:string; surname:string; nationality?:string; position?:string;
  clubs?:string[]; active?:boolean; caps?:number|null;
};

const positionName = (position?:string) => ({
  GK:"goalkeeper", DEF:"defender", MID:"midfielder", FWD:"forward"
} as Record<string,string>)[position??""] ?? "footballer";

export function isStrandsBonusWord(
  raw:string,
  players:HintPlayer[],
  answers:string[]
):boolean {
  const word=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");
  if(word.length<3 || answers.some(a=>a.toLowerCase()===word))return false;
  if(BONUS_WORDS.has(word))return true;
  return players.some(p=>{
    const surname=p.surname.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");
    return surname===word;
  });
}

export function strandsScoutHint(
  surname:string,
  players:HintPlayer[],
  tier:StrandsHintTier
):string {
  const key=surname.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");
  const player=players.find(p=>p.surname.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"")===key);
  if(!player){
    if(tier===1)return "Think about the player's position and the era they played in.";
    if(tier===2)return "Look closely at the letters: this is a recognisable football surname.";
    return "The answer begins with "+surname[0]+".";
  }
  const clubs=[...new Set((player.clubs??[]).filter(c=>c&&c!=="Unknown club"&&c!=="Retired"))];
  if(tier===1){
    const club=clubs[clubs.length-1]??clubs[0];
    return (player.active?"A current ":"A former ")+positionName(player.position)+
      (player.nationality&&player.nationality!=="Unlisted"?" from "+player.nationality:"")+
      (club?" with a career spell at "+club+".":".");
  }
  if(tier===2){
    const notable=clubs.slice(-3);
    if(notable.length>=2)return "Career trail: "+notable.join(" → ")+".";
    if(clubs.length===1)return "A "+positionName(player.position)+" whose senior career includes "+clubs[0]+".";
    return player.caps? "This player represented their country at international level.":"Think about their club career and playing position.";
  }
  return "Letter assist: the surname starts with "+player.surname[0]+".";
}
