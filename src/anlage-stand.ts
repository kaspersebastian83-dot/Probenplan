// 2.9.0 · Bleibender Hinweis „Anlage Probenahme neu ausgeben“.
// Ob eine gespeicherte Word-Anlage Probenahme den heutigen Laborstand zeigt, steht in ihr selbst: Das Prüfprotokoll
// („4. Prüfprotokoll und Herkunftsnachweis“ › „Quelldateien“) nennt jede verwendete Laborbericht-Datei mit SHA-256 – ohne Werte keine.
// PlanKit liest nur seine eigene Anlage (Dateien werden nie geschrieben) und vergleicht mit den Berichtsdateien (Namen), aus denen die
// Proben dieses Termins heute ihre Werte haben. Kein neues Feld in der .probenplan, keine Dateizeiten – automatisches Speichern stört nicht.
import {allMarkers,type Project} from './model';

export interface Quelle {name:string;sha:string}
/** Gruppe einer Anlage nach ihrem Namen: '' ohne Termin (ein Ortstermin), 'alle' oder der Tag JJJJ-MM-TT. */
export interface AnlageName {gruppe:string;datum:string;folge:number}

const slug=(v:string)=>v.normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/ß/g,'ss').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
/** Name einer Anlage dieses Projekts (wie `annexFileName`) → Gruppe und Datum; sonst null. */
export function anlageName(name:string,nr:string):AnlageName|null{
 const kopf=`${slug(nr)||'Projekt'}_`;if(!name.toLowerCase().startsWith(kopf.toLowerCase()))return null;
 const m=/(?:_(Termin-(\d\d)-(\d\d)-(\d{4})|alle-Termine))?_Probenahme_(\d{4}-\d\d-\d\d)(?:_(\d+))?\.docx$/i.exec(name);if(!m)return null;
 const gruppe=m[1]?(m[2]?`${m[4]}-${m[3]}-${m[2]}`:'alle'):'';
 return {gruppe,datum:m[5],folge:Number(m[6]||1)};
}

/* ---------- eigene .docx lesen (ZIP über das zentrale Verzeichnis; „stored“ wie PlanKit, „deflate“ falls in Word gespeichert) ---------- */
async function eintrag(file:Blob,gesucht:string):Promise<Uint8Array|null>{
 const size=file.size,tail=new DataView(await file.slice(Math.max(0,size-65557)).arrayBuffer());
 let e=-1;for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50){e=i;break;}
 if(e<0)return null;
 const cdSize=tail.getUint32(e+12,true),cdOff=tail.getUint32(e+16,true),cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer()),dec=new TextDecoder();
 for(let p=0;p+46<=cd.byteLength&&cd.getUint32(p,true)===0x02014b50;){
  const method=cd.getUint16(p+10,true),csize=cd.getUint32(p+20,true),nl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),kl=cd.getUint16(p+32,true),lo=cd.getUint32(p+42,true);
  const name=dec.decode(new Uint8Array(cd.buffer,cd.byteOffset+p+46,nl));
  if(name===gesucht){
   const lh=new DataView(await file.slice(lo,lo+30).arrayBuffer());if(lh.getUint32(0,true)!==0x04034b50)return null;
   const start=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true),roh=new Uint8Array(await file.slice(start,start+csize).arrayBuffer());
   if(method===0)return roh;
   if(method===8&&typeof DecompressionStream!=='undefined')return new Uint8Array(await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
   return null;
  }
  p+=46+nl+xl+kl;
 }
 return null;
}
const ent=(s:string)=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
/** Zeilen aller Tabellen von word/document.xml als Zelltexte. */
export function tabellenZeilen(xml:string):string[][]{
 const out:string[][]=[];
 for(const tr of xml.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g)||[])
  out.push((tr.match(/<w:tc>[\s\S]*?<\/w:tc>/g)||[]).map(tc=>ent((tc.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g)||[]).map(t=>t.replace(/<[^>]+>/g,'')).join('')).trim()));
 return out;
}
/** Laborberichte aus der Tabelle „Quelldateien“ des Prüfprotokolls. null: keine PlanKit-Anlage oder nicht lesbar (dann nie ein Hinweis). */
export function laborQuellen(zeilen:string[][]):Quelle[]|null{
 const planZeile=zeilen.some(z=>z.length>=4&&/^(Lage, Proben, Messwerte \(PlanKit\)|PlanKit-Projekt)$/.test(z[0]));if(!planZeile)return null;
 return zeilen.filter(z=>z.length>=4&&/^Laborbericht\b/.test(z[0])&&/^Laborergebnisse\//.test(z[1])).map(z=>({name:z[1].slice('Laborergebnisse/'.length),sha:z[3].toLowerCase()}));
}
export async function anlageLesen(file:Blob):Promise<Quelle[]|null>{
 try{const xml=await eintrag(file,'word/document.xml');return xml?laborQuellen(tabellenZeilen(new TextDecoder().decode(xml))):null;}catch{return null;}
}

/** Laborbericht-Dateien, aus denen die Proben einer Gruppe heute Werte haben (gesetzte und offene Proben).
 *  tag(label): Tag des Ortstermins der Probe ('' unbekannt); gruppe '' oder 'alle' = alle Proben. */
export function erwarteteBerichte(p:Project,gruppe:string,tag:(label:string)=>string):string[]{
 const ids=new Set<string>(),dabei=(label:string)=>!gruppe||gruppe==='alle'||tag(label)===gruppe;
 for(const m of allMarkers(p))if(m.kind==='sample'&&m.lab?.werte?.length&&m.lab.reportId&&dabei(m.label))ids.add(m.lab.reportId);
 for(const r of p.pending||[])if(r.werte?.length&&r.reportId&&dabei(r.label))ids.add(r.reportId);
 const namen=new Map<string,string>();
 for(const o of p.labReports||[])if(ids.has(o.id))for(const n of [o.sources?.xml,o.sources?.pdf])if(n)namen.set(n.toLowerCase(),n);
 return [...namen.values()];
}
/** Veraltet, wenn eine Berichtsdatei, aus der die Proben heute ihre Werte haben, in der Anlage fehlt. Verglichen wird der Name
 *  (so steht die Herkunft in der .probenplan): ein neuer oder berichtigter Bericht kommt aus ResultKit immer unter neuem Namen
 *  („… (2)“). Die Prüfsumme bleibt außen vor – eine von Hand ersetzte Datei ändert die Werte im Plan nicht, eine neue Anlage
 *  würde sie also auch nicht zeigen. Mehr Berichte in der Anlage (z. B. frühere Termine grau) zählen nicht. */
export function fehlendeBerichte(heute:string[],inAnlage:Quelle[]):string[]{
 const a=new Set(inAnlage.map(q=>q.name.toLowerCase()));
 return heute.filter(n=>!a.has(n.toLowerCase()));
}

export interface Veraltet {datei:string;gespeichert:number;gruppe:string;ohneWerte:boolean}
const tt=(d:Date)=>`${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
const terminTag=(iso:string)=>`${iso.slice(8,10)}.${iso.slice(5,7)}.${iso.slice(0,4)}`;
/** Bleibende Zeile in ③ – je veralteter Anlage ein Satz. */
export function hinweisText(v:Veraltet[]):string{
 return v.map(x=>{const fuer=x.gruppe==='alle'?' (alle Ortstermine)':x.gruppe?` für den Ortstermin am ${terminTag(x.gruppe)}`:'';
  return `Die gespeicherte Anlage Probenahme${fuer} „${x.datei}“ vom ${tt(new Date(x.gespeichert))} zeigt noch ${x.ohneWerte?'den Stand ohne Laborwerte':'einen älteren Laborstand'}. Gib sie als „Word · Anlage Probenahme“${x.gruppe?` (${x.gruppe==='alle'?'Alle Termine':`Ortstermin ${terminTag(x.gruppe)}`})`:''} neu aus, damit die Werte auch in der Datei stehen.`;}).join(' ');
}
