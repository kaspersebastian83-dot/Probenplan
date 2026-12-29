// Anlage Probenahme erstellen (Browser-Teil): Planseiten und Ausschnitte rendern, Fotos aus FotoKit lesen, prüfen und
// verkleinern, Prüfsummen der Quelldateien berechnen, Word-Datei bauen und – im Projektordner – nie überschreibend
// in „Mitteilungen“ speichern (mit Zeile im „_Anlagen-Protokoll.txt“, wie die Anlagen aus der Projektzentrale).
import {build} from './docx';
import {annexBlocks,annexChecks,bohrkernNummern,collectSamples,photoLabels,scaleNotes,type AnnexCheck,type AnnexImage,type AnnexPhoto,type AnnexPlanPage,type AnnexSample,type AnnexSource} from './annex';
import {renderSheet,sheetLayout,vorlaeufigHinweis} from './sheet';
import {drawPlanContent} from './export';
import {ensureInk,labeled,type Shown} from './labels';
import {clone,floorName,markerSize,sheetCount,sheetProject,type Project} from './model';
import {hasValues,prepare,rateMarkers} from './results';
import {berichtQuellen,vorlaeufigeBerichte,vorlaeufigText} from './lab-provenance';
import {fileInfo,fileRevision,findSubdir,listFiles,projectFileName,planOrdner,planPfad,AUFTRAEGE,LABOR,type ProjectFolder} from './folder';
import {ort,ortZumSchreiben} from './so';
import {eigeneLabelkitDatei,keineLabelkitDateiText,labelkitDateiWaehlen} from './labelkit';
import {annexFileName} from './anlage-name';
export {annexFileName};

export const ANNEX_DIR='Mitteilungen',ANNEX_LOG='_Anlagen-Protokoll.txt',FOTOS='Fotos',FOTOKIT_FILE='_Bildumbenenner.json';
/** termin (2.7.0, nur bei mehreren Ortsterminen; p ist dann schon die Termin-Ansicht): Deckblatt, Planseiten (nur diese Pläne – T7),
 *  Zeilen fürs Prüfprotokoll und alle Probennummern des Projekts (Fotos von Proben anderer Termine gehören nicht in diese Anlage). */
export interface AnnexTermin {kopf:{feld:string;wert:string};blaetter:number[];checks:AnnexCheck[];projektProben:Set<string>}
export interface AnnexOptions {title:string;maxPhotos:number;results:boolean;objekt:string;projectData:Record<string,unknown>;projectDataSource?:File|null;projectDataStale?:boolean;app:string;progress?:(text:string)=>void;termin?:AnnexTermin}
type Dir=ProjectFolder['dir'];

const stand=(ms:number)=>{const d=new Date(ms),z=(n:number)=>String(n).padStart(2,'0');return `${z(d.getDate())}.${z(d.getMonth()+1)}.${d.getFullYear()} ${z(d.getHours())}:${z(d.getMinutes())}`;};
const today=()=>{const d=new Date(),z=(n:number)=>String(n).padStart(2,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`;};
async function sha(data:BufferSource){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(n=>n.toString(16).padStart(2,'0')).join('');}
async function canvasBytes(canvas:HTMLCanvasElement,type:'image/png'|'image/jpeg',quality?:number):Promise<AnnexImage>{
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Der Browser konnte das Bild nicht erzeugen.')),type,quality));
  return {data:new Uint8Array(await blob.arrayBuffer()),ext:type==='image/png'?'png':'jpeg',widthPx:canvas.width,heightPx:canvas.height};
}
const release=(c:HTMLCanvasElement|null)=>{if(c){c.width=1;c.height=1;}};

/** Je Geschoss eine maßstäbliche Planseite (Format „anlage“, 200 dpi). */
async function planPages(p:Project,o:AnnexOptions):Promise<AnnexPlanPage[]>{
  const blaetter=o.termin?o.termin.blaetter:Array.from({length:sheetCount(p)},(_,i)=>i),n=blaetter.length,out:AnnexPlanPage[]=[];
  for(const [j,i] of blaetter.entries()){o.progress?.(`Plan ${j+1} von ${n} wird gezeichnet …`);
    const view=clone(sheetProject(p,i)),rated=o.results?rateMarkers(view):null,layout=sheetLayout(view,'anlage',rated);let canvas:HTMLCanvasElement|null=null;
    try{canvas=await renderSheet(view,layout,rated,{objekt:o.objekt,page:j+1,pages:n},200);out.push({floor:floorName(p,i),image:await canvasBytes(canvas,'image/png'),widthMm:layout.width,heightMm:layout.height,ratio:layout.ratio,results:!!rated,vorlaeufig:vorlaeufigHinweis(view,rated)});}
    finally{release(canvas);}
  }
  return out;
}
/** Ausschnitt um eine Probe (ohne Maßstab) mit Markierungsring. */
async function excerpts(p:Project,o:AnnexOptions,samples:AnnexSample[]){
  for(let i=0;i<sheetCount(p);i++){
    const view=clone(sheetProject(p,i)),rated=o.results?rateMarkers(view):null,span=Math.max(view.plan.width,view.plan.height)*.3,r=markerSize(view);await ensureInk(view.plan);const anzeige=new Map((labeled(view,rated).markers as Shown[]).map(m=>[m.id,m]));
    for(const roh of view.markers){const a=anzeige.get(roh.id),m=a?.doppel&&!a.auto&&!a.doppel.kasten?{...roh,lx:a.lx,ly:a.ly}:roh;   // Doppelschild: Ring um das eigene Schild, nicht um die Naht
      if(m.kind!=='sample')continue;const s=samples.find(x=>x.label===m.label&&x.placed);if(!s)continue;
      o.progress?.(`Lage ${m.label} …`);
      const box={x:m.lx-span*.75,y:m.ly-span*.5,width:span*1.5,height:span},W=900,k=W/box.width;let canvas:HTMLCanvasElement|null=document.createElement('canvas');
      try{canvas.width=W;canvas.height=Math.round(box.height*k);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Kein Bildspeicher verfügbar.');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);await drawPlanContent(ctx,view,box,0,0,k,rated);
        ctx.strokeStyle='#e0ae42';ctx.lineWidth=5;ctx.setLineDash([12,8]);ctx.beginPath();ctx.arc((m.lx-box.x)*k,(m.ly-box.y)*k,Math.max(r*k*2.1,22),0,2*Math.PI);ctx.stroke();
        ctx.setLineDash([]);ctx.strokeStyle='#8a97a3';ctx.lineWidth=2;ctx.strokeRect(1,1,canvas.width-2,canvas.height-2);
        s.excerpt=await canvasBytes(canvas,'image/jpeg',.88);}
      finally{release(canvas);canvas=null;}
    }
  }
}

interface FotoKitImage {beschreibung?:string;abschnitt?:string;probe?:string;drehung?:number;aussortiert?:boolean;original?:{name?:string;aufnahme?:string};sha256?:{wert?:string}}
/** Foto über seinen FotoKit-Schlüssel lesen (FotoKit ab 2.7.0, O2/O3): „Datei“ direkt in „Fotos“ oder „Unterordner/Datei“ –
 *  genau eine Ebene, „/“ als Trenner. Ein Ordnerteil, der leer ist, „..“ heißt oder mit „_“ oder „.“ beginnt, wird nicht gelesen
 *  (null = fehlt). Ein nicht gefundener Unterordner wirft NotFoundError wie getFileHandle. */
async function fotoDatei(fotos:Dir,schluessel:string):Promise<File|null>{
  const teile=schluessel.split('/');if(teile.length===1)return fileInfo(fotos,schluessel);
  const [ordner,datei]=teile;if(teile.length!==2||!ordner||ordner==='..'||/^[_.]/.test(ordner))return null;
  return fileInfo(await fotos.getDirectoryHandle(ordner) as Dir,datei);
}
/** Fotos mit Probe-Nr. aus FotoKit: Datei lesen, Prüfsumme neu berechnen und mit FotoKit vergleichen, für die Anlage verkleinern. */
async function photos(f:ProjectFolder,o:AnnexOptions,samples:AnnexSample[],sources:AnnexSource[],bk?:Map<string,string[]>):Promise<AnnexPhoto[]|null>{
  const dir=await findSubdir(f.dir,FOTOS);if(!dir)return null;
  const fk=await ort(f.dir,'fotokit'),fkDir=fk.wo==='neu'?fk.dir:dir,fkName=`${fk.wo==='neu'?fk.pfad:FOTOS}/${FOTOKIT_FILE}`;   // FotoKit-Datei: „Fotos“ oder künftig „_Spektron/FotoKit“
  const json=fkDir?await fileInfo(fkDir,FOTOKIT_FILE):null;if(!json)return null;
  let data:{bilder?:Record<string,FotoKitImage>;reihenfolge?:string[]};try{data=JSON.parse(await json.text());}catch{throw Error(`„${fkName}“ ist nicht lesbar.`);}
  sources.push({role:'Fotos und Probe-Nr. (FotoKit)',name:fkName,stand:stand(json.lastModified),sha:await sha(await json.arrayBuffer())});
  const rank=new Map((data.reihenfolge||[]).map((n,i)=>[n,i]));
  const entries=Object.entries(data.bilder||{}).filter(([,v])=>v&&!v.aussortiert&&String(v.probe||'').trim())
    .sort(([a],[b])=>(rank.get(a)??1e9)-(rank.get(b)??1e9)||a.localeCompare(b,'de',{numeric:true}));
  const labels=new Set(samples.map(s=>s.label)),shownPer=new Map<string,number>(),out:AnnexPhoto[]=[];
  for(const [i,[name,v]] of entries.entries()){
    o.progress?.(`Foto ${i+1} von ${entries.length} wird geprüft …`);
    const ls=photoLabels(String(v.probe),bk),stored=String(v.sha256?.wert||'').toLowerCase();
    // Fehler je Foto (Unterordner fehlt, Name nicht erlaubt, Datei nicht lesbar): das Foto gilt als „fehlt“, die Anlage läuft weiter
    let file:File|null=null,digest='';try{file=await fotoDatei(dir,name);if(file)digest=(await fileRevision(file))||'';}catch{file=null;}
    const photo:AnnexPhoto={file:name,desc:String(v.beschreibung||'').trim(),section:String(v.abschnitt||'').trim(),taken:String(v.original?.aufnahme||'').trim(),sha:'',status:'missing',labels:ls,probe:String(v.probe).trim()};
    if(file){photo.sha=digest;photo.status=!stored?'nohash':stored===photo.sha?'ok':'changed';
      const wanted=ls.some(l=>labels.has(l)&&(shownPer.get(l)||0)<o.maxPhotos);
      if(wanted&&o.maxPhotos>0){try{photo.image=await shrink(file,Number(v.drehung)||0);ls.forEach(l=>shownPer.set(l,(shownPer.get(l)||0)+1));}catch{/* nicht lesbares Bildformat (z. B. HEIC): nur in der Liste */}}}
    out.push(photo);
  }
  return out;
}
/** Verkleinerte Kopie (längste Seite 1600 px, JPEG); EXIF-Ausrichtung und FotoKit-Drehung werden angewendet. */
async function shrink(file:File,rotation:number):Promise<AnnexImage>{
  const bmp=await createImageBitmap(file,{imageOrientation:'from-image'});let canvas:HTMLCanvasElement|null=document.createElement('canvas');
  try{const turn=((Math.round(rotation/90)%4)+4)%4,s=Math.min(1,1600/Math.max(bmp.width,bmp.height)),w=Math.round(bmp.width*s),h=Math.round(bmp.height*s);
    canvas.width=turn%2?h:w;canvas.height=turn%2?w:h;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Kein Bildspeicher verfügbar.');
    ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(turn*Math.PI/2);ctx.drawImage(bmp,-w/2,-h/2,w,h);
    return await canvasBytes(canvas,'image/jpeg',.85);}
  finally{bmp.close();release(canvas);canvas=null;}
}
async function hashSource(dir:Dir|null,folderName:string,name:string,role:string,sources:AnnexSource[],missing:string[]){
  const file=dir?await fileInfo(dir,name):null;
  if(!file){missing.push(`${folderName}/${name}`);sources.push({role,name:`${folderName}/${name}`,stand:'–',sha:'nicht gefunden'});return;}
  sources.push({role,name:`${folderName}/${name}`,stand:stand(file.lastModified),sha:await sha(await file.arrayBuffer())});
}
/** Baut die Anlage. folder=null: ohne Fotos und Quelldateien (nur Projektstand), zum Herunterladen. */
export async function createAnnex(p:Project,folder:ProjectFolder|null,o:AnnexOptions){
  const project=clone(p),created=new Date().toISOString(),sources:AnnexSource[]=[],missing:string[]=[],extra:AnnexCheck[]=[];
  // Parameter und Skalen wie in der Ergebniskarte (fehlende Skalen aus FotoKit) – nur in der Kopie für die Anlage
  if(hasValues(project))prepare(project);
  const samples=collectSamples(project);if(!samples.length)throw Error('Im Projekt gibt es noch keine Proben.');
  const plans=await planPages(project,o);await excerpts(project,o,samples);
  let fotos:AnnexPhoto[]|null=null;
  if(folder){
    o.progress?.('Quelldateien werden geprüft …');
    const planFile=await fileInfo(planOrdner(folder),projectFileName(folder));
    sources.push(planFile?{role:'Lage, Proben, Messwerte (PlanKit)',name:`${planPfad(folder)}/${projectFileName(folder)}`,stand:stand(planFile.lastModified),sha:(await fileRevision(planFile))||''}:{role:'PlanKit-Projekt',name:`${planPfad(folder)}/${projectFileName(folder)}`,stand:'–',sha:'nicht gefunden'});
    const lab=await findSubdir(folder.dir,LABOR);
    // Nur Berichte, aus denen Proben im Projekt stammen (ersetzte vorläufige Berichte nicht), je Datei einmal
    for(const {name,origin:r} of berichtQuellen(project))
      await hashSource(lab,LABOR,name,`Laborbericht ${r.bericht||''} ${r.labor?`(${r.labor})`:''}`.replace(/\s+/g,' ').trim(),sources,missing);
    // Audit m1 (2.1.1): nur die LabelKit-Datei dieses Projekts (dieselbe Wahl wie „Proben übernehmen“ und LabelKit 5.1), nie die neueste beliebige
    const lk=await ort(folder.dir,'labelkit'),auftraege=lk.dir,alle=auftraege?await listFiles(auftraege,/_Daten\.json$/i):[];   // „Laboraufträge“ oder „_Spektron/LabelKit“
    const texte=new Map<(typeof alle)[number],string|null>();for(const d of alle)if(eigeneLabelkitDatei(d.name,folder.nr))texte.set(d,await d.handle.getFile().then(x=>x.text()).catch(()=>null));
    const wahl=labelkitDateiWaehlen(alle,folder.nr,d=>texte.get(d)??null),daten=wahl.datei??undefined;
    if(!daten&&wahl.fremd.length)extra.push({text:'Keine LabelKit-Datei dieses Projekts – Bohrkern-IDs auf Fotos bleiben unzugeordnet',ok:false,detail:keineLabelkitDateiText(lk.wo==='neu'?lk.pfad:AUFTRAEGE,folder.nr,wahl.fremd)});
    let bk:Map<string,string[]>|undefined;
    if(daten){const file=await daten.handle.getFile(),bytes=await file.arrayBuffer();sources.push({role:'Probenerfassung LabelKit (Projektdatei)',name:`${lk.wo==='neu'?lk.pfad:AUFTRAEGE}/${daten.name}`,stand:stand(file.lastModified),sha:await sha(bytes)});
      try{bk=bohrkernNummern(JSON.parse(new TextDecoder().decode(bytes)));}catch{/* unlesbar: Bohrkern-IDs auf Fotos bleiben unzugeordnet (Prüfprotokoll nennt sie) */}}
    const pjDir=o.projectDataSource===undefined?(await ort(folder.dir,'projekt')).dir:null;
    const pj=o.projectDataSource===undefined?(pjDir?await fileInfo(pjDir,'_Projekt.json'):null):o.projectDataSource;
    if(pj)sources.push({role:o.projectDataStale?'Projektdaten (möglicherweise veraltet; Verwendung bestätigt)':'Projektdaten (Projektzentrale)',name:'_Projekt.json',stand:stand(pj.lastModified),sha:await sha(await pj.arrayBuffer())});
    if(o.projectDataStale)extra.push({text:'Gemeinsame Projektdaten möglicherweise veraltet',ok:false,detail:'Die erneute Aktualisierung war nicht erfolgreich. Verwendung für diese Anlage ausdrücklich bestätigt.'});
    fotos=await photos(folder,o,samples,sources,bk);
    // Termin-Anlage: Fotos, deren Proben alle zu einem anderen Termin gehören, kommen nicht hinein (sonst „unbekannte Probe-Nr.“)
    const t=o.termin;if(t&&fotos){const hier=new Set(samples.map(x=>x.label));fotos=fotos.filter(f=>!f.labels.length||f.labels.some(l=>hier.has(l))||!f.labels.every(l=>t.projektProben.has(l)));}
  }else{
    sources.push({role:'PlanKit-Projekt (nicht im Projektordner gespeichert)',name:'Projektstand beim Erstellen',stand:stand(Date.now()),sha:await sha(new TextEncoder().encode(JSON.stringify(project)))});
  }
  if(o.termin)extra.unshift(...o.termin.checks);
  if(missing.length)extra.push({text:'Laborbericht-Dateien nicht im Ordner „Laborergebnisse“ gefunden',ok:false,detail:missing.join(', ')});
  {const v=vorlaeufigeBerichte(project);if(v.length)extra.push({text:'Werte aus vorläufigem Prüfbericht – sie können sich mit dem endgültigen Bericht ändern',ok:false,detail:v.map(r=>r.bericht||'(ohne Nummer)').join(', ')});}
  const parameter=project.results?.parameter||'';
  const checks=annexChecks(samples,fotos||[],plans,parameter,!!fotos,extra);
  o.progress?.('Word-Datei wird erstellt …');
  const blocks=annexBlocks({...(o.termin?{termin:o.termin.kopf}:{}),title:o.title,nr:folder?.nr||project.report||'',ort:folder?.ort||'',projectData:o.projectData,parameter,scaleNotes:scaleNotes(project),plans,samples,photos:fotos||[],sources,checks,created,app:o.app,maxPhotos:o.maxPhotos,photosIncluded:!!fotos,vorlaeufig:vorlaeufigText(vorlaeufigeBerichte(project))});
  const bytes=build({title:`${o.title}: Probenahme und Laborergebnisse${folder?` – Projekt ${folder.nr}`:''}`,author:o.app,application:o.app,created,blocks});
  return {bytes,checks,warnings:checks.filter(c=>!c.ok).length,created,source:sources[0]};
}
/** Im Projektordner speichern: „Mitteilungen“, datierter Name, nie überschreibend, zurücklesen, protokollieren. */
export async function saveAnnex(folder:ProjectFolder,title:string,data:Uint8Array,source:AnnexSource,app:string,created:string,termin=''){
  const bytes=new Uint8Array(data);   // eigener ArrayBuffer (für Dateischreiben und Prüfsumme)
  const dir=await findSubdir(folder.dir,ANNEX_DIR)||await folder.dir.getDirectoryHandle(ANNEX_DIR,{create:true}) as Dir;
  const names:string[]=[];for await(const h of dir.values())names.push(h.name);
  const name=annexFileName(folder.nr,title,today(),names,termin);
  try{await dir.getFileHandle(name);throw Error(`„${name}“ existiert bereits – nichts überschrieben.`);}catch(e){if((e as DOMException).name!=='NotFoundError')throw e;}
  const fh=await dir.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(bytes);await w.close();
  const digest=await sha(bytes);if(await sha(await (await fh.getFile()).arrayBuffer())!==digest)throw Error(`„${name}“ wurde nicht vollständig geschrieben – bitte erneut erstellen.`);
  try{const pd=(await ortZumSchreiben(folder.dir,'anlagenProtokoll')).dir;   // bisher „Mitteilungen“, künftig „_Spektron/Protokolle“
    const ph=await pd.getFileHandle(ANNEX_LOG,{create:true}),old=await ph.getFile();
    const head=old.size?'':'Anlagen-Protokoll (Projektzentrale) – je Zeile: Zeit (UTC) | Anlage | SHA-256 der Anlage | Quelle | SHA-256 der Quelle | Programm\r\n';
    const pw=await ph.createWritable({keepExistingData:true});await pw.write({type:'write',position:old.size,data:head+[created,name,digest,source.name,source.sha,app].join(' | ')+'\r\n'});await pw.close();}
  catch{/* Protokoll ist Zusatz – die Anlage enthält das Prüfprotokoll selbst */}
  return {name,sha:digest};
}

/** Weitere Dokumente (Raumbuch als Word oder CSV) wie die Anlage in „Mitteilungen“ ablegen: nie überschreibend,
 *  zurückgelesen und mit Zeile im Anlagen-Protokoll. name() erhält die vorhandenen Dateinamen. */
export async function saveDocument(folder:ProjectFolder,name:(taken:string[])=>string,data:Uint8Array,sourceName:string,app:string,created:string){
  const bytes=new Uint8Array(data);
  const dir=await findSubdir(folder.dir,ANNEX_DIR)||await folder.dir.getDirectoryHandle(ANNEX_DIR,{create:true}) as Dir;
  const names:string[]=[];for await(const h of dir.values())names.push(h.name);
  const file=name(names);
  try{await dir.getFileHandle(file);throw Error(`„${file}“ existiert bereits – nichts überschrieben.`);}catch(e){if((e as DOMException).name!=='NotFoundError')throw e;}
  const fh=await dir.getFileHandle(file,{create:true}),w=await fh.createWritable();await w.write(bytes);await w.close();
  const digest=await sha(bytes);if(await sha(await (await fh.getFile()).arrayBuffer())!==digest)throw Error(`„${file}“ wurde nicht vollständig geschrieben – bitte erneut erstellen.`);
  try{const pd=(await ortZumSchreiben(folder.dir,'anlagenProtokoll')).dir;   // bisher „Mitteilungen“, künftig „_Spektron/Protokolle“
    const ph=await pd.getFileHandle(ANNEX_LOG,{create:true}),old=await ph.getFile();
    const head=old.size?'':'Anlagen-Protokoll (Projektzentrale) – je Zeile: Zeit (UTC) | Anlage | SHA-256 der Anlage | Quelle | SHA-256 der Quelle | Programm\r\n';
    const pw=await ph.createWritable({keepExistingData:true});await pw.write({type:'write',position:old.size,data:head+[created,file,digest,sourceName,'–',app].join(' | ')+'\r\n'});await pw.close();}
  catch{/* Protokoll ist Zusatz */}
  return {name:file,sha:digest};
}
