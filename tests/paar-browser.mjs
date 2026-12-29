// Doppelschild im Browser (ab 2.15.0): PAK- und Chloridprobe derselben Stelle – ein Tipp setzt beide, Schilder Kante an Kante,
// gemeinsam verschieben, trennen und zusammenlegen, nachträglich an einen Punkt anlegen, einzeln setzen, Rückgängig,
// Projektdatei, Ergebniskarte. Synthetische Daten. PK_BILDER=<Ordner> legt Bilder zum Ansehen ab.
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject,downloadedProject} from './runtime.mjs';
import {labXML} from './lab-fixtures.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
const tap=async(page,x,y)=>{const p=await toScreen(page,x,y);await page.mouse.click(p.x,p.y);};
async function until(page,test,what){let p;for(let i=0;i<60;i++){p=await savedProject(page);if(test(p))return p;await page.waitForTimeout(100);}assert.fail(`${what||'Projektstand'}: ${JSON.stringify({markers:p.markers.map(m=>m.label),pending:(p.pending||[]).map(r=>r.label)})}`);}
const bild=async(page,name)=>{if(process.env.PK_BILDER)await page.screenshot({path:`${process.env.PK_BILDER}/${name}.png`});};
const plan='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="white"/><g fill="none" stroke="#333" stroke-width="8"><rect x="60" y="60" width="1080" height="680"/><path d="M600 60V740M60 420H600"/></g></svg>';
const w=(id,nr,z2,cm2,mehr={})=>({id,_nr:nr,z2,z3:'Decke',z4:'Untersicht',cm2,matrix:'Wischprobe',datum:'2026-10-08',...mehr});
// P1 + P4 (übertragen) · P2 + P5 (gleiche Bezeichnung) · P3 allein
const pak=[w(11,1,'EG Küche',600),w(12,2,'EG Wohnen',600),w(13,3,'EG Flur',600)],chlorid=[w(21,4,'EG Küche',140,{sourcePakId:11}),w(22,5,'EG Wohnen',140)];
const datei=(p,c)=>[{name:'x_Daten.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:'5.18.0',projekt:{nr:''},proben:p,chloridProben:c}))}];
async function einlesen(page,files){page.once('dialog',d=>d.accept());await page.locator('#lab-files').setInputFiles(files);await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});}
const chipText=async page=>(await page.locator('#weiter-text').textContent())||'';
const punkt=(p,label)=>p.markers.find(m=>m.label===label);
/** Sichtbares Schild in Bildschirmpunkten (ohne die durchsichtige Tippfläche). */
const schild=(page,label)=>page.locator('#marks').evaluate((g,label)=>{const m=[...g.querySelectorAll(':scope > [data-id]')].find(m=>[...m.querySelectorAll('text')].some(t=>t.textContent===label)),t=[...m.querySelectorAll('text')].find(t=>t.textContent===label),f=t.previousElementSibling.lastElementChild.getBoundingClientRect();return {x0:f.left,x1:f.right,y0:f.top,y1:f.bottom,cx:(f.left+f.right)/2,cy:(f.top+f.bottom)/2,b:f.width};},label);
const kanteAnKante=async(page,a,b)=>{const p=await schild(page,a),q=await schild(page,b);assert.ok(Math.abs(p.x1-q.x0)<2.5&&Math.abs(p.cy-q.cy)<1,`${a}/${b}: ${JSON.stringify([p,q])}`);return [p,q];};
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
for(const engine of engines){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/?weiter-default`);
  await page.locator('#file').setInputFiles({name:'eg.svg',mimeType:'image/svg+xml',buffer:Buffer.from(plan)});await page.locator('#welcome').waitFor({state:'hidden'});
  await pk.spalte(page);await einlesen(page,datei(pak,chlorid));

  await check(`${engine}: Hinweis nennt beide Proben, die Liste zeigt das Gegenstück`,async()=>{
   await page.locator('[data-plabel="P1"]').click();
   assert.equal(await chipText(page),'Als Nächstes setzen: P1 + P4 · EG Küche · Decke · Untersicht · einfach in den Plan tippen');
   assert.equal(await page.locator('#weiter-einzeln').isVisible(),true);
   assert.equal(await page.locator('[data-plabel][aria-pressed=true]').count(),2,'beide Zeilen hervorgehoben');
   assert.match(await page.locator('[data-plabel="P1"]').textContent(),/PAK mit P4/);assert.match(await page.locator('[data-plabel="P4"]').textContent(),/Chlorid mit P1/);
   await bild(page,'01-hinweis');
  });
  await check(`${engine}: ein Tipp setzt beide auf dieselbe Stelle, Schilder Kante an Kante, weiter mit dem nächsten Raum`,async()=>{
   await tap(page,300,240);const p=await until(page,p=>p.markers.length===2),a=punkt(p,'P1'),c=punkt(p,'P4');
   assert.deepEqual([c.x,c.y,c.lx,c.ly],[a.x,a.y,a.x,a.y]);assert.equal(c.paar,a.id);assert.equal(c.shape,'square');assert.equal(p.pending.length,3);
   await kanteAnKante(page,'P1','P4');assert.doesNotMatch(await chipText(page),/P1|P4/);
  });
  await check(`${engine}: einzelne Probe bleibt einzeln, zweites Paar über die gleiche Bezeichnung`,async()=>{
   await page.locator('[data-plabel="P3"]').click();assert.match(await chipText(page),/setzen: P3 · EG Flur/);assert.equal(await page.locator('#weiter-einzeln').isVisible(),false);
   await tap(page,300,560);await until(page,p=>p.markers.length===3);
   assert.match(await chipText(page),/P2 \+ P5 · EG Wohnen/);await tap(page,900,400);
   const p=await until(page,p=>p.markers.length===5);assert.deepEqual(p.pending||[],[]);await kanteAnKante(page,'P2','P5');await bild(page,'02-gesetzt');
  });
  await check(`${engine}: Rückgängig nimmt beide zusammen zurück`,async()=>{
   await page.locator('#undo').click();let p=await until(page,p=>p.markers.length===3);assert.deepEqual(p.pending.map(r=>r.label).sort(),['P2','P5']);
   await page.locator('#redo').click();p=await until(page,p=>p.markers.length===5);assert.equal(punkt(p,'P5').paar,punkt(p,'P2').id);
  });
  await check(`${engine}: Punkte verschieben bewegt beide, egal an welchem Schild gezogen wird`,async()=>{
   await pk.modus(page,'edit');
   for(const [label,dx] of [['P5',60],['P2',-90]]){const v=await savedProject(page),s=await schild(page,label);await page.mouse.move(s.cx,s.cy);await page.mouse.down();await page.mouse.move(s.cx+dx,s.cy+20,{steps:5});await page.mouse.up();
    const n=await until(page,p=>punkt(p,'P2').x!==punkt(v,'P2').x);assert.deepEqual([punkt(n,'P5').x,punkt(n,'P5').y],[punkt(n,'P2').x,punkt(n,'P2').y]);assert.equal(Math.sign(punkt(n,'P2').x-punkt(v,'P2').x),Math.sign(dx));
    const [a,c]=await kanteAnKante(page,'P2','P5'),z=label==='P5'?c:a;assert.ok(Math.abs(z.cx-s.cx-dx)<6,'das Schild folgt dem Zeiger');}
  });
  await check(`${engine}: Karte nennt das Gegenstück; Trennen und wieder Zusammenlegen`,async()=>{
   assert.equal(await page.locator('#paar-row').isVisible(),true);assert.equal(await page.locator('#paar-text').textContent(),'Zusammen mit P5 (gleiche Stelle)');await bild(page,'03-karte');
   await page.locator('#paar').click();let p=await until(page,p=>punkt(p,'P2').x!==punkt(p,'P5').x);assert.equal(punkt(p,'P5').paar,undefined);
   assert.equal(await page.locator('#paar').textContent(),'Mit P5 zusammenlegen');await bild(page,'04-getrennt');const x=punkt(p,'P2').x;
   await page.locator('#paar').click();p=await until(page,p=>punkt(p,'P2').x===punkt(p,'P5').x);assert.equal(punkt(p,'P2').x,x,'der gewählte Punkt bleibt liegen');assert.equal(punkt(p,'P5').paar,punkt(p,'P2').id);
  });
  await check(`${engine}: Schild versetzen und wieder an den Punkt gilt für beide`,async()=>{
   await page.locator('#offset').click();let p=await until(page,p=>punkt(p,'P2').lx!==punkt(p,'P2').x);assert.deepEqual([punkt(p,'P5').lx,punkt(p,'P5').ly],[punkt(p,'P2').lx,punkt(p,'P2').ly]);
   await kanteAnKante(page,'P2','P5');assert.equal(await page.locator(`#marks > [data-id="${punkt(p,'P5').id}"] > path`).count(),0,'nur eine Hinweislinie');await bild(page,'05-versetzt');
   await page.locator('#recenter').click();p=await until(page,p=>punkt(p,'P2').lx===punkt(p,'P2').x);assert.equal(punkt(p,'P5').lx,punkt(p,'P5').x);
  });
  await check(`${engine}: Projektdatei behält das Doppelschild`,async()=>{
   const file=await downloadedProject(page);assert.equal(punkt(file,'P4').paar,punkt(file,'P1').id);assert.equal(file.version,4);
   await page.locator('#undo').click();await until(page,p=>punkt(p,'P2').lx!==punkt(p,'P2').x);await page.locator('#project-file').setInputFiles({name:'x.probenplan',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
   await page.locator('#replace-yes').click();const p=await until(page,p=>punkt(p,'P2').lx===punkt(p,'P2').x);assert.equal(punkt(p,'P4').paar,punkt(p,'P1').id);await kanteAnKante(page,'P1','P4');
  });
  await check(`${engine}: gelöschte Probe – die andere bleibt einzeln; ② „Zurück“ und Tipp auf den Punkt legt sie wieder an`,async()=>{
   await pk.zeilenMenue(page,'P4','back');let p=await until(page,p=>p.pending?.length===1);assert.equal(p.pending[0].paar,'P1');
   await pk.zeile(page,'P4',{filter:'offen'});await page.locator('[data-plabel="P4"]').click();assert.match(await chipText(page),/in den Plan oder auf P1 tippen/);await bild(page,'06-anlegen');
   const s=await schild(page,'P3');await page.mouse.click(s.cx,s.cy);await page.waitForTimeout(200);assert.equal((await savedProject(page)).markers.length,4,'Tipp auf einen fremden Punkt setzt weiterhin nichts');
   const q=await schild(page,'P1');await page.mouse.click(q.cx,q.cy);p=await until(page,p=>p.markers.length===5);assert.equal(punkt(p,'P4').paar,punkt(p,'P1').id);await kanteAnKante(page,'P1','P4');
  });
  await check(`${engine}: Ergebniskarte – Wertkästchen am Doppelschild, jede Probe behält ihre Bewertung; Ausgabe als Bild`,async()=>{
   const SUM='Summe 16 EPA-PAK exkl. BG',U='µg/100 cm²',art='Wischprobe',datum='2026-10-08',wert={P1:'3,2',P2:'1.300,0',P3:'0,8'},raum={P1:'EG Küche',P2:'EG Wohnen',P3:'EG Flur'};
   const rows=Object.entries(wert).map(([label,r],i)=>({label,ref:`Probe ${label.slice(1)}`,desc:`${raum[label]}, Decke, Untersicht, 600 cm²`,art,labNr:`999-2099-0000100${i}`,datum,bericht:'AR-999-2099-000001-01',lines:[{p:SUM,r,u:U}]}));
   await page.keyboard.press('Escape');await page.locator('#lab-files').setInputFiles([{name:'bericht.xml',mimeType:'application/xml',buffer:Buffer.from(labXML(rows))}]);await page.getByRole('button',{name:/Werte an 3 Punkte übernehmen|Alle Konflikte: Aktualisieren/}).click();await bild(page,'07-einlesen');await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});
   await pk.schritt(page,3);await page.locator('#value-labels').check();await page.locator('#marks text',{hasText:'1.300,0'}).first().waitFor();await page.waitForTimeout(300);await bild(page,'08-werte');
   const p=await savedProject(page);for(const l of ['P4','P5'])assert.equal(await page.locator(`#marks > [data-id="${punkt(p,l).id}"]`).count(),1);
   await page.locator('#value-labels').uncheck();await page.waitForTimeout(200);await bild(page,'09-farben');await kanteAnKante(page,'P1','P4');
   const dl=page.waitForEvent('download');await pk.ausgeben(page);const d=await dl;assert.ok(await d.path());if(process.env.PK_BILDER)await d.saveAs(`${process.env.PK_BILDER}/${d.suggestedFilename()}`);
  });
  assert.deepEqual(errors,[]);

  await check(`${engine}: „Einzeln setzen“ – beide nacheinander an verschiedene Stellen; Ziehen aus der Liste setzt das Paar`,async()=>{
   const page=await (await browser.newContext({viewport:{width:1440,height:900}})).newPage();await page.goto(`${base}/?weiter-default`);
   await page.locator('#file').setInputFiles({name:'eg.svg',mimeType:'image/svg+xml',buffer:Buffer.from(plan)});await page.locator('#welcome').waitFor({state:'hidden'});await pk.spalte(page);await einlesen(page,datei(pak,chlorid));
   await page.locator('[data-plabel="P1"]').click();await page.locator('#weiter-einzeln').click();assert.match(await chipText(page),/setzen: P1 · EG Küche/);
   await tap(page,200,200);await until(page,p=>p.markers.length===1);assert.match(await chipText(page),/setzen: P4 · EG Küche/);await tap(page,450,200);
   let p=await until(page,p=>p.markers.length===2);assert.equal(punkt(p,'P4').paar,undefined);
   const r=await page.locator('[data-plabel="P2"]').boundingBox(),t=await toScreen(page,900,400);await page.mouse.move(r.x+20,r.y+15);await page.mouse.down();await page.mouse.move(t.x,t.y,{steps:8});assert.equal(await page.locator('#lab-drag-ghost').textContent(),'P2 + P5');await page.mouse.up();
   p=await until(page,p=>p.markers.length===4);assert.equal(punkt(p,'P5').paar,punkt(p,'P2').id);await page.context().close();
  });
  console.log(`${engine}: Doppelschild geprüft`);
 }finally{await browser.close();}
}
