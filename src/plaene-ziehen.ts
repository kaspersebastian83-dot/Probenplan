// Pläne in der Planliste (Schritt ①) durch Ziehen sortieren (2.16.0).
// Maus: an der ganzen Karte. Finger/Stift: nur am Griff, damit die Liste weiter scrollt. Tastatur: Pfeiltasten auf dem Griff. Esc bricht ab.
export interface ZiehHooks {
  /** Gesperrt beim Laden, Zuschneiden, Zeichnen und bei nur einem Plan. */
  darf():boolean;
  /** Während des Ziehens darf die Liste nicht neu gezeichnet werden (Vorschaubilder kommen verzögert). */
  gezogen(an:boolean):void;
  verschieben(von:number,nach:number):void;
}
const SCHWELLE=5,ABSTAND=6,RAND=28,GLEITEN_MS=260;
type Lagen=Map<string,number>;
const planKarten=(liste:HTMLElement)=>[...liste.querySelectorAll<HTMLElement>('.sheet')];
/** Wo jede Karte gerade zu sehen ist (Plan-Kennung → Oberkante), auch mitten in einer Bewegung. */
export const lagen=(liste:HTMLElement):Lagen=>new Map(planKarten(liste).map(k=>[k.dataset.plan||'',k.getBoundingClientRect().top]));
const anhalten=(karten:HTMLElement[])=>{for(const k of karten)for(const a of k.getAnimations())if(a.id==='gleiten')a.cancel();};
/** Lässt die Karten von `vorher` an ihren jetzigen Platz gleiten (Ziehen, „Nach oben/unten“, Pfeiltasten, Rückgängig). Nicht bei „Bewegung reduzieren“. */
export function gleiten(liste:HTMLElement,vorher:Lagen){
  const karten=planKarten(liste);anhalten(karten);if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const wege=karten.map(k=>(vorher.get(k.dataset.plan||'')??NaN)-k.getBoundingClientRect().top);
  karten.forEach((k,i)=>{if(Math.abs(wege[i])>=1)k.animate([{transform:`translateY(${wege[i]}px)`},{transform:'none'}],{duration:GLEITEN_MS,easing:'cubic-bezier(.2,.8,.2,1)',id:'gleiten'});});
}
export function plaeneZiehbar(liste:HTMLElement,hooks:ZiehHooks){
  interface Zug {id:number;y0:number;y:number;griffAb:number;von:number;nach:number;los:boolean;karten:HTMLElement[];oben:number[];hoehe:number[]}
  let zug:Zug|null=null,klickSperre=false;
  const inListe=(y:number)=>y-liste.getBoundingClientRect().top+liste.scrollTop;
  function zeigen(z:Zug){
    const {karten,oben,hoehe,von}=z,letzte=karten.length-1,h=hoehe[von];
    const kante=Math.max(oben[0],Math.min(oben[letzte]+hoehe[letzte]-h,inListe(z.y)-z.griffAb));
    // Ein Nachbar macht Platz, sobald die gezogene Karte seine Mitte überdeckt.
    z.nach=oben.filter((o,i)=>i<von?o+hoehe[i]/2<kante:i>von&&o+hoehe[i]/2<kante+h).length;
    karten.forEach((k,i)=>{const dy=i===von?kante-oben[von]:i>von&&i<=z.nach?-(h+ABSTAND):i<von&&i>=z.nach?h+ABSTAND:0;k.style.transform=dy?`translateY(${dy}px)`:'';});
  }
  function rollen(){
    const z=zug;if(!z?.los)return;const r=liste.getBoundingClientRect(),v=z.y<r.top+RAND?-6:z.y>r.bottom-RAND?6:0;
    if(v){const vorher=liste.scrollTop;liste.scrollTop+=v;if(liste.scrollTop!==vorher)zeigen(z);}
    requestAnimationFrame(rollen);
  }
  function start(z:Zug){
    z.los=true;hooks.gezogen(true);z.karten[z.von].classList.add('zieht');liste.classList.add('sortiert');
    try{liste.setPointerCapture(z.id);}catch{/* Zeiger schon weg: pointercancel folgt */}
    requestAnimationFrame(rollen);
  }
  function ende(gilt:boolean){
    const z=zug;if(!z)return;zug=null;if(!z.los)return;const vorher=lagen(liste);
    for(const k of z.karten){k.style.transform='';k.classList.remove('zieht');}liste.classList.remove('sortiert');
    klickSperre=true;setTimeout(()=>{klickSperre=false;},0);   // der Klick nach dem Loslassen wechselt den Plan nicht
    hooks.gezogen(false);if(gilt&&z.nach!==z.von)hooks.verschieben(z.von,z.nach);
    gleiten(liste,vorher);   // vom Loslassen aus an den Platz, nicht vom alten Platz
  }
  liste.addEventListener('pointerdown',e=>{
    const ziel=e.target as HTMLElement,karte=ziel.closest<HTMLElement>('.sheet');
    if(zug||!karte||!e.isPrimary||e.button!==0||ziel.closest('.sheet-more')||(e.pointerType!=='mouse'&&!ziel.closest('.sheet-grip'))||!hooks.darf())return;
    const karten=planKarten(liste);anhalten(karten);const von=karten.indexOf(karte),basis=liste.getBoundingClientRect().top-liste.scrollTop,rects=karten.map(k=>k.getBoundingClientRect());
    const oben=rects.map(r=>r.top-basis);
    zug={id:e.pointerId,y0:e.clientY,y:e.clientY,griffAb:inListe(e.clientY)-oben[von],von,nach:von,los:false,karten,oben,hoehe:rects.map(r=>r.height)};
  });
  window.addEventListener('pointermove',e=>{
    if(!zug||e.pointerId!==zug.id)return;if(e.pointerType==='mouse'&&!(e.buttons&1)){ende(false);return;}
    zug.y=e.clientY;if(!zug.los){if(Math.abs(zug.y-zug.y0)<SCHWELLE)return;start(zug);}
    zeigen(zug);
  });
  window.addEventListener('pointerup',e=>{if(zug&&e.pointerId===zug.id)ende(true);});
  window.addEventListener('pointercancel',e=>{if(zug&&e.pointerId===zug.id)ende(false);});
  window.addEventListener('blur',()=>ende(false));
  // Beim Ziehen keine Tastenkürzel (z. B. Strg+Z, Bild↓): sie würden die Liste unter dem Zeiger ändern.
  window.addEventListener('keydown',e=>{if(!zug?.los)return;e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')ende(false);},true);
  liste.addEventListener('click',e=>{if(klickSperre){e.preventDefault();e.stopImmediatePropagation();}},true);
  liste.addEventListener('dragstart',e=>e.preventDefault());
  liste.addEventListener('keydown',e=>{
    const griff=(e.target as HTMLElement).closest<HTMLElement>('.sheet-grip'),schritt=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;if(!griff||!schritt)return;
    e.preventDefault();e.stopPropagation();const von=Number(griff.dataset.grip),nach=von+schritt;
    if(!hooks.darf()||nach<0||nach>=liste.querySelectorAll('.sheet').length)return;
    hooks.verschieben(von,nach);liste.querySelector<HTMLElement>(`[data-grip="${nach}"]`)?.focus();
  });
}
