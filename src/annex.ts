// Anlage „Probenahme und Laborergebnisse“ als Word-Datei: Lageplan je Geschoss (maßstäblich), Probenverzeichnis,
// je Probe ein Probenblatt mit Fotos und Laborwerten, Prüfprotokoll mit Herkunftsnachweis (SHA-256).
// Gerichtsfest gedacht: Messwerte in der Schreibweise des Prüfberichts, keine Interpolation, keine Hochrechnung,
// Einordnung nur in die Skala des Sachverständigen (mit Angabe der Skala) – jede Abweichung steht im Prüfprotokoll.
// Dieser Teil ist rein: er rechnet nur mit den übergebenen Daten (Bilder, Prüfsummen und Dateien liefert annex-run.ts).
import {GRAU,allMarkers,floorName,sheetCount,sheetProject,type Project,type Wert} from './model';
import {ASBEST_PARAM,AUTO_PARAM,rangeText,rateMarkers,scaleFor,shortParameter,valueOf,wertFuer,type Rated} from './results';
import {STIL,type Block,type Cell,type Row} from './docx';

export interface AnnexImage {data:Uint8Array;ext:'png'|'jpeg';widthPx:number;heightPx:number}
export type PhotoStatus='ok'|'changed'|'nohash'|'missing';
export interface AnnexPhoto {file:string;desc:string;section:string;taken:string;sha:string;status:PhotoStatus;labels:string[];probe?:string;image?:AnnexImage}
export interface AnnexPlanPage {floor:string;image:AnnexImage;widthMm:number;heightMm:number;ratio:number|null;results:boolean;
  /** Hinweis, wenn Werte auf dieser Planseite aus einem vorläufigen Prüfbericht stammen */
  vorlaeufig?:string}
export interface AnnexSource {role:string;name:string;stand:string;sha:string}
export interface AnnexSample {label:string;floor:string;placed:boolean;desc:string;note:string;art:string;datum:string;labNr:string;ref:string;bericht:string;labor:string;werte:Wert[];value?:Wert;rating:string;excerpt?:AnnexImage}
export interface AnnexCheck {text:string;ok:boolean;detail?:string}
export interface AnnexInput {
  title:string;nr:string;ort:string;projectData:Record<string,unknown>;parameter:string;scaleNotes:string[];
  /** Termin-Wahl (2.7.0, nur bei mehreren Ortsterminen): Deckblatt nennt diesen Termin statt immer Termin 1 */termin?:{feld:string;wert:string};
  plans:AnnexPlanPage[];samples:AnnexSample[];photos:AnnexPhoto[];sources:AnnexSource[];checks:AnnexCheck[];
  created:string;app:string;maxPhotos:number;photosIncluded:boolean;
  /** Hinweis, wenn Werte aus einem vorläufigen Prüfbericht stammen (sonst leer) */
  vorlaeufig?:string;
}

const W=9070;   // Textbreite in twips (A4, Ränder 25 mm)
const t=(v:unknown)=>v==null?'':String(v).trim();
// Projektzentrale: Schadendatum „nicht bekannt“ wird als 'unbekannt' gespeichert – nie als Datum lesen.
const deDate=(v:string)=>{if(t(v)==='unbekannt')return 'nicht bekannt';const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(t(v));return m?`${m[3]}.${m[2]}.${m[1]}`:t(v);};
const clock=(iso:string)=>{const d=new Date(iso);if(isNaN(+d))return iso;const z=(n:number)=>String(n).padStart(2,'0');return `${z(d.getDate())}.${z(d.getMonth()+1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())} Uhr`;};
const order=(a:string,b:string)=>a.localeCompare(b,'de',{numeric:true});
/** „P1, p 2; Probe 3“ → ['P1','P2','P3'] (wie FotoKit). Bohrkern-IDs („EG-WZ-B-7“, „EG-WZ-B-7-T2“) über die
 *  Zuordnung aus LabelKit (bohrkernNummern); Unbekanntes bleibt wie geschrieben. */
export function photoLabels(s:string,bk?:Map<string,string[]>){
  const one=(x:string)=>{const m=/^(?:p|probe)?\s*-?\s*0*(\d+)\s*([a-z]?)$/i.exec(x);if(m)return `P${m[1]}${m[2].toLowerCase()}`;const a=/^(?:probe\s*)?a\s*-?\s*0*([1-9]\d*)$/i.exec(x);return a?`A${a[1]}`:x.toUpperCase();};   // 2.12.0: „A5“ wie FotoKit normProbe
  return [...new Set(String(s||'').split(/[,;/]+/).map(x=>x.trim()).filter(Boolean).flatMap(x=>{const p=one(x);return (!/^P\d+[a-z]?$/.test(p)&&(bk?.get(p)||bk?.get(x.toUpperCase())))||[p];}))];
}
/** Bohrkerne aus der LabelKit-Projektdatei: Kern-ID → alle analysierten Segmente, Segment-ID → genau dieses (P-Nummer).
 *  Rückstellproben haben keinen Laborwert und zählen nicht. Gleiche Regel in FotoKit (Ergebnistabelle). */
export function bohrkernNummern(daten:unknown){
  const map=new Map<string,string[]>(),liste=(daten as {sonstigeProben?:unknown})?.sonstigeProben;
  const add=(k:unknown,pn:string)=>{const key=String(k??'').trim().toUpperCase();if(!key)return;const l=map.get(key)||[];if(!l.includes(pn))l.push(pn);map.set(key,l);};
  for(const raw of Array.isArray(liste)?liste:[]){
    if(!raw||typeof raw!=='object')continue;const p=raw as Record<string,unknown>;if(p.matrix!=='Bohrkern')continue;
    if(String(p.bkStatus??'').trim().toUpperCase()==='R'||String(p.notiz??'').trim()==='Rückstellprobe – nicht analysieren')continue;
    const n=[p._nr,p.chloridNr,p.id].map(Number).find(v=>Number.isSafeInteger(v)&&v>0&&v<1e9);if(!n)continue;
    const id=String(p.bkId??'').trim();add(id,`P${n}`);add(id.replace(/-T\d+$/i,''),`P${n}`);add(p.bkBez,`P${n}`);
  }
  return map;
}

const PAK_UNTER_BG='PAK unter BG';
/** Einordnung je Probe als Text (Kategorie der Skala, „unter BG“, „n.n.“ … oder leer ohne Wert). */
function ratingTexts(rated:Rated){
  const out=new Map<string,string>();
  for(const g of rated.groups)for(const c of g.cats)for(const l of c.labels)out.set(l,c.name);
  for(const l of rated.below)out.set(l,'unter BG');
  for(const l of rated.notDetected)out.set(l,'n. n.');
  for(const l of rated.notDetermined)out.set(l,'n. b.');
  for(const l of rated.pakBelow)out.set(l,PAK_UNTER_BG);
  for(const l of rated.unrated)out.set(l,'ohne Bewertung');
  return out;
}
/** Alle Proben des Projekts (alle Geschosse, platziert und noch nicht platziert) in Nummernfolge. */
export function collectSamples(p:Project):AnnexSample[]{
  const parameter=p.results?.parameter||'',origins=new Map((p.labReports||[]).map(r=>[r.id,r]));
  const rows:AnnexSample[]=[];
  for(let i=0;i<sheetCount(p);i++){
    const view=sheetProject(p,i),rated=parameter?rateMarkers(view):null,texts=rated?ratingTexts(rated):new Map<string,string>();
    for(const m of view.markers){if(m.kind!=='sample'||m[GRAU])continue;const lab=m.lab,o=lab?.reportId?origins.get(lab.reportId):undefined,value=parameter?valueOf(m,parameter):undefined;
      rows.push({label:m.label,floor:floorName(p,i),placed:true,desc:t(lab?.desc),note:t(m.note)!==t(lab?.desc)?t(m.note):'',art:t(lab?.art),datum:t(lab?lab.datum:m.datum),labNr:t(lab?.labNr),ref:t(lab?.ref),
        bericht:t(lab?.bericht),labor:t(o?.labor),werte:lab?.werte||[],value,rating:value?texts.get(m.label)||'ohne Bewertung':''});}
  }
  for(const r of p.pending||[]){const o=r.reportId?origins.get(r.reportId):undefined,value=parameter?wertFuer(r.werte,parameter):undefined;
    rows.push({label:r.label,floor:'',placed:false,desc:t(r.desc),note:'',art:t(r.art),datum:t(r.datum),labNr:t(r.labNr),ref:t(r.ref),bericht:t(r.bericht),labor:t(o?.labor),werte:r.werte||[],value,rating:value?'nicht im Plan':''});}
  return rows.sort((a,b)=>order(a.label,b.label));
}
/** Beschreibung der verwendeten Skalen (je Einheit), damit die Einordnung nachvollziehbar ist. */
export function scaleNotes(p:Project):string[]{
  const s=p.results;if(!s?.parameter)return [];const seen=new Set<string>(),notes:string[]=[];
  for(const m of allMarkers(p)){if(m[GRAU])continue;const w=valueOf(m,s.parameter);if(!w||seen.has(`${w.p}|${w.u}`))continue;seen.add(`${w.p}|${w.u}`);
    const eff=scaleFor(s,w.p,w.u),scale=eff.scale,was=`${shortParameter(w.p)}${w.u?` in ${w.u}`:''}`;
    if(!scale?.cats.length){notes.push(`${was}: keine Skala hinterlegt – Werte ohne Einordnung.`);continue;}
    if(w.p===ASBEST_PARAM&&!w.u){notes.push(`${was}: Befund wie im Prüfbericht – „Asbest nachgewiesen“ hellrot, sonst grün.`);continue;}
    notes.push(`${was}: ${scale.name?`Skala „${scale.name}“`:'Skala'}${eff.vds?(eff.angepasst?' (VdS-Referenz, im Projekt angepasst)':''):' (Vorgabe des Sachverständigen)'} – ${scale.cats.map((c,i)=>`${c.name} ${rangeText(scale,i,w.u)}`).join(' · ')}.`);}
  return notes;
}

/** Prüfungen vor dem Erstellen. Nichts wird verschwiegen: jede Lücke wird mit den betroffenen Proben/Dateien genannt. */
export function annexChecks(samples:AnnexSample[],photos:AnnexPhoto[],plans:{floor:string;ratio:number|null}[],parameter:string,photosChecked:boolean,extra:AnnexCheck[]=[]):AnnexCheck[]{
  const list=(xs:string[],max=12)=>xs.length>max?`${xs.slice(0,max).join(', ')} … (+${xs.length-max})`:xs.join(', ');
  const placed=samples.filter(s=>s.placed),pending=samples.filter(s=>!s.placed).map(s=>s.label);
  const out:AnnexCheck[]=[{text:`${placed.length} Probenahmestelle${placed.length===1?'':'n'} im Plan`,ok:placed.length>0}];
  out.push(pending.length?{text:'Proben ohne Lage im Plan',ok:false,detail:list(pending)}:{text:'Alle Proben haben eine Lage im Plan',ok:true});
  if(parameter){const without=samples.filter(s=>!s.value).map(s=>s.label);
    out.push(without.length?{text:`Proben ohne Messwert für ${shortParameter(parameter)}`,ok:false,detail:list(without)}:{text:`Alle Proben haben einen Messwert für ${shortParameter(parameter)}`,ok:true});
    const unrated=samples.filter(s=>s.rating==='ohne Bewertung').map(s=>s.label);if(unrated.length)out.push({text:'Messwert ohne Einordnung (keine Skala für die Einheit oder Zahl nicht eindeutig)',ok:false,detail:list(unrated)});
  }else out.push({text:'Noch keine Laborwerte im Projekt',ok:false});
  const uncal=plans.filter(x=>!x.ratio).map(x=>x.floor||'Plan');
  out.push(uncal.length?{text:'Lageplan ohne Maßstab (nicht kalibriert oder zu groß)',ok:false,detail:list(uncal)}:{text:'Alle Lagepläne mit Maßstabsangabe (ca.)',ok:true});
  if(photosChecked){
    const labels=new Set(samples.map(s=>s.label)),without=samples.filter(s=>!photos.some(f=>f.labels.includes(s.label))).map(s=>s.label);
    out.push(without.length?{text:'Proben ohne zugeordnetes Foto (FotoKit „Probe-Nr.“)',ok:false,detail:list(without)}:{text:'Jede Probe hat mindestens ein Foto',ok:true});
    const unknown=[...new Set(photos.flatMap(f=>f.labels.filter(l=>!labels.has(l))))].sort(order);
    if(unknown.length)out.push({text:'Fotos mit Probe-Nr., die im Projekt nicht vorkommt',ok:false,detail:list(unknown)});
    const changed=photos.filter(f=>f.status==='changed').map(f=>f.file),missing=photos.filter(f=>f.status==='missing').map(f=>f.file),nohash=photos.filter(f=>f.status==='nohash').map(f=>f.file);
    out.push(changed.length?{text:'Fotos verändert seit der Prüfsumme in FotoKit',ok:false,detail:list(changed)}:{text:`Keine Fotos verändert seit FotoKit (Prüfsumme erneut berechnet und verglichen: ${photos.filter(f=>f.status==='ok').length})`,ok:true});
    if(missing.length)out.push({text:'Fotos in FotoKit erfasst, aber nicht im Ordner „Fotos“',ok:false,detail:list(missing)});
    if(nohash.length)out.push({text:'Fotos ohne gespeicherte Prüfsumme in FotoKit (nur aktuelle Prüfsumme angegeben)',ok:false,detail:list(nohash)});
  }else out.push({text:'Fotos nicht einbezogen (kein Projektordner oder ohne FotoKit-Daten)',ok:false});
  return [...out,...extra];
}

const P=(text:string,o:Record<string,unknown>={})=>({t:'p' as const,text,size:11,...o});
const head=(text:string,pageBreak=true)=>STIL.abschnitt(text,{pageBreakBefore:pageBreak});
const small=(text:string,o:Record<string,unknown>={})=>STIL.hinweis(text,o);
const imageSize=(img:AnnexImage,maxW:number,maxH:number)=>{const s=Math.min(maxW/img.widthPx,maxH/img.heightPx);return {widthMm:img.widthPx*s,heightMm:img.heightPx*s};};
const th=(text:string,o:Partial<Cell>={}):Cell=>({text,b:true,...o});

export function annexBlocks(a:AnnexInput):Block[]{
  const pd=a.projectData,b:Block[]=[];const param=a.parameter?shortParameter(a.parameter):'';
  const nrs=a.samples.map(s=>s.label);
  // 1 · Deckblatt
  b.push(STIL.titel(`${a.title}: Probenahme und Laborergebnisse`));
  b.push(STIL.unterzeile(`Projekt ${a.nr}${a.ort?` · ${a.ort}`:''}`));
  const info:[string,string][]=([['Objekt',t(pd.objekt)],['Auftraggeber',t(pd.auftraggeber)],['Schaden-Nr. des Auftraggebers',t(pd.schadennummer)],['Schadenereignis',t(pd.schadenereignis)],
    ['Schadendatum',deDate(t(pd.schadendatum))],a.termin?[a.termin.feld,a.termin.wert]:['Ortstermin',deDate(t(pd.ortstermin))],['Sachverständiger',t(pd.sachverstaendiger)]] as [string,string][]).filter(([,v])=>v);
  if(info.length)b.push({t:'table',widths:[3000,W-3000],size:10,rows:info.map(([k,v])=>({cells:[STIL.label(k),{text:v}]}))});
  const withValue=a.samples.filter(s=>s.value).length,photoCount=new Set(a.photos.filter(f=>f.labels.length).map(f=>f.file)).size;
  b.push(P(`${a.samples.length} Probe${a.samples.length===1?'':'n'} auf ${a.plans.length} Plan${a.plans.length===1?'':'seiten'}`+(param?` · ${withValue} mit Messwert für ${param}`:'')+(a.photosIncluded?` · ${photoCount} zugeordnete Foto${photoCount===1?'':'s'}`:''),{before:120,after:160}));
  b.push(STIL.zwischen('Inhalt',{before:0}));
  const inhalt=[`1. Lageplan der Probenahmestellen${a.plans.length>1?` (${a.plans.map(x=>x.floor||'Plan').join(', ')})`:''}`,'2. Probenverzeichnis'+(param?' mit Messwerten':''),
    `3. Probenblätter${nrs.length?` ${nrs[0]}${nrs.length>1?`–${nrs.at(-1)}`:''}`:''} (je Probe mit Lage${a.photosIncluded?', Fotos':''} und Laborwerten)`,'4. Prüfprotokoll und Herkunftsnachweis'];
  inhalt.forEach(x=>b.push(P(x,{after:20,indent:284})));

  // 2 · Lagepläne (maßstäblich: Bild in Originalgröße einsetzen)
  a.plans.forEach((pl,i)=>{
    b.push(head(`1. Lageplan der Probenahmestellen${pl.floor?` – ${pl.floor}`:''}${a.plans.length>1?` (${i+1}/${a.plans.length})`:''}`));
    b.push({t:'image',data:pl.image.data,ext:pl.image.ext,widthMm:pl.widthMm,heightMm:pl.heightMm,alt:`Lageplan ${pl.floor}`,after:40});
    b.push(small(`${pl.results?`Ergebniskarte: Proben eingefärbt nach ${param||'Messwert'} (Legende im Plan).`:'Probenplan.'} ${pl.ratio?`Maßstab ca. 1:${pl.ratio.toLocaleString('de-DE')}.`:'Ohne Maßstab (Plan nicht kalibriert).'}`,{align:'center'}));
    if(pl.results&&pl.vorlaeufig)b.push(small(pl.vorlaeufig,{align:'center',color:'B3261E'}));
  });

  // 3 · Probenverzeichnis
  b.push(head('2. Probenverzeichnis'));
  if(param)b.push(P(`Parameter: ${a.parameter===AUTO_PARAM?'je Probenart – Σ16 EPA-PAK, Chlorid, Asbest':a.parameter}`,{size:10,after:80}));
  // Spalte „Geschoss“ nur bei mehreren Plänen; nicht platzierte Proben stehen dann in „Probenahmestelle“
  // Breiten so, dass Datum, „Probe“ und „Referenzwert“ nicht mitten im Wort umbrechen
  const floors=a.plans.length>1,w=floors?[650,900,1550,1200,1050,1150,1170,1400]:[650,2050,1200,1050,1250,1270,1600];
  const heads=['Probe',...(floors?['Geschoss']:[]),'Probenahmestelle','Art','Datum','Labor-Nr.','Messwert','Einordnung'];
  const rows:Row[]=[{header:true,cells:heads.map(h=>({...th(h),size:8.5}))}];
  for(const s of a.samples){const stelle=[s.desc,s.note,!floors&&!s.placed?'(nicht im Plan)':''].filter(Boolean).join('\n');
    rows.push({cells:[{text:s.label,b:true},...(floors?[{text:s.placed?s.floor||'–':'nicht im Plan'}]:[]),{text:stelle},{text:s.art},{text:deDate(s.datum)},{text:s.labNr},
    {text:s.value?`${s.value.r} ${s.value.u}`.trim():''},{text:s.rating.replace(/\//g,'/\u200B')}]});}   // „erreicht/überschritten“ bricht am Schrägstrich
  b.push({t:'table',widths:w,rows,size:8.5});
  b.push(small('Messwerte unverändert in der Schreibweise des Prüfberichts. BG = Bestimmungsgrenze, n. n. = nicht nachgewiesen, n. b. = nicht bestimmt. '+(a.samples.some(s=>s.rating===PAK_UNTER_BG)?`${PAK_UNTER_BG}: Summe laut Prüfbericht nicht berechenbar (n.b.), alle 16 Einzelverbindungen unterhalb der Bestimmungsgrenze. `:'')+'Keine Werte zwischen den Probenahmestellen interpoliert oder hochgerechnet.',{before:80}));
  for(const n of a.scaleNotes)b.push(small(`Einordnung · ${n}`));
  if(a.scaleNotes.length)b.push(small('Die Einordnung ist eine Zuordnung zur angegebenen Skala und ersetzt nicht die Bewertung im Gutachtentext.'));
  if(a.vorlaeufig)b.push(small(a.vorlaeufig,{color:'B3261E'}));

  // 4 · Probenblätter
  for(const s of a.samples){
    b.push(STIL.titel(`Probenblatt ${s.label}`,{size:13,pageBreakBefore:true,rule:undefined}));
    b.push(STIL.unterzeile([s.art,s.placed?s.floor:'nicht im Plan platziert'].filter(Boolean).join(' · '),{before:0,after:140,keepNext:true}));
    const d:[string,string][]=([['Probenahmestelle',s.desc],['Notiz im Plan',s.note],['Geschoss',s.placed?s.floor:'nicht im Plan'],['Art / Matrix',s.art],['Probenahmedatum',deDate(s.datum)],
      ['Laborreferenz',s.ref],['Labor-Nr.',s.labNr],['Prüfbericht',[s.bericht,s.labor].filter(Boolean).join(' · ')],
      ...(param?[[`${a.parameter===AUTO_PARAM&&s.value?shortParameter(s.value.p):param} (Einordnung)`,s.value?`${s.value.r} ${s.value.u}`.trim()+(s.rating?` · ${s.rating}`:''):'kein Messwert']]:[])] as [string,string][]).filter(([,v])=>v);
    b.push({t:'table',widths:[2800,W-2800],size:9.5,rows:d.map(([k,v])=>({cells:[STIL.label(k),{text:v}]}))});
    if(s.excerpt){const sz=imageSize(s.excerpt,95,55);b.push({t:'image',data:s.excerpt.data,ext:s.excerpt.ext,...sz,alt:`Lage von ${s.label}`,after:20,keepNext:true});b.push(small(`Lage im Plan${s.floor?` (${s.floor})`:''} – Ausschnitt, ohne Maßstab`,{align:'center'}));}
    if(a.photosIncluded){
      const fotos=a.photos.filter(f=>f.labels.includes(s.label)),shown=fotos.filter(f=>f.image).slice(0,a.maxPhotos);
      if(!fotos.length)b.push(small('Keine Fotos mit dieser Probe-Nr. in FotoKit.',{before:120}));
      else{
        const cell=(f:typeof fotos[number]):Cell=>({image:{data:f.image!.data,ext:f.image!.ext,...imageSize(f.image!,76,57),alt:f.desc||f.file},paras:[
          {text:f.desc||f.file,size:8.5,i:true,align:'center',after:0},{text:`${f.file}${f.taken?` · ${f.taken}`:''}`,size:7.5,align:'center',after:0},
          {text:`SHA-256 ${f.sha.slice(0,16)}… · ${{ok:'unverändert seit FotoKit',changed:'VERÄNDERT seit FotoKit',nohash:'ohne FotoKit-Prüfsumme',missing:'fehlt'}[f.status]}`,size:7,mono:false,align:'center',after:60}]});
        const r:Row[]=[];for(let i=0;i<shown.length;i+=2)r.push({cells:[cell(shown[i]),shown[i+1]?cell(shown[i+1]):{text:''}]});
        if(r.length)b.push({t:'table',widths:[W/2,W/2],borders:false,size:8.5,rows:r});
        const rest=fotos.filter(f=>!shown.includes(f));if(rest.length)b.push(small(`Weitere Fotos zu ${s.label}: ${rest.map(f=>f.file).join(', ')}`));
      }
    }
    b.push(STIL.zwischen('Laborwerte (Schreibweise des Prüfberichts)'));
    if(s.werte.length)b.push({t:'table',widths:[5070,2200,1800],size:9,rows:[{header:true,cells:[th('Parameter'),th('Ergebnis'),th('Einheit')]},...s.werte.map(x=>{const fett=x.p===(s.value?.p??a.parameter)&&(!s.value||x.u===s.value.u);return {cells:[{text:x.p,b:fett},{text:x.r,b:fett},{text:x.u}]};})]});
    else b.push(small('Keine Laborwerte zugeordnet.'));
  }

  // 5 · Prüfprotokoll
  b.push(head('4. Prüfprotokoll und Herkunftsnachweis'));
  b.push(P('Automatisch beim Erstellen dieser Anlage geprüft. Jede Abweichung wird hier genannt.',{size:10,after:120}));
  b.push({t:'table',widths:[700,4400,W-5100],size:9,rows:[{header:true,cells:[th(''),th('Prüfung'),th('Betroffen')]},...a.checks.map(c=>({cells:[{text:c.ok?'✓':'!',b:true,align:'center' as const},{text:c.text},{text:c.detail||''}]}))]});
  b.push(STIL.zwischen('Quelldateien'));
  b.push({t:'table',widths:[2000,3000,1500,W-6500],size:8,rows:[{header:true,cells:[th('Rolle'),th('Datei'),th('Stand'),th('SHA-256')]},...a.sources.map(x=>({cells:[{text:x.role},{text:x.name},{text:x.stand},{text:x.sha,mono:true,size:6.5}]}))]});
  const fotoRows=a.photos.filter(f=>f.labels.length);
  if(a.photosIncluded&&fotoRows.length){
    b.push(STIL.zwischen('Fotos'));
    b.push({t:'table',widths:[900,2600,1500,W-5000],size:8,rows:[{header:true,cells:[th('Probe'),th('Datei'),th('Status'),th('SHA-256 (beim Erstellen berechnet)')]},
      ...fotoRows.map(f=>({cells:[{text:f.labels.join(', ')+(f.probe&&f.probe.toUpperCase()!==f.labels.join(', ')?` (${f.probe})`:'')},{text:f.file},{text:{ok:'unverändert',changed:'verändert',nohash:'ohne FotoKit-Prüfsumme',missing:'fehlt'}[f.status]},{text:f.sha||'–',mono:true,size:6.5}]}))]});
    b.push(small('In der Anlage sind verkleinerte Kopien abgebildet; maßgeblich sind die Originaldateien im Ordner „Fotos“ mit der angegebenen Prüfsumme.'));
  }
  b.push(STIL.zwischen('Verfahren'));
  for(const x of ['Lage, Proben und Messwerte stammen aus der PlanKit-Projektdatei; Messwerte wurden maschinell aus dem Laborbericht übernommen und unverändert wiedergegeben.',
    'Keine Interpolation oder Hochrechnung zwischen Probenahmestellen. Einordnung nur in die angegebene Skala.',
    'Prüfsummen (SHA-256) wurden beim Erstellen dieser Anlage aus den Dateien berechnet. Nachprüfen unter Windows: certutil -hashfile "Datei" SHA256 – das Ergebnis muss mit der Tabelle übereinstimmen.'])b.push(small(x,{after:60}));
  b.push(small(`Erstellt am ${clock(a.created)} mit ${a.app}.`,{before:120}));
  return b;
}
