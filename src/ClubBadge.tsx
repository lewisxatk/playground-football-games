import { useEffect, useState } from "react";

const INDEX_URL = "/data/club-badges-index.json";
const RAW_ROOT = "https://raw.githubusercontent.com/JoseArroyave/football-logos/refs/heads/main/";
type LogoEntry = { path: string; key: string; country: string };
let indexPromise: Promise<LogoEntry[]> | null = null;

const normalise = (value: string) => value.toLocaleLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ")
  .replace(/[^a-z0-9]/g, "");

const aliases: Record<string, string> = {
  "liverpool": "logos/england/Liverpool_FC.svg",
  "manchesterunited": "logos/england/Manchester_United.svg",
  "manutd": "logos/england/Manchester_United.svg",
  "manchestercity": "logos/england/Manchester_City.svg",
  "mancity": "logos/england/Manchester_City.svg",
  "arsenal": "logos/england/Arsenal.svg",
  "chelsea": "logos/england/Chelsea.svg",
  "tottenham": "logos/england/Tottenham.svg",
  "tottenhamhotspur": "logos/england/Tottenham.svg",
  "spurs": "logos/england/Tottenham.svg",
  "real madrid": "logos/spain/Real_Madrid.svg",
  "realmadrid": "logos/spain/Real_Madrid.svg",
  "barcelona": "logos/spain/Barcelona.svg",
  "fcbarcelona": "logos/spain/Barcelona.svg",
  "atleticomadrid": "logos/spain/Atletico_Madrid.svg",
  "atletico": "logos/spain/Atletico_Madrid.svg",
  "bayernmunich": "logos/germany/Bayern_Munich.svg",
  "bayern": "logos/germany/Bayern_Munich.svg",
  "parissaintgermain": "logos/france/PSG.svg",
  "psg": "logos/france/PSG.svg",
  "juventus": "logos/italy/Juventus.svg",
  "napoli": "logos/italy/Napoli.svg",
  "asroma": "logos/italy/AS_Roma.svg",
  "roma": "logos/italy/AS_Roma.svg",
  "inter": "logos/italy/Inter.svg",
  "intermilan": "logos/italy/Inter.svg",
  "acmilan": "logos/italy/Milan.svg",
  "milan": "logos/italy/AC_Milan.svg",
  "borussiadortmund": "logos/germany/Borussia_Dortmund.svg",
  "dortmund": "logos/germany/Borussia_Dortmund.svg",
  "bayerleverkusen": "logos/germany/Bayer_Leverkusen.svg",
  "leverkusen": "logos/germany/Bayer_Leverkusen.svg",
  "ajax": "logos/netherlands/Ajax.svg",
  "psv": "logos/netherlands/PSV.svg",
  "feyenoord": "logos/netherlands/Feyenoord.svg",
  "sportingcp": "logos/portugal/Sporting_CP.svg",
  "fcporto": "logos/portugal/FC_Porto.svg",
  "psveindhoven": "logos/netherlands/PSV_Eindhoven.svg",
  "benfica": "logos/portugal/Benfica.svg",
  "porto": "logos/portugal/Porto.svg",
  "celtic": "logos/scotland/Celtic.svg",
  "rangers": "logos/scotland/Rangers.svg"
};

async function loadIndex(): Promise<LogoEntry[]> {
  if (!indexPromise) {
    indexPromise = fetch(INDEX_URL, { cache: "force-cache" })
      .then(async response => {
        if (!response.ok) throw new Error("Badge index unavailable");
        const paths = await response.json() as string[];
        return paths.map(path => {
          const bits = path.split("/");
          const filename = bits[bits.length - 1].replace(/\.svg$/i, "").replace(/_/g, " ");
          return { path, key: normalise(filename), country: bits[1] ?? "" };
        });
      }).catch(() => {
        indexPromise = null;
        return [];
      });
  }
  return indexPromise;
}

function resolve(entries: LogoEntry[], club: string, country?: string) {
  const key = normalise(club);
  if (!key) return "";
  const alias = aliases[key];
  if (alias) return alias;
  const exact = entries.filter(item => item.key === key);
  if (exact.length) return exact.find(item => country && item.country === country.toLowerCase())?.path ?? exact[0].path;

  const strip = (value: string) => value.replace(/(footballclub|fc|cf|afc|sc|ac)$/g, "");
  const loose = entries.filter(item => strip(item.key) === strip(key));
  if (loose.length) return loose.find(item => country && item.country === country.toLowerCase())?.path ?? loose[0].path;
  return "";
}

export function ClubBadge({ name, country, size = 34, className = "" }: {
  name: string; country?: string; size?: number; className?: string;
}) {
  const [path, setPath] = useState("");
  useEffect(() => {
    let live = true;
    loadIndex().then(entries => {
      if (live) setPath(resolve(entries, name, country));
    });
    return () => { live = false; };
  }, [name, country]);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0] ?? "").join("").toUpperCase();
  return <span className={"pg-club-badge " + className} style={{ width: size, height: size }} title={name} aria-label={name}>
    {path
      ? <img src={RAW_ROOT + path} alt={name + " badge"} loading="lazy" />
      : <b>{initials || "FC"}</b>}
  </span>;
}

const FLAG_EMOJI: Record<string,string> = {
  "England":"🇬🇧","Wales":"🇬🇧","Scotland":"🇬🇧","Northern Ireland":"🇬🇧",
  "Argentina":"🇦🇷","Australia":"🇦🇺","Belgium":"🇧🇪","Brazil":"🇧🇷","Cameroon":"🇨🇲","Croatia":"🇭🇷",
  "Denmark":"🇩🇰","Egypt":"🇪🇬","France":"🇫🇷","Germany":"🇩🇪","Ghana":"🇬🇭","Ireland":"🇮🇪","Jamaica":"🇯🇲","South Africa":"🇿🇦","Austria":"🇦🇹","Turkey":"🇹🇷","Canada":"🇨🇦","Colombia":"🇨🇴","Chile":"🇨🇱","Paraguay":"🇵🇾","Peru":"🇵🇪","Ecuador":"🇪🇨","Greece":"🇬🇷","Slovenia":"🇸🇮","Slovakia":"🇸🇰","Ukraine":"🇺🇦","Romania":"🇷🇴","Bulgaria":"🇧🇬","Hungary":"🇭🇺","Czech Republic":"🇨🇿","Israel":"🇮🇱","Morocco":"🇲🇦","Algeria":"🇩🇿","Tunisia":"🇹🇳","Mali":"🇲🇱","Guinea":"🇬🇳","Gambia":"🇬🇲",
  "Ivory Coast":"🇨🇮","Italy":"🇮🇹","Japan":"🇯🇵","Mexico":"🇲🇽","Netherlands":"🇳🇱","Nigeria":"🇳🇬",
  "Norway":"🇳🇴","Poland":"🇵🇱","Portugal":"🇵🇹","Senegal":"🇸🇳","Serbia":"🇷🇸",
  "South Korea":"🇰🇷","Spain":"🇪🇸","Sweden":"🇸🇪","Switzerland":"🇨🇭","Uruguay":"🇺🇾","USA":"🇺🇸"
};
const FLAG_CODE: Record<string,string> = {
  "Argentina":"ar","Australia":"au","Belgium":"be","Brazil":"br","Cameroon":"cm","Croatia":"hr",
  "Denmark":"dk","Egypt":"eg","England":"gb-eng","France":"fr","Germany":"de","Ghana":"gh","Ireland":"ie",
  "Wales":"gb-wls","Scotland":"gb-sct","Northern Ireland":"gb-nir","Jamaica":"jm","South Africa":"za",
  "Austria":"at","Turkey":"tr","Canada":"ca","Colombia":"co","Chile":"cl","Paraguay":"py","Peru":"pe",
  "Ecuador":"ec","Greece":"gr","Slovenia":"si","Slovakia":"sk","Ukraine":"ua","Romania":"ro","Bulgaria":"bg",
  "Hungary":"hu","Czech Republic":"cz","Israel":"il","Morocco":"ma","Algeria":"dz","Tunisia":"tn","Mali":"ml",
  "Guinea":"gn","Gambia":"gm","Ivory Coast":"ci","Italy":"it","Japan":"jp","Mexico":"mx","Netherlands":"nl",
  "Nigeria":"ng","Norway":"no","Poland":"pl","Portugal":"pt","Senegal":"sn","Serbia":"rs","South Korea":"kr",
  "Spain":"es","Sweden":"se","Switzerland":"ch","Uruguay":"uy","USA":"us"
};
export function CountryFlag({ name, className = "" }:{name:string;className?:string}) {
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[name]);
  const key=name.trim().toLocaleLowerCase().replace(/&/g,"and").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
  const aliases:Record<string,string>={
    "english":"England","scottish":"Scotland","welsh":"Wales","northern irish":"Northern Ireland",
    "united states":"USA","united states of america":"USA","american":"USA","cote d ivoire":"Ivory Coast",
    "south korea":"South Korea","korea republic":"South Korea","czechia":"Czech Republic",
    "republic of ireland":"Ireland","irish":"Ireland","united kingdom":"United Kingdom","great britain":"United Kingdom"
  };
  const country=aliases[key]??name.trim();
  const flagName=Object.keys(FLAG_CODE).find(label=>label.toLocaleLowerCase()===country.toLocaleLowerCase())??country;
  const code=FLAG_CODE[flagName]??(flagName==="United Kingdom"?"gb":undefined);
  const emoji=FLAG_EMOJI[flagName]??(flagName==="United Kingdom"?"🇬🇧":"🌍");
  return <span className={"pg-country-flag "+className} aria-label={"Flag of "+name} title={name}
    style={{display:"inline-flex",alignItems:"center",justifyContent:"center",flex:"0 0 auto",width:"1.65em",height:"1.1em",lineHeight:1,overflow:"hidden",verticalAlign:"middle"}}>
    {code&&!failed
      ? <img src={`https://flagcdn.io/flags/4x3/${code}.svg`} alt={name+" flag"} loading="eager" decoding="async"
          style={{display:"block",width:"100%",height:"100%",objectFit:"cover",border:"1px solid rgba(120,135,120,.45)",borderRadius:2}}
          onError={()=>setFailed(true)}/>
      : <span aria-hidden="true">{emoji}</span>}
  </span>;
}
