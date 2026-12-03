/* Objekte (ab 2.10.0, Projektformat 9): Geräte und Einbauten als einfache, beschriftete Formen – Rechteck oder Rund (Ellipse im Rechteck).
   Kein Katalog, keine Art, keine Drehung, keine Maße, keine Flächen, keine Längen. Ein langer, schmaler Kasten ist ein Kanal oder eine Trasse.
   Je ein Feld plan.sketch.objects (Zentimeter, Skizze) und plan.trace.objects (Planeinheiten, auf 0,01 gerundet, Nachzeichnung) – nur, wenn es Objekte gibt.
   Objekte sind nie Teil der Kanten zum Einrasten: Wände, Türen, Fenster und Räume rasten nie an Objekten. Eine Probe auf einem Objekt bekommt nichts vom Objekt. */
import type {Point} from './model';

export interface PlanObject {id:string;name:string;x:number;y:number;w:number;h:number;round?:true}
export const MAX_OBJECTS=200,MAX_OBJECT_NAME=60;
/** Kleinstes Objekt: Skizze 20 cm (Räume 50 cm), Nachzeichnung 0,5 % der längeren Planseite (Räume 1,2 %). */
export const MIN_OBJECT=20,MIN_OBJECT_SHARE=.005;
export const minObjectTrace=(plan:{width:number;height:number})=>Math.max(plan.width,plan.height)*MIN_OBJECT_SHARE;
/** „Fast quadratisch“: die Seiten weichen um höchstens 10 % (der längeren Seite) voneinander ab – dann rastet „Rund“ auf einen Kreis ein. */
export const KREIS_SCHWELLE=.1;
const r2=(v:number)=>Math.round(v*100)/100;
const uid=()=>crypto.randomUUID();

export const cloneObjects=(list:PlanObject[]):PlanObject[]=>list.map(o=>({...o}));
/** Feld nur, wenn es Objekte gibt (für Kopien und das Speichern). */
export const objectsField=(list:PlanObject[]|undefined)=>list?.length?{objects:cloneObjects(list)}:{};
export const objectNameClean=(v:string)=>v.replace(/\s+/g,' ').trim().slice(0,MAX_OBJECT_NAME);
export function addObject(list:PlanObject[],o:PlanObject){if(list.length>=MAX_OBJECTS)throw Error(`Höchstens ${MAX_OBJECTS} Objekte je Plan.`);list.push(o);}

/** Rund und fast quadratisch → Kreis (die längere Seite gilt; passt sie nicht in die Fläche, die kürzere). Rechtecke und Ovale bleiben, wie sie sind. */
export function kreis(o:{x:number;y:number;w:number;h:number;round?:true},W:number,H:number,runden:(v:number)=>number=v=>v){
  if(!o.round)return;const lang=Math.max(o.w,o.h),kurz=Math.min(o.w,o.h);if(lang<=0||(lang-kurz)/lang>KREIS_SCHWELLE+1e-9)return;
  const d=o.x+lang<=W+.01&&o.y+lang<=H+.01?lang:kurz;o.w=runden(d);o.h=runden(d);
}

/** Gerundete Größe nie unter der Mindestgröße (Rundung auf 0,01 nach oben, wo nötig) – sonst wiese die Prüfung beim Öffnen die Datei ab. */
const nichtUnter=(v:number,min:number,runden:(v:number)=>number)=>{const r=runden(v);return r<min-1e-9?Math.ceil(min*100-1e-6)/100:r;};
/** Eine Achse aufziehen: beide Kanten einrasten. Rasten beide an dieselbe Kante (schmales Objekt an einer Wand), gilt für die zweite die
 *  Ersatzregel frei (Skizze: Raster, Nachzeichnung: ohne Einrasten) – so lässt sich eine schmale Trasse an einer Wand aufziehen. */
function achse(a:number,b:number,max:number,min:number,snap:(v:number)=>number,frei:(v:number)=>number):[number,number]{
  const lo=Math.min(a,b),hi=Math.max(a,b),v0=Math.max(0,snap(lo));let v1=Math.min(max,snap(hi));
  if(v1-v0<min-1e-9&&hi-lo>=min-1e-9){const near0=Math.abs(snap(lo)-lo)<=Math.abs(snap(hi)-hi);if(near0)v1=Math.min(max,Math.max(v0+min,frei(hi)));else return [Math.max(0,Math.min(v1-min,frei(lo))),v1];}
  return [v0,v1];
}
/** Objekt aus zwei Ecken. snap: Wert (x oder y) einrasten; frei: Ersatz, wenn beide Kanten an derselben Kante landen; min: Mindestgröße. null, wenn zu klein. */
export function objectFrom(a:Point,b:Point,W:number,H:number,min:number,round:boolean,snapX:(v:number)=>number,snapY:(v:number)=>number,runden:(v:number)=>number,frei:(v:number)=>number=v=>v):PlanObject|null{
  const [x0,x1]=achse(a.x,b.x,W,min,snapX,frei),[y0,y1]=achse(a.y,b.y,H,min,snapY,frei);
  if(x1-x0<min-1e-9||y1-y0<min-1e-9)return null;
  const o:PlanObject={id:uid(),name:'',x:runden(x0),y:runden(y0),w:nichtUnter(x1-x0,min,runden),h:nichtUnter(y1-y0,min,runden),...(round?{round:true as const}:{})};
  if(o.x+o.w>W+.01)o.x=runden(W-o.w);if(o.y+o.h>H+.01)o.y=runden(H-o.h);kreis(o,W,H,runden);return o;
}
/** Verschieben (from = Lage vor dem Ziehen): eine der Kanten rastet ein, bleibt in der Fläche. axisX/axisY liefern die eingerastete linke/obere Kante. */
export function moveObject(o:PlanObject,from:PlanObject,dx:number,dy:number,W:number,H:number,axisX:(v:number,size:number)=>number,axisY:(v:number,size:number)=>number,runden:(v:number)=>number){
  o.x=runden(Math.max(0,Math.min(W-from.w,axisX(from.x+dx,from.w))));o.y=runden(Math.max(0,Math.min(H-from.h,axisY(from.y+dy,from.h))));
}
/** Größe am Griff unten rechts (obere linke Ecke bleibt). snapX/snapY rasten die rechte/untere Kante ein. */
export function resizeObject(o:PlanObject,w:number,h:number,W:number,H:number,min:number,snapX:(v:number)=>number,snapY:(v:number)=>number,runden:(v:number)=>number){
  const x1=Math.min(W,snapX(o.x+w)),y1=Math.min(H,snapY(o.y+h));o.w=nichtUnter(Math.max(min,x1-o.x),min,runden);o.h=nichtUnter(Math.max(min,y1-o.y),min,runden);
  if(o.x+o.w>W+.01)o.w=runden(W-o.x);if(o.y+o.h>H+.01)o.h=runden(H-o.y);kreis(o,W,H,runden);
}
/** Duplizieren: Name und Form unverändert, kleiner Versatz nach rechts unten (passt es dort nicht: nach links oben), bleibt in der Fläche. */
export function duplicateObject(list:PlanObject[],o:PlanObject,versatz:number,W:number,H:number,runden:(v:number)=>number):PlanObject{
  const lage=(v:number,size:number,max:number)=>runden(v+versatz+size<=max+.01?v+versatz:Math.max(0,v-versatz));
  const neu:PlanObject={...o,id:uid(),x:lage(o.x,o.w,W),y:lage(o.y,o.h,H)};addObject(list,neu);return neu;
}
/** Form umstellen. Rund und fast quadratisch → Kreis. */
export function setObjectRound(o:PlanObject,round:boolean,W:number,H:number,runden:(v:number)=>number){if(round){o.round=true;kreis(o,W,H,runden);}else delete o.round;}
/** Liegt der Punkt im Objekt (Rund: in der Ellipse)? tol in derselben Einheit. */
export function inObject(o:PlanObject,p:Point,tol=0){
  if(!o.round)return p.x>=o.x-tol&&p.x<=o.x+o.w+tol&&p.y>=o.y-tol&&p.y<=o.y+o.h+tol;
  const rx=o.w/2+tol,ry=o.h/2+tol,dx=(p.x-o.x-o.w/2)/rx,dy=(p.y-o.y-o.h/2)/ry;return dx*dx+dy*dy<=1;
}
/** Objekt unter dem Punkt (zuletzt gezeichnetes zuerst). */
export function objectAt(list:PlanObject[]|undefined,p:Point,tol=0):PlanObject|null{if(!list)return null;for(let i=list.length-1;i>=0;i--)if(inObject(list[i],p,tol))return list[i];return null;}

/* ---------- Drehen und Zuschneiden (nur Nachzeichnung; Skizzen sind dafür gesperrt) ---------- */
export function rotateObjects(list:PlanObject[]|undefined,turn:(x:number,y:number)=>Point){
  for(const o of list||[]){const a=turn(o.x,o.y),b=turn(o.x+o.w,o.y+o.h);o.x=r2(Math.min(a.x,b.x));o.y=r2(Math.min(a.y,b.y));const w=o.w;o.w=o.h;o.h=w;}
}
export const objectPoints=(list:PlanObject[]|undefined):Point[]=>(list||[]).flatMap(o=>[{x:o.x,y:o.y},{x:o.x+o.w,y:o.y+o.h}]);
export function cropObjects(list:PlanObject[]|undefined,cx:(v:number)=>number,cy:(v:number)=>number){
  for(const o of list||[]){const x1=cx(o.x+o.w),y1=cy(o.y+o.h);o.x=cx(o.x);o.y=cy(o.y);o.w=r2(x1-o.x);o.h=r2(y1-o.y);}
}

/* ---------- Beschriftung (Skizze und Bildschirm) ---------- */
/** Name in der Form: einzeilig, gekürzt mit „…“. Steht die Form hochkant, läuft der Name senkrecht. charW: mittlere Zeichenbreite.
 *  Passt nicht einmal ein Zeichen und „…“, steht kein Name da. */
export function objectLabel(o:PlanObject,size:number,charW:number):{text:string;vertical:boolean}{
  const name=o.name.trim();if(!name)return {text:'',vertical:false};
  const vertical=o.h>o.w*1.2,along=(vertical?o.h:o.w)*(o.round?.72:1)-size*.5,max=Math.floor(along/charW);
  if(name.length<=max)return {text:name,vertical};
  return {text:max>=2?name.slice(0,max-1).trimEnd()+'…':'',vertical};
}

/** Skizze: Schriftgröße automatisch aus der Objektgröße – höchstens aus der kürzeren Seite (8–30 cm), bei langen Namen kleiner bis 12 cm, erst dann gekürzt. */
export function objectFit(o:PlanObject,ratio=.55):{size:number;text:string;vertical:boolean}{
  const quer=Math.min(o.w,o.h),max=Math.round(Math.max(8,Math.min(30,quer*.45))),name=o.name.trim(),lang=(o.h>o.w*1.2?o.h:o.w)*(o.round?.72:1);
  const passt=name?Math.floor(lang/(name.length*ratio+.5)):max,size=Math.max(Math.min(max,12),Math.min(max,passt));
  return {size,...objectLabel(o,size,size*ratio)};
}

/* ---------- Projektdatei ---------- */
/** Objekte aus einer Projektdatei prüfen: höchstens 200, Name ≤ 60 Zeichen (leer erlaubt), Kennung wie Räume, alles in der Fläche,
 *  Mindestgröße, keine unbekannten Felder. Ungültiges weist die Datei ab (bad). ids: gemeinsame Kennungen (Nachzeichnung). */
export function validateObjects(raw:unknown,W:number,H:number,min:number,bad:()=>never,ids=new Set<string>()):PlanObject[]{
  if(!Array.isArray(raw)||raw.length>MAX_OBJECTS)bad();
  const num=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo-.01&&v<=hi+.01;
  return (raw as PlanObject[]).map(o=>{
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['id','name','x','y','w','h','round'].includes(k)))bad();
    if(typeof o.id!=='string'||!/^[\w-]{1,80}$/.test(o.id)||ids.has(o.id))bad();ids.add(o.id);
    // Mindestgröße mit Spielraum: Rundung auf 0,01 und die Toleranz des Zuschnitts (je Kante 0,01) dürfen eine gespeicherte Datei nie unöffenbar machen
    if(typeof o.name!=='string'||o.name.length>MAX_OBJECT_NAME||!num(o.x,0,W)||!num(o.y,0,H)||!(o.w>0)||!(o.h>0)||!num(o.w,min-.05,W)||!num(o.h,min-.05,H)||!num(o.x+o.w,0,W)||!num(o.y+o.h,0,H)||(o.round!==undefined&&o.round!==true))bad();
    return {id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,...(o.round?{round:true as const}:{})};});
}
export const OBJECTS_FORMAT='Objekte benötigen Projektformat 9.';

/* ---------- Namensliste (ab 2.10.0) ----------
   Vorschläge am Namensfeld: Namen aus diesem Projekt (alle Pläne, Skizze und Nachzeichnung) und die zuletzt in diesem Browser benutzten,
   danach die Startnamen. Doppelte nur einmal. Kein automatisches Durchzählen. */
export const OBJEKTNAMEN_KEY='plankit-objektnamen';
export const START_NAMEN=['Notstromaggregat','Schaltschrank','Lüftungskanal','Kabeltrasse','Maschine','Regal','Tank','Trafo','USV/Batterie','Serverschrank','Lüftungsgerät'];
export function objektnamenBrowser():string[]{try{const v=JSON.parse(localStorage.getItem(OBJEKTNAMEN_KEY)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()).slice(0,30):[];}catch{return [];}}
export function merkeObjektname(v:string){const t=objectNameClean(v);if(!t)return;try{localStorage.setItem(OBJEKTNAMEN_KEY,JSON.stringify([t,...objektnamenBrowser().filter(x=>x!==t)].slice(0,30)));}catch{/* ohne Speicher still weiter */}}
export function objektnamenVorschlaege(projekt:string[],browser:string[]=objektnamenBrowser()):string[]{
  const out:string[]=[],seen=new Set<string>();for(const n of [...projekt,...browser,...START_NAMEN]){const t=objectNameClean(n);if(t&&!seen.has(t)){seen.add(t);out.push(t);}}return out;
}
