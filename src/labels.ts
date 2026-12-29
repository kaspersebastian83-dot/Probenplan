/* Beschriftung am Plan (ab 1.19):
   • Schilder automatisch platzieren – die Probenstelle bleibt exakt, nur das Schild weicht Text, Linien und anderen Schildern aus.
   • Messwerte am Plan – in der Ergebniskarte ein Wertkästchen je Probe (Wert wie im Prüfbericht, Einheit, Kategorie).
   Beides je Plan ein-/ausschaltbar. Die berechneten Positionen werden nie gespeichert: Gespeichert wird nur, was der Nutzer
   von Hand verschiebt (Marker.lx/ly). Bildschirm, PNG/JPG, PDF und Anlage verwenden dieselbe Rechnung. */
import {escape,labelRadius,markerSize,markerSVG,shapeOf,trialOn,typeOf,BLASS,GRAU,SURFACE_NAMES,type Marker,type Plan,type Project,type Surface} from './model';
import {qualifierGroups,valueOf,UNRATED,type Rated} from './results';
import {loadImage} from './import';
import {partner} from './paar';
import {planMatrix,preparation} from './preparation';

export interface ValueBox {value:string;unit:string;cat:string;color:string;w:number;h:number;fs:number}
/** Anzeige-Marker: auto = Schild automatisch versetzt (nicht gespeichert), box = Wertkästchen der Ergebniskarte. */
export type Shown = Marker & {auto?:boolean;box?:ValueBox;doppel?:Doppel;nurSchild?:true;tippX?:number};
/** Doppelschild (2.15.0): PAK (erste) und Chlorid (zweite) derselben Stelle. m = Mitte des gemeinsamen Schilds, p = Probenstelle,
 *  naht = x der Berührkante, hw/hh = halbe Größe. gleich: gleiche Oberflächenart – dann ein gemeinsamer Balken. */
export interface Doppel {erste:boolean;mx:number;my:number;px:number;py:number;naht:number;hw:number;hh:number;gleich:boolean;kasten:boolean}

export const autoLabels=(plan:Plan)=>plan.autoLabels!==false;
export const valueLabels=(plan:Plan)=>plan.valueLabels===true;
/** Oberflächenart (Untersicht/Ansicht/Aufsicht) als Balken an Probenstelle bzw. Schild – Standard an, je Plan abschaltbar. */
export const surfaceBars=(plan:Plan)=>plan.surfaceBars!==false;
const pinned=(m:Marker)=>Math.hypot(m.x-m.lx,m.y-m.ly)>.01;

/* ---------- Tinte: wo der Plan selbst Text, Wände, Schraffur hat ---------- */
interface Ink {w:number;h:number;cell:number;sum:Float64Array}
const inks=new Map<string,Ink>();const pending=new Map<string,Promise<Ink|null>>();const failed=new Set<string>();
const INK_SIDE=480;
function inkKey(plan:Plan){const d=plan.data;return `${plan.width}x${plan.height}:${d.length}:${d.slice(0,48)}:${d.slice(-48)}:${JSON.stringify(plan.preparation||null)}`;}
/** Tinte des Plans laden (einmal je Plan und Bearbeitungsstand). Ohne Erfolg wird ohne Tinte platziert. */
export function ensureInk(plan:Plan):Promise<Ink|null>{
  const key=inkKey(plan);if(inks.has(key))return Promise.resolve(inks.get(key)!);
  if(!pending.has(key))pending.set(key,computeInk(plan).then(ink=>{if(ink){if(inks.size>12)inks.delete(inks.keys().next().value!);inks.set(key,ink);}else failed.add(key);pending.delete(key);return ink;},()=>{pending.delete(key);failed.add(key);return null;}));
  return pending.get(key)!;
}
export const inkReady=(plan:Plan)=>inks.has(inkKey(plan));
/** Tinte geladen oder endgültig nicht verfügbar – kein weiterer Versuch nötig. */
export const inkTried=(plan:Plan)=>{const k=inkKey(plan);return inks.has(k)||failed.has(k);};
async function computeInk(plan:Plan):Promise<Ink|null>{
  if(typeof document==='undefined')return null;
  const long=Math.max(plan.width,plan.height),k=INK_SIDE/long,w=Math.max(1,Math.round(plan.width*k)),h=Math.max(1,Math.round(plan.height*k));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
  try{
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.scale(k,k);ctx.beginPath();ctx.rect(0,0,plan.width,plan.height);ctx.clip();ctx.transform(...planMatrix(plan));
    const source=preparation(plan),img=await loadImage(plan.data,'Der Grundriss');ctx.drawImage(img,0,0,source.sourceWidth,source.sourceHeight);
    const px=ctx.getImageData(0,0,w,h).data,sum=new Float64Array((w+1)*(h+1));
    for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,lum=px[i]*.299+px[i+1]*.587+px[i+2]*.114;row+=lum<170?1:0;sum[(y+1)*(w+1)+x+1]=sum[y*(w+1)+x+1]+row;}}
    return {w,h,cell:1/k,sum};
  }finally{canvas.width=1;canvas.height=1;}
}
/** Anteil „Tinte“ (0…1) in einem Rechteck in Planeinheiten; außerhalb des Plans keine Tinte. */
function inkIn(ink:Ink|null,x0:number,y0:number,x1:number,y1:number){
  if(!ink)return 0;const c=ink.cell,area=Math.max(1e-9,(x1-x0)*(y1-y0)/(c*c));
  const cx=(v:number)=>Math.min(ink.w,Math.max(0,Math.round(v/c))),cy=(v:number)=>Math.min(ink.h,Math.max(0,Math.round(v/c)));
  const a=cx(x0),b=cx(x1),d=cy(y0),e=cy(y1);if(b<=a||e<=d)return 0;const W=ink.w+1,s=ink.sum;
  return (s[e*W+b]-s[d*W+b]-s[e*W+a]+s[d*W+a])/area;
}
function inkAlong(ink:Ink|null,x0:number,y0:number,x1:number,y1:number){
  if(!ink)return 0;const n=Math.max(2,Math.ceil(Math.hypot(x1-x0,y1-y0)/ink.cell));let hit=0;
  for(let i=1;i<n;i++){const t=i/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;hit+=inkIn(ink,x-ink.cell,y-ink.cell,x+ink.cell,y+ink.cell)>.3?1:0;}
  return hit/n;
}

/* ---------- Wertkästchen ---------- */
const QUALIFIER_SHORT=['unter BG','n.n.','n.b.'];
function categoryOf(rated:Rated,label:string){
  for(const g of rated.groups)for(const c of g.cats)if(c.labels.includes(label))return c.name;
  const q=qualifierGroups(rated).findIndex(g=>g.labels.includes(label));
  if(q>=0){const name=qualifierGroups(rated)[q].name;return QUALIFIER_SHORT.find(s=>name.toLowerCase().startsWith(s.slice(0,5).toLowerCase()))||name.split(' (')[0];}
  return '';
}
/** Gut lesbare Textfarbe für eine Kategorie auf Weiß (Gelb wird dunkler). */
export function textOn(color:string){const n=parseInt(color.slice(1),16);if(!Number.isFinite(n))return '#1d2a33';const r=n>>16,g=n>>8&255,b=n&255,l=(r*299+g*587+b*114)/1000;if(l<150)return color;const f=150/l;return `#${[r,g,b].map(v=>Math.round(v*f).toString(16).padStart(2,'0')).join('')}`;}
function box(p:Project,m:Marker,rated:Rated):ValueBox|undefined{
  const w=valueOf(m,rated.parameter);if(!w||m.kind!=='sample'||m[GRAU])return undefined;   // grau (früherer Termin): ohne Messwertkästchen
  const fs=markerSize(p)*.9,surf=m.surface?SURFACE_NAMES[m.surface]+' · ':'',cat=surf+(categoryOf(rated,m.label)||'ohne Bewertung'),color=rated.fill.get(m.id)||UNRATED;
  const line1=fs*(.66*m.label.length+.6*w.r.length+.46*w.u.length+1.4),line2=fs*.75*.56*cat.length;
  return {value:w.r,unit:w.u,cat,color,fs,w:Math.max(line1,line2)+fs*1.5,h:fs*2.75};
}

/* ---------- Platzierung ---------- */
interface R {x0:number;y0:number;x1:number;y1:number}
const overlap=(a:R,b:R)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
function segHitsRect(x0:number,y0:number,x1:number,y1:number,r:R){
  // Liang–Barsky
  let t0=0,t1=1;const dx=x1-x0,dy=y1-y0;
  for(const [pp,q] of [[-dx,x0-r.x0],[dx,r.x1-x0],[-dy,y0-r.y0],[dy,r.y1-y0]] as [number,number][]){if(pp===0){if(q<0)return false;}else{const t=q/pp;if(pp<0){if(t>t1)return false;if(t>t0)t0=t;}else{if(t<t0)return false;if(t<t1)t1=t;}}}
  return t1-t0>.02;
}
function segsCross(a:number[],b:number[]){
  const o=(p:number[],q:number[],r:number[])=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));
  const A=[a[0],a[1]],B=[a[2],a[3]],C=[b[0],b[1]],D=[b[2],b[3]];
  return o(A,B,C)*o(A,B,D)<0&&o(C,D,A)*o(C,D,B)<0;
}
/** Zwischenform beim Platzieren: das PAK-Schild steht für das ganze Doppelschild. */
type Einheit=Shown&{mit?:Shown};
/** Halbe Breite des Schilds ohne Rand – so weit reicht es bis zur Naht des Doppelschilds. */
function kante(p:Project,m:Shown){if(m.box)return m.box.w/2;const r=markerSize(p),rx=labelRadius(p,m),form=shapeOf(m);return form==='square'?Math.max(rx,r*1.05):form==='diamond'?rx*1.2:rx;}
/** Halbe Ausdehnung eines Schilds bzw. Wertkästchens. */
function half(p:Project,m:Einheit):{hw:number;hh:number}{
  if(m.mit){
    const r=markerSize(p),a=half(p,{...m,mit:undefined}),b=half(p,m.mit);
    return m.box&&m.mit.box?{hw:Math.max(a.hw,b.hw),hh:a.hh+b.hh+r*.1}:{hw:kante(p,m)+kante(p,m.mit)+r*.15,hh:Math.max(a.hh,b.hh)};
  }
  if(m.box)return {hw:m.box.w/2,hh:m.box.h/2};
  const r=markerSize(p),rx=labelRadius(p,m),form=shapeOf(m);
  return form==='diamond'?{hw:rx*1.2+r*.15,hh:r*1.3+r*.15}:{hw:Math.max(rx,r*1.05)+r*.15,hh:r*1.05+r*.15};
}
let cache:{key:string;out:Shown[]}|null=null;
/** Projektansicht mit Anzeige-Markern (Schilder ggf. versetzt, Wertkästchen). rated nur für die Ergebniskarte. */
export function labeled(p:Project,rated?:Rated|null):Project{
  if(p.markers.some(m=>(m as Shown).doppel))return p;   // schon platziert (Planblatt → Planbild): ein geteiltes Doppelschild nicht noch einmal rechnen
  const auto=autoLabels(p.plan),values=!!rated&&valueLabels(p.plan);
  if(!auto&&!values&&!p.markers.some(m=>m.paar))return p;
  const key=[auto,values,surfaceBars(p.plan),markerSize(p),inkReady(p.plan)?inkKey(p.plan):'-',p.plan.width,p.plan.height,rated?.parameter||'',
    ...p.markers.map(m=>`${m.id}|${m.label}|${m.x}|${m.y}|${m.lx}|${m.ly}|${m.shape||''}|${m.kind}|${m.surface||''}|${m.paar||''}|${typeOf(m)}|${m[GRAU]?'g':m[BLASS]?'b':''}|${values?`${rated!.fill.get(m.id)}|${valueOf(m,rated!.parameter)?.r||''}|${categoryOf(rated!,m.label)}`:''}`)].join(';');
  if(cache?.key===key)return {...p,markers:cache.out};
  const out=place(p,auto,values?rated!:null,inks.get(inkKey(p.plan))||null);
  cache={key,out};return {...p,markers:out};
}
function place(p:Project,auto:boolean,rated:Rated|null,ink:Ink|null):Shown[]{
  const r=markerSize(p),einzeln:Einheit[]=p.markers.map(m=>{const b=rated?box(p,m,rated):undefined;return b?{...m,box:b}:{...m};});
  // Doppelschild: wie ein einziges, breiteres Schild platzieren (Wertkästchen übereinander), erst am Ende in zwei Schilder teilen
  const zweite=new Set<Einheit>();
  for(const m of einzeln){const q=typeOf(m)==='PAK'?partner(einzeln,m) as Einheit|undefined:undefined;if(q&&Math.hypot(q.x-m.x,q.y-m.y)<=.01){m.mit=q;zweite.add(q);}}
  const shown=einzeln.filter(m=>!zweite.has(m));platziere(p,shown,auto,ink);
  return shown.flatMap(m=>m.mit?teile(p,m,r):[m]);
}
/** Doppelschild in die beiden Anzeige-Marker teilen: Schilder (und ein einzelnes Wertkästchen) nebeneinander, zwei Wertkästchen übereinander. */
function teile(p:Project,e:Einheit,r:number):Shown[]{
  const {mit,...a}=e,b=mit!,g=half(p,e),mx=e.lx,my=e.ly,px=e.x,py=e.y,versetzt=Math.hypot(px-mx,py-my)>.01,stapel=!!a.box&&!!b.box,kasten=!!(a.box||b.box);
  const naht=mx-g.hw+r*.15+2*kante(p,a);
  const gleich=!!a.surface&&a.surface===b.surface&&!a[GRAU]===!b[GRAU]&&!a[BLASS]===!b[BLASS];
  const doppel=(erste:boolean):Doppel=>({erste,mx,my,px,py,naht,hw:g.hw,hh:g.hh,gleich:gleich&&!kasten,kasten});
  if(stapel){
    const ay=my-g.hh+half(p,a).hh,by=my+g.hh-half(p,b).hh,dx=r*.6;   // zwei Farbpunkte nebeneinander, damit beide Bewertungen sichtbar bleiben
    return [{...a,x:px-dx,ly:ay,doppel:doppel(true)},{...b,...(e.auto?{auto:true}:{}),x:px+dx,y:py,lx:mx,ly:by,doppel:doppel(false)}];
  }
  const ax=naht-kante(p,a),bx=naht+kante(p,b);
  // Hinweislinie und Probenstelle gehören zu einem der beiden (mit Wertkästchen: zu diesem), das andere Schild sitzt nur daran
  const fuehrt=(erste:boolean)=>kasten?!!(erste?a:b).box:erste,an=(erste:boolean,x:number)=>versetzt&&fuehrt(erste)?{x:px,y:py}:{x,y:my,...(versetzt?{nurSchild:true as const}:{})};
  return [{...a,lx:ax,ly:my,...an(true,ax),doppel:doppel(true)},{...b,...(e.auto?{auto:true}:{}),lx:bx,ly:my,...an(false,bx),doppel:doppel(false)}];
}
function platziere(p:Project,shown:Einheit[],auto:boolean,ink:Ink|null):void{
  const r=markerSize(p);
  const rects=new Map<string,R>(),leaders:number[][]=[];
  const rectAt=(m:Einheit,x:number,y:number):R=>{const {hw,hh}=half(p,m);return {x0:x-hw,y0:y-hh,x1:x+hw,y1:y+hh};};
  const points=shown.map(m=>({id:m.id,x:m.x,y:m.y,rad:m.kind==='fire'?r*1.4:m.surface&&surfaceBars(p.plan)?r*1.05:r*.55}));   // Flächenbalken braucht Platz
  // Feste Schilder zuerst: von Hand versetzte, Brandherde, und alles ohne Automatik
  const free:Einheit[]=[];
  for(const m of shown){
    if(m.kind==='fire'||pinned(m)){rects.set(m.id,rectAt(m,m.lx,m.ly));if(pinned(m))leaders.push([m.x,m.y,m.lx,m.ly]);continue;}
    if(!auto){
      if(kasten(m)){const {hw}=half(p,m);m.lx=m.x+r*1.1+hw;m.ly=m.y;m.auto=true;leaders.push([m.x,m.y,m.lx,m.ly]);}
      rects.set(m.id,rectAt(m,m.lx,m.ly));continue;
    }
    free.push(m);
  }
  if(!free.length)return;
  // Dichte Stellen zuerst, damit dort die besten Plätze vergeben werden
  const crowd=(m:Einheit)=>points.filter(q=>q.id!==m.id&&Math.hypot(q.x-m.x,q.y-m.y)<r*5).length;
  free.sort((a,b)=>crowd(b)-crowd(a)||a.y-b.y||a.x-b.x);
  const W=p.plan.width,H=p.plan.height;
  const cost=(m:Einheit,x:number,y:number,inPlace:boolean)=>{
    const rc=rectAt(m,x,y),area=(rc.x1-rc.x0)*(rc.y1-rc.y0);let c=inkIn(ink,rc.x0,rc.y0,rc.x1,rc.y1)*(kasten(m)?320:260);
    for(const [id,o] of rects)if(id!==m.id){const ov=overlap(rc,o);if(ov>0)c+=200+ov/area*1000;}
    for(const q of points){if(q.id===m.id){if(!inPlace&&q.x>rc.x0-q.rad&&q.x<rc.x1+q.rad&&q.y>rc.y0-q.rad&&q.y<rc.y1+q.rad)c+=1000;continue;}
      if(q.x>rc.x0-q.rad&&q.x<rc.x1+q.rad&&q.y>rc.y0-q.rad&&q.y<rc.y1+q.rad)c+=400;}
    if(!inPlace){
      const seg=[m.x,m.y,x,y];c+=Math.hypot(x-m.x,y-m.y)/r*1.6+inkAlong(ink,m.x,m.y,x,y)*12;
      for(const l of leaders)if(segsCross(seg,l))c+=40;
      for(const [id,o] of rects)if(id!==m.id&&segHitsRect(m.x,m.y,x,y,o))c+=60;
      for(const q of points)if(q.id!==m.id&&segHitsRect(m.x,m.y,x,y,{x0:q.x-q.rad,y0:q.y-q.rad,x1:q.x+q.rad,y1:q.y+q.rad}))c+=60;
    }
    const outside=Math.max(0,-rc.x0)+Math.max(0,rc.x1-W)+Math.max(0,-rc.y0)+Math.max(0,rc.y1-H);if(outside>0)c+=(kasten(m)?4:10)+outside/r;
    return c;
  };
  for(const m of free){
    let best={x:m.x,y:m.y,c:Infinity,inPlace:true};
    if(!kasten(m)){const c=cost(m,m.x,m.y,true);best={x:m.x,y:m.y,c,inPlace:true};if(c<3){rects.set(m.id,rectAt(m,m.x,m.y));continue;}}
    const {hw,hh}=half(p,m);
    for(let ring=0;ring<(kasten(m)?10:6);ring++)for(let i=0;i<16;i++){
      const a=-Math.PI/4+i*Math.PI/8,ux=Math.cos(a),uy=Math.sin(a);
      // Abstand so, dass das Rechteck den Punkt nicht berührt (Rand des Rechtecks in Richtung a)
      const edge=Math.min(Math.abs(ux)>1e-6?hw/Math.abs(ux):Infinity,Math.abs(uy)>1e-6?hh/Math.abs(uy):Infinity);
      const d=edge+r*(.9+ring*1.3),x=m.x+ux*d,y=m.y+uy*d,c=cost(m,x,y,false)+ring*.8+(i%2)*.15;
      if(c<best.c)best={x,y,c,inPlace:false};
    }
    if(!best.inPlace){m.lx=best.x;m.ly=best.y;m.auto=true;leaders.push([m.x,m.y,m.lx,m.ly]);}
    rects.set(m.id,rectAt(m,m.lx,m.ly));
  }
}
const kasten=(m:Einheit)=>!!(m.box||m.mit?.box);
/** SVG eines Wertkästchens (Mitte lx/ly). */
function boxSVG(m:Shown){
  const b=m.box!,x=m.lx-b.w/2,y=m.ly-b.h/2,fs=b.fs,ink=textOn(b.color);
  return `<g data-drag="label"><rect x="${x}" y="${y}" width="${b.w}" height="${b.h}" rx="${fs*.3}" fill="#ffffff" stroke="#ffffff" stroke-width="${fs*.5}"/><rect x="${x}" y="${y}" width="${b.w}" height="${b.h}" rx="${fs*.3}" fill="#ffffff" stroke="${b.color}" stroke-width="${fs*.13}"/><rect x="${x}" y="${y}" width="${fs*.38}" height="${b.h}" rx="${fs*.15}" fill="${b.color}"/>`
    +`<text x="${x+fs*.75}" y="${y+fs*1.2}" font-family="Arial, sans-serif" font-size="${fs}" fill="#1d2a33"><tspan font-weight="700">${escape(m.label)}</tspan><tspan dx="${fs*.45}" font-weight="700" fill="${ink}">${escape(b.value)}</tspan><tspan dx="${fs*.3}" font-size="${fs*.72}" fill="#5b6773">${escape(b.unit)}</tspan></text>`
    +`<text x="${x+fs*.75}" y="${y+fs*2.25}" font-family="Arial, sans-serif" font-size="${fs*.75}" font-weight="700" fill="${ink}">${escape(b.cat)}</text></g>`;
}
/** Marker für Bildschirm und Export: Wertkästchen mit Hinweislinie, sonst das bisherige Schild – bei Automatik mit weißem Rand. */
export function shownSVG(p:Project,m:Shown,selected=false,minSize=0,fill?:string){
  const r=markerSize(p),d=m.doppel;
  // Herausgezoomt zeichnet der Bildschirm Schilder größer als im Plan (minSize): Abstand zur Naht mitvergrößern, damit sie sich nicht überdecken
  if(d&&minSize>r){const f=minSize/r,um=(x:number)=>d.naht+(x-d.naht)*f;
    if(m.box)m={...m,x:d.px+(m.x-d.px)*Math.max(1,minSize*1.8/r)};
    else m={...m,x:m.x===m.lx&&m.y===m.ly?um(m.x):m.x,lx:um(m.lx)};}
  if(d&&!d.kasten&&minSize){const w=Math.max(labelRadius(p,m)*Math.max(1,minSize/r),minSize*1.85);m={...m,tippX:d.naht+(d.erste?-w:w)};}
  if(m.box){
    const c=m.box.color,pr=Math.max(r*.5,minSize*.9);
    return `<g data-id="${m.id}">${selected?`<rect x="${m.lx-m.box.w/2-r*.35}" y="${m.ly-m.box.h/2-r*.35}" width="${m.box.w+r*.7}" height="${m.box.h+r*.7}" rx="${r*.4}" fill="none" stroke="#e0ae42" stroke-width="${r*.2}" stroke-dasharray="${r*.3} ${r*.2}"/>`:''}`
      +`<path d="M${m.x} ${m.y} L${m.lx} ${m.ly}" stroke="#ffffff" stroke-width="${r*.32}" pointer-events="none"/><path d="M${m.x} ${m.y} L${m.lx} ${m.ly}" stroke="${c}" stroke-width="${r*.13}" pointer-events="none"/>`
      +boxSVG(m)
      +`<g data-drag="point"><circle cx="${m.x}" cy="${m.y}" r="${Math.max(r*.85,minSize*1.85)}" fill="transparent"/><circle cx="${m.x}" cy="${m.y}" r="${pr}" fill="${c}" stroke="#ffffff" stroke-width="${pr*.35}" paint-order="stroke"/></g>${pointBar(p,m,pr,c)}</g>`;
  }
  // Doppelschild: ein gemeinsamer Rand, gezeichnet vom ersten Schild (sonst läge der Rand des zweiten über dem ersten)
  const zwei=d&&!d.kasten,hm=zwei?{lx:d.mx,ly:d.my,hw:d.hw,hh:d.hh}:{lx:m.lx,ly:m.ly,...half(p,m)};
  const halo=!(d&&(d.kasten||!d.erste))&&(m.auto||autoLabels(p.plan))?(()=>{const {hw,hh}=hm,k=m.kind==='fire'?.9:1;return `<rect x="${hm.lx-hw*k-r*.12}" y="${hm.ly-hh*k-r*.12}" width="${(hw*k+r*.12)*2}" height="${(hh*k+r*.12)*2}" rx="${Math.min(hw,hh)}" fill="#ffffff" fill-opacity=".85" pointer-events="none"/>`;})():'';
  return (m.kind==='fire'||m[BLASS]?'':halo)+markerSVG(p,m,selected,minSize,fill)+surfaceBar(p,m,minSize,fill);
}
/** Oberflächenart an der Probenstelle (Wertkästchen): Balken oben/links/unten am farbigen Punkt. */
function pointBar(p:Project,m:Shown,pr:number,c:string){
  if(m.kind!=='sample'||!m.surface||m.surface==='other'||!surfaceBars(p.plan)||m[GRAU]||m[BLASS])return '';
  const t=pr*.5,box:Record<Exclude<Surface,'other'>,[number,number,number,number]>={ceiling:[m.x-pr,m.y-pr-t*1.6,pr*2,t],floor:[m.x-pr,m.y+pr+t*.6,pr*2,t],wall:[m.x-pr-t*1.6,m.y-pr,t,pr*2]};
  const [x,y,w,h]=box[m.surface];return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${t*.3}" fill="${c}" stroke="#ffffff" stroke-width="${t*.4}" paint-order="stroke" pointer-events="none"/>`;
}
/** Oberflächenart am Schild: Balken oben (Untersicht), links (Ansicht), unten (Aufsicht). */
function surfaceBar(p:Project,m:Shown,minSize=0,fill?:string){
  if(m.kind!=='sample'||!m.surface||m.surface==='other'||!surfaceBars(p.plan)||m[GRAU]||m[BLASS])return '';   // grau/blass: ohne Oberflächen-Balken
  const r=Math.max(markerSize(p),minSize),k=r/markerSize(p),d=m.doppel,eins=!!d?.gleich;
  if(eins&&!d!.erste)return '';   // Doppelschild mit gleicher Oberflächenart: ein gemeinsamer Balken über beide
  const {hw,hh}=eins?d!:half(p,m),w=hw*k,h=hh*k,t=r*.3,c=fill?eins?'#1d2a33':fill:'#17665e';
  if(eins)m={...m,lx:d!.naht+(d!.mx-d!.naht)*k,ly:d!.my};
  const box:Record<Exclude<Surface,'other'>,[number,number,number,number]>={ceiling:[m.lx-w*.75,m.ly-h-t*1.1,w*1.5,t],floor:[m.lx-w*.75,m.ly+h+t*.1,w*1.5,t],wall:[d&&!d.erste?m.lx+w+t*.1:m.lx-w-t*1.1,m.ly-h*.75,t,h*1.5]};   // rechtes Schild: Balken rechts, links sitzt die PAK-Probe
  const [x,y,bw,bh]=box[m.surface as Exclude<Surface,'other'>];return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="${t*.3}" fill="${c}" stroke="#ffffff" stroke-width="${t*.35}" paint-order="stroke" pointer-events="none"/>`;
}
