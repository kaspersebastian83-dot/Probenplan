// Doppelschild (ab 2.15.0): PAK- und Chloridprobe derselben Stelle werden zusammen gesetzt, liegen auf demselben Punkt und
// ihre Schilder sitzen Kante an Kante. Es bleiben zwei Proben mit eigener Nummer, eigenem Laborwert und eigener Farbe.
// Gespeichert wird nur der Verweis: an der offenen Chloridprobe `paar` = P-Nummer der PAK-Probe, am gesetzten Chlorid-Punkt
// `paar` = Kennung des PAK-Punkts. Reine Rechnung, ohne DOM.
import {typeFromArt,typeOf,type LabSample,type Marker} from './model';

const probenart=(r:{typ?:string;art?:string})=>r.typ||typeFromArt(r.art)?.typ||'';
/** Nur PAK mit Chlorid – Asbest und Sonstige bleiben einzeln. */
const passt=(a:string,b:string)=>(a==='PAK'&&b==='Chlorid')||(a==='Chlorid'&&b==='PAK');
const gleich=(a:string|undefined,b:string)=>!!a&&a.toUpperCase()===b.toUpperCase();

/* ---------- gesetzte Punkte ---------- */
/** Der andere Punkt des Doppelschilds (auf demselben Plan) oder undefined. */
export function partner(markers:readonly Marker[],m:Marker|null|undefined):Marker|undefined{
  if(!m||m.kind!=='sample')return undefined;
  const chlorid=(id:string)=>markers.find(x=>x.kind==='sample'&&x.paar===id&&typeOf(x)==='Chlorid');   // der erste zählt
  if(typeOf(m)==='PAK')return chlorid(m.id);
  if(typeOf(m)!=='Chlorid'||!m.paar)return undefined;
  const pak=markers.find(x=>x.id===m.paar&&x.kind==='sample'&&typeOf(x)==='PAK');
  return pak&&chlorid(pak.id)===m?pak:undefined;
}
/** Partner liegt immer auf demselben Punkt und hat dasselbe (ggf. versetzte) Schild. */
export function angleichen(markers:readonly Marker[],m:Marker){const q=partner(markers,m);if(q){q.x=m.x;q.y=m.y;q.lx=m.lx;q.ly=m.ly;}}
/** Zwei Punkte zu einem Doppelschild verbinden; `fest` behält seine Stelle. false, wenn es kein PAK/Chlorid-Paar ist oder einer schon eins hat. */
export function verbinden(markers:readonly Marker[],fest:Marker,dazu:Marker):boolean{
  if(fest===dazu||fest.kind!=='sample'||dazu.kind!=='sample'||!passt(typeOf(fest),typeOf(dazu))||partner(markers,fest)||partner(markers,dazu))return false;
  const [pak,chlorid]=typeOf(fest)==='PAK'?[fest,dazu]:[dazu,fest];
  for(const x of markers)if(x.paar===pak.id)delete x.paar;
  chlorid.paar=pak.id;angleichen(markers,fest);return true;
}
/** Doppelschild lösen: `m` rückt um `abstand` zur Seite (im Plan), der andere Punkt bleibt. */
export function trennen(markers:readonly Marker[],m:Marker,abstand:number,breite:number):boolean{
  const q=partner(markers,m);if(!q)return false;
  delete m.paar;delete q.paar;m.x=m.x+abstand<=breite?m.x+abstand:Math.max(0,m.x-abstand);m.lx=m.x;m.ly=m.y;return true;
}
const stelle=(m:Marker)=>[m.raum||'',...(m.lab?.desc||'').split(/,\s*/).filter(t=>!/^\d+(?:[.,]\d+)?\s*cm²$/.test(t.trim()))].map(t=>t.trim().toLowerCase()).filter(Boolean).join('|');
/** Vorschlag „Mit P4 zusammenlegen“: Gegenstück mit gleicher Bezeichnung (ohne die cm²) auf demselben Plan, bei mehreren das nächste. */
export function kandidat(markers:readonly Marker[],m:Marker|null|undefined):Marker|undefined{
  if(!m||m.kind!=='sample'||!m.lab||partner(markers,m))return undefined;const s=stelle(m);if(!s)return undefined;
  return markers.filter(x=>x.kind==='sample'&&x.lab&&passt(typeOf(x),typeOf(m))&&stelle(x)===s&&!partner(markers,x)).sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y))[0];
}
/** Beim Öffnen: Verweise ohne passenden PAK-Punkt an derselben Stelle still weglassen – die Proben bleiben einzeln. */
export function bereinigen(markers:readonly Marker[]){
  for(const m of markers){if(m.paar===undefined)continue;const q=partner(markers,m);if(!q||Math.hypot(q.x-m.x,q.y-m.y)>.01)delete m.paar;else{m.lx=q.lx;m.ly=q.ly;}}
}

/* ---------- offene Proben ---------- */
/** Die offene Probe, die mit `r` zusammen gesetzt wird. */
export function offenerPartner(pending:readonly LabSample[]|undefined,r:LabSample|undefined):LabSample|undefined{
  if(!r)return undefined;
  return (pending||[]).find(x=>x!==r&&passt(probenart(x),probenart(r))&&(gleich(r.paar,x.label)||gleich(x.paar,r.label)));
}
/** Das Gegenstück ist schon gesetzt (z. B. die Chloridprobe kam später dazu): Ein Tipp auf diesen Punkt setzt die Probe daran. */
export function gesetzterPartner(markers:readonly Marker[],r:LabSample|undefined):Marker|undefined{
  return r?.paar?markers.find(m=>m.kind==='sample'&&gleich(r.paar,m.label)&&passt(typeOf(m),probenart(r))&&!partner(markers,m)):undefined;
}
/** PAK zuerst – so steht das Paar in Hinweis und Schild. */
export function paarText(a:LabSample,b:LabSample){return probenart(a)==='Chlorid'?`${b.label} + ${a.label}`:`${a.label} + ${b.label}`;}

/* ---------- LabelKit ---------- */
/** id: Kennung der LabelKit-Zeile, quelle: bei Chlorid die Kennung der PAK-Zeile, aus der sie übernommen wurde (`sourcePakId`), sonst leer. */
export interface PaarQuelle {label:string;id:string;quelle:string;felder:string[];wischprobe:boolean}
const feld=(s:string)=>s.normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();
/** Paare aus der LabelKit-Datei: Chlorid-Nummer → PAK-Nummer. Zuerst der Verweis, den LabelKit beim Übertragen „PAK → Chlorid“ speichert
 *  (nur, solange die Bezeichnung nicht widerspricht), sonst dieselbe Bezeichnung (Raum, Bauteil, Oberflächenart), wenn sie auf beiden
 *  Seiten in der ganzen Probenliste genau einmal vorkommt. Nie geraten. */
export function paareAusLabelkit(pak:readonly PaarQuelle[],chlorid:readonly PaarQuelle[]):Map<string,string>{
  const out=new Map<string,string>(),frei=new Set(pak),offen:PaarQuelle[]=[];
  const vertraegt=(a:PaarQuelle,b:PaarQuelle)=>a.felder.every((f,i)=>{const x=feld(f),y=feld(b.felder[i]||'');return !x||!y||x===y;});
  for(const c of chlorid){
    const q=c.quelle?[...frei].find(p=>p.id===c.quelle):undefined;
    if(q&&vertraegt(q,c)){out.set(c.label,q.label);frei.delete(q);}
    else if(!c.quelle||!pak.some(p=>p.id===c.quelle))offen.push(c);
  }
  const key=(p:PaarQuelle)=>p.wischprobe&&feld(p.felder[0]||'')&&feld(p.felder[1]||'')?p.felder.map(feld).join('|'):'';
  const zahl=(list:Iterable<PaarQuelle>)=>{const m=new Map<string,PaarQuelle[]>();for(const p of list){const k=key(p);if(k)m.set(k,[...(m.get(k)||[]),p]);}return m;};
  // Eindeutig in der ganzen Probenliste, nicht erst unter den übrig gebliebenen: Sind P1 und P4 verknüpft, können zwei weitere
  // gleichnamige Proben (P2, P5) trotzdem an verschiedenen Stellen liegen (Hinweis Dr. S, 29.12.2026)
  const links=zahl(pak),rechts=zahl(chlorid);
  for(const c of offen){const k=key(c),p=links.get(k);if(k&&rechts.get(k)!.length===1&&p?.length===1&&frei.has(p[0]))out.set(c.label,p[0].label);}
  return out;
}
