// Node 24: echte TypeScript-Parser samt lokalen Abhängigkeiten, ohne DOM oder Nutzerdaten.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
// „_Ergebnisse.json“ aus ResultKit lesen und als Laborbericht in die gewohnte Übernahme geben. Synthetische Daten.
const {liesErgebnisse,berichtAlsReport,standKennung,planHinterResultKit,hinterText,einfaerbbar,einfaerbenText,faerbtPunkt,zurueckgenommen,zurueckText,werteEntfernen}=await import('../src/ergebnisse.ts');
const {applyLabImport}=await import('../src/lab-provenance.ts');
const {createProject}=await import('../src/model.ts');
const {labErgebnisse,labRows}=await import('./lab-fixtures.mjs');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK ResultKit-Übergabe: '+name);};
ok('gültige Datei: Berichte, Proben, Werte ohne BG; Herkunft bleibt',()=>{
 const e=liesErgebnisse(labErgebnisse(labRows.slice(0,3),{vorlaeufig:true}));
 assert.equal(e.berichte.length,1);const b=e.berichte[0];assert.equal(b.vorlaeufig,true);assert.deepEqual(b.sources,{xml:'AR-999.xml'});
 assert.deepEqual(b.proben[0].werte,[{p:'Synthetischer Parameter',r:'< 0,50',u:'µg/m²'}]);
 const r=berichtAlsReport(b);assert.equal(r.bericht,'AR-999-2099-000001-01');assert.equal(r.vorlaeufig,true);assert.equal(r.rows.length,3);assert.equal(r.quelle,'AR-999.xml');
});
ok('fremde, neuere oder kaputte Dateien werden abgewiesen',()=>{
 assert.throws(()=>liesErgebnisse('{'),/keine gültige JSON/);
 assert.throws(()=>liesErgebnisse('{"format":"x"}'),/nicht aus ResultKit/);
 assert.throws(()=>liesErgebnisse(JSON.stringify({...JSON.parse(labErgebnisse()),version:2})),/PlanKit aktualisieren/);
});
ok('fehlende P-Nummer wird aus der Probenreferenz gebildet; Übernahme legt eigene Herkunft an',()=>{
 const roh=JSON.parse(labErgebnisse(labRows.slice(0,2)));roh.berichte[0].proben[1].label='';
 const r=berichtAlsReport(liesErgebnisse(JSON.stringify(roh)).berichte[0]);assert.deepEqual(r.rows.map(x=>x.label),['P1','P2']);
 const p=applyLabImport(createProject({kind:'image',name:'Plan',width:100,height:100,src:'data:,'}),r,new Map());
 assert.equal(p.labReports.length,1);assert.equal(p.pending.length,2);assert.equal(p.pending[0].reportId,p.labReports[0].id);assert.equal(p.labReports[0].bericht,'AR-999-2099-000001-01');
});
ok('Oberflächenart und Raum aus ResultKit (an der Probe oder aus dem Laborauftrag) – Aktualisieren füllt leere Marker',()=>{
 const roh=JSON.parse(labErgebnisse(labRows.slice(0,3)));const pr=roh.berichte[0].proben;
 pr[0].surface='ceiling';pr[0].raum='EG Küche';pr[1].surface='quatsch';
 roh.auftrag={quelle:'x_Daten.json',proben:[{label:'P2',ref:'Probe 2',desc:'',surface:'wall',raum:'OG Bad'},{label:'P3',ref:'Probe 3',desc:'',surface:'floor'}]};
 const b=liesErgebnisse(JSON.stringify(roh)).berichte[0];
 assert.deepEqual(b.proben.map(p=>[p.label,p.surface,p.raum]),[['P1','ceiling','EG Küche'],['P2','wall','OG Bad'],['P3','floor',undefined]]);
 const plan={format:'probenplan',version:4,plan:{name:'x',width:100,height:100,data:''},markers:[{id:'m1',kind:'sample',label:'P1',note:'',x:1,y:1,lx:1,ly:1}],nextSample:4,nextFire:1,report:'',date:''};
 const r=berichtAlsReport(b),p=applyLabImport(plan,r,new Map([[r.rows[0],'update']]));
 assert.equal(p.markers[0].surface,'ceiling');assert.equal(p.markers[0].raum,'EG Küche');assert.equal(p.pending.find(x=>x.label==='P2').surface,'wall');
});
// Review 1.38.0: „Aktualisieren“ ergänzt Labordaten und Messwerte, statt sie zu ersetzen.
{const {labelkitReport}=await import('../src/labelkit.ts');const {valueOf}=await import('../src/results.ts');
 const SUM='Summe 16 EPA-PAK exkl. BG',CL='Chlorid',bericht=(id,nr,werte,o={})=>({id,bericht:nr,labor:'Testlabor',auftragsreferenz:'99.9001',sources:{xml:`${nr}.xml`},...o,proben:[{label:'P1',ref:'Probe 1',desc:'EG Küche Decke',labNr:`${nr}-1`,werte}]});
 const datei=bs=>liesErgebnisse(JSON.stringify({format:'spektron-ergebnisse',version:1,projekt:'99.9001',uebernommen:'2099-01-01T00:00:00Z',vollstaendig:true,stand:'',offen:[],berichte:bs})).berichte;
 const leer=()=>({format:'probenplan',version:4,plan:{name:'x',width:100,height:100,data:''},markers:[],nextSample:1,nextFire:1,report:'99.9001',date:''});
 const marker=lab=>({id:'m1',kind:'sample',label:'P1',note:'',x:1,y:1,lx:1,ly:1,lab});
 const update=(p,r)=>applyLabImport(p,r,new Map(r.rows.map(x=>[x,'update'])));
 const imp=b=>berichtAlsReport(b),first=b=>applyLabImport(leer(),imp(b),new Map());
 const place=p=>{const {label,typ,shape,surface,raum,...lab}=p.pending[0];return {...p,markers:[marker(lab)],pending:[]};};
 ok('A: erneuter LabelKit-Import mit „Aktualisieren“ behält Messwerte, Labornummer und Bericht',()=>{
  const [b]=datei([bericht('b1','AR-1',[{p:SUM,r:'120',u:'µg/m²'}])]);const p=place(first(b)),id=p.markers[0].lab.reportId;
  const lk=labelkitReport(JSON.stringify({projekt:{nr:'99.9001'},proben:[{_nr:1,matrix:'Wischprobe',z2:'EG Küche',z4:'Decke',cm2:100}]}),'99.9001_Daten.json','99.9001 Musterort');
  const q=update(p,lk),lab=q.markers[0].lab;
  assert.deepEqual(valueOf(q.markers[0],SUM),{p:SUM,r:'120',u:'µg/m²'});assert.equal(lab.labNr,'AR-1-1');assert.equal(lab.bericht,'AR-1');assert.equal(lab.reportId,id);
  assert.match(lab.desc,/100 cm²/,'Beschreibung aus LabelKit wird übernommen');assert.equal(q.markers[0].note,lab.desc);
  // dasselbe für eine noch nicht platzierte Probe
  const o=update(first(b),lk);assert.deepEqual(o.pending[0].werte,[{p:SUM,r:'120',u:'µg/m²'}]);assert.equal(o.pending[0].bericht,'AR-1');assert.equal(o.pending[0].reportId,o.labReports[0].id);assert.equal(o.pending[0].typ,'PAK');
 });
 ok('B: eine Probe in zwei verschiedenen Prüfberichten – Werte und Herkunft des neuen Berichts, keine fremde Quelle',()=>{
  const [b1,b2]=datei([bericht('b1','AR-1',[{p:SUM,r:'120',u:'µg/m²'}]),bericht('b2','AR-2',[{p:CL,r:'7,5',u:'µg/cm²'}])]);
  const q=update(place(first(b1)),imp(b2));assert.equal(valueOf(q.markers[0],SUM),undefined,'AR-1-Wert nicht unter der Herkunft AR-2');assert.deepEqual(valueOf(q.markers[0],CL),{p:CL,r:'7,5',u:'µg/cm²'});
  assert.equal(q.markers[0].lab.reportId,q.labReports[1].id);assert.equal(q.markers[0].lab.bericht,'AR-2');
  const o=update(first(b1),imp(b2));assert.deepEqual(o.pending[0].werte.map(w=>w.p),[CL]);
 });
 ok('vorläufig → endgültig: der endgültige Bericht ersetzt dieselben Parameter, Herkunft wird endgültig',()=>{
  const [v,e]=datei([bericht('v','AR-3',[{p:SUM,r:'120',u:'µg/m²'},{p:'Benzo[a]pyren',r:'9',u:'µg/m²'}],{vorlaeufig:true}),bericht('e','AR-3',[{p:SUM,r:'95',u:'µg/m²'},{p:'Benzo[a]pyren',r:'8',u:'µg/m²'}])]);
  const q=update(place(first(v)),imp(e));assert.deepEqual(q.markers[0].lab.werte,[{p:SUM,r:'95',u:'µg/m²'},{p:'Benzo[a]pyren',r:'8',u:'µg/m²'}]);
  assert.equal(q.markers[0].lab.reportId,q.labReports[1].id);assert.equal(q.labReports[1].vorlaeufig,undefined);
 });
}
ok('Plan hinter ResultKit: ersetzter Bericht, neuer Bericht, gleiche Nummer endgültig; Plan ohne Laborwerte meldet nichts',()=>{
 const o=(bericht,vorlaeufig)=>({id:bericht+(vorlaeufig?'v':''),bericht,labor:'Eurofins',auftragsreferenz:'',sources:{},...(vorlaeufig?{vorlaeufig:true}:{})});
 const datei=(berichte,ersetzt=[])=>{const roh=JSON.parse(labErgebnisse(labRows.slice(0,1)));const b0=roh.berichte[0];
  roh.berichte=berichte.map(([bericht,vorl],i)=>({...b0,id:'b'+i,bericht,...(vorl?{vorlaeufig:true}:{vorlaeufig:undefined})}));roh.ersetzt=ersetzt;return liesErgebnisse(JSON.stringify(roh));};
 // vorläufig AR-1-01 im Plan, ResultKit: ersetzt durch AR-1-02
 let e=datei([['AR-1-02']],[{bericht:'AR-1-01',durch:['AR-1-02']}]);assert.deepEqual(e.ersetzt,[{bericht:'AR-1-01',durch:['AR-1-02']}]);
 let h=planHinterResultKit([o('AR-1-01',true)],[o('AR-1-01',true)],e);
 assert.deepEqual(h,{ersetzt:[{alt:'AR-1-01 (vorläufig)',neu:['AR-1-02']}],neu:[]},'AR-1-02 nicht zusätzlich als „neu“');
 assert.match(hinterText(h),/^Neuerer Laborstand in ResultKit: AR-1-01 \(vorläufig\) ist in ResultKit ersetzt durch AR-1-02\. Im Plan stehen noch die alten Werte\./);
 // gleiche Nummer, inzwischen endgültig
 h=planHinterResultKit([o('AR-2',true)],[o('AR-2',true)],datei([['AR-2']]));assert.deepEqual(h.ersetzt,[{alt:'AR-2 (vorläufig)',neu:['AR-2']}]);assert.deepEqual(h.neu,[]);
 // neuer Bericht (z. B. Chlorid nachgeliefert), Plan kennt ihn nicht
 h=planHinterResultKit([o('AR-3')],[o('AR-3')],datei([['AR-3'],['AR-4']]));assert.deepEqual(h,{ersetzt:[],neu:['AR-4']});assert.match(hinterText(h),/Prüfbericht AR-4 ist in ResultKit übernommen, aber noch nicht im Plan/);
 // auf dem Stand / Plan ohne Werte aus Prüfberichten / bewusst nicht mehr verwendet, aber bekannt
 assert.equal(hinterText(planHinterResultKit([o('AR-3')],[o('AR-3')],datei([['AR-3']]))),'');
 assert.equal(hinterText(planHinterResultKit([],[],datei([['AR-3']]))),'','nur LabelKit-Proben: kein Hinweis');
 const labelkit={id:'lk',bericht:'',labor:'LabelKit (Probenerfassung)',auftragsreferenz:'26.0601',sources:{}};
 assert.equal(hinterText(planHinterResultKit([labelkit],[labelkit],datei([['AR-3']]))),'','Probenerfassung aus LabelKit (ohne Berichtsnummer) zählt nicht als Laborwert');
 assert.equal(hinterText(planHinterResultKit([o('AR-3')],[o('AR-3'),o('AR-4')],datei([['AR-3'],['AR-4']]))),'');
 // vorläufiger Bericht gilt in ResultKit noch (nur teilweise ersetzt): kein Hinweis für ihn
 assert.deepEqual(planHinterResultKit([o('AR-5',true)],[o('AR-5',true),o('AR-6')],datei([['AR-5',true],['AR-6']],[{bericht:'AR-5',durch:['AR-6']}])).ersetzt,[]);
});
ok('2.18.0: In ResultKit zurückgenommen – nur diese Werte weg, Punkte bleiben, erneute Übernahme wird wieder angeboten',()=>{
 const o=(id,bericht,vorlaeufig)=>({id,bericht,labor:'Eurofins',auftragsreferenz:'',sources:{},...(vorlaeufig?{vorlaeufig:true}:{})}),werte=[{p:'Chlorid',r:'7',u:'µg/cm²'}];
 const lab=(reportId,bericht)=>({ref:'R',desc:'Küche, Wand',art:'Wischprobe',datum:'2026-10-08',labNr:'L-1',bericht,reportId,werte});
 const punkt=(label,l)=>({id:label,kind:'sample',label,note:'Küche, Wand',x:1,y:1,lx:1,ly:1,...(l?{lab:l}:{})});
 const plan=()=>({markers:[punkt('P1',lab('a','AR-91')),punkt('P2',lab('b','AR-92')),punkt('P3')],sheets:[{},{markers:[punkt('P10',lab('a2','AR-91'))]}],active:0,pending:[{label:'P4',...lab('a','AR-91')}],
  labReports:[o('lk',''),o('a','AR-91'),o('a2','AR-91'),o('b','AR-92')]});
 const datei=(berichte,ersetzt)=>{const roh=JSON.parse(labErgebnisse(labRows.slice(0,1)));const b0=roh.berichte[0];roh.berichte=berichte.map((bericht,i)=>({...b0,id:'b'+i,bericht}));roh.ersetzt=ersetzt;return liesErgebnisse(JSON.stringify(roh));};
 const p=plan(),e=datei([],[{bericht:'AR-91',durch:[]}]),z=zurueckgenommen(p,e);
 assert.deepEqual([z.berichte,z.proben],[['AR-91'],['P1','P4','P10']]);
 assert.equal(zurueckText(z),'Prüfbericht AR-91 ist in ResultKit zurückgenommen. Im Plan stehen noch 3 Proben mit den alten Werten.');
 const vorher=structuredClone(p);werteEntfernen(p,z);
 const nackt={ref:'R',desc:'Küche, Wand',art:'Wischprobe',datum:'2026-10-08'};
 assert.deepEqual(p.markers[0],{...vorher.markers[0],lab:nackt});assert.deepEqual(p.sheets[1].markers[0].lab,nackt);assert.deepEqual(p.pending,[{label:'P4',...nackt}]);
 assert.deepEqual(p.markers.slice(1),vorher.markers.slice(1),'anderer Bericht und Punkt ohne Labor unverändert');assert.deepEqual(p.labReports.map(r=>r.id),['lk','b']);
 assert.equal(zurueckText(zurueckgenommen(p,e)),'','danach kein Hinweis mehr');
 // später wieder übernommen: P1 lässt sich wieder einfärben
 const wieder=datei(['AR-91'],[]);wieder.berichte[0].proben[0].desc='Küche, Wand';assert.deepEqual(einfaerbbar(p,wieder).punkte,['P1']);
 // keine Rücknahme: mit Nachfolger, Bericht gilt noch, Nachfolger ohne Nummer
 for(const x of [datei(['AR-93'],[{bericht:'AR-91',durch:['AR-93']}]),datei(['AR-91'],[{bericht:'AR-91',durch:[]}]),datei([''],[{bericht:'AR-91',durch:[]}]),datei([],[])])assert.equal(zurueckText(zurueckgenommen(plan(),x)),'');
 // mehrere Berichte, einer vorläufig
 const q=plan();q.labReports[3].vorlaeufig=true;assert.match(zurueckText(zurueckgenommen(q,datei([],[{bericht:'AR-91',durch:[]},{bericht:'AR-92',durch:[]}]))),/^Prüfberichte AR-91, AR-92 \(vorläufig\) sind in ResultKit zurückgenommen\. Im Plan stehen noch 4 Proben/);
});
ok('Dateistand wie in ResultKit',()=>{assert.equal(standKennung([{name:'b.xml',size:1,t:2},{name:'a.pdf',size:3,t:4}]),'a.pdf|3|4\nb.xml|1|2');});
// 2.8.0: Plan schon gezeichnet (Punkte aus LabelKit, ohne Werte), Ergebnisse kommen später über ResultKits Übernahme.
{const W=[{p:'Chlorid',r:'7,2',u:'µg/cm²'}];
 const zeile=(n,o={})=>({label:`P${n}`,ref:`Probe ${n}`,desc:`EG Raum ${n}, Wand`,art:'Chlorid · Wischprobe',...o});
 const bericht=(nr,proben,o={})=>({id:nr,bericht:nr,labor:'Testlabor',auftragsreferenz:'99.9001',sources:{xml:`${nr}.xml`},...o,proben});
 const datei=bs=>liesErgebnisse(JSON.stringify({format:'spektron-ergebnisse',version:1,projekt:'99.9001',uebernommen:'2099-01-01T00:00:00Z',vollstaendig:true,stand:'',offen:[],berichte:bs}));
 const leer=()=>({format:'probenplan',version:4,plan:{name:'x',width:100,height:100,data:''},markers:[],nextSample:1,nextFire:1,report:'99.9001',date:''});
 // Plan wie nach „Proben übernehmen …“ aus LabelKit und Setzen aller Punkte
 const gezeichnet=(nrs,o={})=>{let p=leer();const r={rows:nrs.map(n=>zeile(n)),bericht:'',labor:'LabelKit (Probenerfassung)',auftragsreferenz:'99.9001',sources:{},quelle:'x_Daten.json',expected:nrs.length,herkunft:'labelkit',batch:''};
  p=applyLabImport(p,r,new Map());p.markers=p.pending.map((x,i)=>{const {label,typ,shape,surface,raum,...lab}=x;return {id:`m${i}`,kind:'sample',label,note:o[label]??x.desc,x:i,y:i,lx:i,ly:i,lab};});p.pending=[];return p;};
 ok('a: gesetzte Punkte ohne Werte + ResultKit hat Werte → „Ergebnisse sind da – 3 gesetzte Punkte …“',()=>{
  const p=gezeichnet([1,2,3]),e=datei([bericht('AR-1',[1,2,3].map(n=>zeile(n,{labNr:`L${n}`,werte:W})))]);
  assert.equal(planHinterResultKit([],p.labReports,e).neu.length,0,'die bisherige Leiste bleibt stumm');
  assert.equal(hinterText(planHinterResultKit(p.labReports,p.labReports,e)),'','LabelKit-Herkunft zählt weiter nicht');
  const f=einfaerbbar(p,e);assert.deepEqual(f,{punkte:['P1','P2','P3'],neu:[]});
  assert.equal(einfaerbenText(f),'Ergebnisse sind da – 3 gesetzte Punkte können jetzt eingefärbt werden.');
  assert.equal(einfaerbenText(einfaerbbar(gezeichnet([1]),datei([bericht('AR-1',[zeile(1,{werte:W})])]))),'Ergebnisse sind da – 1 gesetzter Punkt kann jetzt eingefärbt werden.');
  // nach der Übernahme kennt der Plan den Bericht → still
  const r=berichtAlsReport(e.berichte[0]),q=applyLabImport(p,r,new Map(r.rows.map(x=>[x,'update'])));
  assert.ok(q.markers.every(m=>m.lab.werte?.length));assert.deepEqual(einfaerbbar(q,e),{punkte:[],neu:[]});
 });
 ok('ohne Werte in ResultKit für die gesetzten Punkte bleibt es still (auch: nur Import, keine Übernahme in ResultKit)',()=>{
  const p=gezeichnet([1,2]);
  assert.deepEqual(einfaerbbar(p,datei([])),{punkte:[],neu:[]},'ResultKit hat noch nichts übernommen');
  assert.deepEqual(einfaerbbar(p,datei([bericht('AR-1',[zeile(1),zeile(2)])])),{punkte:[],neu:[]},'Bericht ohne Messwerte');
  assert.deepEqual(einfaerbbar(p,datei([bericht('AR-1',[zeile(7,{werte:W})])])),{punkte:[],neu:[]},'Werte nur für andere Proben');
  assert.equal(einfaerbenText({punkte:[],neu:['P7']}),'');
  // Punkt von Hand (ohne Labordaten) wird nie eingefärbt
  const hand=leer();hand.markers=[{id:'h',kind:'sample',label:'P1',note:'EG Raum 1, Wand',x:1,y:1,lx:1,ly:1}];
  assert.deepEqual(einfaerbbar(hand,datei([bericht('AR-1',[zeile(1,{werte:W})])])).punkte,[]);
 });
 ok('b: erste Übernahme aus LabelKit – Zeilen ohne Werte färben nie',()=>{
  const p=gezeichnet([1]);assert.equal(faerbtPunkt(p.markers[0],zeile(1)),false);
 });
 ok('c: gemischt – gesetzte Punkte und neue Proben im selben Bericht',()=>{
  const p=gezeichnet([1,2]),e=datei([bericht('AR-1',[1,2,3,4].map(n=>zeile(n,{werte:W})))]);
  const f=einfaerbbar(p,e);assert.deepEqual(f,{punkte:['P1','P2'],neu:['P3','P4']});
  assert.equal(einfaerbenText(f),'Ergebnisse sind da – 2 Punkte einfärben · 2 neue Proben setzen.');
  // schon offen in „Noch zu platzieren“ ist nicht „neu“
  p.pending=[{...zeile(3)}];assert.deepEqual(einfaerbbar(p,e).neu,['P4']);
 });
 ok('d: B4 – abweichende Beschreibung am Punkt zählt nicht mit',()=>{
  const p=gezeichnet([1,2,3],{P2:'OG Bad, Decke'}),e=datei([bericht('AR-1',[1,2,3].map(n=>zeile(n,{werte:W})))]);
  assert.deepEqual(einfaerbbar(p,e).punkte,['P1','P3']);
  const nurB4=gezeichnet([2],{P2:'OG Bad, Decke'});assert.deepEqual(einfaerbbar(nurB4,datei([bericht('AR-1',[zeile(2,{werte:W})])])).punkte,[],'nur B4-Zeilen → still');
 });
 ok('e: Plan mit Werten aus Bericht 1, zweiter Bericht mit neuen Proben → bisherige Leiste, kein neuer Fall',()=>{
  let p=gezeichnet([1,2]);const e1=datei([bericht('AR-1',[1,2].map(n=>zeile(n,{werte:W})))]),r1=berichtAlsReport(e1.berichte[0]);
  p=applyLabImport(p,r1,new Map(r1.rows.map(x=>[x,'update'])));
  const e2=datei([...e1.berichte,bericht('AR-2',[3,4].map(n=>zeile(n,{werte:W})))]);
  assert.deepEqual(einfaerbbar(p,e2),{punkte:[],neu:[]});
  assert.match(hinterText(planHinterResultKit(p.labReports.filter(r=>r.bericht),p.labReports,e2)),/^Neuerer Laborstand in ResultKit: Prüfbericht AR-2 ist in ResultKit übernommen/);
 });
}
console.log(`${n} Prüfungen ResultKit-Übergabe bestanden`);
