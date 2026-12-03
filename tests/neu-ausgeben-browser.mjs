// PlanKit 2.9.0 – bleibender Hinweis „Anlage Probenahme neu ausgeben“ im Browser (plankit-neu-ausgeben-hinweis-prompt.md, Fälle a–f).
// Nur Chromium (Ordnerzugriff), Archiv im privaten Dateisystem des Browsers, erfundene Daten. Lokal mit LANG=C.UTF-8, TZ=Europe/Berlin.
import assert from 'node:assert/strict';
import * as pk from './pk-ui.mjs';
import {chromium} from './runtime.mjs';
import {labErgebnisse} from './lab-fixtures.mjs';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const NAME='26.0999 Teststadt Ka',NR='26.0999';
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="1600" height="1000" fill="white"/><path d="M30 30H1570V970H30Z M800 30V970 M30 500H800" fill="none" stroke="black" stroke-width="10"/><text x="200" y="300" font-size="50">Küche</text><text x="200" y="760" font-size="50">Flur</text><text x="1050" y="500" font-size="50">Wohnzimmer</text></svg>`;
const PJ1={format:'mosaik-projekt',version:1,objekt:'EFH, Musterweg 9',nutzung:'Wohnen',ortstermin:'2026-08-12'};
const PJ2={...PJ1,ortsterminBezeichnung:'Erstbegehung',weitereOrtstermine:[{id:'t2',datum:'2026-08-20',bezeichnung:'Freimessung',wer:'Ka'}],ortsterminZaehler:2};
const RAUM=n=>['EG Küche Brandraum Decke','EG Küche Brandraum Wand A','EG Flur Wand B','EG Wohnzimmer Decke','EG Wohnzimmer Wand A','EG Flur Decke'][n-1];
const DATUM=n=>n<=3?'2026-08-12':'2026-08-20';
const probe=n=>({id:n,_nr:n,matrix:'Wischprobe',datum:DATUM(n),z2:RAUM(n),z3:'verrußt',z4:'Ansicht',cm2:'100'});
const labelkit=nrs=>JSON.stringify({version:1,nrSchutz:1,projekt:{nr:NR},proben:nrs.map(probe),chloridProben:[],asbestProben:[],sonstigeProben:[]});
const desc=n=>`${RAUM(n)}, verrußt, Ansicht, 100 cm²`;
const rows=(nrs,anders={})=>nrs.map(n=>({label:`P${n}`,ref:`Probe ${n}`,desc:anders[n]||desc(n),art:'Wischprobe',labNr:`999-1-${1000+n}`,lines:[{p:'Summe 16 EPA-PAK exkl. BG',r:String([0,4,38,120,2,1,9][n]),u:'µg/m²'}]}));
const ergebnis=(berichte)=>{const e=JSON.parse(labErgebnisse(berichte[0].rows,{ref:NAME,projekt:NR,code:berichte[0].code,xml:berichte[0].xml}));
 for(const b of berichte.slice(1)){const x=JSON.parse(labErgebnisse(b.rows,{ref:NAME,projekt:NR,code:b.code,xml:b.xml})).berichte[0];x.id='b2';for(const p of x.proben)p.reportId='b2';e.berichte.push(x);}
 for(const b of e.berichte)for(const p of b.proben)p.datum=DATUM(Number(p.label.slice(1)));return JSON.stringify(e);};
const fs=(page,action,...args)=>page.evaluate(async([action,args])=>{
 const root=await navigator.storage.getDirectory(),archiv=await root.getDirectoryHandle('Mosaik Archivordner',{create:true});
 const dir=async path=>{let d=archiv;for(const p of path)d=await d.getDirectoryHandle(p,{create:true});return d;};
 const write=async(d,n,data)=>{const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(data);await w.close();};
 if(action==='setup'){const [name,pj,eg,lk]=args;for await(const [n] of archiv.entries())await archiv.removeEntry(n,{recursive:true});
  const proj=await dir([name]);for(const sub of ['Pläne','Laborergebnisse','Laboraufträge','Fotos'])await proj.getDirectoryHandle(sub,{create:true});
  await write(proj,'_Projekt.json',JSON.stringify(pj));await write(await dir([name,'Pläne']),'Grundriss EG.svg',eg);await write(await dir([name,'Laboraufträge']),`${name.split(' ')[0]}_Daten.json`,lk);
  await new Promise((res,rej)=>{const r=indexedDB.open('mosaik-suite',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{const tx=r.result.transaction('kv','readwrite');tx.objectStore('kv').put(archiv,'archiv');tx.oncomplete=()=>{r.result.close();res();};tx.onerror=()=>rej(tx.error);};r.onerror=()=>rej(r.error);});return true;}
 if(action==='write'){await write(await dir(args[0]),args[1],args[2]);return true;}
},[action,args]);
async function tap(page,fx,fy){const pt=await page.locator('#drawing').evaluate((el,[fx,fy])=>{const r=el.querySelector('#plan-clip rect'),q=new DOMPoint(fx*Number(r.getAttribute('width')),fy*Number(r.getAttribute('height'))).matrixTransform(el.getScreenCTM());return{x:q.x,y:q.y};},[fx,fy]);await page.mouse.click(pt.x,pt.y);}
const POS=[[.15,.25],[.35,.35],[.2,.75],[.65,.3],[.8,.6],[.4,.8]];
async function setzen(page,nrs){await pk.schritt(page,2);await page.locator('#pk-w-setzen').click();for(const n of nrs){await tap(page,...POS[n-1]);await page.waitForTimeout(80);}await page.keyboard.press('Escape');await page.waitForTimeout(300);}
async function oeffnen(page,pj,lk){await page.goto(base+'/?weiter-default');await fs(page,'setup',NAME,pj,svg,lk);await page.goto(`${base}/?weiter-default#projekt=${encodeURIComponent(NAME)}`);await page.reload();
 await page.locator('#project-badge:not([hidden])').waitFor({state:'attached'});await page.locator('#folder-plans button',{hasText:'Grundriss EG.svg'}).click();await page.locator('#welcome').waitFor({state:'hidden'});}
async function labelkitUebernehmen(page,shot){await pk.proben(page);await page.locator('#lab-folder-dialog [data-labelkit]').click();await page.locator('#lab-review').waitFor();
 if(await page.locator('#lab-update-all:visible').count())await page.locator('#lab-update-all:visible').click();if(shot)await page.screenshot({path:shot});await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});}
async function ergebnisSchreiben(page,json){for(const b of JSON.parse(json).berichte)for(const n of [b.sources?.xml,b.sources?.pdf])if(n)await fs(page,'write',[NAME,'Laborergebnisse'],n,`<Bericht>${b.bericht}</Bericht>`);await fs(page,'write',[NAME,'Laborergebnisse'],'_Ergebnisse.json',json);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForTimeout(1200);}

const W=ms=>new Promise(r=>setTimeout(r,ms));
async function projektOeffnen(page){await page.goto(`${base}/?weiter-default#projekt=${encodeURIComponent(NAME)}`);await page.locator('#project-badge:not([hidden])').waitFor({state:'attached'});await page.locator('#welcome').waitFor({state:'hidden'});}
async function anlage(page,tag){await openExport(page);await page.locator('#format').selectOption('anlage');if(tag)await page.locator('#termin-tag').selectOption(tag);
 await page.evaluate(()=>{const t=document.getElementById('toast');t.hidden=true;t.textContent='';});await pk.ausgeben(page);await page.locator('#toast',{hasText:'Anlage gespeichert'}).waitFor({timeout:120000});await W(300);}
async function werte(page,xml,fall){await pk.proben(page);await page.locator('#lab-folder-dialog [data-ergebnis]',{hasText:xml}).click();await page.locator('#lab-review').waitFor();
 if(await page.locator('#lab-update-all:visible').count())await page.locator('#lab-update-all:visible').click();
 await page.evaluate(()=>{const t=document.getElementById('toast');t.hidden=true;t.textContent='';});await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});
 await page.waitForFunction(()=>!document.getElementById('toast').hidden&&/Werte und Farben|übernommen|Proben/.test(document.getElementById('toast').textContent||''),null,{timeout:8000}).catch(()=>{});
 const t=await page.locator('#toast').textContent();return (t||'').trim();}
async function zeile(page){await pk.schritt(page,3);await W(1500);const z=page.locator('#pk-neu-ausgeben');
 return {zeile:await z.isVisible()?(await z.textContent()).trim():'',zusatz:await page.locator('[data-pk-step="3"] .pk-zusatz').count()};}
const openExport=async page=>{if(await page.evaluate(()=>document.body.dataset.pkSchritt)!=='3')await page.locator('[data-pk-step="3"]').click();await page.locator('#format').waitFor();};
const E1={code:'AR-999-2099-000001-01',xml:'AR-999.xml',rows:rows([1,2,3])};
async function gezeichnet(ctx,pj=PJ1,nrs=[1,2,3]){const page=await ctx.newPage();await oeffnen(page,pj,labelkit(nrs));await labelkitUebernehmen(page);await setzen(page,nrs);return page;}
const browser=await chromium.launch();
const kontext=async fn=>{const ctx=await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true}),errors=[];ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));try{await fn(ctx);}finally{await ctx.close();}assert.deepEqual(errors,[]);};
try{
 await check('a: Anlage ohne Werte → Werte übernommen → Zeile und Zusatz an ③, Meldung; nach Schließen/Öffnen noch da; neu ausgegeben → weg',()=>kontext(async ctx=>{
  let page=await gezeichnet(ctx);await anlage(page);assert.deepEqual(await zeile(page),{zeile:'',zusatz:0},'Plan ohne Werte: nichts');
  await ergebnisSchreiben(page,ergebnis([E1]));
  assert.equal(await werte(page,'AR-999.xml'),'3 Punkte haben jetzt Werte und Farben. Für die Farben in einer Datei: in ③ die Ergebniskarte ausgeben. Die gespeicherte Anlage Probenahme zeigt noch den Stand ohne Laborwerte – in ③ neu ausgeben.');
  const z=await zeile(page);assert.match(z.zeile,/^Die gespeicherte Anlage Probenahme „26-0999_Anlage_Probenahme_\d{4}-\d\d-\d\d\.docx“ vom \d\d\.\d\d\.\d{4} zeigt noch den Stand ohne Laborwerte\. Gib sie als „Word · Anlage Probenahme“ neu aus, damit die Werte auch in der Datei stehen\.$/);assert.equal(z.zusatz,1);
  assert.equal((await page.locator('[data-pk-step="3"] .pk-zusatz').textContent()).trim(),'· Anlage veraltet');
  await page.close();page=await ctx.newPage();await projektOeffnen(page);assert.deepEqual(await zeile(page),z,'bleibt nach dem Schließen');
  await anlage(page);assert.deepEqual(await zeile(page),{zeile:'',zusatz:0},'neu ausgegeben → weg');
 }));
 await check('b/c: nie ausgegeben → keine Zeile, Meldung ohne Anlagen-Satz; nach den Werten ausgegeben → keine Zeile, auch nach Neu-Öffnen',()=>kontext(async ctx=>{
  let page=await gezeichnet(ctx);await ergebnisSchreiben(page,ergebnis([E1]));
  assert.equal(await werte(page,'AR-999.xml'),'3 Punkte haben jetzt Werte und Farben. Für die Farben in einer Datei: in ③ die Ergebniskarte ausgeben.');
  assert.equal((await zeile(page)).zeile,'');await anlage(page);assert.equal((await zeile(page)).zeile,'');
  await page.close();page=await ctx.newPage();await projektOeffnen(page);assert.equal((await zeile(page)).zeile,'');
 }));
 await check('d: nur automatisch gespeichert, nichts geändert; Werte nur für fremde Proben → keine Zeile',()=>kontext(async ctx=>{
  let page=await gezeichnet(ctx);await anlage(page);await page.close();page=await ctx.newPage();await projektOeffnen(page);await W(3000);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));assert.equal((await zeile(page)).zeile,'');
  await ergebnisSchreiben(page,ergebnis([{code:'AR-777-2099-000009-01',xml:'AR-777.xml',rows:rows([5,6])}]));assert.equal((await zeile(page)).zeile,'');
 }));
 await check('e: zwei Ortstermine, Werte nur für Termin 2 → nur dessen Anlage genannt',()=>kontext(async ctx=>{
  const page=await ctx.newPage();await oeffnen(page,PJ2,labelkit([1,2,3,4,5,6]));await labelkitUebernehmen(page);await setzen(page,[1,2,3,4,5,6]);
  await ergebnisSchreiben(page,ergebnis([E1]));await werte(page,'AR-999.xml');await anlage(page,'2026-08-12');await anlage(page,'2026-08-20');assert.equal((await zeile(page)).zeile,'');
  await ergebnisSchreiben(page,ergebnis([E1,{code:'AR-999-2099-000001-02',xml:'AR-998.xml',rows:rows([4,5,6])}]));await werte(page,'AR-998.xml');
  const z=(await zeile(page)).zeile;assert.match(z,/^Die gespeicherte Anlage Probenahme für den Ortstermin am 20\.08\.2026 „26-0999_Anlage_Termin-20-08-2026_Probenahme_[^“]+“ vom [^ ]+ zeigt noch den Stand ohne Laborwerte\. Gib sie als „Word · Anlage Probenahme“ \(Ortstermin 20\.08\.2026\) neu aus/);
  assert.ok(!z.includes('Termin-12-08-2026'),'Termin 1 nicht genannt');
  await anlage(page,'2026-08-20');assert.equal((await zeile(page)).zeile,'');
 }));
 await check('f: freier Plan ohne Projektordner → wie bisher',()=>kontext(async ctx=>{
  const page=await ctx.newPage();await page.goto(base+'/?weiter-default');await page.locator('#file').setInputFiles({name:'Grundriss.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
  await page.locator('#welcome').waitFor({state:'hidden'});assert.deepEqual(await zeile(page),{zeile:'',zusatz:0});
 }));
}finally{await browser.close();}
