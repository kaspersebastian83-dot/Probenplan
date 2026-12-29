// Probenerfassung aus LabelKit („…_Daten.json“ im Ordner „Laboraufträge“) als offene Proben übernehmen.
// LabelKit nummeriert PAK → Chlorid → Asbest → Sonstige fortlaufend (Feld _nr) und übergibt dem Labor „Probe <Nr>“.
// Ab LabelKit 5.12.0 kann Asbest einen eigenen Kreis haben (asbestNummern "A"): Kennung „A<n>“, Laborreferenz „Probe A<n>“ (wie ResultKit 2.9.0).
// Genau diese Referenz steht später im Laborbericht – beim Import des Berichts werden die Proben daher per
// „Aktualisieren“ um Labordaten und Messwerte ergänzt.
import {blankReport,validDate,type LabReport} from './labreport';
import {paareAusLabelkit,type PaarQuelle} from './paar';
import {MAX_RAUM,SURFACE_FROM_LABELKIT,probeSort,type LabSample} from './model';
import {parseProjName} from './folder';
import type {Storno} from './storno';

type Probe={_nr?:unknown;chloridNr?:unknown;id?:unknown;sourcePakId?:unknown;matrix?:string;datum?:string;z2?:string;z3?:string;z4?:string;cm2?:string|number;tiefe?:string;bkBez?:string;bkId?:string;bkMaterial?:string;bkStatus?:string;notiz?:string;bkVon?:string|number;bkBis?:string|number;bkGesamt?:string|number;bkRueck?:string;storniert?:unknown};
/** Bohrkern-Segment „R“: nur gesägt und aufbewahrt, kein Laborwert – kommt nicht als offene Probe in den Plan. */
export const RUECKSTELLPROBE='Rückstellprobe – nicht analysieren';
const isRueckstellprobe=(p:Probe)=>p.matrix==='Bohrkern'&&(str(p.bkStatus).toUpperCase()==='R'||str(p.notiz)===RUECKSTELLPROBE);
const LISTS:[string,string][]=[['proben','PAK'],['chloridProben','Chlorid'],['asbestProben','Asbest'],['sonstigeProben','Sonstige']];
const str=(v:unknown)=>v===undefined||v===null?'':String(v).replace(/\s+/g,' ').trim();
/** „A“ für Asbestproben bei eigenen Asbest-Nummern (LabelKit 5.12.0, asbestNummern "A"), sonst „P“ */
const vorsilbe=(d:Record<string,unknown>,liste:string)=>liste==='asbestProben'&&d.asbestNummern==='A'?'A':'P';
function number(p:Probe){for(const v of [p._nr,p.chloridNr,p.id]){const n=Number(v);if(Number.isSafeInteger(n)&&n>0&&n<1e9)return n;}return 0;}
const kennung=(v:unknown)=>typeof v==='number'||typeof v==='string'?String(v).trim():'';
function description(p:Probe){
  if(p.matrix==='Bohrkern'){const parts=[str(p.bkId)||str(p.bkBez),str(p.bkMaterial)];if(str(p.bkVon)&&str(p.bkBis))parts.push(`${str(p.bkVon)}–${str(p.bkBis)} cm`);if(str(p.bkGesamt))parts.push(`Gesamtl. ${str(p.bkGesamt)} cm`);if(str(p.bkRueck))parts.push(`Rückst.: ${str(p.bkRueck)}`);return parts.filter(Boolean).join(' · ');}
  return [str(p.z2),str(p.z3),str(p.z4),p.matrix==='Wischprobe'&&str(p.cm2)?`${str(p.cm2)} cm²`:'',str(p.tiefe)?`Tiefe: ${str(p.tiefe)}`:''].filter(Boolean).join(', ');
}
function isoDate(v:unknown){const s=str(v);if(validDate(s))return s;const m=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);if(m){const iso=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;if(validDate(iso))return iso;}return '';}

/** Audit Kernkette m1 (2.1.0) – dieselbe Dateiwahl wie LabelKit 5.1 (`eigeneProjektdatei`/`projektdateienLesen`):
 *  Projektdatei dieses Projekts = Name beginnt mit der Projektnummer („26.0604_Daten.json“, auch die datierten
 *  „26.0604_12.10.2025_Daten.json“; nicht „26.06041…“). Andere „…_Daten.json“ werden nie gelesen. Geladen wird die feste Datei
 *  „<Nr>_Daten.json“, eine andere eigene nur, wenn sie laut „gespeichertAm“ später gespeichert wurde; ohne feste Datei die neueste
 *  eigene nach Änderungsdatum. Keine eigene Datei → null (nie auf die neueste fremde ausweichen). */
const lkSchluessel=(s:string)=>String(s).normalize('NFC').trim().toLowerCase();
export function eigeneLabelkitDatei(name:string,nr:string){const n=String(name).normalize('NFC').trim();return !!nr&&n.startsWith(nr)&&!/^\d/.test(n.slice(nr.length));}
const speicherZeit=(text:string)=>{try{const t=Date.parse(JSON.parse(text).gespeichertAm);return Number.isNaN(t)?null:t;}catch{return null;}};
export function labelkitDateiWaehlen<T extends {name:string;lastModified:number}>(dateien:T[],nr:string,text:(d:T)=>string|null):{datei:T|null;fremd:string[]}{
  const eigen=dateien.filter(d=>eigeneLabelkitDatei(d.name,nr)),fremd=dateien.filter(d=>!eigeneLabelkitDatei(d.name,nr)).map(d=>d.name).sort((a,b)=>a.localeCompare(b));
  const fest=eigen.find(d=>lkSchluessel(d.name)===lkSchluessel(`${nr}_Daten.json`));let datei:T|null=null;
  if(fest){const ft=text(fest);let beste=(ft===null?null:speicherZeit(ft))??fest.lastModified;datei=fest;for(const d of eigen){if(d===fest)continue;const t=text(d),z=t===null?null:speicherZeit(t);if(z!==null&&z>beste){beste=z;datei=d;}}}
  else for(const d of eigen)if(!datei||d.lastModified>datei.lastModified)datei=d;
  return {datei,fremd};
}
/** Eine Zeile, wenn am LabelKit-Ort keine Datei dieses Projekts liegt (nur fremde oder gar keine). */
export function keineLabelkitDateiText(pfad:string,nr:string,fremd:string[]){
  return `In „${pfad}“ liegt keine LabelKit-Datei von Projekt ${nr}${fremd.length?` – nur „${fremd[0]}“${fremd.length>1?` und ${fremd.length-1} weitere`:''} (nach dem Namen nicht von diesem Projekt). PlanKit lädt sie nicht.`:'.'}`;
}

/** Stornierte Proben einer LabelKit-Projektdatei (`storniert` an der Probe, ab LabelKit 4.49.0), je P-Nummer einmal, sortiert.
 *  Jeder wahre Wert gilt als storniert; LabelKit schreibt `{am, kuerzel, grund}`. */
export function stornierteProben(data:unknown):Storno[]{
  const d=data as Record<string,unknown>|null,out=new Map<string,Storno>();if(!d||typeof d!=='object')return [];
  for(const [key] of LISTS)for(const raw of (Array.isArray(d[key])?d[key] as Probe[]:[])){
    if(!raw||typeof raw!=='object'||!raw.storniert)continue;const n=number(raw),label=`${vorsilbe(d,key)}${n}`;if(!n||out.has(label))continue;
    const s=(typeof raw.storniert==='object'?raw.storniert:{}) as {am?:unknown;kuerzel?:unknown;grund?:unknown};
    out.set(label,{label,am:str(s.am).slice(0,40),kuerzel:str(s.kuerzel).slice(0,40),grund:str(s.grund).slice(0,300)});
  }
  return [...out.values()].sort((a,b)=>probeSort(a.label,b.label));
}

/** LabelKit-Projektdatei → Prüfliste (ohne Messwerte). null bezeichnet ausdrücklich einen freien Plan ohne Projektzuordnung. */
export function labelkitReport(text:string,quelle:string,project:string|null,confirmMissingProject?:(message:string)=>boolean):LabReport{
  let data:Record<string,unknown>;try{data=JSON.parse(text);}catch{throw Error(`„${quelle}“ ist keine gültige LabelKit-Projektdatei.`);}
  if(!data||typeof data!=='object'||!LISTS.some(([k])=>Array.isArray(data[k])))throw Error(`„${quelle}“ enthält keine Proben aus LabelKit.`);
  const target=project===null?undefined:parseProjName(project)?.nr;
  const nr=String((data.projekt as {nr?:unknown}|null)?.nr??'').trim();
  if(project!==null&&!target)throw Error('LabelKit-Import blockiert: Die Projektnummer des aktiven Projekts ist nicht erkennbar. Bitte den passenden Projektordner öffnen.');
  if(target&&nr&&nr!==target)throw Error(`Projektzuordnung blockiert: „${quelle}“ gehört zu Projekt ${nr}, das aktive Projekt zu ${target}. Bitte die Datei und den Projektordner prüfen und das passende Projekt öffnen.`);
  if(!nr&&!confirmMissingProject?.(`„${quelle}“ enthält keine Projektnummer (ältere Datei). ${target?`Die Zugehörigkeit zu Projekt ${target}`:'Die Zugehörigkeit zum geöffneten freien Plan'} kann nicht automatisch geprüft werden.\n\nHaben Sie die Datei geprüft und gehört sie zu diesem Projekt? Nur dann mit OK übernehmen.`))throw Error('LabelKit-Import abgebrochen: Die Datei ohne Projektnummer wurde nicht ausdrücklich dem aktiven Projekt zugeordnet.');
  const report=blankReport();report.quelle=quelle;report.labor='LabelKit (Probenerfassung)';report.bericht='';report.auftragsreferenz=nr||target||'';report.sources={};report.herkunft='labelkit';
  const seen=new Set<string>(),quellen:Record<string,PaarQuelle[]>={PAK:[],Chlorid:[]};let rueckstell=0;report.storniert=stornierteProben(data);
  for(const [key,type] of LISTS)for(const raw of (Array.isArray(data[key])?data[key] as Probe[]:[])){
    if(!raw||typeof raw!=='object')continue;
    if(raw.storniert)continue;   // storniert (LabelKit ab 4.49.0): keine Probe mehr – nicht anbieten, Nummer bleibt vergeben
    const n=number(raw),vs=vorsilbe(data,key),label=`${vs}${n}`;
    if(!n){report.warnings.push(`${type}: eine Probe ohne Nummer wurde übersprungen.`);continue;}
    if(isRueckstellprobe(raw)){rueckstell++;continue;}
    if(seen.has(label)){report.warnings.push(`Probe ${vs==='A'?label:n} ist in LabelKit doppelt vergeben (${type}) und wurde übersprungen.`);continue;}seen.add(label);
    const row:LabSample={label,typ:type,ref:`Probe ${vs==='A'?label:n}`,desc:description(raw).slice(0,500),art:`${type}${str(raw.matrix)?` · ${str(raw.matrix)}`:''}`.slice(0,160)};
    const datum=isoDate(raw.datum);if(datum)row.datum=datum;
    const surface=SURFACE_FROM_LABELKIT[str(raw.z4)];if(surface)row.surface=surface;
    const raum=str(raw.z2).slice(0,MAX_RAUM);if(raum)row.raum=raum;
    report.rows.push(row);
    quellen[type]?.push({label,id:kennung(raw.id),quelle:kennung(raw.sourcePakId),felder:[str(raw.z2),str(raw.z3),str(raw.z4),str(raw.tiefe),str(raw.bkId)||str(raw.bkBez),str(raw.bkVon),str(raw.bkBis)],wischprobe:raw.matrix==='Wischprobe'});
  }
  // 2.15.0: PAK- und Chloridprobe derselben Stelle werden zusammen gesetzt (Doppelschild)
  {const nr=(a:PaarQuelle,b:PaarQuelle)=>probeSort(a.label,b.label),paare=paareAusLabelkit(quellen.PAK.sort(nr),quellen.Chlorid.sort(nr));for(const row of report.rows){const q=paare.get(row.label);if(q)row.paar=q;}}
  const st=report.storniert;if(st.length)report.warnings.push(`${st.map(x=>x.label).join(', ')} ${st.length===1?'ist':'sind'} in LabelKit storniert und ${st.length===1?'wird':'werden'} nicht übernommen – ${st.length===1?'die Nummer bleibt':'die Nummern bleiben'} vergeben.`);
  if(rueckstell)report.warnings.push(`${rueckstell} Bohrkern-Rückstellprobe${rueckstell===1?'':'n'} (nur gesägt und aufbewahrt, keine Analyse) nicht übernommen – dafür gibt es keinen Laborwert.`);
  report.rows.sort((a,b)=>probeSort(a.label,b.label));report.expected=report.rows.length;
  if(!report.rows.length)report.warnings.push(st.length?'Alle Proben der LabelKit-Datei sind storniert.':'Die LabelKit-Datei enthält noch keine PAK-, Chlorid-, Asbest- oder sonstigen Proben.');
  return report;
}
