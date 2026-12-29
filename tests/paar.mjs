// Doppelschild (ab 2.15.0), Rechnung: PAK- und Chloridprobe derselben Stelle – Paare aus LabelKit, verbinden/lösen, Projektdatei, Schilder. Node, synthetische Daten.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const P=await import('../src/paar.ts'),W=await import('../src/weiter.ts'),L=await import('../src/labelkit.ts'),I=await import('../src/import.ts'),M=await import('../src/model.ts'),S=await import('../src/labels.ts'),V=await import('../src/lab-provenance.ts'),Z=await import('../src/probenliste.ts');
// Ersatz für das Bild im Browser (die Prüfung der Projektdatei lädt den Grundriss)
globalThis.Image=class{naturalWidth=1200;naturalHeight=800;width=1200;height=800;set src(_){queueMicrotask(()=>this.onload?.());}decode(){return Promise.resolve();}};
let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('OK Doppelschild: '+name);};
const wisch=(id,nr,z2,z3='Decke',z4='Untersicht',mehr={})=>({id,_nr:nr,z2,z3,z4,cm2:600,matrix:'Wischprobe',datum:'2026-10-20',...mehr});
const datei=(proben,chlorid)=>JSON.stringify({version:'5.18.0',projekt:{nr:''},proben,chloridProben:chlorid});
const paare=(proben,chlorid)=>Object.fromEntries(L.labelkitReport(datei(proben,chlorid),'x_Daten.json',null,()=>true).rows.filter(r=>r.paar).map(r=>[r.label,r.paar]));
const plan={name:'EG',width:1200,height:800,data:'data:image/png;base64,AA==',vector:false};
const punkt=(id,label,typ,x,y,mehr={})=>({id,kind:'sample',label,note:'',x,y,lx:x,ly:y,typ,lab:{ref:'Probe '+label.slice(1),art:typ,desc:''},...(typ==='Chlorid'?{shape:'square'}:{}),...mehr});
const projekt=(markers,mehr={})=>({format:'probenplan',version:4,report:'',date:'',plan:{...plan},markers,nextSample:9,nextFire:1,pending:[],labReports:[],...mehr});

await ok('LabelKit: übertragene Chloridprobe („PAK → Chlorid“) gehört zu ihrer PAK-Probe',()=>{
  assert.deepEqual(paare([wisch(11,1,'EG Küche'),wisch(12,2,'EG Küche')],[wisch(21,3,'EG Küche','Decke','Untersicht',{sourcePakId:12,cm2:140})]),{P3:'P2'},'der Verweis entscheidet, auch wenn die Bezeichnung zweimal vorkommt');
});
await ok('LabelKit: ohne Verweis zählt dieselbe Bezeichnung – nur, wenn sie eindeutig ist',()=>{
  assert.deepEqual(paare([wisch(11,1,'EG Küche'),wisch(12,2,'EG Flur')],[wisch(21,3,'EG  küche','decke','Untersicht',{cm2:140})]),{P3:'P1'});
  assert.deepEqual(paare([wisch(11,1,'EG Küche'),wisch(12,2,'EG Küche')],[wisch(21,3,'EG Küche')]),{},'zweimal PAK: nicht raten');
  assert.deepEqual(paare([wisch(11,1,'EG Küche')],[wisch(21,3,'EG Küche','Wand','Ansicht')]),{},'andere Stelle');
  assert.deepEqual(paare([wisch(11,1,'','')],[wisch(21,3,'','')]),{},'ohne Bezeichnung kein Paar');
});
await ok('LabelKit: Eindeutig heißt eindeutig in der ganzen Probenliste – ein verknüpftes Paar macht die übrigen gleichnamigen nicht eindeutig',()=>{
  const pak=[wisch(11,1,'EG Küche'),wisch(12,2,'EG Küche')];
  assert.deepEqual(paare(pak,[wisch(21,4,'EG Küche','Decke','Untersicht',{sourcePakId:11}),wisch(22,5,'EG Küche')]),{P4:'P1'},'P2 und P5 können an verschiedenen Stellen der Decke liegen');
  assert.deepEqual(paare(pak,[wisch(21,4,'EG Küche','Decke','Untersicht',{sourcePakId:11}),wisch(22,5,'EG Küche','Decke','Untersicht',{sourcePakId:12})]),{P4:'P1',P5:'P2'},'beide verknüpft: zwei Paare');
  assert.deepEqual(paare([pak[0]],[wisch(21,4,'EG Küche','Decke','Untersicht',{sourcePakId:11}),wisch(22,5,'EG Küche')]),{P4:'P1'});
});
await ok('LabelKit: Verweis auf eine inzwischen umbenannte Probe ergibt kein Paar; gleiche Kennungen allein auch nicht',()=>{
  assert.deepEqual(paare([wisch(11,1,'EG Küche')],[wisch(21,3,'EG Bad','Decke','Untersicht',{sourcePakId:11})]),{});
  assert.deepEqual(paare([wisch(1,1,'EG Küche')],[wisch(1,3,'EG Bad')]),{});
});
await ok('Nur PAK mit Chlorid wird verbunden; der feste Punkt behält seine Stelle, ein dritter kommt nicht dazu',()=>{
  const a=punkt('a','P1','PAK',100,100),c=punkt('c','P4','Chlorid',300,300),b=punkt('b','P2','PAK',500,500),d=punkt('d','P5','Chlorid',600,600),list=[a,b,c,d];
  assert.equal(P.verbinden(list,a,b),false);assert.equal(P.verbinden(list,c,a),true);
  assert.deepEqual([a.x,a.y,c.x,c.y,c.paar],[300,300,300,300,'a']);assert.equal(P.partner(list,a),c);assert.equal(P.partner(list,c),a);
  assert.equal(P.verbinden(list,a,d),false);assert.equal(P.verbinden(list,b,c),false);
  a.x=50;a.lx=80;P.angleichen(list,a);assert.deepEqual([c.x,c.lx],[50,80],'gemeinsam verschoben');
  assert.equal(P.trennen(list,c,40,1200),true);assert.deepEqual([a.x,c.x,c.lx,c.paar],[50,90,90,undefined]);assert.equal(P.partner(list,a),undefined);
});
await ok('Vorschlag „Zusammenlegen“: gleiche Bezeichnung ohne die cm²; ohne Bezeichnung keiner',()=>{
  const a=punkt('a','P1','PAK',1,1,{raum:'EG Küche',lab:{ref:'1',art:'PAK',desc:'Decke, Untersicht, 600 cm²'}}),c=punkt('c','P4','Chlorid',9,9,{raum:'EG Küche',lab:{ref:'4',art:'Chlorid',desc:'Decke, Untersicht, 140 cm²'}});
  assert.equal(P.kandidat([a,c],a),c);assert.equal(P.kandidat([a,c],c),a);
  assert.equal(P.kandidat([punkt('x','P1','PAK',1,1),punkt('y','P4','Chlorid',1,1)],punkt('x','P1','PAK',1,1)),undefined);
});
await ok('Offene Proben: Paar zählt als eine Station, Hinweis nennt beide ohne cm²',()=>{
  const r=(label,typ,desc,mehr={})=>({label,ref:label,typ,art:typ,desc,raum:'EG Küche',...mehr}),list=[r('P1','PAK','Decke, 600 cm²'),r('P2','PAK','Boden'),r('P4','Chlorid','Decke, 140 cm²',{paar:'P1'})];
  assert.equal(P.offenerPartner(list,list[0]),list[2]);assert.equal(P.offenerPartner(list,list[2]),list[0]);assert.equal(P.offenerPartner(list,list[1]),undefined);
  assert.equal(W.naechste(list,'P1'),'P2');assert.match(W.jetztText(list[2],list[0]),/^P1 \+ P4 · EG Küche/);assert.doesNotMatch(W.jetztText(list[0],list[2]),/cm²/);assert.match(W.jetztText(list[0]),/600 cm²/);
  assert.equal(W.naechste([list[0],list[2]],'P4'),null);
});
await ok('Projektdatei: Verweis bleibt erhalten, ungültige fallen still weg, ältere Dateien unverändert',async()=>{
  const pruefe=async(m,mehr)=>I.validateProject(JSON.parse(JSON.stringify(projekt(m,mehr)))),lauf=async m=>(await pruefe(m)).markers;
  assert.equal((await lauf([punkt('a','P1','PAK',5,5),punkt('c','P4','Chlorid',5,5,{paar:'a'})]))[1].paar,'a');
  assert.equal('paar' in (await lauf([punkt('a','P1','PAK',5,5),punkt('c','P4','Chlorid',9,5,{paar:'a'})]))[1],false,'andere Stelle');
  for(const paar of ['weg',7,'<b>',null])assert.equal('paar' in (await lauf([punkt('a','P1','PAK',5,5),punkt('c','P4','Chlorid',5,5,{paar})]))[1],false);
  assert.equal('paar' in (await lauf([punkt('a','P1','PAK',5,5),punkt('c','P4','Asbest',5,5,{paar:'a'})]))[1],false);
  const offen=(await pruefe([],{pending:[{label:'P4',ref:'4',art:'Chlorid',desc:'',paar:'P1'},{label:'P5',ref:'5',art:'Chlorid',desc:'',paar:'<x>'}]})).pending;
  assert.equal(offen[0].paar,'P1');assert.equal('paar' in offen[1],false);
});
await ok('Einlesen: Paar kommt zu den offenen Proben, neue LabelKit-Fassung ohne Paar löst es wieder',()=>{
  const bericht=(p,c)=>L.labelkitReport(datei(p,c),'x_Daten.json',null,()=>true);
  const q=V.applyLabImport(projekt([]),bericht([wisch(11,1,'EG Küche')],[wisch(21,2,'EG Küche')]),new Map());
  assert.equal(q.pending.find(r=>r.label==='P2').paar,'P1');
  const neu=bericht([wisch(11,1,'EG Küche')],[wisch(21,2,'EG Bad')]),z=V.applyLabImport(q,neu,new Map(neu.rows.map(r=>[r,'update'])));
  assert.equal(z.pending.length,2);assert.equal(z.pending.find(r=>r.label==='P2').paar,undefined);
});
await ok('Zurück in die Liste: beide merken sich ihr Gegenstück',()=>{
  const a=punkt('a','P1','PAK',5,5),c=punkt('c','P4','Chlorid',5,5,{paar:'a'}),p=projekt([a,c]);
  Z.zurueckZuOffen(p,'a');assert.equal(p.pending[0].label,'P1');assert.equal(p.pending[0].paar,'P4');
  assert.equal(P.gesetzterPartner(p.markers,p.pending[0])?.id,'c','kann wieder an denselben Punkt');
});
const schild=(p,label)=>S.labeled(p).markers.find(m=>m.label===label);
await ok('Schilder sitzen Kante an Kante auf der Probenstelle, mit nur einem weißen Rand und einem Balken',()=>{
  const p=projekt([punkt('a','P1','PAK',600,400,{surface:'ceiling'}),punkt('c','P4','Chlorid',600,400,{paar:'a',surface:'ceiling'})]),r=M.markerSize(p),a=schild(p,'P1'),c=schild(p,'P4');
  const svgA=S.shownSVG(p,a),svgC=S.shownSVG(p,c),rx=+svgA.match(/<ellipse cx="[^"]+" cy="[^"]+" rx="([\d.]+)"/)[1],[,x]=svgC.match(/<rect x="([\d.]+)" y="[^"]+" width="[^"]+" height="[^"]+" rx="[\d.]+"\/>/);
  assert.ok(Math.abs(a.lx+rx-+x)<.01,'Kreis endet, wo das Quadrat beginnt');assert.ok(a.lx<600&&c.lx>600);assert.ok(c.lx-a.lx<r*3);
  assert.equal((svgA+svgC).match(/fill-opacity=".85"/g).length,1);assert.equal((svgA+svgC).match(/pointer-events="none"\/>/g).length,2,'Rand und ein gemeinsamer Balken');
  assert.deepEqual(p.markers.map(m=>[m.x,m.lx]),[[600,600],[600,600]],'gespeicherte Stelle bleibt');
  // herausgezoomt größer gezeichnet: weiterhin ohne Überlappung
  const g=S.shownSVG(p,a,false,r*3),h=S.shownSVG(p,c,false,r*3),e=[...g.matchAll(/<ellipse cx="([\d.]+)" cy="[^"]+" rx="([\d.]+)" ry="[\d.]+"\/>/g)].at(-1),q=[...h.matchAll(/<rect x="([\d.]+)" y="[^"]+" width="[^"]+" height="[^"]+" rx="[\d.]+"\/>/g)].at(-1);
  assert.ok(Math.abs(+e[1]+ +e[2]-+q[1])<.01);
});
await ok('Verschiedene Oberflächenarten: jeder Balken am eigenen Schild',()=>{
  const p=projekt([punkt('a','P1','PAK',600,400,{surface:'ceiling'}),punkt('c','P4','Chlorid',600,400,{paar:'a',surface:'wall'})]);
  assert.equal(['P1','P4'].map(l=>S.shownSVG(p,schild(p,l))).join('').match(/pointer-events="none"\/>/g).length,3);
});
await ok('Von Hand versetzt: eine Hinweislinie für beide; auch ohne Schild-Automatik nebeneinander',()=>{
  const p=projekt([punkt('a','P1','PAK',600,400,{lx:700,ly:300}),punkt('c','P4','Chlorid',600,400,{lx:700,ly:300,paar:'a'})]);p.plan.autoLabels=false;
  const a=S.shownSVG(p,schild(p,'P1')),c=S.shownSVG(p,schild(p,'P4'));
  assert.match(a,/<path d="M600 400 L/);assert.doesNotMatch(c,/<path/);assert.match(c,/data-drag="label"/);assert.ok(schild(p,'P1').lx<700&&schild(p,'P4').lx>700);
});
await ok('Planblatt und Anlage rechnen zweimal: das Doppelschild bleibt dabei zusammen',()=>{
  const p=projekt([punkt('a','P1','PAK',600,400),punkt('c','P4','Chlorid',600,400,{paar:'a'}),punkt('b','P2','PAK',630,400)]),ein=S.labeled(p),zwei=S.labeled(structuredClone(ein));
  assert.deepEqual(zwei.markers.map(m=>[m.label,m.x,m.y,m.lx,m.ly]),ein.markers.map(m=>[m.label,m.x,m.y,m.lx,m.ly]));
});
await ok('Ein anderes Schild weicht dem ganzen Doppelschild aus',()=>{
  const p=projekt([punkt('a','P1','PAK',600,400),punkt('c','P4','Chlorid',600,400,{paar:'a'}),punkt('b','P2','PAK',630,400)]),r=M.markerSize(p),b=schild(p,'P2'),c=schild(p,'P4');
  assert.ok(Math.abs(b.lx-c.lx)>r*1.9||Math.abs(b.ly-c.ly)>r*1.9);
});
console.log(`Doppelschild-Rechnung: ${n} Prüfungen bestanden.`);
