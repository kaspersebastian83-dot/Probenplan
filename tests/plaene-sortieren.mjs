// Pläne in der Planliste durch Ziehen sortieren (2.16.0): Maus, Finger (nur am Griff), Tastatur, Esc, Rückgängig, lange Liste, lange Namen.
import * as pk from './pk-ui.mjs';
import {chromium,webkit,savedProject} from './runtime.mjs';
import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://localhost:4173';
const plan=i=>({name:`Blatt ${i}.svg`,mimeType:'image/svg+xml',buffer:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560"><rect width="800" height="560" fill="white"/><path d="M20 20H${300+i*40}V540H20Z" fill="none" stroke="black" stroke-width="6"/></svg>`)});
const NAMEN=['Wohnung A2, Dachgeschoss','Wohnung A2','Keller','EG'];
async function check(name,fn){await fn();console.log(`OK ${name}`);}
const namen=page=>page.locator('#sheet-list .sheet b').allTextContents();
const aktiv=page=>page.locator('#sheet-list .sheet.active b').textContent();
const ruhig=page=>page.waitForFunction(()=>!document.getElementById('sheet-list').getAnimations({subtree:true}).length);
const karte=async(page,i)=>{await ruhig(page);const r=await page.locator('#sheet-list .sheet').nth(i).boundingBox();return {...r,mitte:r.y+r.height/2};};
async function anlegen(page,liste){
 await page.goto(base);await page.locator('#file').setInputFiles(plan(0));await page.locator('#welcome').waitFor({state:'hidden'});await pk.schritt(page,1);
 for(let i=1;i<liste.length;i++){await page.locator('#sheet-file').setInputFiles(plan(i));await page.waitForFunction(n=>document.querySelectorAll('#sheet-list .sheet').length===n,i+1);await pk.schritt(page,1);}
 for(let i=0;i<liste.length;i++){await page.locator(`#sheet-list [data-sheet="${i}"]`).click();await page.locator('#sheet-list [data-sheet-menu]').click();await page.locator('#sheet-name').fill(liste[i]);await page.locator('#sheet-ok').click();await page.locator('#sheet-dialog').waitFor({state:'hidden'});}
 assert.deepEqual(await namen(page),liste);
}
/** Karte von→nach ziehen; dx = Abstand vom linken Kartenrand (12 = Griff, 130 = Name). */
async function ziehen(page,von,nach,{dx=130,los=true}={}){
 const a=await karte(page,von),z=await karte(page,nach),ziel=z.mitte+(nach>von?6:-6);
 await page.mouse.move(a.x+dx,a.mitte);await page.mouse.down();await page.mouse.move(a.x+dx,ziel,{steps:12});if(los)await page.mouse.up();
}
for(const engine of ['chromium','webkit']){
 const browser=await ({chromium,webkit}[engine]).launch();
 try{
  const context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await anlegen(page,NAMEN);
  await check(`${engine}: Liste – Griffe, Hinweis, „4 Pläne“, langer Name ganz lesbar, kein waagerechter Rollbalken`,async()=>{
   assert.equal(await page.locator('.sheet-grip').count(),4);assert.ok(await page.locator('#pk-sortieren').isVisible());assert.equal(await page.locator('#pk-kopf-zahl').textContent(),'4 Pläne');
   assert.ok(await page.evaluate(()=>{const l=document.getElementById('sheet-list');return l.scrollWidth<=l.clientWidth&&[...l.querySelectorAll('.sheet')].every(k=>{const r=k.getBoundingClientRect(),b=k.querySelector('b'),t=b.getBoundingClientRect();return b.scrollWidth<=b.clientWidth+1&&t.right<=r.right&&t.bottom<=r.bottom;});}));
  });
  await check(`${engine}: Ziehen mit der Maus – Reihenfolge, Proben bleiben an ihrem Plan, gewählter Plan bleibt gewählt`,async()=>{
   await page.locator('#sheet-list [data-sheet="2"]').click();await pk.modus(page,'sample');
   const m=await page.locator('#drawing').boundingBox();await page.mouse.click(m.x+m.width*.45,m.y+m.height*.5);assert.equal((await savedProject(page)).markers.length,1);
   await pk.schritt(page,1);await page.locator('#sheet-list [data-sheet="1"]').click();
   await ziehen(page,2,0);assert.deepEqual(await namen(page),['Keller','Wohnung A2, Dachgeschoss','Wohnung A2','EG']);assert.equal(await aktiv(page),'Wohnung A2');
   assert.deepEqual(await page.locator('#pk-plaene [data-pk-sheet]').allTextContents(),['Keller','Wohnung A2, Dachgeschoss','Wohnung A2','EG']);
   const saved=await savedProject(page);assert.deepEqual(saved.sheets.map(s=>s.name),['Keller','Wohnung A2, Dachgeschoss','Wohnung A2','EG']);assert.equal(saved.active,2);assert.deepEqual(saved.sheets[0].markers.map(x=>x.label),['P1']);
   await ziehen(page,0,3,{dx:12});assert.deepEqual(await namen(page),['Wohnung A2, Dachgeschoss','Wohnung A2','EG','Keller']);
   await page.keyboard.press('Control+z');assert.deepEqual(await namen(page),['Keller','Wohnung A2, Dachgeschoss','Wohnung A2','EG']);
   await page.keyboard.press('Control+z');assert.deepEqual(await namen(page),NAMEN);
  });
  await check(`${engine}: nach unten bis zur nächsten Karte = genau eine Stelle; kleines Wackeln bleibt ein Klick`,async()=>{
   await ziehen(page,1,2);assert.deepEqual(await namen(page),['Wohnung A2, Dachgeschoss','Keller','Wohnung A2','EG']);await page.keyboard.press('Control+z');
   const a=await karte(page,3);await page.mouse.move(a.x+130,a.mitte);await page.mouse.down();await page.mouse.move(a.x+132,a.mitte+3);await page.mouse.up();
   assert.equal(await aktiv(page),'EG');assert.deepEqual(await namen(page),NAMEN);
  });
  await check(`${engine}: Esc bricht ab, Strg+Z während des Ziehens ändert nichts`,async()=>{
   await ziehen(page,3,0,{los:false});assert.equal(await page.locator('.sheet.zieht').count(),1);await page.keyboard.press('Control+z');await page.keyboard.press('Escape');assert.equal(await page.locator('.sheet.zieht').count(),0);await page.mouse.up();
   assert.deepEqual(await namen(page),NAMEN);assert.equal(await page.locator('#sheet-list .sheet').evaluateAll(l=>l.filter(k=>k.style.transform).length),0);
  });
  await check(`${engine}: Pfeiltasten auf dem Griff und „Nach oben“/„Nach unten“ unter „⋯“`,async()=>{
   await page.locator('[data-grip="0"]').focus();await page.keyboard.press('ArrowUp');assert.deepEqual(await namen(page),NAMEN);
   await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');assert.deepEqual(await namen(page),['Wohnung A2','Keller','Wohnung A2, Dachgeschoss','EG']);assert.equal(await page.evaluate(()=>document.activeElement?.dataset.grip),'2');
   await page.locator('#sheet-list [data-sheet="1"]').click();await page.locator('#sheet-list [data-sheet-menu]').click();assert.equal(await page.locator('#sheet-left').textContent(),'↑ Nach oben');assert.equal(await page.locator('#sheet-right').textContent(),'↓ Nach unten');
   await page.locator('#sheet-left').click();await page.locator('#sheet-ok').click();assert.deepEqual(await namen(page),['Keller','Wohnung A2','Wohnung A2, Dachgeschoss','EG']);
  });
  await check(`${engine}: der Plan gleitet an seinen Platz, statt zu springen; nicht bei „Bewegung reduzieren“`,async()=>{
   const wege=()=>page.evaluate(()=>[...document.querySelectorAll('#sheet-list .sheet')].map(k=>{const a=k.getAnimations().find(a=>a.id==='gleiten');return a?[a.effect.getTiming().duration,Math.sign(new DOMMatrix(a.effect.getKeyframes()[0].transform).f)]:null;}));
   const taste=k=>page.evaluate(k=>{const g=document.querySelector('[data-grip="0"]');g.focus();g.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));},k);
   await ruhig(page);await taste('ArrowDown');assert.deepEqual(await wege(),[[260,1],[260,-1],null,null]);
   await ruhig(page);await page.emulateMedia({reducedMotion:'reduce'});await taste('ArrowDown');assert.deepEqual(await wege(),[null,null,null,null]);await page.emulateMedia({reducedMotion:null});
   await ruhig(page);await page.locator('#sheet-list [data-sheet="3"]').click();assert.deepEqual(await wege(),[null,null,null,null],'nur wechseln bewegt nichts');
  });
  assert.deepEqual(errors,[]);await context.close();
  // Lange Liste: die Liste rollt beim Ziehen am Rand mit.
  const c2=await browser.newContext({viewport:{width:1366,height:700}}),p2=await c2.newPage(),lang=['A','B','C','D','E','F','G','H','I'];await anlegen(p2,lang);
  await check(`${engine}: lange Liste rollt beim Ziehen mit, ein Plan kommt von ganz oben nach ganz unten`,async()=>{
   await p2.locator('#sheet-list').evaluate(l=>{l.scrollTop=0;});const l=await p2.locator('#sheet-list').boundingBox(),a=await karte(p2,0);
   assert.ok(await p2.locator('#sheet-list').evaluate(l=>l.scrollHeight>l.clientHeight+100));
   await p2.mouse.move(a.x+130,a.mitte);await p2.mouse.down();await p2.mouse.move(a.x+130,l.y+l.height-8,{steps:8});
   await p2.waitForFunction(()=>{const l=document.getElementById('sheet-list');return l.scrollTop+l.clientHeight>=l.scrollHeight-1;});await p2.mouse.move(a.x+130,l.y+l.height+30,{steps:3});await p2.mouse.up();
   assert.deepEqual(await namen(p2),['B','C','D','E','F','G','H','I','A']);
  });
  await c2.close();
  // Finger: echte Berührungen gibt es im Test nur über Chromium.
  if(engine==='chromium'){
   const c3=await browser.newContext({viewport:{width:1100,height:800},hasTouch:true}),p3=await c3.newPage();await anlegen(p3,NAMEN);
   await check('chromium: Finger – am Griff wird sortiert, auf der Karte nicht',async()=>{
    const cdp=await c3.newCDPSession(p3),wisch=async(von,nach,dx)=>{const a=await karte(p3,von),z=await karte(p3,nach);const punkt=y=>[{x:a.x+dx,y}];
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:punkt(a.mitte)});for(let i=1;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:punkt(a.mitte+(z.mitte-6-a.mitte)*i/10)});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
    await wisch(3,1,130);assert.deepEqual(await namen(p3),NAMEN);
    await wisch(3,1,12);assert.deepEqual(await namen(p3),['Wohnung A2, Dachgeschoss','EG','Wohnung A2','Keller']);
   });
   await c3.close();
  }
 }finally{await browser.close();}
}
