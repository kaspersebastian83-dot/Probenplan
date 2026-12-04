// Einfache Oberfläche (PlanKit 2.0, Spektron Schritt 3): Startkarte, drei Schritte, Hinweiskarte „Als Nächstes setzen …“ (E5 mit den
// Schutzregeln aus 6.1), Probe von Hand, Brandherd, Punkte verschieben, Kennung von Laborproben schreibgeschützt (E12), Plan-Chips,
// Ausgabe mit Hauptaktion und gebundenem „erledigt“ (E10), Format gemerkt, Kürzel wechseln in ihren Schritt (E17), Flächen-Ansicht,
// „Mehr …“ vollständig, Breiten 1920–390. Synthetische Daten.
// 2.11.0 Zeichnen angedockt: Spalte war zu → Zeichnen öffnet sie → „fertig“ schließt sie wieder; beim Zeichnen zugeklappt bleibt sie beim Wählen zu
// (Lasche), Doppeltipp öffnet sie mit Fokus im Namen; „Räume aus Liste“ aus zugeklappter Spalte; Maßstab bleibt beim Auf-/Zuklappen; Schritt ①
// kommt nach „fertig“, Esc und Rückgängig vollständig zurück; Tab: Werkzeugzeile → Spalte; Breiten 1920–390: Werkzeugzeile bricht nie um.
// 2.11.1: Karte „Proben und Räume“ rechts oben in der Spalte (klappt auf, „Schließen“ stellt den Zustand wieder her), ≤ 700 px schwebend wie bisher.
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject} from './runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="white"/><path d="M40 40H1160V760H40Z" fill="none" stroke="black" stroke-width="8"/></svg>');
const RAEUME=['EG Flur','EG Küche','EG Flur'];
const lk={version:'4.34.0',projekt:{nr:''},proben:RAEUME.map((raum,i)=>({id:i+1,_nr:i+11,z2:raum,z3:'Wand',z4:'Ansicht',matrix:'Wischprobe',datum:'2026-10-20'}))};
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
const tap=async(page,x,y)=>{const p=await toScreen(page,x,y);await page.mouse.click(p.x,p.y);};
const text=async(page,sel)=>((await page.locator(sel).textContent())||'').replace(/\s+/g,' ').trim();
async function until(page,test,what){let p;for(let i=0;i<60;i++){p=await savedProject(page);if(test(p))return p;await page.waitForTimeout(100);}assert.fail(`${what||'Projektstand'}: ${JSON.stringify({markers:p.markers.map(m=>m.label),pending:(p.pending||[]).map(r=>r.label)})}`);}
const mehrEintraege=async page=>{await page.locator('#pk-mehr').click();const t=(await page.locator('#mosaikMehrPop').locator('a,button').allTextContents()).map(s=>s.trim());await page.keyboard.press('Escape');return t;};
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(`${base}/?weiter-default&format-default`);

  await check(`${engine}: ohne Plan – Schritt ①, Startkarte, ②/③ gesperrt, Hauptaktion „Grundriss auswählen …“, „Mehr …“ vollständig`,async()=>{
   assert.equal(await pk.aktuell(page),'1');assert.equal(await page.locator('#welcome').isVisible(),true);
   assert.equal(await page.locator('[data-pk-step="2"]').isDisabled(),true);assert.equal(await page.locator('[data-pk-step="3"]').isDisabled(),true);
   assert.equal(await text(page,'#pk-haupt'),'Grundriss auswählen …');assert.equal(await page.locator('#welcome-sketch').isVisible(),true,'Skizze gleichwertig auf der Startkarte');
   for(const id of ['pk-werkzeuge','pk-plaene','pk-hinweis'])assert.equal(await page.locator(`#${id}`).isVisible(),false,id);
   assert.equal(await page.locator('#save-project').isVisible(),false,'ohne Plan nichts zu speichern');
   const m=await mehrEintraege(page);
   for(const t of ['Schadensflächen …','Projektdatei öffnen …','Nach jeder Probe gleich die nächste wählen','Kurzanleitung und Tastenkürzel','Version, Offline und Änderungen','📘 Handbuch ↗','💬 Rückmeldung ↗','⌂ Alle Projekte ↗'])assert.ok(m.some(x=>x.endsWith(t)),`Mehr: ${t} in ${m.join(' | ')}`);
   await page.locator('#pk-mehr').click();assert.equal(await page.locator('#pk-m-flaechen').isDisabled(),true,'Flächen erst mit Plan');await page.keyboard.press('Escape');
  });
  await page.locator('#file').setInputFiles({name:'eg.svg',mimeType:'image/svg+xml',buffer:svg});await page.locator('#welcome').waitFor({state:'hidden'});
  await check(`${engine}: frischer Plan bleibt in ① – Planliste, weitere Pläne, Plan vorbereiten, „Diesen Plan ersetzen …“`,async()=>{
   assert.equal(await pk.aktuell(page),'1');await pk.spalte(page);
   assert.equal(await page.locator('#pk-plankarte .sheet').count(),1);assert.equal(await text(page,'#sheet-add'),'＋ Weiteren Plan (Geschoss) …');assert.equal(await text(page,'#sheet-sketch'),'＋ Skizze als weiteren Plan');
   for(const id of ['rotate-left','rotate-right','crop-start','align-start','warp-start','measure-start'])assert.equal(await page.locator(`#${id}`).isVisible(),true,id);
   assert.equal(await text(page,'#load'),'Diesen Plan ersetzen …');assert.equal(await text(page,'#pk-haupt'),'Weiter: Proben setzen →');
   assert.equal(await text(page,'#pk-plaene'),'EG','ein Plan: nur der Name oben rechts');
   assert.match(await text(page,'#pk-stand-text'),/Nur im Browser gesichert/);assert.equal(await text(page,'#save-project'),'Als Datei speichern');
  });
  await check(`${engine}: ② ohne Laborproben pausiert (6.1 b) – „Probe von Hand“ mit Nummer und Form, Pause`,async()=>{
   await page.locator('#pk-haupt').click();assert.equal(await pk.aktuell(page),'2');assert.equal(await page.locator('#stage').getAttribute('data-mode'),'navigate','kein automatisches Setzen ohne offene Probe');
   assert.equal(await text(page,'#pk-hinweis-text'),'„Probe von Hand“ wählen, dann in den Plan tippen');assert.equal(await text(page,'#pk-w-setzen'),'Probe von Hand');assert.equal(await page.locator('#pk-w-hand').isVisible(),false,'ohne offene Proben nur ein Knopf');
   assert.equal(await page.locator('#pk-import-gross').isVisible(),true,'Leer-Zustand: großer Knopf');
   await page.locator('#pk-w-setzen').click();assert.equal(await page.locator('#stage').getAttribute('data-mode'),'sample');
   assert.equal(await text(page,'#pk-hinweis-text'),'Nächste eigene Probe:');assert.equal(await page.locator('#next').isVisible(),true);assert.equal(await page.locator('#next-shape').isVisible(),true);
   await tap(page,300,300);await until(page,p=>p.markers.some(m=>m.label==='P1'),'P1 von Hand');
   await page.locator('#pk-pause').click();assert.equal(await page.locator('#stage').getAttribute('data-mode'),'navigate');
   await page.locator('#pk-w-brand').click();assert.equal(await page.locator('#pk-w-brand').getAttribute('aria-pressed'),'true');await tap(page,900,300);await until(page,p=>p.markers.some(m=>m.kind==='fire'),'Brandherd');
   await page.keyboard.press('Escape');await page.keyboard.press('v');assert.equal(await page.locator('#stage').getAttribute('data-mode'),'navigate','V = Pause');
  });
  await check(`${engine}: Proben übernehmen → ② setzt gleich die nächste (E5): „Als Nächstes setzen …“, Tipp setzt, Überspringen, Pause, Weiter setzen`,async()=>{
   await page.locator('#lab-files').setInputFiles([{name:'x_Daten.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(lk))}]);await page.locator('#lab-confirm:enabled').click();await page.locator('#lab-review').waitFor({state:'hidden'});
   assert.equal(await pk.aktuell(page),'2');await page.locator('#weiter-chip').waitFor();
   assert.equal(await text(page,'#weiter-text'),'Als Nächstes setzen: P11 · EG Flur · Wand · Ansicht · einfach in den Plan tippen');
   assert.equal(await page.locator('#stage').getAttribute('data-mode'),'lab-place','Platziermodus ist beim Öffnen schon an');
   assert.equal(await text(page,'#pk-kopf-zahl'),'0 gesetzt · 3 offen');assert.equal(await text(page,'#pk-w-setzen'),'Proben setzen');
   assert.equal(await page.locator('#pk-w-hand').isVisible(),true,'mit offenen Proben steht „Probe von Hand“ daneben');assert.equal(await page.locator('#pk-w-setzen').getAttribute('aria-pressed'),'true');
   await tap(page,200,200);await until(page,p=>p.markers.some(m=>m.label==='P11'),'P11 gesetzt');
   await page.locator('#weiter-chip').waitFor();assert.match(await text(page,'#weiter-text'),/^Als Nächstes setzen: P13 · EG Flur/,'gleicher Raum zuerst');
   await page.locator('#weiter-skip').click();assert.match(await text(page,'#weiter-text'),/P12 · EG Küche/,'Überspringen');
   await page.locator('#weiter-done').click();assert.equal(await page.locator('#stage').getAttribute('data-mode'),'navigate');
   assert.match(await text(page,'#pk-hinweis-text'),/^Pause – nächste wäre P12 · EG Küche/);
   await page.locator('#pk-weiter-setzen').click();assert.match(await text(page,'#weiter-text'),/P12/);assert.equal(await page.locator('#stage').getAttribute('data-mode'),'lab-place');
  });
  await check(`${engine}: Tipp auf einen vorhandenen Punkt beim Setzen wählt ihn (6.1 a) – Karte „Probe P11“, Kennung schreibgeschützt (E12)`,async()=>{
   const vorher=(await savedProject(page)).markers.length;await tap(page,200,200);
   await page.locator('#inspector').waitFor();assert.equal(await text(page,'#pk-probe-titel'),'Probe P11');
   assert.equal(await page.locator('#label').evaluate(e=>e.readOnly),true,'Laborprobe: Kennung nur anzeigen');assert.equal(await page.locator('#pk-kennung-fest').isVisible(),true);
   await page.waitForTimeout(150);assert.equal((await savedProject(page)).markers.length,vorher,'keine Probe auf den Punkt gesetzt');
   assert.equal(await page.locator('#stage').getAttribute('data-mode'),'lab-place','Setzen läuft weiter');
   await page.locator('#pk-probe-zurueck').click();assert.equal(await page.locator('#inspector').isVisible(),false);
   await page.locator('#weiter-done').click();await pk.modus(page,'edit');await tap(page,300,300);await page.locator('#inspector').waitFor();
   assert.equal(await text(page,'#pk-probe-titel'),'Probe P1');assert.equal(await page.locator('#label').evaluate(e=>e.readOnly),false,'eigene Probe bleibt umbenennbar');
   await page.keyboard.press('Escape');
  });
  await check(`${engine}: Plan-Chips – zweiter Plan in ①, Wechsel oben rechts`,async()=>{
   await pk.schritt(page,1);const chooser=page.waitForEvent('filechooser');await page.locator('#sheet-add').click();await (await chooser).setFiles({name:'og.svg',mimeType:'image/svg+xml',buffer:svg});
   await page.locator('#pk-plaene [data-pk-sheet="1"]').waitFor();assert.equal(await page.locator('#pk-plaene [data-pk-sheet]').count(),2);
   assert.equal(await page.locator('#pk-plaene [data-pk-sheet="1"]').getAttribute('aria-pressed'),'true','neuer Plan ist aktiv');
   await page.locator('#pk-plaene [data-pk-sheet="0"]').click();assert.equal(await page.locator('#pk-plaene [data-pk-sheet="0"]').getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('#pk-plankarte .sheet').count(),2,'Planliste in ①');
  });
  await check(`${engine}: ③ Ausgabe – PDF A4 vorgewählt (ohne Ordner), Hinweis auf offene Proben, Hauptaktion folgt dem Format, „erledigt“ an den Datenstand gebunden`,async()=>{
   await page.locator('[data-pk-step="2"]').click();await page.locator('#pk-haupt').click();assert.equal(await pk.aktuell(page),'3');
   assert.equal(await page.locator('#format').inputValue(),'pdf-a4');assert.equal(await text(page,'#pk-haupt'),'PDF speichern →');
   assert.equal(await page.evaluate(()=>localStorage.getItem('plankit-format')),null,'Vorwahl ist keine Wahl – nicht gemerkt');
   assert.match(await text(page,'#pk-offen-warnung'),/^2 Proben noch nicht im Plan/);
   await page.locator('#format').selectOption('png');assert.equal(await text(page,'#pk-haupt'),'Bild speichern →');
   await page.locator('#format').selectOption('anlage');assert.equal(await text(page,'#pk-haupt'),'Anlage Probenahme speichern →');
   await page.locator('#format').selectOption('png');const d=page.waitForEvent('download');await page.locator('#pk-haupt').click();assert.match((await d).suggestedFilename(),/\.png$/);
   await page.locator('#pk-erledigt:not([hidden])').waitFor();assert.equal(await text(page,'#pk-haupt'),'Bild erneut speichern','ohne Projektordner kein „Weiter“ des Kopfbands');
   await page.locator('#report').fill('G-1');await page.locator('#report').blur();await page.waitForFunction(()=>document.getElementById('pk-erledigt').hidden);
   assert.equal(await text(page,'#pk-haupt'),'Bild speichern →','Änderung nach der Ausgabe: wieder „… speichern“');
   await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Escape');assert.equal(await page.locator('#export-dialog').evaluate(d=>d.open),true,'Esc schließt die Ausgabe in ③ nicht');
  });
  await check(`${engine}: Format bleibt gemerkt; Kürzel wechseln in ihren Schritt (C → ①, B → ②, F → Flächen); Flächen-Ansicht mit „Fertig“`,async()=>{
   await page.reload();await page.locator('#welcome').waitFor({state:'hidden'});assert.equal(await pk.aktuell(page),'2','Projekt mit Proben öffnet in ②');
   await pk.schritt(page,3);assert.equal(await page.locator('#format').inputValue(),'png','letzte Wahl je Browser');
   await page.keyboard.press('c');assert.equal(await pk.aktuell(page),'1');await page.locator('#crop-cancel').click();
   await page.keyboard.press('b');assert.equal(await pk.aktuell(page),'2');assert.equal(await page.locator('#stage').getAttribute('data-mode'),'fire');
   await page.keyboard.press('f');assert.equal(await pk.aktuell(page),'f');assert.equal(await page.locator('#stage').getAttribute('data-mode'),'area-draw');
   assert.equal(await page.locator('#pk-w-fzeichnen').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.areas-section').isVisible(),true);
   await tap(page,250,250);await page.locator('[data-pk-step="2"]').click();assert.equal(await pk.aktuell(page),'f','angefangene Fläche: erst abschließen oder abbrechen');
   await page.locator('#area-cancel').click();await pk.modus(page,'area-draw');
   await page.locator('#pk-w-ffertig').click();assert.equal(await pk.aktuell(page),'2','Fertig: zurück');assert.equal(await page.locator('#stage').getAttribute('data-mode'),'lab-place','zurück in ②: die nächste offene Probe ist gleich dran');
  });
  await check(`${engine}: „Mehr …“ – „Nach jeder Probe gleich die nächste wählen“ schaltet um`,async()=>{
   await pk.mehr(page,'pk-m-weiter');assert.equal(await page.evaluate(()=>localStorage.getItem('plankit-weiter-platzieren')),'0');
   await page.locator('#pk-mehr').click();assert.match(await text(page,'#pk-m-weiter'),/^Nach jeder Probe/);await page.locator('#pk-m-weiter').click();
   assert.equal(await page.evaluate(()=>localStorage.getItem('plankit-weiter-platzieren')),'1');
   await pk.mehr(page,'pk-m-hilfe');assert.equal(await page.locator('#help-dialog').evaluate(d=>d.open),true);assert.match(await text(page,'#help-dialog ol'),/① Plan laden.*② Proben setzen.*③ Plan ausgeben/);
   await page.keyboard.press('Escape');
  });
  for(const [w,h] of [[1920,1080],[1280,800],[1024,768],[768,900],[390,844]]){
   await check(`${engine}: ${w} px – keine waagerechte Scrollleiste, Hauptaktion und „Mehr …“ erreichbar`,async()=>{
    await page.setViewportSize({width:w,height:h});await page.waitForTimeout(150);
    await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth+1,null,{timeout:3000}).catch(()=>assert.fail(`Überbreite bei ${w}px`));
    for(const sel of ['#pk-haupt','#pk-mehr','[data-pk-step="1"]','[data-pk-step="3"]']){await page.locator(sel).scrollIntoViewIfNeeded();const b=await page.locator(sel).boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=w+1,`${sel} bei ${w}px`);}
   });
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}

// ---- 2.11.0: Zeichnen angedockt ----
const offen=page=>page.evaluate(()=>document.body.classList.contains('panel-open'));
const zu=async page=>{if(await offen(page))await page.locator('#panel-close').click();assert.equal(await offen(page),false);};
const massstab=page=>page.evaluate(()=>{const s=document.getElementById('drawing');return s.viewBox.baseVal.width/s.getBoundingClientRect().width;});
const fokus=page=>page.evaluate(()=>document.activeElement?.id||'');
const leisteEinzeilig=(page,id)=>page.locator(id).evaluate(e=>{const r=e.getBoundingClientRect(),b=[...e.querySelectorAll('.zeichen-werkzeuge > *')].flatMap(x=>x.matches('.sketch-tools')?[...x.children]:[x]).filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect());
 const row=e.querySelector('.zeichen-werkzeuge');return {h:r.height,spanne:b.length?Math.max(...b.map(x=>x.top))-Math.min(...b.map(x=>x.top)):99,innen:r.left>=-1&&r.right<=innerWidth+1&&row.scrollWidth<=row.clientWidth+1,kompakt:e.classList.contains('kompakt'),angedockt:e.classList.contains('angedockt')};});
const spalteNeben=(page,id)=>page.evaluate(id=>{const d=document.getElementById('drawing').getBoundingClientRect();return [...document.getElementById(id).querySelectorAll('input,select,button,textarea,p')].filter(e=>e.offsetParent).map(e=>({id:e.id||e.textContent.trim().slice(0,20),r:e.getBoundingClientRect()})).filter(({r})=>r.width&&r.right>d.left+1&&r.left<d.right-1&&r.bottom>d.top+1&&r.top<d.bottom-1).map(x=>x.id);},id);
const zieh=async(page,[x1,y1],[x2,y2])=>{const a=await toScreen(page,x1,y1),b=await toScreen(page,x2,y2);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move((a.x+b.x)/2,(a.y+b.y)/2,{steps:4});await page.mouse.move(b.x,b.y,{steps:4});await page.mouse.up();};
const doppel=async(page,x,y)=>{const p=await toScreen(page,x,y);await page.mouse.click(p.x,p.y);await page.waitForTimeout(60);await page.mouse.click(p.x,p.y);};
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1366,height:700}});await context.addInitScript(()=>{try{if(localStorage.getItem('plankit-schnellskizze')===null)localStorage.setItem('plankit-schnellskizze','0');}catch{}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.evaluate(()=>localStorage.setItem('plankit:panel','closed'));await page.reload();assert.equal(await offen(page),false);
  await page.locator('#welcome-sketch').click();await page.locator('#sketch-actions').waitFor();
  await check(`${engine}: Skizze – Spalte war zu → Zeichnen klappt sie auf: „Skizze zeichnen“ statt Schritt ①; Raum aufziehen: Fokus im Namen; „fertig“ → wieder zu, Schritt ① vollständig zurück`,async()=>{
   assert.equal(await offen(page),true,'Zeichnen klappt die Spalte auf');assert.equal(await text(page,'#pk-kopf-titel'),'Skizze zeichnen');assert.equal(await page.locator('#pk-s1').isVisible(),false,'Schritt ① ist beim Zeichnen ersetzt');
   assert.equal(await page.locator('#side-panel #sketch-hint').isVisible(),true,'Hinweis rechts');assert.equal(await text(page,'#sketch-nichts'),'Nichts gewählt – etwas antippen, um es zu ändern.');
   assert.deepEqual(await spalteNeben(page,'sketch-spalte'),[],'nichts aus der Spalte liegt über der Zeichenfläche');
   await zieh(page,[200,200],[600,500]);await page.locator('#sketch-name').waitFor();await page.waitForFunction(()=>document.activeElement?.id==='sketch-name');assert.equal(await page.locator('#sketch-nichts').isVisible(),false);
   await page.locator('#sketch-name').fill('Küche');await page.keyboard.press('Enter');await page.keyboard.press('Escape');
   await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
   assert.equal(await offen(page),false,'nach „fertig“ wieder zu');assert.equal(await page.evaluate(()=>localStorage.getItem('plankit:panel')),'closed','gemerkter Zustand bleibt');await pk.spalte(page);
   assert.equal(await text(page,'#pk-kopf-titel'),'Plan laden');assert.equal(await page.locator('#pk-s1').isVisible(),true,'Schritt ① ist zurück');assert.equal(await page.locator('#sketch-spalte').isVisible(),false);
   assert.equal(await page.locator('#sketch-edit').isEnabled(),true,'Schritt ① ist wieder bedienbar');
  });
  await check(`${engine}: beim Zeichnen zugeklappt – Raum wählen lässt sie zu (Lasche „Skizze ‹“, Maßstab bleibt), Doppeltipp öffnet sie mit Fokus im Namen, Esc bringt den vorherigen Zustand zurück`,async()=>{
   await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();
   await page.locator('[data-sketch-tool="select"]').click();await pk.frames(page);const m0=await massstab(page);await page.locator('#panel-close').click();assert.equal(await offen(page),false);
   await pk.frames(page);assert.ok(Math.abs(await massstab(page)-m0)<m0*.002,'Zuklappen ändert den Maßstab nicht');
   assert.equal(await text(page,'#panel-toggle'),'Skizze ‹');assert.equal(await page.locator('#panel-toggle').isVisible(),true,'Lasche beim Zeichnen');
   await tap(page,400,350);await page.locator('#sketch-name').waitFor({state:'attached'});await page.waitForTimeout(500);assert.equal(await offen(page),false,'Wählen allein klappt nicht auf');
   await doppel(page,400,350);await page.waitForFunction(()=>document.body.classList.contains('panel-open'));await page.waitForFunction(()=>document.activeElement?.id==='sketch-name');
   await pk.frames(page);assert.ok(Math.abs(await massstab(page)-m0)<m0*.002,'Aufklappen ändert den Maßstab nicht');
   await page.locator('#sketch-name').blur();await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.locator('#sketch-actions').waitFor({state:'hidden'});
   assert.equal(await offen(page),true,'vor dem Zeichnen war sie offen');assert.equal(await page.locator('#pk-s1').isVisible(),true);
  });
  await check(`${engine}: „Räume aus Liste“ aus zugeklappter Spalte – klappt auf, Fokus im Textfeld; Rückgängig beim Zeichnen lässt die Spalte stehen`,async()=>{
   await page.evaluate(()=>localStorage.setItem('plankit-schnellskizze','1'));await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await zu(page);
   await page.locator('#sketch-list-open').evaluate(b=>b.click());await page.waitForFunction(()=>document.body.classList.contains('panel-open'));await page.waitForFunction(()=>document.activeElement?.id==='sketch-list');
   await page.locator('#sketch-list').fill('Bad');await page.locator('#sketch-list-make').click();await page.locator('#toast',{hasText:'angelegt'}).waitFor();
   await page.locator('#undo').click();assert.equal(await page.locator('#sketch-actions').isVisible(),true,'Rückgängig beendet das Zeichnen nicht');assert.equal(await text(page,'#pk-kopf-titel'),'Skizze zeichnen');
   await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});assert.equal(await offen(page),true);await page.evaluate(()=>localStorage.setItem('plankit-schnellskizze','0'));
  });
  await check(`${engine}: Tab geht von der Werkzeugzeile in die Spalte`,async()=>{
   await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await page.locator('#sketch-done').focus();await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>!!document.activeElement?.closest('#side-panel')),true,`nach „Skizze fertig“ kommt die Spalte (${await fokus(page)})`);
   await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
  });
  await check(`${engine}: Review – Raum am rechten Rand bei zugeklappter Spalte bleibt nach dem Aufklappen sichtbar; Tipp ins Leere mit Werkzeug Raum ist kein Doppeltipp; Doppeltipp auf eine Wand öffnet mit Fokus in der Wandlänge`,async()=>{
   await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await page.locator('#panel-close').click();
   const d=await page.locator('#drawing').boundingBox();await page.locator('[data-sketch-tool="room"]').click();
   await page.mouse.move(d.x+d.width-170,d.y+d.height*.45);await page.mouse.down();await page.mouse.move(d.x+d.width-110,d.y+d.height*.5,{steps:4});await page.mouse.move(d.x+d.width-40,d.y+d.height*.6,{steps:4});await page.mouse.up();
   await page.waitForFunction(()=>document.activeElement?.id==='sketch-name');assert.equal(await offen(page),true);await page.waitForTimeout(200);
   const sichtbar=await page.evaluate(()=>{const d=document.getElementById('drawing').getBoundingClientRect(),r=[...document.querySelectorAll('#sketch-overlay rect')].find(x=>x.getAttribute('stroke')==='#3f74b5'&&!x.hasAttribute('stroke-dasharray'))?.getBoundingClientRect();return !!r&&r.right<=d.right+1&&r.left>=d.left-1;});
   assert.equal(sichtbar,true,'der neue Raum liegt nicht hinter der Spalte');
   await page.locator('#sketch-name').blur();await page.locator('#panel-close').click();await page.locator('[data-sketch-tool="room"]').click();
   const leer=await toScreen(page,-200,-200);await page.mouse.click(leer.x,leer.y);await page.waitForTimeout(60);await page.mouse.click(leer.x,leer.y);await page.waitForTimeout(400);
   assert.equal(await offen(page),false,'Doppelklick ins Leere mit Werkzeug Raum öffnet nichts');
   await page.keyboard.press('Escape');await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});await pk.spalte(page);
   // Wand auf einer frischen Skizze (keine Raumkante darunter)
   const c3=await browser.newContext({viewport:{width:1366,height:700}});await c3.addInitScript(()=>{localStorage.setItem('plankit-schnellskizze','0');});const p3=await c3.newPage();p3.on('pageerror',e=>errors.push(e.message));
   await p3.goto(base);await p3.locator('#welcome-sketch').click();await p3.locator('#sketch-actions').waitFor();await p3.locator('#panel-close').click();
   const d2=await p3.locator('#base-plan').boundingBox(),wy=d2.y+d2.height*.9;await p3.locator('[data-sketch-tool="wall"]').click();
   await p3.mouse.move(d2.x+d2.width*.1,wy);await p3.mouse.down();await p3.mouse.move(d2.x+d2.width*.3,wy,{steps:4});await p3.mouse.move(d2.x+d2.width*.5,wy,{steps:4});await p3.mouse.up();
   assert.equal(await offen(p3),false,'Wand ziehen öffnet nichts');await p3.locator('[data-sketch-tool="select"]').click();await p3.keyboard.press('Escape');
   await p3.mouse.click(d2.x+d2.width*.3,wy);await p3.waitForTimeout(60);await p3.mouse.click(d2.x+d2.width*.3,wy);await p3.waitForFunction(()=>document.activeElement?.id==='sketch-wl');assert.equal(await offen(p3),true);
   await c3.close();
  });
  await check(`${engine}: Review – 760 px mit offener Spalte: Rückgängig und Einpassen bleiben frei (keine Hinweiskarte beim Zeichnen)`,async()=>{
   await page.setViewportSize({width:760,height:700});await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await page.waitForTimeout(200);
   for(const id of ['undo','fit'])assert.equal(await page.locator(`#${id}`).evaluate(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!t&&(t===e||e.contains(t));}),true,id);
   await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});await page.setViewportSize({width:1366,height:700});
  });
  // Nachzeichnung über einem Bildplan
  const context2=await browser.newContext({viewport:{width:1366,height:700}}),p2=await context2.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(base);
  await p2.locator('#file').setInputFiles({name:'plan.svg',mimeType:'image/svg+xml',buffer:svg});await p2.locator('#welcome').waitFor({state:'hidden'});
  await check(`${engine}: Nachzeichnung – Spalte war zu → auf; zugeklappt bleibt sie beim Wählen zu, Doppeltipp öffnet; Prüfen öffnet sie; „Später prüfen“ → wieder zu, Schritt ① zurück`,async()=>{
   await p2.locator('#trace-edit').evaluate(b=>{document.body.classList.remove('panel-open');b.click();});await p2.locator('#trace-actions').waitFor();assert.equal(await offen(p2),true,'Start aus zugeklappter Spalte (z. B. per Kürzel) klappt auf');assert.equal(await text(p2,'#pk-kopf-titel'),'Plan nachzeichnen');
   assert.deepEqual(await spalteNeben(p2,'trace-spalte'),[],'nichts aus der Spalte liegt über der Zeichenfläche');
   await zieh(p2,[150,150],[500,450]);await p2.waitForFunction(()=>document.activeElement?.id==='trace-name');await p2.locator('#trace-name').fill('Küche');await p2.keyboard.press('Enter');
   await p2.locator('#panel-close').click();assert.equal(await text(p2,'#panel-toggle'),'Nachzeichnung ‹');
   await p2.locator('[data-trace-tool="select"]').click();await tap(p2,300,300);await p2.waitForTimeout(500);assert.equal(await offen(p2),false,'Wählen allein klappt nicht auf');
   await doppel(p2,300,300);await p2.waitForFunction(()=>document.activeElement?.id==='trace-name');assert.equal(await offen(p2),true);
   await p2.locator('#trace-name').blur();await p2.locator('#panel-close').click();await p2.locator('#trace-done').click();
   assert.equal(await offen(p2),true,'Prüfen braucht die Spalte');assert.equal(await p2.locator('#side-panel #trace-check').isVisible(),true);assert.equal(await text(p2,'#trace-pruef-titel'),'Prüfen – rechts bestätigen');
   await p2.locator('#trace-later').click();await p2.locator('#trace-actions').waitFor({state:'hidden'});
   assert.equal(await offen(p2),false,'nach dem Zeichnen wieder zu');await pk.spalte(p2);assert.equal(await p2.locator('#pk-s1').isVisible(),true);assert.equal(await text(p2,'#pk-kopf-titel'),'Plan laden');
  });
  await check(`${engine}: Breiten 1920, 1366, 1190, 1000, 700, 390 – Werkzeugzeile bricht nie um; ab 701 px nichts außer ihr über der Zeichenfläche`,async()=>{
   for(const [w,h] of [[1920,1080],[1366,658],[1190,700],[1000,700],[700,900],[390,844]]){await p2.setViewportSize({width:w,height:h});
    await pk.vorbereiten(p2,'trace-edit');await p2.locator('#trace-actions').waitFor();await p2.waitForTimeout(150);
    const t=await leisteEinzeilig(p2,'#trace-actions');assert.ok(t.spanne<6&&t.innen,`${w}: Nachzeichnung einzeilig ${JSON.stringify(t)}`);assert.equal(t.angedockt,w>700,`${w}: angedockt`);
    if(w>700){assert.ok(t.h<=52,`${w}: ${t.h} px`);assert.deepEqual(await spalteNeben(p2,'trace-spalte'),[],`${w}: Nachzeichnung`);}
    await p2.locator('#trace-done').click();await p2.locator('#trace-later').click();await p2.locator('#trace-actions').waitFor({state:'hidden'});await p2.locator('#trace-proben-zu').click().catch(()=>{});
    await page.setViewportSize({width:w,height:h});await pk.schritt(page,1);await page.locator('#sketch-edit').click();await page.locator('#sketch-actions').waitFor();await page.waitForTimeout(150);
    const s=await leisteEinzeilig(page,'#sketch-actions');assert.ok(s.spanne<6&&s.innen,`${w}: Skizze einzeilig ${JSON.stringify(s)}`);assert.equal(s.angedockt,w>700);
    if(w>700){assert.ok(s.h<=52);assert.deepEqual(await spalteNeben(page,'sketch-spalte'),[],`${w}: Skizze`);}
    if(w<=700)assert.equal(await page.locator('#sketch-actions #sketch-hint').isVisible(),true,`${w}: schmal – Board wie bisher`);
    await page.locator('#sketch-done').click();await page.locator('#sketch-actions').waitFor({state:'hidden'});
   }
  });
  // Echtes WebKit meldet beim Ändern der Fenstergröße während des Zeichnens „ResizeObserver loop completed with undelivered notifications“ –
  // ein Browser-Hinweis (die Meldungen kommen einen Frame später an), kein Fehler der App. Nur diese eine Meldung wird übergangen (2.11.0).
  assert.deepEqual(errors.filter(m=>m!=='ResizeObserver loop completed with undelivered notifications.'),[]);
 }finally{await browser.close();}
}

// ---- 2.11.1: Karte „Proben und Räume“ in der Spalte ----
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1366,height:700}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.locator('#file').setInputFiles({name:'plan.svg',mimeType:'image/svg+xml',buffer:svg});await page.locator('#welcome').waitFor({state:'hidden'});
  await check(`${engine}: nach dem Prüfen steht „Proben und Räume“ rechts oben in der Spalte – klappt auf, liegt nicht auf der Karte; „Schließen“ → Spalte wieder zu; ≤ 700 px schwebt sie wie bisher`,async()=>{
   await pk.schritt(page,2);await page.keyboard.press('p');await pk.frames(page);await tap(page,300,500);await page.keyboard.press('Escape');
   await pk.schritt(page,1);await page.locator('#trace-edit').evaluate(b=>{document.body.classList.remove('panel-open');b.click();});await page.locator('#trace-actions').waitFor();await zieh(page,[100,300],[500,700]);
   await page.locator('#trace-name').fill('Küche');await page.keyboard.press('Enter');
   await page.locator('#trace-done').click();await page.locator('#trace-kuerzel').fill('Ka');await page.locator('#trace-ok').click();await page.locator('#trace-proben').waitFor();
   assert.deepEqual(await page.locator('#trace-angebot-liste li').allTextContents(),['P1 → Küche']);
   assert.equal(await page.evaluate(()=>!!document.getElementById('trace-proben').closest('#side-panel')),true,'Karte in der Spalte');assert.equal(await offen(page),true,'Spalte klappt für die Karte auf');
   assert.equal(await page.evaluate(()=>{const d=document.getElementById('drawing').getBoundingClientRect(),k=document.getElementById('trace-proben').getBoundingClientRect();return k.left>=d.right-1;}),true,'Karte liegt neben der Karte');
   await page.locator('#trace-nicht-jetzt').click();await page.locator('#trace-proben-zu').click().catch(()=>{});await page.locator('#trace-proben').waitFor({state:'hidden'});
   assert.equal(await offen(page),false,'„Schließen“ stellt den Zustand vor der Karte wieder her');
   await page.setViewportSize({width:390,height:844});await pk.spalte(page);await pk.schritt(page,2);await page.locator('#trace-vergleich').click();await page.locator('#trace-proben').waitFor();
   assert.equal(await page.evaluate(()=>document.getElementById('trace-proben').parentElement.id),'stage','schmal: schwebt auf der Karte wie bisher');
   await page.locator('#trace-proben-zu').click();await page.locator('#trace-proben').waitFor({state:'hidden'});
  });
  assert.deepEqual(errors.filter(m=>m!=='ResizeObserver loop completed with undelivered notifications.'),[]);
 }finally{await browser.close();}
}
