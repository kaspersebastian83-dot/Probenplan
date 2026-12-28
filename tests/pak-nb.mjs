// Σ16 EPA-PAK „(n.b.)“ = nicht berechenbar, weil alle 16 Einzelverbindungen unter der BG liegen (2.14.1): eigene Beschriftung statt
// „Nicht bestimmt / Bedeutung prüfen“ in Legende, Wertkästchen, Anlage und Raumbuch. Node, erfundene Werte.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const {rateMarkers,qualifierGroups,AUTO_PARAM}=await import('../src/results.ts');
const {collectSamples,annexBlocks}=await import('../src/annex.ts');
const {raumbuchStand}=await import('../src/raumbuch.ts');
const {labeled}=await import('../src/labels.ts');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('OK PAK n.b.: '+name);};

const SUM='Summe 16 EPA-PAK exkl. BG',U='µg/m²',PAK='PAK unter Bestimmungsgrenze (n.b.)',OFFEN='Nicht bestimmt / Bedeutung prüfen (n.b.)';
const NAMEN=['Naphthalin','Acenaphthylen','Acenaphthen','Fluoren','Phenanthren','Anthracen','Fluoranthen','Pyren','Benzo[a]anthracen','Chrysen','Benzo[b]fluoranthen','Benzo[k]fluoranthen','Benzo[a]pyren','Indeno[1,2,3-cd]pyren','Dibenzo[a,h]anthracen','Benzo[ghi]perylen'];
const einzel=(anders={},u=U)=>NAMEN.map(p=>({p,r:anders[p]||'< 0,40',u})).filter(w=>w.r!=='fehlt');
const probe=(label,werte,extra={})=>({id:label,kind:'sample',label,note:'',x:10,y:10,lx:12,ly:12,raum:'EG '+label,lab:{ref:'Probe '+label.slice(1),desc:'',werte},...extra});
const projekt=(markers,parameter=AUTO_PARAM)=>({format:'probenplan',version:4,plan:{name:'eg',width:100,height:100,data:'',vector:true},nextSample:20,nextFire:2,report:'99.9002',date:'',results:{parameter,usage:'residential',scales:{}},markers,pending:[]});
const gruppen=p=>qualifierGroups(rateMarkers(p)).map(g=>[g.name,g.labels]);
const nb=(anders,u)=>[...einzel(anders,u),{p:SUM,r:'(n.b.)',u:U}];

ok('alle 16 Einzelwerte unter BG (auch n. n.): eigene Beschriftung, Farbe wie bisher',()=>{
 const p=projekt([probe('P1',nb()),probe('P2',nb({Pyren:'n.n.',Chrysen:'unter BG'}))]),rated=rateMarkers(p);
 assert.deepEqual(gruppen(p),[[PAK,['P1','P2']]]);assert.deepEqual([...rated.fill.values()],['#9d8975','#9d8975']);
 assert.deepEqual(gruppen(projekt(p.markers,SUM)),[[PAK,['P1','P2']]],'auch mit fest gewähltem Parameter');
});
ok('nicht belegt: ein Einzelwert gemessen, unklar, fehlend oder nur in anderer Einheit – bleibt „Bedeutung prüfen“',()=>{
 const p=projekt([probe('P1',nb({Pyren:'0,70'})),probe('P2',nb({Pyren:'< kaputt'})),probe('P3',nb({Pyren:'fehlt'})),probe('P4',[{p:SUM,r:'n.b.',u:U}]),probe('P5',nb({},'µg/Probe')),
  probe('P6',[...nb(),{p:'Pyren',r:'0,20',u:'µg/Probe'}])]);
 assert.deepEqual(gruppen(p),[[OFFEN,['P1','P2','P3','P4','P5','P6']]]);
});
ok('nur die PAK-Summe: „n.b.“ bei einem anderen Parameter bleibt unverändert',()=>{
 assert.deepEqual(gruppen(projekt([probe('P1',[...einzel(),{p:'Chlorid',r:'n.b.',u:'µg/cm²'}])],'Chlorid')),[[OFFEN,['P1']]]);
});
ok('beides im selben Plan: zwei getrennte Einträge, gemessene Summe unverändert bewertet',()=>{
 const p=projekt([probe('P1',nb()),probe('P2',[{p:SUM,r:'n.b.',u:U}]),probe('P3',[...einzel({Pyren:'22'}),{p:SUM,r:'22',u:U}])]),rated=rateMarkers(p);
 assert.deepEqual(gruppen(p),[[PAK,['P1']],[OFFEN,['P2']]]);assert.equal(rated.fill.get('P3'),'#e0453a');
});
ok('Wertkästchen am Plan: Rohwert „(n.b.)“, Kategorie „PAK unter Bestimmungsgrenze“',()=>{
 const p=projekt([probe('P1',nb())]);p.plan.valueLabels=true;
 const box=labeled(p,rateMarkers(p)).markers[0].box;assert.equal(box.value,'(n.b.)');assert.equal(box.cat,'PAK unter Bestimmungsgrenze');
});
ok('Anlage Probenahme und Raumbuch: „PAK unter BG“ statt „n. b.“, Rohwert unverändert',()=>{
 const p=projekt([probe('P1',nb()),probe('P2',[{p:SUM,r:'n.b.',u:U}])]);
 assert.deepEqual(collectSamples(p).map(s=>[s.value.r,s.rating]),[['(n.b.)','PAK unter BG'],['n.b.','n. b.']]);
 assert.deepEqual(raumbuchStand(p).rows.map(r=>[r.bewertung,r.auffaellig]),[['PAK unter BG',false],['n. b.',false]]);
});
ok('Anlage erklärt „PAK unter BG“ unter der Tabelle – nur wenn es vorkommt',()=>{
 const text=werte=>JSON.stringify(annexBlocks({title:'Anlage',nr:'99.9002',ort:'',projectData:{},parameter:AUTO_PARAM,scaleNotes:[],plans:[],samples:collectSamples(projekt([probe('P1',werte)])),photos:[],sources:[],checks:[],created:'2026-01-01T10:00:00Z',app:'PlanKit',maxPhotos:0,photosIncluded:false}));
 assert.match(text(nb()),/PAK unter BG: Summe laut Prüfbericht nicht berechenbar \(n\.b\.\), alle 16 Einzelverbindungen unterhalb der Bestimmungsgrenze\./);
 assert.doesNotMatch(text([{p:SUM,r:'n.b.',u:U}]),/PAK unter BG/);
});
console.log(`${n} Prüfungen bestanden.`);
