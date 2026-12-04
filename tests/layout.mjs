// Layout 2.0 (einfache Oberfläche): Kopfband kompakt 56 px, Karte randlos zwischen Kopfband und Fußleiste, Schritte schweben auf der Karte.
// Kartenanteil je Schritt bei 1366 × 658 und 1920 × 1080, Spalte rechts zu/offen; Spalte beim ersten Start offen, danach gemerkt (L);
// Kürzel wechseln in ihren Schritt; „Einpassen“ legt den Plan unter die schwebenden Leisten. Synthetischer Plan.
// 2.11.0: Zeichnen (Skizze und Nachzeichnung) – schmale Werkzeugzeile oben (≤ 52 px, einzeilig), die Felder des Gewählten liegen nicht über
// der Zeichenfläche, eine frisch eingepasste Skizze nutzt mindestens 80 % der Kartenhöhe.
import * as pk from './pk-ui.mjs';
import {chromium,webkit} from './runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><rect width="800" height="560" fill="white"/><path d="M40 40H760V520H40Z" fill="none" stroke="black" stroke-width="8"/></svg>');
const share=page=>page.evaluate(()=>{const r=document.getElementById('stage').getBoundingClientRect();return r.width*r.height/(innerWidth*innerHeight);});
const panelOpen=page=>page.locator('#side-panel').isVisible();
const box=(page,sel)=>page.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};});
async function check(name,fn){await fn();console.log(`OK ${name}`);}
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const page=await browser.newPage({viewport:{width:1366,height:658},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/?layout-default`);
  await page.locator('#file').setInputFiles({name:'raum.svg',mimeType:'image/svg+xml',buffer:svg});await page.locator('#welcome').waitFor({state:'hidden'});
  await check(`${engine}: Kopfband 56 px, Karte randlos bis zur Fußleiste, keine Seitenscrollleiste; Spalte beim ersten Start offen`,async()=>{
   const band=await box(page,'#mosaikLeiste'),stage=await box(page,'#stage'),fuss=await box(page,'#pk-fuss');
   assert.equal(Math.round(band.height),56,'Kopfband kompakt');assert.ok(Math.abs(stage.top-band.bottom)<=1,`Karte direkt unter dem Kopfband (${stage.top}/${band.bottom})`);
   assert.ok(Math.abs(stage.bottom-fuss.top)<=1,'Karte bis an die Fußleiste');assert.ok(fuss.height<=66,`Fußleiste ${fuss.height}`);assert.equal(Math.round(stage.left),0,'Karte bis an den linken Rand – keine Werkzeugleiste');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
   assert.equal(await panelOpen(page),true,'erster Start: Spalte offen');assert.equal(await pk.aktuell(page),'1','frischer Plan: Schritt ①');
  });
  for(const [w,h,zu,offen] of [[1366,658,.80,.62],[1920,1080,.87,.73]]){
   await page.setViewportSize({width:w,height:h});
   for(const s of [1,2,3]){
    await check(`${engine}: ${w} × ${h}, Schritt ${s}: Kartenanteil Spalte offen ≥ ${Math.round(offen*100)} %, zu ≥ ${Math.round(zu*100)} %`,async()=>{
     await pk.schritt(page,s);await pk.spalte(page);const a=await share(page);assert.ok(a>=offen,`offen ${a}`);
     await page.locator('#panel-close').click();const b=await share(page);assert.ok(b>=zu,`zu ${b}`);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),true,'keine Scrollleiste');
     await page.locator('#panel-toggle').click();assert.equal(await panelOpen(page),true,'Lasche öffnet die Spalte');
    });
   }
  }
  await page.setViewportSize({width:1366,height:658});
  await check(`${engine}: „Einpassen“ legt den Plan unter die Schritte und über Hinweiskarte und Zoom`,async()=>{
   await pk.schritt(page,2);await page.locator('#fit').click();const plan=await box(page,'#plan-view'),oben=await box(page,'#pk-oben'),zoom=await box(page,'.zoom-controls');
   assert.ok(plan.top>=oben.bottom-1,`Plan ${plan.top} unter den Schritten ${oben.bottom}`);assert.ok(plan.bottom<=zoom.top+1,`Plan ${plan.bottom} über dem Zoom ${zoom.top}`);
  });
  await check(`${engine}: Kürzel wechseln in ihren Schritt (P → ②, C → ①), Setzen öffnet keine Spalte, Auswahl zeigt „Probe P1“`,async()=>{
   await page.locator('#panel-close').click();await pk.schritt(page,3);
   await page.keyboard.press('p');assert.equal(await pk.aktuell(page),'2');assert.equal(await page.locator('button[data-mode="sample"]').getAttribute('aria-pressed'),'true');
   const stage=await page.locator('#drawing').boundingBox(),at=(fx,fy)=>({x:stage.x+stage.width*fx,y:stage.y+stage.height*fy});
   const p1=at(.4,.5);await page.mouse.click(p1.x,p1.y);await page.keyboard.press('b');await page.mouse.click(...Object.values(at(.6,.5)));
   assert.equal(await page.locator('button[data-mode="fire"]').getAttribute('aria-pressed'),'true');assert.equal(await panelOpen(page),false);
   await page.keyboard.press('Escape');await page.keyboard.press('e');await page.mouse.click(p1.x,p1.y);
   await page.locator('#inspector').waitFor();assert.equal(await panelOpen(page),true);assert.equal(await page.locator('#label').inputValue(),'P1');
   assert.equal((await page.locator('#pk-probe-titel').textContent()).trim(),'Probe P1');
   await page.keyboard.press('Escape');await page.keyboard.press('c');assert.equal(await pk.aktuell(page),'1','C wechselt nach ①');await page.locator('#crop-actions').waitFor();
   assert.equal(await page.locator('#pk-oben').isVisible(),false,'Schritte sind während des Zuschnitts ausgeblendet');
   await page.locator('#crop-cancel').click();assert.equal(await page.locator('#pk-oben').isVisible(),true);
  });
  await check(`${engine}: L klappt die Spalte um, Zustand bleibt nach Neuladen erhalten, Eingaben lösen keine Kürzel aus`,async()=>{
   await pk.spalte(page);await page.keyboard.press('l');assert.equal(await panelOpen(page),false);
   await page.reload();await page.locator('#welcome').waitFor({state:'hidden'});assert.equal(await panelOpen(page),false);
   await page.locator('#panel-toggle').click();assert.equal(await panelOpen(page),true);await page.reload();await page.locator('#welcome').waitFor({state:'hidden'});assert.equal(await panelOpen(page),true);
   await pk.schritt(page,3);await page.locator('#report').focus();await page.keyboard.press('b');assert.equal(await pk.aktuell(page),'3','Tippen im Feld wechselt nicht den Schritt');
  });
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}

// ---- 2.11.0: Zeichnen – Werkzeugzeile oben, alles andere rechts ----
/** Werkzeugzeile: Höhe und ob alle sichtbaren Knöpfe in einer Zeile stehen. */
const zeile=(page,sel)=>page.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect(),tops=[...e.querySelectorAll('button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height>0).map(b=>Math.round(b.getBoundingClientRect().top));return {height:r.height,zeilen:new Set(tops.map(t=>Math.round(t/6))).size,spanne:tops.length?Math.max(...tops)-Math.min(...tops):0};});
/** Sichtbare Bedienelemente eines Feldblocks, die über der Zeichenfläche liegen (Rechtecke schneiden sich). */
const ueberKarte=(page,sel)=>page.evaluate(sel=>{const d=document.getElementById('drawing').getBoundingClientRect(),block=document.querySelector(sel);if(!block||!block.offsetParent)return ['Block nicht sichtbar: '+sel];
 return [...block.querySelectorAll('input,select,button,textarea')].filter(e=>e.offsetParent).map(e=>({id:e.id||e.textContent.trim(),r:e.getBoundingClientRect()})).filter(({r})=>r.width&&r.right>d.left&&r.left<d.right&&r.bottom>d.top&&r.top<d.bottom).map(x=>x.id);},sel);
const anteil=page=>page.evaluate(()=>{const d=document.getElementById('drawing').getBoundingClientRect(),p=document.getElementById('base-plan').getBoundingClientRect();return {anteil:p.height/d.height,oben:p.top,unten:p.bottom,kartenOben:d.top,kartenUnten:d.bottom};});
const plan2=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><rect width="800" height="560" fill="white"/><path d="M40 40H760V520H40Z M40 280H400V520 M400 40V280H760" fill="none" stroke="black" stroke-width="8"/></svg>');
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  for(const [w,h] of [[1366,658],[1920,1080]]){
   const page=await browser.newPage({viewport:{width:w,height:h}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.locator('#welcome-sketch').click();await page.locator('#sketch-actions').waitFor();
   if(!await page.locator('#sketch-list').isVisible())await page.locator('#sketch-list-open').click();
   await page.locator('#sketch-list').fill('Flur\nKüche Brandraum\nWohnzimmer\nBad');await page.locator('#sketch-list-make').click();
   await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
   await check(`${engine}: ${w} × ${h}, Skizze: Werkzeugzeile ≤ 52 px und einzeilig, frisch eingepasst ≥ 80 % der Kartenhöhe, Felder des gewählten Raums nicht über der Zeichenfläche`,async()=>{
    await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await page.waitForTimeout(150);
    const z=await zeile(page,'#sketch-actions');assert.ok(z.height<=52,`Werkzeugzeile ${z.height} px hoch`);assert.equal(z.zeilen,1,`Werkzeugzeile einzeilig (Spanne ${z.spanne} px)`);
    const a=await anteil(page);assert.ok(a.anteil>=.8,`Skizze nutzt ${Math.round(a.anteil*100)} % der Kartenhöhe`);assert.ok(a.oben>=a.kartenOben-1&&a.unten<=a.kartenUnten+1,'Skizze ganz sichtbar');
    await page.locator('[data-sketch-tool="select"]').click();const b=await page.locator('#base-plan').boundingBox();await page.mouse.click(b.x+b.width*.22,b.y+b.height*.26);
    await page.locator('#sketch-name').waitFor();assert.equal(await page.locator('#sketch-name').inputValue(),'Flur');
    assert.deepEqual(await ueberKarte(page,'#sketch-room-fields'),[],'kein Feld des gewählten Raums über der Zeichenfläche');
    const z2=await zeile(page,'#sketch-actions');assert.ok(z2.height<=52&&z2.zeilen===1,'mit gewähltem Raum bleibt die Werkzeugzeile eine Zeile');
    await page.keyboard.press('Escape');await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
   });
   await page.close();
   const p2=await browser.newPage({viewport:{width:w,height:h}});p2.on('pageerror',e=>errors.push(e.message));
   await p2.goto(base);await p2.locator('#file').setInputFiles({name:'wohnung.svg',mimeType:'image/svg+xml',buffer:plan2});await p2.locator('#welcome').waitFor({state:'hidden'});
   await check(`${engine}: ${w} × ${h}, Nachzeichnung: Werkzeugzeile ≤ 52 px und einzeilig, Plan ≥ 80 % der Kartenhöhe, Felder des gewählten Raums nicht über der Zeichenfläche`,async()=>{
    await pk.vorbereiten(p2,'trace-edit');await p2.locator('#trace-actions').waitFor();await p2.waitForTimeout(150);
    const z=await zeile(p2,'#trace-actions');assert.ok(z.height<=52,`Werkzeugzeile ${z.height} px hoch`);assert.equal(z.zeilen,1,`Werkzeugzeile einzeilig (Spanne ${z.spanne} px)`);
    const a=await anteil(p2);assert.ok(a.anteil>=.8,`Plan nutzt ${Math.round(a.anteil*100)} % der Kartenhöhe`);
    const b=await p2.locator('#base-plan').boundingBox();await p2.mouse.move(b.x+b.width*.08,b.y+b.height*.55);await p2.mouse.down();await p2.mouse.move(b.x+b.width*.3,b.y+b.height*.75,{steps:4});await p2.mouse.move(b.x+b.width*.45,b.y+b.height*.9,{steps:4});await p2.mouse.up();
    await p2.locator('#trace-name').waitFor();assert.deepEqual(await ueberKarte(p2,'#trace-room-fields'),[],'kein Feld des gewählten Raums über der Zeichenfläche');
    const z2=await zeile(p2,'#trace-actions');assert.ok(z2.height<=52&&z2.zeilen===1,'mit gewähltem Raum bleibt die Werkzeugzeile eine Zeile');
   });
   await p2.close();assert.deepEqual(errors,[]);
  }
 }finally{await browser.close();}
}
