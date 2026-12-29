// Geprüfte Laborergebnisse aus ResultKit: „Laborergebnisse/_Ergebnisse.json“ (Format spektron-ergebnisse, Version 1).
// Im Projekt importiert und prüft ResultKit die Prüfberichte; PlanKit übernimmt daraus je Bericht die Proben mit Messwerten
// über die gewohnte Prüftabelle (applyLabImport). Die Datei schreibt nur ResultKit – PlanKit liest sie nur.
// Feldnamen der Berichte wie PlanKits LabOrigin/LabSample (ResultKit src/ergebnisse.ts, dort identisch halten).
import {blankReport,referenceLabel,type LabReport} from './labreport';
import {MAX_RAUM,allMarkers,probeSort,type LabData,type LabOrigin,type LabSample,type Project,type Surface} from './model';
import {beschreibungWeichtAb,hasLabResult} from './lab-provenance';

export const ERGEBNIS_DATEI='_Ergebnisse.json';
export interface ErgebnisBericht extends LabOrigin {proben:LabSample[]}
export interface Ergebnisse {projekt:string;uebernommen:string;vollstaendig:boolean;stand:string;berichte:ErgebnisBericht[];offen:string[];
 /** Berichte, die ResultKit als ersetzt führt (z. B. vorläufig → endgültig) */ersetzt:{bericht:string;durch:string[]}[]}

const text=(v:unknown,max=500)=>typeof v==='string'?v.slice(0,max):'';
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

/** Datei lesen und auf das Nötige prüfen; unbekannte Felder fallen weg. Wirft mit verständlicher Meldung. */
export function liesErgebnisse(inhalt:string):Ergebnisse{
 let v:unknown;try{v=JSON.parse(inhalt);}catch{throw Error(`„${ERGEBNIS_DATEI}“ ist keine gültige JSON-Datei.`);}
 if(!obj(v)||v.format!=='spektron-ergebnisse')throw Error(`„${ERGEBNIS_DATEI}“ stammt nicht aus ResultKit.`);
 if(v.version!==1)throw Error(`„${ERGEBNIS_DATEI}“ hat ein neueres Format (Version ${String(v.version)}) – bitte PlanKit aktualisieren.`);
 if(!Array.isArray(v.berichte))throw Error(`„${ERGEBNIS_DATEI}“ ist unvollständig.`);
 // Oberflächenart und Raum (aus LabelKit): ab ResultKit 1.5 an jeder Berichtsprobe; ältere Dateien nur im Laborauftrag.
 const auftrag=new Map((obj(v.auftrag)&&Array.isArray(v.auftrag.proben)?v.auftrag.proben:[]).filter(obj).slice(0,1000).map(p=>[text(p.label,12).toUpperCase(),p] as const).filter(([l])=>l));
 const berichte=v.berichte.filter(obj).slice(0,200).map((b,i):ErgebnisBericht=>{
  const sources=obj(b.sources)?b.sources:{};
  const proben=(Array.isArray(b.proben)?b.proben:[]).filter(obj).slice(0,1000).map((p):LabSample=>({label:text(p.label,12),ref:text(p.ref,160),desc:text(p.desc),
   ...(p.art?{art:text(p.art,160)}:{}),...(p.labNr?{labNr:text(p.labNr,160)}:{}),...(p.datum?{datum:text(p.datum,10)}:{}),...(p.typ?{typ:text(p.typ,40)}:{}),
   ...lage(p,auftrag.get(text(p.label,12).toUpperCase())),
   ...(Array.isArray(p.werte)?{werte:p.werte.filter(obj).slice(0,300).map(w=>({p:text(w.p,200),r:text(w.r,40),u:text(w.u,40)}))}:{})}));
  return {id:text(b.id,80)||`b${i+1}`,bericht:text(b.bericht,160),labor:text(b.labor,500),auftragsreferenz:text(b.auftragsreferenz,2000),...(b.batch?{batch:text(b.batch,160)}:{}),
   sources:{...(sources.xml?{xml:text(sources.xml,255)}:{}),...(sources.pdf?{pdf:text(sources.pdf,255)}:{})},...(b.vorlaeufig===true?{vorlaeufig:true as const}:{}),proben};});
 const ersetzt=(Array.isArray(v.ersetzt)?v.ersetzt:[]).filter(obj).slice(0,200).map(e=>({bericht:text(e.bericht,160),durch:(Array.isArray(e.durch)?e.durch:[]).slice(0,20).map(x=>text(x,160)).filter(Boolean)})).filter(e=>e.bericht);
 return {projekt:text(v.projekt,20),uebernommen:text(v.uebernommen,40),vollstaendig:v.vollstaendig===true,stand:text(v.stand,1e6),berichte,offen:Array.isArray(v.offen)?v.offen.map(x=>text(x,160)):[],ersetzt};
}

const SURFACES:readonly Surface[]=['floor','wall','ceiling'];
/** Oberflächenart und Raum einer Probe: aus der Berichtsprobe, sonst aus dem Laborauftrag (gleiche Probennummer). */
function lage(p:Record<string,unknown>,a:Record<string,unknown>|undefined):{surface?:Surface;raum?:string}{
 const surface=[p.surface,a?.surface].find((x):x is Surface=>SURFACES.includes(x as Surface));
 const raum=[p.raum,a?.raum].map(x=>text(x,MAX_RAUM).trim()).find(Boolean);
 return {...(surface?{surface}:{}),...(raum?{raum}:{})};
}
/** Ein Bericht aus ResultKit als Laborbericht für die Prüftabelle (wie nach dem Lesen einer XML). */
export function berichtAlsReport(b:ErgebnisBericht):LabReport{
 const r=blankReport();
 return {...r,bericht:b.bericht,labor:b.labor,auftragsreferenz:b.auftragsreferenz,batch:b.batch||'',sources:{...b.sources},quelle:[b.sources.xml,b.sources.pdf].filter(Boolean).join(' + ')||'ResultKit',
  rows:b.proben.map(p=>({...p,label:p.label||referenceLabel(p.ref),...(p.werte?{werte:p.werte.map(w=>({...w}))}:{})})),expected:b.proben.length,herkunft:'resultkit',...(b.vorlaeufig?{vorlaeufig:true}:{})};
}

/** Dateistand wie in ResultKit (Name|Größe|Zeit, sortiert): weicht er ab, wurde der Ordner nach der Übernahme geändert. */
export function standKennung(dateien:{name:string;size:number;t:number}[]){return [...dateien].sort((a,b)=>a.name.localeCompare(b.name)).map(d=>`${d.name}|${d.size}|${d.t}`).join('\n');}

/** Liegt der Plan hinter der letzten Übernahme in ResultKit zurück?
 *  ersetzt: Werte im Plan stammen aus einem Bericht, den ResultKit inzwischen als ersetzt führt (z. B. vorläufig → endgültig).
 *  neu: ResultKit hat einen Bericht mit Messwerten, den der Plan noch gar nicht kennt.
 *  Nur für Pläne, die schon Werte aus Prüfberichten zeigen (verwendet, mit Berichtsnummer) – ein Plan nur mit LabelKit-Proben „liegt nicht zurück“.
 *  bekannt: alle im Plan gespeicherten Herkünfte (auch nicht mehr verwendete), damit bewusst Ausgelassenes nicht immer wieder gemeldet wird. */
export function planHinterResultKit(verwendet:LabOrigin[],bekannt:LabOrigin[],e:Ergebnisse):{ersetzt:{alt:string;neu:string[]}[];neu:string[]}{
 // Die Probenerfassung aus LabelKit ist auch eine Herkunft, aber ohne Prüfberichtsnummer und ohne Messwerte – zählt hier nicht.
 verwendet=verwendet.filter(r=>r.bericht.trim());
 if(!verwendet.length)return {ersetzt:[],neu:[]};
 const name=(code:string,vorl?:boolean)=>`${code||'(ohne Nummer)'}${vorl?' (vorläufig)':''}`;
 const ersetzt:{alt:string;neu:string[]}[]=[],gesehen=new Set<string>();
 for(const u of verwendet){
  const k=`${u.bericht}|${u.vorlaeufig?1:0}`;if(gesehen.has(k))continue;gesehen.add(k);
  const laut=e.ersetzt.find(x=>x.bericht===u.bericht&&!e.berichte.some(b=>b.bericht===u.bericht&&!!b.vorlaeufig===!!u.vorlaeufig));
  if(laut){ersetzt.push({alt:name(u.bericht,u.vorlaeufig),neu:laut.durch});continue;}
  // gleiche Berichtsnummer, inzwischen endgültig
  if(u.vorlaeufig&&e.berichte.some(b=>b.bericht===u.bericht&&!b.vorlaeufig))ersetzt.push({alt:name(u.bericht,true),neu:[u.bericht]});
 }
 const imPlan=new Set(bekannt.map(r=>`${r.bericht}|${r.vorlaeufig?1:0}`));
 const neu=e.berichte.filter(b=>b.proben.some(p=>p.werte?.length)&&!imPlan.has(`${b.bericht}|${b.vorlaeufig?1:0}`)&&!ersetzt.some(x=>x.neu.includes(b.bericht))).map(b=>name(b.bericht,b.vorlaeufig));
 return {ersetzt,neu};
}
/** Ein Satz für die Warnleiste; leer, wenn der Plan auf dem Stand ist. */
export function hinterText(h:{ersetzt:{alt:string;neu:string[]}[];neu:string[]}):string{
 const teile=[...h.ersetzt.map(x=>`${x.alt} ist in ResultKit ersetzt${x.neu.length?` durch ${x.neu.join(', ')}`:''}`),...(h.neu.length?[`${h.neu.length===1?'Prüfbericht':'Prüfberichte'} ${h.neu.join(', ')} ${h.neu.length===1?'ist':'sind'} in ResultKit übernommen, aber noch nicht im Plan`]:[])];
 if(!teile.length)return '';
 return `Neuerer Laborstand in ResultKit: ${teile.join('; ')}.${h.ersetzt.length?' Im Plan stehen noch die alten Werte.':''} Über „Proben übernehmen …“ aktualisieren – platzierte Proben bleiben, wo sie sind.`;
}

/* ===== 2.8.0: Plan schon gezeichnet, Ergebnisse kommen später =====
   Gesetzte Probenpunkte, deren Labordaten nur aus LabelKit stammen (kein Messwert, keine Labor-Nr., kein Bericht), und ResultKit führt
   nach seiner Übernahme („_Ergebnisse.json“ – ein bloßer Import in ResultKit schreibt sie nicht) Werte für genau diese P-Nummern in
   einem Prüfbericht, den der Plan noch nicht kennt. Nur lesen und zählen – kein neues Feld, die Übernahme selbst bleibt applyLabImport. */
const berichtKey=(b:{bericht:string;vorlaeufig?:boolean})=>`${b.bericht}|${b.vorlaeufig?1:0}`;
/** Würde diese Berichtszeile einen gesetzten Punkt ohne Laborergebnis einfärben? Ohne Werte nie; weicht die Beschreibung am Punkt ab
 *  (B4, dieselbe Regel wie im Dialog „Laborproben prüfen“), zählt die Zeile nicht – sie bleibt gelb und wird einzeln gewählt. */
export function faerbtPunkt(m:{note?:string;lab?:LabData},row:{desc:string;art?:string;werte?:unknown[]}):boolean{
 if(!m.lab||hasLabResult(m.lab)||!row.werte?.length)return false;
 const art=row.art||m.lab.art||'';
 return ![m.note,m.lab.desc].map(t=>(t||'').trim()).filter(Boolean).some(t=>beschreibungWeichtAb(t,row.desc,art));
}
/** punkte: gesetzte Punkte, die ein noch unbekannter ResultKit-Bericht einfärben würde (P-Nummern, ohne B4-Zeilen).
 *  neu: Proben mit Werten aus diesen Berichten, die weder als Punkt noch in „Noch zu platzieren“ stehen. Ohne punkte bleibt alles still. */
export function einfaerbbar(p:Project,e:Ergebnisse):{punkte:string[];neu:string[]}{
 const bekannt=new Set((p.labReports||[]).map(berichtKey)),marker=new Map(allMarkers(p).filter(m=>m.kind==='sample').map(m=>[m.label.toUpperCase(),m] as const));
 const offen=new Set((p.pending||[]).map(r=>r.label.toUpperCase())),punkte=new Set<string>(),neu=new Set<string>();
 const berichte=e.berichte.filter(b=>b.bericht.trim()&&!bekannt.has(berichtKey(b)));
 for(const b of berichte)for(const row of b.proben){const m=marker.get(row.label.toUpperCase());if(m&&faerbtPunkt(m,row))punkte.add(m.label);}
 if(!punkte.size)return {punkte:[],neu:[]};
 for(const b of berichte)for(const row of b.proben){const l=row.label.toUpperCase();if(row.werte?.length&&l&&!marker.has(l)&&!offen.has(l))neu.add(row.label);}
 return {punkte:[...punkte],neu:[...neu]};
}
/** Satz für die Warnleiste im Fall „Ergebnisse sind da“; leer ohne Punkte. Gemischt: beide Teile nebeneinander. */
export function einfaerbenText(f:{punkte:string[];neu:string[]}):string{
 const n=f.punkte.length,m=f.neu.length;if(!n)return '';
 if(m)return `Ergebnisse sind da – ${n} ${n===1?'Punkt':'Punkte'} einfärben · ${m} neue ${m===1?'Probe':'Proben'} setzen.`;
 return `Ergebnisse sind da – ${n} ${n===1?'gesetzter Punkt kann':'gesetzte Punkte können'} jetzt eingefärbt werden.`;
}
export const EINFAERBEN_KNOPF='Ergebnisse an die Punkte übernehmen →';
/* ===== Ende 2.8.0 ===== */

/* ===== 2.18.0: In ResultKit zurückgenommene Werte aus dem Plan entfernen =====
   ResultKit („Alte Werte zurücknehmen …“, ab 2.10.0) führt einen entfernten Prüfbericht in `ersetzt` ohne Nachfolger (`durch: []`) und nicht
   mehr in `berichte`. Der Plan behält seine Kopie der Werte, bis jemand sie hier entfernt – nie still. */
export interface Zurueckgenommen {/** Nummern für Leiste und Rückfrage */berichte:string[];/** P-Nummern mit Angaben daraus */proben:string[];/** Bericht-Herkünfte im Projekt */ids:Set<string>}
export function zurueckgenommen(p:Project,e:Ergebnisse):Zurueckgenommen{
 // Führt ResultKit einen Bericht ohne Nummer, kann er der (dann namenlose) Nachfolger sein – das ist keine Rücknahme.
 const ohneNummer=e.berichte.some(b=>!b.bericht.trim()),gueltig=new Set(e.berichte.map(berichtKey));
 const weg=new Set(ohneNummer?[]:e.ersetzt.filter(x=>x.bericht.trim()&&!x.durch.length).map(x=>x.bericht));
 const herkunft=(p.labReports||[]).filter(r=>weg.has(r.bericht)&&!gueltig.has(berichtKey(r))),ids=new Set(herkunft.map(r=>r.id)),berichte=new Set<string>(),proben=new Set<string>();
 const name=new Map(herkunft.map(r=>[r.id,`${r.bericht}${r.vorlaeufig?' (vorläufig)':''}`]));
 for(const r of [...allMarkers(p).map(m=>({label:m.label,reportId:m.lab?.reportId})),...(p.pending||[])])if(r.reportId&&ids.has(r.reportId)){berichte.add(name.get(r.reportId)!);proben.add(r.label);}
 return {berichte:[...berichte],proben:[...proben].sort(probeSort),ids};
}
/** Satz für die Warnleiste; leer, wenn nichts Zurückgenommenes im Plan steht. */
export function zurueckText(z:Zurueckgenommen):string{
 const n=z.proben.length,eins=z.berichte.length===1;if(!n)return '';
 return `${eins?'Prüfbericht':'Prüfberichte'} ${z.berichte.join(', ')} ${eins?'ist':'sind'} in ResultKit zurückgenommen. Im Plan ${n===1?'steht':'stehen'} noch ${n===1?'1 Probe':`${n} Proben`} mit den alten Werten.`;
}
export const ZURUECK_KNOPF='Alte Werte entfernen …';
/** Messwerte, Labornummer und Bericht-Herkunft der zurückgenommenen Berichte entfernen. Punkt, Nummer, Beschreibung, Probenart und Datum
 *  bleiben, Werte aus anderen Berichten auch. Die Herkunft fällt mit weg: Sonst gälte der Bericht als bekannt, und PlanKit böte ihn nach
 *  erneuter Übernahme in ResultKit nicht wieder an. */
export function werteEntfernen(p:Project,z:Zurueckgenommen):void{
 const ohne=<T extends LabData>(r:T):T=>{const {werte:_w,labNr:_l,bericht:_b,reportId:_r,...rest}=r;return rest as T;};
 for(const m of allMarkers(p))if(m.lab?.reportId&&z.ids.has(m.lab.reportId))m.lab=ohne(m.lab);
 if(p.pending)p.pending=p.pending.map(r=>r.reportId&&z.ids.has(r.reportId)?ohne(r):r);
 if(p.labReports)p.labReports=p.labReports.filter(r=>!z.ids.has(r.id));
}
/* ===== Ende 2.18.0 ===== */
