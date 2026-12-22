// Hinweiszeile auf jedem ausgegebenen Plan (2.14.0): „… nicht für Maß-, Flächen- oder Mengenermittlungen geeignet“,
// Maßstab nur „ca.“, kein Druckhinweis auf dem Blatt, Skizzen in der Ausgabe ohne m² (in der App bleiben sie stehen).
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject,openExport,closeExport} from './runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const HINWEIS='Dieser Plan dient nur der Dokumentation der Probenahmestellen und -flächen. Er ist nicht maßgenau und nicht für Maß-, Flächen- oder Mengenermittlungen geeignet.';
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
async function drag(page,a,b){const p=await toScreen(page,...a),q=await toScreen(page,...b);await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move((p.x+q.x)/2,(p.y+q.y)/2,{steps:3});await page.mouse.move(q.x,q.y,{steps:3});await page.mouse.up();}
const svgVon=d=>Buffer.from(d.split(',')[1],'base64').toString('utf8');
/** Eine Ausgabe erstellen und zurückgeben, was dabei gezeichnet wurde: Texte (mit Lage auf dem Blatt) und Planbilder. */
async function ausgabe(page,format,framed=true){
 await openExport(page);await page.locator('#format').selectOption(format);if(format==='png')await page.locator('#framed').setChecked(framed);
 await page.evaluate(()=>{window.__texte=[];window.__bilder=[];});
 const dl=page.waitForEvent('download',{timeout:60000});await pk.ausgeben(page);await dl;
 const r=await page.evaluate(()=>({texte:window.__texte,bilder:window.__bilder}));await closeExport(page);
 return {...r,alles:r.texte.map(t=>t.s).join(' ')};
}
/** Vor dem Laden: Texte und Planbilder mitschreiben, die auf die Ausgabe gezeichnet werden. */
const mitschrift=()=>{try{localStorage.setItem('plankit-schnellskizze','0');}catch{}
   window.__texte=[];window.__bilder=[];const P=CanvasRenderingContext2D.prototype,ft=P.fillText,di=P.drawImage;
   P.fillText=function(s,x,y,...r){const m=this.getTransform();window.__texte.push({s:String(s),x:(m.a*x+m.e)/this.canvas.width,y:(m.d*y+m.f)/this.canvas.height,rechts:(m.a*(x+Math.min(this.measureText(s).width,r[0]??Infinity))+m.e)/this.canvas.width});return ft.call(this,s,x,y,...r);};
   P.drawImage=function(img,...r){if(img instanceof HTMLImageElement&&img.src.startsWith('data:image/svg+xml;base64,'))window.__bilder.push(img.src);return di.call(this,img,...r);};};
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
for(const engine of engines){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});
  await context.addInitScript(mitschrift);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
  await page.locator('#welcome-sketch').click();await page.locator('#sketch-actions').waitFor();
  await drag(page,[100,100],[620,560]);await page.locator('#sketch-name').fill('Wohnen');await page.locator('#sketch-name').press('Tab');
  await page.locator('#sketch-done').click();await pk.modus(page,'sample');{const q=await toScreen(page,250,250);await page.mouse.click(q.x,q.y);}
  await check(`${engine}: in der App zeigt die Skizze weiter die m²`,async()=>{
   assert.match(svgVon((await savedProject(page)).plan.data),/>23,9 m²</);
  });
  for(const [name,format,framed] of [['PDF A4','pdf-a4'],['PDF A3','pdf-a3'],['Bild mit Schriftfeld','png',true],['Bild ohne Schriftfeld','png',false],['Word-Anlage','anlage']])await check(`${engine}: ${name} – Hinweiszeile im Blatt, Maßstab „ca.“, keine m²`,async()=>{
   const r=await ausgabe(page,format,framed);
   assert.ok(r.alles.includes(HINWEIS),`Hinweis fehlt: ${r.alles.slice(0,300)}`);
   const start=r.texte.findIndex(t=>t.s.startsWith('Dieser Plan dient'));
   for(const t of r.texte.slice(start).filter(t=>HINWEIS.includes(t.s)&&t.s.length>12))assert.ok(t.x>=0&&t.rechts<=1.001&&t.y>0&&t.y<1,`im Blatt: ${JSON.stringify(t)}`);
   assert.doesNotMatch(r.alles,/Tatsächliche Größe|Maßstab 1:|M 1:/);
   if(format!=='png'||framed){assert.match(r.alles,/Maßstab ca\. 1:/);assert.match(r.alles,/M ca\. 1:/);}
   const plaene=r.bilder.map(svgVon).filter(s=>s.includes('Wohnen'));assert.ok(plaene.length,'Planbild gezeichnet');
   assert.ok(plaene.some(s=>!s.includes('m²')),'Planbild ohne m²');
  });
  await check(`${engine}: die Ausgabe ändert das Projekt nicht`,async()=>{
   assert.match(svgVon((await savedProject(page)).plan.data),/>23,9 m²</);
  });
  // Hoher, schmaler Plan: die Word-Anlage nimmt die Seitenleiste, das Planfeld ist nur gut 76 mm breit – der umbrochene Hinweis
  // muss trotzdem im 6-mm-Rand unter dem Plan bleiben (Blatt 159 × 192 mm, Rahmen 0,3 mm).
  await check(`${engine}: Word-Anlage mit schmalem Planfeld – Hinweis bleibt unter dem Plan`,async()=>{
   const c2=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});await c2.addInitScript(mitschrift);
   const p2=await c2.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(base);
   await p2.locator('#welcome-sketch').click();await p2.locator('#sketch-actions').waitFor();
   await drag(p2,[100,20],[200,680]);await p2.locator('#sketch-done').click();
   await pk.modus(p2,'sample');{const q=await toScreen(p2,150,250);await p2.mouse.click(q.x,q.y);}
   const r=await ausgabe(p2,'anlage'),zeilen=r.texte.filter(t=>t.s.length>12&&HINWEIS.includes(t.s));
   assert.ok(r.alles.includes(HINWEIS));assert.ok(zeilen.length>1,`umbrochen: ${JSON.stringify(zeilen)}`);
   assert.ok(zeilen.every(t=>t.rechts*159<=76.7),`im schmalen Planfeld: ${JSON.stringify(zeilen)}`);
   const erste=191.7-Math.min(...zeilen.map(t=>t.y))*192;assert.ok(erste<=4.6,`erste Zeile ${erste.toFixed(2)} mm über dem Feldrand`);
   await c2.close();
  });
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
