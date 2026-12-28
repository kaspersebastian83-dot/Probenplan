// Ergebniskarte: Probenmarker nach Bewertungskategorie einfärben.
// Die Skalen sind dieselben wie in FotoKits „Ergebnistabelle“ (gleicher Browser-Speicher „bu-scales“ unter
// kaspersebastian83-dot.github.io): je Parameter und Einheit eine Liste von Kategorien mit „ab“-Wert.
// Für die Karte wird die Skala zusätzlich mit Farben im Projekt gespeichert, damit Kollegen dieselbe Karte sehen.
import {skalaTeilen} from './skalen-archiv.js';
import {AUTO_PARAM,GRAU,allMarkers,type Category,type Marker,type Project,type ResultSettings,type Scale,type Wert} from './model';
export {AUTO_PARAM};

export const UNRATED='#c3ccd5';
const AUTO=['#4caf50','#f2c94c','#f2994a','#e0453a','#8e2424'];
/** Farben nach Reihenfolge: unterste Kategorie grün, oberste rot. */
export function autoColors(n:number):string[]{
  if(n<=1)return [AUTO[0]];if(n===2)return [AUTO[0],AUTO[3]];if(n===3)return [AUTO[0],AUTO[1],AUTO[3]];if(n===4)return AUTO.slice(0,4);
  return Array.from({length:n},(_,i)=>AUTO[Math.round(i*(AUTO.length-1)/(n-1))]);
}
export const scaleKey=(parameter:string,unit:string)=>`${parameter}|${unit}`;
/** Strict locale-independent parsing. A single separator followed by three digits
 * (1.234 / 1,234) is ambiguous without a declared locale: leave it unrated. */
export function labNumber(raw:string):number{
 const t=String(raw??'').trim().replace(/−/g,'-');
 const match=t.match(/^([+-]?)([\d., \u00a0\u202f]+)([eE][+-]?\d+)?$/);if(!match)return NaN;
 let body=match[2].trim();const exponent=match[3]||'';
 if(/[ \u00a0\u202f]/.test(body)){
  if(!/^\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/.test(body))return NaN;
  body=body.replace(/[ \u00a0\u202f]/g,'').replace(',','.');
 }else if(body.includes('.')&&body.includes(',')){
  const decimal=body.lastIndexOf('.')>body.lastIndexOf(',')?'.':',',group=decimal==='.'?',':'.';
  const parts=body.split(decimal);if(parts.length!==2||!/^\d+$/.test(parts[1])||!new RegExp('^\\d{1,3}(?:\\'+group+'\\d{3})+$').test(parts[0]))return NaN;
  body=parts[0].split(group).join('')+'.'+parts[1];
 }else if(/[.,]/.test(body)){
  const parts=body.split(/[.,]/);
  if(parts.length===2){if(!/^\d+$/.test(parts[0])||!/^\d+$/.test(parts[1])||(parts[1].length===3&&/^[1-9]\d{0,2}$/.test(parts[0])))return NaN;body=parts.join('.');}
  else {if(!/^\d{1,3}([.,])\d{3}(?:\1\d{3})+$/.test(body))return NaN;body=parts.join('');}
 }
 const v=Number(match[1]+body+exponent);return Number.isFinite(v)?v:NaN;
}
export type LabQualifier='measured'|'below'|'notDetected'|'notDetermined'|'unrated';
/** Interpret qualifiers separately; never turn them into a measured number. */
export function labQualifier(raw:string):LabQualifier{
 let t=String(raw??'').trim();if(t.startsWith('(')&&t.endsWith(')'))t=t.slice(1,-1).trim();
 if(/^unter\s+BG$/i.test(t))return 'below';
 if(/^n\.\s*n\.$/i.test(t))return 'notDetected';
 if(/^n\.\s*b\.$/i.test(t))return 'notDetermined';
 if(t.startsWith('<')){const limit=labNumber(t.slice(1));return Number.isFinite(limit)&&limit>=0?'below':'unrated';}
 return Number.isFinite(labNumber(raw))?'measured':'unrated';
}
export const belowLimit=(raw:string)=>labQualifier(raw)==='below';
export const BELOW_LIMIT='#749bb5';
export const NOT_DETECTED='#8b83a8';
export const NOT_DETERMINED='#9d8975';
/** Nutzung aus _Projekt.json (Feld der Projektzentrale). Wählt beim ersten Anlegen der Ergebniskarte die VdS-Referenz vor
 *  und benennt die Skala; eine später in PlanKit gewählte Referenz bleibt. Unbekannte Werte wählen nichts vor. */
let nutzung='';
export function setNutzung(value:unknown){nutzung=typeof value==='string'?value.trim():'';}
export const getNutzung=()=>nutzung;
const RESIDENTIAL=['Wohnen','Büro','Öffentlich','Gesundheit & Labor'],INDUSTRIAL=['Gewerbe/Industrie','Landwirtschaft'];
export function usageFromNutzung(value=nutzung):ResultSettings['usage']{return RESIDENTIAL.includes(value)?'residential':INDUSTRIAL.includes(value)?'industrial':undefined;}
/** VdS 2357 background references; only Σ16 EPA-PAK in surface units.
 * Source: LANUV, Bericht Steinhagen 15.02.2023, p. 7 (see README). */
export function vdsScale(parameter:string,unit:string,usage:ResultSettings['usage']):Scale|undefined{
 if(!usage||!(/^(?:Summe|Σ)\s*16\s*EPA[-– ]PAK(?:\s.*)?$/i.test(parameter)))return;
 const u=unit.replace(/μ/g,'µ').replace(/²/g,'2').replace(/\s+/g,'').toLowerCase();
 const factor=({'µg/m2':1,'µg/100cm2':.01,'mg/m2':.001,'ng/m2':1000} as Record<string,number>)[u];if(!factor)return;
 const limit=(usage==='residential'?10:100)*factor;
 const label=usage==='industrial'?'Industrie':nutzung==='Gesundheit & Labor'?'Gesundheit & Labor, Referenz < 10 µg/m²':'Wohn-/Büroräume';
 return {name:`VdS 2357 · ${label} · Hintergrundreferenz`,cats:[{name:'unter Referenzwert',from:0,color:'#4caf50'},{name:'Referenzwert erreicht/überschritten',from:limit,color:'#e0453a'}]};
}
/* ===== KORROSION-CHLORID v2 – in ResultKit, PlanKit (TypeScript), FotoKit und BerichtKit (JavaScript) gleich halten =====
   Chlorid auf Oberflächen: VdS 2357 nennt 5–10 µg/cm² als korrosionschemisch relevante Größenordnung (Vorgabe des Büros).
   Gilt unabhängig von der Nutzung. Die Grenzen werden in die Einheit des Berichts umgerechnet (1 µg/cm² = 10 mg/m²),
   damit ältere Berichte in mg/m² gleich bewertet werden. Wie die PAK-Referenz in PlanKit anpassbar (dann nur im Projekt).
   v2 (Audit m7, Entscheidung 4): genau 10 µg/cm² liegt noch „im Bereich“, „oberhalb“ erst über 10; genau 5 bleibt „im Bereich“.
   Keine neue Zahl: die Stufe „oberhalb“ trägt `ueber: true` (zählt erst über ihrem Wert), jede andere Stufe zählt ab ihrem Wert.
   `ueber` steht nie in einer Datei. Eine in PlanKit angepasste Chlorid-Skala mit denselben Grenzen wie die Referenz bekommt es
   beim Lesen (vdsRegel); eine mit anderen Grenzen zählt ab ihren „ab“-Werten. */
export const CHLORID_JE_UG_CM2:Record<string,number>={'µg/cm2':1,'mg/m2':10,'µg/m2':10000,'mg/cm2':.001,'µg/100cm2':100,'mg/dm2':.1};
export const chloridEinheit=(unit:string)=>CHLORID_JE_UG_CM2[unit.replace(/μ/g,'µ').replace(/²/g,'2').replace(/\s+/g,'').toLowerCase()];
export function chloridScale(parameter:string,unit:string):Scale|undefined{
 const f=/^Chlorid\b/i.test(parameter.trim())?chloridEinheit(unit):undefined;if(!f)return;
 return {name:'VdS 2357 · Chlorid · korrosionschemisch relevant 5–10 µg/cm²',cats:[{name:'unterhalb der korrosionschemisch relevanten Größenordnung',from:0,color:'#4caf50'},
  {name:'im Bereich der korrosionschemisch relevanten Größenordnung',from:5*f,color:'#f0a030'},{name:'oberhalb der korrosionschemisch relevanten Größenordnung',from:10*f,color:'#e0453a',ueber:true}]};
}
/** Wert in dieser Stufe? `ueber`: erst über dem Wert, sonst ab dem Wert. */
export const stufeErreicht=(c:{from:number;ueber?:boolean},v:number)=>c.ueber?v>c.from:v>=c.from;
/** Angepasste Skala zu einer Referenz: gleiche Zahl Stufen mit denselben Grenzen → Regel der Referenz (`ueber`), nur im Speicher. */
export function vdsRegel<S extends {cats:{from:number;ueber?:boolean}[]}>(eigen:S,vds:{cats:{from:number;ueber?:boolean}[]}):S{
 if(!vds.cats.some(c=>c.ueber)||eigen.cats.length!==vds.cats.length||eigen.cats.some((c,i)=>Number(c.from)!==vds.cats[i].from))return eigen;
 return {...eigen,cats:eigen.cats.map((c,i)=>vds.cats[i].ueber?{...c,ueber:true}:c)};
}
/** Skala ohne `ueber` – so wird sie gespeichert (Dateiformat unverändert). */
export function ohneUeber<S extends {cats:{ueber?:boolean}[]}>(s:S):S{return {...s,cats:s.cats.map(({ueber,...c})=>c)} as S;}
/* ===== Ende KORROSION-CHLORID v2 ===== */
export function shortParameter(p:string){if(p===AUTO_PARAM)return 'PAK/Chlorid/Asbest';return p.replace(/^Summe 16 EPA-PAK.*$/i,'Σ16 EPA-PAK').replace(/^Benzo\[a\]pyren$/i,'BaP');}

const werte=(p:Project)=>[...allMarkers(p).filter(m=>!m[GRAU]).flatMap(m=>m.lab?.werte||[]),...(p.pending||[]).flatMap(r=>r.werte||[])];
export function hasValues(p:Project){return werte(p).length>0;}
/** Alle Parameter in Berichtsreihenfolge, auch reine BG-/unklare Ergebnisse. */
export function parameters(p:Project){const seen:string[]=[];for(const w of werte(p))if(!seen.includes(w.p))seen.push(w.p);return seen;}
export function defaultParameter(list:string[]){if(list.length)return AUTO_PARAM;return list.find(x=>/^Summe 16 EPA-PAK.*exkl/i.test(x))||list.find(x=>/^Summe 16 EPA-PAK/i.test(x))||list[0]||'';}
/** Flächenbezogene Einheit (µg/m², µg/cm², mg/m², µg/100 cm² …). Liefert das Labor denselben Parameter je Probe und je Fläche
 *  (Eurofins: „Chlorid (Cl)“ in µg/Probe und berechnet in mg/m²; Reihenfolge in der XML wechselt), gilt der Wert je Fläche – wie in ResultKit. */
export const FLAECHE=/\/\s*(?:\d+\s*)?(?:c|d)?m\s*(?:2|²)\s*$/i;
export function wertFuer(werte:Wert[]|undefined,parameter:string):Wert|undefined{if(parameter===AUTO_PARAM)return hauptwert(werte);const c=(werte||[]).filter(w=>w.p===parameter);return c.find(w=>FLAECHE.test(w.u))||c[0];}

/* ===== Automatisch – je Probenart =====
   Jede Probe nach ihrem Hauptwert, wie in ResultKits Ergebnisübersicht: Σ16 EPA-PAK (VdS-Referenz nach Nutzung), sonst Chlorid
   (VdS 5–10 µg/cm²), sonst Asbest (Befund wie im Prüfbericht; „nachgewiesen“ hellrot). So stehen PAK-, Chlorid- und Asbestproben
   auf einer Karte. Werte werden nie verändert – Asbest zeigt den Befundtext des Berichts. */
const SUMME=/^(?:Summe|Σ)\s*16\s*EPA[-– ]?PAK/i,CHLORID=/^Chlorid\b/i;
const ASBEST=/asbest|chrysotil|amosit|krokydolith|tremolit|aktinolith|anthophyllit/i;
const POSITIV=/nachgewiesen|positiv|enthalten|gefunden|^ja$|chrysotil|amosit|krokydolith|tremolit|aktinolith|anthophyllit/i,NEGATIV=/nicht|kein|negativ|n\.\s*n\.|^<|unter/i;
const GEHALT=/^asbestgehalt\b/i,ART=/^asbest(?:art)?\b/i;
const NULLGEHALT=/^0+(?:[.,]0+)?\s*%?$/;   // „0 %“ ist kein Nachweis (Dr. S, 28.12.2026); eine genannte Asbestart zählt weiter
/** Asbest-Befund wie in ResultKit (src/uebersicht.ts, asbestBefund – dort gleich halten). */
export function asbestBefund(werte:Wert[]):{text:string;gefunden:boolean}|null{
 const a=werte.filter(w=>ASBEST.test(w.p)&&!/^[-–—]?$/.test(w.r.trim()));if(!a.length)return null;
 const teil=(w:Wert)=>GEHALT.test(w.p.trim())?`${w.r.trim()}${w.u.trim()&&/\d/.test(w.r)?` ${w.u.trim()}`:''}`:ART.test(w.p.trim())?w.r.trim():`${w.p.trim()}: ${w.r.trim()}`;
 const sortiert=[...a.filter(w=>!GEHALT.test(w.p.trim())),...a.filter(w=>GEHALT.test(w.p.trim()))];
 const gehaltPositiv=(w:Wert)=>GEHALT.test(w.p.trim())&&/\d/.test(w.r)&&!/^\s*</.test(w.r)&&!NEGATIV.test(w.r.trim())&&!NULLGEHALT.test(w.r.trim());
 return {text:[...new Set(sortiert.map(teil))].join(' · '),gefunden:a.some(w=>(POSITIV.test(w.r.trim())&&!NEGATIV.test(w.r.trim()))||gehaltPositiv(w))};
}
/** Parametername des Asbest-Befunds in der Ergebniskarte (kein Laborparameter – fasst Asbestart und -gehalt zusammen). */
export const ASBEST_PARAM='Asbest';
export const ASBEST_SKALA:Scale={name:'Asbest laut Prüfbericht',cats:[{name:'kein Asbest nachgewiesen',from:0,color:'#4caf50'},{name:'Asbest nachgewiesen',from:1,color:'#ef9a9a'}]};
/** Hauptwert einer Probe für „Automatisch“: Σ16 EPA-PAK (exkl. BG bevorzugt, je Fläche), sonst Chlorid (je Fläche), sonst Asbest-Befund. */
export function hauptwert(werte:Wert[]|undefined):Wert|undefined{
 const w=werte||[],flaeche=(c:Wert[])=>c.find(x=>FLAECHE.test(x.u))||c[0];
 const summen=w.filter(x=>SUMME.test(x.p.trim()));if(summen.length){const exkl=summen.filter(x=>/exkl/i.test(x.p));return flaeche(exkl.length?exkl:summen);}
 const cl=w.filter(x=>CHLORID.test(x.p.trim()));if(cl.length)return flaeche(cl);
 const b=asbestBefund(w);if(b)return {p:ASBEST_PARAM,r:b.text.slice(0,40),u:''};
 return undefined;
}
export const istAuto=(parameter:string|undefined)=>parameter===AUTO_PARAM;
/* ===== Ende Automatisch ===== */
/** Die 16 EPA-PAK, Schreibweisen wie in BerichtKit (bericht-bewertung.js, PAK_16 – dort gleich halten). */
const PAK_16=[/^naphthal/,/^acenaphthyl/,/^acenaphthen/,/^fluoren/,/^phenanthr/,/^anthrac/,/^fluoranth/,/^pyren/,/^benzo?aanthr/,/^chrys/,
 /^benzo?b(?:j)?fluoranth/,/^benzo?kfluoranth/,/^benzo?apyr/,/^indeno?123cdpyr/,/^dibenzo?ahanthr/,/^benzo?ghiperyl/];
/** Σ16 EPA-PAK „(n.b.)“ heißt bei Eurofins „nicht berechenbar“: alle 16 Einzelverbindungen liegen unter der BG (2.14.1).
 *  Gilt nur, wenn das aus den Einzelwerten derselben Probe hervorgeht: jede der 16 in der Einheit der Summe vorhanden und
 *  alle Angaben dazu „< BG“ oder „n. n.“. Sonst bleibt die Bedeutung offen. */
export function pakSummeUnterBG(summe:Wert,werte:Wert[]|undefined):boolean{
 if(!SUMME.test(summe.p.trim())||labQualifier(summe.r)!=='notDetermined')return false;
 const einheit=(u:string)=>u.replace(/μ/g,'µ').replace(/²/g,'2').replace(/\s+/g,'').toLowerCase();
 return PAK_16.every(re=>{const w=(werte||[]).filter(x=>re.test(x.p.toLowerCase().replace(/[^a-z0-9]/g,'')));
  return w.some(x=>einheit(x.u)===einheit(summe.u))&&w.every(x=>['below','notDetected'].includes(labQualifier(x.r)));});
}
export function valueOf(m:Marker,parameter:string):Wert|undefined{return wertFuer(m.lab?.werte,parameter);}
/** Index der Kategorie: letzte Kategorie, deren „ab“-Wert erreicht ist (wie in FotoKit). */
export function rate(scale:Scale|undefined,value:number){if(!scale?.cats.length||!Number.isFinite(value)||value<0)return -1;let index=0;scale.cats.forEach((c,i)=>{if(i>0&&stufeErreicht(c,value))index=i;});return index;}

type Shared=Record<string,{name?:string;cats?:{name:string;from:number}[];geaendert?:string}>;
export function sharedScales():Shared{try{const v=JSON.parse(localStorage.getItem('bu-scales')||'{}');return v&&typeof v==='object'?v:{};}catch{return {};}}
export function saveShared(key:string,scale:Scale|null){try{const all=sharedScales();if(scale)all[key]={name:scale.name,cats:scale.cats.map(c=>({name:c.name,from:c.from})),geaendert:new Date().toISOString()};else delete all[key];localStorage.setItem('bu-scales',JSON.stringify(all));
  void skalaTeilen(key,scale?all[key]:null);   // fürs ganze Büro: <Archivordner>/_Spektron-Skalen.json (wie FotoKit)
 }catch{/* Speicher nicht verfügbar */}}
/** Skala aus FotoKit übernehmen (mit automatischen Farben), falls vorhanden. */
export function fromShared(key:string):Scale|null{
  const s=sharedScales()[key];const cats=(s?.cats||[]).filter(c=>c&&typeof c.name==='string'&&c.name.trim()).map((c,i)=>({name:c.name.trim().slice(0,60),from:i===0?0:Number(c.from)})).filter(c=>Number.isFinite(c.from)&&c.from>=0).sort((a,b)=>a.from-b.from).slice(0,12);
  if(!cats.length)return null;cats[0].from=0;const colors=autoColors(cats.length);return {name:String(s?.name||'').slice(0,160),cats:cats.map((c,i)=>({...c,color:colors[i]}))};
}
/** Einstellungen ergänzen: Standardparameter und fehlende Skalen aus FotoKit. Gibt true zurück, wenn sich etwas geändert hat. */
export function prepare(p:Project):boolean{
  const list=parameters(p);if(!list.length)return false;let changed=false;
  const fresh=!p.results;
  if(!p.results||(p.results.parameter!==AUTO_PARAM&&!list.includes(p.results.parameter))){p.results={...p.results,parameter:defaultParameter(list),scales:p.results?.scales||{}};changed=true;}
  if(fresh){const usage=usageFromNutzung();if(usage)p.results.usage=usage;}
  for(const {key} of paramUnits(p,p.results.parameter)){if(!p.results.scales[key]){const s=fromShared(key);if(s){p.results.scales[key]=s;changed=true;}}}
  return changed;
}
/** Einheiten des bewerteten Parameters – je Probe der Wert, der auch gezeigt und bewertet wird (wertFuer). */
/** Parameter und Einheit je bewerteter Probe (bei „Automatisch“ mehrere Parameter) – je Paar eine Skala. */
export function paramUnits(p:Project,parameter:string){const seen=new Map<string,{key:string;parameter:string;unit:string}>();
 for(const w of [...allMarkers(p).map(m=>valueOf(m,parameter)),...(p.pending||[]).map(r=>wertFuer(r.werte,parameter))])if(w){const key=scaleKey(w.p,w.u);if(!seen.has(key))seen.set(key,{key,parameter:w.p,unit:w.u});}
 return [...seen.values()];}
export function units(p:Project,parameter:string){const seen:string[]=[];for(const w of [...allMarkers(p).map(m=>valueOf(m,parameter)),...(p.pending||[]).map(r=>wertFuer(r.werte,parameter))])if(w&&!seen.includes(w.u))seen.push(w.u);return seen;}

/** Eine Regel für Ergebniskarte, Raumbuch, Anlage und Wandansicht: Ist eine Nutzung gewählt und gibt es für Parameter
 *  und Einheit eine VdS-Referenz, gilt sie – außer sie wurde im Projekt angepasst. Sonst gilt die eigene Skala des Projekts.
 *  Beide bleiben bearbeitbar; keine Skala wird erfunden. */
export function scaleFor(settings:ResultSettings|undefined,parameter:string,unit:string):{scale?:Scale;vds?:Scale;angepasst:boolean}{
  if(parameter===ASBEST_PARAM&&!unit)return {scale:ASBEST_SKALA,angepasst:false};
  const key=scaleKey(parameter,unit),vds=(settings?.usage?vdsScale(parameter,unit,settings.usage):undefined)??chloridScale(parameter,unit);   // Chlorid-Referenz gilt ohne Nutzung
  if(vds){const eigen=settings?.vds?.[key];return {scale:eigen?vdsRegel(eigen,vds):vds,vds,angepasst:!!eigen};}   // gleiche Grenzen wie die Referenz → ihre Regel (KORROSION-CHLORID v2)
  return {scale:settings?.scales[key],angepasst:false};
}
export interface Rated {fill:Map<string,string>;groups:{key:string;parameter:string;unit:string;scale:Scale|undefined;cats:(Category&{labels:string[]})[]}[];unrated:string[];below:string[];notDetected:string[];notDetermined:string[];/** Σ16 EPA-PAK „(n.b.)“, alle 16 Einzelwerte unter BG */pakBelow:string[];parameter:string}
/** Farben je Marker und Legende für die Marker des übergebenen (Teil-)Projekts. */
export function rateMarkers(p:Project,markers:Marker[]=p.markers,settings:ResultSettings|undefined=p.results):Rated{
  const fill=new Map<string,string>(),unrated:string[]=[],below:string[]=[],notDetected:string[]=[],notDetermined:string[]=[],pakBelow:string[]=[],parameter=settings?.parameter||'';const groups=new Map<string,Rated['groups'][number]>();
  for(const m of markers){if(m.kind!=='sample'||m[GRAU])continue;const w=valueOf(m,parameter);   // grau (früherer Termin): nicht bewertet, nicht in der Legende
    if(!w){unrated.push(m.label);fill.set(m.id,UNRATED);continue;}
    const key=scaleKey(w.p,w.u),scale=scaleFor(settings,w.p,w.u).scale;if(!groups.has(key))groups.set(key,{key,parameter:w.p,unit:w.u,scale,cats:(scale?.cats||[]).map(c=>({...c,labels:[]}))});
    if(w.p===ASBEST_PARAM&&!w.u&&scale){const i=asbestBefund(m.lab?.werte||[])?.gefunden?1:0,g=groups.get(key)!;g.cats[i].labels.push(m.label);fill.set(m.id,g.cats[i].color);continue;}
    const qualifier=labQualifier(w.r);
    if(qualifier==='below'){below.push(m.label);fill.set(m.id,BELOW_LIMIT);continue;}
    if(qualifier==='notDetected'){notDetected.push(m.label);fill.set(m.id,NOT_DETECTED);continue;}
    if(qualifier==='notDetermined'){(pakSummeUnterBG(w,m.lab?.werte)?pakBelow:notDetermined).push(m.label);fill.set(m.id,NOT_DETERMINED);continue;}
    const g=groups.get(key)!,i=rate(scale,labNumber(w.r));if(i<0){unrated.push(m.label);fill.set(m.id,UNRATED);continue;}
    g.cats[i].labels.push(m.label);fill.set(m.id,g.cats[i].color);}
  const order=(a:string,b:string)=>a.localeCompare(b,'de',{numeric:true});
  for(const g of groups.values())g.cats.forEach(c=>c.labels.sort(order));
  return {fill,groups:[...groups.values()],unrated:unrated.sort(order),below:below.sort(order),notDetected:notDetected.sort(order),notDetermined:notDetermined.sort(order),pakBelow:pakBelow.sort(order),parameter};
}
/** Shared wording for screen and exported legends. None of these are measured zero. */
export function qualifierGroups(rated:Rated){return [
 {name:'Unter BG (kein gemessener Nullwert)',color:BELOW_LIMIT,labels:rated.below},
 {name:'Nicht nachgewiesen (n.n.)',color:NOT_DETECTED,labels:rated.notDetected},
 {name:'PAK unter Bestimmungsgrenze (n.b.)',color:NOT_DETERMINED,labels:rated.pakBelow},
 {name:'Nicht bestimmt / Bedeutung prüfen (n.b.)',color:NOT_DETERMINED,labels:rated.notDetermined}
].filter(g=>g.labels.length);}
export function rangeText(scale:Scale,i:number,unit:string){if(scale===ASBEST_SKALA||(!unit&&scale.name===ASBEST_SKALA.name))return 'laut Prüfbericht';const c=scale.cats[i],next=scale.cats[i+1],n=(v:number)=>v.toLocaleString('de-DE'),bis=next?.ueber?'':'< ',ab=c.ueber?'> ':'';return next?(i===0?`${next.ueber?'≤':'<'} ${n(next.from)} ${unit}`:`${ab}${n(c.from)} – ${bis}${n(next.from)} ${unit}`):(i===0?`alle Werte`:`${c.ueber?'>':'≥'} ${n(c.from)} ${unit}`);}
/** Gut lesbare Schriftfarbe auf einer Füllfarbe. */
export function ink(color:string){const n=parseInt(color.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>150?'#1d2a33':'#ffffff';}
