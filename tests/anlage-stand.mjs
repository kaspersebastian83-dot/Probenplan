// 2.9.0: Ist die gespeicherte Anlage Probenahme auf dem heutigen Laborstand? Liest die eigene .docx (Prüfprotokoll › Quelldateien).
// Node 24, synthetische Daten, kein Browser.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname} from 'node:path';
import {deflateRawSync} from 'node:zlib';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL){const url=new URL(specifier,context.parentURL);if(!extname(url.pathname)&&existsSync(fileURLToPath(url)+'.ts'))return next(url.href+'.ts',context);}return next(specifier,context);},
 load(url,context,next){if(url.endsWith('.ts'))return{format:'module',source:stripTypeScriptTypes(readFileSync(fileURLToPath(url),'utf8'),{mode:'transform'}),shortCircuit:true};return next(url,context);}
});
const {anlageName,anlageLesen,laborQuellen,tabellenZeilen,erwarteteBerichte,fehlendeBerichte,hinweisText}=await import('../src/anlage-stand.ts');
const {build}=await import('../src/docx.ts');
const {annexFileName}=await import('../src/anlage-name.ts');
let n=0;const ok=async(name,fn)=>{await fn();n++;console.log(`OK ${name}`);};

const SHA1='a'.repeat(64),SHA2='b'.repeat(64);
// Tabelle „Quelldateien“ wie annex.ts (Rolle · Datei · Stand · SHA-256)
const anlage=quellen=>build({title:'Anlage',author:'Test',application:'PlanKit',created:'2026-12-01T10:00:00Z',blocks:[
 {t:'p',text:'4. Prüfprotokoll und Herkunftsnachweis'},
 {t:'table',widths:[2000,3000,1500,3000],size:8,rows:[{header:true,cells:[{text:'Rolle'},{text:'Datei'},{text:'Stand'},{text:'SHA-256'}]},
  {cells:[{text:'Lage, Proben, Messwerte (PlanKit)'},{text:'_Spektron/PlanKit/Probenplan 26.0999 Test.probenplan'},{text:'01.12.2026 10:00'},{text:'c'.repeat(64)}]},
  ...quellen.map(q=>({cells:[{text:`Laborbericht ${q.nr} (Testlabor)`},{text:`Laborergebnisse/${q.name}`},{text:'01.12.2026 09:00'},{text:q.sha}]})),
  {cells:[{text:'Projektdaten (Projektzentrale)'},{text:'_Projekt.json'},{text:'01.12.2026 08:00'},{text:'d'.repeat(64)}]}]}]});
// wie von Word neu gespeichert: dieselben Einträge, aber „deflate“ und Datenbeschreibung im zentralen Verzeichnis
function deflateZip(stored){
 const dv=new DataView(stored.buffer,stored.byteOffset,stored.byteLength),eintraege=[];let p=0;
 while(dv.getUint32(p,true)===0x04034b50){const size=dv.getUint32(p+18,true),nl=dv.getUint16(p+26,true),name=stored.slice(p+30,p+30+nl),data=stored.slice(p+30+nl,p+30+nl+size);eintraege.push({name,data,crc:dv.getUint32(p+14,true)});p+=30+nl+size;}
 const teile=[],zentral=[];let off=0;
 for(const e of eintraege){const c=deflateRawSync(e.data),lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(8,8,true);lh.setUint32(14,e.crc,true);lh.setUint32(18,c.length,true);lh.setUint32(22,e.data.length,true);lh.setUint16(26,e.name.length,true);lh.setUint16(28,4,true);
  teile.push(new Uint8Array(lh.buffer),e.name,new Uint8Array(4),c);
  const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(10,8,true);ch.setUint32(16,e.crc,true);ch.setUint32(20,c.length,true);ch.setUint32(24,e.data.length,true);ch.setUint16(28,e.name.length,true);ch.setUint32(42,off,true);
  zentral.push(new Uint8Array(ch.buffer),e.name);off+=30+e.name.length+4+c.length;}
 const cd=zentral.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,eintraege.length,true);end.setUint16(10,eintraege.length,true);end.setUint32(12,cd,true);end.setUint32(16,off,true);
 return new Blob([...teile,...zentral,new Uint8Array(end.buffer)]);
}

await ok('Name: ohne Termin, Termin, alle Termine, Folge; fremde Nummer und andere Dateien nicht',()=>{
 assert.deepEqual(anlageName(annexFileName('26.0999','Anlage 3','2026-12-01',[]),'26.0999'),{gruppe:'',datum:'2026-12-01',folge:1});
 assert.deepEqual(anlageName(annexFileName('26.0999','Anlage','2026-12-02',[],'Termin-20-08-2026'),'26.0999'),{gruppe:'2026-08-20',datum:'2026-12-02',folge:1});
 assert.deepEqual(anlageName(annexFileName('26.0999','Anlage','2026-12-02',[],'alle-Termine'),'26.0999'),{gruppe:'alle',datum:'2026-12-02',folge:1});
 const zwei=annexFileName('26.0999','Anlage','2026-12-02',[annexFileName('26.0999','Anlage','2026-12-02',[])]);assert.equal(anlageName(zwei,'26.0999').folge,2);
 assert.equal(anlageName(annexFileName('26.0998','Anlage','2026-12-01',[]),'26.0999'),null,'fremde Projektnummer');
 assert.equal(anlageName('26.0999_Raumbuch_2026-12-01.docx','26.0999'),null);assert.equal(anlageName('1._Mitteilung_26.0999.docx','26.0999'),null);
});
await ok('eigene Anlage lesen: ohne Werte = keine Laborberichte; mit Werten = Name und SHA-256 je Datei',async()=>{
 assert.deepEqual(await anlageLesen(new Blob([anlage([])])),[]);
 assert.deepEqual(await anlageLesen(new Blob([anlage([{nr:'AR-1',name:'AR-1.xml',sha:SHA1},{nr:'AR-1',name:'AR-1.pdf',sha:SHA2}])])),[{name:'AR-1.xml',sha:SHA1},{name:'AR-1.pdf',sha:SHA2}]);
});
await ok('in Word neu gespeichert (deflate) wird genauso gelesen',async()=>{
 assert.deepEqual(await anlageLesen(deflateZip(anlage([{nr:'AR-1',name:'AR&B 1.xml',sha:SHA1}]))),[{name:'AR&B 1.xml',sha:SHA1}]);
});
await ok('keine PlanKit-Anlage oder kaputt → null (nie ein Hinweis)',async()=>{
 assert.equal(await anlageLesen(new Blob([build({title:'x',author:'x',application:'x',created:'2026-12-01T10:00:00Z',blocks:[{t:'p',text:'Brief'}]})])),null);
 assert.equal(await anlageLesen(new Blob([new Uint8Array([1,2,3,4])])),null);
 assert.equal(laborQuellen(tabellenZeilen('<w:tbl><w:tr><w:tc><w:t>Laborbericht AR</w:t></w:tc></w:tr></w:tbl>')),null);
});
const projekt=()=>({format:'probenplan',version:4,plan:{name:'x',width:100,height:100,data:''},nextSample:4,nextFire:1,report:'26.0999',
 labReports:[{id:'lk',bericht:'',labor:'LabelKit',auftragsreferenz:'',sources:{}},{id:'r1',bericht:'AR-1',labor:'L',auftragsreferenz:'',sources:{xml:'AR-1.xml',pdf:'AR-1.pdf'}},{id:'r2',bericht:'AR-2',labor:'L',auftragsreferenz:'',sources:{xml:'AR-2.xml'}}],
 markers:[{id:'a',kind:'sample',label:'P1',note:'',x:1,y:1,lx:1,ly:1,lab:{ref:'1',desc:'x',reportId:'r1',werte:[{p:'PAK',r:'3',u:'µg/m²'}]}},
  {id:'b',kind:'sample',label:'P2',note:'',x:1,y:1,lx:1,ly:1,lab:{ref:'2',desc:'x',reportId:'lk'}},
  {id:'c',kind:'sample',label:'P3',note:'',x:1,y:1,lx:1,ly:1,lab:{ref:'3',desc:'x',reportId:'r2',werte:[{p:'PAK',r:'5',u:'µg/m²'}]}}],
 pending:[{label:'P4',ref:'4',desc:'x',reportId:'r2',werte:[{p:'PAK',r:'1',u:'µg/m²'}]}]});
await ok('erwartete Berichte: nur Proben mit Werten, je Termin-Gruppe (gesetzte und offene)',()=>{
 const p=projekt(),tag={P1:'2026-08-12',P2:'2026-08-12',P3:'2026-08-20',P4:'2026-08-20'};
 assert.deepEqual(erwarteteBerichte(p,'',l=>tag[l]),['AR-1.xml','AR-1.pdf','AR-2.xml']);
 assert.deepEqual(erwarteteBerichte(p,'alle',l=>tag[l]),['AR-1.xml','AR-1.pdf','AR-2.xml']);
 assert.deepEqual(erwarteteBerichte(p,'2026-08-12',l=>tag[l]),['AR-1.xml','AR-1.pdf'],'Termin 1: nur sein Bericht');
 assert.deepEqual(erwarteteBerichte(p,'2026-08-20',l=>tag[l]),['AR-2.xml'],'Termin 2 inkl. offener P4');
 p.markers.forEach(m=>{if(m.lab)m.lab={ref:m.lab.ref,desc:'x',reportId:'lk'};});p.pending=[];assert.deepEqual(erwarteteBerichte(p,'',()=>''),[],'nur LabelKit → nichts zu vergleichen');
});
await ok('Vergleich nach Namen: fehlt → veraltet; zweiter/berichtigter Bericht (neuer Name) → veraltet; zusätzliche Berichte zählen nicht',()=>{
 assert.deepEqual(fehlendeBerichte(['AR-1.xml'],[]),['AR-1.xml'],'Anlage ohne Werte');
 assert.deepEqual(fehlendeBerichte(['AR-1.xml'],[{name:'ar-1.XML',sha:SHA1}]),[],'gleich (Groß/klein egal)');
 assert.deepEqual(fehlendeBerichte(['AR-1.xml','AR-1 (2).xml'],[{name:'AR-1.xml',sha:SHA1}]),['AR-1 (2).xml'],'berichtigter Bericht aus ResultKit („… (2)“)');
 assert.deepEqual(fehlendeBerichte(['AR-1.xml'],[{name:'AR-1.xml',sha:SHA2}]),[],'von Hand ersetzte Datei: Plan hat dieselben Werte → kein Hinweis');
 assert.deepEqual(fehlendeBerichte(['AR-1.xml'],[{name:'AR-1.xml',sha:SHA1},{name:'AR-0.xml',sha:SHA2}]),[],'frühere Termine grau in der Anlage');
 assert.deepEqual(fehlendeBerichte(['AR-1.xml'],[{name:'AR-1.xml',sha:'nicht gefunden'}]),[],'Datei fehlte beim Erstellen: Name genügt');
});
await ok('Wortlaut der Zeile',()=>{
 const t=new Date(2026,11,1,10).getTime();
 assert.equal(hinweisText([]),'');
 assert.equal(hinweisText([{datei:'26-0999_Anlage_Probenahme_2026-12-01.docx',gespeichert:t,gruppe:'',ohneWerte:true}]),
  'Die gespeicherte Anlage Probenahme „26-0999_Anlage_Probenahme_2026-12-01.docx“ vom 01.12.2026 zeigt noch den Stand ohne Laborwerte. Gib sie als „Word · Anlage Probenahme“ neu aus, damit die Werte auch in der Datei stehen.');
 assert.equal(hinweisText([{datei:'X.docx',gespeichert:t,gruppe:'2026-08-20',ohneWerte:false}]),
  'Die gespeicherte Anlage Probenahme für den Ortstermin am 20.08.2026 „X.docx“ vom 01.12.2026 zeigt noch einen älteren Laborstand. Gib sie als „Word · Anlage Probenahme“ (Ortstermin 20.08.2026) neu aus, damit die Werte auch in der Datei stehen.');
});
console.log(`${n} Prüfungen Anlage-Stand bestanden`);
