// Feinschliff im Browser (2.19.0): „Rückgängig“ bietet dieselbe Probe wieder an, „Löschen“ verliert keine Laborprobe (Meldung mit Knopf),
// zweiter Klick unten rechts zählt nicht, Mausrad und Pfeiltasten ändern keine Zahlen, Probenliste mit ganzer Beschreibung, Menü klappt nach oben auf.
// Erfundene Daten.
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject} from './runtime.mjs';
import {labXML} from './lab-fixtures.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
const tap=async(page,x,y)=>{const p=await toScreen(page,x,y);await page.mouse.click(p.x,p.y);};
async function until(page,test,what){let p;for(let i=0;i<60;i++){p=await savedProject(page);if(test(p))return p;await page.waitForTimeout(100);}assert.fail(`${what||'Projektstand'}: ${JSON.stringify({markers:p.markers.map(m=>m.label),pending:(p.pending||[]).map(r=>r.label)})}`);}
const probe=(nr,z2,z3,z4,extra={})=>({id:nr,_nr:nr,z2,z3,z4,cm2:600,matrix:'Wischprobe',datum:'2026-10-20',...extra});
const SVG='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="white"/></svg>';
const einlesen=async(page,proben)=>{
 await page.locator('#lab-files').setInputFiles([{name:'x_Daten.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:'4.49.0',projekt:{nr:''},proben}))}]);
};
// Echtes WebKit meldet das in Handybreite, wenn die Hinweiskarte ihre Höhe ändert: ein Browser-Hinweis (die Meldung kommt einen Frame später an), kein Fehler der App – wie in oberflaeche-browser.mjs.
const BROWSER_HINWEIS='ResizeObserver loop completed with undelivered notifications.';
async function start(browser,proben,viewport={width:1366,height:768}){
 const context=await browser.newContext({viewport,locale:'de-DE',acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>{if(e.message!==BROWSER_HINWEIS)errors.push(e.message);});page.on('dialog',d=>d.accept());
 await page.goto(`${base}/?weiter-default&format-default`);   // echte Vorwahl: sie meldet beim Öffnen von ③ eine Änderung am Format, das darf den Doppelklick-Schutz nicht aufheben
await page.locator('#file').setInputFiles({name:'eg.svg',mimeType:'image/svg+xml',buffer:Buffer.from(SVG)});await page.locator('#welcome').waitFor({state:'hidden'});await pk.spalte(page);
 if(proben){await einlesen(page,proben);await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});}
 return {context,page,errors};
}
const mode=page=>page.locator('#stage').getAttribute('data-mode');
const chip=async page=>((await page.locator('#weiter-text').textContent())||'').replace(/^Raum .* fertig · /,'');
const labels=p=>p.markers.map(m=>m.label),offen=p=>(p.pending||[]).map(r=>r.label);
const DREI=[probe(1,'EG Bad','Decke','Untersicht'),probe(2,'EG Flur','Decke','Untersicht'),probe(3,'EG Küche','Wand','Ansicht')];
/** Doppelklick wie von Hand: zwei Klicks an derselben Stelle mit `ms` Abstand. */
const doppelt=async(page,sel,ms)=>{const b=await page.locator(sel).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await page.mouse.click(x,y);await page.waitForTimeout(ms);await page.mouse.down({clickCount:2});await page.mouse.up({clickCount:2});};

for(const engine of (process.env.ENGINES||'chromium,webkit').split(',')){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const gruppen=await Promise.allSettled([   // voneinander unabhängige Fenster, gleichzeitig; alle zu Ende laufen lassen, dann erst melden
  async()=>{const {context,page,errors}=await start(browser,DREI);
   await check(`${engine}: Rückgängig – dieselbe Probe ist wieder dran; der nächste Klick setzt sie`,async()=>{
    assert.match(await chip(page),/^Als Nächstes setzen: P1 /);await tap(page,200,200);await until(page,p=>labels(p).join()==='P1');assert.match(await chip(page),/^Als Nächstes setzen: P2 /);
    await page.locator('#undo').click();assert.match(await chip(page),/^Als Nächstes setzen: P1 /);assert.equal(await mode(page),'lab-place');assert.equal(await page.locator('.pl-row.selected').getAttribute('data-plabel'),'P1');
    await tap(page,300,300);const p=await until(page,p=>labels(p).join()==='P1');assert.ok(Math.abs(p.markers[0].x-300)<2);
   });
   await check(`${engine}: Wiederholen setzt sie und geht weiter zur nächsten`,async()=>{
    await page.locator('#undo').click();assert.match(await chip(page),/setzen: P1 /);await page.locator('#redo').click();await until(page,p=>labels(p).join()==='P1');assert.match(await chip(page),/setzen: P2 /);assert.equal(await mode(page),'lab-place');
   });
   await check(`${engine}: bei „Pause“ bleibt Pause, der Hinweis nennt die zurückgenommene Probe`,async()=>{
    await tap(page,400,300);await until(page,p=>labels(p).length===2);await page.keyboard.press('Escape');await page.locator('#undo').click();
    assert.equal(await mode(page),'navigate');assert.match(await page.locator('#pk-hinweis-text').textContent(),/^Pause – nächste wäre P2 /);await page.locator('#pk-weiter-setzen').click();assert.match(await chip(page),/setzen: P2 /);
   });
   await check(`${engine}: letzte Probe gesetzt und zurückgenommen – gleich wieder dran; Wiederholen beendet das Setzen`,async()=>{
    await tap(page,400,300);await until(page,p=>labels(p).length===2);await tap(page,600,500);await until(page,p=>labels(p).length===3);assert.equal(await mode(page),'navigate');
    await page.locator('#undo').click();assert.equal(await mode(page),'lab-place');assert.match(await chip(page),/setzen: P3 /);
    await page.locator('#redo').click();await until(page,p=>labels(p).length===3);assert.equal(await mode(page),'navigate');
    await page.keyboard.press('Control+z');assert.match(await chip(page),/setzen: P3 /);await tap(page,650,500);await until(page,p=>labels(p).length===3);
   });
   await check(`${engine}: Rückgängig nach „Neu platzieren“ – Punkt wieder da, nichts bleibt im Setzen hängen`,async()=>{
    await pk.zeilenMenue(page,'P1','replace');assert.match(await chip(page),/setzen: P1 /);await page.locator('#undo').click();await until(page,p=>labels(p).length===3);assert.equal(await mode(page),'navigate');
   });
   await check(`${engine}: „Löschen“ in der Probenkarte – Probe wieder unter „Offen“, Meldung mit „Rückgängig“`,async()=>{
    await (await pk.zeile(page,'P2')).click();await page.locator('#delete').click();
    let p=await until(page,p=>labels(p).length===2);assert.deepEqual(offen(p),['P2']);assert.equal(p.pending[0].raum,'EG Flur');
    assert.match(await page.locator('#proben-progress').textContent(),/^2 von 3 platziert$/);assert.match(await page.locator('#toast').textContent(),/^P2 aus dem Plan genommen, wieder unter „Offen“/);
    await pk.schritt(page,3);assert.match(await page.locator('#pk-offen-warnung').textContent(),/^1 Probe noch nicht im Plan/);await pk.schritt(page,2);
    await page.locator('#toast-undo').click();p=await until(page,p=>labels(p).length===3);assert.deepEqual(offen(p),[]);assert.equal(await page.locator('#toast').isVisible(),false);
   });
   await check(`${engine}: Entf ebenso; die nächste Änderung nimmt die Meldung weg, die Karte darunter bleibt bedienbar`,async()=>{
    await (await pk.zeile(page,'P2')).click();await page.keyboard.press('Delete');await until(page,p=>offen(p).join()==='P2');await page.locator('#toast-undo').waitFor();
    assert.equal(await page.locator('#toast').evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    await pk.modus(page,'fire');await tap(page,700,600);await until(page,p=>p.markers.some(m=>m.kind==='fire'));assert.equal(await page.locator('#toast').isVisible(),false);
    await page.locator('#undo').click();await page.locator('#undo').click();await until(page,p=>labels(p).length===3&&!offen(p).length);
   });
   await check(`${engine}: Zeilenmenü – „Zurück zu offen“ statt „Punkt löschen“; „Aus der Liste entfernen“ meldet sich mit „Rückgängig“`,async()=>{
    await pk.zeile(page,'P3');await page.locator('.pl-item[data-label="P3"] .pl-more').click();assert.deepEqual(await page.locator('.pl-menu button:visible').allTextContents(),['Im Plan zeigen','Neu platzieren','Zurück zu offen']);await page.locator('.pl-menu [data-act=back]').click();
    await until(page,p=>offen(p).join()==='P3');await pk.zeilenMenue(page,'P3','remove');await until(page,p=>!offen(p).length);assert.match(await page.locator('#toast').textContent(),/^P3 aus der Liste entfernt/);
    await page.locator('#toast-undo').click();await until(page,p=>offen(p).join()==='P3');
   });
   await check(`${engine}: eigene Probe wird wie bisher ganz gelöscht, mit Meldung`,async()=>{
    await pk.modus(page,'sample');await tap(page,800,200);let p=await until(page,p=>p.markers.some(m=>m.kind==='sample'&&!m.lab));const l=p.markers.find(m=>!m.lab).label;
    await page.locator('#delete').click();p=await until(page,p=>!p.markers.some(m=>!m.lab));assert.deepEqual(offen(p),['P3']);assert.match(await page.locator('#toast').textContent(),new RegExp(`^${l} gelöscht`));
   });
   await check(`${engine}: in LabelKit stornierte Probe kommt nach „Löschen“ nicht in die offene Liste`,async()=>{
    await einlesen(page,[probe(2,'EG Flur','Decke','Untersicht',{storniert:{am:'2026-10-21T08:00:00.000Z',kuerzel:'Xy',grund:'Test'}})]);await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});
    await (await pk.zeile(page,'P2')).click();await page.locator('#delete').click();const p=await until(page,p=>!labels(p).includes('P2'));assert.deepEqual(offen(p),['P3']);assert.match(await page.locator('#toast').textContent(),/^P2 gelöscht/);
   });
   assert.deepEqual(errors,[]);await context.close();},

  async()=>{const {context,page,errors}=await start(browser,DREI);const downloads=[];page.on('download',d=>downloads.push(d.suggestedFilename()));
   for(const ms of [120,350,650])await check(`${engine}: Doppelklick unten rechts (${ms} ms) geht nur einen Schritt weiter und speichert nichts`,async()=>{
    await pk.schritt(page,1);await page.waitForTimeout(2100);await doppelt(page,'#pk-haupt',ms);assert.equal(await pk.aktuell(page),'2');
    await page.waitForTimeout(2100);await doppelt(page,'#pk-haupt',ms);assert.equal(await pk.aktuell(page),'3');await page.waitForTimeout(1500);assert.deepEqual(downloads,[]);assert.equal(await page.locator('#pk-offen-warnung').isVisible(),true);
   });
   await check(`${engine}: ein neuer Klick danach speichert; die Tastatur ist nicht gebremst`,async()=>{
    await page.waitForTimeout(400);const d=page.waitForEvent('download');await page.locator('#pk-haupt').click();assert.match((await d).suggestedFilename(),/\.(pdf|png)$/);
    await pk.schritt(page,1);await page.locator('#pk-haupt').focus();await page.keyboard.press('Enter');assert.equal(await pk.aktuell(page),'2');await page.locator('#pk-haupt').focus();await page.keyboard.press('Enter');assert.equal(await pk.aktuell(page),'3');
   });
   assert.deepEqual(errors,[]);await context.close();},

  async()=>{const {context,page,errors}=await start(browser,null);
   await page.locator('#lab-files').setInputFiles([{name:'bericht.xml',mimeType:'application/xml',buffer:Buffer.from(labXML(['20,0','95,0','300,0'].map((r,i)=>({label:`P${i+1}`,ref:`Probe ${i+1}`,desc:'EG Flur, Decke, Untersicht, 600 cm²',art:'Wischprobe',labNr:`999-2099-0000100${i}`,datum:'2026-10-08',bericht:'AR-999-2099-000001-01',lines:[{p:'Summe 16 EPA-PAK exkl. BG',r,u:'µg/m²'}]}))))}]);
   await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});await pk.schritt(page,2);await page.locator('#weiter-chip').waitFor();for(const x of [200,400,600]){await tap(page,x,300);await page.waitForTimeout(150);}await until(page,p=>labels(p).length===3);
   await pk.ergebniskarte(page);await page.locator('#result-usage').selectOption('industrial');const feld=()=>page.locator('[data-cat-from]').nth(1);
   await check(`${engine}: Mausrad und Pfeiltasten ändern den Referenzwert nicht; die Spalte scrollt weiter; Tippen gilt`,async()=>{
    assert.equal(await feld().inputValue(),'100');const vorher=await savedProject(page);await feld().click();const b=await feld().boundingBox();await page.mouse.move(b.x+10,b.y+10);
    for(let i=0;i<5;i++){await page.mouse.wheel(0,-60);await page.waitForTimeout(60);}await page.waitForTimeout(200);assert.equal(await feld().inputValue(),'100');
    assert.ok(Math.abs((await feld().boundingBox()).y-b.y)>20,'Spalte hat gescrollt');
    await feld().focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowUp');await page.keyboard.press('Tab');assert.equal(await feld().inputValue(),'100');assert.deepEqual(await savedProject(page),vorher);
    await feld().fill('50');await page.keyboard.press('Tab');await page.waitForTimeout(200);assert.equal(await feld().inputValue(),'50');await until(page,p=>JSON.stringify(p.results).includes('"from":50'));
   });
   await check(`${engine}: Mausrad ändert „Nächste eigene Probe“ nicht`,async()=>{
    await pk.modus(page,'sample');const f=page.locator('#next'),v=await f.inputValue();await f.click();for(let i=0;i<4;i++){await page.mouse.wheel(0,-120);await page.waitForTimeout(60);}assert.equal(await f.inputValue(),v);
   });
   assert.deepEqual(errors,[]);await context.close();},

  async()=>{const lang=[probe(1,'EG Bad','Fliesen, sichtbar verrußt','Ansicht'),probe(2,'EG Flur','Türblatt, Holz, innen','Ansicht'),probe(3,'EG Küche','Deckenfläche, gestrichen, sichtbar verrußt','Untersicht'),probe(4,'EG Küche','Deckenfläche, gestrichen, ohne Belag','Untersicht'),probe(5,'EG Wohnzimmer','Fensterrahmen, Kunststoff, innen','Ansicht'),probe(6,'EG Wohnzimmer','Fensterrahmen, Kunststoff, außen','Ansicht')];
   const {context,page,errors}=await start(browser,lang);
   await check(`${engine}: Probenliste zeigt die ganze Beschreibung, nichts ragt über die Zeile`,async()=>{
    const t=await page.locator('.pl-item').evaluateAll(all=>all.map(e=>{const s=e.querySelector('.pl-text'),z=e.querySelector('.pl-row').getBoundingClientRect(),r=s.getBoundingClientRect();return {l:e.dataset.label,ganz:s.scrollWidth<=s.clientWidth+1&&s.scrollHeight<=s.clientHeight+1&&r.bottom<=z.bottom+1&&r.right<=z.right,text:s.textContent.replace(/\u00a0/g,' ')};}));
    assert.ok(t.every(x=>x.ganz),JSON.stringify(t));assert.equal(t.find(x=>x.l==='P4').text,'Deckenfläche · gestrichen · ohne Belag · Untersicht · 600 cm²');
   });
   await check(`${engine}: Menü einer unteren Zeile klappt nach oben auf und ist ganz sichtbar; oben klappt es wie bisher nach unten`,async()=>{
    for(const [x,y] of [[200,200],[300,200],[400,200],[500,200],[600,200],[700,200]]){await tap(page,x,y);await page.waitForTimeout(120);}await until(page,p=>labels(p).length===6);await pk.zeile(page,'P6').catch(()=>{});
    if(await page.locator('#pk-probe-zurueck').isVisible())await page.locator('#pk-probe-zurueck').click();await page.locator('#filter-platziert').click();
    const menue=async l=>{const i=page.locator(`.pl-item[data-label="${l}"]`);await i.evaluate(e=>e.scrollIntoView({block:'nearest'}));await i.locator('.pl-more').click();const r=await page.evaluate(l=>{const m=document.querySelector('.pl-item~.pl-menu').getBoundingClientRect(),z=document.querySelector(`.pl-item[data-label="${l}"]`).getBoundingClientRect(),f=document.getElementById('pk-fuss').getBoundingClientRect();return {oben:m.bottom<=z.top+1,unten:m.top>=z.bottom-1,sichtbar:m.top>=0&&m.bottom<=f.top+1};},l);return r;};
    let r=await menue('P6');assert.deepEqual(r,{oben:true,unten:false,sichtbar:true});await page.keyboard.press('Escape');
    r=await menue('P1');assert.deepEqual(r,{oben:false,unten:true,sichtbar:true});await page.keyboard.press('Escape');
    await menue('P6');await page.locator('.pl-menu [data-act=back]').click();await until(page,p=>offen(p).join()==='P6');
   });
   assert.deepEqual(errors,[]);await context.close();},
  async()=>{const {context,page,errors}=await start(browser,DREI,{width:390,height:844});
   await check(`${engine}: Handybreite – Meldung mit „Rückgängig“ passt ins Bild`,async()=>{
    await tap(page,300,300);await until(page,p=>labels(p).length===1);await page.keyboard.press('Escape');await pk.zeilenMenue(page,'P1','show');await page.locator('#delete').click();await until(page,p=>!labels(p).length);
    const b=await page.locator('#toast').boundingBox(),k=await page.locator('#toast-undo').boundingBox();assert.ok(b.x>=0&&b.x+b.width<=390&&k.x>=b.x&&k.x+k.width<=b.x+b.width,JSON.stringify([b,k]));await page.locator('#toast-undo').click();await until(page,p=>labels(p).length===1);
   });
   assert.deepEqual(errors,[]);await context.close();},
 ].map(f=>f()));
  const rot=gruppen.filter(g=>g.status==='rejected');for(const g of rot)console.error(g.reason);if(rot.length)throw rot[0].reason;
 }finally{await browser.close();}
}
