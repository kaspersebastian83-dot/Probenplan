// Objekte (ab 2.10.0): Werkzeug „Objekt“ in Skizze und Nachzeichnung – Bedienung im Browser, nur erfundene Daten.
//  • Aufziehen (Rechteck, Rund: fast quadratisch → Kreis, gestreckt → Oval), benennen, verschieben, Größe am Griff unten rechts, duplizieren, löschen,
//    je Aktion ein Rückgängig-Schritt; Format 9 nur mit Objekten, nie herabgesetzt.
//  • Wände rasten nicht an Objekten; „geprüft“ bleibt nach Objekt-Änderungen; eine Probe auf einem Objekt bekommt nichts vom Objekt.
//  • Nachzeichnung nur aus Objekten: kein Prüfschritt, bleibt in der Datei, Schalter in ② da; „Nachzeichnung löschen …“ nimmt Objekte mit und nennt sie.
//  • Namensliste: Startnamen, eigene zuerst (aus dem Browser nach Neuladen, aus einem anderen Plan im Projekt).
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject,downloadedProject,openExport} from './runtime.mjs';
import {syntheticPNG} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
async function drag(page,a,b){const p=await toScreen(page,...a),q=await toScreen(page,...b);await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move((p.x+q.x)/2,(p.y+q.y)/2,{steps:3});await page.mouse.move(q.x,q.y,{steps:3});await page.mouse.up();}
async function tap(page,x,y){const p=await toScreen(page,x,y);await page.mouse.click(p.x,p.y);}
const fokus=(page,id)=>page.waitForFunction(id=>document.activeElement?.id===id,id,{timeout:3000});
const blur=page=>page.evaluate(()=>document.activeElement?.blur());
const near=(a,b,tol,what)=>assert.ok(Math.abs(a-b)<=tol,`${what}: ${a} ≈ ${b}`);
const OBJ_HINT='Objekt: Rechteck oder Kreis aufziehen und benennen. Lang und schmal für Kanäle und Trassen.';
const START=['Notstromaggregat','Schaltschrank','Lüftungskanal','Kabeltrasse','Maschine','Regal','Tank','Trafo','USV/Batterie','Serverschrank','Lüftungsgerät'];
const vorschlaege=page=>page.locator('#objekt-namen option').evaluateAll(o=>o.map(x=>x.value));
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
for(const engine of engines){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});await context.addInitScript(()=>{try{localStorage.setItem('plankit-schnellskizze','0');}catch{}});
  const errors=[];context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  /* ===================== Skizze ===================== */
  let page=await context.newPage();await page.goto(base);
  const sk=async()=>(await savedProject(page)).plan.sketch;
  await check(`${engine}: Skizze – „Objekt“ steht zwischen Fenster und Text; Hinweissatz; ohne Auswahl nur die Form fürs nächste Objekt`,async()=>{
   await page.locator('#welcome-sketch').click();await page.locator('#sketch-actions').waitFor();
   await drag(page,[100,600],[1300,1400]);await fokus(page,'sketch-name');await page.locator('#sketch-name').fill('Technikraum');await page.keyboard.press('Enter');
   assert.deepEqual(await page.locator('[data-sketch-tool]').evaluateAll(b=>b.map(x=>x.dataset.sketchTool)),['room','wall','door','window','object','text','select']);
   await blur(page);await page.locator('[data-sketch-tool="object"]').click();
   assert.equal(await page.locator('#sketch-hint').textContent(),OBJ_HINT);
   assert.ok(await page.locator('#sketch-obj-fields').isVisible());assert.match(await page.locator('#sketch-obj-titel').textContent(),/neue Objekte/);
   assert.equal(await page.locator('#sketch-obj-name').isVisible(),false);assert.equal(await page.locator('#sketch-obj-dup').isVisible(),false);
   assert.ok((await savedProject(page)).version<9,'ohne Objekte bisheriges Format');
  });
  await check(`${engine}: Skizze – Rechteck aufziehen: gewählt, Fokus im Namensfeld, benennen; Format 9; Leiste eine Zeile`,async()=>{
   await drag(page,[200,700],[500,850]);await fokus(page,'sketch-obj-name');
   assert.match(await page.locator('#sketch-obj-titel').textContent(),/Objekt gewählt/);
   await page.locator('#sketch-obj-name').fill('Notstromaggregat 1');await page.keyboard.press('Enter');
   const p=await savedProject(page),o=p.plan.sketch.objects[0];
   assert.deepEqual({name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,round:o.round},{name:'Notstromaggregat 1',x:200,y:700,w:300,h:150,round:undefined});assert.equal(p.version,9);
   assert.deepEqual(Object.keys(o).sort(),['h','id','name','w','x','y'],'keine Maße, keine Art');
   const zeile=id=>page.locator(id).evaluate(e=>{const t=[...e.children].filter(c=>c.offsetParent).map(c=>c.getBoundingClientRect());return Math.max(...t.map(r=>r.top))-Math.min(...t.map(r=>r.top));});
   assert.ok(await zeile('#sketch-obj-fields')<12,'„Objekt gewählt“ ist eine Zeile');
   assert.doesNotMatch(await page.locator('#sketch-obj-fields').textContent(),/\bm\b|m²|Breite|Tiefe/,'keine Maße am Objekt');
  });
  await check(`${engine}: Skizze – Rund: fast quadratisch rastet auf Kreis, gestreckt bleibt Oval; die zuletzt gewählte Form gilt fürs nächste Objekt`,async()=>{
   await page.keyboard.press('Escape');await page.locator('[data-obj-ziel="sketch"][data-obj-form="round"]').click();
   assert.equal((await sk()).objects[0].round,undefined,'ohne Auswahl ändert die Form nichts Vorhandenes');
   await drag(page,[800,1100],[920,1210]);await fokus(page,'sketch-obj-name');await page.locator('#sketch-obj-name').fill('Tank');await page.keyboard.press('Enter');
   let o=(await sk()).objects[1];assert.equal(o.round,true);assert.equal(o.w,120);assert.equal(o.h,120,'110 zu 120 (8 %): Kreis');
   await page.keyboard.press('Escape');await drag(page,[1000,1100],[1200,1200]);await fokus(page,'sketch-obj-name');
   o=(await sk()).objects[2];assert.equal(o.round,true,'Form gemerkt');assert.equal(o.w,200);assert.equal(o.h,100,'gestreckt: Oval');
   assert.equal(await page.locator('[data-obj-ziel="sketch"][data-obj-form="round"]').getAttribute('aria-pressed'),'true');
   await page.locator('[data-obj-ziel="sketch"][data-obj-form="rect"]').click();assert.equal((await sk()).objects[2].round,undefined,'Form am gewählten Objekt umgestellt');
   await page.keyboard.press('Control+z');assert.equal((await sk()).objects[2].round,true,'Rückgängig: Form');
  });
  await check(`${engine}: Skizze – Auswählen: verschieben, Größe nur am Griff unten rechts, duplizieren, löschen (Knopf und Entf), je ein Rückgängig-Schritt`,async()=>{
   await page.locator('[data-sketch-tool="select"]').click();
   await drag(page,[350,775],[452,873]);let o=(await sk()).objects[0];assert.equal(o.x,300);assert.equal(o.y,800);assert.equal(o.w,300,'Größe bleibt');
   await drag(page,[600,950],[702,998]);o=(await sk()).objects[0];assert.equal(o.x,300,'obere linke Ecke bleibt');assert.equal(o.w,400);assert.equal(o.h,200);
   await page.keyboard.press('Control+z');o=(await sk()).objects[0];assert.equal(o.w,300);assert.equal(o.x,300);
   await page.keyboard.press('Control+z');o=(await sk()).objects[0];assert.equal(o.x,200,'jede Aktion ein Schritt');
   await tap(page,350,775);await page.locator('#sketch-obj-dup').click();
   let s=await sk();assert.equal(s.objects.length,4);const d=s.objects[3];assert.equal(d.name,'Notstromaggregat 1','Name unverändert, kein Durchzählen');assert.equal(d.x,250);assert.equal(d.y,750);assert.notEqual(d.id,s.objects[0].id);
   assert.match(await page.locator('#sketch-obj-titel').textContent(),/Objekt gewählt/,'Kopie ist gewählt');
   await page.locator('#sketch-obj-delete').click();assert.equal((await sk()).objects.length,3);
   await page.keyboard.press('Control+z');assert.equal((await sk()).objects.length,4,'Löschen zurück');await page.keyboard.press('Control+z');assert.equal((await sk()).objects.length,3,'Duplizieren zurück');
   await tap(page,1100,1150);await blur(page);await page.keyboard.press('Delete');s=await sk();assert.equal(s.objects.length,2,'Entf');assert.ok(!s.objects.some(x=>x.w===200&&x.h===100));
   await page.keyboard.press('Control+z');assert.equal((await sk()).objects.length,3);
   assert.match(await page.locator('#sketch-count').textContent(),/3 Objekte/);
  });
  await check(`${engine}: Skizze – Objekte liegen über dem Raum (Tipp trifft das Objekt), Raum darunter bleibt antippbar`,async()=>{
   await tap(page,860,1160);assert.match(await page.locator('#sketch-obj-titel').textContent(),/Objekt gewählt/);assert.equal(await page.locator('#sketch-obj-name').inputValue(),'Tank');
   await tap(page,700,1300);assert.ok(await page.locator('#sketch-room-fields').isVisible(),'Raum');assert.equal(await page.locator('#sketch-obj-fields').isVisible(),false);
  });
  await check(`${engine}: Skizze – Name eintippen und gleich ein anderes Objekt antippen: der Name bleibt am ersten Objekt`,async()=>{
   await tap(page,860,1160);await page.locator('#sketch-obj-name').fill('Tank A');await tap(page,1100,1150);
   const o=(await sk()).objects;assert.equal(o.find(x=>x.w===120).name,'Tank A');assert.equal(o.find(x=>x.w===200).name,'','das zweite Objekt bleibt ohne Namen');
   assert.equal(await page.locator('#sketch-obj-name').inputValue(),'');await page.keyboard.press('Control+z');assert.equal((await sk()).objects.find(x=>x.w===120).name,'Tank');
   await tap(page,700,1300);   // Raum wählen (Esc im nächsten Schritt hebt die Auswahl auf, statt die Skizze zu schließen)
  });
  let skizzenDatei;
  await check(`${engine}: Skizze fertig – Planbild enthält Objekte (unter den Wänden), Zuschnitt schneidet nichts ab und nimmt Objekte mit`,async()=>{
   await page.keyboard.press('Escape');await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
   const p=await savedProject(page),r=p.plan.sketch.rooms[0],svg=Buffer.from(p.plan.data.split(',')[1],'base64').toString('utf8');
   const o=p.plan.sketch.objects[0];assert.equal(o.x-r.x,100,'mit dem Raum verschoben');assert.equal(o.y-r.y,100);
   assert.match(svg,/Notstromaggregat 1/);assert.match(svg,/>Tank</);assert.ok(svg.indexOf('>Tank<')<svg.indexOf('stroke-width="12"'));
   for(const x of p.plan.sketch.objects){assert.ok(x.x+x.w<=p.plan.width&&x.y+x.h<=p.plan.height,'in der Fläche');}
   skizzenDatei=await downloadedProject(page);assert.equal(skizzenDatei.version,9);
  });
  await check(`${engine}: Skizze – letztes Objekt gelöscht: Feld weg, Format bleibt 9 (nie herabgesetzt)`,async()=>{
   await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();
   for(let i=0;i<3;i++){const o=(await sk()).objects[0];await page.locator('[data-sketch-tool="select"]').click();await tap(page,o.x+o.w/2,o.y+o.h/2);await blur(page);await page.keyboard.press('Delete');}
   const p=await savedProject(page);assert.equal(p.plan.sketch.objects,undefined);assert.equal(p.version,9);
   for(let i=0;i<3;i++)await page.keyboard.press('Control+z');assert.equal((await sk()).objects.length,3,'Rückgängig holt sie zurück');
  });
  await check(`${engine}: Namensliste – Startnamen; danach eigene zuerst: aus dem Projekt und, nach Neuladen, aus dem Browser`,async()=>{
   await page.locator('[data-sketch-tool="select"]').click();const o=(await sk()).objects.reduce((a,b)=>b.y>a.y?b:a);await tap(page,o.x+o.w/2,o.y+o.h/2);   // das unterste: sicher nicht unter der Leiste
   assert.equal(await page.locator('#sketch-obj-name').getAttribute('list'),'objekt-namen');
   let v=await vorschlaege(page);assert.deepEqual(v.slice(0,2).sort(),['Notstromaggregat 1','Tank'],'Namen aus diesem Projekt zuerst');
   for(const n of START)assert.ok(v.includes(n),n);assert.equal(v.filter(x=>x==='Tank').length,1,'doppelte nur einmal');
   await page.locator('#sketch-obj-name').fill('Kälteanlage Nord');await page.keyboard.press('Enter');
   await page.locator('#sketch-done').click();await page.reload();await page.locator('#welcome').waitFor({state:'hidden'}).catch(()=>{});
   // anderer Plan (Skizze als weiterer Plan) im selben Projekt: Namen aus dem ersten Plan und aus dem Browser stehen vor den Startnamen
   await pk.schritt(page,1);await page.locator('#sheet-sketch').click();await page.locator('#sketch-actions').waitFor();
   await page.locator('[data-sketch-tool="object"]').click();await drag(page,[200,700],[400,800]);await fokus(page,'sketch-obj-name');
   v=await vorschlaege(page);assert.ok(v.indexOf('Kälteanlage Nord')>=0&&v.indexOf('Kälteanlage Nord')<v.indexOf('Notstromaggregat'),'Browser vor Startnamen');
   assert.ok(v.indexOf('Tank')>=0&&v.indexOf('Tank')<v.indexOf('Notstromaggregat'),'Namen aus dem anderen Plan vor Startnamen');
   await page.locator('#sketch-done').click();
  });
  await check(`${engine}: Skizze – Namensliste ohne Speicher im Browser: still weiter mit Projekt und Startnamen`,async()=>{
   await page.evaluate(()=>{localStorage.setItem('plankit-objektnamen','kein json');});await page.reload();await page.locator('#welcome').waitFor({state:'hidden'});await page.locator('#sketch-edit').waitFor({state:'attached'});await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();
   await page.locator('[data-sketch-tool="select"]').click();const o=(await sk()).objects?.reduce((a,b)=>b.y>a.y?b:a);if(o){await tap(page,o.x+o.w/2,o.y+o.h/2);const v=await vorschlaege(page);assert.ok(v.includes('Schaltschrank'));}
   await page.locator('#sketch-done').click();await page.evaluate(()=>localStorage.removeItem('plankit-objektnamen'));
  });
  await page.close();

  /* ===================== Nachzeichnung ===================== */
  await context.close();const context2=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});context2.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  page=await context2.newPage();await page.goto(base);
  await page.locator('#file').setInputFiles({name:'eg.png',mimeType:'image/png',buffer:syntheticPNG(1200,900)});await page.locator('#welcome').waitFor({state:'hidden'});
  await page.locator('#crop-offer').waitFor();await page.getByRole('button',{name:'Ganzen Plan behalten'}).click();
  const bild=(await savedProject(page)).plan.data,tr=async()=>(await savedProject(page)).plan.trace;
  const k=async()=>1/await page.locator('#drawing').evaluate(el=>el.getScreenCTM().a);   // Planeinheiten je Bildschirmpixel
  const ausgabe=async format=>{await openExport(page);await page.locator('#format').selectOption(format);const d=page.waitForEvent('download');await pk.ausgeben(page);const b=await readFile(await (await d).path());await pk.schritt(page,1);return b;};
  let pngOhne,pdfOhne;
  await check(`${engine}: Nachzeichnung – „Objekt“ zwischen Fenster und Auswählen; Raum zeichnen und prüfen`,async()=>{
   await pk.schritt(page,1);await page.locator('#trace-edit').click();await page.locator('#trace-actions').waitFor();
   assert.deepEqual(await page.locator('[data-trace-tool]').evaluateAll(b=>b.map(x=>x.dataset.traceTool)),['room','wall','door','window','object','select']);
   await drag(page,[100,100],[700,500]);await fokus(page,'trace-name');await page.locator('#trace-name').fill('Technik');await page.keyboard.press('Enter');
   await page.keyboard.press('Escape');await page.locator('#trace-done').click();await page.locator('#trace-kuerzel').fill('Ka');await page.locator('#trace-ok').click();await page.locator('#trace-actions').waitFor({state:'hidden'});
   assert.deepEqual((await tr()).checked?.by,'Ka');assert.equal((await savedProject(page)).version,7);
   await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));pngOhne=await ausgabe('png');pdfOhne=await ausgabe('pdf-a4');assert.equal(pdfOhne.subarray(0,5).toString(),'%PDF-');
  });
  await check(`${engine}: Nachzeichnung – Objekt aufziehen und benennen: Format 9, „geprüft“ bleibt, Planbild unberührt`,async()=>{
   await pk.schritt(page,1);await page.locator('#trace-edit').click();await page.locator('#trace-actions').waitFor();
   await page.locator('[data-trace-tool="object"]').click();assert.equal(await page.locator('#trace-hint').textContent(),OBJ_HINT);
   await drag(page,[150,120],[230,150]);await fokus(page,'trace-obj-name');await page.locator('#trace-obj-name').fill('Schaltschrank 1');await page.keyboard.press('Enter');
   const p=await savedProject(page),o=p.plan.trace.objects[0];assert.equal(o.name,'Schaltschrank 1');assert.equal(p.version,9);assert.equal(p.plan.data,bild);
   assert.equal(p.plan.trace.checked?.by,'Ka','Objekt anlegen nimmt „geprüft“ nicht weg');assert.equal(o.round,undefined);
   assert.ok(await page.locator('#sketch-overlay [data-trace-object]').count()>=1);
   assert.ok(await page.locator('#trace-obj-fields').evaluate(e=>{const t=[...e.children].filter(c=>c.offsetParent).map(c=>c.getBoundingClientRect());return Math.max(...t.map(r=>r.top))-Math.min(...t.map(r=>r.top));})<12,'eine Zeile');
  });
  await check(`${engine}: Nachzeichnung – Rund, Kreis/Oval, verschieben, Größe, duplizieren, löschen: „geprüft“ bleibt, je ein Rückgängig-Schritt`,async()=>{
   await page.keyboard.press('Escape');await page.locator('[data-obj-ziel="trace"][data-obj-form="round"]').click();
   await drag(page,[500,300],[560,357]);await fokus(page,'trace-obj-name');let t=await tr(),o=t.objects[1];assert.equal(o.round,true);assert.equal(o.w,o.h,'fast quadratisch: Kreis');
   await page.keyboard.press('Escape');await drag(page,[300,300],[420,340]);t=await tr();o=t.objects[2];assert.equal(o.round,true);assert.ok(o.w>o.h*2,'Oval');
   await page.keyboard.press('Escape');await page.locator('[data-trace-tool="select"]').click();
   const vor=(await tr()).objects[0];await drag(page,[vor.x+vor.w/2,vor.y+vor.h/2],[vor.x+vor.w/2+40,vor.y+vor.h/2+60]);
   t=await tr();near(t.objects[0].x,vor.x+40,(await k())*3,'verschoben');assert.equal(t.objects[0].w,vor.w);assert.equal(t.checked?.by,'Ka','verschieben');
   const a=t.objects[0];await drag(page,[a.x+a.w,a.y+a.h],[a.x+a.w+30,a.y+a.h+20]);t=await tr();near(t.objects[0].x,a.x,.01,'obere linke Ecke bleibt');assert.ok(t.objects[0].w>a.w+20);assert.equal(t.checked?.by,'Ka','Größe');
   await page.locator('#trace-obj-dup').click();t=await tr();assert.equal(t.objects.length,4);assert.equal(t.objects[3].name,'Schaltschrank 1');assert.equal(t.checked?.by,'Ka','duplizieren');
   await page.locator('#trace-obj-name').fill('Schaltschrank 2');await page.keyboard.press('Enter');assert.equal((await tr()).objects[3].name,'Schaltschrank 2');
   await page.locator('#trace-obj-delete').click();t=await tr();assert.equal(t.objects.length,3);assert.equal(t.checked?.by,'Ka','löschen');
   await page.keyboard.press('Control+z');assert.equal((await tr()).objects.length,4);await page.keyboard.press('Control+z');assert.equal((await tr()).objects[3].name,'Schaltschrank 1','Name zurück');
   await page.keyboard.press('Control+z');assert.equal((await tr()).objects.length,3,'Duplizieren zurück');
   await page.keyboard.press('Control+z');near((await tr()).objects[0].w,a.w,.01,'Größe zurück');await page.keyboard.press('Control+z');near((await tr()).objects[0].x,vor.x,.01,'Verschieben zurück');
   assert.equal((await tr()).checked?.by,'Ka');
  });
  await check(`${engine}: Nachzeichnung – eine Wand rastet nicht an einer Objektkante`,async()=>{
   await blur(page);await page.locator('[data-trace-tool="object"]').click();await page.locator('[data-obj-ziel="trace"][data-obj-form="rect"]').click();
   await drag(page,[800,600],[900,700]);await fokus(page,'trace-obj-name');await page.locator('#trace-obj-name').fill('Tank 2');await page.keyboard.press('Enter');
   const o=(await tr()).objects.at(-1),kk=await k();
   await page.keyboard.press('Escape');await page.locator('[data-trace-tool="wall"]').click();await drag(page,[o.x-60*kk,o.y+o.h/2],[o.x-3*kk,o.y+o.h/2]);
   const w=(await tr()).walls[0];assert.notEqual(w.x2,o.x,'nicht an der Objektkante eingerastet');near(w.x2,o.x-3*kk,2*kk+.5,'freies Ende');
   assert.equal((await tr()).checked,undefined,'eine Wand ist Geometrie: „geprüft“ weg (wie bisher)');
   await page.keyboard.press('Control+z');assert.equal((await tr()).walls.length,0);assert.equal((await tr()).checked?.by,'Ka');
  });
  await check(`${engine}: Ausgaben eines nachgezeichneten Plans mit Objekten: PNG und PDF bytegleich wie ohne Objekte (E24)`,async()=>{
   await blur(page);await page.locator('#trace-done').click();await page.locator('#trace-later').click();await page.locator('#trace-actions').waitFor({state:'hidden'});await page.locator('#trace-proben-zu').click().catch(()=>{});
   assert.ok((await tr()).objects.length>=4);const png=await ausgabe('png'),pdf=await ausgabe('pdf-a4');
   assert.equal(Buffer.compare(png,pngOhne),0,'PNG gleich');assert.equal(Buffer.compare(pdf,pdfOhne),0,'PDF gleich');assert.ok(png.length>1000&&pdf.length>1000);
  });
  await check(`${engine}: Probe auf einem Objekt bekommt nichts vom Objekt – Raum wie bisher über Räume`,async()=>{
   const t=await tr(),im=t.objects[0],aussen=t.objects.at(-1);
   await pk.modus(page,'sample');await tap(page,im.x+im.w/2,im.y+im.h/2);await tap(page,aussen.x+aussen.w/2,aussen.y+aussen.h/2);await pk.modus(page,'navigate');
   const p=await savedProject(page);assert.equal(p.markers[0].raum,'Technik','Raum, nicht das Objekt');assert.equal(p.markers[1].raum,undefined,'Objekt außerhalb jedes Raums: kein Raum');
   assert.deepEqual(p.markers.map(m=>m.label),['P1','P2']);assert.equal(p.markers[0].surface,undefined,'keine Oberfläche vom Objekt');
  });
  await check(`${engine}: Schalter „Nachgezeichnete Räume zeigen“ in ② zeigt die Objekte`,async()=>{
   await pk.schritt(page,2);await page.locator('#trace-toggle').click();await page.locator('#trace-view [data-trace-object]').first().waitFor({state:'attached'});
   assert.equal(await page.locator('#trace-view [data-trace-object]').count(),(await tr()).objects.length);assert.match(await page.locator('#trace-view').textContent(),/Tank 2/);await page.locator('#trace-toggle').click();
  });
  let datei;
  await check(`${engine}: „Nachzeichnung löschen …“ nimmt die Objekte mit und nennt sie; Rückgängig holt alles zurück`,async()=>{
   datei=await downloadedProject(page);
   await pk.schritt(page,1);await page.locator('#trace-edit').click();await page.locator('#trace-actions').waitFor();
   await page.locator('#trace-clear').click();await page.locator('#ask-dialog[open]').waitFor();assert.match(await page.locator('#ask-dialog').textContent(),/Räume, Wände und Objekte/);
   await page.locator('#ask-actions button',{hasText:'Löschen'}).click();await page.waitForFunction(()=>!document.querySelector('#sketch-overlay [data-trace-object]'));
   let p=await savedProject(page);assert.equal(p.plan.trace,undefined);assert.equal(p.version,9,'nie herabgesetzt');assert.equal(p.markers[0].raum,'Technik','Proben unberührt');
   await page.keyboard.press('Control+z');p=await savedProject(page);assert.deepEqual(p.plan.trace,datei.plan.trace,'ein Schritt stellt Räume und Objekte wieder her');
  });
  await check(`${engine}: Nachzeichnung nur aus Objekten – bleibt erhalten, kein Prüfschritt, Stand in ①, Schalter in ② da, kein Vergleich`,async()=>{
   await page.locator('#trace-clear').click();await page.locator('#ask-dialog[open]').waitFor();await page.locator('#ask-actions button',{hasText:'Löschen'}).click();
   await page.locator('[data-trace-tool="object"]').click();await drag(page,[400,400],[600,450]);await fokus(page,'trace-obj-name');await page.locator('#trace-obj-name').fill('Lüftungskanal');await page.keyboard.press('Enter');
   
   await page.keyboard.press('Escape');assert.match(await page.locator('#trace-count').textContent(),/1 Objekt nachgezeichnet/);
   await page.locator('#trace-done').click();await page.locator('#trace-actions').waitFor({state:'hidden'});await page.locator('#toast',{hasText:'nichts zu prüfen'}).waitFor();
   const t=await tr();assert.deepEqual({r:t.rooms.length,w:t.walls.length,o:t.openings.length,n:t.objects.length,c:t.checked},{r:0,w:0,o:0,n:1,c:undefined});
   assert.match(await page.locator('#trace-status').textContent(),/nur Objekte/);assert.doesNotMatch(await page.locator('#trace-status').textContent(),/noch nicht geprüft/);
   await pk.schritt(page,2);assert.ok(await page.locator('#trace-toggle').isVisible(),'Schalter da');assert.equal(await page.locator('#trace-vergleich').isVisible(),false,'nichts zu vergleichen');
   const d=await downloadedProject(page);assert.equal(d.plan.trace.objects[0].name,'Lüftungskanal');assert.equal(d.version,9);
  });
  await check(`${engine}: Datei – Format 9 öffnet; Objekte unter Format 9 abgewiesen; Format 10 zu neu; Format 8/9 mit eigener Schrift öffnen; „Ersetzen“ nennt Objekte`,async()=>{
   const auf=async(f,name='f.probenplan')=>page.locator('#project-file').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(f))});
   const fehler=async(f,text)=>{await auf(f);await page.locator('#toast.error').waitFor();assert.match(await page.locator('#toast').textContent(),text);await page.evaluate(()=>{const t=document.getElementById('toast');t.hidden=true;t.classList.remove('error');});};
   const vorher=await savedProject(page);
   for(const [f,text] of [[{...datei,version:8},/Objekte benötigen Projektformat 9/],[{...datei,version:7},/Objekte benötigen Projektformat 9/],[{...datei,version:10},/neueren PlanKit-Version/],
     [(()=>{const x=structuredClone(datei);x.plan.trace.objects[0].w=1;return x;})(),/Ungültige Nachzeichnung/],[(()=>{const x=structuredClone(datei);x.plan.trace.objects[0].art='Tank';return x;})(),/Ungültige Nachzeichnung/],
     [{...skizzenDatei,version:8},/Objekte benötigen Projektformat 9/],[(()=>{const x=structuredClone(skizzenDatei);x.plan.sketch.objects[0].name='x'.repeat(61);return x;})(),/Ungültige Skizze/]])await fehler(f,text);
   assert.deepEqual(await savedProject(page),vorher,'abgewiesene Dateien ändern nichts');
   await auf(datei);await page.locator('#replace-dialog[open]').waitFor();assert.match(await page.locator('#replace-dialog p').first().textContent(),/Auch die Nachzeichnung .*Objekte/,'Ersetzen nennt die Objekte (nur Objekte)');
   await page.locator('#replace-yes').click();await page.waitForFunction(()=>!document.getElementById('replace-dialog').open);
   let p=await savedProject(page);assert.equal(p.version,9);assert.deepEqual(p.plan.trace,datei.plan.trace);
   const mitSchrift=structuredClone(skizzenDatei);mitSchrift.plan.sketch.rooms[0].fs=45;
   await auf(mitSchrift);await page.locator('#replace-dialog[open]').waitFor();assert.match(await page.locator('#replace-dialog p').first().textContent(),/Objekte/);await page.locator('#replace-yes').click();await page.waitForFunction(()=>!document.getElementById('replace-dialog').open);
   p=await savedProject(page);assert.equal(p.version,9);assert.equal(p.plan.sketch.rooms[0].fs,45,'Format 9 mit eigener Schrift');assert.equal(p.plan.sketch.objects.length,3);
   const acht=structuredClone(mitSchrift);acht.version=8;delete acht.plan.sketch.objects;await auf(acht);await page.locator('#replace-dialog[open]').waitFor().catch(()=>{});if(await page.locator('#replace-dialog[open]').count())await page.locator('#replace-yes').click();
   await page.waitForFunction(()=>!document.getElementById('replace-dialog').open);p=await savedProject(page);assert.equal(p.version,8,'Format 8 bleibt 8');assert.equal(p.plan.sketch.rooms[0].fs,45);assert.equal('objects' in p.plan.sketch,false);
  });
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
