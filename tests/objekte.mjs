// Objekte (ab 2.10.0, Projektformat 9): Daten, strenge Prüfung, Kopien, „leer“ und „nichts zu prüfen“, Drehen/Zuschnitt, Skizzen-Zuschnitt,
// Kreis-Einrasten, Namensliste. Node, nur erfundene Daten. Formatnummer beim Öffnen (braucht das Planbild): objekte-browser.mjs.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const O=await import('../src/objekte.ts');
const S=await import('../src/sketch.ts');
const T=await import('../src/trace.ts');
const {createProject}=await import('../src/model.ts');
const {rotateProject,cropProject}=await import('../src/preparation.ts');
function check(name,fn){fn();console.log(`OK ${name}`);}
const obj=(id,name,x,y,w,h,extra={})=>({id,name,x,y,w,h,...extra});
const skizze=()=>({width:2500,height:1800,rooms:[{id:'r1',name:'Technikraum',x:100,y:100,w:1200,h:800}],walls:[],openings:[],texts:[],
  objects:[obj('o1','Notstromaggregat 1',200,200,300,150),obj('o2','Tank',800,600,120,120,{round:true}),obj('o3','',1000,150,20,400)]});
const plan=()=>({name:'eg.png',width:1200,height:900,data:'',vector:false});
const spur=()=>({rooms:[{id:'r1',name:'Technik',x:100,y:100,w:600,h:400}],walls:[],openings:[],objects:[obj('o1','Schaltschrank 1',150,120,80,30),obj('o2','Tank',500,300,60,60,{round:true})]});

check('Skizze: Objekte nur mit Format 9 (Schalter objekte), streng geprüft',()=>{
  assert.throws(()=>S.validateSketch(skizze(),true,false),/Objekte benötigen Projektformat 9/);
  const s=S.validateSketch(skizze(),true,true);assert.deepEqual(s.objects,skizze().objects);
  assert.equal(S.validateSketch({...skizze(),objects:[]},true,true).objects,undefined,'leeres Feld fällt weg');
  const ohne=skizze();delete ohne.objects;assert.equal('objects' in S.validateSketch(ohne,false,false),false,'ohne Objekte kein Feld');
});
check('Skizze: ungültige Objekte weisen die Datei ab',()=>{
  const bad=(change,why)=>{const s=skizze();change(s);assert.throws(()=>S.validateSketch(s,true,true),/Ungültige Skizze/,why);};
  bad(s=>{s.objects[0].name='x'.repeat(61);},'Name > 60');
  bad(s=>{s.objects[0].x=2400;},'ragt hinaus');
  bad(s=>{s.objects[0].x=-1;},'außerhalb');
  bad(s=>{s.objects[0].w=19;},'kleiner als 20 cm');
  bad(s=>{s.objects=Array.from({length:201},(_,i)=>obj('x'+i,'',0,0,20,20));},'mehr als 200');
  bad(s=>{s.objects[1].id='o1';},'doppelte Kennung');
  bad(s=>{s.objects[0].id='a b';},'Kennung');
  bad(s=>{s.objects[0].farbe='rot';},'unbekanntes Feld');
  bad(s=>{s.objects[0].round=false;},'round ≠ true');
  bad(s=>{s.objects[0].name=7;},'Name keine Zeichenkette');
  bad(s=>{s.objects='x';},'kein Feld');
  assert.equal(S.validateSketch((()=>{const s=skizze();s.objects=Array.from({length:200},(_,i)=>obj('x'+i,'',0,0,20,20));return s;})(),true,true).objects.length,200,'200 gehen');
});
check('Nachzeichnung: Objekte nur mit Format 9, Kennungen über alle Arten eindeutig, Mindestgröße 0,5 %',()=>{
  assert.throws(()=>T.validateTrace(spur(),plan(),false),/Objekte benötigen Projektformat 9/);
  assert.deepEqual(T.validateTrace(spur(),plan(),true),spur());
  const bad=(change,why)=>{const t=spur();change(t);assert.throws(()=>T.validateTrace(t,plan(),true),/Ungültige Nachzeichnung/,why);};
  bad(t=>{t.objects[0].id='r1';},'Kennung wie ein Raum');
  bad(t=>{t.objects[0].w=5.9;},'kleiner als 0,5 % von 1200 = 6');
  bad(t=>{t.objects[0].x=1150;},'ragt hinaus');
  bad(t=>{t.objects[0].name='x'.repeat(61);},'Name > 60');
  bad(t=>{t.objects[0].dreh=90;},'unbekanntes Feld');
  bad(t=>{t.objects[1].round=1;},'round ≠ true');
  bad(t=>{t.objects=Array.from({length:201},(_,i)=>obj('x'+i,'',0,0,6,6));},'mehr als 200');
  assert.equal(T.validateTrace({...spur(),objects:[obj('a','',0,0,6,6)]},plan(),true).objects.length,1,'genau 0,5 % geht');
});
check('Nachzeichnung nur aus Objekten: nicht leer, aber nichts zu prüfen – bleibt erhalten, „geprüft“ nicht erlaubt',()=>{
  const t={rooms:[],walls:[],openings:[],objects:[obj('o1','Tank',100,100,50,50,{round:true})]};
  assert.equal(T.traceLeer(t),false);assert.equal(T.nichtsZuPruefen(t),true);
  assert.deepEqual(T.validateTrace(t,plan(),true),t,'Datei behält die Objekte');
  assert.throws(()=>T.validateTrace({...t,checked:{date:'2026-12-03',by:'Ka'}},plan(),true),/Ungültige Nachzeichnung/);
  assert.throws(()=>T.setChecked(structuredClone(t),'2026-12-03','Ka'),/leer/);
  assert.equal(T.traceLeer({rooms:[],walls:[],openings:[]}),true);assert.equal(T.traceLeer(undefined),true);
  const mitRaum=spur();assert.equal(T.nichtsZuPruefen(mitRaum),false);assert.equal(T.traceLeer(mitRaum),false);
});
check('Kopien tragen Objekte (Skizze, Nachzeichnung, Plan aus Skizze); ohne Objekte kein Feld',()=>{
  const s=skizze(),c=S.cloneSketch(s);assert.deepEqual(c.objects,s.objects);c.objects[0].x=999;assert.equal(s.objects[0].x,200,'echte Kopie');
  const p=S.sketchPlan(s);assert.deepEqual(p.sketch.objects,s.objects,'sketchPlan behält Objekte');
  const t=spur(),ct=T.cloneTrace(t);assert.deepEqual(ct.objects,t.objects);ct.objects[0].x=1;assert.equal(t.objects[0].x,150);
  const leer=S.cloneSketch({...skizze(),objects:[]});assert.equal('objects' in leer,false);
  assert.equal('objects' in T.cloneTrace({rooms:[],walls:[],openings:[]}),false);
});
check('Skizze fertig: Zuschnitt schneidet kein Objekt ab und verschiebt es mit; Zeichenfläche nicht unter ein Objekt verkleinerbar',()=>{
  const s={width:4000,height:3000,rooms:[{id:'r1',name:'A',x:1000,y:1000,w:400,h:400}],walls:[],openings:[],texts:[],objects:[obj('o1','Kanal',300,1100,2500,40)]};
  const {sketch,dx,dy}=S.trimSketch(s);assert.equal(dx,200);assert.equal(dy,900);
  assert.deepEqual(sketch.objects[0],obj('o1','Kanal',100,200,2500,40),'mitgewandert');
  assert.ok(sketch.width>=100+2500,'Objekt passt in die Fläche');
  S.resizeCanvas(s,500,500);assert.ok(s.width>=2800&&s.height>=1400,'nicht kleiner als das Objekt');
  const nurObjekt={width:4000,height:3000,rooms:[],walls:[],openings:[],texts:[],objects:[obj('o1','Tank',2000,2000,100,100,{round:true})]};
  const t=S.trimSketch(nurObjekt);assert.equal(t.dx,1900);assert.deepEqual(t.sketch.objects[0],obj('o1','Tank',100,100,100,100,{round:true}),'Skizze nur mit Objekt');
  const e=S.extendSketch(nurObjekt,800);assert.ok(e.width>=2900);
});
check('Drehen 4 × 90° = Ausgangslage; Breite und Höhe tauschen, „Rund“ bleibt; „geprüft“ bleibt',()=>{
  const p=createProject(plan());p.plan.trace={...spur(),checked:{date:'2026-12-03',by:'Ka'}};p.version=9;const vorher=structuredClone(p.plan.trace);
  rotateProject(p,1);const o=p.plan.trace.objects[0];assert.equal(o.w,30);assert.equal(o.h,80);assert.equal(o.x,900-120-30);assert.equal(o.y,150);assert.equal(p.plan.trace.objects[1].round,true);
  assert.deepEqual(T.validateTrace(p.plan.trace,p.plan,true).objects.length,2,'gedreht gültig');
  for(let i=0;i<3;i++)rotateProject(p,1);assert.deepEqual(p.plan.trace,vorher);
  rotateProject(p,-1);rotateProject(p,1);assert.deepEqual(p.plan.trace,vorher,'links und zurück');
});
check('Zuschnitt verschiebt Objekte bzw. lehnt ab, wenn er ein Objekt abschneiden würde',()=>{
  const p=createProject(plan());p.plan.trace=spur();p.version=9;
  assert.throws(()=>cropProject(structuredClone(p),{x:0,y:0,width:600,height:900}),/Zuschnitt muss die Nachzeichnung enthalten/,'Tank würde angeschnitten');
  const nur=createProject(plan());nur.plan.trace={rooms:[],walls:[],openings:[],objects:[obj('o1','Tank',500,300,60,60,{round:true})]};nur.version=9;
  assert.throws(()=>cropProject(structuredClone(nur),{x:520,y:0,width:600,height:900}),/Zuschnitt muss die Nachzeichnung enthalten/,'auch ohne Räume');
  cropProject(p,{x:50,y:50,width:1000,height:800});assert.deepEqual(p.plan.trace.objects[0],obj('o1','Schaltschrank 1',100,70,80,30));assert.equal(p.plan.trace.objects[1].x,450);
});
check('Aufziehen: Rund und fast quadratisch (≤ 10 %) → Kreis, gestreckt → Oval; zu klein → nichts; Rechteck bleibt Rechteck',()=>{
  const id=v=>v,f=(a,b,round)=>O.objectFrom(a,b,2500,1800,20,round,S.snap,S.snap,id);
  let o=f({x:100,y:100},{x:300,y:290},true);assert.equal(o.round,true);assert.equal(o.w,200);assert.equal(o.h,200,'190 vs 200: Kreis');
  o=f({x:100,y:100},{x:300,y:270},true);assert.equal(o.w,200);assert.equal(o.h,170,'15 %: Oval bleibt');
  o=f({x:100,y:100},{x:300,y:290},false);assert.equal(o.round,undefined);assert.equal(o.h,190,'Rechteck rastet nicht');
  assert.equal(f({x:100,y:100},{x:110,y:300},false),null,'schmaler als 20 cm');
  assert.ok(f({x:100,y:100},{x:120,y:900},false),'genau 20 cm: Trasse');
  const k={x:2400,y:100,w:100,h:95,round:true};O.kreis(k,2500,1800);assert.equal(k.w,100);assert.equal(k.h,100);
  const rand={x:2405,y:100,w:95,h:100,round:true};O.kreis(rand,2500,1800);assert.equal(rand.w,95,'größere Seite passt nicht: kleinere');
  assert.equal(O.KREIS_SCHWELLE,.1);
});
check('Duplizieren: Name und Form gleich, neue Kennung, kleiner Versatz, bleibt in der Fläche; höchstens 200',()=>{
  const list=[obj('o1','Schaltschrank',100,100,60,200)],d=O.duplicateObject(list,list[0],50,2500,1800,v=>v);
  assert.notEqual(d.id,'o1');assert.equal(d.name,'Schaltschrank');assert.equal(d.x,150);assert.equal(d.y,150);assert.equal(list.length,2);
  const rand=[obj('o1','Tank',2440,1740,60,60,{round:true})],e=O.duplicateObject(rand,rand[0],50,2500,1800,v=>v);assert.equal(e.x,2390);assert.equal(e.y,1690);assert.equal(e.round,true);
  const voll=Array.from({length:200},(_,i)=>obj('x'+i,'',0,0,20,20));assert.throws(()=>O.duplicateObject(voll,voll[0],50,2500,1800,v=>v),/Höchstens 200/);
});
check('Treffer: Objekte vor Wänden und Räumen; Rund nur in der Ellipse',()=>{
  const s=skizze();s.walls=[{id:'w1',x1:200,y1:275,x2:500,y2:275}];
  assert.deepEqual(S.hit(s,{x:300,y:275}),{type:'object',id:'o1'});assert.deepEqual(S.hit(s,{x:700,y:500}),{type:'room',id:'r1'});
  assert.deepEqual(S.hit(s,{x:860,y:660}),{type:'object',id:'o2'});assert.deepEqual(S.hit(s,{x:803,y:603}),{type:'room',id:'r1'},'Ecke außerhalb des Kreises');
  assert.deepEqual(T.traceHit(spur(),{x:160,y:130},5),{type:'object',id:'o1'});
});
check('Einrasten: Objekte sind nie Kanten für Räume und Wände',()=>{
  const s={width:2500,height:1800,rooms:[],walls:[],openings:[],texts:[],objects:[obj('o1','Schaltschrank',333,333,77,77)]};
  assert.deepEqual(S.edges(s),{xs:[],ys:[]});assert.deepEqual(S.segments(s),[]);
  const w=S.wallFrom(s,{x:100,y:340},{x:328,y:340});assert.equal(w.x2,330,'Raster, nicht Objektkante 333');
  const t={rooms:[],walls:[],openings:[],objects:[obj('o1','Kasten',333,333,77,77)]};
  assert.deepEqual(T.traceEdges(t),{xs:[],ys:[]});assert.deepEqual(T.traceSegments(t),[]);assert.equal(T.snapTracePoint(t,{x:331,y:340},12).an,'frei');
});
check('Beschriftung: einzeilig, gekürzt mit „…“, hochkant senkrecht, leerer Name ohne Text',()=>{
  assert.deepEqual(O.objectLabel(obj('a','Schaltschrank',0,0,400,60),20,10),{text:'Schaltschrank',vertical:false});
  assert.deepEqual(O.objectLabel(obj('a','Notstromaggregat',0,0,100,60),20,10),{text:'Notstrom…',vertical:false});
  assert.deepEqual(O.objectLabel(obj('a','Kabeltrasse',0,0,30,600),20,10),{text:'Kabeltrasse',vertical:true});
  assert.equal(O.objectLabel(obj('a','Tank',0,0,20,20),20,10).text,'');
  const f=O.objectFit(obj('a','Notstromaggregat 1',0,0,300,150));assert.equal(f.text,'Notstromaggregat 1');assert.ok(f.size<30&&f.size>=12,'kleiner statt gekürzt');
  assert.equal(O.objectFit(obj('a','Tank',0,0,120,120,{round:true})).text,'Tank');assert.equal(O.objectFit(obj('a','Schaltschrank 2',0,0,60,200)).vertical,true);
  assert.equal(O.objectFit(obj('a','Lüftungskanal Abluft Halle Nord',0,0,200,40)).text.endsWith('…'),true,'zu lang: gekürzt');assert.equal(O.objectLabel(obj('a','  ',0,0,400,400),20,10).text,'');
});
check('Namensliste: Projekt, Browser, danach Startnamen; doppelte einmal; Startnamen vollständig',()=>{
  assert.deepEqual(O.START_NAMEN,['Notstromaggregat','Schaltschrank','Lüftungskanal','Kabeltrasse','Maschine','Regal','Tank','Trafo','USV/Batterie','Serverschrank','Lüftungsgerät']);
  const v=O.objektnamenVorschlaege(['Aggregat A','Tank',' '],['Kälteanlage','Aggregat A']);
  assert.deepEqual(v.slice(0,4),['Aggregat A','Tank','Kälteanlage','Notstromaggregat']);assert.equal(v.filter(x=>x==='Tank').length,1);assert.equal(v.length,3+O.START_NAMEN.length-1);
  assert.deepEqual(O.objektnamenVorschlaege([],[]),O.START_NAMEN);
});
check('Keine Maße an Objekten: das Modul kennt weder Meter noch m²',()=>{
  const src=readFileSync(new URL('../src/objekte.ts',import.meta.url),'utf8');assert.doesNotMatch(src,/m²|meters\(|calibration/);
});
check('Skizze zeichnet Objekte: nach den Raumflächen, vor den Wänden; ohne Objekte Planbild unverändert',()=>{
  const s=skizze();s.walls=[{id:'w1',x1:0,y1:50,x2:500,y2:50}];const svg=S.sketchSVG(s);
  assert.match(svg,/>Notstromaggregat 1</);assert.match(svg,/<ellipse cx="860" cy="660" rx="60" ry="60"/);
  const i=svg.indexOf('Notstromaggregat 1'),fl=svg.indexOf('fill="#ffffff"/>'),w=svg.indexOf('stroke-width="12"');assert.ok(fl<i&&i<w,'Reihenfolge');
  const ohne=skizze();delete ohne.objects;ohne.walls=s.walls;assert.equal(S.sketchSVG({...ohne,objects:[]}),S.sketchSVG(ohne));assert.doesNotMatch(S.sketchSVG(ohne),/ellipse|#e6e6e6/);
  assert.doesNotMatch(svg,/m²<\/text><text[^>]*>Notstrom/,'kein Maß am Objekt');
  const esc=S.sketchSVG({...skizze(),objects:[obj('x','<Tank & Co>',100,100,600,100)]});assert.match(esc,/&lt;Tank &amp; Co&gt;/);
});
check('Review: Zuschnitt bis 0,01 in ein Objekt nach Größe am Griff – die gespeicherte Nachzeichnung öffnet weiter',()=>{
  const pl={name:'x.png',width:1234.5678,height:800,data:'',vector:false},min=O.minObjectTrace(pl),id=v=>v,r=v=>Math.round(v*100)/100;
  const o=obj('t','Kabeltrasse',100,300,200,40);O.resizeObject(o,200,min-5,pl.width,pl.height,min,id,id,r);assert.ok(o.h>=min-1e-9,`Griff rundet nie unter die Mindestgröße (${o.h} ≥ ${min})`);
  const p=createProject(pl);p.plan.trace={rooms:[],walls:[],openings:[],objects:[o]};p.version=9;
  cropProject(p,{x:0,y:300.008,width:pl.width,height:500-0.008});
  assert.equal(T.validateTrace(JSON.parse(JSON.stringify(p.plan.trace)),p.plan,true).objects.length,1,'Datei öffnet');
});
check('Review: schmales Objekt an einer Wand lässt sich in der Skizze aufziehen (Kanten rasten nicht beide an dieselbe Wand)',()=>{
  const s={width:2500,height:1800,rooms:[{id:'r',name:'A',x:100,y:100,w:1200,h:800}],walls:[],openings:[],texts:[]},e=S.edges(s);
  const o=O.objectFrom({x:102,y:300},{x:124,y:700},s.width,s.height,20,false,v=>S.snapTo(v,e.xs),v=>S.snapTo(v,e.ys),v=>v,S.snap);
  assert.ok(o,'nicht „zu klein“');assert.equal(o.x,100,'an der Wand');assert.equal(o.w,20);
  const r=O.objectFrom({x:1276,y:300},{x:1298,y:700},s.width,s.height,20,false,v=>S.snapTo(v,e.xs),v=>S.snapTo(v,e.ys),v=>v,S.snap);
  assert.ok(r);assert.equal(r.x+r.w,1300,'rechte Wand');assert.equal(r.w,20);
  assert.equal(O.objectFrom({x:102,y:300},{x:115,y:700},s.width,s.height,20,false,v=>S.snapTo(v,e.xs),v=>S.snapTo(v,e.ys),v=>v,S.snap),null,'wirklich zu schmal bleibt zu klein');
});
