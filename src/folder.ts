// Projektordner: PlanKit arbeitet direkt im Ordner „Pläne“ eines Projekts (z. B. „26.0123 Köln“).
// Gemeinsame Absprache mit Projektzentrale und FotoKit (dort identisch halten):
//  • IndexedDB „mosaik-suite“ v1, Store „kv“, Schlüssel „archiv“ → Handle des Ordners „Mosaik Archivordner“
//    (alle Apps unter kaspersebastian83-dot.github.io teilen diese Datenbank)
//  • Projektordner „<JJ>.<Nummer> <Schadenort> <Kürzel>“, Pläne im Unterordner „Pläne“, Laborberichte in „Laborergebnisse“
//  • _Projekt.json im Projektordner: gemeinsame Projektdaten – PlanKit liest sie nur.
type Mode={mode:'read'|'readwrite'};
type Handle=FileSystemHandle&{queryPermission?:(m:Mode)=>Promise<PermissionState>;requestPermission?:(m:Mode)=>Promise<PermissionState>};
export type Dir=FileSystemDirectoryHandle&{values():AsyncIterable<FileSystemHandle>;resolve(h:FileSystemHandle):Promise<string[]|null>};
/** plaene: Bilder und PDFs des Plans. daten/datenPfad: nur gesetzt, wenn die PlanKit-Datei (.probenplan) am neuen Ort
 *  „_Spektron/PlanKit“ liegt (spektron-ordner.js) – sonst liegt sie wie bisher in „Pläne“. */
/* Spektron-Ordner (spektron-ordner.js, über main.ts geladen): diese Datei bleibt ohne Importe, damit Tests sie einzeln laden.
   Fehlt das Modul (z. B. im Einzeltest), gilt wie bisher der Projektordner bzw. „Pläne“. */
type SoOrt={dir:Dir|null;wo:'neu'|'alt';pfad:string};
const spektron=()=>(globalThis as unknown as {SpektronOrdner?:{ort(d:Dir,b:string,o?:{anlegen?:boolean}):Promise<SoOrt>}}).SpektronOrdner;
export interface ProjectFolder {dir:Dir;name:string;nr:string;ort:string;plaene:Dir;daten?:Dir;datenPfad?:string}
/** Ordner der PlanKit-Datei und ihrer Sicherungen. */
export const planOrdner=(f:ProjectFolder)=>f.daten||f.plaene;
/** Pfad der PlanKit-Datei für Quellenvermerke („Pläne“ bzw. „_Spektron/PlanKit“). */
export const planPfad=(f:ProjectFolder)=>f.datenPfad||PLAENE;
export interface FolderFile {name:string;handle:FileSystemFileHandle;lastModified:number}
export const PLAENE='Pläne',LABOR='Laborergebnisse',AUFTRAEGE='Laboraufträge',PJ_FILE='_Projekt.json';
export const supported=()=>'showDirectoryPicker' in window;

/* SPEKTRON-ORDNERNAME v1 – wie in Projektzentrale, FotoKit, LabelKit und BelegKit (dort identisch gehalten).
   Liest „JJ.Nummer Ort Kürzel“ von hinten: Am Ende wird ein Kürzel der Mitarbeiterliste gesucht (bis zu drei Wörter, längster
   Treffer zuerst; ohne Groß-/Kleinschreibung, Leerzeichen und Punkte). Alles davor ist der Ort. Ohne Liste wird nichts abgetrennt. */
export interface Person{ordnerKuerzel:string;appKuerzel?:string;name?:string;aktiv?:boolean}
const maNorm=(s:unknown)=>String(s??'').normalize('NFC').toLowerCase().replace(/[\s.]+/g,'');
let personen:Person[]|null=null;
export function setPersonen(p:Person[]|null){personen=p;}
/** Kürzel der aktiven Mitarbeiter (App-Kürzel, sonst das aus dem Ordnernamen) – Vorschläge für „Wer prüft?“ beim Nachzeichnen. */
export function kuerzelListe():string[]{return [...new Set((personen||[]).filter(p=>p&&p.aktiv!==false).map(p=>String(p.appKuerzel||p.ordnerKuerzel||'').trim()).filter(Boolean))];}
export function leseProjektordner(name:string,liste:Person[]|null=personen){
 const m=/^(\d{2})\.(\d{2,6})(?:[\s_-]+(.*))?$/.exec(String(name).normalize('NFC').trim());if(!m)return null;
 const rest=(m[3]||'').trim(),r={nr:`${m[1]}.${m[2]}`,ort:rest,kuerzel:'',hinweis:''};
 if(!Array.isArray(liste)||!liste.length)return r;
 const woerter=[...rest.matchAll(/[^\s_]+/g)];
 for(let n=Math.min(3,woerter.length);n>=1;n--){
  const ende=maNorm(woerter.slice(-n).map(w=>w[0]).join(''));
  const p=liste.find(x=>x&&maNorm(x.ordnerKuerzel)===ende);
  if(!p)continue;
  r.kuerzel=String(p.ordnerKuerzel).trim();r.ort=rest.slice(0,woerter[woerter.length-n].index).replace(/[\s_-]+$/,'');
  if(!r.ort)r.hinweis='Im Ordnernamen fehlt der Ort.';
  return r;
 }
 r.hinweis=rest?'Kein bekanntes Kürzel am Ende des Ordnernamens.':'Im Ordnernamen fehlen Ort und Kürzel.';
 return r;
}
export function parseProjName(name:string){const r=leseProjektordner(name);return r?{nr:r.nr,ort:r.ort}:null;}
/** Mitarbeiterliste der Projektzentrale (<Archivordner>/_Spektron-Mitarbeiter.json) – PlanKit liest sie nur. */
export const MA_FILE='_Spektron-Mitarbeiter.json';
export async function personenLaden(){
 setPersonen(null);
 try{
  const root=await archiv() as (Dir&{queryPermission?:(m:Mode)=>Promise<PermissionState>})|null;
  if(!root||(root.queryPermission&&await root.queryPermission({mode:'read'})!=='granted'))return;
  const o=JSON.parse(await (await (await root.getFileHandle(MA_FILE)).getFile()).text());
  if(o&&o.format==='spektron-mitarbeiter'&&Array.isArray(o.personen))setPersonen(o.personen.filter((p:Person)=>p&&typeof p.ordnerKuerzel==='string'&&p.ordnerKuerzel.trim()));
 }catch{/* keine Liste: Ordnername wie bisher */}
}
export const projectFileName=(f:ProjectFolder)=>`Probenplan ${f.name}.probenplan`;
export const safeName=(s:string)=>s.replace(/[<>:"/\\|?*]/g,'_').trim();

function suite(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('mosaik-suite',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function archiv():Promise<Dir|null>{try{const db=await suite();try{return await new Promise<Dir|null>((resolve,reject)=>{const r=db.transaction('kv').objectStore('kv').get('archiv');r.onsuccess=()=>resolve((r.result as Dir)||null);r.onerror=()=>reject(r.error);});}finally{db.close();}}catch{return null;}}
/** Schreibrecht prüfen; mit request=true fragt der Browser (nur nach einem Klick erlaubt). */
export async function permission(h:FileSystemHandle,request=false){const x=h as Handle,o:Mode={mode:'readwrite'};try{if(!x.queryPermission||await x.queryPermission(o)==='granted')return true;return request&&!!x.requestPermission&&await x.requestPermission(o)==='granted';}catch{return false;}}

export async function findSubdir(dir:Dir,name:string):Promise<Dir|null>{try{return await dir.getDirectoryHandle(name) as Dir;}catch{/* Schreibweise abweichend? */}const want=name.normalize('NFC').toLowerCase();for await(const h of dir.values())if(h.kind==='directory'&&h.name.normalize('NFC').toLowerCase()===want)return h as Dir;return null;}
export async function listFiles(dir:Dir,pattern:RegExp):Promise<FolderFile[]>{const out:FolderFile[]=[];for await(const h of dir.values())if(h.kind==='file'&&pattern.test(h.name)){const f=await (h as FileSystemFileHandle).getFile();out.push({name:h.name,handle:h as FileSystemFileHandle,lastModified:f.lastModified});}return out.sort((a,b)=>b.lastModified-a.lastModified);}
export async function fileInfo(dir:Dir,name:string){try{const h=await dir.getFileHandle(name);return await h.getFile();}catch(e){if((e as DOMException).name==='NotFoundError')return null;throw e;}}
export async function writeFile(dir:Dir,name:string,data:Blob|string){const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();try{await w.write(data);await w.close();}catch(e){await w.abort().catch(()=>{});throw e;}return (await h.getFile()).lastModified;}

const exportKey=(n:string)=>n.normalize('NFC').toLowerCase();
/** Welche dieser Exportnamen gibt es im Ordner schon (auch in anderer Groß-/Kleinschreibung oder Unicode-Schreibweise)? */
export async function existingExports(dir:Dir,names:string[]):Promise<string[]>{
 const want=new Set(names.map(exportKey)),found:string[]=[];
 for await(const h of dir.values())if(h.kind==='file'&&want.has(exportKey(h.name)))found.push(h.name);
 return found;
}
/** Exporte (PDF, Bilder) nie still über eine vorhandene Datei schreiben – sie kann außerhalb von PlanKit nachbearbeitet sein
 *  (Prüfbericht 29.10., F09). Mit replace (nach Rückfrage) wird die vorhandene Datei ersetzt, sonst kommt die neue Fassung
 *  daneben als „… (2).pdf“. Rückgabe: der tatsächlich verwendete Name. */
export async function writeExportFile(dir:Dir,name:string,data:Blob|string,replace=false):Promise<string>{
 const run=async()=>{
  let existing:string|null=null;const names=new Set<string>();
  for await(const h of dir.values()){names.add(exportKey(h.name));if(exportKey(h.name)===exportKey(name))existing=h.name;}
  let target=name;
  if(existing&&replace)target=existing;
  else{const dot=name.lastIndexOf('.'),stem=dot<0?name:name.slice(0,dot),ext=dot<0?'':name.slice(dot);for(let n=2;names.has(exportKey(target));n++)target=`${stem} (${n})${ext}`;}
  const h=await dir.getFileHandle(target,{create:true});
  if(target!==existing&&(await h.getFile()).size)throw Error(`„${target}“ wurde gerade von jemand anderem angelegt – bitte erneut exportieren.`);
  const w=await h.createWritable();try{await w.write(data);await w.close();}catch(e){await w.abort().catch(()=>{});throw e;}
  return target;
 };
 const locks=typeof navigator!=='undefined'?navigator.locks:undefined;
 return locks?locks.request('plankit:export:'+exportKey(name),run):run();
}

/** Read errors must propagate; an empty object is only valid JSON or a verified missing file. */
export async function readProjectData(f:ProjectFolder):Promise<Record<string,unknown>>{
 const so=spektron(),d=so?(await so.ort(f.dir,'projekt')).dir:f.dir;if(!d)return {};   // _Projekt.json im Projektordner oder künftig in „_Spektron“
 const file=await fileInfo(d,PJ_FILE);
 if(!file){for await(const h of d.values())if(h.name===PJ_FILE)throw Error('Die vorhandene _Projekt.json ist nicht lesbar.');return {};}
 const data:unknown=JSON.parse(await file.text());
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Ungültige gemeinsame Projektdaten.');
 return data as Record<string,unknown>;
}

/** Projektordner öffnen; legt „Pläne“ bei Bedarf an (create). */
export async function openFolder(dir:Dir,create:boolean):Promise<ProjectFolder|'no-plaene'>{
  await personenLaden();
  const p=parseProjName(dir.name);if(!p)throw Error(`„${dir.name}“ ist kein Projektordner (erwartet z. B. „26.0123 Köln“).`);
  let plaene=await findSubdir(dir,PLAENE);if(!plaene){if(!create)return 'no-plaene';plaene=await dir.getDirectoryHandle(PLAENE,{create:true}) as Dir;}
  const so=spektron(),pk=so?await so.ort(dir,'plankit'):null;   // PlanKit-Datei: „Pläne“ oder künftig „_Spektron/PlanKit“
  if(so&&pk&&pk.wo==='neu'){const z=pk.dir?pk:await so.ort(dir,'plankit',{anlegen:true});if(!z.dir)throw Error('Ordner für die PlanKit-Datei nicht verfügbar.');return {dir,name:dir.name,nr:p.nr,ort:p.ort,plaene,daten:z.dir,datenPfad:z.pfad};}
  return {dir,name:dir.name,nr:p.nr,ort:p.ort,plaene};
}
/** Aus einem gewählten Ordner (Projektordner oder dessen „Pläne“) den Projektordner bestimmen. */
export async function projectDirOf(dir:Dir):Promise<Dir|null>{
  if(parseProjName(dir.name))return dir;
  const root=await archiv();if(!root||!await permission(root))return null;
  try{const path=await root.resolve(dir);if(path&&path.length===2&&parseProjName(path[0]))return await root.getDirectoryHandle(path[0]) as Dir;}catch{/* außerhalb des Archivs */}
  return null;
}
export async function pickFolder():Promise<Dir|null>{
  const root=await archiv();const picker=(window as unknown as {showDirectoryPicker:(o:unknown)=>Promise<Dir>}).showDirectoryPicker;
  try{return await picker({mode:'readwrite',id:'plankit-projekt',...(root?{startIn:root}:{})});}catch(e){if((e as DOMException).name==='AbortError')return null;throw e;}
}
export async function fromArchiv(name:string):Promise<{root:Dir|null;dir?:Dir}>{const root=await archiv();if(!root)return {root:null};return {root,dir:await root.getDirectoryHandle(name) as Dir};}

/** Content identity detects deletion and replacements even with equal/older timestamps. */
export async function fileRevision(file:File|null):Promise<string|null>{
 if(!file)return null;
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export class FolderConflict extends Error{
 constructor(public current:File|null,public revision:string|null){super('Die Projektdatei wurde an anderer Stelle gespeichert, ersetzt oder gelöscht.');}
}
/** Zeitstempel in Ortszeit („2026-10-16 21-37-16-853“), wie die Uhr im Büro – UTC („19-37“) verwirrte beim Wiederherstellen. */
export function localStamp(d=new Date()){const z=(n:number,l=2)=>String(n).padStart(l,'0');return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}-${z(d.getMilliseconds(),3)}`;}
/** Zeitpunkt aus dem Namen einer Sicherung: neue Namen in Ortszeit, ältere (bis 1.12.0) in UTC mit „T…Z“. */
export function stampTime(rest:string):number|null{
 let m=rest.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/);if(m)return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6],+m[7]);
 m=rest.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2})-(\d{2})-(\d{2})-(\d{3})(?=[ )])/);if(m)return new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6],+m[7]).getTime();
 return null;
}
/** Art und Zeitpunkt einer Kopie aus ihrem Namen „Probenplan <Projekt> (<Art> <Zeit> …).probenplan“; andere Namen: Art null. */
const COPY_KINDS=['Kopie vor dem Ersetzen','Speicherkandidat','Wiederherstellung','vorher','Kopie'];
export function copyInfo(folderName:string,name:string):{kind:string|null;time:number|null}{
 const prefix=`Probenplan ${folderName} (`;
 if(!name.startsWith(prefix)||!name.endsWith(').probenplan'))return {kind:null,time:null};
 const inner=name.slice(prefix.length,-').probenplan'.length),kind=COPY_KINDS.find(k=>inner.startsWith(`${k} `));
 return kind?{kind,time:stampTime(inner.slice(kind.length+1))}:{kind:null,time:null};
}
export interface StoredCopy{name:string;kind:string|null;revision:string|null;lastModified:number}
/** Ist die Projektdatei gültig, fragt PlanKit beim Öffnen nur noch nach Kopien, die etwas enthalten, das sonst fehlt:
 * - Wiederherstellung oder Speicherkandidat, neuer als die Projektdatei (abgebrochenes Speichern, Projektwechsel ohne Speichern);
 * - Speicherkandidat, dessen Inhalt nie Projektdatei wurde und auch sonst in keiner Kopie liegt (unterbrochenes Speichern,
 *   oder zwei PCs speichern im selben Augenblick und der zweite überschreibt den ersten – dann ist der Kandidat des ersten älter).
 * „(vorher …)“-Kopien, „Kopie …“ und fremde Namen nie: sie entstehen bei jedem normalen Speichern bzw. bewusst. */
export function copiesToOffer(copies:StoredCopy[],main:{revision:string|null;lastModified:number}):StoredCopy[]{
 const secured=new Set<string|null>([main.revision]);for(const c of copies)if(c.kind!=='Speicherkandidat')secured.add(c.revision);
 return copies.filter(c=>{
  if(c.revision===main.revision)return false;
  if(c.kind==='Wiederherstellung')return c.lastModified>=main.lastModified;
  if(c.kind==='Speicherkandidat')return c.lastModified>=main.lastModified||!secured.has(c.revision);
  return false;
 });
}
const uniqueName=(f:ProjectFolder,kind:string)=>`Probenplan ${f.name} (${kind} ${localStamp()} ${crypto.randomUUID()}).probenplan`;
/** Always use a fresh filename: backups/recovery files are never recycled. */
export async function writeProjectCopy(f:ProjectFolder,kind:string,data:string|Blob){const name=uniqueName(f,kind);if(await fileInfo(planOrdner(f),name))throw Error('Der Name einer Sicherungsdatei ist bereits belegt. Bitte erneut versuchen.');const wanted=await fileRevision(new File([data],name));await writeFile(planOrdner(f),name,data);if(await fileRevision(await fileInfo(planOrdner(f),name))!==wanted)throw Error('Sicherungsdatei konnte nicht bestätigt werden.');return name;}
/** A verified copy of the new content before the main file is replaced; reuse a byte-identical one. */
async function retainCandidate(f:ProjectFolder,text:string){
 const wanted=await fileRevision(new File([text],'candidate'));
 for(const file of await listFiles(planOrdner(f),/\.probenplan$/i))if(file.name.startsWith(`Probenplan ${f.name} (Speicherkandidat `)&&await fileRevision(await file.handle.getFile())===wanted)return file.name;
 return writeProjectCopy(f,'Speicherkandidat',text);
}
/** Serialize cooperating tabs; detect external changes again immediately before replacement.
 * File System Access commits a writable stream on close. The candidate survives a failed close; old copies are pruned afterwards. */
export async function saveFolderProject(f:ProjectFolder,text:string,expected:string|null){
 if(!navigator.locks)throw Error('Sicheres Speichern benötigt Chrome oder Edge mit Web Locks.');
 return navigator.locks.request(`plankit:project:${f.name}`,async()=>{
  if(!await permission(f.dir))throw Error('Schreibzugriff fehlt. Bitte „Speichern“ klicken und den Zugriff erneut erlauben.');
  const candidate=await retainCandidate(f,text);
  const name=projectFileName(f),current=await fileInfo(planOrdner(f),name),revision=await fileRevision(current);
  if(revision!==expected)throw new FolderConflict(current,revision);
  // A failed backup must stop the save before touching the canonical project file.
  const backup=current?await writeProjectCopy(f,'vorher',current):null;
  const latest=await fileInfo(planOrdner(f),name),latestRevision=await fileRevision(latest);
  if(latestRevision!==expected)throw new FolderConflict(latest,latestRevision);
  await writeFile(planOrdner(f),name,text);
  const committed=await fileInfo(planOrdner(f),name),wanted=await fileRevision(new File([text],name));
  if(await fileRevision(committed)!==wanted)throw Error('Die geschriebene Datei konnte nicht bestätigt werden. Der geprüfte Speicherkandidat bleibt erhalten.');
  await pruneBackups(f);
  return {revision:wanted,backup,candidate};
 });
}

/** Speicherkandidaten entfernen, deren Inhalt nur noch in den wegfallenden „(vorher …)“-Kopien steckt. Erst Größen vergleichen: Ohne Treffer
 * (der Normalfall) wird keine Datei gelesen. */
async function kandidatenMitnehmen(f:ProjectFolder,weg:File[],bleiben:string[]){
 if(!weg.length)return;
 const groessen=new Set(weg.map(x=>x.size)),kandidaten:File[]=[];
 for await(const h of planOrdner(f).values())if(h.kind==='file'&&copyInfo(f.name,h.name).kind==='Speicherkandidat'){const file=await (h as FileSystemFileHandle).getFile();if(groessen.has(file.size))kandidaten.push(file);}
 if(!kandidaten.length)return;
 const alt=new Set(await Promise.all(weg.map(x=>fileRevision(x)))),halten=new Set(await Promise.all([projectFileName(f),...bleiben].map(async n=>fileRevision(await fileInfo(planOrdner(f),n)))));
 for(const k of kandidaten){const r=await fileRevision(k);if(alt.has(r)&&!halten.has(r))await planOrdner(f).removeEntry(k.name).catch(()=>{});}
}

/** Keep the "Pläne" folder tidy: of the automatic copies ("(vorher …)" and "(Speicherkandidat …)") only the
 * newest KEEP_RECENT of each kind stay. "(Kopie vor dem Ersetzen …)" (before a plan is replaced), recovery files, manual copies and names without a readable time stay untouched.
 * 2.18.1: Mit einer „(vorher …)“-Kopie geht auch ihr Speicherkandidat (gleicher Inhalt). Nach Rückgängig überlebte er sonst allein und galt
 * beim Öffnen als nie gespeicherte Fassung. Kandidaten ohne solche Kopie bleiben: Ihr Inhalt war vielleicht nie Projektdatei. */
export const KEEP_RECENT=5;
export async function pruneBackups(f:ProjectFolder){
 try{
  for(const kind of ['vorher','Speicherkandidat']){
   const prefix=`Probenplan ${f.name} (${kind} `,names:string[]=[];
   for await(const h of planOrdner(f).values())if(h.kind==='file'&&h.name.startsWith(prefix)&&h.name.endsWith(').probenplan'))names.push(h.name);
   // Nach Zeitpunkt sortieren (alte UTC- und neue Ortszeit-Namen gemischt)
   const time=new Map(names.map(n=>[n,stampTime(n.slice(prefix.length))]));
   const dated=names.filter(n=>time.get(n)!=null).sort((a,b)=>time.get(b)!-time.get(a)!||b.localeCompare(a));
   const weg=dated.slice(KEEP_RECENT),inhalt=kind==='vorher'?await Promise.all(weg.map(n=>fileInfo(planOrdner(f),n))):[];
   if(kind==='vorher')await kandidatenMitnehmen(f,inhalt.filter(x=>!!x),dated.slice(0,KEEP_RECENT)).catch(()=>{});
   for(const n of weg)await planOrdner(f).removeEntry(n).catch(()=>{});
  }
 }catch{/* pruning is best effort */}
}
