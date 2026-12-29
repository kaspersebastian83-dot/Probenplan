// Geschoss aus dem Dateinamen (ab 2.17.0): „Grundriss 1. OG.pdf“ heißt „1. OG“ statt „EG“. Node, erfundene Dateinamen.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const M=await import('../src/model.ts');
const ok=(name,fn)=>{fn();console.log('OK Geschoss aus dem Dateinamen: '+name);};
const g=M.geschossAusDatei;
ok('übliche Schreibweisen',()=>{
 for(const [datei,soll] of [['Grundriss 1. OG.svg','1. OG'],['1.OG.pdf','1. OG'],['1OG.pdf','1. OG'],['1 OG.png','1. OG'],['Grundriss_1_OG.pdf','1. OG'],['2._OG_Bestand.pdf','2. OG'],['Plan_2.OG_final.pdf','2. OG'],['Grundriss-EG.jpg','EG'],['eg.pdf','EG'],['Erdgeschoss.svg','EG'],
  ['Musterstraße 12 1. Obergeschoss.pdf','1. OG'],['Dachgeschoss.pdf','DG'],['Grundriss KG.pdf','KG'],['Kellergeschoss.pdf','KG'],['Keller.pdf','Keller'],['2. UG.pdf','2. UG'],['OG.pdf','OG'],['Grundriss 1. OG.pdf · Seite 2 von 3','1. OG'],['EG Grundriss EG.pdf','EG']])assert.equal(g(datei),soll,datei);
});
ok('nichts geraten',()=>{
 for(const datei of ['','Grundriss.pdf','Skizze','Blatt 2.svg','EG und OG.pdf','1. OG + 2. OG.pdf','Kellerstraße 5.pdf','Regal.pdf','Musterbau GmbH & Co. KG.pdf','Wohnbau eG.pdf','Musterstraße 12 OG.pdf','Logo.png'])assert.equal(g(datei),'',datei);
});
const plan=name=>({name,width:100,height:100,data:'',vector:true}),namen=p=>p.sheets.map(s=>s.name);
ok('weitere Pläne: Dateiname vor Reihenfolge, jeder Name nur einmal',()=>{
 let p=M.createProject(plan('Grundriss 1. OG.pdf'));assert.equal(M.firstFloorName(p),'1. OG');assert.equal(p.sheets,undefined,'ein Plan: Format unverändert');assert.equal(M.floorName(p),'','ein Plan: kein Geschoss auf den Ausgaben, wie bisher');
 M.addSheet(p,plan('Grundriss EG.pdf'));M.addSheet(p,plan('EG Anbau.pdf'));M.addSheet(p,plan('Skizze'));assert.deepEqual(namen(p),['1. OG','EG','EG (2)','3. OG']);
 p=M.createProject(plan('1. OG.pdf'));M.addSheet(p,plan('Skizze'));assert.deepEqual(namen(p),['1. OG','Plan 2']);
 p=M.createProject(plan('Blatt.pdf'));M.addSheet(p,plan('OG.pdf'));M.addSheet(p,plan('Blatt 3.pdf'));assert.deepEqual(namen(p),['EG','1. OG','2. OG'],'ohne Angabe wie bisher');
 p=M.createProject(plan('EG.pdf'));M.addSheet(p,plan('x.pdf'),'Seite 2');assert.deepEqual(namen(p),['EG','Seite 2'],'mehrseitige PDF wie bisher');
});
