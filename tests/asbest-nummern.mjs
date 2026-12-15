// PlanKit 2.12.0 – eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0: asbestNummern "A"). Ohne das Feld alles wie bisher
// (labelkit-project.mjs). Node 24, echte TypeScript-Module, nur erfundene Daten.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const {labelkitReport,stornierteProben}=await import('../src/labelkit.ts');
const {applyLabImport}=await import('../src/lab-provenance.ts');
const {referenceLabel}=await import('../src/labreport.ts');
const {photoLabels}=await import('../src/annex.ts');
const {probeSort,pZahl,IST_PROBE_NR}=await import('../src/model.ts');
const project='99.9001 Muster',quelle='99.9001_Daten.json';
const FEST={am:'2026-12-10T08:00:00.000Z',anlass:'Etiketten'};
const data=o=>({version:'5.12.0',projekt:{nr:'99.9001'},asbestNummern:'A',chloridProben:[],sonstigeProben:[],
 proben:[1,2].map(n=>({id:n,_nr:n,z2:`EG Raum ${n}`,z4:'Ansicht',matrix:'Wischprobe',nrFest:FEST})),
 asbestProben:[{id:1,_nr:1,z2:'Keller',z3:'Putz',matrix:'Material (mineralisch)',nrFest:FEST},{id:2,_nr:2,z2:'Bad',z3:'Kleber',nrFest:FEST,storniert:{am:'2026-12-11',kuerzel:'Tst',grund:'doppelt'}}],...o});
let checks=0;const check=(name,fn)=>{fn();checks++;console.log(`OK Asbest-Nummern: ${name}`);};

check('Helfer: IST_PROBE_NR, pZahl, probeSort (P vor A)',()=>{
 assert.ok(IST_PROBE_NR.test('A1')&&IST_PROBE_NR.test('P12')&&!IST_PROBE_NR.test('B1')&&!IST_PROBE_NR.test('A0'));
 assert.equal(pZahl('P7'),7);assert.ok(Number.isNaN(pZahl('A7')));
 assert.deepEqual(['A2','P10','A1','P2'].sort(probeSort),['P2','P10','A1','A2']);
});
check('LabelKit-Datei mit A-Nummern: P1/P2 und A1, A2 storniert; „Probe A1“',()=>{
 const r=labelkitReport(JSON.stringify(data()),quelle,project);
 assert.deepEqual(r.rows.map(x=>[x.label,x.ref,x.typ]),[['P1','Probe 1','PAK'],['P2','Probe 2','PAK'],['A1','Probe A1','Asbest']]);
 assert.deepEqual(r.storniert.map(s=>s.label),['A2']);
 assert.ok(!r.warnings.some(w=>/doppelt/.test(w)),'gleiche Zahl in beiden Kreisen ist nicht doppelt');
 assert.deepEqual(stornierteProben(data({asbestNummern:undefined})).map(s=>s.label),['P2'],'ohne A-Nummern wie bisher');
});
check('ohne asbestNummern: wie bisher (gleiche Zahl doppelt vergeben)',()=>{
 const r=labelkitReport(JSON.stringify(data({asbestNummern:undefined})),quelle,project);
 assert.deepEqual(r.rows.map(x=>x.label),['P1','P2']);assert.ok(r.warnings.some(w=>/Probe 1 ist in LabelKit doppelt vergeben/.test(w)));
});
check('Übernahme in den Plan: A1 kommt zu „Noch zu platzieren“, der P-Zähler bleibt bei 3',()=>{
 const report=labelkitReport(JSON.stringify(data()),quelle,project);
 const p={format:'probenplan',version:4,plan:{width:10,height:10},markers:[],nextSample:1,nextFire:1,report:'',date:'',pending:[]};
 const next=applyLabImport(p,report,new Map());
 assert.deepEqual(next.pending.map(r=>r.label),['P1','P2','A1']);
 assert.equal(next.nextSample,3,'A-Nummern zählen den P-Zähler nicht');
});
check('Laborreferenz und Foto-Probe: „Probe A5“/„A5“ → A5; P-Formen unverändert',()=>{
 assert.equal(referenceLabel('Probe A5'),'A5');assert.equal(referenceLabel('99.9001-A5'),'A5');assert.equal(referenceLabel('Probe 5'),'P5');assert.equal(referenceLabel('A0'),'');
 assert.deepEqual(photoLabels('A1, p 2; Probe A3'),['A1','P2','A3']);
 assert.deepEqual(photoLabels('EG-WZ-B-7',new Map([['EG-WZ-B-7',['P9']]])),['P9']);
});
console.log(`${checks} Prüfungen eigene Asbest-Nummern bestanden`);
