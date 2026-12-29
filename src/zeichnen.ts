/* Zeichen-Werkzeug (ab 2.3.0 als eigenes Modul, vorher in main.ts) – ein Editor, zwei Ziele:
   • Skizze: der Plan IST die Zeichnung (plan.sketch, Zentimeter, Raster, Maße) – unverändert wie bis 2.2.0.
   • Nachzeichnung: Räume ÜBER einem geladenen Plan (plan.trace, Planeinheiten, kein Raster, keine Maße), mit Prüfschritt.
   Zeiger, Auswahl, Tasten und „je Aktion ein Rückgängig-Schritt“ sind gemeinsam; was sich unterscheidet, steht an der Stelle als Zweig.
   main.ts reicht über „Wirt“ nur das hinein, was der Editor von der Karte braucht (Projekt, Kamera, Sperre, Zeichenfläche). */
import type {SketchOpening} from './sketch';
import {ROOM_SIZES,edges,snap,snapTo,extendSketch,trimSketch,addOpening,addRoom,addText,addWall,cloneSketch,hit,meters,moveRoom,moveText,moveWall,openingAt,removeRoom,removeWall,resizeCanvas,resizeRoom,roomFrom,setOpeningWidth,setWallLength,sketchPlan,sketchSVG,wallFrom,wallLength,parseRoomList,roomsFromList,quickSketchOn,setQuickSketch,TEXT_SIZES,type Sketch,type SketchKind,type SketchRoom,type SketchText,type SketchWall} from './sketch';
import {escape,type Plan,type Point,type Project} from './model';
import {addObject,duplicateObject,objectAt,merkeObjektname,objektnamenVorschlaege,minObjectTrace,moveObject,objectFrom,objectLabel,objectNameClean,resizeObject,setObjectRound,MIN_OBJECT,type PlanObject} from './objekte';
import {addTraceOpening,addTraceRoom,addTraceWall,cloneTrace,joinTraceRoom,moveTraceOpening,moveTraceOpeningEnd,moveTraceRoom,moveTraceWall,moveTraceWallEnd,openingEnds,probenAbgleich,raeumeUebernehmen,rectAt,rectAtOutside,releaseDetached,mainRoom,removeTraceOpening,removeTraceRoom,removeTraceWall,renameTraceRoom,resizeTraceRoom,roomParts,setChecked,setTraceFire,traceLeer,nichtsZuPruefen,traceHit,traceOpeningOn,traceRoomAt,traceRoomFrom,traceEdges,snapEdge,traceSegments,traceSegNear,traceWallFrom,unjoinTraceRoom,type Trace,type TraceRoom,type TraceSeg} from './trace';
export interface Kamera {x:number;y:number;width:number;height:number}
/** Was der Editor von main.ts braucht. project/camera/busy/cropping sind lebende Werte (Getter/Setter in main.ts). */
export interface Wirt {
  readonly project:Project|null; camera:Kamera; readonly busy:boolean; cropping:boolean;
  svg:SVGSVGElement; image:SVGImageElement; layer:SVGGElement;
  $:<T extends HTMLElement=HTMLElement>(id:string)=>T; input:(id:string)=>HTMLInputElement;
  updateCamera():void; point(e:{clientX:number;clientY:number}):Point; mutate(fn:(p:Project)=>void):void; toast(message:string,error?:boolean):void;
  setMode(next:string):void; render():void; fit():void; /** leiste: unter der schmalen Werkzeugzeile einpassen (ab 2.11.0), sonst wie bisher unter dem Board */fitBelow(panel:string,leiste?:boolean):void; requireFinished():boolean; clearSelection():void;
  /** Spalte rechts (ab 2.11.0): start = auf und vorherigen Zustand merken, ende = zurück, auf = aufklappen (ohne neu einzupassen). */ spalte(was:'start'|'ende'|'auf'):void;
  /** Breite der Zeichenfläche, für die die Kamera zuletzt gesetzt wurde (Maßstab = camera.width / kameraBreite). */ readonly kameraBreite?:number;
  /** Rückfrage mit Knöpfen (vorhandener Dialog). */ ask(title:string,text:string,choices:string[],primary?:string):Promise<string>;
  /** Kürzel der Mitarbeiterliste (falls geladen) – Vorschläge für „Wer prüft?“. */ kuerzel():string[];
  /** Probe im Plan zeigen: auswählen und in die Mitte holen. */ zeige(markerId:string):void;
}
export interface SkizzenEditor {/** Zeichnen ohne Rückfrage beenden, wenn ein anderes Projekt geladen wird (Review 2.11.0) – jede Aktion ist schon übernommen */abbrechen():void; readonly aktiv:boolean; readonly zieht:boolean; /** ab 2.11.0: Ziel, solange die Spalte rechts angedockt ist ('' sonst – auch schmal im Board) */readonly angedockt:''|'skizze'|'nachzeichnung'; /** Skizze bearbeiten */start():void; /** Räume über dem geladenen Plan nachzeichnen */nachzeichnen():void; render():void; resync():void; /** Karte „Proben und Räume“ von Hand öffnen (Schritt ②) – aktueller Stand, auch wenn es nichts zu zeigen gibt */vergleich():void; /** nach jedem Neuzeichnen der Karte: Liste „Proben und Räume“ aktuell halten */nachRender():void}
/** Wohin gezeichnet wird. */
type Ziel='skizze'|'nachzeichnung';
/** Was im Nachzeichnen zu sehen ist: Plan und Nachzeichnung, nur der Plan, nur die Nachzeichnung. */
type Ansicht='beides'|'plan'|'zeichnung';
export const KUERZEL_KEY='plankit-kuerzel';
const heute=()=>new Date().toLocaleDateString('sv-SE');
const datumDE=(iso:string)=>{const [j,m,t]=iso.split('-');return `${t}.${m}.${j}`;};
/** Stand der Nachzeichnung als Satz (Schritt ①): leer = keine. Nur Objekte: nichts zu prüfen – kein offener Prüfschritt. */
export function traceStand(plan:Plan|undefined):{text:string;offen:boolean}{
  const t=plan?.trace;if(!t||traceLeer(t))return {text:'',offen:false};
  if(nichtsZuPruefen(t))return {text:'Nachzeichnung: nur Objekte – nichts zu prüfen',offen:false};
  return t.checked?{text:`Nachzeichnung: geprüft am ${datumDE(t.checked.date)} (${t.checked.by})`,offen:false}:{text:'Nachzeichnung: noch nicht geprüft',offen:true};
}
/** Nachzeichnung als Arbeitskopie in der Form der Skizze (Größe = Plan, keine Texte) – so teilen sich beide Ziele die Zeiger-Logik. */
function traceAlsSkizze(plan:Plan):Sketch{const t:Trace=plan.trace?cloneTrace(plan.trace):{rooms:[],walls:[],openings:[]};return {width:plan.width,height:plan.height,rooms:t.rooms,walls:t.walls,openings:t.openings,texts:[],...(t.objects?{objects:t.objects}:{})};}
/** Geometrie ohne Namen und Brandraum: ändert sie sich, ist die Nachzeichnung nicht mehr „geprüft“. */
const geometrie=(t:{rooms:TraceRoom[];walls:SketchWall[];openings:unknown[]})=>JSON.stringify([t.rooms.map(r=>[r.id,r.x,r.y,r.w,r.h,r.joins||'']),t.walls,t.openings]);
type SketchTool='room'|'wall'|'door'|'window'|'object'|'text'|'select';
const BLAU='#4179b2',BRAND='#c2620c',OBJ_RAND='#4a5a68',OBJ_FILL='#e3e8ee';
/** Die Nachzeichnung als SVG-Inhalt (Planeinheiten; k = Planeinheiten je Bildschirmpixel, damit Linien am Bildschirm gleich stark bleiben).
 *  umriss: Prüfansicht – keine Flächenfüllung, kräftige Linien. Raumkanten kommen aus traceSegments: die Kante zwischen verbundenen Rechtecken fehlt. */
export function traceBild(t:Trace,k:number,umriss:boolean):string{
  const text=(x:number,y:number,v:string,size:number,color:string)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${k*size}" fill="${color}" stroke="#fff" stroke-width="${k*3}" paint-order="stroke">${escape(v)}</text>`;
  const feuer=new Set(t.rooms.filter(r=>r.fire).map(r=>r.id)),deck=umriss?1:.7;let out='';
  for(const r of t.rooms)out+=`<rect data-trace-room="${r.id}" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${umriss?'none':r.fire?'rgba(232,145,45,.22)':'rgba(65,121,178,.12)'}"/>`;
  for(const g of traceSegments(t))out+=g.room?`<line data-trace-edge="${g.owner}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" stroke="${feuer.has(g.owner)?BRAND:BLAU}" stroke-opacity="${deck}" stroke-width="${k*(umriss?3.5:2.5)}" stroke-linecap="square"/>`
    :`<line data-trace-wall="${g.owner}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" stroke="${BLAU}" stroke-opacity="${deck}" stroke-width="${k*4}" stroke-linecap="round"/>`;
  // Tür: weiße Lücke mit zwei Endstrichen. Fenster: weiße Lücke mit Mittellinie.
  for(const o of t.openings){const h=o.w/2;out+=`<g data-trace-opening="${o.kind}" data-id="${o.id}" transform="translate(${o.x} ${o.y}) rotate(${o.a})"><rect x="${-h}" y="${-k*4.5}" width="${o.w}" height="${k*9}" fill="#fff" stroke="${BLAU}" stroke-width="${k*1.5}"/>${o.kind==='window'?`<line x1="${-h}" y1="0" x2="${h}" y2="0" stroke="${BLAU}" stroke-width="${k*1.5}"/>`:`<path d="M${-h} ${-k*7}V${k*7}M${h} ${-k*7}V${k*7}" stroke="${BLAU}" stroke-width="${k*2.5}" fill="none"/>`}</g>`;}
  // Objekte (ab 2.10.0): über den Wänden, unter den Raumnamen – grau, feste Bildschirmstärken, Name einzeilig und gekürzt (nur Bildschirm, in keiner Ausgabe)
  for(const o of t.objects||[]){const cx=o.x+o.w/2,cy=o.y+o.h/2,l=objectLabel({...o,w:o.w/k,h:o.h/k},11,6.4),quer=(l.vertical?o.w:o.h)/k,name=quer>=12?l.text:'',vertical=l.vertical;   // zu schmal am Bildschirm: kein Name (er ragte heraus)
    out+=(o.round?`<ellipse data-trace-object="${o.id}" cx="${cx}" cy="${cy}" rx="${o.w/2}" ry="${o.h/2}"`:`<rect data-trace-object="${o.id}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"`)+` fill="${OBJ_FILL}" stroke="${OBJ_RAND}" stroke-width="${k*1.5}"/>`;
    if(name)out+=`<text x="${cx}" y="${cy+k*4}"${vertical?` transform="rotate(-90 ${cx} ${cy})"`:''} text-anchor="middle" font-family="Arial" font-weight="700" font-size="${k*11}" fill="#1f2a33">${escape(name)}</text>`;}
  for(const r of t.rooms)if(!r.joins){out+=text(r.x+r.w/2,r.y+r.h/2+k*4,r.name,13,r.fire?'#8a3f10':'#1f4f86');if(r.fire)out+=text(r.x+r.w/2,r.y+r.h/2+k*18,'Brandraum',10,'#8a3f10');}
  return out;
}
export function skizzenEditor(wirt:Wirt):SkizzenEditor{
const {svg,image,$,input,updateCamera,point,mutate,toast,setMode,fitBelow,requireFinished}=wirt,sketchLayer=wirt.layer,render=()=>wirt.render(),fit=()=>wirt.fit();
/** Skizze: Arbeitskopie s; Änderungen werden je abgeschlossener Aktion als ein Rückgängig-Schritt übernommen. Auch hier ist cropping gesetzt. */
/** Nur Nachzeichnen: joining = „gehört zu Raum …“ wartet auf den Tipp; draftOpening = Tür/Fenster beim Ziehen; drag.snap = Stand vor dem Ziehen. */
type Zug={id:number;kind:'draw'|'move'|'resize'|'pan'|'opening'|'wall-end'|'op-end';start:Point;screen:{x:number;y:number};room?:SketchRoom;wall?:SketchWall;text?:SketchText;opening?:SketchOpening;obj?:PlanObject;seg?:TraceSeg;end?:number;snap?:Trace;cam?:Kamera;moved:boolean};
interface Arbeit {ziel:Ziel;ansicht:Ansicht;pruefen:boolean;s:Sketch;tool:SketchTool;sel:{type:SketchKind;id:string}|null;drag:Zug|null;draft:SketchRoom|null;draftWall:SketchWall|null;joining?:boolean;draftOpening?:SketchOpening|null;draftObject?:PlanObject|null}
/** Form für das nächste neue Objekt: die zuletzt gewählte (nur in dieser Sitzung gemerkt). */
let letzteForm:'rect'|'round'='rect';
let sketching:Arbeit|null=null;
/* ---------- Skizze (ab 1.21) ----------
   Kein Plan vorhanden: Räume als Rechtecke mit Maßen (Raster 10 cm, Einrasten an Wänden), freie auch schräge Wände,
   Türen und Fenster auf jeder Wand, freier Text. Ergebnis ist ein normaler SVG-Plan mit Maßstab; die Skizze bleibt am Plan. */
/** „Objekt gewählt“ (ab 2.10.0): eine Zeile in der Leiste – Name, Rechteck · Rund, Duplizieren, Löschen. Ohne Auswahl beim Werkzeug „Objekt“ nur die Form für das nächste Objekt. */
const objektZeile=(z:string)=>`<div class="align-row obj-fields" id="${z}-obj-fields" hidden><span id="${z}-obj-titel" class="obj-titel"></span><label id="${z}-obj-name-row"><span class="feld-name">Name</span><input id="${z}-obj-name" maxlength="60" placeholder="z. B. Schaltschrank" autocomplete="off" list="objekt-namen"></label><span class="sketch-tools" role="group" aria-label="Form"><button data-obj-form="rect" data-obj-ziel="${z}" aria-pressed="true">▭ Rechteck</button><button data-obj-form="round" data-obj-ziel="${z}" aria-pressed="false">◯ Rund</button></span><button id="${z}-obj-dup" title="Gleiches Objekt daneben (Name und Form bleiben)">Duplizieren</button><button id="${z}-obj-delete" class="danger">Löschen</button></div>`;
const OBJ_HINT='Objekt: Rechteck oder Kreis aufziehen und benennen. Lang und schmal für Kanäle und Trassen.';
const SKETCH_TOOLS:[SketchTool,string,string][]=[['room','▭','Raum'],['wall','╱','Wand'],['door','◠','Tür'],['window','▭▭','Fenster'],['object','◫','Objekt'],['text','T','Text'],['select','↖','Auswählen']];
/** Werkzeugknopf (ab 2.11.0): Zeichen und Name getrennt – ist die Zeile zu eng, bleibt nur das Zeichen stehen (Name als title und aria-label). */
const wzKnopf=(attr:string,t:string,zeichen:string,name:string,an:boolean)=>`<button ${attr}="${t}" aria-pressed="${an}" title="${name}" aria-label="${name}"><span class="wz-zeichen" aria-hidden="true">${zeichen}</span><span class="wz-name" aria-hidden="true"> ${name}</span></button>`;
const NICHTS_GEWAEHLT='Nichts gewählt – etwas antippen, um es zu ändern.';
/* Ab 2.11.0 angedockt: oben nur die schmale Werkzeugzeile (#sketch-actions bzw. #trace-actions, eine Zeile), alles andere in #sketch-spalte bzw.
   #trace-spalte. Die Spalten stehen in der rechten Spalte (#pk-sz, statt Schritt ①); auf schmalen Bildschirmen (≤ 700 px) hängen sie wie bis
   2.10 im Board unter der Werkzeugzeile. Alle Bedienelemente behalten IDs und Handler – sie werden nur umgehängt (platz()). */
$('stage').insertAdjacentHTML('beforeend',`<div id="sketch-actions" class="zeichen-leiste" hidden><div class="align-row zeichen-werkzeuge"><span class="sketch-tools" role="group" aria-label="Werkzeug">${SKETCH_TOOLS.map(([t,z,n])=>wzKnopf('data-sketch-tool',t,z,n,t==='room')).join('')}</span><button id="sketch-done" class="primary">Skizze fertig ✓</button></div></div>
<div id="sketch-spalte" class="zeichen-spalte" hidden><p id="sketch-hint" class="tiny"></p>
<div class="align-row" id="sketch-quick-row"><button id="sketch-list-open" title="Räume als Liste eintippen – PlanKit legt sie im Raster an, danach nur noch anordnen">☰ Räume aus Liste</button><label id="sketch-schematic-row" title="Ohne Maßstab und ohne m²; auf dem Plan steht „Skizze – nicht maßstäblich“"><input type="checkbox" id="sketch-schematic"> Skizze – nicht maßstäblich</label></div>
<div id="sketch-list-panel" hidden><label for="sketch-list">Räume – einer pro Zeile (Komma geht auch)</label><textarea id="sketch-list" rows="5" maxlength="4000" placeholder="Flur&#10;Küche Brandraum&#10;Wohnzimmer&#10;Bad"></textarea><p class="tiny">„Brandraum“ hinter dem Namen markiert den Raum. Danach Räume ziehen und anordnen – sie rasten aneinander ein.</p><div class="align-row"><button id="sketch-list-make" class="primary">Raster erzeugen</button><button id="sketch-list-cancel">Abbrechen</button></div></div>
<div class="align-row" id="sketch-canvas-fields"><label><span class="feld-name">Zeichenfläche</span><input id="sketch-cw" inputmode="decimal" size="5"> ×<input id="sketch-ch" inputmode="decimal" size="5"> m</label><span class="tiny" id="sketch-count"></span></div>
<div class="zeichen-gewaehlt" id="sketch-gewaehlt"><h3 class="zeichen-abschnitt">Gewählt</h3><p class="zeichen-nichts" id="sketch-nichts">${NICHTS_GEWAEHLT}</p>
<div class="align-row" id="sketch-room-fields" hidden><label><span class="feld-name">Name</span><input id="sketch-name" maxlength="60"></label><label title="Größe des Raumnamens auf dem Plan – „automatisch“ richtet sich nach der Raumgröße"><span class="feld-name">Schrift</span><select id="sketch-room-size"><option value="">automatisch</option>${ROOM_SIZES.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><label><span class="feld-name">Breite</span><input id="sketch-w" inputmode="decimal" size="5"> m</label><label><span class="feld-name">Tiefe</span><input id="sketch-h" inputmode="decimal" size="5"> m</label><label id="sketch-fire-row"><input type="checkbox" id="sketch-fire"> Brandraum</label><button id="sketch-room-delete" class="danger">Raum löschen</button></div>
<div class="align-row" id="sketch-wall-fields" hidden><label><span class="feld-name">Wandlänge</span><input id="sketch-wl" inputmode="decimal" size="5"> m</label><span class="tiny" id="sketch-wall-angle"></span><button id="sketch-wall-delete" class="danger">Wand löschen</button></div>
<div class="align-row" id="sketch-opening-fields" hidden><label><span class="feld-name" id="sketch-ow-label">Breite</span><input id="sketch-ow" inputmode="decimal" size="5"> m</label><button id="sketch-door-flip">Aufschlag wechseln</button><button id="sketch-opening-delete" class="danger">Löschen</button></div>
<div class="align-row" id="sketch-text-fields" hidden><label><span class="feld-name">Text</span><input id="sketch-text" maxlength="80"></label><label><span class="feld-name">Größe</span><select id="sketch-text-size">${TEXT_SIZES.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><button id="sketch-text-delete" class="danger">Text löschen</button></div>
${objektZeile('sketch')}<datalist id="objekt-namen"></datalist></div>
<div class="zeichen-fuss"><label class="sketch-switch" title="Testfunktion: Räume aus Liste, „nicht maßstäblich“, Brandraum und Raum an der Probe. Aus = Skizze wie bisher."><input type="checkbox" id="sketch-quick"> Schnellskizze (Test)</label></div></div>`);
const metersIn=(id:string)=>Number(input(id).value.replace(/\s/g,'').replace(',','.'))*100;
/** Vorschau der Arbeitskopie im Planbild (ohne Projektänderung). */
function previewSketch(){if(!sketching||sketching.ziel==='nachzeichnung')return;image.setAttribute('href','data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sketchSVG(sketching.s)));}
/** Arbeitskopie übernehmen: ein Rückgängig-Schritt, Plan neu aus der Skizze (Maßstab bleibt). */
function commitSketch(also?:(p:Project)=>void){if(!wirt.project||!sketching)return;const s=cloneSketch(sketching.s);
  if(sketching.ziel==='nachzeichnung'){
    // Nachzeichnung: nur plan.trace ändert sich, das Planbild nie. Leer (auch keine Objekte) = keine Nachzeichnung. Geänderte Geometrie nimmt „geprüft“ weg –
    // Objekte gehören nicht zur Geometrie. Format 7; mit Objekten Format 9 (nie herabgesetzt).
    mutate(p=>{const alt=p.plan.trace,neu:Trace={rooms:s.rooms as TraceRoom[],walls:s.walls,openings:s.openings,...(s.objects?.length?{objects:s.objects}:{})};
      if(alt?.checked&&geometrie(alt)===geometrie(neu)&&!nichtsZuPruefen(neu))neu.checked={...alt.checked};
      if(traceLeer(neu))delete p.plan.trace;else{p.plan.trace=neu;p.version=Math.max(p.version,neu.objects?9:7) as Project['version'];}
      also?.(p);});
    sketching.s=traceAlsSkizze(wirt.project.plan);renderSketch();return;}
  // Skizze: mit Objekten Format 9 (nie herabgesetzt) – an einer Stelle für jede Aktion, damit keine es vergisst.
  mutate(p=>{p.plan=sketchPlan(s,p.plan);if(p.plan.sketch?.objects?.length)p.version=Math.max(p.version,9) as Project['version'];also?.(p);});sketching.s=cloneSketch(wirt.project.plan.sketch!);renderSketch();}
const pick=<T extends {id:string}>(list:T[],type:SketchKind)=>sketching?.sel?.type===type?list.find(x=>x.id===sketching!.sel!.id):undefined;
const selRoom=()=>pick(sketching?.s.rooms||[],'room'),selWall=()=>pick(sketching?.s.walls||[],'wall'),selOpening=()=>pick(sketching?.s.openings||[],'opening'),selText=()=>pick(sketching?.s.texts||[],'text'),selObject=()=>pick(sketching?.s.objects||[],'object');
const HINTS:Record<SketchTool,string>={room:'Raum aufziehen – Ecke zu Ecke. Räume rasten aneinander ein (Raster 10 cm).',wall:'Wand ziehen – von Punkt zu Punkt, auch schräg. Enden rasten an Ecken ein, Richtungen nahe 15°-Schritten werden genau ausgerichtet.',door:'Auf eine Wand tippen: Tür 0,90 m, Aufschlag zur angetippten Seite.',window:'Auf eine Wand tippen: Fenster 1,20 m.',object:OBJ_HINT,text:'Antippen setzt einen Text, z. B. „Treppe“ oder „Garage“.',select:'Antippen wählt aus; Raum, Objekt, Wand oder Text ziehen verschiebt (Raum, Objekt: Ecke unten rechts = Größe). Leere Fläche ziehen: Ansicht bewegen. Entf löscht.'};
/** Auswahl- bzw. Entwurfsrahmen eines Objekts (Rechteck oder Ellipse). */
function objektRahmen(o:PlanObject,k:number,farbe:string,fill:string,gestrichelt:boolean){const dash=gestrichelt?` stroke-dasharray="${k*9} ${k*5}"`:'';
  return o.round?`<ellipse cx="${o.x+o.w/2}" cy="${o.y+o.h/2}" rx="${o.w/2}" ry="${o.h/2}" fill="${fill}" stroke="${farbe}" stroke-width="${k*3}"${dash}/><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="none" stroke="${farbe}" stroke-opacity=".45" stroke-width="${k}" stroke-dasharray="${k*4} ${k*4}"/>`
    :`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="${fill}" stroke="${farbe}" stroke-width="${k*3}"${dash}/>`;}
const griffUntenRechts=(o:{x:number;y:number;w:number;h:number},k:number,farbe:string)=>`<rect data-obj-griff x="${o.x+o.w-k*9}" y="${o.y+o.h-k*9}" width="${k*18}" height="${k*18}" fill="#fff" stroke="${farbe}" stroke-width="${k*3}"/>`;
/** Zeile „Objekt gewählt“ füllen: gewählt → Name, Form, Duplizieren, Löschen; Werkzeug „Objekt“ ohne Auswahl → nur die Form fürs nächste Objekt. Gibt zurück, ob die Zeile steht. */
function objektFelder(z:'sketch'|'trace',obj:PlanObject|undefined,anderes:boolean){
  const sk=sketching!,zeigen=!!obj||(!anderes&&sk.tool==='object'&&!sk.pruefen),rund=obj?!!obj.round:letzteForm==='round';$(`${z}-obj-fields`).hidden=!zeigen;if(!zeigen)return false;
  $(`${z}-obj-titel`).textContent=obj?'Objekt gewählt':'Form für neue Objekte:';$(`${z}-obj-name-row`).hidden=!obj;$(`${z}-obj-dup`).hidden=!obj;$(`${z}-obj-delete`).hidden=!obj;
  if(obj&&document.activeElement!==input(`${z}-obj-name`))input(`${z}-obj-name`).value=obj.name;
  if(obj)namenslisteFuellen();
  document.querySelectorAll<HTMLButtonElement>(`[data-obj-ziel="${z}"]`).forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.objForm==='round')===rund)));
  return true;
}
/** Vorschlagsliste am Namensfeld (O7, 12.6): Namen aus diesem Projekt (alle Pläne, Skizze und Nachzeichnung) und die zuletzt in diesem Browser benutzten,
 *  danach die Startnamen. Nur neu aufbauen, wenn sich etwas ändert – eine offene Liste bleibt offen. */
let namenStand='';
function namenslisteFuellen(){const p=wirt.project,projekt:string[]=[];
  for(const pl of p?[p.plan,...(p.sheets||[]).map(x=>x.plan)]:[])for(const o of [...(pl?.sketch?.objects||[]),...(pl?.trace?.objects||[])])projekt.push(o.name);
  for(const o of sketching?.s.objects||[])projekt.push(o.name);
  const liste=objektnamenVorschlaege(projekt),stand=liste.join('\n');if(stand===namenStand)return;namenStand=stand;
  $('objekt-namen').replaceChildren(...liste.map(v=>{const o=document.createElement('option');o.value=v;return o;}));}
function renderSketch(){
  const on=!!sketching&&!!wirt.project,nach=on&&sketching!.ziel==='nachzeichnung';$('sketch-actions').hidden=$('sketch-spalte').hidden=!on||nach;$('trace-actions').hidden=$('trace-spalte').hidden=!nach;$('stage').classList.toggle('sketching',on&&!(nach&&sketching!.pruefen));if(!on){sketchLayer.replaceChildren();return;}
  if(nach){renderTrace();return;}
  const sk=sketching!,s=sk.s,k=wirt.camera.width/Math.max(1,svg.clientWidth);
  let g='';for(let x=0;x<=s.width;x+=100)g+=`M${x} 0V${s.height}`;for(let y=0;y<=s.height;y+=100)g+=`M0 ${y}H${s.width}`;
  let out=`<path d="${g}" stroke="#9fb6cf" stroke-opacity=".45" stroke-width="${k}"/><rect width="${s.width}" height="${s.height}" fill="none" stroke="#3f74b5" stroke-width="${k*1.5}" stroke-dasharray="${k*8} ${k*5}"/>`;
  const label=(x:number,y:number,t:string,color:string,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial" font-weight="700" font-size="${k*13}" fill="${color}" stroke="#fff" stroke-width="${k*3}" paint-order="stroke">${t}</text>`;
  const dims=(r:SketchRoom,color:string)=>label(r.x+r.w/2,r.y-k*8,`${meters(r.w)} m`,color)+label(r.x+r.w+k*8,r.y+r.h/2,`${meters(r.h)} m`,color,'start');
  const wallDims=(w:SketchWall,color:string)=>label((w.x1+w.x2)/2,(w.y1+w.y2)/2-k*12,`${meters(wallLength(w))} m`,color);
  const room=selRoom(),wall=selWall(),op=selOpening(),text=selText(),obj=selObject();
  if(room)out+=`<rect x="${room.x}" y="${room.y}" width="${room.w}" height="${room.h}" fill="rgba(63,116,181,.08)" stroke="#3f74b5" stroke-width="${k*3}"/>${dims(room,'#2c5a93')}<rect x="${room.x+room.w-k*9}" y="${room.y+room.h-k*9}" width="${k*18}" height="${k*18}" fill="#fff" stroke="#3f74b5" stroke-width="${k*3}"/>`;
  if(wall)out+=`<line x1="${wall.x1}" y1="${wall.y1}" x2="${wall.x2}" y2="${wall.y2}" stroke="#3f74b5" stroke-opacity=".5" stroke-width="${Math.max(k*10,18)}" stroke-linecap="round"/>${wallDims(wall,'#2c5a93')}`;
  if(op)out+=`<g transform="translate(${op.x} ${op.y}) rotate(${op.a})"><rect x="${-op.w/2}" y="${-k*10}" width="${op.w}" height="${k*20}" fill="rgba(63,116,181,.18)" stroke="#3f74b5" stroke-width="${k*2.5}"/></g>`;
  if(text){const hw=Math.max(20,text.size*.3*text.text.length);out+=`<rect x="${text.x-hw}" y="${text.y-text.size*.7}" width="${hw*2}" height="${text.size*1.4}" fill="rgba(63,116,181,.1)" stroke="#3f74b5" stroke-width="${k*2}" stroke-dasharray="${k*5} ${k*3}"/>`;}
  if(obj)out+=objektRahmen(obj,k,'#3f74b5','rgba(63,116,181,.12)',false)+(sk.tool==='select'?griffUntenRechts(obj,k,'#3f74b5'):'');
  if(sk.draftObject)out+=objektRahmen(sk.draftObject,k,'#e8912d','rgba(232,145,45,.12)',true);
  if(sk.draft)out+=`<rect x="${sk.draft.x}" y="${sk.draft.y}" width="${sk.draft.w}" height="${sk.draft.h}" fill="rgba(232,145,45,.1)" stroke="#e8912d" stroke-width="${k*3}" stroke-dasharray="${k*9} ${k*5}"/>${dims(sk.draft,'#b8650f')}`;
  if(sk.draftWall){const w=sk.draftWall;out+=`<line x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" stroke="#e8912d" stroke-width="12" stroke-linecap="square" stroke-opacity=".8"/>${wallDims(w,'#b8650f')}`;}
  sketchLayer.innerHTML=out;
  document.querySelectorAll<HTMLButtonElement>('[data-sketch-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sketchTool===sk.tool)));
  $('sketch-hint').textContent=HINTS[sk.tool];
  const objZeile=objektFelder('sketch',obj,!!(room||wall||op||text));
  // Im Board (schmale Bildschirme) wie bis 2.10: eine Zeile – Felder des Gewählten statt Zeichenfläche. In der Spalte steht beides untereinander.
  $('sketch-room-fields').hidden=!room;$('sketch-wall-fields').hidden=!wall;$('sketch-opening-fields').hidden=!op;$('sketch-text-fields').hidden=!text;$('sketch-canvas-fields').hidden=imBoard()&&!!(room||wall||op||text||objZeile);
  $('sketch-nichts').hidden=!!(room||wall||op||text||objZeile);
  const set=(id:string,v:string)=>{if(document.activeElement!==input(id))input(id).value=v;};
  if(room){set('sketch-name',room.name);set('sketch-w',meters(room.w));set('sketch-h',meters(room.h));$<HTMLSelectElement>('sketch-room-size').value=room.fs?String(room.fs):'';}
  if(wall){set('sketch-wl',meters(wallLength(wall)));const a=((Math.atan2(wall.y2-wall.y1,wall.x2-wall.x1)*180/Math.PI)%180+180)%180;$('sketch-wall-angle').textContent=`Richtung ${a.toLocaleString('de-DE',{maximumFractionDigits:1})}°`;}
  if(op){set('sketch-ow',meters(op.w));$('sketch-ow-label').textContent=op.kind==='door'?'Türbreite':'Fensterbreite';$('sketch-door-flip').hidden=op.kind!=='door';}
  if(text){set('sketch-text',text.text);$<HTMLSelectElement>('sketch-text-size').value=String(TEXT_SIZES.reduce((b,[v])=>Math.abs(v-text.size)<Math.abs(b-text.size)?v:b,30));}
  set('sketch-cw',meters(s.width));set('sketch-ch',meters(s.height));
  const doors=s.openings.filter(o=>o.kind==='door').length,windows=s.openings.length-doors;
  $('sketch-count').textContent=`${s.rooms.length} ${s.rooms.length===1?'Raum':'Räume'} · ${s.walls.length} ${s.walls.length===1?'Wand':'Wände'} · ${doors} Tür${doors===1?'':'en'} · ${windows} Fenster · ${s.texts.length} Text${s.texts.length===1?'':'e'}${s.objects?.length?` · ${s.objects.length} ${s.objects.length===1?'Objekt':'Objekte'}`:''}`;
  const quick=quickSketchOn();input('sketch-quick').checked=quick;$('sketch-list-open').hidden=!quick;$('sketch-schematic-row').hidden=!quick;$('sketch-fire-row').hidden=!quick;if(!quick)$('sketch-list-panel').hidden=true;
  input('sketch-schematic').checked=!!s.schematic;if(room)input('sketch-fire').checked=!!room.fire;
  $('mode-hint').textContent='Skizze';
}
function startSketch(){if(!wirt.project?.plan.sketch||wirt.busy||wirt.cropping||!requireFinished())return;sketching={ziel:'skizze',ansicht:'beides',pruefen:false,s:extendSketch(wirt.project.plan.sketch),tool:wirt.project.plan.sketch.rooms.length||wirt.project.plan.sketch.walls.length||wirt.project.plan.sketch.objects?.length?'select':'room',sel:null,drag:null,draft:null,draftWall:null};wirt.cropping=true;letzterTipp=null;platz();spalte('start');wirt.clearSelection();$('toast').hidden=true;setMode('navigate');$('stage').dataset.mode='sketch';const sk0=wirt.project.plan.sketch,leer=!sk0.rooms.length&&!sk0.walls.length&&!sk0.texts.length&&!sk0.objects?.length;$('sketch-list-panel').hidden=!(leer&&quickSketchOn());render();renderSketch();leisteMessen();fitBelow('sketch-actions',!imBoard());renderSketch();fokusAufWerkzeug();if(!$('sketch-list-panel').hidden)focusField('sketch-list');}
function endSketch(){if(!sketching)return;
  // Zeichenfläche auf den Inhalt zuschneiden (1 m Rand); Proben und Flächen wandern mit – ein Rückgängig-Schritt, nur wenn sich etwas ändert.
  const {sketch,dx,dy}=trimSketch(sketching.s);if(wirt.project?.plan.sketch&&(dx||dy||sketch.width!==wirt.project.plan.width||sketch.height!==wirt.project.plan.height))mutate(p=>{p.plan=sketchPlan(sketch,p.plan);for(const m of p.markers){m.x-=dx;m.y-=dy;m.lx-=dx;m.ly-=dy;}for(const a of p.areas||[])a.points=a.points.map(q=>({x:q.x-dx,y:q.y-dy}));});
  sketching=null;wirt.cropping=false;$('sketch-list-panel').hidden=true;setMode('navigate');renderSketch();spalte('ende');render();fit();}
$('sketch-done').onclick=()=>{const s=sketching?.s,n=s?s.rooms.length+s.walls.length+(s.objects?.length||0):0;endSketch();toast(n?'Skizze fertig. Jetzt Proben setzen (P). Ändern geht in Schritt ① mit „Skizze bearbeiten“.':'Die Skizze ist noch leer. „Skizze“ links öffnet sie wieder.');};
document.querySelectorAll<HTMLButtonElement>('[data-sketch-tool]').forEach(b=>b.onclick=()=>{if(!sketching)return;sketching.tool=b.dataset.sketchTool as SketchTool;if(sketching.tool==='object'&&sketching.sel?.type!=='object')sketching.sel=null;sketching.draft=null;sketching.draftWall=null;sketching.draftObject=null;renderSketch();});
const sketchTry=(fn:()=>void,also?:(p:Project)=>void)=>{try{fn();previewSketch();commitSketch(also);}catch(e){neuLaden();previewSketch();renderSketch();toast(e instanceof Error?e.message:String(e),true);}};
/** Fokus in ein Feld der Spalte – ist sie zu, klappt sie dafür auf (ab 2.11.0: nie ein gebrauchtes Feld hinter zugeklappter Spalte). */
const focusField=(id:string)=>{spalte('auf');setTimeout(()=>{input(id).focus();input(id).select();},0);};
input('sketch-name').onchange=()=>{const r=selRoom(),v=input('sketch-name').value.replace(/\s+/g,' ').trim().slice(0,60);if(r&&v&&v!==r.name){const old=r.name,id=r.id;sketchTry(()=>{r.name=v;},p=>{for(const m of p.markers)if(m.raumSkizze===id&&m.raum===old)m.raum=v;});}else renderSketch();};   // nur Proben, deren Raum aus diesem Skizzenraum stammt – LabelKit und Handeingaben bleiben
const roomSize=()=>{const r=selRoom();if(r)sketchTry(()=>resizeRoom(sketching!.s,r.id,metersIn('sketch-w'),metersIn('sketch-h')));};
input('sketch-w').onchange=roomSize;input('sketch-h').onchange=roomSize;
input('sketch-wl').onchange=()=>{const w=selWall();if(w)sketchTry(()=>setWallLength(sketching!.s,w.id,metersIn('sketch-wl')));};
input('sketch-ow').onchange=()=>{const o=selOpening();if(o)sketchTry(()=>setOpeningWidth(sketching!.s,o.id,metersIn('sketch-ow')));};
$('sketch-door-flip').onclick=()=>{const o=selOpening();if(o)sketchTry(()=>{o.side=o.side===1?-1:1;});};
input('sketch-text').onchange=()=>{const t=selText(),v=input('sketch-text').value.replace(/\s+/g,' ').trim().slice(0,80);if(t&&v&&v!==t.text)sketchTry(()=>{t.text=v;});else renderSketch();};
/* Schrift des Raumnamens (ab 2.5.0): eigene Größe → Projektformat 8 (ältere PlanKit-Fassungen melden dann „bitte aktualisieren“,
   statt die Angabe beim Speichern still zu verlieren). „automatisch“ entfernt die Angabe; das Format wird nie herabgesetzt. */
$<HTMLSelectElement>('sketch-room-size').onchange=()=>{const r=selRoom(),v=Number($<HTMLSelectElement>('sketch-room-size').value)||0;if(r)sketchTry(()=>{if(v)r.fs=v;else delete r.fs;},p=>{if(v)p.version=Math.max(p.version,8) as Project['version'];});};
$<HTMLSelectElement>('sketch-text-size').onchange=()=>{const t=selText();if(t)sketchTry(()=>{t.size=Number($<HTMLSelectElement>('sketch-text-size').value);});};
const removeSel=()=>{const sk=sketching;if(!sk?.sel)return;const {type,id}=sk.sel;sk.sel=null;
  if(sk.ziel==='nachzeichnung'){if(sk.pruefen)return;sk.joining=false;
    if(type==='wall'){sketchTry(()=>removeTraceWall(sk.s,id));return;}
    if(type==='opening'){sketchTry(()=>removeTraceOpening(sk.s,id));return;}
    if(type==='object'){sketchTry(()=>{sk.s.objects=sk.s.objects?.filter(o=>o.id!==id);});return;}   // Objekte: „geprüft“ bleibt
    if(type!=='room')return;let erbe:string|null=null;
    // Proben, deren Raum aus diesem Rechteck stammt, zeigen danach auf das neue Hauptrechteck (falls es Teile gab)
    sketchTry(()=>{erbe=removeTraceRoom(sk.s,id).heir;},p=>{if(erbe)for(const m of p.markers)if(m.raumSkizze===id)m.raumSkizze=erbe;});return;}
  sketchTry(()=>{
  if(type==='room')removeRoom(sk.s,id);else if(type==='object')sk.s.objects=sk.s.objects?.filter(o=>o.id!==id);else if(type==='wall')removeWall(sk.s,id);else if(type==='opening')sk.s.openings=sk.s.openings.filter(o=>o.id!==id);else sk.s.texts=sk.s.texts.filter(t=>t.id!==id);});};
for(const id of ['sketch-room-delete','sketch-wall-delete','sketch-opening-delete','sketch-text-delete'])$(id).onclick=removeSel;
const canvasSize=()=>{if(sketching)sketchTry(()=>resizeCanvas(sketching!.s,metersIn('sketch-cw'),metersIn('sketch-ch')));};
input('sketch-cw').onchange=canvasSize;input('sketch-ch').onchange=canvasSize;
// Schnellskizze (ab 1.41): Räume aus Liste, nicht maßstäblich, Brandraum – abschaltbar, Einstellung je Browser
input('sketch-quick').onchange=()=>{setQuickSketch(input('sketch-quick').checked);renderSketch();};
input('sketch-schematic').onchange=()=>{const on=input('sketch-schematic').checked;if(sketching)sketchTry(()=>{if(on)sketching!.s.schematic=true;else delete sketching!.s.schematic;});};
input('sketch-fire').onchange=()=>{const r=selRoom(),on=input('sketch-fire').checked;if(r)sketchTry(()=>{if(on)r.fire=true;else delete r.fire;});};
$('sketch-list-open').onclick=()=>{const panel=$('sketch-list-panel');panel.hidden=!panel.hidden;renderSketch();if(!panel.hidden)focusField('sketch-list');};   // focusField klappt die Spalte auf
$('sketch-list-cancel').onclick=()=>{$('sketch-list-panel').hidden=true;renderSketch();};
$('sketch-list-make').onclick=()=>{const sk=sketching;if(!sk)return;const list=parseRoomList($<HTMLTextAreaElement>('sketch-list').value);let made=0;
  sketchTry(()=>{made=roomsFromList(sk.s,list).length;sk.sel=null;sk.tool='select';sk.draft=null;sk.draftWall=null;});
  if(!made)return;$<HTMLTextAreaElement>('sketch-list').value='';$('sketch-list-panel').hidden=true;renderSketch();fitBelow('sketch-actions',!imBoard());renderSketch();
  toast(`${made} ${made===1?'Raum':'Räume'} angelegt. Jetzt ziehen und anordnen – Räume rasten aneinander ein.`);};
svg.addEventListener('pointerdown',e=>{
  if(!sketching||!wirt.project||e.button>0)return;e.preventDefault();e.stopPropagation();
  // Name eines Objekts: erst übernehmen (am noch gewählten Objekt), dann die Auswahl ändern – preventDefault ließe den Fokus sonst im Feld stehen
  const feld=document.activeElement;if(feld instanceof HTMLInputElement&&/-obj-name$/.test(feld.id))feld.blur();
  const sk=sketching,pt=point(e),k=wirt.camera.width/Math.max(1,svg.clientWidth);
  const base={id:e.pointerId,start:pt,screen:{x:e.clientX,y:e.clientY},moved:false};
  const nach=sk.ziel==='nachzeichnung';
  if(nach&&sk.pruefen){sk.drag={...base,kind:'pan',cam:{...wirt.camera}};svg.setPointerCapture(e.pointerId);return;}   // Prüfen: nur schauen
  if(nach){traceDown(e,sk,pt,k,base);return;}
  if(sk.tool==='room'||sk.tool==='wall'||sk.tool==='object'){sk.drag={...base,kind:'draw'};}
  else if(sk.tool==='door'||sk.tool==='window'){const o=openingAt(sk.s,pt,sk.tool,Math.max(40,k*18));if(!o){toast('Bitte auf eine Wand tippen.',true);return;}sketchTry(()=>{addOpening(sk.s,o);sk.sel={type:'opening',id:o.id};});return;}
  else if(sk.tool==='text'){if(pt.x<0||pt.y<0||pt.x>sk.s.width||pt.y>sk.s.height)return;let t:SketchText|null=null;sketchTry(()=>{t=addText(sk.s,pt);sk.sel={type:'text',id:t.id};sk.tool='select';});if(t)focusField('sketch-text');return;}
  else{const r=selRoom(),ob=selObject();
    if(ob&&Math.abs(pt.x-(ob.x+ob.w))<k*14&&Math.abs(pt.y-(ob.y+ob.h))<k*14)sk.drag={...base,kind:'resize',obj:{...ob}};
    else if(r&&Math.abs(pt.x-(r.x+r.w))<k*14&&Math.abs(pt.y-(r.y+r.h))<k*14)sk.drag={...base,kind:'resize',room:{...r}};
    else{const h=hit(sk.s,pt,Math.max(15,k*10));
      sk.sel=h;
      if(h?.type==='room')sk.drag={...base,kind:'move',room:{...sk.s.rooms.find(x=>x.id===h.id)!}};
      else if(h?.type==='wall')sk.drag={...base,kind:'move',wall:{...sk.s.walls.find(x=>x.id===h.id)!}};
      else if(h?.type==='text')sk.drag={...base,kind:'move',text:{...sk.s.texts.find(x=>x.id===h.id)!}};
      else if(h?.type==='object')sk.drag={...base,kind:'move',obj:{...sk.s.objects!.find(x=>x.id===h.id)!}};
      else if(!h)sk.drag={...base,kind:'pan',cam:{...wirt.camera}};}
    renderSketch();}
  svg.setPointerCapture(e.pointerId);
},{capture:true});
svg.addEventListener('pointermove',e=>{
  const sk=sketching;if(!sk?.drag||sk.drag.id!==e.pointerId||!wirt.project)return;e.stopPropagation();const d=sk.drag;
  if(Math.hypot(e.clientX-d.screen.x,e.clientY-d.screen.y)>4)d.moved=true;if(!d.moved)return;
  if(d.kind==='pan'){const rect=svg.getBoundingClientRect();wirt.camera={...d.cam!,x:d.cam!.x-(e.clientX-d.screen.x)/rect.width*d.cam!.width,y:d.cam!.y-(e.clientY-d.screen.y)/rect.height*d.cam!.height};updateCamera();return;}
  const pt=point(e),dx=pt.x-d.start.x,dy=pt.y-d.start.y;
  const nach=sk.ziel==='nachzeichnung',plan=wirt.project.plan,tol=wirt.camera.width/Math.max(1,svg.clientWidth)*12;   // Nachzeichnen: Einrasten 12 px am Bildschirm
  if(nach){traceMove(sk,d,pt,plan,tol);return;}
  if(d.kind==='draw'){if(sk.tool==='wall')sk.draftWall=wallFrom(sk.s,d.start,pt);else if(sk.tool==='object')sk.draftObject=skizzenObjekt.aus(sk.s,d.start,pt);else sk.draft=roomFrom(sk.s,d.start,pt);renderSketch();return;}
  if(d.kind==='move'&&d.obj)skizzenObjekt.schieben(sk.s,d.obj,dx,dy);
  if(d.kind==='resize'&&d.obj)skizzenObjekt.groesse(sk.s,d.obj,d.obj.w+dx,d.obj.h+dy);
  if(d.kind==='move'){if(d.room)moveRoom(sk.s,d.room.id,dx,dy,d.room,quickSketchOn());else if(d.wall)moveWall(sk.s,d.wall.id,dx,dy,d.wall);else if(d.text)moveText(sk.s,d.text.id,dx,dy,d.text);}
  if(d.kind==='resize'&&d.room){try{resizeRoom(sk.s,d.room.id,d.room.w+dx,d.room.h+dy);}catch{/* weiterziehen */}}
  previewSketch();renderSketch();
},{capture:true});
const sketchDrop=(e:PointerEvent)=>{
  const sk=sketching;if(!sk?.drag||sk.drag.id!==e.pointerId)return;const d=sk.drag;skizzeDrop(sk,d);doppeltipp(e,d);};
function skizzeDrop(sk:Arbeit,d:Zug){sk.drag=null;
  if(sk.ziel==='nachzeichnung'){traceDrop(sk,d);return;}
  if(d.kind==='draw'){
    if(sk.tool==='wall'){const w=sk.draftWall;sk.draftWall=null;if(w&&d.moved){sketchTry(()=>{addWall(sk.s,w);sk.sel={type:'wall',id:w.id};});}else renderSketch();return;}
    if(sk.tool==='object'){const o=sk.draftObject;sk.draftObject=null;objektAblegen(sk,o,d,'sketch-obj-name');return;}
    const r=sk.draft;sk.draft=null;
    if(r&&d.moved){sketchTry(()=>{addRoom(sk.s,r);sk.sel={type:'room',id:r.id};sk.tool='select';});focusField('sketch-name');}else renderSketch();return;}
  if((d.kind==='move'||d.kind==='resize')&&d.moved)sketchTry(()=>{});else renderSketch();
}
svg.addEventListener('pointerup',sketchDrop,{capture:true});svg.addEventListener('pointercancel',e=>{if(sketching?.drag?.id===e.pointerId){sketching.drag=null;sketching.draft=null;sketching.draftWall=null;sketching.draftOpening=null;sketching.draftObject=null;neuLaden();previewSketch();renderSketch();}},{capture:true});
window.addEventListener('keydown',e=>{
  if(!sketching||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t instanceof Element&&t.closest('input,textarea,select'))return;
  if(e.key==='Escape'){e.preventDefault();if(sketching.joining){sketching.joining=false;renderSketch();}
    else if(sketching.draft||sketching.draftWall||sketching.draftObject||sketching.sel){sketching.draft=null;sketching.draftWall=null;sketching.draftObject=null;sketching.sel=null;renderSketch();}
    else if(sketching.ziel==='nachzeichnung')$(sketching.pruefen?'trace-change':'trace-done').click();else $('sketch-done').click();}
  else if((e.key==='Delete'||e.key==='Backspace')&&sketching.sel){e.preventDefault();removeSel();}
});
/* ---------- Nachzeichnen (ab 2.3.0) ----------
   Räume über dem geladenen Plan: Rechteck aufziehen, benennen, Brandraum. Plan darunter, Nachzeichnung halb durchsichtig in PlanKit-Blau,
   Anzeige umschaltbar. Keine Maße, keine Flächen, kein Raster – Kanten rasten an Nachbarräumen ein (12 px am Bildschirm).
   Am Ende der Prüfschritt: Plan in voller Stärke, Nachzeichnung als Umriss; „Ja, geprüft“ schreibt Datum und Kürzel in die Datei. */
const TRACE_TOOLS:[SketchTool,string,string][]=[['room','▭','Raum'],['wall','╱','Wand'],['door','◠','Tür'],['window','▭▭','Fenster'],['object','◫','Objekt'],['select','↖','Auswählen']];
$('stage').insertAdjacentHTML('beforeend',`<div id="trace-actions" class="zeichen-leiste" hidden><div class="align-row zeichen-werkzeuge"><span class="sketch-tools" id="trace-tools" role="group" aria-label="Werkzeug">${TRACE_TOOLS.map(([t,z,n])=>wzKnopf('data-trace-tool',t,z,n,t==='room')).join('')}</span><button id="trace-done" class="primary">Fertig – jetzt prüfen →</button><span id="trace-pruef-titel" class="zeichen-pruef-titel" hidden>Prüfen – rechts bestätigen</span></div></div>
<div id="trace-spalte" class="zeichen-spalte" hidden><p id="trace-hint" class="tiny"></p>
<div class="align-row" id="trace-ansicht"><span class="sketch-tools" role="group" aria-label="Anzeige"><button data-trace-view="beides" aria-pressed="true">Plan + Nachzeichnung</button><button data-trace-view="plan" aria-pressed="false">nur Plan</button><button data-trace-view="zeichnung" aria-pressed="false">nur Nachzeichnung</button></span></div>
<div class="align-row" id="trace-rest"><span class="tiny" id="trace-count"></span><button id="trace-clear" class="danger" hidden>Nachzeichnung löschen …</button></div>
<div class="zeichen-gewaehlt" id="trace-gewaehlt"><h3 class="zeichen-abschnitt">Gewählt</h3><p class="zeichen-nichts" id="trace-nichts">${NICHTS_GEWAEHLT}</p>
<div class="align-row" id="trace-room-fields" hidden><label><span class="feld-name">Name</span><input id="trace-name" maxlength="60"></label><label><input type="checkbox" id="trace-fire"> Brandraum</label><button id="trace-join" title="Dieses Rechteck ist ein Teil eines anderen Raums (z. B. L-förmiger Raum) – danach den anderen Raum antippen">gehört zu Raum …</button><button id="trace-unjoin" hidden title="Dieses Rechteck wird wieder ein eigener Raum">Verbindung lösen</button><button id="trace-room-delete" class="danger">Raum löschen</button></div>
<div class="align-row" id="trace-item-fields" hidden><span id="trace-item-name"></span><button id="trace-item-delete" class="danger">Löschen</button></div>
${objektZeile('trace')}</div>
<div id="trace-check" hidden><p><b>Stimmen Wände und Räume mit dem Plan überein?</b> Schau in Ruhe hin – verschieben und zoomen geht, ändern erst wieder mit „Noch ändern“.</p>
<div class="align-row"><span id="trace-wer"></span><button id="trace-wer-aendern">ändern</button><label id="trace-wer-feld" hidden><span class="feld-name">Wer prüft? Dein Kürzel</span><input id="trace-kuerzel" maxlength="40" size="8" list="trace-kuerzel-liste" autocomplete="off"></label><datalist id="trace-kuerzel-liste"></datalist></div>
<div class="align-row"><button id="trace-ok" class="primary">Ja, geprüft ✓</button><button id="trace-change">Noch ändern</button><button id="trace-later">Später prüfen</button></div></div></div>
<div id="trace-proben" hidden role="region" aria-label="Proben und nachgezeichnete Räume"><div id="trace-angebot"><p><b id="trace-angebot-titel"></b></p><ul id="trace-angebot-liste"></ul><div class="align-row"><button id="trace-uebernehmen" class="primary">Übernehmen</button><button id="trace-nicht-jetzt">Nicht jetzt</button></div></div>
<div id="trace-abweichung"><p><b>Bitte nachsehen:</b> Hier steht an der Probe ein anderer Raum, als der Punkt liegt. PlanKit ändert daran nichts – ein Klick zeigt die Probe im Plan.</p><ul id="trace-abweichung-liste"></ul></div><p id="trace-proben-leer" hidden>Nichts nachzusehen: Keine Probe ohne Raum liegt in einem nachgezeichneten Raum, und keine Raumangabe weicht ab.</p><div class="align-row"><button id="trace-proben-zu">Schließen</button></div></div>`);
const kuerzelLesen=()=>{try{return (localStorage.getItem(KUERZEL_KEY)||'').replace(/\s+/g,' ').trim().slice(0,40);}catch{return '';}};
const kuerzelMerken=(k:string)=>{try{localStorage.setItem(KUERZEL_KEY,k);}catch{/* ohne Speicher: beim nächsten Mal wieder fragen */}};
/** „Wer prüft?“ offen: beim ersten Bestätigen (kein Kürzel gemerkt) oder nach „ändern“. */
let werOffen=false;
const TRACE_HINTS:Record<'room'|'wall'|'door'|'window'|'object'|'select',string>={object:OBJ_HINT,room:'Zieh ein Rechteck über einen Raum im Plan, von Ecke zu Ecke – die Kanten rasten an Nachbarräumen ein.',
  wall:'Zieh eine Wand von Punkt zu Punkt, auch schräg – die Enden rasten an Ecken und Kanten ein.',
  door:'Zieh die Tür auf einer Wand von Kante zu Kante – ein Tipp setzt eine Tür, deren Enden du danach ziehen kannst.',
  window:'Zieh das Fenster auf einer Wand von Kante zu Kante – ein Tipp setzt ein Fenster, dessen Enden du danach ziehen kannst.',
  select:'Tipp wählt aus, Ziehen verschiebt – die weißen Griffe ändern Größe und Enden, Entf löscht.'};
function renderTrace(){
  const sk=sketching!,s=sk.s,rooms=s.rooms as TraceRoom[],k=wirt.camera.width/Math.max(1,svg.clientWidth),pr=sk.pruefen;
  image.style.visibility=sk.ansicht==='zeichnung'?'hidden':'';
  let out=sk.ansicht!=='plan'?traceBild({rooms,walls:s.walls,openings:s.openings,...(s.objects?{objects:s.objects}:{})},k,pr):'';
  const room=pr?undefined:selRoom() as TraceRoom|undefined,wall=pr?undefined:selWall(),op=pr?undefined:selOpening(),obj=pr?undefined:selObject(),griff=(x:number,y:number)=>`<rect data-trace-griff x="${x-k*7}" y="${y-k*7}" width="${k*14}" height="${k*14}" fill="#fff" stroke="#2c5a93" stroke-width="${k*3}"/>`,wahl=sk.tool==='select';
  if(room)out+=`<rect x="${room.x}" y="${room.y}" width="${room.w}" height="${room.h}" fill="rgba(65,121,178,.1)" stroke="#2c5a93" stroke-width="${k*3.5}"/>${wahl?`<rect x="${room.x+room.w-k*9}" y="${room.y+room.h-k*9}" width="${k*18}" height="${k*18}" fill="#fff" stroke="#2c5a93" stroke-width="${k*3}"/>`:''}`;
  if(wall)out+=`<line x1="${wall.x1}" y1="${wall.y1}" x2="${wall.x2}" y2="${wall.y2}" stroke="#2c5a93" stroke-opacity=".45" stroke-width="${k*11}" stroke-linecap="round"/>${wahl?griff(wall.x1,wall.y1)+griff(wall.x2,wall.y2):''}`;
  if(op){const [a,b]=openingEnds(op);out+=`<g transform="translate(${op.x} ${op.y}) rotate(${op.a})"><rect x="${-op.w/2}" y="${-k*9}" width="${op.w}" height="${k*18}" fill="rgba(65,121,178,.18)" stroke="#2c5a93" stroke-width="${k*2.5}"/></g>${wahl?griff(a.x,a.y)+griff(b.x,b.y):''}`;}
  if(obj)out+=objektRahmen(obj,k,'#2c5a93','rgba(65,121,178,.1)',false)+(wahl?griffUntenRechts(obj,k,'#2c5a93'):'');
  if(sk.draftObject)out+=objektRahmen(sk.draftObject,k,'#e8912d','rgba(232,145,45,.12)',true);
  if(sk.draft)out+=`<rect x="${sk.draft.x}" y="${sk.draft.y}" width="${sk.draft.w}" height="${sk.draft.h}" fill="rgba(232,145,45,.1)" stroke="#e8912d" stroke-width="${k*3}" stroke-dasharray="${k*9} ${k*5}"/>`;
  if(sk.draftWall){const w=sk.draftWall;out+=`<line x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}" stroke="#e8912d" stroke-width="${k*4}" stroke-linecap="round" stroke-opacity=".9"/>`;}
  if(sk.draftOpening){const o=sk.draftOpening;out+=`<g transform="translate(${o.x} ${o.y}) rotate(${o.a})"><rect x="${-o.w/2}" y="${-k*6}" width="${o.w}" height="${k*12}" fill="#fff" stroke="#e8912d" stroke-width="${k*2.5}"/></g>`;}
  sketchLayer.innerHTML=out;
  document.querySelectorAll<HTMLButtonElement>('[data-trace-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.traceTool===sk.tool)));
  document.querySelectorAll<HTMLButtonElement>('[data-trace-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.traceView===sk.ansicht)));
  const ding=wall||op,objZeile=objektFelder('trace',obj,!!(room||ding));
  // Im Board (schmale Bildschirme) wie bis 2.10 eine Zeile: Raumfelder, Wand/Tür/Fenster oder Zähler. In der Spalte stehen Zähler und Gewähltes untereinander.
  const board=imBoard();$('trace-tools').hidden=pr;$('trace-done').hidden=pr;$('trace-pruef-titel').hidden=!pr||board;$('trace-hint').hidden=pr;$('trace-check').hidden=!pr;$('trace-room-fields').hidden=!room;$('trace-item-fields').hidden=!ding;
  $('trace-rest').hidden=pr||(board&&(!!room||!!ding||objZeile));$('trace-gewaehlt').hidden=pr;$('trace-nichts').hidden=!!(room||ding||objZeile);
  const werkzeug=sk.tool==='text'?'select':sk.tool;
  $('trace-hint').textContent=sk.joining?'Tipp jetzt den Raum an, zu dem dieses Rechteck gehört (er muss es berühren) – Esc bricht ab.'
    :room&&sk.tool==='room'?'Gib dem Raum seinen Namen aus dem Plan (z. B. „Küche“) – oder zieh gleich den nächsten Raum auf.':TRACE_HINTS[werkzeug as keyof typeof TRACE_HINTS];
  const set=(id:string,v:string)=>{if(document.activeElement!==input(id))input(id).value=v;};
  if(room){const m=mainRoom(s,room);set('trace-name',m.name);input('trace-fire').checked=!!m.fire;$('trace-join').hidden=!!room.joins||rooms.length<2;$('trace-unjoin').hidden=!room.joins;$('trace-join').setAttribute('aria-pressed',String(!!sk.joining));}
  if(ding)$('trace-item-name').textContent=wall?'Wand gewählt':op!.kind==='door'?'Tür gewählt':'Fenster gewählt';
  const n=rooms.filter(r=>!r.joins).length,tueren=s.openings.filter(o=>o.kind==='door').length,fenster=s.openings.length-tueren,nObj=s.objects?.length||0;
  $('trace-count').textContent=traceLeer(s)?'Noch nichts nachgezeichnet.':[...(n?[`${n} ${n===1?'Raum':'Räume'}`]:[]),...(s.walls.length?[`${s.walls.length} ${s.walls.length===1?'Wand':'Wände'}`]:[]),...(tueren?[`${tueren} ${tueren===1?'Tür':'Türen'}`]:[]),...(fenster?[`${fenster} Fenster`]:[]),...(nObj?[`${nObj} ${nObj===1?'Objekt':'Objekte'}`]:[])].join(' · ')+' nachgezeichnet';
  $('trace-clear').hidden=traceLeer(s)||(board&&(!!room||!!ding||objZeile));
  if(pr){const by=kuerzelLesen(),frage=werOffen||!by;$('trace-wer').textContent=frage?'':`Geprüft von: ${by}`;$('trace-wer').hidden=frage;$('trace-wer-aendern').hidden=frage;$('trace-wer-feld').hidden=!frage;
    $('trace-kuerzel-liste').replaceChildren(...wirt.kuerzel().map(x=>{const o=document.createElement('option');o.value=x;return o;}));}
  $('mode-hint').textContent=pr?'Nachzeichnung prüfen':'Nachzeichnen';
}
/* Zeiger im Nachzeichnen (ab 2.4.0 eigene Zweige): Raum, Wand, Tür, Fenster, Auswählen – und „gehört zu Raum …“. */
const standVon=(s:Sketch):Trace=>cloneTrace({rooms:s.rooms as TraceRoom[],walls:s.walls,openings:s.openings,...(s.objects?{objects:s.objects}:{})});
/** „gehört zu Raum …“: ein Rückgängig-Schritt. Proben, deren Raum aus dem bisherigen Raum des Rechtecks stammt und die jetzt im Zielraum liegen,
 *  gehen mit (wie beim Umbenennen) – LabelKit-Räume und Handeingaben bleiben. */
function verbinden(sk:Arbeit,part:TraceRoom,ziel:TraceRoom){
  const alt=mainRoom(sk.s,part),altId=alt.id,altName=alt.name,hauptId=mainRoom(sk.s,ziel).id;
  sketchTry(()=>{joinTraceRoom(sk.s,part.id,ziel.id);},p=>{const t=p.plan.trace;if(!t)return;
    for(const m of p.markers)if(m.raumSkizze===altId&&m.raum===altName){const r=traceRoomAt(t,m);if(r?.id===hauptId){m.raum=r.name;m.raumSkizze=r.id;}}});
}
function traceDown(e:PointerEvent,sk:Arbeit,pt:Point,k:number,base:{id:number;start:Point;screen:{x:number;y:number};moved:boolean}){
  const t=sk.s,weit=(a:Point)=>Math.hypot(a.x-pt.x,a.y-pt.y);sk.drag=null;
  if(sk.joining){sk.joining=false;const part=selRoom() as TraceRoom|undefined,ziel=part?rectAtOutside(t,pt,roomParts(t,part).map(r=>r.id)):null;   // das gewählte Rechteck (und sein Raum) zählt nicht als Ziel – ein Rechteck darunter bleibt antippbar
    if(!part||!ziel){renderSketch();toast('Bitte den Raum antippen, zu dem das Rechteck gehört.',true);return;}
    verbinden(sk,part,ziel);return;}
  if(sk.tool==='room'||sk.tool==='wall'||sk.tool==='object')sk.drag={...base,kind:'draw'};
  else if(sk.tool==='door'||sk.tool==='window'){const g=traceSegNear(t,pt,k*14);if(!g){toast('Bitte auf eine Wand oder eine Raumkante tippen.',true);return;}sk.drag={...base,kind:'opening',seg:g};}
  else{const op=selOpening(),wall=selWall(),r=selRoom(),ob=selObject();
    if(ob&&Math.abs(pt.x-(ob.x+ob.w))<k*14&&Math.abs(pt.y-(ob.y+ob.h))<k*14)sk.drag={...base,kind:'resize',obj:{...ob},snap:standVon(t)};
    if(op){const [a,b]=openingEnds(op),end=Math.min(weit(a),weit(b))>k*14?0:weit(a)<=weit(b)?-1:1;if(end)sk.drag={...base,kind:'op-end',end,snap:standVon(t)};}
    if(!sk.drag&&wall){const a={x:wall.x1,y:wall.y1},b={x:wall.x2,y:wall.y2},end=Math.min(weit(a),weit(b))>k*14?0:weit(a)<=weit(b)?1:2;if(end)sk.drag={...base,kind:'wall-end',end,snap:standVon(t)};}
    if(!sk.drag&&r&&Math.abs(pt.x-(r.x+r.w))<k*14&&Math.abs(pt.y-(r.y+r.h))<k*14)sk.drag={...base,kind:'resize',room:{...r},snap:standVon(t)};
    if(!sk.drag){const h=traceHit(t,pt,k*10);sk.sel=h;
      if(h?.type==='room')sk.drag={...base,kind:'move',room:{...t.rooms.find(x=>x.id===h.id)!},snap:standVon(t)};
      else if(h?.type==='wall')sk.drag={...base,kind:'move',wall:{...t.walls.find(x=>x.id===h.id)!},snap:standVon(t)};
      else if(h?.type==='opening')sk.drag={...base,kind:'move',opening:{...t.openings.find(x=>x.id===h.id)!},snap:standVon(t)};
      else if(h?.type==='object')sk.drag={...base,kind:'move',obj:{...t.objects!.find(x=>x.id===h.id)!},snap:standVon(t)};
      else sk.drag={...base,kind:'pan',cam:{...wirt.camera}};}
    renderSketch();}
  svg.setPointerCapture(e.pointerId);
}
function traceMove(sk:Arbeit,d:Zug,pt:Point,plan:Plan,tol:number){
  const dx=pt.x-d.start.x,dy=pt.y-d.start.y;
  if(d.kind==='draw'){if(sk.tool==='wall')sk.draftWall=traceWallFrom(sk.s,plan,d.start,pt,tol);else if(sk.tool==='object')sk.draftObject=nachObjekt.aus(sk.s,plan,d.start,pt,tol);else sk.draft=traceRoomFrom(sk.s,plan,d.start,pt,tol);}
  else if(d.kind==='opening'){if(d.seg)sk.draftOpening=traceOpeningOn(plan,d.seg,sk.tool==='window'?'window':'door',d.start,pt);}
  else{
    if(d.snap){const c=cloneTrace(d.snap);sk.s.rooms=c.rooms;sk.s.walls=c.walls;sk.s.openings=c.openings;if(c.objects)sk.s.objects=c.objects;else delete sk.s.objects;}   // immer vom Stand vor dem Ziehen aus – nichts geht unterwegs verloren
    if(d.obj){if(d.kind==='move')nachObjekt.schieben(sk.s,plan,d.obj,dx,dy,tol);else if(d.kind==='resize')nachObjekt.groesse(sk.s,plan,d.obj,d.obj.w+dx,d.obj.h+dy,tol);}
    else if(d.kind==='move'){if(d.room)moveTraceRoom(sk.s,plan,d.room.id,dx,dy,d.room,tol);else if(d.wall)moveTraceWall(sk.s,plan,d.wall.id,dx,dy,d.wall,tol);else if(d.opening)moveTraceOpening(sk.s,d.opening.id,dx,dy,d.opening);}
    else if(d.kind==='resize'&&d.room)resizeTraceRoom(sk.s,plan,d.room.id,d.room.w+dx,d.room.h+dy,tol);
    else if(d.kind==='wall-end'&&sk.sel)moveTraceWallEnd(sk.s,plan,sk.sel.id,d.end===1?1:2,pt,tol);
    else if(d.kind==='op-end'&&sk.sel)moveTraceOpeningEnd(sk.s,plan,sk.sel.id,d.end===1?1:-1,pt);}
  renderSketch();
}
function traceDrop(sk:Arbeit,d:Zug){
  const plan=wirt.project?.plan;if(!plan)return;const k=wirt.camera.width/Math.max(1,svg.clientWidth);
  if(d.kind==='draw'){
    if(sk.tool==='wall'){const w=sk.draftWall;sk.draftWall=null;
      if(w&&d.moved)sketchTry(()=>{addTraceWall(sk.s,w);sk.sel={type:'wall',id:w.id};});else{sk.sel=d.moved?null:traceHit(sk.s,d.start,k*10);renderSketch();}return;}
    if(sk.tool==='object'){const o=sk.draftObject;sk.draftObject=null;objektAblegen(sk,o,d,'trace-obj-name');return;}
    const r=sk.draft as TraceRoom|null;sk.draft=null;   // Werkzeug „Raum“ bleibt gewählt (mehrere Räume nacheinander); Tipp auf einen vorhandenen Raum wählt ihn
    if(r&&d.moved){sketchTry(()=>{addTraceRoom(sk.s,r);sk.sel={type:'room',id:r.id};});focusField('trace-name');}
    else{const da=d.moved?null:rectAt(sk.s,d.start);sk.sel=da?{type:'room',id:da.id}:null;renderSketch();}
    return;}
  if(d.kind==='opening'){const art=sk.tool==='window'?'window':'door',o=d.moved?sk.draftOpening:d.seg?traceOpeningOn(plan,d.seg,art,d.start,null):null;sk.draftOpening=null;
    if(o)sketchTry(()=>{addTraceOpening(sk.s,o);sk.sel={type:'opening',id:o.id};});
    else{renderSketch();toast(d.moved?'Zu klein – bitte von Kante zu Kante ziehen.':'Diese Wand ist dafür zu kurz.',true);}
    return;}
  if(d.kind!=='pan'&&d.moved){let los=0;
    // Raum verschoben oder in der Größe geändert: ein verbundenes Rechteck, das seinen Raum nicht mehr berührt, wird wieder ein eigener Raum (derselbe Rückgängig-Schritt)
    sketchTry(()=>{if(d.room)los=releaseDetached(sk.s);});
    if(los)toast(los===1?'Das Rechteck berührt seinen Raum nicht mehr – die Verbindung ist gelöst.':`${los} Rechtecke berühren ihren Raum nicht mehr – die Verbindungen sind gelöst.`);}
  else renderSketch();
}
function startTrace(){const p=wirt.project;if(!p||p.plan.sketch||wirt.busy||wirt.cropping||!requireFinished())return;
  sketching={ziel:'nachzeichnung',ansicht:'beides',pruefen:false,s:traceAlsSkizze(p.plan),tool:'room',sel:null,drag:null,draft:null,draftWall:null,joining:false,draftOpening:null};werOffen=false;abgleich=null;renderAbgleich();
  wirt.cropping=true;letzterTipp=null;platz();spalte('start');wirt.clearSelection();$('toast').hidden=true;setMode('navigate');$('stage').dataset.mode='trace';render();renderSketch();leisteMessen();fitBelow('trace-actions',!imBoard());renderSketch();fokusAufWerkzeug();}
function endTrace(){if(!sketching)return;sketching=null;image.style.visibility='';wirt.cropping=false;setMode('navigate');renderSketch();spalte('ende');render();fit();}
document.querySelectorAll<HTMLButtonElement>('[data-trace-tool]').forEach(b=>b.onclick=()=>{if(!sketching||sketching.pruefen)return;sketching.tool=b.dataset.traceTool as SketchTool;if(sketching.tool==='object'&&sketching.sel?.type!=='object')sketching.sel=null;sketching.draft=null;sketching.draftWall=null;sketching.draftOpening=null;sketching.draftObject=null;sketching.joining=false;renderSketch();});
document.querySelectorAll<HTMLButtonElement>('[data-trace-view]').forEach(b=>b.onclick=()=>{if(!sketching)return;sketching.ansicht=b.dataset.traceView as Ansicht;renderSketch();});
input('trace-name').onchange=()=>{const sk=sketching,r=selRoom();if(!sk||!r)return;const m=mainRoom(sk.s,r),v=input('trace-name').value.replace(/\s+/g,' ').trim().slice(0,60);
  if(!v||v===m.name){renderSketch();return;}const old=m.name,id=m.id;
  // wie bei der Skizze: nur Proben, deren Raum aus diesem nachgezeichneten Raum stammt – LabelKit und Handeingaben bleiben
  sketchTry(()=>{renameTraceRoom(sk.s,r.id,v);},p=>{for(const x of p.markers)if(x.raumSkizze===id&&x.raum===old)x.raum=v;});};
input('trace-name').onkeydown=e=>{if(e.key==='Enter')input('trace-name').blur();};
input('trace-fire').onchange=()=>{const sk=sketching,r=selRoom(),on=input('trace-fire').checked;if(sk&&r)sketchTry(()=>setTraceFire(sk.s,r.id,on));};
$('trace-room-delete').onclick=()=>removeSel();$('trace-item-delete').onclick=()=>removeSel();
$('trace-join').onclick=()=>{const sk=sketching;if(!sk||sk.pruefen||!selRoom())return;sk.joining=!sk.joining;renderSketch();};
$('trace-unjoin').onclick=()=>{const sk=sketching,r=selRoom();if(sk&&r)sketchTry(()=>unjoinTraceRoom(sk.s,r.id));};
$('trace-clear').onclick=()=>{const mitObjekten=!!sketching?.s.objects?.length;   // 12.3: löscht auch die Objekte und sagt das
  void wirt.ask('Nachzeichnung löschen?',`${mitObjekten?'Alle nachgezeichneten Räume, Wände und Objekte dieses Plans werden entfernt.':'Alle nachgezeichneten Räume dieses Plans werden entfernt.'} Die Raumangaben an den Proben bleiben stehen. „Rückgängig“ stellt die Nachzeichnung wieder her.`,['Abbrechen','Löschen'],'Abbrechen').then(a=>{const sk=sketching;if(a!=='Löschen'||!sk||sk.ziel!=='nachzeichnung')return;sketchTry(()=>{sk.s.rooms=[];sk.s.walls=[];sk.s.openings=[];delete sk.s.objects;sk.sel=null;});});};
$('trace-done').onclick=()=>{const sk=sketching;if(!sk||sk.ziel!=='nachzeichnung')return;
  if(traceLeer(sk.s)){endTrace();toast('Noch nichts nachgezeichnet. „Räume nachzeichnen“ in Schritt ① öffnet es wieder.');return;}
  if(nichtsZuPruefen(sk.s)){endTrace();toast('Objekte gespeichert. Ohne Räume und Wände gibt es nichts zu prüfen. „Räume nachzeichnen“ in Schritt ① öffnet es wieder.');return;}
  sk.pruefen=true;sk.sel=null;sk.draft=null;sk.draftWall=null;sk.draftOpening=null;sk.joining=false;sk.ansicht='beides';werOffen=false;spalte('auf');renderSketch();leisteMessen();fitBelow('trace-actions',!imBoard());renderSketch();if(!kuerzelLesen())focusField('trace-kuerzel');};   // Prüfen braucht die Spalte (Kürzel, „Ja, geprüft“)
$('trace-change').onclick=()=>{if(!sketching)return;sketching.pruefen=false;renderSketch();leisteMessen();};
$('trace-later').onclick=()=>{const offen=!wirt.project?.plan.trace?.checked;endTrace();if(abgleichOeffnen())return;toast(offen?'Nachzeichnung gespeichert – noch nicht geprüft. „Räume nachzeichnen“ in Schritt ① öffnet sie wieder.':'Nachzeichnung unverändert – sie ist geprüft.');};
$('trace-wer-aendern').onclick=()=>{werOffen=true;input('trace-kuerzel').value=kuerzelLesen();renderSketch();focusField('trace-kuerzel');};
input('trace-kuerzel').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('trace-ok').click();}};
$('trace-ok').onclick=()=>{const sk=sketching,t=wirt.project?.plan.trace;if(!sk?.pruefen||!t||nichtsZuPruefen(t))return;
  let by=kuerzelLesen();
  if(werOffen||!by){by=input('trace-kuerzel').value.replace(/\s+/g,' ').trim().slice(0,40);if(!by){werOffen=true;renderSketch();focusField('trace-kuerzel');toast('Bitte dein Kürzel eintragen – es steht mit dem Datum an der Nachzeichnung.',true);return;}kuerzelMerken(by);werOffen=false;}
  const datum=heute();mutate(p=>{if(p.plan.trace)setChecked(p.plan.trace,datum,by);});endTrace();if(abgleichOeffnen())return;toast(`Nachzeichnung geprüft (${by}, ${datumDE(datum)}).`);};
/* ---------- Andocken (ab 2.11.0) ----------
   Oben nur die Werkzeugzeile; Hinweis, Gewähltes, Zeichenfläche/Anzeige, Zähler und Prüfschritt stehen rechts in der Spalte (#pk-sz, statt Schritt ①).
   Schmale Bildschirme (≤ 700 px): die Spalten hängen wie bis 2.10 im Board unter der Werkzeugzeile – die Spalte rechts wird dort nicht umgeschaltet. */
const SCHMAL='(max-width:700px)',schmal=()=>matchMedia(SCHMAL).matches;
/** Liegen die Spalten im Board (schmaler Bildschirm) statt rechts? */
function imBoard(){return $('sketch-spalte').parentElement===$('sketch-actions');}
/** Spalten an ihren Platz bringen (rechts, sobald es #pk-sz gibt; schmal im Board). Die Werkzeugzeilen rücken ans Ende der Karte,
 *  damit Tab von der Werkzeugzeile direkt in die Spalte geht. Nur umhängen, was nicht schon dort steht (Umhängen nimmt den Fokus). */
function platz(){
  const rechts=schmal()?null:document.getElementById('pk-sz'),stage=$('stage'),sl=$('sketch-actions'),tl=$('trace-actions');
  if(tl.parentElement!==stage||stage.lastElementChild!==tl||tl.previousElementSibling!==sl)stage.append(sl,tl);
  const fokus=document.activeElement;
  for(const [l,sp] of [[sl,$('sketch-spalte')],[tl,$('trace-spalte')]] as const){const ziel=rechts||l;if(sp.parentElement!==ziel)ziel.append(sp);l.classList.toggle('angedockt',!!rechts);}
  if(fokus instanceof HTMLElement&&fokus!==document.activeElement&&fokus.isConnected)fokus.focus({preventScroll:true});   // Umhängen nimmt den Fokus (z. B. Telefon drehen beim Tippen)
}
/** Start per Tastatur (Review 2.11.0): der Startknopf steht in Schritt ①, der beim Zeichnen verschwindet – Fokus auf das gewählte Werkzeug. */
function fokusAufWerkzeug(){const a=document.activeElement;if(a&&a!==document.body&&(a as HTMLElement).offsetParent)return;document.querySelector<HTMLElement>(`${sketching?.ziel==='nachzeichnung'?'[data-trace-tool]':'[data-sketch-tool]'}[aria-pressed="true"]`)?.focus({preventScroll:true});}
/** Werkzeugzeile immer eine Zeile: passt sie nicht, zeigen die Werkzeuge nur ihr Zeichen (Name bleibt als title/aria-label). */
function leisteMessen(){for(const l of [$('sketch-actions'),$('trace-actions')]){if(l.hidden)continue;const row=l.querySelector<HTMLElement>('.zeichen-werkzeuge')!;
  l.classList.remove('kompakt');if(row.scrollWidth>row.clientWidth+1)l.classList.add('kompakt');}}
// im nächsten Frame messen: Layout im ResizeObserver-Rückruf zu ändern meldet WebKit als „ResizeObserver loop …“
let messenAngefragt=0;new ResizeObserver(()=>{if(!sketching||messenAngefragt)return;messenAngefragt=requestAnimationFrame(()=>{messenAngefragt=0;if(sketching)leisteMessen();});}).observe($('stage'));
/** Spalte rechts: beim Start auf (vorheriger Zustand gemerkt), am Ende zurück; „auf“, wenn ein Feld dort gebraucht wird. Im Board nichts. */
const spalte=(was:'start'|'ende'|'auf')=>{if(was==='ende'||!imBoard()){const zu=!document.body.classList.contains('panel-open');wirt.spalte(was);if(was==='auf'&&zu)auswahlZeigen();}};
/** Nach dem Aufklappen für ein Feld (Review 2.11.0): liegt das Gewählte jetzt hinter der Spalte, die Ansicht so weit schieben, dass es wieder ganz zu sehen ist (Maßstab bleibt). */
function auswahlZeigen(){const sk=sketching,sel=sk?.sel;if(!sk||!sel)return;const s=sk.s;let b:{l:number;r:number}|null=null;
  const r=sel.type==='room'?s.rooms.find(x=>x.id===sel.id):sel.type==='object'?s.objects?.find(x=>x.id===sel.id):undefined;
  if(r)b={l:r.x,r:r.x+r.w};
  else if(sel.type==='wall'){const w=s.walls.find(x=>x.id===sel.id);if(w)b={l:Math.min(w.x1,w.x2),r:Math.max(w.x1,w.x2)};}
  else if(sel.type==='opening'){const o=s.openings.find(x=>x.id===sel.id);if(o)b={l:o.x-o.w/2,r:o.x+o.w/2};}
  else if(sel.type==='text'){const t=s.texts.find(x=>x.id===sel.id);if(t){const hw=Math.max(20,t.size*.3*t.text.length);b={l:t.x-hw,r:t.x+hw};}}
  if(!b)return;const rect=svg.getBoundingClientRect();if(!(rect.width>0))return;
  const cam=wirt.camera,k=cam.width/Math.max(1,wirt.kameraBreite||rect.width),breite=rect.width*k,rand=24*k;
  let x=cam.x;if(b.r+rand>x+breite)x=b.r+rand-breite;if(b.l-rand<x)x=b.l-rand;if(x===cam.x&&breite===cam.width)return;
  wirt.camera={...cam,x,width:breite,height:rect.height*k};updateCamera();}
matchMedia(SCHMAL).addEventListener('change',()=>{if(!sketching)return;const vorher=imBoard();platz();if(imBoard()===vorher)return;
  if(imBoard())wirt.spalte('ende');else wirt.spalte('start');render();renderSketch();leisteMessen();});
/** Doppeltipp (ab 2.11.0) auf Raum, Text oder Objekt: Spalte auf, Fokus ins Namensfeld. Zwei Tipps ohne Ziehen auf dasselbe, kurz nacheinander. */
let letzterTipp:{t:number;x:number;y:number;id:string}|null=null;
function doppeltipp(e:PointerEvent,d:Zug){const sk=sketching,sel=sk?.sel;
  // Skizze, Werkzeug Raum/Wand/Tür/Fenster/Text: ein Tipp ändert die Auswahl nicht – dann ist es kein Tipp auf das Gewählte (Review 2.11.0)
  if(!sk||d.moved||d.kind==='pan'||!sel||sk.pruefen||(sk.ziel==='skizze'&&d.kind==='draw'&&sk.tool!=='object')){letzterTipp=null;return;}
  const jetzt=performance.now(),vorher=letzterTipp;letzterTipp={t:jetzt,x:e.clientX,y:e.clientY,id:sel.id};
  if(!vorher||vorher.id!==sel.id||jetzt-vorher.t>450||Math.hypot(e.clientX-vorher.x,e.clientY-vorher.y)>16)return;
  letzterTipp=null;const z=sk.ziel==='skizze'?'sketch':'trace';
  // Wand, Tür, Fenster (Review 2.11.0): Skizze mit Längen-/Breitenfeld, Nachzeichnung ohne Feld – dann nur aufklappen
  const feld=sel.type==='room'?`${z}-name`:sel.type==='text'?'sketch-text':sel.type==='object'?`${z}-obj-name`:z==='sketch'?(sel.type==='wall'?'sketch-wl':'sketch-ow'):'';
  if(feld)focusField(feld);else spalte('auf');}
/* ---------- Objekte (ab 2.10.0) ----------
   Aufziehen wie ein Raum, Form „Rechteck“ oder „Rund“ (fast quadratisch → Kreis), Name, verschieben, Größe nur am Griff unten rechts, duplizieren,
   löschen – je Aktion ein Rückgängig-Schritt. Objekte rasten an Raumkanten und Wänden ein, aber nichts rastet an Objekten (sie stehen in keiner
   Kantenliste). Keine Objekt-Aktion nimmt „geprüft“ weg (geometrie() kennt keine Objekte) und keine ändert eine Probe. */
const r2=(v:number)=>Math.round(v*100)/100,liste=(s:Sketch)=>s.objects??=[];
/** Skizze: Zentimeter, Raster 10 cm, Kanten von Räumen und Wänden bis 25 cm (wie Räume), mindestens 20 cm. */
const skizzenObjekt={
  aus(s:Sketch,a:Point,b:Point){const e=edges(s);return objectFrom(a,b,s.width,s.height,MIN_OBJECT,letzteForm==='round',v=>snapTo(v,e.xs),v=>snapTo(v,e.ys),r2,snap);},
  schieben(s:Sketch,from:PlanObject,dx:number,dy:number){const o=s.objects?.find(x=>x.id===from.id);if(!o)return;const e=edges(s);
    const achse=(list:number[])=>(v:number,size:number)=>{const a=snapTo(v,list),b=snapTo(v+size,list)-size;return Math.abs(a-v)<=Math.abs(b-v)?a:b;};
    moveObject(o,from,dx,dy,s.width,s.height,achse(e.xs),achse(e.ys),r2);},
  groesse(s:Sketch,from:PlanObject,w:number,h:number){const o=s.objects?.find(x=>x.id===from.id);if(!o)return;const e=edges(s);o.w=from.w;o.h=from.h;resizeObject(o,w,h,s.width,s.height,MIN_OBJECT,v=>snapTo(v,e.xs),v=>snapTo(v,e.ys),r2);},
};
/** Nachzeichnung: Planeinheiten (auf 0,01), Kanten von Räumen und Wänden bis 12 px am Bildschirm, mindestens 0,5 % der längeren Planseite. */
const nachObjekt={
  aus(s:Sketch,plan:Plan,a:Point,b:Point,tol:number){const e=traceEdges(s as unknown as Trace);return objectFrom(a,b,plan.width,plan.height,minObjectTrace(plan),letzteForm==='round',v=>snapEdge(v,e.xs,tol),v=>snapEdge(v,e.ys,tol),r2);},
  schieben(s:Sketch,plan:Plan,from:PlanObject,dx:number,dy:number,tol:number){const o=s.objects?.find(x=>x.id===from.id);if(!o)return;const e=traceEdges(s as unknown as Trace);
    const achse=(list:number[])=>(v:number,size:number)=>{const a=snapEdge(v,list,tol),b=snapEdge(v+size,list,tol)-size;return a!==v&&(b===v||Math.abs(a-v)<=Math.abs(b-v))?a:b;};
    moveObject(o,from,dx,dy,plan.width,plan.height,achse(e.xs),achse(e.ys),r2);},
  groesse(s:Sketch,plan:Plan,from:PlanObject,w:number,h:number,tol:number){const o=s.objects?.find(x=>x.id===from.id);if(!o)return;const e=traceEdges(s as unknown as Trace);resizeObject(o,w,h,plan.width,plan.height,minObjectTrace(plan),v=>snapEdge(v,e.xs,tol),v=>snapEdge(v,e.ys,tol),r2);},
};
/** Neues Objekt übernehmen: gewählt, Fokus im Namensfeld. Werkzeug „Objekt“ bleibt (mehrere Geräte nacheinander). Ein Tipp ohne Ziehen wählt ein Objekt darunter. */
function objektAblegen(sk:Arbeit,o:PlanObject|null|undefined,d:Zug,feld:string){
  if(o&&d.moved){sketchTry(()=>{addObject(liste(sk.s),o);sk.sel={type:'object',id:o.id};});focusField(feld);return;}
  if(!d.moved){const da=objectAt(sk.s.objects,d.start);sk.sel=da?{type:'object',id:da.id}:null;}
  else toast(sk.ziel==='skizze'?'Zu klein – ein Objekt ist mindestens 20 cm breit und tief.':'Zu klein – bitte etwas größer aufziehen.',true);
  renderSketch();
}
const objektFlaeche=(sk:Arbeit)=>sk.ziel==='skizze'?{W:sk.s.width,H:sk.s.height,versatz:50}:{W:wirt.project!.plan.width,H:wirt.project!.plan.height,versatz:r2(Math.max(wirt.project!.plan.width,wirt.project!.plan.height)*.01)};
for(const z of ['sketch','trace'] as const){
  const name=input(`${z}-obj-name`);
  name.onchange=()=>{const sk=sketching,o=selObject();if(!sk||!o||sk.pruefen)return;const v=objectNameClean(name.value);if(v===o.name){renderSketch();return;}merkeObjektname(v);sketchTry(()=>{o.name=v;});};
  name.onkeydown=e=>{if(e.key==='Enter')name.blur();};
  $(`${z}-obj-dup`).onclick=()=>{const sk=sketching,o=selObject();if(!sk||!o||sk.pruefen)return;const {W,H,versatz}=objektFlaeche(sk);sketchTry(()=>{const neu=duplicateObject(liste(sk.s),o,versatz,W,H,r2);sk.sel={type:'object',id:neu.id};});};
  $(`${z}-obj-delete`).onclick=()=>removeSel();
}
document.querySelectorAll<HTMLButtonElement>('[data-obj-form]').forEach(b=>b.onclick=()=>{const sk=sketching;if(!sk||sk.pruefen)return;const rund=b.dataset.objForm==='round';letzteForm=rund?'round':'rect';
  const o=selObject();if(!o||!!o.round===rund){renderSketch();return;}const {W,H}=objektFlaeche(sk);sketchTry(()=>setObjectRound(o,rund,W,H,r2));});
/* ---------- Schon gesetzte Proben (E22, ab 2.4.0) ----------
   Nach „Fertig“ (geprüft oder „Später prüfen“) eine Karte: das Angebot für Proben OHNE Raum („Übernehmen“ = ein Rückgängig-Schritt) und getrennt
   die Liste „Bitte nachsehen“ der Abweichungen. Die Liste ändert nie etwas; ein Klick zeigt die Probe im Plan. Die Karte sperrt nichts. */
/** hand: über „Proben mit Räumen vergleichen …“ geöffnet – die Karte bleibt dann auch stehen, wenn es nichts (mehr) zu zeigen gibt, mit einem Satz. */
let abgleich:{angebot:boolean;hand:boolean}|null=null;
function renderAbgleich(){
  const karte=$('trace-proben'),p=wirt.project,a=abgleich&&p&&!sketching?probenAbgleich(p.plan.trace,p.markers):null;
  const zeigAngebot=!!a&&abgleich!.angebot&&a.ohne.length>0,zeigListe=!!a&&a.abweichend.length>0;
  const leer=!zeigAngebot&&!zeigListe&&!!a&&abgleich!.hand&&!!p&&!nichtsZuPruefen(p.plan.trace);$('trace-proben-leer').hidden=!leer;
  if(leer){karte.hidden=false;$('trace-angebot').hidden=true;$('trace-abweichung').hidden=true;return;}
  if(!zeigAngebot&&!zeigListe){if(!sketching)abgleich=null;if(!karte.hidden){karte.hidden=true;if(karteRechts())wirt.spalte('ende');else if(!sketching&&!wirt.busy)fit();}return;}   // Karte weg: rechts → Spalte wie vorher; schwebend → Plan wieder ganz einpassen
  karte.hidden=false;$('trace-angebot').hidden=!zeigAngebot;$('trace-abweichung').hidden=!zeigListe;
  const li=(text:string)=>{const x=document.createElement('li');x.textContent=text;return x;};
  if(zeigAngebot){const n=a!.ohne.length;$('trace-angebot-titel').textContent=n===1?'1 Probe ohne Raum liegt in einem nachgezeichneten Raum – Raum übernehmen?':`${n} Proben ohne Raum liegen in einem nachgezeichneten Raum – Raum übernehmen?`;
    $('trace-angebot-liste').replaceChildren(...a!.ohne.map(v=>li(`${v.label} → ${v.raum}`)));}
  if(zeigListe)$('trace-abweichung-liste').replaceChildren(...a!.abweichend.map(v=>{const x=document.createElement('li'),b=document.createElement('button');b.type='button';b.dataset.probe=v.id;b.textContent=`${v.label}: an der Probe steht „${v.steht}“, der Punkt liegt in „${v.liegt}“`;x.append(b);return x;}));
}
/* Karte „Proben und Räume“ (ab 2.11.1) rechts oben in der Spalte, über dem Schritt – die Karte bleibt frei. Schmal (≤ 700 px) schwebt sie wie bisher
   oben auf der Karte, weil die Spalte dort unter der Karte liegt. Beim Zeigen klappt die Spalte auf, beim Schließen kommt ihr Zustand zurück. */
const karteRechts=()=>$('trace-proben').parentElement!==$('stage');
function kartePlatz(){const k=$('trace-proben'),scroll=document.querySelector('#side-panel .panel-scroll'),ziel=schmal()||!scroll?$('stage'):scroll;
  if(k.parentElement===ziel)return;const fokus=document.activeElement;if(ziel===scroll)scroll.prepend(k);else ziel.append(k);
  if(fokus instanceof HTMLElement&&fokus!==document.activeElement&&fokus.isConnected)fokus.focus({preventScroll:true});}
matchMedia(SCHMAL).addEventListener('change',()=>{const k=$('trace-proben'),offen=!k.hidden,vorher=karteRechts();kartePlatz();if(!offen||karteRechts()===vorher)return;
  if(karteRechts()){wirt.spalte('start');fit();}else{wirt.spalte('ende');fitBelow('trace-proben');}});
/** Karte zeigen, falls es etwas zu zeigen gibt (true). Rechts: Spalte auf und Karte in Sicht; schwebend: Plan darunter einpassen. Der Stand steht ohnehin in Schritt ①. */
function abgleichOeffnen(hand=false){const war=!$('trace-proben').hidden;abgleich={angebot:true,hand};kartePlatz();renderAbgleich();const k=$('trace-proben');if(k.hidden)return false;
  if(!karteRechts()){fitBelow('trace-proben');return true;}
  if(!war)wirt.spalte('start');k.scrollIntoView({block:'start'});return true;}
$('trace-uebernehmen').onclick=()=>{const p=wirt.project;if(!p||!abgleich||wirt.busy)return;const liste=probenAbgleich(p.plan.trace,p.markers).ohne;if(!liste.length)return;let n=0;
  abgleich.angebot=false;mutate(q=>{n=raeumeUebernehmen(q.markers,liste);});renderAbgleich();toast(`${n} ${n===1?'Probe hat':'Proben haben'} jetzt ihren Raum. „Rückgängig“ nimmt es zurück.`);};
$('trace-nicht-jetzt').onclick=()=>{if(abgleich)abgleich.angebot=false;renderAbgleich();};
$('trace-proben-zu').onclick=()=>{abgleich=null;renderAbgleich();};
$('trace-abweichung-liste').onclick=e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-probe]');if(b?.dataset.probe)wirt.zeige(b.dataset.probe);};
/** Arbeitskopie aus dem Projekt (nach Fehler, Abbruch, Rückgängig). false: das Ziel gibt es an diesem Plan nicht mehr. */
function neuLaden(){const p=wirt.project?.plan;if(!sketching||!p)return false;
  if(sketching.ziel==='nachzeichnung'){if(p.sketch)return false;sketching.s=traceAlsSkizze(p);return true;}
  if(!p.sketch)return false;sketching.s=extendSketch(p.sketch);return true;}
function resyncSketch(){if(!sketching)return;if(neuLaden()){sketching.sel=null;sketching.draft=null;sketching.draftWall=null;sketching.draftOpening=null;sketching.draftObject=null;sketching.joining=false;if(sketching.ziel==='nachzeichnung'&&sketching.pruefen&&nichtsZuPruefen(wirt.project?.plan.trace))sketching.pruefen=false;renderSketch();}else if(sketching.ziel==='nachzeichnung')endTrace();else endSketch();}
return {abbrechen(){if(!sketching)return;sketching=null;letzterTipp=null;image.style.visibility='';$('sketch-list-panel').hidden=true;renderSketch();spalte('ende');},get aktiv(){return !!sketching;},get zieht(){return !!sketching?.drag;},get angedockt(){return sketching&&!imBoard()?sketching.ziel:'';},start:startSketch,nachzeichnen:startTrace,render:renderSketch,resync:resyncSketch,nachRender:renderAbgleich,vergleich(){const p=wirt.project;if(!p||sketching||wirt.busy||wirt.cropping||nichtsZuPruefen(p.plan.trace))return;abgleichOeffnen(true);}};
}
