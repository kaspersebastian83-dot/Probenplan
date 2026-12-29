// Schriftfeld (2.14.3): Im Projektordner steht als Gutachten-Nr. der Ordnername („Nummer Straße Ort Auftraggeber“). Er muss auf dem
// Blatt vollständig stehen – bis 2.14.2 blieb davon oft nur „99.9001 …“ übrig. Nur die Nummer: Aufteilung wie bisher.
import * as pk from './pk-ui.mjs';
import {chromium,webkit,openExport,closeExport} from './runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const toScreen=(page,x,y)=>page.locator('#drawing').evaluate((el,[x,y])=>{const q=new DOMPoint(x,y).matrixTransform(el.getScreenCTM());return {x:q.x,y:q.y};},[x,y]);
async function drag(page,a,b){const p=await toScreen(page,...a),q=await toScreen(page,...b);await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move((p.x+q.x)/2,(p.y+q.y)/2,{steps:3});await page.mouse.move(q.x,q.y,{steps:3});await page.mouse.up();}
/** Texte mitschreiben, die auf das Blatt gezeichnet werden: Lage in Pixeln, ungestauchte Breite und Schriftgröße. */
const mitschrift=()=>{try{localStorage.setItem('plankit-schnellskizze','0');}catch{}
  window.__texte=[];const P=CanvasRenderingContext2D.prototype,ft=P.fillText;
  P.fillText=function(s,x,y,...r){window.__texte.push({s:String(s),x,y,breite:this.measureText(s).width,max:r[0]??Infinity,px:Number(this.font.match(/([\d.]+)px/)?.[1])});return ft.call(this,s,x,y,...r);};};
/** Blatt ausgeben → Inhalt der Schriftfeld-Zeile „Gutachten-Nr. | Datum“. */
async function schriftfeld(page,format,report){
 await openExport(page);await page.locator('#report').fill(report);await page.locator('#report').press('Tab');
 await page.locator('#format').selectOption(format);if(format==='png')await page.locator('#framed').setChecked(true);
 await page.evaluate(()=>{window.__texte=[];});
 const dl=page.waitForEvent('download',{timeout:60000});await pk.ausgeben(page);await dl;
 const t=await page.evaluate(()=>window.__texte);await closeExport(page);
 const i=t.findLastIndex(x=>x.s==='Gutachten-Nr.'),d=t.findLastIndex(x=>x.s==='Datum'),m=t.findLastIndex(x=>x.s==='Maßstab'),b=t.findLastIndex(x=>x.s==='Blatt');
 assert.ok(i>=0&&d>i&&m>d&&b>m,`Schriftfeld: ${JSON.stringify(t.slice(-14))}`);
 return {zeilen:t.slice(i+1,d),label:t[i],datumLabel:t[d],datum:t[d+1],massstab:t[m],blatt:t[b]};
}
const FORMATE=[['PDF A4','pdf-a4'],['PDF A3','pdf-a3'],['Bild mit Schriftfeld','png'],['Word-Anlage','anlage']];
const engines=(process.env.ENGINES||'chromium,webkit').split(',');
for(const engine of engines){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});await context.addInitScript(mitschrift);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
  await page.locator('#welcome-sketch').click();await page.locator('#sketch-actions').waitFor();
  await drag(page,[100,100],[620,560]);await page.locator('#sketch-done').click();
  await pk.modus(page,'sample');{const q=await toScreen(page,250,250);await page.mouse.click(q.x,q.y);}
  /** Nichts gestaucht, nichts über dem Datum, alles zwischen Beschriftung und der Zeile darunter. */
  const sitzt=r=>{for(const z of r.zeilen){assert.ok(z.breite<=z.max+.01,`nicht gestaucht: ${JSON.stringify(z)}`);assert.ok(z.x+z.breite<r.datumLabel.x,`nicht über dem Datum: ${JSON.stringify(z)}`);assert.ok(z.y-z.px*.72>r.label.y&&z.y<r.massstab.y-r.massstab.px,`in der Zeile: ${JSON.stringify(z)}`);}
   assert.match(r.datum.s,/^\d\d\.\d\d\.\d{4}$/);assert.ok(r.datum.breite<=r.datum.max+.01,'Datum nicht gestaucht');};
  for(const [name,format] of FORMATE){
   for(const [art,wert] of [['üblicher Ordnername','99.9001 Musterstraße Neustadt Dr. Mu'],['langer Ordnername','99.9001 Musterstraße 123-125 Neustadt an der Weinstraße Wohnungsbau Mustermann']])await check(`${engine}: ${name} – ${art} steht vollständig im Schriftfeld`,async()=>{
    const r=await schriftfeld(page,format,wert);assert.equal(r.zeilen.map(z=>z.s).join(' '),wert);sitzt(r);
   });
   await check(`${engine}: ${name} – nur die Nummer: Aufteilung wie bisher`,async()=>{
    const r=await schriftfeld(page,format,'99.9001');assert.deepEqual(r.zeilen.map(z=>z.s),['99.9001']);assert.equal(r.datumLabel.x,r.blatt.x);sitzt(r);
   });
  }
  await check(`${engine}: überlanger Name – zwei Zeilen, erst am Ende „…“`,async()=>{
   const wert=`99.9001 ${'Wohnungsbaugesellschaft '.repeat(4)}`.trim().slice(0,100),r=await schriftfeld(page,'pdf-a4',wert);
   assert.equal(r.zeilen.length,2);const text=r.zeilen.map(z=>z.s).join(' ');
   if(text!==wert){assert.match(text,/ …$/);assert.ok(wert.startsWith(text.slice(0,-2)));assert.ok(text.length>60,text);}sitzt(r);
  });
  assert.deepEqual(errors,[]);await context.close();
 }finally{await browser.close();}
}
console.log('Schriftfeld: alle Prüfungen bestanden.');
