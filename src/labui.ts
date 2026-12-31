import {labelkitReport} from './labelkit';
import {roomAt,quickSketchOn} from './sketch';
import {traceRoomAt} from './trace';
import {IST_PROBE_NR,probeSort,addMarker,allAreas,allMarkers,typeFromArt,shapeForType,pendingShape,SHAPES,SHAPE_NAMES,SHAPE_SYMBOL,type LabSample,type Marker,type Point,type Project,type Shape} from './model';
import {applyLabImport,beschreibungWeichtAb,hasLabResult,originFromReport,projectLabRows,sourceFilename,sourceText} from './lab-provenance';
import {faerbtPunkt} from './ergebnisse';
import {copyLab,validLab} from './import';
import {blankReport,readLabFiles,reportWarnings,type LabReport} from './labreport';
import {download} from './storage';
import {jetztText,naechste,raumVon,setWeiter,weiterOn} from './weiter';
import {gesetzterPartner,offenerPartner,paarText,verbinden} from './paar';
import {Probenliste,markerZuProbe,zurueckZuOffen} from './probenliste';
import {listeOn} from './panel-tabs';
import type {Storno} from './storno';
interface Hooks {project:()=>Project|null;labelkitProject:()=>string|null;/** Im Projektordner: Laborberichte kommen aus ResultKit */resultkit?:()=>string|null;blocked:()=>boolean;busy:(value:boolean)=>void;mutate:(fn:(p:Project)=>void)=>void;point:(e:{clientX:number;clientY:number})=>Point;mode:(mode:string)=>void;error:(e:unknown)=>void;selected:(id:string|null)=>void;/** Neue Probenliste: Punkt wählen / im Plan zeigen / hervorheben / löschen, Plan- und Punktauswahl, Wertetext */pick?:(id:string,sheet:number)=>void;show?:(id:string,sheet:number)=>void;hover?:(id:string|null)=>void;del?:(id:string)=>void;/** 2.19.0: Meldung mit Knopf „Rückgängig“ */rueckgaengig?:(text:string)=>void;selectedMarker?:()=>string|null;activeSheet?:()=>number;wert?:(m:Marker)=>string;/** LabelKit-Import übernommen: stornierte Proben dieser Datei (Hinweis bei schon gesetzten Punkten) */storno?:(liste:Storno[])=>void;/** Ortstermin je Zeile der Probenliste (2.7.0) */termin?:(label:string,datum:string|undefined,vonHand:boolean)=>{text:string;ohne:boolean;title:string}|null;/** 2.8.0: Meldung nach dem Einfärben gesetzter Punkte */meldung?:(text:string)=>void}
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
const button=(text:string,fn:()=>void)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b;};
const shapeSelect=(value:string,placeholder?:string)=>{const s=el('select');if(placeholder)s.append(new Option(placeholder,''));for(const f of SHAPES)s.append(new Option(`${SHAPE_SYMBOL[f]} ${SHAPE_NAMES[f]}`,f));s.value=value;return s;};
/** Finger/Stift: Der Browser schickt nach dem Antippen noch einen Klick an dieselbe Stelle. Rollt die Liste beim Wählen, läge dort eine andere Probe – er zählt nicht. */
function klickDanachVerwerfen(){const weg=(e:Event)=>{e.preventDefault();e.stopPropagation();ende();},ende=()=>{window.removeEventListener('click',weg,true);clearTimeout(uhr);},uhr=setTimeout(ende,400);window.addEventListener('click',weg,true);}
const fields=['label','ref','desc','art','labNr','datum'] as const;
const names=['P-Nummer','Probenreferenz','Probenbeschreibung','Probenart','Labor-Nr.','Probenahmedatum'];
export class LabUI {
 private panel=el('section');private list=el('div');private counter=el('p');private review=el('dialog');private table=el('tbody');private warnings=el('div');private confirm:HTMLButtonElement;private bulk!:HTMLButtonElement;private open:HTMLButtonElement;private clear!:HTMLButtonElement;private file=el('input');private chip=el('div');private chipText=el('span');private trenn=button('Einzeln setzen',()=>this.einzeln());private sw=el('input');private note='';private liste:Probenliste;private swLabel=el('label');
 private report:LabReport=blankReport();private choices=new Map<LabSample,string>();private selected:string|null=null;private loading=false;
 private drag:{id:number;label:string;x:number;y:number;moved:boolean}|null=null;private intro=el('p');private quelleHinweis=el('p');private faerbenHinweis=el('p');private addRow!:HTMLButtonElement;private ghost=el('div');private meta=new Map<string,HTMLInputElement>();
 constructor(private hooks:Hooks){
  this.panel.className='lab-section';this.panel.id='lab-panel';this.panel.append(el('h2','Laborproben'));this.open=button('Proben übernehmen …',()=>this.file.click());this.open.id='lab-import';this.file.type='file';this.file.multiple=true;this.file.accept='.xml,.pdf,.json,application/xml,text/xml,application/pdf,application/json';this.file.hidden=true;this.file.id='lab-files';this.file.onchange=()=>{void this.import([...this.file.files||[]]);this.file.value='';};this.clear=button('Liste leeren',()=>this.clearPending());this.clear.id='pending-clear';this.clear.title='Alle noch nicht platzierten Proben aus der Liste entfernen (rückgängig mit Strg+Z)';this.panel.append(this.open,this.file,el('h3','Noch zu platzieren'),this.counter,this.list,button('Probenliste speichern',()=>this.summary()),this.clear);this.list.id='pending-list';this.counter.id='pending-count';document.querySelector('.markers-section')!.before(this.panel);
  this.sw.type='checkbox';this.sw.id='weiter-switch';this.sw.checked=weiterOn();this.sw.onchange=()=>{setWeiter(this.sw.checked);if(!this.sw.checked)this.note='';this.render(this.hooks.project());};const swLabel=this.swLabel;swLabel.className='weiter-switch';swLabel.title='Nach jeder platzierten Probe gleich die nächste offene wählen – erst im selben Raum, dann im nächsten';swLabel.append(this.sw,document.createTextNode(' Weiter-Platzieren (Test)'));this.open.after(swLabel);
  this.chip.id='weiter-chip';this.chip.className='weiter-chip';this.chip.hidden=true;this.chip.setAttribute('role','status');this.chipText.id='weiter-text';const skip=button('Überspringen',()=>this.skip()),done=button('Fertig (Esc)',()=>this.fertig());skip.id='weiter-skip';done.id='weiter-done';this.trenn.id='weiter-einzeln';this.trenn.title='Die beiden Proben liegen an verschiedenen Stellen – nacheinander setzen';this.chip.append(this.chipText,skip,this.trenn,done);document.getElementById('stage')?.append(this.chip);
  this.liste=new Probenliste({selectedLabel:()=>this.selected,selectedId:()=>this.hooks.selectedMarker?.()??null,activeSheet:()=>this.hooks.activeSheet?.()??0,choose:label=>this.choose(label),pick:(id,sheet)=>this.hooks.pick?.(id,sheet),show:(id,sheet)=>this.hooks.show?.(id,sheet),hover:id=>this.hooks.hover?.(id),remove:label=>this.removePending(label),back:(id,neu)=>this.zurueck(id,neu),del:id=>this.hooks.del?.(id),clear:()=>this.clearPending(),save:()=>this.summary(),wert:m=>this.hooks.wert?.(m)??'',termin:(label,datum,vonHand)=>this.hooks.termin?.(label,datum,vonHand)??null});this.panel.before(this.liste.root);
  this.ghost.id='lab-drag-ghost';this.ghost.hidden=true;document.body.append(this.ghost);
  this.review.id='lab-review';this.quelleHinweis.id='lab-quelle-fest';this.quelleHinweis.className='lab-quelle-fest';this.quelleHinweis.hidden=true;this.faerbenHinweis.id='lab-einfaerben';this.faerbenHinweis.className='lab-einfaerben';this.faerbenHinweis.hidden=true;this.review.append(el('h2','Laborproben prüfen'),this.intro,this.quelleHinweis,this.faerbenHinweis);const metadata=el('div');metadata.className='lab-metadata';for(const [key,title] of [['bericht','Berichtsnummer'],['auftragsreferenz','Auftragsreferenz'],['labor','Labor'],['quelle','Quelldatei']] as const){const label=el('label',title),input=el('input');input.dataset.meta=key;input.maxLength=key==='bericht'?160:key==='auftragsreferenz'?2000:500;input.readOnly=key==='quelle';input.oninput=()=>{this.report[key]=input.value;this.check();};this.meta.set(key,input);label.append(input);metadata.append(label);}this.review.append(metadata,this.warnings);this.warnings.id='lab-warnings';this.warnings.setAttribute('role','status');
  const wrap=el('div'),table=el('table'),head=el('tr'),tools=el('div');tools.className='lab-tools';wrap.className='lab-table-scroll';for(const title of [...names,'Form','Bei belegter Kennung','Reihenfolge'])head.append(el('th',title));const thead=el('thead');thead.append(head);table.append(thead,this.table);wrap.append(table);this.review.append(tools,wrap);
  const actions=el('div');actions.className='dialog-actions';this.confirm=button('Übernehmen',()=>this.apply());this.confirm.id='lab-confirm';this.bulk=button('Alle Konflikte: Aktualisieren',()=>{this.table.querySelectorAll<HTMLSelectElement>('.lab-conflict select:not([data-desc-anders])').forEach(sel=>{if(sel.querySelector('option[value="update"]')&&sel.value!=='update'){sel.value='update';sel.dispatchEvent(new Event('change'));}});});this.bulk.id='lab-update-all';this.bulk.title='Bereits vorhandene Proben (z. B. aus LabelKit) mit den Angaben und Messwerten dieses Berichts aktualisieren';
  const all=shapeSelect('','für alle Zeilen …');all.id='lab-shape-all';all.title='Form der Probenpunkte für alle Zeilen festlegen';all.onchange=()=>{const v=all.value as Shape;if(SHAPES.includes(v)){for(const r of this.report.rows)r.shape=v;this.renderTable();}all.value='';};
  const allLabel=el('label','Form der Probenpunkte');allLabel.append(all);tools.append(allLabel);
  actions.append(this.bulk);this.addRow=button('Zeile hinzufügen',()=>{if(this.report.herkunft||this.report.rows.length>=1000)return;this.report.rows.push({label:'',ref:'',desc:''});this.renderTable();});this.addRow.id='lab-add-row';actions.append(this.addRow,button('Probenliste speichern',()=>this.summary(this.report)),button('Abbrechen',()=>this.review.close()),this.confirm);this.review.append(actions);document.body.append(this.review);
  document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault();});document.addEventListener('drop',e=>{if(!e.dataTransfer?.files.length)return;e.preventDefault();void this.import([...e.dataTransfer.files]);});
  this.bindDrag(this.list);this.bindDrag(this.liste.container);
 }
 /** Offene Probe per Ziehen auf den Plan setzen (Maus, Touch, Stift) oder per Tippen zum Platzieren wählen – in der alten und der neuen Liste. */
 private bindDrag(list:HTMLElement){
  const labelOf=(entry:HTMLElement)=>entry.dataset.plabel??this.hooks.project()?.pending?.[Number(entry.dataset.pending)]?.label??null;
  list.addEventListener('pointerdown',e=>{const entry=(e.target as HTMLElement).closest<HTMLElement>('[data-pending],[data-plabel]');if(!entry||e.button>0||this.hooks.blocked())return;if(this.drag){this.cancelDrag();return;}const label=labelOf(entry);if(label===null)return;list.setPointerCapture(e.pointerId);this.drag={id:e.pointerId,label,x:e.clientX,y:e.clientY,moved:false};});
  list.addEventListener('pointermove',e=>{const d=this.drag;if(!d||d.id!==e.pointerId)return;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>(e.pointerType==='touch'?8:6))d.moved=true;if(d.moved){const offen=this.hooks.project()?.pending,r=offen?.find(x=>x.label===d.label),mit=offenerPartner(offen,r);this.ghost.textContent=r&&mit?paarText(r,mit):d.label;this.ghost.hidden=false;this.ghost.style.left=`${e.clientX+12}px`;this.ghost.style.top=`${e.clientY+12}px`;}});
  list.addEventListener('pointerup',e=>{const d=this.drag;if(!d||d.id!==e.pointerId)return;this.cancelDrag();if(!d.moved){if(e.pointerType!=='mouse')klickDanachVerwerfen();this.choose(d.label);return;}const svg=document.getElementById('drawing')!,r=svg.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){this.selected=d.label;this.placeAt(this.hooks.point(e),false);}});list.addEventListener('pointercancel',()=>this.cancelDrag());
 }
 private cancelDrag(){this.drag=null;this.ghost.hidden=true;}
 /** Offene Probe zum Platzieren wählen: Platziermodus, dann in den Plan tippen. */
 choose(label:string){if(!this.hooks.project()?.pending?.some(r=>r.label===label))return;this.note='';this.selected=label;this.hooks.mode('lab-place');this.render(this.hooks.project());this.scrollSel();}
 private scrollSel(){(listeOn()?this.liste.container:this.list).querySelector('[aria-pressed=true]')?.scrollIntoView?.({block:'nearest'});}
 /** Plan → Liste: Zeile des Punkts hervorheben. */
 listeHover(id:string|null){if(listeOn())this.liste.markHover(id);}
 render(p:Project|null){this.panel.hidden=!p;this.open.disabled=this.loading||this.hooks.blocked();this.sw.checked=weiterOn();const stage=document.getElementById('stage');if(stage)stage.dataset.weiter=weiterOn()?'on':'off';if(!p){this.chip.hidden=true;this.liste.root.hidden=true;return;}this.liste.root.hidden=false;{const ziel=listeOn()?this.liste.slot:this.panel;if(this.swLabel.parentElement!==ziel){if(ziel===this.panel)this.panel.querySelector('h2')?.after(this.swLabel);else ziel.append(this.swLabel);}}
  const pending=p.pending||[];if(this.selected!==null&&!pending.some(r=>r.label===this.selected))this.selected=null;const jetzt=this.selected===null?undefined:pending.find(r=>r.label===this.selected);this.chip.hidden=!(weiterOn()&&jetzt);const mit=offenerPartner(pending,jetzt),fest=mit?undefined:gesetzterPartner(p.markers,jetzt);this.trenn.hidden=!mit;if(jetzt)this.chipText.textContent=`${this.note}Als Nächstes setzen: ${jetztText(jetzt,mit)} · ${fest?`in den Plan oder auf ${fest.label} tippen`:'einfach in den Plan tippen'}`;if(listeOn())this.liste.render(p);
  const placed=allMarkers(p).filter(m=>m.lab).length;const floors=p.sheets&&p.sheets.length>1?p.sheets.map((s,i)=>({name:s.name,n:(i===(p.active??0)?p.markers:s.markers||[]).filter(m=>m.lab).length})).filter(f=>f.n):[];this.counter.textContent=`${placed} von ${placed+pending.length} platziert${floors.length?` (${floors.map(f=>`${f.name}: ${f.n}`).join(' · ')})`:''}${!pending.length&&placed?' · Alle Laborproben platziert.':''}`;this.list.replaceChildren();
  pending.forEach((r,index)=>{const item=el('div');item.className='pending-item';const b=el('button');b.className=`pending-row ${pendingShape(r)}`;b.dataset.pending=String(index);b.setAttribute('aria-pressed',String(this.selected===r.label));b.append(el('span',r.label),el('span',`${r.label} – ${r.desc||r.ref}`));b.onclick=()=>this.choose(r.label);const x=button('✕',()=>this.removePending(r.label));x.className='row-del';x.dataset.pendingDel=r.label;x.title=`${r.label} aus der Liste entfernen`;x.setAttribute('aria-label',`${r.label} aus der Liste entfernen`);x.addEventListener('pointerdown',e=>e.stopPropagation());item.append(b,x);this.list.append(item);});this.clear.hidden=pending.length<2;if(!pending.length)this.list.append(el('p',placed?'Platzierung vollständig.':'Noch kein Laborbericht übernommen.'));
 }
 /** Fertige Probenliste (z. B. aus LabelKit) wie einen Bericht prüfen und übernehmen. */
 show(report:LabReport){if(!this.hooks.project()){this.hooks.error(Error('Bitte zuerst einen Grundriss laden.'));return;}if(this.loading||this.hooks.blocked()||this.review.open)return;this.report=report;this.oeffnen();}
 /** Prüfdialog füllen und zeigen. Kommt die Liste aus LabelKit oder ResultKit (Audit M5), sind Nummer, Texte und Labordaten nur lesbar. */
 private oeffnen(){
  const fest=this.report.herkunft;this.choices.clear();for(const [key,input] of this.meta){input.value=this.report[key as 'bericht'];input.readOnly=key==='quelle'||!!fest;}
  this.intro.textContent=fest?'Form und Reihenfolge prüfen. Änderungen werden erst mit „Übernehmen“ ins Projekt geschrieben.':'Texte und Reihenfolge prüfen. Änderungen werden erst mit „Übernehmen“ ins Projekt geschrieben.';
  this.quelleHinweis.hidden=!fest;this.quelleHinweis.textContent=fest==='labelkit'?'Diese Proben kommen aus LabelKit. Nummer, Beschreibung, Probenart und Datum lassen sich hier nicht ändern – bitte in LabelKit korrigieren und erneut übernehmen.'
   :fest==='resultkit'?'Diese Proben und Messwerte kommen aus dem Prüfbericht (in ResultKit geprüft). Nummer, Beschreibung, Probenart, Labor-Nr., Datum und Berichtsangaben lassen sich hier nicht ändern.':'';
  this.addRow.hidden=!!fest;this.renderTable();this.review.showModal();
 }
 async import(files:File[]){
  if(!this.hooks.project()){this.hooks.error(Error('Bitte zuerst einen Grundriss laden.'));return;}
  if(this.loading||this.hooks.blocked())return;
  if(this.review.open){this.hooks.error(Error('Bitte die aktuelle Laborprüfung zuerst übernehmen oder abbrechen.'));return;}
  this.loading=true;this.hooks.busy(true);this.open.textContent='Bericht wird gelesen …';
  try{
   // Audit M5: Im Projekt nie eine beliebige Datei – Proben nur aus LabelKit und ResultKit dieses Projekts (Dialog „Welche Proben übernehmen?“).
   if(this.hooks.resultkit?.())throw Error(files.some(f=>/\.(xml|pdf)$/i.test(f.name))?'Laborberichte werden im Projekt in ResultKit importiert und geprüft (Spektron-Leiste ③ ResultKit). Danach hier „Proben übernehmen …“ und den Prüfbericht wählen.':'Im Projekt kommen die Proben nur aus LabelKit und ResultKit dieses Projekts – bitte „Proben übernehmen …“ wählen.');
   const json=files.find(f=>/\.json$/i.test(f.name));
   if(json&&files.length>1)throw Error('Die LabelKit-Probenerfassung (JSON) bitte einzeln übernehmen – nicht zusammen mit einem Laborbericht.');
   if(json){
    const active=this.hooks.project(),target=this.hooks.labelkitProject(),text=await json.text();
    if(this.hooks.project()!==active||this.hooks.labelkitProject()!==target)throw Error('LabelKit-Import abgebrochen: Das aktive Projekt wurde während des Lesens gewechselt. Bitte die Datei erneut auswählen.');
    this.report=labelkitReport(text,json.name,target,message=>window.confirm(message));
   }else this.report=await readLabFiles(files);
   this.oeffnen();
  }catch(e){this.hooks.error(e);}finally{this.loading=false;this.open.textContent='Proben übernehmen …';this.hooks.busy(false);this.render(this.hooks.project());}
 }
 private collision(row:LabSample){const p=this.hooks.project()!;return [...allMarkers(p),...allAreas(p),...(p.pending||[]).map(r=>({...r,id:''}))].find(r=>r.label.toUpperCase()===row.label.toUpperCase());}
 private renderTable(){this.table.replaceChildren();this.report.rows.forEach((row,index)=>{const tr=el('tr');tr.dataset.labRow=String(index);fields.forEach((field,i)=>{const td=el('td'),input=field==='desc'?el('textarea'):el('input');input.value=row[field]||'';input.dataset.field=field;input.readOnly=!!this.report.herkunft;input.setAttribute('aria-label',`${names[i]} Zeile ${index+1}`);input.maxLength=field==='desc'?500:field==='label'?16:160;if(field==='datum')(input as HTMLInputElement).type='date';input.oninput=()=>{row[field]=input.value;this.check();};td.append(input);tr.append(td);});const formTd=el('td'),form=shapeSelect(pendingShape(row));form.dataset.field='shape';form.setAttribute('aria-label',`Form Zeile ${index+1}`);form.onchange=()=>{row.shape=form.value as Shape;};formTd.append(form);tr.append(formTd);const conflict=el('td');conflict.className='lab-conflict';tr.append(conflict);const actions=el('td');actions.append(button('↑',()=>{if(index){[this.report.rows[index-1],this.report.rows[index]]=[row,this.report.rows[index-1]];this.renderTable();}}),button('↓',()=>{if(index<this.report.rows.length-1){[this.report.rows[index+1],this.report.rows[index]]=[row,this.report.rows[index+1]];this.renderTable();}}),button('Entfernen',()=>{this.report.rows.splice(index,1);this.renderTable();}));tr.append(actions);this.table.append(tr);});this.check();}
 private check(){
  const warnings=reportWarnings(this.report,this.hooks.project()||undefined);let invalid=!this.report.rows.length;
  const storno=new Set((this.report.storniert||[]).map(s=>s.label.toUpperCase())),weg=(this.hooks.project()?.pending||[]).filter(r=>storno.has(r.label.toUpperCase())).map(r=>r.label);
  if(weg.length){warnings.push(`${weg.join(', ')} ${weg.length===1?'ist':'sind'} in LabelKit storniert und ${weg.length===1?'wird':'werden'} aus „Noch zu platzieren“ genommen.`);}
  // Nur stornierte Proben (z. B. alle schon platziert): trotzdem übernehmbar – die Nummern werden belegt und der Hinweis
  // „P7 ist storniert – Punkt entfernen?“ erscheint auch im freien Plan ohne Projektordner.
  if(!this.report.rows.length&&storno.size)invalid=false;try{originFromReport(this.report);}catch(e){invalid=true;warnings.push((e as Error).message);}
  const descAnders:string[]=[],faerben:string[]=[];let andereUpdates=0;
  this.report.rows.forEach((row,i)=>{if(!IST_PROBE_NR.test(row.label)||!validLab({...row,bericht:this.report.bericht})){invalid=true;warnings.push(`Zeile ${i+1}: gültige P-Nummer und Feldlängen/Datum prüfen (Beschreibung maximal 500 Zeichen).`);}const hit=this.collision(row),td=this.table.children[i]?.querySelector('.lab-conflict');if(!td)return;if(!hit){td.textContent='–';this.choices.delete(row);return;}let select=td.querySelector('select');if(!select){select=el('select');select.setAttribute('aria-label',`Konflikt Zeile ${i+1}`);select.append(new Option('Bitte wählen …',''),new Option('Überspringen','skip'));if(!this.report.herkunft)select.append(new Option('Nächste freie P-Nummer','next'));/* Audit M5: Proben aus LabelKit/ResultKit behalten ihre Nummer */td.replaceChildren(select);select.onchange=()=>{this.choices.set(row,select!.value);this.check();};}const update=('kind' in hit&&hit.kind==='sample')||(!('kind' in hit)&&'ref' in hit);
   // B4 (Audit Lauf 2): Beschreibung am vorhandenen Punkt ≠ neue Zeile (z. B. LabelKit hat vor der ersten festen Nummer umnummeriert) → gelb, nicht im Sammelknopf
   // Gesetzter Punkt: die sichtbare Notiz und die Labordaten-Beschreibung (auch ein Punkt ohne Labordaten oder mit geänderter Notiz) – weicht eine ab, gilt die Zeile als anders
   const h=hit as {note?:string;desc?:string;art?:string;lab?:{desc?:string;art?:string}},art=row.art||h.lab?.art||h.art||'';
   // 2.8.0: gesetzter Punkt aus LabelKit ohne Werte, Zeile aus ResultKit mit Werten → „Werte an den Punkt übernehmen“ (gleiche Wahl 'update')
   const faerbt=this.report.herkunft==='resultkit'&&'kind' in hit&&hit.kind==='sample'&&faerbtPunkt(hit,row);
   const texte=update?[...new Set(('kind' in hit?[h.note,h.lab?.desc]:[h.desc]).map(t=>(t||'').trim()).filter(Boolean))]:[],vorher=texte.find(t=>beschreibungWeichtAb(t,row.desc,art)),anders=vorher!==undefined;
   (td.parentElement as HTMLElement).classList.toggle('lab-desc-anders',anders);if(anders){select.dataset.descAnders='1';descAnders.push(row.label);warnings.push(`${row.label}: Beschreibung am Punkt: „${vorher}“ – ${this.report.herkunft==='labelkit'?'in LabelKit':'im Prüfbericht'}: „${row.desc.trim()}“. Gehört der Wert zu dieser Stelle?`);}else delete select.dataset.descAnders;if(update&&!select.querySelector('[value=update]'))select.add(new Option('','update'));{const o=select.querySelector<HTMLOptionElement>('[value=update]');if(o)o.textContent=faerbt?'Werte an den Punkt übernehmen':'Notiz, Labordaten und Herkunft ersetzen';}if(faerbt)faerben.push(row.label);else if(update&&!anders)andereUpdates++;if(!update)select.querySelector('[value=update]')?.remove();select.value=this.choices.get(row)||'';if(!select.value)invalid=true;warnings.push(faerbt?`${row.label} ist schon im Plan gesetzt: bitte Vorgehen auswählen.${this.choices.get(row)==='update'?' Der Punkt bleibt, wo er ist, und bekommt Werte und Herkunft dieses Prüfberichts.':''}`:`${row.label} bereits im Projekt: bitte Vorgehen auswählen.${this.choices.get(row)==='update'?' Ersetzen übernimmt ausdrücklich die Herkunft des neu importierten Berichts; die bisherige Zuordnung wird ersetzt.':''}`);});
  if(new Set(this.report.rows.map(r=>r.label.toUpperCase())).size!==this.report.rows.length)invalid=true;
  // 2.8.0: Sammelknopf heißt nur dann „Werte an n Punkte übernehmen“, wenn er ausschließlich solche Punkte trifft; n ohne B4-Zeilen.
  const nur=faerben.length>0&&!andereUpdates,bulkText=nur?`Werte an ${faerben.length} ${faerben.length===1?'Punkt':'Punkte'} übernehmen`:'Alle Konflikte: Aktualisieren';if(this.bulk.textContent!==bulkText)this.bulk.textContent=bulkText;
  {const neu=faerben.length?this.report.rows.filter(r=>r.werte?.length&&!this.collision(r)).length:0,alle=faerben.length===this.report.rows.length;
   this.faerbenHinweis.hidden=!faerben.length;if(faerben.length)this.faerbenHinweis.textContent=`${alle?'Diese Proben sind':`${faerben.length} ${faerben.length===1?'Probe ist':'Proben sind'}`} schon im Plan gesetzt. Die Punkte bleiben, wo sie sind – sie bekommen nur Werte und Farbe.${neu?` ${neu} neue ${neu===1?'Probe kommt':'Proben kommen'} in die Liste zum Setzen.`:''}`;}
  if(descAnders.length)warnings.push(`„${bulkText}“ lässt ${descAnders.join(', ')} aus – dort bitte einzeln wählen.`);
  this.warnings.replaceChildren(...warnings.map(w=>el('p',w)));if(!warnings.length)this.warnings.append(el('p',`${this.report.rows.length} Proben · Keine Warnungen.`));this.confirm.disabled=invalid;this.bulk.hidden=!this.table.querySelector('.lab-conflict select:not([data-desc-anders]) option[value="update"]');
 }
 private apply(){
  if(this.confirm.disabled||this.hooks.blocked())return;
  try{const project=this.hooks.project()!,next=applyLabImport(project,this.report,this.choices);
   // 2.8.0: Punkte, die vorher nur LabelKit-Daten hatten und jetzt Werte zeigen; neue Proben aus demselben Bericht in der Liste
   const ohne=new Set(allMarkers(project).filter(m=>m.lab&&!hasLabResult(m.lab)).map(m=>m.id)),vorher=new Set([...allMarkers(project),...(project.pending||[])].map(r=>r.label.toUpperCase()));
   const gefaerbt=next===project?0:allMarkers(next).filter(m=>ohne.has(m.id)&&m.lab?.werte?.length).length,neu=next===project?0:(next.pending||[]).filter(r=>!vorher.has(r.label.toUpperCase())&&r.werte?.length).length;
   if(next!==project)this.hooks.mutate(p=>Object.assign(p,next));
   if(this.report.herkunft==='resultkit'&&gefaerbt)this.hooks.meldung?.(`${gefaerbt} ${gefaerbt===1?'Punkt hat':'Punkte haben'} jetzt Werte und Farben.${neu?` ${neu} neue ${neu===1?'Probe steht':'Proben stehen'} zum Setzen in der Liste.`:''} Für die Farben in einer Datei: in ③ die Ergebniskarte ausgeben.`);if(this.report.storniert)this.hooks.storno?.(this.report.storniert);this.selected=null;this.review.close();this.hooks.mode('navigate');this.render(this.hooks.project());if(this.hooks.project()?.pending?.length)document.dispatchEvent(new CustomEvent('plankit:reveal',{detail:'lab-panel'}));}catch(e){this.hooks.error(e);}
 }
 /** `advance`: nach dem Platzieren gleich die nächste offene Probe wählen (Weiter-Platzieren); false z. B. beim Ziehen aus der Liste. */
 placeAt(pt:Point,advance=true,daran?:Marker){
  const p=this.hooks.project(),label=this.selected;if(!p||label===null||this.hooks.blocked())return;this.zuletzt=null;if(pt.x<0||pt.y<0||pt.x>p.plan.width||pt.y>p.plan.height){this.hooks.error(Error('Bitte innerhalb des Grundrisses platzieren.'));return;}
  const row=p.pending?.find(r=>r.label===label);if(!row)return;
  const mit=daran?undefined:offenerPartner(p.pending,row),after=advance&&weiterOn()?naechste(p.pending||[],label):null,nextRow=after===null?undefined:p.pending!.find(r=>r.label===after);
  this.hooks.mutate(project=>{
   const setze=(row:LabSample)=>{
    project.pending=project.pending!.filter(r=>r.label!==row.label);const nextNumber=project.nextSample,m=addMarker(project,'sample',pt.x,pt.y);project.nextSample=nextNumber;m.label=row.label;m.note=row.desc;m.lab=copyLab(row);
    const typ=row.typ||typeFromArt(row.art)?.typ;if(typ)m.typ=typ;const shape=pendingShape(row);if(shape!=='circle'||row.shape)m.shape=shape;if(row.surface)m.surface=row.surface;
    if(row.raum)m.raum=row.raum;else if(project.plan.sketch&&quickSketchOn()){const r=roomAt(project.plan.sketch,pt);if(r){m.raum=r.name;m.raumSkizze=r.id;}}else if(project.plan.trace){const r=traceRoomAt(project.plan.trace,pt);if(r){m.raum=r.name;m.raumSkizze=r.id;}}
    return m;};
   const m=setze(row);
   // 2.15.0 Doppelschild: das Gegenstück gleich mit setzen bzw. an den schon gesetzten Punkt anlegen
   if(mit)verbinden(project.markers,m,setze(mit));
   else{const fest=daran&&project.markers.find(x=>x.id===daran.id);if(fest)verbinden(project.markers,fest,m);}
   project.version=Math.max(project.version,4) as Project['version'];if(after===null)this.hooks.selected(m.id);else if(daran)this.hooks.selected(null);
  });
  if(after!==null){const wechsel=!!nextRow&&raumVon(nextRow).key!==raumVon(row).key;this.note=wechsel?`${raumVon(row).ohne?'Proben ohne Raum':`Raum „${raumVon(row).floor?`${raumVon(row).floor} `:''}${raumVon(row).name}“`} fertig · `:'';this.selected=after;this.render(this.hooks.project());this.scrollSel();return;}
  if(advance&&weiterOn())this.zuletzt=label;this.note='';this.selected=null;this.hooks.mode('navigate');this.render(this.hooks.project());}
 /** Tipp auf einen vorhandenen Punkt: setzt nur dann, wenn dort das Gegenstück der gewählten Probe liegt (sonst wie bisher nichts). */
 anlegen(id:string){const p=this.hooks.project(),q=gesetzterPartner(p?.markers||[],p?.pending?.find(r=>r.label===this.selected));if(q&&q.id===id)this.placeAt({x:q.x,y:q.y},true,q);}
 /** „Einzeln setzen“: die gewählte Probe und ihr Gegenstück liegen an verschiedenen Stellen. */
 private einzeln(){const p=this.hooks.project(),label=this.selected;if(!p||label===null||this.hooks.blocked())return;const mit=offenerPartner(p.pending,p.pending?.find(r=>r.label===label));if(!mit)return;
  this.hooks.mutate(q=>{for(const r of q.pending||[])if(r.label===label||r.label===mit.label)delete r.paar;});this.render(this.hooks.project());}
 /** Weiter-Platzieren läuft: Platziermodus mit gewählter Probe und eingeschaltetem Schalter. */
 weiterAktiv(){return weiterOn()&&this.selected!==null&&document.getElementById('stage')?.dataset.mode==='lab-place';}
 /** Aktuelle Probe auslassen und die nächste in der Reihenfolge wählen (Raum zuerst). */
 private skip(){const p=this.hooks.project(),label=this.selected;if(!p||label===null)return;const next=naechste(p.pending||[],label);if(next===null)return;this.note='';this.selected=next;this.render(p);this.scrollSel();}
 /** Letzte offene Probe, die Weiter-Platzieren gesetzt hat (danach endet das Setzen von selbst). */
 private zuletzt:string|null=null;
 /** 2.19.0: Nach „Rückgängig“ ist die Probe wieder dran, deren Setzen zurückgenommen wurde – nicht die danach. Bei „Pause“ steht sie als nächste im Hinweis. */
 nachUndo(vorher:Project,jetzt:Project){
  const vorherOffen=new Set((vorher.pending||[]).map(r=>r.label)),gesetzt=new Set(allMarkers(vorher).filter(m=>m.lab).map(m=>m.label)),frei=(jetzt.pending||[]).filter(r=>gesetzt.has(r.label)&&!vorherOffen.has(r.label)),setzt=document.getElementById('stage')?.dataset.mode;
  if(!frei.length||frei.length>2){this.wahlPruefen(jetzt);return;}   // ein Setzen gibt höchstens zwei Proben frei (Doppelschild)
  const label=(frei.find(r=>r.label===this.zuletzt)||frei[0]).label;this.letzteWahl=label;
  if(setzt==='lab-place'||(setzt==='navigate'&&this.zuletzt===label&&document.body.dataset.pkSchritt==='2')){this.zuletzt=null;this.choose(label);}
 }
 /** „Wiederholen“ setzt die gewählte Probe: weiter mit der nächsten, wie nach dem Setzen von Hand. */
 nachRedo(vorher:Project,jetzt:Project){
  const war=this.selected;if(war===null||(jetzt.pending||[]).some(r=>r.label===war))return;
  const next=allMarkers(jetzt).some(m=>m.lab&&m.label===war)&&weiterOn()?naechste(vorher.pending||[],war):null;
  if(next!==null&&(jetzt.pending||[]).some(r=>r.label===next))this.choose(next);else{this.wahlPruefen(jetzt);if(weiterOn())this.zuletzt=war;}
 }
 /** Die gewählte Probe ist nicht mehr offen: Setzen beenden, statt ohne gewählte Probe im Setzen stehen zu bleiben. */
 private wahlPruefen(p:Project){if(this.selected!==null&&!(p.pending||[]).some(r=>r.label===this.selected)){this.note='';this.selected=null;if(document.getElementById('stage')?.dataset.mode==='lab-place')this.hooks.mode('navigate');}}
 /** „Fertig“ / Esc: Platzieren beenden, zurück zur Ansicht. */
 fertig(){this.letzteWahl=this.selected??this.letzteWahl;this.note='';this.selected=null;this.hooks.mode('navigate');this.render(this.hooks.project());}
 /** Noch nicht platzierte Probe(n) aus der Liste entfernen – rückgängig über den Verlauf. */
 private removePending(label:string){if(this.hooks.blocked())return;const p=this.hooks.project();if(!p?.pending?.some(r=>r.label===label))return;this.hooks.mutate(q=>{q.pending=(q.pending||[]).filter(r=>r.label!==label);});if(this.selected===label){this.selected=null;this.hooks.mode('navigate');}this.render(this.hooks.project());this.hooks.rueckgaengig?.(`${label} aus der Liste entfernt`);}
 private clearPending(){if(this.hooks.blocked())return;const n=this.hooks.project()?.pending?.length||0;if(!n||!confirm(`Alle ${n} noch nicht platzierten Proben aus der Liste entfernen?\nBereits platzierte Probenpunkte bleiben. Rückgängig mit Strg+Z.`))return;this.hooks.mutate(q=>{q.pending=[];});this.selected=null;this.hooks.mode('navigate');this.render(this.hooks.project());}
 /** Platzierten Punkt zurück in die offene Liste („Zurück zu offen“) oder gleich neu platzieren. */
 private zurueck(id:string,neu:boolean){
  if(this.hooks.blocked())return;const p=this.hooks.project(),m=p?.markers.find(x=>x.id===id);if(!p||!m)return;
  if(!markerZuProbe(m)){this.hooks.error(Error('Nur platzierte Laborproben mit P-Nummer können zurück in die offene Liste.'));return;}
  const label=m.label;this.hooks.mutate(q=>{zurueckZuOffen(q,id);});
  if(neu)this.choose(label);else this.render(this.hooks.project());
 }
 reset(){this.selected=null;this.zuletzt=null;this.letzteWahl=null;this.note='';this.cancelDrag();}
 /** Gewählte offene Probe (für die Hinweiskarte „Pause – nächste wäre …“). */
 gewaehlt(){return this.selected;}
 /** Zuletzt gewählte offene Probe vor „Pause“ (Hinweiskarte „Pause – nächste wäre …“). */
 private letzteWahl:string|null=null;
 letzte(){return this.selected??this.letzteWahl;}
 private summary(report?:LabReport){
  const p=this.hooks.project();if(!p)return;
  const dialog=el('dialog');dialog.id='lab-summary';dialog.append(el('h2','Probenliste speichern'),el('p','Ziel im Dateidialog: Projektordner → Laborergebnisse. Gespeicherte Herkunftsangaben werden automatisch übernommen. Bei älteren Proben ohne Herkunft bitte fehlende Angaben ergänzen.'));
  const all=projectLabRows(p),origins=(p.labReports||[]).filter(r=>all.some(row=>row.reportId===r.id));
  const groups=origins.map(r=>({key:r.id,bericht:r.bericht,labor:r.labor,auftragsreferenz:r.auftragsreferenz,quelle:sourceText(r.sources),rows:all.filter(row=>row.reportId===r.id)}));
  for(const bericht of new Set(all.filter(r=>!r.reportId).map(r=>r.bericht||'')))groups.push({key:`legacy:${bericht}`,bericht,labor:'',auftragsreferenz:'',quelle:'',rows:all.filter(r=>!r.reportId&&(r.bericht||'')===bericht)});
  const inputs=new Map<string,HTMLInputElement>();
  for(const [key,title] of [['bericht','Berichtsnummer'],['labor','Labor'],['auftragsreferenz','Auftragsreferenz'],['quelle','Quelldatei']] as const){const label=el('label',title),input=el('input');input.dataset.summary=key;input.maxLength=key==='auftragsreferenz'?2000:500;label.append(input);inputs.set(key,input);dialog.append(label);}
  let selection=groups[0];
  // Aus dem Projekt vorbelegte Angaben sind nur lesbar; leere Felder (ältere Proben ohne Herkunft) bleiben zum Ergänzen (Audit M5).
  const fill=(source:{bericht:string;labor:string;auftragsreferenz:string;quelle:string}|undefined)=>{for(const [key,input] of inputs){input.value=source?.[key as 'bericht']||'';input.readOnly=!!input.value;input.title=input.value?'Aus dem Projekt übernommen – hier nicht änderbar':'';}};
  fill(report||selection);
  if(!report&&groups.length>1){const label=el('label','Bericht auswählen'),select=el('select');select.id='lab-report-select';groups.forEach((g,index)=>select.add(new Option(`Bericht ${index+1}: ${g.bericht||'Ohne Berichtsnummer'} · ${g.labor||'Labor unbekannt'} · ${g.quelle||'Quelle unbekannt'}`,g.key)));select.onchange=()=>{selection=groups.find(g=>g.key===select.value)!;fill(selection);};label.append(select);dialog.insertBefore(label,dialog.children[2]);}
  const status=el('p');dialog.append(status);dialog.append(button('Speichern',()=>{void(async()=>{try{
    const get=(k:string)=>inputs.get(k)!.value.trim(),rows=report?.rows||[...(selection?.rows||[])].sort((a,b)=>probeSort(a.label,b.label));
    if(!rows.length||rows.some(r=>!IST_PROBE_NR.test(r.label)))throw Error('Bitte zunächst Proben mit gültigen P-Nummern prüfen.');
    if(new Set(rows.map(r=>r.label.toUpperCase())).size!==rows.length)throw Error('Doppelte P-Nummern bitte zuerst korrigieren.');
    if(!get('labor')||!get('quelle'))throw Error('Bitte Labor und Quelldatei ergänzen.');
    const quelle=get('quelle').split(' + ').map(sourceFilename).filter(Boolean).join(' + ');
    if(!quelle)throw Error('Bitte einen Quelldateinamen ohne Verzeichnispfad angeben.');
    const json={format:'mosaik-probenliste',version:1,bericht:get('bericht'),labor:get('labor'),auftragsreferenz:get('auftragsreferenz'),quelle,erstellt:new Date().toISOString(),proben:rows.map(r=>({label:r.label,referenz:r.ref,beschreibung:r.desc,art:r.art||'',laborNr:r.labNr||'',datum:r.datum||''}))};
    const filename=`${get('auftragsreferenz').match(/\d{2}\.\d+/)?.[0]||p.report.replace(/[^\w.-]/g,'_')||'Projekt'}_Probenliste.json`,blob=new Blob([JSON.stringify(json,null,2)],{type:'application/json'});
    const picker=(window as unknown as {showSaveFilePicker?:(options:unknown)=>Promise<{createWritable:()=>Promise<{write:(b:Blob)=>Promise<void>;close:()=>Promise<void>}>}>}).showSaveFilePicker;
    if(picker){const handle=await picker.call(window,{suggestedName:filename,id:'laborergebnisse',startIn:'documents',types:[{description:'Probenliste JSON',accept:{'application/json':['.json']}}]});const stream=await handle.createWritable();await stream.write(blob);await stream.close();}else await download(blob,filename);dialog.close();
   }catch(e){if((e as Error).name!=='AbortError')status.textContent=(e as Error).message;}})();}),button('Abbrechen',()=>dialog.close()));
  dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 }
}
