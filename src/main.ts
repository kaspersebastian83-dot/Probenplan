import DOMPurify from 'dompurify';
import {createProjectDataReader,projectDataWarning} from './project-data.js';
import {skalenAbgleich} from './skalen-archiv.js';
import {LabUI} from './labui';
import {angleichen,kandidat,partner,trennen,verbinden} from './paar';
import './style.css';
import './theme.css';
import './layout.css';
import './suite-bar';
import './spektron-look.css';
import './einfach.css';
import {Oberflaeche} from './oberflaeche';
import {TerminUI} from './termin-ui';
import {anlageTerminTeil,labelkitDaten,lang as datumLang,planDateiName,planNameProblem,tagName} from './termine';
import {labeled,shownSVG,ensureInk,inkTried,autoLabels,valueLabels,surfaceBars,type Shown} from './labels';
import {GRAU,otherSheets,addMarker,addSheet,bounds,clone,createProject,escape,firstFloorName,floorName,History,markerScale,markerSize,markerSVG,MARKER_SCALE,metersPerUnit,northAngle,stepMarkerScale,moveSheet,removeSheet,renameSheet,sheetCount,sheetProject,switchSheet,validLabel,MAX_SHEETS,shapeOf,typeOf,typeFromArt,SHAPES,type Shape,type Project,type Marker,trialOn,SURFACES,type Surface,allMarkers,MAX_RAUM,RAUM_STATUS,type RaumStatus} from './model';
import {raumbuchStand,setEintrag,addRaum,removeRaum,mergeRaum,pruefhinweise,raumbuchBlocks,raumbuchCSV,raumbuchName,STATUS_TEXT,FOOTNOTE_MENGEN,type RaumZeile,type RaumbuchStand} from './raumbuch';
import {build as buildDocx} from './docx';
import {vorlaeufigeBerichte,vorlaeufigText,verwendeteBerichte} from './lab-provenance';
import {kwPaar,wandStand,wandSvg,wandBlocks,wandCSV,wandName,wandHinweise,vorschlag as wandVorschlag,type WandStand,type WandBildDatei} from './wandansicht';
import {candidates,loadImage,readPlan,validateProject,type Candidate} from './import';
import {download,restoreLocal,saveLocal,type FreieKopie} from './storage';
import {eigeneLabelkitDatei,keineLabelkitDateiText,labelkitDateiWaehlen,labelkitReport,stornierteProben} from './labelkit';
import {markerZuProbe,zurueckZuOffen} from './probenliste';
import {stornoTreffer,stornoText,stornoDetail,stornoKey,stornoPunktEntfernen,type Storno,type StornoTreffer} from './storno';
import {anlageName,anlageLesen,erwarteteBerichte,fehlendeBerichte,hinweisText,type AnlageName,type Quelle,type Veraltet} from './anlage-stand';
import {berichtAlsReport,liesErgebnisse,standKennung,planHinterResultKit,hinterText,einfaerbbar,einfaerbenText,EINFAERBEN_KNOPF,zurueckgenommen,zurueckText,werteEntfernen,ZURUECK_KNOPF,ERGEBNIS_DATEI,type Ergebnisse} from './ergebnisse';
import {kuerzelListe,copyInfo,copiesToOffer,type StoredCopy,fileInfo,fileRevision,FolderConflict,saveFolderProject,writeProjectCopy,KEEP_RECENT,findSubdir,listFiles,openFolder,parseProjName,permission,pickFolder,projectDirOf,projectFileName,supported as folderSupported,writeFile,writeExportFile,existingExports,archiv,AUFTRAEGE,LABOR,PLAENE,type FolderFile,type ProjectFolder,planOrdner,planPfad} from './folder';
import {ort,zweiOrteZeilen} from './so';
import {exportImage,exportLayout} from './export';
import {annexFileName,createAnnex,saveAnnex,saveDocument,ANNEX_DIR,type AnnexTermin} from './annex-run';
import type {AnnexCheck} from './annex';
import {COMPANY,PAPERS,renderSheet,sheetLayout,type Paper} from './sheet';
import {buildPdf,canvasRGB,type PdfPage} from './pdfwrite';
import {ASPECT_NAMES,initialQuad,outsideCount,perspectiveProject,quadProblem,targetSize,warpImage,type Aspect,type Quad} from './perspective';
import {PanelTabs} from './panel-tabs';
import {gleiten,lagen,plaeneZiehbar} from './plaene-ziehen';
import {emptySketch,sketchPlan,roomAt,quickSketchOn} from './sketch';
import {skizzenEditor,traceBild,traceStand,type SkizzenEditor} from './zeichnen';
import {traceRoomAt,traceLeer,nichtsZuPruefen,LOCK_TRACE} from './trace';
import {alignProject,cropProject,fineAngle,MAX_ANGLE,planMatrix,preparation,rotateProject} from './preparation';
import type {LocalPDF} from './pdf';
import type {Plan,Rect} from './model';
import type {Area,Point} from './model';
import {hasValues,parameters,prepare,rangeText,rateMarkers,saveShared,fromShared,scaleFor,ohneUeber,scaleKey,shortParameter,autoColors,paramUnits,valueOf,UNRATED,qualifierGroups,setNutzung,getNutzung,usageFromNutzung,AUTO_PARAM,ASBEST_PARAM} from './results';
import type {Scale} from './model';
import {addArea,areaSVG,cleanName,MAX_POINTS,PALETTE,palette,polygonError} from './areas';

// Projektübergabe: Fragment hat Vorrang; alte Query-Links früh und ohne Anfrage bereinigen.
const PROJEKT_URL = (() => {
  const start = new URL(location.href);
  const projekt = new URLSearchParams(start.hash.slice(1)).get('projekt') ?? start.searchParams.get('projekt');
  const aktion = new URLSearchParams(start.hash.slice(1)).get('aktion') ?? start.searchParams.get('aktion');
  // 2.7.0 (T11): „mitteilung=m2“ aus der Projektzentrale – nur lesen, nur für das Projekt aus demselben Link; bleibt im Link stehen
  const mitteilung = new URLSearchParams(start.hash.slice(1)).get('mitteilung') ?? start.searchParams.get('mitteilung') ?? '';
  function setzen(name: string | null){
    const url = new URL(location.href), anderes = (name ?? '').normalize('NFC') !== (projekt ?? '').normalize('NFC');
    // Fremde Fragmentbestandteile (auch reine Anker wie #fotos) unverändert erhalten.
    // 2.7.0 (P12): „mitteilung=“ gehört zum Projekt aus dem Link – beim Wechsel in ein anderes Projekt fällt es weg
    const teile = url.hash.slice(1).split('&').filter(t => t && !new URLSearchParams(t).has('projekt') && !(new URLSearchParams(t).has('mitteilung') && anderes));
    if (name !== null) teile.push('projekt=' + encodeURIComponent(name));
    if (name !== null && url.searchParams.has('aktion')){
      if (!new URLSearchParams(url.hash.slice(1)).has('aktion')) teile.push('aktion=' + encodeURIComponent(url.searchParams.get('aktion')!));
      url.searchParams.delete('aktion');
    }
    url.searchParams.delete('projekt');
    if (anderes) url.searchParams.delete('mitteilung');   // 2.7.0 (P12, Codex #99): auch die alte Form im Suchteil
    url.hash = teile.join('&');
    if (url.href !== location.href) try{ window.history.replaceState(window.history.state, '', url); }catch(e){}
  }
  if (start.searchParams.has('projekt') || (projekt !== null && start.searchParams.has('aktion'))) setzen(projekt);
  return { projekt, aktion, mitteilung, setzen };
})();

document.querySelector<HTMLDivElement>('#app')!.innerHTML=`
<header class="header topbar"><a class="brand" href="./" aria-label="PlanKit Start"><span class="brand-icon" aria-hidden="true">⬡</span><span>PlanKit</span></a><span id="app-version" class="version-badge" title="Version"></span>
<div class="tb-group" id="file-actions"><button id="load" class="tb" title="Grundriss laden: PDF, Polycam-ZIP, SVG, PNG oder JPG">＋ Plan</button><input id="file" type="file" accept=".zip,.svg,.png,.jpg,.jpeg" hidden><button id="open-project" class="tb" title="Projektdatei (.probenplan) öffnen">Öffnen</button><button id="save-project" class="tb" title="Projekt als .probenplan-Datei speichern" disabled>Speichern</button><input id="project-file" type="file" accept=".probenplan,.json" hidden></div>
<div class="tb-doc"><span id="canvas-name">Kein Plan geladen</span><span id="file-type" class="tag">KEIN PLAN</span><span id="plan-name" hidden>Polycam-ZIP, SVG, PNG oder JPG</span></div>
<div class="history"><button id="undo" class="tb" aria-label="Rückgängig" title="Rückgängig (Strg+Z)" disabled>↶</button><button id="redo" class="tb" aria-label="Wiederherstellen" title="Wiederherstellen (Strg+Umschalt+Z)" disabled>↷</button></div>
<span class="tb-spacer"></span><span id="saved" role="status">Lokal. Vertraulich. Ohne Upload.</span><span id="offline" class="status">● Offline wird vorbereitet</span>
<button id="help" class="tb" title="Bedienung, Tastenkürzel & Offlinebetrieb">?</button><button id="results-toggle" class="tb" title="Ergebniskarte: Proben nach Bewertung einfärben (K)" aria-pressed="false" data-key="k" disabled>Ergebnisse</button><button id="trace-toggle" class="tb" title="Die nachgezeichneten Räume, Wände, Türen und Fenster über dem Plan einblenden – nur am Bildschirm, nie in einer Ausgabe" aria-pressed="false" hidden>Nachgezeichnete Räume zeigen</button><button id="trace-vergleich" class="tb" title="Zeigt Proben ohne Raum, die in einem nachgezeichneten Raum liegen, und Proben, an denen ein anderer Raum steht, als der Punkt liegt – ändert von selbst nichts" hidden>Proben mit Räumen vergleichen …</button><button id="export-open" class="tb export-btn" title="Bild für das Gutachten exportieren" disabled>↓ Export …</button><button id="panel-toggle" class="tb" title="Liste mit Markierungen, Laborproben und Flächen ein-/ausblenden (L)" aria-pressed="false" aria-controls="side-panel">☰ Liste</button></header>
<div id="zwei-orte" class="zwei-orte" role="status" hidden></div>
<main class="kit-workspace">
<nav class="rail" aria-label="Werkzeuge"><div class="modes" role="group" aria-label="Werkzeug"><button data-mode="navigate" data-key="v" class="mode active" title="Ansicht bewegen – verschieben & zoomen (V)"><span class="tool-icon">↔</span><span>Ansicht<small>Verschieben & zoomen</small></span></button><button data-mode="sample" data-key="p" class="mode" title="Probe setzen – fortlaufend nummeriert (P)" disabled><span class="tool-icon sample-icon">P</span><span>Probe<small>Fortlaufend nummeriert</small></span></button><button data-mode="fire" data-key="b" class="mode" title="Brandherd setzen (B)" disabled><span class="tool-icon fire-icon">★</span><span>Brandherd<small>Roter Stern</small></span></button><button data-mode="edit" data-key="e" class="mode" title="Markierung bearbeiten – Punkt oder Beschriftung ziehen (E)" disabled><span class="tool-icon">↖</span><span>Bearbeiten<small>Punkt oder Beschriftung ziehen</small></span></button></div></nav>
<section class="kit-canvas" aria-label="Planarbeitsfläche"><div id="stage"><svg id="drawing" xmlns="http://www.w3.org/2000/svg" aria-label="Grundriss mit Markierungen"><image id="base-plan"/><g id="marks"></g></svg><div id="welcome"><div class="plan-illustration"><span class="mini-wall a"></span><span class="mini-wall b"></span><span class="mini-wall c"></span><span class="mini-point">P1</span></div><span class="eyebrow">VOM GRUNDRISS ZUM PROBENPLAN</span><h2>Hier beginnt Ihre<br>Dokumentation.</h2><p>Öffnen Sie einen Polycam-Export oder ein Planbild.<br>Ihre Gebäudedaten bleiben im Browser.</p><button id="welcome-load" class="primary">Grundriss auswählen <span>↗</span></button><button id="welcome-sketch" class="welcome-sketch">✎ Kein Plan? Skizze zeichnen</button><span class="tiny welcome-sketch-hint">Räume mit Maßen, Türen und Fenster – danach Proben setzen wie auf einem Grundriss</span><span class="tiny">SVG bevorzugt · scharfer Export bis 4.600 px</span></div>
<div id="toolbar" class="overlay"><div id="mode-hint" hidden></div><label class="inline-field" id="next-field" title="Nummer der nächsten Probe – vergebene Kennungen bleiben bestehen">Nächste Probe<input id="next" type="number" value="1" min="1" max="999999999" disabled></label><label class="inline-field" id="shape-field" title="Form der nächsten Proben – z. B. PAK Kreis, Chlorid Quadrat, Asbest Raute">Form<select id="next-shape"><option value="circle">○ Kreis</option><option value="square">□ Quadrat</option><option value="diamond">◇ Raute</option></select></label></div>
<div class="zoom-controls"><button id="zoom-out" aria-label="Verkleinern" title="Verkleinern (−)">−</button><span id="zoom-value">100 %</span><button id="zoom-in" aria-label="Vergrößern" title="Vergrößern (+)">＋</button><span class="divider"></span><button id="fit" title="Gesamten Plan anzeigen (0)">Einpassen</button></div>
<div class="canvas-footer"><span><span class="legend-circle"></span> Probe</span><span><span class="legend-star">★</span> Brandherd</span><span id="source-info">Original bleibt unverändert</span></div></div><nav id="sheet-strip" class="sheet-strip" aria-label="Pläne des Projekts" hidden><div id="sheet-list" role="tablist" aria-label="Pläne"></div><button id="sheet-add" class="sheet-add" title="Weiteren Plan hinzufügen, z. B. ein Obergeschoss (PDF mit mehreren Seiten: alle auf einmal)">＋ Plan</button><button id="sheet-sketch" class="sheet-add" title="Weiteren Plan als Skizze zeichnen (Räume mit Maßen, Türen)">＋ Skizze</button></nav></section>
<aside class="kit-panel" id="side-panel" aria-label="Markierungen, Laborproben und Flächen"><div class="panel-head"><span class="eyebrow">ÜBERSICHT</span><button id="panel-close" class="tb" title="Liste ausblenden (L)" aria-label="Liste ausblenden">»</button></div><div class="panel-scroll">
<section class="markers-section"><div class="section-heading"><h2>Markierungen</h2><span id="count" class="count">0</span></div><div id="marker-list"><p class="muted empty-list">Ihre Proben und Brandherde<br>erscheinen hier.</p></div><div id="inspector" hidden><label>Kennung<input id="label" maxlength="16" autocomplete="off"></label><label id="shape-row">Form<select id="shape"><option value="circle">○ Kreis</option><option value="square">□ Quadrat</option><option value="diamond">◇ Raute</option></select></label><label id="surface-row" hidden>Oberflächenart <span class="optional">optional · sonst aus LabelKit</span><select id="surface"><option value="">– nicht angegeben –</option><option value="floor">Aufsicht</option><option value="wall">Ansicht</option><option value="ceiling">Untersicht</option><option value="other">Sonstige</option></select></label><label id="raum-row" hidden>Raum <span class="optional">aus LabelKit oder von Hand · für das Raumbuch</span><input id="raum" list="raum-list" maxlength="80" autocomplete="off" placeholder="z. B. EG Küche"></label><datalist id="raum-list"></datalist><label id="termin-row" hidden>Ortstermin <span class="optional">von Hand gesetzte Probe · für die Ausgabe je Termin</span><select id="marker-termin"></select></label><label>Notiz <span class="optional">optional · nur im Projekt</span><textarea id="note" maxlength="500" rows="2" placeholder="z. B. Wischprobe, Fensterbank"></textarea></label><div id="paar-row" class="paar-row" hidden><span id="paar-text"></span><button id="paar" type="button"></button></div><div class="inspector-actions"><button id="offset">Beschriftung versetzen</button><button id="recenter" title="Beschriftung auf den Probenpunkt zurücksetzen">Zurück an Punkt</button><button id="delete" class="danger">Löschen</button></div></div></section>
</div></aside></main>
<dialog id="export-dialog" class="export-card" aria-label="Export"><form method="dialog"><button class="close" aria-label="Export schließen">×</button></form><span class="eyebrow">EXPORT</span><h2>Export fürs Gutachten</h2><p class="muted">Vollständiger Plan mit Markierungen und Legende – unabhängig von Ihrer Ansicht. PDF: Druckblatt mit Schriftfeld im genormten Maßstab.</p><label>Gutachtennummer <span class="optional">optional</span><input id="report" maxlength="100" placeholder="z. B. 2026-0142" disabled></label><label>Datum <span class="optional">optional</span><input id="date" type="date" max="9999-12-31" disabled></label><label id="view-field" hidden>Darstellung<select id="view"><option value="plan">Probenplan</option><option value="results" id="view-results">Ergebniskarte</option></select><small id="view-note" class="muted" hidden></small></label><label id="scope-field" hidden>Umfang<select id="scope"><option value="one">Dieser Plan</option><option value="all">Alle Pläne</option></select></label><div class="export-row"><label>Dateiformat<select id="format"><option value="png">PNG · verlustfrei</option><option value="jpeg">JPG · hohe Qualität</option><option value="pdf-a4">PDF · A4</option><option value="pdf-a3">PDF · A3</option><option value="anlage">Word · Anlage Probenahme</option></select></label><label id="quality-field">Auflösung<select id="quality"><option value="3500">Standard · 3.500 px</option><option value="4600">Hoch · 4.600 px</option></select></label></div><label id="framed-field" class="export-check"><input type="checkbox" id="framed" checked> Mit Schriftfeld, Firmenlogo und Maßstabsleiste (wie PDF)</label><label id="values-field" class="export-check" hidden><input type="checkbox" id="values-export"> Messwerte am Plan (Wertkästchen je Probe)</label><div id="annex-fields" class="export-row" hidden><label>Bezeichnung der Anlage<input id="annex-title" maxlength="40" placeholder="z. B. Anlage 3"></label><label>Fotos je Probe<select id="annex-photos"><option value="0">keine</option><option value="2">bis 2</option><option value="4" selected>bis 4</option><option value="6">bis 6</option></select></label></div><div class="export-dim"><span>Ausgabeabmessungen</span><strong id="dimensions">— × — px</strong><small id="dimensions-note">Inklusive Rand und Legende</small></div><button id="export" class="primary wide" disabled>↓ Bild exportieren</button><div id="export-result" hidden><a id="export-link">Bild erneut herunterladen</a><button id="smaller" hidden>Kleineren Export versuchen</button></div></dialog>
<div id="toast" role="status" aria-live="polite" hidden></div>
<dialog id="choose-dialog"><form method="dialog"><button class="close" aria-label="Schließen">×</button></form><span class="eyebrow">PLANAUSWAHL</span><h2>Welchen Grundriss öffnen?</h2><p>SVG ist für einen scharfen Export empfohlen.</p><div id="choices"></div></dialog>
<dialog id="replace-dialog"><h2>Aktuellen Plan ersetzen?</h2><p>Der neue Plan ersetzt den Plan, der gerade offen ist – mit allen Markierungen und Flächen. Er liegt in keinem Projektordner, sondern nur in diesem Browser. Willst du ihn behalten, sichere ihn vorher als Datei.</p><div class="dialog-actions"><button id="replace-cancel">Abbrechen</button><button id="replace-save">Projekt sichern & weiter</button><button id="replace-yes" class="primary">Ersetzen</button></div></dialog>
<dialog id="help-dialog"><form method="dialog"><button class="close" aria-label="Schließen">×</button></form><span class="eyebrow">KURZANLEITUNG</span><h2>In drei Schritten zum Probenplan.</h2><ol><li><b>Plan laden:</b> Polycam-ZIP oder SVG, PNG, JPG auswählen. Bei mehreren Dateien möglichst SVG verwenden. Ist schon ein Plan offen, heißt der Knopf oben „Grundriss ersetzen …“ – er ersetzt den ganzen Plan mit allen Markierungen und Flächen; ein weiteres Geschoss legst du unten mit „＋ Plan“ an.</li><li><b>Markieren:</b> „Probe setzen“ oder „Brandherd setzen“ wählen und in den Plan tippen. Unter „Markierung bearbeiten“ Punkte ziehen; nach „Beschriftung versetzen“ können Sie Punkt und Schild getrennt ziehen. Die Liste öffnet die Kennung und Notiz.</li><li><b>Exportieren:</b> Gutachtennummer und Datum ergänzen, Format und Größe wählen. Der gesamte Plan einschließlich außerhalb liegender Beschriftungen wird ausgegeben.</li></ol><h3>Navigation & Sicherung</h3><p>„Ansicht bewegen“ verschiebt den Plan. Auch unter „Probe setzen“ und „Brandherd setzen“ verschiebt Ziehen an einer freien Stelle mit linker Maustaste oder einem Finger die Ansicht; ein Klick/Tipp setzt einen Punkt. Das Setzwerkzeug bleibt aktiv, und Verschieben verändert weder Projekt noch Undo/Redo. Mausrad und zwei Finger zoomen; „Einpassen“ zeigt alles. Rückgängig: Strg/⌘+Z, Wiederherstellen: Strg/⌘+Umschalt+Z.</p><p>„Projekt speichern“ sichert Grundriss, Positionen, Kennungen und Notizen in einer .probenplan-Datei. „Projekt öffnen“ lädt diese wieder. Bildexporte enthalten keine Notizen. Die automatische Browsersicherung ersetzt keine Projektdatei und kann beim Löschen von Browserdaten verloren gehen.</p><h3>Offline installieren</h3><p>Sobald oben „Offline bereit“ steht, ist die App zwischengespeichert. Unter Windows die Installationsfunktion von Edge/Chrome verwenden. Lokal startet sie über <b>http://localhost:4173</b>; dazu zunächst den lokalen Server starten.</p><p>iPhone/iPad benötigen für die spätere PWA-Installation eine <b>HTTPS-Adresse</b>, die vom Gerät erreichbar ist: in Safari öffnen → Teilen → Zum Home-Bildschirm. Die lokale Windows-Adresse ist dort nicht erreichbar. Eine unverschlüsselte LAN-IP genügt für Offlineinstallation nicht. Die veröffentlichte App ist unter https://kaspersebastian83-dot.github.io/Probenplan/ erreichbar. Importierte Pläne bleiben im Browser.</p><p>Offline funktioniert nach dem vollständigen ersten Laden. Privates Surfen, Speichermangel oder entfernte Browserdaten können den Cache löschen. Große Exporte können auf Mobilgeräten die kleinere Qualitätsstufe erfordern.</p></dialog>`;

const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const input=(id:string)=>$<HTMLInputElement>(id);
const svg=$('drawing') as unknown as SVGSVGElement;
const image=$('base-plan') as unknown as SVGImageElement;
const marks=$('marks') as unknown as SVGGElement;
document.querySelector('#welcome p')!.innerHTML='Grundriss als PDF, Polycam-Export oder Bild – oder ohne Plan eine Skizze.<br>Die Gebäudedaten bleiben im Browser bzw. im Projektordner.';
document.querySelector('#help-dialog ol li')!.innerHTML='<b>Plan laden:</b> PDF, Polycam-ZIP, SVG, PNG oder JPG auswählen. Bei mehrseitigen PDFs eine Seite in der Vorschau wählen. Bei Polycam möglichst SVG verwenden.';
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Anlage Probenahme (Word)</h3><p>Export → „Word · Anlage Probenahme“: eine Word-Datei zum Einfügen in den Bericht (Einfügen › Objekt › Text aus Datei) mit Lageplan je Geschoss im genormten Maßstab, Probenverzeichnis mit den Messwerten in der Schreibweise des Prüfberichts und der Einordnung in Ihre Skala, je Probe ein Probenblatt mit Lage, Fotos aus FotoKit (Probe-Nr.) und allen Laborwerten sowie einem Prüfprotokoll mit SHA-256 aller Quelldateien. Im Projektordner landet sie datiert in „Mitteilungen“, ohne etwas zu überschreiben; Lücken (Proben ohne Lage, Wert oder Foto, veränderte Fotos) stehen im Prüfprotokoll.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Ausrichten (fotografierte Pläne)</h3><p>„Ausrichten“ (A) legt ein Raster über die Karte; der Plan dreht sich darunter um seine Mitte. Im Plan ziehen dreht frei (Umschalt = zehnmal feiner), Regler, Zahlenfeld, ±0,1° oder Pfeiltasten (Umschalt = 1°) stellen genau ein. „An Kante ausrichten“: zwei Punkte entlang einer geraden Wand anklicken – der Plan wird so gedreht, dass sie waagerecht oder senkrecht liegt. „Übernehmen“ oder Enter speichert, Escape bricht ab. Bis ±45°, gespeichert wird nur der Winkel; das Original bleibt unverändert. Ecken außerhalb des Fotos werden weiß, danach bei Bedarf zuschneiden. Probenpunkte, Flächen und Nordpfeil drehen mit und bleiben auf ihrer Stelle im Plan.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Maßstäbliches PDF</h3><p>Liste → „Maßstab &amp; Norden“ → „Strecke messen“: zwei Punkte einer bekannten Strecke anklicken und die Länge in Metern eingeben. Im Export „PDF · A4“ oder „PDF · A3“ wählen – PlanKit nimmt den größten genormten Maßstab, der aufs Blatt passt, mit Schriftfeld, Legende, Maßstabsleiste und optionalem Nordpfeil. Beim Drucken „Tatsächliche Größe“ (100 %) wählen.</p><h3>Plan vorbereiten</h3><p>Unter „Plan vorbereiten“ jeweils 90° links/rechts drehen oder einen Bildausschnitt mit Maus/Finger aufziehen. Zuschnitt übernehmen oder abbrechen. Alle gesetzten Probenpunkte und Brandherde müssen im Ausschnitt liegen; ihre Positionen und versetzten Beschriftungen werden korrekt umgerechnet. Drehen und Zuschneiden sind rückgängig machbar. Die Originaldaten bleiben erhalten; eine perspektivische Entzerrung ist nicht enthalten.</p><p>PDF-Seiten werden lokal in hoher Auflösung gerendert (bis 4.600 px, auf Mobilgeräten/speicherarmen Geräten sinnvoll begrenzt). Bei Speicherproblemen wird eine kleinere Stufe versucht. JPG-/PNG-Originale werden beim Drehen und Zuschneiden nicht neu komprimiert. HEIC/HEIF bitte zuvor als JPG exportieren.</p>');
document.querySelector('#help-dialog')!.insertAdjacentHTML('beforeend','<h3>Laborberichte und offene Proben</h3><p>Zuerst einen Grundriss laden. Im Projektordner: Laborberichte in ResultKit importieren, prüfen und übernehmen, dann hier unter „Proben übernehmen …“ den Prüfbericht wählen. Bei einem freien Plan ohne Projektordner: unter „Proben übernehmen …“ XML, PDF oder beide gemeinsam auswählen oder Dateien auf die App ziehen. Die Prüftabelle vor Übernahme korrigieren, ergänzen und sortieren. Bei belegten P-Nummern das gewünschte Vorgehen ausdrücklich wählen. In LabelKit stornierte Proben bietet PlanKit nicht an und zählt sie nicht; ihre Nummer bleibt vergeben. Steht schon ein Punkt im Plan, fragt oben ein Hinweis („P7 ist storniert – Punkt entfernen?“) – du entscheidest: „Punkt entfernen …“ oder „Behalten“. Ist ein Prüfbericht in ResultKit zurückgenommen, stehen seine Werte noch im Plan: „Alte Werte entfernen …“ oben nimmt sie nach einer Rückfrage heraus, die Punkte bleiben. Offene Laborproben auf den Plan ziehen oder auswählen und in den Plan tippen – mit „Weiter-Platzieren“ (Haken im Bereich Laborproben, Standard) wählt PlanKit danach gleich die nächste offene Probe, erst im selben Raum, dann im nächsten (Geschoss, dann Raum); oben auf der Fläche steht, welche Probe jetzt dran ist: „Überspringen“ nimmt die nächste, „Fertig“ oder Esc beendet das Platzieren. Die Seitenleiste hat drei Reiter: „Proben“ (eine Liste für offene und platzierte Laborproben, nach Geschoss und Raum gruppiert, mit Fortschritt, Filter Offen/Platziert/Alle und Suche; fertige Räume stehen zugeklappt am Ende; ⋯ je Zeile: Im Plan zeigen, Neu platzieren, Zurück zu offen, Löschen), „Plan & Ausgabe“ und „Raumbuch“ – abschaltbar mit „Neue Liste (Test)“ oben in der Seitenleiste. In der Prüftabelle legt die Spalte „Form“ fest, ob der Punkt Kreis, Quadrat oder Raute wird (oben auch für alle Zeilen). ✕ neben einer offenen Probe entfernt sie aus der Liste, „Liste leeren“ alle offenen; ✕ neben einer Markierung löscht den Probenpunkt im Plan. Übernahme und Platzierung unterstützen Undo/Redo; Projektdatei und Autosicherung erhalten die offene Liste.</p><p>„Probenliste speichern“ erzeugt eine JSON-Datei für andere Apps. Im Speicherdialog den Projektordner und „Laborergebnisse“ wählen; Browser ohne nativen Dialog laden die Datei herunter. Gespeicherte Herkunft bleibt nach erneutem Öffnen erhalten; bei mehreren Berichten den gewünschten Eintrag wählen. Nur bei älteren Projekten fehlende Herkunftsangaben ergänzen. PDF-Scans oder unbekannte Tabellenlayouts benötigen XML oder manuelle Eingabe. Alle Laborwerte bleiben lokal; die Ergebniskarte nutzt Ihre Skala oder die ausdrücklich gewählte VdS-Hintergrundreferenz.</p>');
input('file').accept='.zip,.svg,.png,.jpg,.jpeg,.pdf,.heic,.heif,application/pdf,image/png,image/jpeg';
$('plan-name').textContent='PDF, Polycam-ZIP, SVG, PNG oder JPG';
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>PAK und Chlorid an derselben Stelle</h3><p>Gehört in LabelKit eine Chloridprobe zu einer PAK-Probe (mit „PAK → Chlorid“ übertragen oder gleiche Bezeichnung), setzt ein Tipp beide zusammen. Es bleiben zwei Proben mit eigener Nummer und eigenem Laborwert. Verschiedene Stellen: „Einzeln setzen“ bzw. „Trennen“ in der Probenkarte.</p><h3>Beschriftung</h3><p>Liste → „Beschriftung“, je Plan: <b>Schilder automatisch platzieren</b> – die Probenstelle bleibt exakt, das Schild weicht Text, Linien und anderen Schildern aus (mit Hinweislinie). Ein von Hand gezogenes Schild bleibt fest; „Schilder neu anordnen“ gibt es wieder frei. <b>Messwerte am Plan</b> – in der Ergebniskarte ein Wertkästchen je Probe (Wert wie im Prüfbericht, Einheit, Kategorie), auch in der Exportkarte schaltbar.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Wandansichten (Bohrkerne)</h3><p>Liste → „Wandansichten (Bohrkerne) …“ (Projekt aus der Projektzentrale geöffnet): je Wand, Boden und Decke eine Zeichnung mit den Bohrkernen und je Kern einer Säule T1, T2 … mit Messwert und Farbe der Einordnung, dazu eine Tabelle. Die Kerne kommen aus der neuesten LabelKit-Datei (Wandblatt: Bezeichnung, Tiefe, Material, A/R, Abstand zur Ecke und Höhe über OKFF), die Werte aus dem importierten Prüfbericht über die Probennummer. Ohne Maße steht ein Punkt nach dem Raster 1–9. Eingeordnet wird nur mit einer vorhandenen Skala (VdS, Skala des Projekts oder aus FotoKit) – sonst nur der Wert. Ausgabe als Word-Anlage und Tabelle für Excel (CSV) in „Mitteilungen“.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Raumbuch</h3><p>Liste → „Raumbuch bearbeiten …“: je Raum Befund (Proben mit Messwert und Oberflächenart, Brandherd) und Bewertung nach der Skala der Ergebniskarte – beides berechnet. Sie tragen je Raum Maßnahme und Bemerkung ein; Räume ohne Probe kommen mit Status dazu (Sichtprüfung unauffällig / auffällig, nicht begangen). Der Raum kommt aus LabelKit („Raum / Ort“) oder steht unter „Markierungen“ im Feld „Raum“. Ähnliche Schreibweisen (z. B. „Kü.“ und „Küche“) lassen sich zusammenführen. Ausgabe als Word-Anlage und als Tabelle für Excel (CSV) in „Mitteilungen“. Keine Flächen und Mengen – die Mengenermittlung bleibt beim ausführenden Unternehmen. Der Raum kommt aus „Raum / Ort“ in LabelKit; bei der Bezeichnung nach Handbuch („EG Küche Brandraum Decke“) zählen Geschoss und Raum, Zusatz und Bauteil bleiben bei der Probe. Steht ein eigenes Bauteil dahinter („EG Wohnzimmer Schrank oben“), die Zeilen im Raumbuch zusammenführen.</p><h3>Oberflächenart</h3><p>Aufsicht, Ansicht oder Untersicht je Probe kommt beim „Proben übernehmen“ aus LabelKit (Spalte „Oberflächenart“). Fehlt sie dort, lässt sie sich unter „Markierungen“ wählen; eine Eingabe in PlanKit bleibt auch bei erneutem Import. Am Schild ein Balken unten (Aufsicht), links (Ansicht) oder oben (Untersicht), dazu im Wertkästchen der Ergebniskarte und in der Legende.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Skizze (kein Plan vorhanden)</h3><p>Links in der Werkzeugleiste „✎ Skizze“ (ohne Plan: neue Skizze, sonst als weiterer Plan; auf einer Skizze: bearbeiten), Startseite „Kein Plan? Skizze zeichnen“ oder unten „＋ Skizze“ für ein weiteres Geschoss. <b>Raum</b>: von Ecke zu Ecke aufziehen (Raster 10 cm, Räume rasten an Wänden ein), danach Name, Breite und Tiefe in Metern eintippen. <b>Wand</b>: frei ziehen, auch schräg (15°-Schritte rasten ein, Länge eintippbar). <b>Tür</b>/<b>Fenster</b>: auf eine Wand tippen (Tür 0,90 m mit Aufschlag, Fenster 1,20 m). <b>Text</b>: antippen und eintippen, z. B. „Treppe“. <b>Auswählen</b>: Räume, Wände, Texte ziehen, Ecke unten rechts ändert die Raumgröße, Entf löscht. „Skizze fertig“ schneidet die Zeichenfläche auf die Räume zu; der Maßstab ist automatisch gesetzt. „Skizze“ links bearbeitet sie weiter; Proben bleiben an ihrer Stelle.</p><h3>Schnellskizze (Test)</h3><p>Schneller ohne Maße: „☰ Räume aus Liste“ – Räume eintippen (einer pro Zeile, „Küche Brandraum“ markiert den Brandraum), „Raster erzeugen“, dann die Räume ziehen und anordnen. „Skizze – nicht maßstäblich“ (Standard bei neuen Skizzen): kein Maßstab, keine m², Stempel auf dem Plan. Wird eine Probe in einen Raum gesetzt, steht der Raumname gleich unter „Raum“ (fürs Raumbuch). Abschalten: Haken „Schnellskizze (Test)“ in der Skizzenleiste – die Skizze verhält sich dann wie bisher.</p>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Entzerren (Fluchtplan fotografiert)</h3><p>„Entzerren“ (W) links in der Leiste: die vier Ecken des Plans im Foto antippen oder ziehen – 1 oben links, 2 oben rechts, 3 unten rechts, 4 unten links. Die Lupe zeigt die Ecke vergrößert. Seitenverhältnis „wie im Foto“ oder DIN quer/hoch (Fluchtpläne sind meist A3/A4). „Entzerren“ rechnet ein gerades Bild; Proben und Flächen werden mitgerechnet. Ein vorhandener Maßstab und die Nordrichtung werden dabei entfernt und sind neu zu setzen. Rückgängig stellt das Foto wieder her; die Fotodatei selbst bleibt unverändert.</p>');
document.getElementById('app-version')!.textContent='v2.19.0';document.querySelector<HTMLElement>('.brand')!.title='PlanKit v2.19.0';
document.querySelector('#help-dialog h2')!.insertAdjacentHTML('afterend','<h3>Neu in PlanKit 1.16.1 · 20.10.2026</h3><p>Projektzentrale und Spektron-Leiste übergeben Projekte jetzt über #projekt im Fragment. Sonderzeichen bleiben erhalten; alte ?projekt-Links funktionieren weiterhin und werden nach dem Laden bereinigt. Projektwechsel laden auch bereits geöffnete App-Fenster neu; eine Warnung vor ungesicherten Eingaben kann den Wechsel abbrechen. Die Anlagenaktion aktion=anlage wird ebenfalls im Fragment übergeben. Installiertes PlanKit nach einer Online-Aktualisierung vollständig schließen und erneut öffnen.</p>');
const colorOptions=PALETTE.map(c=>`<option value="${c.color}">${c.title} · ${c.suggestion}</option>`).join('');
document.querySelector('.modes')!.insertAdjacentHTML('beforeend','<button data-mode="area-draw" class="mode" disabled><span class="tool-icon">⬡</span><span>Fläche zeichnen<small>Eckpunkte setzen & abschließen</small></span></button><button data-mode="area-edit" class="mode" disabled><span class="tool-icon">◇</span><span>Fläche bearbeiten<small>Ecken oder ganze Fläche ziehen</small></span></button>');
document.querySelector('.rail .modes')!.insertAdjacentHTML('afterend','<button id="sketch-tb" type="button"></button>');   // „✎ Skizze“: immer in der Werkzeugleiste, auch ohne Plan
document.querySelector('.markers-section')!.insertAdjacentHTML('afterend',`<section class="areas-section"><div class="section-heading"><h2>Schadensflächen</h2><span id="area-count" class="count">0</span></div><div id="area-draft" hidden><label>Farbe<select id="draft-color">${colorOptions}</select></label><label>Deckkraft <output id="draft-opacity-value">30 %</output><input id="draft-opacity" type="range" min="5" max="70" value="30"></label><p id="draft-status" class="tiny"></p><div class="inspector-actions"><button id="area-last">Letzten Eckpunkt entfernen</button><button id="area-cancel">Abbrechen</button><button id="area-finish" class="primary">Fläche abschließen</button></div></div><div id="area-list"></div><div id="area-inspector" hidden><label>Kennung<input id="area-label" maxlength="16"></label><label>Bezeichnung<textarea id="area-name" maxlength="160" rows="3"></textarea></label><label>Farbe<select id="area-color">${colorOptions}</select></label><label>Deckkraft <output id="area-opacity-value"></output><input id="area-opacity" type="range" min="5" max="70"></label><p class="tiny">Eckpunkte oder die ganze Fläche im Plan ziehen. Die Bezeichnung bestimmt die gemeinsame Legendenkategorie.</p><button id="area-delete" class="danger wide">Fläche löschen</button></div><p class="tiny">Farben und Bezeichnungen dokumentieren Ihre Eingabe. Sie stellen keine chemische Bewertung oder Freigabe fest.</p></section>`);
document.body.insertAdjacentHTML('beforeend','<dialog id="area-dialog"><h2>Fläche benennen</h2><p>Vorschlag frei anpassen. Gleich bezeichnete Flächen werden in der Legende gemeinsam aufgeführt.</p><label>Bezeichnung<input id="new-area-name" maxlength="160"></label><div class="dialog-actions"><button id="area-dialog-cancel">Weiterzeichnen</button><button id="area-dialog-save" class="primary">Fläche speichern</button></div></dialog>');
document.querySelector('#help-dialog ol')!.insertAdjacentHTML('afterend','<h3>Schadensflächen & Legende</h3><p>„Fläche zeichnen“ wählen, Farbe und Deckkraft einstellen (Standard 30 %) und mindestens drei Eckpunkte in den Plan tippen. „Fläche abschließen“ öffnet die frei bearbeitbare Bezeichnung. „Letzten Eckpunkt entfernen“ korrigiert die Kontur; „Abbrechen“ verwirft den Entwurf. Zum Verschieben der Ansicht können Sie zwischendurch „Ansicht bewegen“ wählen. Zwei Finger und das Mausrad zoomen, ohne Eckpunkte zu setzen.</p><p>Unter „Fläche bearbeiten“ oder über die Flächenliste auswählen. Die sichtbaren Eckpunkte oder die ganze Fläche ziehen. Kennung, Bezeichnung, Farbe und Deckkraft sind nachträglich bearbeitbar. Kreuzende Konturen werden abgewiesen. Rückgängig/Wiederherstellen gilt auch für Flächen. Ein Zuschnitt muss sämtliche Eckpunkte und Probenpunkte enthalten. Unfertige Entwürfe vor Vorbereitung, Sicherung oder Export abschließen oder abbrechen.</p><p>Der Export ordnet nur verwendete Flächenbezeichnungen automatisch in einem weißen Legendenbereich an. Gleiche Bezeichnungen (unabhängig von Groß-/Kleinschreibung) erscheinen einmal; unterschiedliche Farben oder Deckkräfte werden dort mit den zugehörigen Kennungen gezeigt. Konturmuster und Kennungen helfen bei geringer Farbsättigung. Farben und Vorschlagstexte sind ausschließlich manuelle Dokumentation, keine automatische Schadstoffbewertung oder Freigabe.</p>');
input('project-file').insertAdjacentHTML('afterend',`<div id="preparation" hidden><span class="eyebrow">PLAN VORBEREITEN</span><div class="preparation-buttons"><button id="rotate-left" title="90° nach links drehen">↶ Links drehen</button><button id="rotate-right" title="90° nach rechts drehen">↷ Rechts drehen</button><button id="crop-start">⌗ Zuschneiden</button><button id="align-start">∡ Ausrichten</button><button id="warp-start">⏢ Entzerren</button><button id="sketch-edit" hidden>✎ Skizze bearbeiten</button><button id="trace-edit" hidden title="Räume über dem geladenen Plan nachzeichnen und benennen – der Plan bleibt, wie er ist">Räume nachzeichnen</button></div><p id="trace-status" class="trace-status" hidden></p><p class="tiny">Bei Bedarf ausrichten und Bildränder entfernen.</p><div id="crop-actions" hidden><p id="crop-hint">Ausschnitt im Plan aufziehen. Mausrad zoomt, „Einpassen“ zeigt wieder alles.</p><p id="crop-info" class="tiny" hidden></p><button id="crop-confirm" class="primary" disabled>Zuschnitt übernehmen</button><button id="crop-redraw" hidden>Neu aufziehen</button><button id="crop-cancel">Abbrechen</button></div><div id="align-actions" hidden><p>Plan drehen, bis Wände am Raster liegen: im Plan ziehen (Umschalt = fein), Regler, ±0,1° oder Pfeiltasten. Oder „An Kante ausrichten“ und zwei Punkte entlang einer Wand anklicken.</p><div class="align-row"><button id="align-minus" title="0,1° gegen den Uhrzeigersinn (←, Umschalt = 1°)">−0,1°</button><input id="align-range" type="range" min="-${45}" max="${45}" step="0.1" value="0" aria-label="Drehwinkel in Grad"><button id="align-plus" title="0,1° im Uhrzeigersinn (→, Umschalt = 1°)">+0,1°</button><label class="align-num"><input id="align-angle" type="number" min="-45" max="45" step="0.1" value="0" aria-label="Drehwinkel in Grad">°</label></div><div class="align-row"><button id="align-edge" title="Zwei Punkte entlang einer Wand anklicken: der Plan wird so gedreht, dass sie waagerecht oder senkrecht liegt">⟋ An Kante ausrichten</button><button id="align-reset" title="Feinausrichtung auf 0° zurücksetzen">0°</button></div><div class="align-row"><button id="align-cancel">Abbrechen</button><button id="align-confirm" class="primary">Ausrichtung übernehmen</button></div></div></div><div id="import-status" role="status" hidden>Plan wird geladen …</div>`);
document.body.insertAdjacentHTML('beforeend',`<dialog id="pdf-dialog"><form method="dialog"><button class="close" aria-label="PDF-Auswahl abbrechen">×</button></form><span class="eyebrow">PDF · SEITENAUSWAHL</span><h2>Welchen Grundriss übernehmen?</h2><p id="pdf-name"></p><div class="pdf-navigation"><button id="pdf-prev" aria-label="Vorherige PDF-Seite">←</button><label>Seite <input id="pdf-page" type="number" min="1" value="1"></label><span id="pdf-count"></span><button id="pdf-next" aria-label="Nächste PDF-Seite">→</button></div><div class="pdf-preview"><img id="pdf-preview" alt="Vorschau der ausgewählten PDF-Seite"><p id="pdf-status" role="status">Vorschau wird geladen …</p></div><div class="dialog-actions"><button id="pdf-cancel">Abbrechen</button><button id="pdf-all">Alle Seiten als einzelne Pläne</button><button id="pdf-use" class="primary" disabled>Diese Seite übernehmen</button></div><p class="tiny">Die gewählte Seite wird in hoher Auflösung übernommen. „Alle Seiten“ legt je Seite einen eigenen Plan an (z. B. ein Geschoss pro Seite).</p></dialog>`);
const ns='http://www.w3.org/2000/svg',planGroup=document.createElementNS(ns,'g'),clip=document.createElementNS(ns,'clipPath'),clipRect=document.createElementNS(ns,'rect');
clip.id='plan-clip';clip.append(clipRect);svg.prepend(clip);image.before(planGroup);planGroup.append(image);planGroup.setAttribute('clip-path','url(#plan-clip)');
// Weißer Grund hinter fein gedrehten Plänen: die Ecken außerhalb des Originals erscheinen weiß wie im Export.
const planBack=document.createElementNS(ns,'rect');planBack.id='plan-back';planBack.setAttribute('fill','#fff');planGroup.prepend(planBack);
const cropLayer=document.createElementNS(ns,'g');cropLayer.id='crop-overlay';cropLayer.setAttribute('pointer-events','none');svg.append(cropLayer);
// „Nachgezeichnete Räume zeigen“ (Schritt ②, ab 2.4.0): eigene Ebene über dem Planbild, unter Flächen und Punkten. Nur Anzeige – kommt in keiner Ausgabe vor.
const traceView=document.createElementNS(ns,'g');traceView.id='trace-view';traceView.setAttribute('pointer-events','none');planGroup.after(traceView);
const sketchLayer=document.createElementNS(ns,'g');sketchLayer.id='sketch-overlay';sketchLayer.setAttribute('pointer-events','none');svg.append(sketchLayer);
const warpLayer=document.createElementNS(ns,'g');warpLayer.id='warp-overlay';svg.append(warpLayer);planGroup.id='plan-view';
const alignLayer=document.createElementNS(ns,'g');alignLayer.id='align-overlay';alignLayer.setAttribute('pointer-events','none');svg.append(alignLayer);
const areaLayer=document.createElementNS(ns,'g');areaLayer.id='areas';marks.before(areaLayer);
let selectedArea:string|null=null,draftPoints:Point[]=[],measurePoints:Point[]=[];
let labUI:LabUI|null=null;
let project:Project|null=null,selected:string|null=null,mode='navigate',history=new History(),busy=false;
/** PlanKit 2.0: einfache Oberfläche (Schritte, rechte Spalte je Schritt, Fußleiste) – wird am Dateiende angelegt. */
let pk:Oberflaeche|null=null;
// 2.7.0: Ortstermin je Probe – Termin-Wahl für ② und ③ (nur bei mehreren Ortsterminen; ein Termin: nichts davon sichtbar)
let linkVerbraucht=false,lkDaten:{folder:ProjectFolder;daten:Map<string,string>|null}|null=null;
// Hooks lesen Zustand, der weiter unten angelegt wird – vor dem ersten Projekt gilt „kein Ordner“ (ein Termin, wie bisher)
const terminUI=new TerminUI({project:()=>project,projectData:()=>{try{return projectData;}catch{return {};}},folder:()=>{try{return folder?.name||null;}catch{return null;}},
  lk:()=>{try{return lkDaten&&lkDaten.folder===folder?lkDaten.daten:null;}catch{return null;}},changed:()=>render(),mutate:fn=>mutate(fn)});
/** Zuschneiden (ab 1.43): aufziehen, danach an Ecken/Kanten anpassen, innen verschieben; außerhalb ziehen bewegt die Ansicht, Mausrad zoomt. */
type CropHandle='n'|'s'|'w'|'e'|'nw'|'ne'|'sw'|'se';
let cropping=false,cropRect:Rect|null=null,cropDrag:{id:number;start:{x:number;y:number};kind:'draw'|'move'|'resize'|'pan';rect0?:Rect;handle?:CropHandle;screen?:{x:number;y:number};cam?:typeof camera}|null=null;
/** Nach dem Laden eines Plans: einmal anbieten, nur einen Ausschnitt zu verwenden. */
let cropOffer=false;
// Ausrichten: Vorschau dreht nur die Darstellung um delta Grad; erst „Übernehmen“ ändert das Projekt (ein Rückgängig-Schritt).
// Während des Ausrichtens ist cropping ebenfalls gesetzt: alles, was beim Zuschneiden gesperrt ist, ist auch hier gesperrt.
let aligning:{start:number;delta:number;drag:{id:number;prev:number}|null;edge:Point[]|null}|null=null;
/** Entzerren: vier Ecken im angezeigten Plan; erst „Entzerren“ ändert das Projekt (ein Rückgängig-Schritt). Auch hier ist cropping gesetzt. */
let warping:{q:Quad;drag:{id:number;i:number}|null;busy:boolean}|null=null;
/** Skizze: Zeichen-Werkzeug in zeichnen.ts (Arbeitskopie, je Aktion ein Rückgängig-Schritt). Auch hier ist cropping gesetzt. */
let zeichner:SkizzenEditor|null=null;
/** Schalter „Nachgezeichnete Räume zeigen“: Standard aus; ausgeschaltet sieht die Karte aus wie ohne Nachzeichnung. */
let showTrace=false;
function renderTraceView(){const t=project?.plan.trace,on=showTrace&&!!t&&!traceLeer(t)&&!zeichner?.aktiv;if(on)traceView.innerHTML=traceBild(t!,camera.width/Math.max(1,svg.clientWidth),false);else if(traceView.firstChild)traceView.replaceChildren();}
/** Probe im Plan zeigen (aus der Liste „Bitte nachsehen“): auswählen, in die Mitte holen. Ändert nichts am Projekt. */
function zeigeProbe(id:string){const m=project?.markers.find(x=>x.id===id);if(!m||busy||cropping)return;selectedArea=null;selected=id;setMode('edit');camera={...camera,x:m.x-camera.width/2,y:m.y-camera.height/2};updateCamera();render();}
let camera={x:0,y:0,width:1000,height:1000},fitWidth=1000,saveRevision=0,exportURL='';
let saveQueue:Promise<void>=Promise.resolve();
let toastTimer=0,savedToastRevision:number|null=null;
/** `dauer`: längere Meldungen (2.8.0 „… Werte und Farben …“) bleiben länger stehen. */
function toast(message:string,error=false,dauer=0){savedToastRevision=null;rueckMeldung=false;
  // 2.0: Meldung im offenen nativen Dialog zeigen (Top-Layer) – sonst stünde sie verdeckt hinter „Laborproben prüfen“, Raumbuch usw.
  {const t=$('toast'),modal=document.querySelector('dialog:modal'),ziel=modal||$('app');if(t.parentElement!==ziel){ziel.append(t);if(modal)modal.addEventListener('close',()=>{if(t.parentElement===modal||!t.isConnected)$('app').append(t);},{once:true});}}
  $('toast').textContent=message;$('toast').className=error?'error':'';$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>$('toast').hidden=true,dauer||(error?12000:4500));}
/** 2.19.0: Meldung mit Knopf „Rückgängig“ – 20 s oder bis zur nächsten Änderung (dann nähme der Knopf etwas anderes zurück). */
let rueckMeldung=false;
function rueckgaengigMeldung(text:string){toast(text,false,20000);rueckMeldung=true;const b=document.createElement('button');b.type='button';b.id='toast-undo';b.textContent='Rückgängig';b.onclick=()=>$('undo').click();$('toast').classList.add('mit-knopf');$('toast').append(b);}
function rueckMeldungWeg(){if(!rueckMeldung)return;rueckMeldung=false;clearTimeout(toastTimer);$('toast').hidden=true;}
function fail(e:unknown){toast(e instanceof Error?e.message:'Die Aktion konnte nicht abgeschlossen werden.',true);}
function persist(toFolder=true){
 if(!project)return;const target=folder,p=clone(project),revision=++saveRevision,savedAt=Date.now();
 if(target&&toFolder){folderDirty=true;if(savedToastRevision!==null){$('toast').hidden=true;clearTimeout(toastTimer);savedToastRevision=null;}scheduleFolderSave();}
 const dirty=folderDirty,baseRevision=folderRevision;
 $('saved').textContent=target?(dirty?'Änderungen noch nicht im Projektordner gespeichert':'✓ Aus „Pläne“ geladen'):'Wird lokal gesichert …';
 // Die freie Browsersicherung („current“) gehört nur zu Plänen ohne Projektordner. Ein Projekt im Ordner sichert seine Fassung unter dem Ordnerschlüssel –
 // sonst käme es beim nächsten Start ohne Projektordner als freier Plan zurück, und Änderungen daran landeten nicht im Projekt.
 saveQueue=saveQueue.catch(()=>{}).then(()=>target?saveLocal({savedAt,project:p,dirty,baseRevision},folderKey(target)):saveLocal({...p,browserKopie:{frei:true,savedAt}} satisfies FreieKopie)).then(()=>{if(revision===saveRevision&&!folder)$('saved').textContent='✓ Lokal gesichert – nicht in einem Projektordner';}).catch(()=>{
  if(revision===saveRevision&&target===folder){$('saved').textContent='⚠ Browsersicherung fehlgeschlagen';toast('Browserspeicher nicht verfügbar oder voll. Bitte das Projekt als Datei sichern.',true);}
 });
}
function changed(){rueckMeldungWeg();render();persist();anlagenBald();}
function mutate(fn:(p:Project)=>void){if(!project)return;history.push(project);fn(project);changed();}
function selectedMarker(){return project?.markers.find(m=>m.id===selected);}
/** Neue Probenliste: Punkt wählen (bei einem anderen Plan erst dorthin wechseln) – wie ein Klick in der Markierungsliste. */
function pickMarker(id:string,sheet:number){if(!project||busy||cropping)return;if(sheet!==(project.active??0)){showSheet(sheet);if((project?.active??0)!==sheet)return;}selectedArea=null;selected=id;setMode('edit');render();reveal('inspector');}
/** … und den Punkt in die Mitte der Ansicht holen. */
function showMarker(id:string,sheet:number){pickMarker(id,sheet);const m=project?.markers.find(x=>x.id===id);if(!m)return;const s=shown.get(id)||m;camera={...camera,x:s.lx-camera.width/2,y:s.ly-camera.height/2};updateCamera();}
/** Punkt löschen (Probenkarte, Entf, Menü der Zeile). 2.19.0: Eine Laborprobe geht dabei nie verloren, sie steht danach wieder unter „Offen“ –
 *  außer sie ist in LabelKit storniert. Ganz weg nimmt sie erst „Aus der Liste entfernen“. */
function delMarker(id:string){const m=project?.markers.find(x=>x.id===id);if(!m||busy||cropping)return;const label=m.label;
  const storniert=!!stornoStand&&stornoStand.folder===folder&&stornoStand.liste.some(s=>s.label.toUpperCase()===label.toUpperCase()),offen=!storniert&&!!markerZuProbe(m);
  mutate(p=>{if(offen)zurueckZuOffen(p,id);else p.markers=p.markers.filter(x=>x.id!==id);if(selected===id)selected=null;});
  rueckgaengigMeldung(offen?`${label} aus dem Plan genommen, wieder unter „Offen“`:`${m.kind==='fire'?'Brandherd ':''}${label} gelöscht`);}
/** Liste → Plan: Punkt hervorheben (Markierungen werden bei jeder Änderung neu gezeichnet; die Klasse gilt nur für den Moment). */
function hoverMarker(id:string|null){marks.querySelectorAll('.pl-hl').forEach(e=>e.classList.remove('pl-hl'));if(id)marks.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('pl-hl');}
/** Messwert für die Zeile in der Probenliste (nur bei eingeschalteter Ergebniskarte). */
function markerWert(m:Marker){if(!showResults||!project?.results)return '';const v=valueOf(m,project.results.parameter);return v?`${shortParameter(v.p)}: ${v.r} ${v.u}`.trim():'';}
/** Plan → Liste: Zeile des Punkts unter der Maus hervorheben. */
marks.addEventListener('pointerover',e=>{if((e as PointerEvent).pointerType==='touch')return;labUI?.listeHover((e.target as Element).closest('[data-id]')?.getAttribute('data-id')||null);});
marks.addEventListener('pointerleave',()=>labUI?.listeHover(null));
/** Breite der Zeichenfläche, für die die Kamera zuletzt gesetzt wurde (2.11.0: Maßstab halten, wenn beim Zeichnen die Spalte auf-/zuklappt). */
let kameraBreite=0;
function updateCamera(){svg.setAttribute('viewBox',`${camera.x} ${camera.y} ${camera.width} ${camera.height}`);if(zeichner?.aktiv)kameraBreite=svg.getBoundingClientRect().width;$('zoom-value').textContent=`${Math.round(fitWidth/camera.width*100)} %`;renderMarkers();renderTraceView();renderCrop();if(aligning)renderAlign();if(warping)renderWarp();if(zeichner?.aktiv)zeichner.render();if(cropping&&!aligning&&!warping&&!zeichner?.aktiv)renderCrop();}
function fit(){if(!project)return;const b=bounds(labeledView(project)),rect=svg.getBoundingClientRect(),ratio=rect.width/rect.height||1;let w=b.width*1.14,h=b.height*1.14;if(w/h<ratio)w=h*ratio;else h=w/ratio;camera={x:b.x+(b.width-w)/2,y:b.y+(b.height-h)/2,width:w,height:h};
  // 2.0: Schritte/Plan-Chips oben und Hinweiskarte/Zoom unten schweben auf der Karte – „Einpassen“ legt den Plan in den freien Teil.
  const r=pk?.rand();if(r&&(r.top||r.bottom)&&rect.width>0&&rect.height>0){const aw=rect.width,ah=Math.max(80,rect.height-r.top-r.bottom),k=Math.max(b.width*1.08/aw,b.height*1.08/ah);camera={x:b.x+b.width/2-aw/2*k,y:b.y+b.height/2-(r.top+ah/2)*k,width:rect.width*k,height:rect.height*k};}
  fitWidth=camera.width;updateCamera();letzteEinpassung=JSON.stringify(camera);}
/** 2.0: Ansicht noch genau „eingepasst“ (nicht gezoomt/verschoben)? Dann nach einem Schrittwechsel neu einpassen – die schwebenden Leisten oben sind je Schritt verschieden hoch. */
let letzteEinpassung='';
function nachEinpassen(){if(project&&!cropping&&letzteEinpassung===JSON.stringify(camera))fit();}
function point(e:{clientX:number;clientY:number}){const matrix=svg.getScreenCTM();if(!matrix)return{x:0,y:0};const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return{x:p.x,y:p.y};}
function zoom(factor:number,anchor?:{x:number;y:number}){if(!project)return;const ratio=Math.min(20,Math.max(.25,fitWidth/(camera.width*factor)));factor=fitWidth/(ratio*camera.width);const c=anchor||{x:camera.x+camera.width/2,y:camera.y+camera.height/2};camera={x:c.x-(c.x-camera.x)*factor,y:c.y-(c.y-camera.y)*factor,width:camera.width*factor,height:camera.height*factor};updateCamera();}
function setMode(next:string){mode=next;if(next!=='navigate')hideCropOffer();document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});$('stage').dataset.mode=mode;if(next!=='measure'&&measurePoints.length){measurePoints=[];renderMeasure();}$('mode-hint').textContent=({measure:'Strecke messen: ersten Punkt anklicken · Ziehen verschiebt die Ansicht · Esc bricht ab',navigate:'Ansicht bewegen · Mausrad oder zwei Finger zum Zoomen',sample:'Tippen setzt eine Probe · Ziehen verschiebt die Ansicht',fire:'Tippen setzt einen Brandherd · Ziehen verschiebt die Ansicht',edit:'Markierung wählen · Punkt oder Beschriftung ziehen','area-draw':'Eckpunkte setzen · anschließend Fläche abschließen','area-edit':'Fläche wählen · Eckpunkte oder Fläche ziehen','lab-place':'Ausgewählte Laborprobe durch Tippen platzieren · Ziehen verschiebt die Ansicht'} as Record<string,string>)[mode];}
let showResults=false;
/** Ergebniskarte schaltet sich ein, sobald Messwerte da sind – außer man hat sie in diesem Projekt selbst ein-/ausgeschaltet. */
let resultsManual=false;
/** Angezeigte Marker (Schilder ggf. automatisch versetzt, Wertkästchen) – für Ziehen an einem automatisch versetzten Schild. */
let shown=new Map<string,Shown>();
function labeledView(p:Project){return labeled(p,showResults?rateMarkers(p):null);}
function renderMarkers(){if(project){const anzeige=terminUI.ansicht(project,true),rated=showResults?rateMarkers(anzeige):null,view=labeled(anzeige,rated);/* 2.7.0: Karte wie die Ausgabe (frühere grau, was fehlt blass) */shown=new Map(view.markers.map(m=>[m.id,m as Shown]));marks.innerHTML=view.markers.map(m=>shownSVG(view,m,m.id===selected,camera.width/Math.max(1,svg.clientWidth)*12*Math.min(1,markerScale(project!)),rated?.fill.get(m.id))).join('');
  if(!inkTried(project.plan)){const plan=project.plan;void ensureInk(plan).then(()=>{if(project&&project.plan===plan)renderMarkers();});}renderAreas();renderMeasure();}}
function selectedPolygon(){return project?.areas?.find(a=>a.id===selectedArea);}
function renderAreas(){
  if(!project)return;
  const size=camera.width/Math.max(1,svg.clientWidth)*12;
  areaLayer.setAttribute('pointer-events',mode==='area-edit'?'auto':'none');
  areaLayer.innerHTML=areaSVG(project.areas||[],project.plan,{selected:selectedArea,interactive:true,handles:mode==='area-edit',minSize:size});
  if(draftPoints.length){const color=input('draft-color').value;areaLayer.innerHTML+=`<g pointer-events="none"><polyline points="${draftPoints.map(p=>`${p.x},${p.y}`).join(' ')}" fill="${draftPoints.length>2?color:'none'}" fill-opacity="${Number(input('draft-opacity').value)/100}" stroke="${palette(color).outline}" stroke-width="${size*.15}" stroke-dasharray="${size*.4} ${size*.25}"/>${draftPoints.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="${size*.35}" fill="white" stroke="${palette(color).outline}" stroke-width="${size*.15}"/>`).join('')}</g>`;}
  $('area-draft').hidden=mode!=='area-draw'&&!draftPoints.length;
  $('draft-status').textContent=`${draftPoints.length} Eckpunkte · mindestens 3 zum Abschließen`;
  $<HTMLButtonElement>('area-finish').disabled=draftPoints.length<3;
  $<HTMLButtonElement>('area-last').disabled=!draftPoints.length;
  $('area-count').textContent=String(project.areas?.length||0);
}
function requireFinished(){if(!draftPoints.length)return true;toast('Bitte die gezeichnete Fläche zuerst abschließen oder abbrechen.',true);return false;}
function exportFormat(){return input('format').value as 'png'|'jpeg'|'pdf-a4'|'pdf-a3'|'anlage';}
function dimensions(){if(!project)return;terminRender();const format=exportFormat(),pdf=format.startsWith('pdf');
  const annex=format==='anlage';$('annex-fields').hidden=!annex;for(const id of ['scope-field','view-field','framed-field'])$(id).style.display=annex?'none':'';   // gelten nicht für die Anlage
  if(annex){$('quality-field').hidden=true;const label='↓ Anlage erstellen';if(!busy&&$('export').textContent!==label)$('export').textContent=label;
    if(!input('annex-title').value)input('annex-title').value=annexTitle();
    const aus=terminUI.ansicht(project),n=collectCount(aus),floors=terminUI.blaetter(aus).drin.length;$('dimensions').textContent='Word-Datei (.docx)';
    $('dimensions-note').textContent=`${n} Probe${n===1?'':'n'} · ${floors} Planseite${floors===1?'':'n'} · ${folder?`gespeichert in „${ANNEX_DIR}“ mit Fotos aus FotoKit`:'ohne Projektordner: ohne Fotos, als Download'}`;return;}
  // Beschriftung nur bei Änderung und nie während eines Exports setzen: WebKit verwirft einen Klick, wenn der Text
  // unter dem Mauszeiger zwischen Drücken und Loslassen ersetzt wird (z. B. Neuzeichnen nach Verlassen eines Feldes).
  $('quality-field').hidden=pdf;const label=pdf?'↓ PDF exportieren':'↓ Bild exportieren';if(!busy&&$('export').textContent!==label)$('export').textContent=label;
  $('framed-field').hidden=pdf;
  const resultsSel=!$('view-field').hidden&&input('view').value==='results',valuesBox=$('values-field');valuesBox.hidden=!resultsSel;input('values-export').checked=valueLabels(project.plan);
  const problem=resultsSel?resultsProblem(project):'';$('view-note').hidden=!problem;$('view-note').textContent=problem;
  if(!pdf&&framed()){try{const q=Number(input('quality').value),l=sheetLayout(project,'bild',resultsSel?rateMarkers(project):null),f=q/Math.max(l.width,l.height);
      $('dimensions').textContent=`${Math.round(l.width*f).toLocaleString('de-DE')} × ${Math.round(l.height*f).toLocaleString('de-DE')} px · ${l.landscape?'quer':'hoch'}`;
      $('dimensions-note').textContent='Wie das PDF: Schriftfeld mit Firmenlogo, Objekt, Gutachten-Nr. und Datum, Legende'+(l.ratio?', Maßstabsleiste':'')+(northAngle(project.plan)!==null?', Nordpfeil':'');}
    catch(e){$('dimensions').textContent='—';$('dimensions-note').textContent=e instanceof Error?e.message:'';}return;}
  if(!pdf){const l=exportLayout(project,Number(input('quality').value));$('dimensions').textContent=`${l.pixelWidth.toLocaleString('de-DE')} × ${l.pixelHeight.toLocaleString('de-DE')} px`;$('dimensions-note').textContent='Nur Plan mit Legende, ohne Schriftfeld';return;}
  if(!$<HTMLDialogElement>('export-dialog').open)return;
  const resultsView=!$('view-field').hidden&&input('view').value==='results',all=sheetCount(project)>1&&input('scope').value==='all';
  try{const l=sheetLayout(project,format.slice(4) as Paper,resultsView?rateMarkers(project):null);$('dimensions').textContent=`${PAPERS[l.paper].label} ${l.landscape?'quer':'hoch'} · ${l.ratio?`M 1:${l.ratio.toLocaleString('de-DE')}`:'ohne Maßstab'}`;
    $('dimensions-note').textContent=!metersPerUnit(project.plan)?'Plan nicht kalibriert: Schritt ① → „Strecke messen“ für einen echten Maßstab.':!l.ratio?'Plan zu groß für 1:5.000 – auf Blattgröße eingepasst.':all?'Dieser Plan; jedes Blatt erhält seinen eigenen Maßstab.':'Schriftfeld, Legende, Maßstabsleiste'+(northAngle(project.plan)!==null?', Nordpfeil':'');}
  catch(e){$('dimensions').textContent='—';$('dimensions-note').textContent=e instanceof Error?e.message:'';}
}
function renderCrop(){
  if(!cropping||aligning||warping||zeichner?.aktiv||!project){cropLayer.replaceChildren();return;}
  const w=project.plan.width,h=project.plan.height,c=cropRect||{x:0,y:0,width:0,height:0},stroke=camera.width/Math.max(1,svg.clientWidth)*2;
  const has=!!cropRect&&c.width>=1&&c.height>=1,hs=stroke*5;
  const handles=has&&!(cropDrag?.kind==='draw')?cropHandles(c).map(([,x,y])=>`<rect x="${x-hs}" y="${y-hs}" width="${hs*2}" height="${hs*2}" fill="#fff" stroke="#1c7457" stroke-width="${stroke}"/>`).join(''):'';
  cropLayer.innerHTML=`<path d="M0 0H${w}V${h}H0Z M${c.x} ${c.y}V${c.y+c.height}H${c.x+c.width}V${c.y}Z" fill="#17392c" fill-opacity=".48" fill-rule="evenodd"/><rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" fill="none" stroke="white" stroke-width="${stroke*2}"/><rect x="${c.x}" y="${c.y}" width="${c.width}" height="${c.height}" fill="none" stroke="#1c7457" stroke-width="${stroke}" stroke-dasharray="${stroke*4} ${stroke*3}"/>${handles}`;
  // Größe, Proben außerhalb, Hinweis bei kleinem Ausschnitt aus einem Rasterbild
  const info=$('crop-info');$('crop-redraw').hidden=!has;$('crop-hint').textContent=has?'Ecken und Kanten ziehen passt an, innen ziehen verschiebt. Außerhalb ziehen bewegt die Ansicht, Mausrad zoomt.':'Ausschnitt im Plan aufziehen. Mausrad zoomt, „Einpassen“ zeigt wieder alles.';
  if(!has){info.hidden=true;return;}
  const out=project.markers.filter(m=>m.x<c.x||m.y<c.y||m.x>c.x+c.width||m.y>c.y+c.height).length,klein=!project.plan.vector&&Math.max(c.width,c.height)<1200;
  info.hidden=false;info.classList.toggle('warn',!!out||klein);
  info.textContent=[`Ausschnitt ${Math.round(c.width).toLocaleString('de-DE')} × ${Math.round(c.height).toLocaleString('de-DE')} px`,out?`${out} Markierung${out===1?'':'en'} außerhalb – Ausschnitt vergrößern`:'',klein?'kleiner Ausschnitt: im Export ggf. unscharf':''].filter(Boolean).join(' · ');
}
/** Anfasser des Ausschnitts: Ecken und Kantenmitten. */
function cropHandles(c:Rect):[CropHandle,number,number][]{const x1=c.x+c.width,y1=c.y+c.height,mx=c.x+c.width/2,my=c.y+c.height/2;
  return [['nw',c.x,c.y],['n',mx,c.y],['ne',x1,c.y],['e',x1,my],['se',x1,y1],['s',mx,y1],['sw',c.x,y1],['w',c.x,my]];}
/** Was liegt unter dem Zeiger: Anfasser, Innenfläche oder außerhalb. */
function cropHit(pt:{x:number;y:number}):CropHandle|'inside'|null{
  const c=cropRect;if(!c||c.width<1||c.height<1)return null;const tol=camera.width/Math.max(1,svg.clientWidth)*12;
  for(const [h,x,y] of cropHandles(c))if(Math.abs(pt.x-x)<=tol&&Math.abs(pt.y-y)<=tol)return h;
  return pt.x>=c.x&&pt.x<=c.x+c.width&&pt.y>=c.y&&pt.y<=c.y+c.height?'inside':null;
}
const CROP_CURSOR:Record<CropHandle|'inside',string>={n:'ns-resize',s:'ns-resize',w:'ew-resize',e:'ew-resize',nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize',inside:'move'};
function endCrop(){cropping=false;cropRect=null;cropDrag=null;$('crop-actions').hidden=true;svg.style.cursor='';setMode('navigate');renderCrop();render();fit();}   // Ansicht wieder auf den ganzen Plan (beim Zuschneiden unter die Leiste eingepasst)
function cropPoint(e:PointerEvent){const p=point(e);return {x:Math.min(project!.plan.width,Math.max(0,p.x)),y:Math.min(project!.plan.height,Math.max(0,p.y))};}
$('rotate-left').onclick=()=>{if(project&&!busy&&!cropping){mutate(p=>rotateProject(p,-1));fit();}};
$('rotate-right').onclick=()=>{if(project&&!busy&&!cropping){mutate(p=>rotateProject(p,1));fit();}};
$('crop-start').onclick=()=>{if(!project||busy)return;cropOffer=false;cropping=true;cropRect=null;selected=null;setMode('navigate');$('stage').dataset.mode='crop';$('mode-hint').textContent='Zuschneiden · Ausschnitt aufziehen · Mausrad zoomt · Enter übernimmt';$('crop-actions').hidden=false;$<HTMLButtonElement>('crop-confirm').disabled=true;render();fitBelow('crop-actions');renderCrop();};   // Plan unter der Leiste einpassen, damit der obere Rand erreichbar ist
$('stage').insertAdjacentHTML('beforeend','<div id="crop-offer" class="crop-offer" role="status" hidden><span>Nur einen Teil des Plans? Z. B. ein Gebäude aus einem Lageplan.</span><button id="crop-offer-yes" class="primary">✂ Ausschnitt wählen</button><button id="crop-offer-no">Ganzen Plan behalten</button></div>');
/** Angebot ausblenden, sobald etwas anderes getan wird (Werkzeug wählen, in den Plan tippen) – es soll nie im Weg sein. */
function hideCropOffer(){if(!cropOffer)return;cropOffer=false;const o=document.getElementById('crop-offer');if(o)o.hidden=true;}
svg.addEventListener('pointerdown',()=>{if(!cropping)hideCropOffer();},{capture:true});
document.addEventListener('pointerdown',e=>{const t=e.target as HTMLElement;if(cropOffer&&!t.closest?.('#crop-offer')&&t.closest?.('.rail,.kit-panel,#sheet-strip'))hideCropOffer();},{capture:true});
$('crop-offer-yes').onclick=()=>{cropOffer=false;$('crop-start').click();};
$('crop-offer-no').onclick=()=>{cropOffer=false;render();};
$('crop-cancel').onclick=endCrop;
$('crop-redraw').onclick=()=>{if(!cropping)return;cropRect=null;$<HTMLButtonElement>('crop-confirm').disabled=true;renderCrop();};
$('crop-confirm').onclick=()=>{if(!project||!cropRect)return;try{const next=clone(project);cropProject(next,cropRect);history.push(project);project=next;endCrop();fit();persist();toast('Plan zugeschnitten. Rückgängig stellt den vorherigen Ausschnitt wieder her.');}catch(e){fail(e);}};
// Preserve normal button clicks. If a touch engine omits the compatibility click
// immediately after a captured drag, activate a completed tap once as a fallback.
for(const id of ['crop-confirm','crop-cancel','crop-redraw']){
  const button=$<HTMLButtonElement>(id);let tap:{id:number;x:number;y:number}|null=null,clicks=0;
  button.addEventListener('click',()=>clicks++,{capture:true});
  button.onpointerdown=e=>{if(e.pointerType==='touch')tap={id:e.pointerId,x:e.clientX,y:e.clientY};};
  button.onpointercancel=()=>{tap=null;};
  button.onpointerup=e=>{const start=tap;tap=null;if(start?.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>=10)return;const rect=cropRect,seen=clicks;setTimeout(()=>{if(cropping&&cropRect===rect&&clicks===seen&&!button.disabled)button.click();},80);};
}
svg.addEventListener('pointerdown',e=>{if(!cropping||aligning||warping||zeichner?.aktiv||!project)return;if(cropDrag||e.button>1)return;svg.setPointerCapture(e.pointerId);
  const start=cropPoint(e),hit=e.button===1?null:cropHit(point(e)),screen={x:e.clientX,y:e.clientY};
  if(e.button===1||(!hit&&cropRect&&cropRect.width>=1&&cropRect.height>=1)){e.preventDefault();cropDrag={id:e.pointerId,start,kind:'pan',screen,cam:{...camera}};return;}   // mittlere Taste oder außerhalb: Ansicht bewegen
  if(hit==='inside'){cropDrag={id:e.pointerId,start:point(e),kind:'move',rect0:{...cropRect!}};return;}
  if(hit){cropDrag={id:e.pointerId,start,kind:'resize',rect0:{...cropRect!},handle:hit};return;}
  cropDrag={id:e.pointerId,start,kind:'draw'};cropRect={...start,width:0,height:0};$<HTMLButtonElement>('crop-confirm').disabled=true;renderCrop();},{capture:true});
svg.addEventListener('pointermove',e=>{if(!cropping||aligning||warping||zeichner?.aktiv||!project)return;
  if(!cropDrag){const h=cropHit(point(e));svg.style.cursor=h?CROP_CURSOR[h]:cropRect&&cropRect.width>=1?'grab':'crosshair';return;}
  if(cropDrag.id!==e.pointerId)return;const d=cropDrag,W=project.plan.width,H=project.plan.height,MIN=20;
  if(d.kind==='pan'){const r=svg.getBoundingClientRect();camera={...d.cam!,x:d.cam!.x-(e.clientX-d.screen!.x)/r.width*d.cam!.width,y:d.cam!.y-(e.clientY-d.screen!.y)/r.height*d.cam!.height};updateCamera();return;}
  if(d.kind==='draw'){const pt=cropPoint(e),start=d.start;cropRect={x:Math.min(start.x,pt.x),y:Math.min(start.y,pt.y),width:Math.abs(pt.x-start.x),height:Math.abs(pt.y-start.y)};}
  else if(d.kind==='move'){const p=point(e),r=d.rect0!;cropRect={...r,x:Math.max(0,Math.min(W-r.width,r.x+p.x-d.start.x)),y:Math.max(0,Math.min(H-r.height,r.y+p.y-d.start.y))};}
  else{const pt=cropPoint(e),r=d.rect0!,h=d.handle!;let x0=r.x,y0=r.y,x1=r.x+r.width,y1=r.y+r.height;
    if(h.includes('w'))x0=Math.min(pt.x,x1-MIN);if(h.includes('e'))x1=Math.max(pt.x,x0+MIN);if(h.includes('n'))y0=Math.min(pt.y,y1-MIN);if(h.includes('s'))y1=Math.max(pt.y,y0+MIN);
    cropRect={x:Math.max(0,x0),y:Math.max(0,y0),width:Math.min(W,x1)-Math.max(0,x0),height:Math.min(H,y1)-Math.max(0,y0)};}
  $<HTMLButtonElement>('crop-confirm').disabled=!cropRect||cropRect.width<1||cropRect.height<1;renderCrop();},{capture:true});
svg.addEventListener('pointerup',e=>{if(cropping&&cropDrag?.id===e.pointerId){cropDrag=null;renderCrop();}},{capture:true});   // danach Anfasser zeigen
svg.addEventListener('pointercancel',e=>{if(cropping&&cropDrag?.id===e.pointerId){const d=cropDrag;cropDrag=null;if(d.kind==='draw'){cropRect=null;$<HTMLButtonElement>('crop-confirm').disabled=true;}else if(d.rect0)cropRect=d.rect0;else if(d.cam){camera=d.cam;updateCamera();}renderCrop();}},{capture:true});
window.addEventListener('keydown',e=>{if(!cropping||aligning||warping||zeichner?.aktiv)return;if(e.key==='Escape')endCrop();else if(e.key==='Enter'&&!$<HTMLButtonElement>('crop-confirm').disabled&&!(e.target as HTMLElement)?.closest?.('button,input,textarea,select')){e.preventDefault();$('crop-confirm').click();}});
/* ---------- Ausrichten (Feinausrichtung) ----------
   Raster fest über der Karte, der Plan dreht sich darunter um seine Mitte. Ziehen dreht (Umschalt = zehnmal feiner),
   Regler/Zahl/±0,1°/Pfeiltasten stellen genau ein, „An Kante ausrichten“ legt zwei angeklickte Punkte waagerecht oder senkrecht.
   Gespeichert wird nur der Winkel (alignProject); das Original bleibt unverändert. */
$('stage').insertAdjacentHTML('beforeend','<div id="align-grid" hidden aria-hidden="true"></div>');
const deg=(n:number)=>`${n.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:2})}°`;
function alignTotal(){return aligning?Math.round((aligning.start+aligning.delta)*100)/100:0;}
function setAlignTotal(total:number){if(!aligning||!Number.isFinite(total))return;const t=Math.max(-MAX_ANGLE,Math.min(MAX_ANGLE,Math.round(total*100)/100));aligning.delta=Math.round((t-aligning.start)*100)/100;renderAlign();}
function renderAlign(){
  const on=!!aligning&&!!project;$('align-grid').hidden=!on;$('align-actions').hidden=!on;$('stage').classList.toggle('aligning',on);
  for(const layer of [planGroup,areaLayer,marks])if(on&&aligning!.delta)layer.setAttribute('transform',`rotate(${aligning!.delta} ${project!.plan.width/2} ${project!.plan.height/2})`);else layer.removeAttribute('transform');
  if(!on){alignLayer.replaceChildren();return;}
  const a=aligning!,total=alignTotal();input('align-range').value=String(total);if(document.activeElement!==input('align-angle'))input('align-angle').value=String(total);
  $<HTMLButtonElement>('align-confirm').textContent=a.delta?`Ausrichtung übernehmen (${deg(total)})`:'Ausrichtung übernehmen';
  $('align-edge').classList.toggle('active',!!a.edge);
  $('mode-hint').textContent=a.edge?(a.edge.length?'Zweiten Punkt auf derselben Wand anklicken':'Ersten Punkt auf einer geraden Wand oder Kante anklicken'):`Ausrichten · ${deg(total)} · Plan am Raster ausrichten`;
  const k=camera.width/Math.max(1,svg.clientWidth),pts=a.edge||[];
  alignLayer.innerHTML=pts.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="${k*6}" fill="#c0392b" stroke="white" stroke-width="${k*2}"/>`).join('')+(pts.length===2?`<line x1="${pts[0].x}" y1="${pts[0].y}" x2="${pts[1].x}" y2="${pts[1].y}" stroke="#c0392b" stroke-width="${k*2}"/>`:'');
}
function endAlign(){aligning=null;cropping=false;setMode('navigate');renderAlign();render();fit();}
$('align-start').onclick=()=>{if(!project||busy||cropping||!requireFinished())return;aligning={start:fineAngle(preparation(project.plan)),delta:0,drag:null,edge:null};cropping=true;selected=null;selectedArea=null;setMode('navigate');$('stage').dataset.mode='align';render();fit();renderAlign();};
$('align-cancel').onclick=endAlign;
$('align-confirm').onclick=()=>{if(!project||!aligning)return;const {delta}=aligning,total=alignTotal();if(!delta){endAlign();return;}
  try{const next=clone(project);alignProject(next,delta);history.push(project);project=next;endAlign();persist();toast(`Plan um ${deg(delta)} gedreht (Ausrichtung jetzt ${deg(total)}). Rückgängig stellt die vorherige Lage wieder her.`);}catch(e){fail(e);}};
$('align-minus').onclick=()=>setAlignTotal(alignTotal()-.1);
$('align-plus').onclick=()=>setAlignTotal(alignTotal()+.1);
$('align-reset').onclick=()=>setAlignTotal(0);
input('align-range').oninput=()=>setAlignTotal(Number(input('align-range').value));
input('align-angle').onchange=()=>{const v=Number(input('align-angle').value.replace(',','.'));if(Number.isFinite(v))setAlignTotal(v);else renderAlign();};
$('align-edge').onclick=()=>{if(!aligning)return;aligning.edge=aligning.edge?null:[];renderAlign();};
/** Mitte des Plans auf dem Bildschirm (Drehpunkt der Vorschau). */
function alignCenter(){const m=svg.getScreenCTM();if(!m||!project)return {x:0,y:0};const p=new DOMPoint(project.plan.width/2,project.plan.height/2).matrixTransform(m);return {x:p.x,y:p.y};}
svg.addEventListener('pointerdown',e=>{
  if(!aligning||!project||e.button>0)return;e.preventDefault();
  if(aligning.edge){
    const pt=point(e);aligning.edge.push(pt);
    if(aligning.edge.length===2){
      const [a,b]=aligning.edge,len=Math.hypot(b.x-a.x,b.y-a.y)/(camera.width/Math.max(1,svg.clientWidth));
      if(len<20){aligning.edge=[a];toast('Die beiden Punkte liegen zu nah beieinander. Bitte weiter auseinander anklicken.',true);renderAlign();return;}
      const theta=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,target=Math.round(theta/90)*90;renderAlign();
      const edge=aligning;setTimeout(()=>{if(aligning===edge){edge.edge=null;setAlignTotal(alignTotal()+target-theta);}},350);
    }else renderAlign();
    return;
  }
  if(aligning.drag)return;svg.setPointerCapture(e.pointerId);const c=alignCenter();aligning.drag={id:e.pointerId,prev:Math.atan2(e.clientY-c.y,e.clientX-c.x)};
},{capture:true});
svg.addEventListener('pointermove',e=>{
  if(!aligning?.drag||aligning.drag.id!==e.pointerId)return;const c=alignCenter();if(Math.hypot(e.clientX-c.x,e.clientY-c.y)<16)return;
  const now=Math.atan2(e.clientY-c.y,e.clientX-c.x);let step=(now-aligning.drag.prev)*180/Math.PI;aligning.drag.prev=now;step=((step+540)%360)-180;
  aligning.delta+=step*(e.shiftKey?.1:1);const t=Math.max(-MAX_ANGLE,Math.min(MAX_ANGLE,aligning.start+aligning.delta));aligning.delta=t-aligning.start;renderAlign();
},{capture:true});
const alignDrop=(e:PointerEvent)=>{if(aligning?.drag?.id===e.pointerId){aligning.drag=null;setAlignTotal(alignTotal());}};
svg.addEventListener('pointerup',alignDrop,{capture:true});svg.addEventListener('pointercancel',alignDrop,{capture:true});
window.addEventListener('keydown',e=>{
  if(!aligning||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){e.preventDefault();if(aligning.edge){aligning.edge=null;renderAlign();}else endAlign();return;}
  const t=e.target;if(t instanceof Element&&t.closest('input,textarea,select'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setAlignTotal(alignTotal()+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1:.1));}
  else if(e.key==='Enter'&&!(t instanceof HTMLButtonElement)){e.preventDefault();$('align-confirm').click();}
});
/* ---------- Entzerren (ab 1.20) ----------
   Schräg fotografierter Plan (Fluchtplan im Treppenhaus): vier Ecken antippen oder ziehen, Lupe zeigt die Ecke vergrößert.
   „Entzerren“ rechnet ein neues gerades Bild; Markierungen und Flächen werden mitgerechnet. Original: Rückgängig bzw. Fotodatei. */
$('stage').insertAdjacentHTML('beforeend',`<div id="warp-actions" hidden><p>Ecken des Plans antippen oder ziehen: <b>1</b> oben links · <b>2</b> oben rechts · <b>3</b> unten rechts · <b>4</b> unten links</p><div class="align-row"><label>Seitenverhältnis<select id="warp-aspect">${(Object.keys(ASPECT_NAMES) as Aspect[]).map(a=>`<option value="${a}">${ASPECT_NAMES[a]}</option>`).join('')}</select></label><span id="warp-info" class="tiny"></span><span class="warp-buttons"><button id="warp-cancel">Abbrechen</button><button id="warp-confirm" class="primary">Entzerren ✓</button></span></div></div><div id="warp-loupe" hidden aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg"><use href="#plan-view"/><path class="cross"/></svg></div>`);
const WARP_ORDER=['oben links','oben rechts','unten rechts','unten links'];
function renderWarp(){
  const on=!!warping&&!!project;$('warp-actions').hidden=!on;$('stage').classList.toggle('warping',on);if(!on){warpLayer.replaceChildren();$('warp-loupe').hidden=true;return;}
  const w=warping!,k=camera.width/Math.max(1,svg.clientWidth),q=w.q,problem=quadProblem(q,project!.plan);
  warpLayer.innerHTML=`<polygon points="${q.map(p=>`${p.x},${p.y}`).join(' ')}" fill="rgba(232,145,45,.08)" stroke="#e8912d" stroke-width="${k*2.5}" stroke-dasharray="${k*10} ${k*6}" pointer-events="none"/>`
    +q.map((p,i)=>`<g data-corner="${i}" style="cursor:move"><circle cx="${p.x}" cy="${p.y}" r="${k*22}" fill="transparent"/><circle cx="${p.x}" cy="${p.y}" r="${k*13}" fill="#fff" stroke="#e8912d" stroke-width="${k*3.5}"/><text x="${p.x}" y="${p.y+k*5}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${k*14}" fill="#c06a12" pointer-events="none">${i+1}</text></g>`).join('');
  const size=targetSize(q,input('warp-aspect').value as Aspect);
  $('warp-info').textContent=problem||`Ergebnis ${size.width.toLocaleString('de-DE')} × ${size.height.toLocaleString('de-DE')} px`;$('warp-info').classList.toggle('error',!!problem);
  $<HTMLButtonElement>('warp-confirm').disabled=!!problem||w.busy;$<HTMLButtonElement>('warp-cancel').disabled=w.busy;
  $('mode-hint').textContent=w.busy?'Entzerren …':`Entzerren · Ecken ${WARP_ORDER.join(', ')} · Enter übernimmt, Esc bricht ab`;
}
function warpLoupe(i:number|null){
  const l=$('warp-loupe');if(!warping||i===null){l.hidden=true;return;}
  const p=warping.q[i],m=svg.getScreenCTM(),stage=$('stage').getBoundingClientRect();if(!m)return;
  const s=new DOMPoint(p.x,p.y).matrixTransform(m),size=150,zoom=3,span=camera.width/Math.max(1,svg.clientWidth)*size/zoom;
  const svgEl=l.querySelector('svg')!;svgEl.setAttribute('viewBox',`${p.x-span/2} ${p.y-span/2} ${span} ${span}`);
  l.querySelector('path')!.setAttribute('d',`M${p.x-span/2} ${p.y}H${p.x+span/2}M${p.x} ${p.y-span/2}V${p.y+span/2}`);l.querySelector('path')!.setAttribute('stroke-width',String(span/150));
  // Lupe neben die Ecke, nicht unter den Finger
  const left=s.x-stage.left+(i===1||i===2?-size-40:40),top=s.y-stage.top+(i>=2?-size-40:40);
  l.style.left=`${Math.max(4,Math.min(stage.width-size-4,left))}px`;l.style.top=`${Math.max(4,Math.min(stage.height-size-4,top))}px`;l.hidden=false;
}
/** Ansicht so, dass der ganze Plan mit Rand unter der Leiste liegt – alle vier Ecken frei greifbar. */
function warpFit(){if(!project)return;const r=svg.getBoundingClientRect(),top=$('warp-actions').offsetHeight+70,availH=Math.max(120,r.height-top-24),W=project.plan.width,H=project.plan.height;
  const k=Math.max(W/(r.width*.9),H/(availH*.9));camera={x:W/2-r.width*k/2,y:-(top*k)-(availH*k-H)/2,width:r.width*k,height:r.height*k};updateCamera();}
function endWarp(){warping=null;cropping=false;setMode('navigate');renderWarp();warpLoupe(null);render();fit();}
$('warp-start').onclick=()=>{if(!project||busy||cropping||!requireFinished())return;warping={q:initialQuad(project.plan),drag:null,busy:false};cropping=true;$('toast').hidden=true;selected=null;selectedArea=null;setMode('navigate');$('stage').dataset.mode='warp';render();renderWarp();warpFit();renderWarp();
  };
$('warp-cancel').onclick=()=>{if(!warping?.busy)endWarp();};
input('warp-aspect').onchange=()=>renderWarp();
$('warp-confirm').onclick=async()=>{
  if(!project||!warping||warping.busy)return;const q=warping.q.map(p=>({...p})) as Quad,problem=quadProblem(q,project.plan);if(problem){toast(problem,true);return;}
  const outside=outsideCount(project,q);if(outside){toast(`${outside} Markierung(en) oder Fläche(n) liegen außerhalb der vier Ecken. Bitte die Ecken so setzen, dass alles darin liegt.`,true);return;}
  const target=project,size=targetSize(q,input('warp-aspect').value as Aspect);warping.busy=true;busy=true;renderWarp();
  try{const image=await warpImage(target.plan,q,size,t=>{$('mode-hint').textContent=t;});
    if(project!==target||!warping)return;
    const next=clone(project),lost=perspectiveProject(next,q,image);history.push(project);project=next;busy=false;endWarp();persist();
    toast(`Plan entzerrt (${size.width.toLocaleString('de-DE')} × ${size.height.toLocaleString('de-DE')} px).${lost.calibration?' Maßstab bitte neu messen (Schritt ① → „Strecke messen“).':''}${lost.north?' Nordrichtung bitte neu setzen.':''} Rückgängig stellt das Foto wieder her.`,lost.calibration);}
  catch(e){fail(e);}finally{busy=false;if(warping){warping.busy=false;renderWarp();}render();}
};
svg.addEventListener('pointerdown',e=>{
  if(!warping||!project||e.button>0||warping.busy)return;const corner=(e.target as Element).closest('[data-corner]');
  e.preventDefault();e.stopPropagation();const pt=point(e);
  // Antippen: nächste Ecke springt an die Stelle (bequem auf dem Tablet); Ziehen an einer Ecke verschiebt sie
  const i=corner?Number(corner.getAttribute('data-corner')):warping.q.reduce((best,p,j)=>Math.hypot(p.x-pt.x,p.y-pt.y)<Math.hypot(warping!.q[best].x-pt.x,warping!.q[best].y-pt.y)?j:best,0);
  if(!corner)warping.q[i]={x:Math.min(project.plan.width,Math.max(0,pt.x)),y:Math.min(project.plan.height,Math.max(0,pt.y))};
  svg.setPointerCapture(e.pointerId);warping.drag={id:e.pointerId,i};renderWarp();warpLoupe(i);
},{capture:true});
svg.addEventListener('pointermove',e=>{
  if(!warping?.drag||warping.drag.id!==e.pointerId||!project)return;e.stopPropagation();const pt=point(e),i=warping.drag.i;
  warping.q[i]={x:Math.min(project.plan.width,Math.max(0,pt.x)),y:Math.min(project.plan.height,Math.max(0,pt.y))};renderWarp();warpLoupe(i);
},{capture:true});
const warpDrop=(e:PointerEvent)=>{if(warping?.drag?.id===e.pointerId){warping.drag=null;warpLoupe(null);renderWarp();}};
svg.addEventListener('pointerup',warpDrop,{capture:true});svg.addEventListener('pointercancel',warpDrop,{capture:true});
window.addEventListener('keydown',e=>{
  if(!warping||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){e.preventDefault();if(!warping.busy)endWarp();return;}
  const t=e.target;if(t instanceof Element&&t.closest('input,textarea,select'))return;
  if(e.key==='Enter'&&!(t instanceof HTMLButtonElement)){e.preventDefault();$('warp-confirm').click();}
});
function fitBelow(panel:string,leiste=false){if(!project)return;const r=svg.getBoundingClientRect(),W=project.plan.width,H=project.plan.height;
  // 2.11.0: unter der schmalen Werkzeugzeile des Zeichnens (oben an der Karte) – nur ihre Höhe zählt, knapper Rand
  if(leiste){const b=$(panel).getBoundingClientRect(),top=Math.max(0,b.bottom-r.top)+10,availH=Math.max(120,r.height-top-12),k=Math.max(W/(r.width*.94),H/availH);
    camera={x:W/2-r.width*k/2,y:-(top*k)-(availH*k-H)/2,width:r.width*k,height:r.height*k};updateCamera();return;}
  const top=$(panel).offsetHeight+70,availH=Math.max(120,r.height-top-24);
  const k=Math.max(W/(r.width*.92),H/(availH*.92));camera={x:W/2-r.width*k/2,y:-(top*k)-(availH*k-H)/2,width:r.width*k,height:r.height*k};updateCamera();}
/** Spalte rechts beim Zeichnen (ab 2.11.0): beim Start auf, der vorherige Zustand (plankit:panel) kommt nach „fertig“ zurück. */
let spalteVorher:boolean|null=null;
function zeichenSpalte(was:'start'|'ende'|'auf'){const offen=document.body.classList.contains('panel-open');
  if(was==='start'){if(spalteVorher===null)spalteVorher=offen;if(!offen)setPanel(true,false);}
  else if(was==='ende'){if(spalteVorher!==null&&spalteVorher!==offen)setPanel(spalteVorher);spalteVorher=null;}
  else if(!offen)setPanel(true,false);}
/* Skizze (ab 1.21): das Zeichen-Werkzeug liegt ab 2.3.0 in zeichnen.ts; hier nur Anlegen und Öffnen. */
zeichner=skizzenEditor({get project(){return project;},get camera(){return camera;},set camera(c){camera=c;},get busy(){return busy;},get cropping(){return cropping;},set cropping(v){cropping=v;},svg,image,layer:sketchLayer,$,input,updateCamera,point,mutate,toast,setMode,render:()=>render(),fit:()=>fit(),fitBelow,requireFinished,clearSelection(){selected=null;selectedArea=null;},ask:(t,x,c,p)=>ask(t,x,c,p),kuerzel:kuerzelListe,zeige:zeigeProbe,spalte:zeichenSpalte,get kameraBreite(){return kameraBreite;}});
const startSketch=()=>zeichner!.start();
$('trace-edit').onclick=()=>zeichner!.nachzeichnen();
async function newSketch(asSheet:boolean){
  if(busy||cropping||!requireFinished())return;const empty=emptySketch();if(quickSketchOn())empty.schematic=true;const plan=sketchPlan(empty);plan.name='Skizze';
  if(asSheet&&project){if(sheetCount(project)>=MAX_SHEETS){toast(`Höchstens ${MAX_SHEETS} Pläne pro Projekt.`,true);return;}mutate(p=>addSheet(p,plan));}
  else{if(!await allowReplace())return;await install(createProject(plan));}
  startSketch();
}
$('welcome-sketch').onclick=()=>void newSketch(false);
$('sheet-sketch').onclick=()=>void newSketch(true);
$('sketch-edit').onclick=startSketch;
// „✎ Skizze“ in der Werkzeugleiste, immer erreichbar: ohne Plan eine neue Skizze, sonst eine Skizze als weiteren Plan
// (auf einer Skizze übernimmt „✎ Skizze“ aus „Plan vorbereiten“ das Bearbeiten).
$('sketch-tb').onclick=()=>{if(!project)void newSketch(false);else if(project.plan.sketch)startSketch();else void newSketch(true);};
function render(){renderAlt();renderTraceView();zeichner?.nachRender();pk?.nachRender();}
function renderAlt(){
  if(project&&!showResults&&!resultsManual&&!busy&&hasValues(project)){showResults=true;if(resultsVorbereiten(project))queueMicrotask(()=>persist(false));}
  const p=project;labUI?.render(p);resultkitHinweisZeigen();stornoHinweisZeigen(); $('welcome').hidden=!!p;ladeKnopf(!!p);
  if(p&&(p.markers.length||p.plan.sketch))cropOffer=false;$('crop-offer').hidden=!(cropOffer&&p&&!cropping&&!busy);   // Angebot verschwindet mit der ersten Markierung
 $('mode-hint').hidden=!p;if(!p){renderSheets();renderResults();updateSizeUI();updateLabelUI();updateTrialUI();updateRaumbuchUI();updateScaleUI();}
  ['save-project','export','export-open','next','report','date'].forEach(id=>($<HTMLButtonElement>(id).disabled=!p));
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.disabled=!p&&b.dataset.mode!=='navigate');
  $<HTMLButtonElement>('undo').disabled=!history.past.length;$<HTMLButtonElement>('redo').disabled=!history.future.length;
  $('preparation').hidden=!p;
  ['rotate-left','rotate-right','crop-start','align-start','warp-start'].forEach(id=>$<HTMLButtonElement>(id).disabled=busy||cropping||!p||!!p.plan.sketch);   // Skizzen werden über „Skizze“ bearbeitet
  // Nachzeichnung (ab 2.3.0): Ausrichten und Entzerren sind gesperrt, solange es sie gibt – Drehen um 90° und Zuschneiden nehmen sie mit
  for(const id of ['align-start','warp-start']){const b=$<HTMLButtonElement>(id),zu=!!p?.plan.trace;if(zu)b.disabled=true;b.title=zu?LOCK_TRACE:'';}
  {const b=$<HTMLButtonElement>('trace-edit');b.hidden=!p||!!p.plan.sketch;b.disabled=busy||cropping;const st=traceStand(p?.plan),z=$('trace-status');z.hidden=!st.text;z.textContent=st.text;z.classList.toggle('offen',st.offen);}
  $('sketch-edit').hidden=!p?.plan.sketch;$<HTMLButtonElement>('sketch-edit').disabled=busy||cropping;
  {const b=$<HTMLButtonElement>('sketch-tb');b.hidden=!!p?.plan.sketch;b.disabled=busy||cropping;b.title=!p?'Kein Plan vorhanden? Skizze zeichnen: Räume mit Maßen, Türen und Fenster':'Skizze als weiteren Plan zeichnen (z. B. ein Geschoss ohne Grundriss)';}
  ['load','open-project','save-project'].forEach(id=>$<HTMLButtonElement>(id).disabled=busy||(cropping&&!(id==='save-project'&&zeichner?.aktiv&&!zeichner.zieht))||(id==='save-project'&&!p));   // Skizze: jeder Schritt ist schon übernommen, Speichern bleibt möglich
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.disabled=cropping||(!p&&b.dataset.mode!=='navigate'));
  $<HTMLButtonElement>('undo').disabled=!undoable()||!!draftPoints.length||!history.past.length;$<HTMLButtonElement>('redo').disabled=!undoable()||!!draftPoints.length||!history.future.length;
  $<HTMLButtonElement>('export').disabled=$<HTMLButtonElement>('export-open').disabled=busy||cropping||!p;
  if(!p)return;
  ['rotate-left','rotate-right','crop-start','align-start','warp-start','save-project','export','export-open','open-project','load'].forEach(id=>{if(draftPoints.length)$<HTMLButtonElement>(id).disabled=true;});
  $('area-list').innerHTML=(p.areas||[]).map(a=>`<button class="area-row ${a.id===selectedArea?'selected':''}" data-area-select="${a.id}"><span style="background:${a.color}">${escape(a.label)}</span><span>${escape(a.name)}</span></button>`).join('')||'<p class="tiny">Noch keine Flächen gesetzt.</p>';
  const a=selectedPolygon();$('area-inspector').hidden=!a;if(a){input('area-label').value=a.label;input('area-name').value=a.name;input('area-color').value=a.color;input('area-opacity').value=String(Math.round(a.opacity*100));$('area-opacity-value').textContent=`${Math.round(a.opacity*100)} %`;}
  const source=preparation(p.plan);image.setAttribute('href',p.plan.data);image.setAttribute('width',String(source.sourceWidth));image.setAttribute('height',String(source.sourceHeight));image.setAttribute('transform',`matrix(${planMatrix(p.plan).join(' ')})`);clipRect.setAttribute('width',String(p.plan.width));clipRect.setAttribute('height',String(p.plan.height));planBack.setAttribute('width',String(p.plan.width));planBack.setAttribute('height',String(p.plan.height));planBack.style.display=fineAngle(source)||aligning?'':'none';
  $('file-type').textContent=p.plan.vector?'SVG · VEKTOR':'RASTERBILD';$('plan-name').textContent=p.plan.name;$('canvas-name').textContent=p.plan.name.replace(/\.[^.]+$/,'');$('source-info').textContent=`${Math.round(p.plan.width)} × ${Math.round(p.plan.height)} · ${p.plan.vector?'Vektorgrundlage':'Rastergrundlage'}`;
  if(p.plan.pdf){$('file-type').textContent=`PDF · SEITE ${p.plan.pdf.page}`;$('source-info').textContent=`${Math.round(p.plan.width)} × ${Math.round(p.plan.height)} · PDF-Seite ${p.plan.pdf.page}/${p.plan.pdf.totalPages}`;}
  input('next').value=String(p.nextSample);input('report').value=p.report;input('date').value=p.date;
  $('count').textContent=String(p.markers.length);
  $('marker-list').innerHTML=DOMPurify.sanitize(p.markers.length?p.markers.map(m=>`<div class="marker-item"><button class="marker-row ${m.id===selected?'selected':''}" data-select="${m.id}"><span class="marker-badge ${m.kind} ${m.kind==='sample'?shapeOf(m):''}">${escape(m.label)}</span><span>${m.kind==='sample'?(typeOf(m)?`Probenahmestelle · ${escape(typeOf(m))}`:'Probenahmestelle'):'Brandherd'}${showResults&&p.results&&valueOf(m,p.results.parameter)?`<small>${escape(shortParameter(valueOf(m,p.results.parameter)!.p))}: ${escape(valueOf(m,p.results.parameter)!.r)} ${escape(valueOf(m,p.results.parameter)!.u)}</small>`:m.note?`<small>${escape(m.note)}</small>`:''}</span><span class="row-arrow">›</span></button><button class="row-del" data-del="${m.id}" title="${escape(m.label)} löschen (Punkt wird aus dem Plan entfernt)" aria-label="${escape(m.label)} löschen">✕</button></div>`).join(''):'<p class="muted empty-list">Noch keine Markierungen gesetzt.</p>');
  const m=selectedMarker();$('inspector').hidden=!m;if(m){input('label').value=m.label;input('note').value=m.note;$('shape-row').hidden=m.kind!=='sample';$<HTMLSelectElement>('shape').value=shapeOf(m);$('surface-row').hidden=m.kind!=='sample';$<HTMLSelectElement>('surface').value=m.surface||'';{const q=partner(p.markers,m),k=q?undefined:kandidat(p.markers,m);$('paar-row').hidden=!q&&!k;$('paar-text').textContent=q?`Zusammen mit ${q.label} (gleiche Stelle)`:k?`${k.label} hat dieselbe Bezeichnung`:'';$('paar').textContent=q?'Trennen':k?`Mit ${k.label} zusammenlegen`:'';}$('raum-row').hidden=false;if(document.activeElement!==input('raum'))input('raum').value=m.raum||'';}markerTermin(m);let labFields=document.getElementById('marker-lab');if(!labFields){labFields=document.createElement('p');labFields.id='marker-lab';labFields.className='lab-fields';$('inspector').append(labFields);}labFields.textContent=m?.lab?['Referenz: '+m.lab.ref,'Probenart: '+(m.lab.art||'—'),'Labor-Nr.: '+(m.lab.labNr||'—'),'Probenahme: '+(m.lab.datum?datumLang(m.lab.datum):'—'),'Bericht: '+(m.lab.bericht||'—')].join(' · '):'';
  renderMarkers();dimensions();renderSheets();renderResults();updateSizeUI();updateLabelUI();updateTrialUI();updateRaumbuchUI();updateScaleUI();terminRender();
}
/** 2.7.0: Termin-Wahl in ② und ③, Satz „Ausgabe für den Ortstermin am …“ für die gerade eingestellte Ausgabe. */
function terminRender(){
  const p=project;
  {const namen=p&&p.sheets&&p.sheets.length>1?p.sheets.map(x=>x.name).filter(n=>planNameProblem(n)):[],text=namen.length?`⚠ ${namen.map(n=>`Plan „${n}“`).join(', ')} bitte umbenennen – BerichtKit und die Projektzentrale lesen den Namen sonst als Ortstermin bzw. Ergebniskarte (Plan antippen › Name).`:'';
   for(const id of ['plan-name-warnung','plan-name-warnung-3']){const e=document.getElementById(id);if(e){e.hidden=!text;if(e.textContent!==text)e.textContent=text;}}}
  if(!p){terminUI.render(null);return;}
  const anlage=exportFormat()==='anlage',all=!anlage&&sheetCount(p)>1&&input('scope').value==='all',bl=anlage||all?terminUI.blaetter(terminUI.ansicht(p)):{drin:[p.active??0],weg:[]};
  const alle=Array.from({length:sheetCount(p)},(_,i)=>i);
  terminUI.render({blaetter:bl.drin,fehlendIn:anlage||all?alle:bl.drin,offen:anlage,was:anlage?'der Anlage Probenahme':all?'den Plänen':'diesem Plan',zusatz:all||anlage?ohneProbeText(bl.weg).trim():''});
}
async function install(p:Project,fromFolder=false,transition?:()=>void){await preserveUnsavedProject();transition?.();zeichner?.abbrechen();/* 2.11.0: ein offenes Zeichnen endet – die Arbeitskopie gehört zum alten Projekt */if(folder&&!fromFolder){folderDirty=true;if(!p.report)p.report=folder.name.slice(0,100);}labUI?.reset();rueckMeldungWeg();if(!folder)stornoStand=null;project=p;resultsManual=false;showResults=false;showTrace=false;selected=null;selectedArea=null;draftPoints=[];history.clear();cropping=false;cropRect=null;aligning=null;renderAlign();setMode('navigate');pk?.geladen(p);render();fit();persist(!fromFolder);$('export-result').hidden=true;anlagenBald();}
function saveProject(){if(project&&requireFinished()&&folder){void saveToFolder(true);return;}if(project&&requireFinished())void download(new Blob([JSON.stringify(project)],{type:'application/json'}),`${project.report||'Probenplan'}.probenplan`);}
/** Vor dem Ersetzen des Plans im Projektordner: dauerhafte Kopie der bisherigen Fassung („(Kopie vor dem Ersetzen …)“) –
 *  die automatische Bereinigung entfernt nur „(vorher …)“- und „(Speicherkandidat …)“-Kopien, diese nie. */
const ERSETZEN_KOPIE='Kopie vor dem Ersetzen';
async function allowReplace(art:'plan'|'projekt'='plan'){if(!project)return true;const ok=await confirmReplace(art);if(!ok||!folder||!project)return ok;
 try{await writeProjectCopy(folder,ERSETZEN_KOPIE,JSON.stringify(clone(project)));return true;}
 catch(e){toast(`Der Plan wurde nicht ersetzt: Die Kopie der bisherigen Fassung konnte nicht angelegt werden (${e instanceof Error?e.message:'unbekannter Fehler'}).`,true);return false;}}
function confirmReplace(art:'plan'|'projekt'='plan'){return new Promise<boolean>(resolve=>{const d=$<HTMLDialogElement>('replace-dialog');const text=d.querySelector('p')!;text.dataset.plain??=text.textContent||'';text.textContent=folder?`Der neue Plan ersetzt den Probenplan dieses Projekts – mit allen Markierungen und Flächen. Die bisherige Fassung bleibt in „${PLAENE}“ als „(${ERSETZEN_KOPIE} …)“ erhalten und wird nie automatisch gelöscht. Für ein weiteres Geschoss nimm in Schritt ① „＋ Weiteren Plan (Geschoss) …“.`:art==='projekt'?'Das Projekt aus dem Ordner ersetzt den Plan, der gerade offen ist – mit allen Markierungen und Flächen. Der offene Plan liegt in keinem Projektordner, sondern nur in diesem Browser. Willst du ihn behalten, sichere ihn vorher als Datei.':text.dataset.plain;{const plaene=project?[project.plan,...otherSheets(project).map(x=>x.plan)]:[];if(plaene.some(x=>!traceLeer(x?.trace)))text.textContent+=plaene.some(x=>x?.trace?.objects?.length)?' Auch die Nachzeichnung (Räume und Objekte über dem Plan) gehört zum bisherigen Plan und ist danach nicht mehr da – mit allen Objekten.':' Auch die Nachzeichnung (Räume über dem Plan) gehört zum bisherigen Plan und ist danach nicht mehr da.';}$('replace-save').hidden=!!folder;const finish=(ok:boolean)=>{d.close();resolve(ok);};$('replace-cancel').onclick=()=>finish(false);$('replace-yes').onclick=()=>finish(true);$('replace-save').onclick=()=>{saveProject();finish(true);};d.oncancel=()=>resolve(false);d.showModal();});}
async function choose(items:Candidate[]):Promise<Candidate|null>{if(items.length===1)return items[0];return new Promise(resolve=>{const d=$<HTMLDialogElement>('choose-dialog');$('choices').replaceChildren();items.forEach((item,i)=>{const b=document.createElement('button');b.className='choice';b.textContent=`${/\.svg$/i.test(item.name)?'◇ SVG · empfohlen':'▧ Bild'} — ${item.name}`;b.onclick=()=>{d.close();resolve(item);};$('choices').append(b);if(i===0)b.autofocus=true;});d.onclose=()=>resolve(null);d.showModal();});}
async function choosePDF(pdf:LocalPDF):Promise<number|'all'|null>{
  if(pdf.pages===1)return 1;
  return new Promise(resolve=>{
    const d=$<HTMLDialogElement>('pdf-dialog');let number=0,closed=false,revision=0,queue:Promise<void>=Promise.resolve();
    $('pdf-name').textContent=pdf.name;$('pdf-count').textContent=`von ${pdf.pages}`;input('pdf-page').max=String(pdf.pages);
    const show=(n:number)=>{n=Math.max(1,Math.min(pdf.pages,n));input('pdf-page').value=String(n);if(n===number)return;number=n;$<HTMLButtonElement>('pdf-prev').disabled=number===1;$<HTMLButtonElement>('pdf-next').disabled=number===pdf.pages;$<HTMLButtonElement>('pdf-use').disabled=true;$('pdf-status').hidden=false;$('pdf-status').textContent='Vorschau wird geladen …';const current=++revision,page=number;
      queue=queue.catch(()=>{}).then(async()=>{if(closed||current!==revision)return;try{const data=await pdf.preview(page);if(closed||current!==revision)return;$<HTMLImageElement>('pdf-preview').src=data;$('pdf-status').hidden=true;$<HTMLButtonElement>('pdf-use').disabled=false;}catch(e){if(current===revision)$('pdf-status').textContent=e instanceof Error?e.message:'Vorschau konnte nicht geladen werden.';}});
    };
    const finish=(value:number|'all'|null)=>{if(closed)return;closed=true;d.close();void queue.finally(()=>{ $<HTMLImageElement>('pdf-preview').removeAttribute('src');resolve(value);});};
    $('pdf-prev').onclick=()=>show(number-1);$('pdf-next').onclick=()=>show(number+1);input('pdf-page').onchange=()=>{const n=Number(input('pdf-page').value);show(Number.isInteger(n)?n:number);};$('pdf-use').onclick=()=>finish(number);$('pdf-all').hidden=pdf.pages>MAX_PDF_PAGES;$('pdf-all').textContent=`Alle ${pdf.pages} Seiten als einzelne Pläne`;$('pdf-all').onclick=()=>finish('all');$('pdf-cancel').onclick=()=>finish(null);d.querySelector<HTMLButtonElement>('.close')!.onclick=e=>{e.preventDefault();finish(null);};d.oncancel=e=>{e.preventDefault();finish(null);};d.showModal();show(1);
  });
}
const MAX_PDF_PAGES=20;
async function importFile(file:File,isProject=false,asSheet=false){if(busy||cropping||!requireFinished())return;if(asSheet&&project&&sheetCount(project)>=MAX_SHEETS){toast(`Höchstens ${MAX_SHEETS} Pläne pro Projekt.`,true);return;}busy=true;$('import-status').hidden=false;$('import-status').textContent=/\.pdf$/i.test(file.name)?'PDF wird lokal verarbeitet …':'Plan wird geladen …';render();let pdf:LocalPDF|null=null;
  try{if(file.size>85*1024*1024)throw Error('Die Datei ist zu groß. Bitte eine kleinere Datei verwenden.');let plans:{plan:Plan;name?:string}[]=[];let next:Project|null=null;
    if(isProject){try{next=await validateProject(JSON.parse(await file.text()));}catch(e){if(e instanceof SyntaxError)throw Error('Die Projektdatei enthält keine gültigen Projektdaten.');throw e;}}
    else if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){if(file.size>60*1024*1024)throw Error('Die PDF ist zu groß (maximal 60 MB). Bitte nur die benötigten Seiten als eigene PDF speichern.');const {openPDF}=await import('./pdf');pdf=await openPDF(file.name,new Uint8Array(await file.arrayBuffer()));const page=await choosePDF(pdf);if(page===null)return;
      const pages=page==='all'?Array.from({length:pdf.pages},(_,i)=>i+1):[page];
      if(asSheet&&project&&sheetCount(project)+pages.length>MAX_SHEETS)throw Error(`Höchstens ${MAX_SHEETS} Pläne pro Projekt.`);
      for(const n of pages){$('import-status').textContent=pages.length>1?`Seite ${n} von ${pages.length} wird in hoher Auflösung gerendert …`:`Seite ${n} wird in hoher Auflösung gerendert …`;plans.push({plan:await pdf.plan(n),...(pages.length>1?{name:`Seite ${n}`}:{})});}}
    else{const c=await choose(await candidates(file));if(!c)return;plans=[{plan:await readPlan(c.name,c.bytes)}];}
    if(asSheet&&project){mutate(p=>{for(const item of plans)addSheet(p,item.plan,item.name);});selected=null;selectedArea=null;cropOffer=plans.length===1;labUI?.render(project);render();fit();
      toast(plans.length>1?`${plans.length} Pläne hinzugefügt. Doppelklick auf einen Plan in der Planliste (Schritt ①) benennt ihn um.`:`Plan „${floorName(project)}“ hinzugefügt. Doppelklick in der Planliste benennt ihn um.`);return;}
    if(!next){next=createProject(plans[0].plan);if(plans.length>1){for(const item of plans.slice(1))addSheet(next,item.plan,item.name);renameSheet(next,0,plans[0].name||'Seite 1');switchSheet(next,0);}}
    if(!await allowReplace())return;await install(next);cropOffer=!isProject&&sheetCount(next)===1;render();toast(sheetCount(next)>1&&!isProject?`${sheetCount(next)} Pläne angelegt. Oben rechts zwischen den Plänen wechseln.`:next.plan.pdf?`PDF-Seite ${next.plan.pdf.page} geladen (${next.plan.width} × ${next.plan.height} px). Bei Bedarf drehen oder zuschneiden.`:'Plan geladen. Bei Bedarf drehen oder zuschneiden.');
  }catch(e){fail(e);}finally{if(pdf)await pdf.close().catch(()=>{});busy=false;$('import-status').hidden=true;render();}}
/** Der Knopf oben ersetzt den ganzen Plan (mit Markierungen und Flächen). Ein weiteres Geschoss legt „＋ Plan“ unter dem Plan an. */
function ladeKnopf(hatPlan:boolean){const b=$('load'),t=hatPlan?'Diesen Plan ersetzen …':'Grundriss auswählen …';if(b.textContent!==t)b.textContent=t;b.title=hatPlan?'Ersetzt den ganzen Probenplan samt Markierungen und Flächen durch einen neuen Grundriss. Für ein weiteres Geschoss nimm „＋ Weiteren Plan (Geschoss) …“.':'Grundriss laden: PDF, Polycam-ZIP, SVG, PNG oder JPG';}
$('load').onclick=$('welcome-load').onclick=()=>input('file').click();
input('file').onchange=()=>{const f=input('file').files?.[0];if(f)void importFile(f);input('file').value='';};
$('open-project').onclick=()=>input('project-file').click();input('project-file').onchange=()=>{const f=input('project-file').files?.[0];if(f)void importFile(f,true);input('project-file').value='';};
$('save-project').onclick=saveProject;
document.querySelectorAll<HTMLElement>('[data-mode]').forEach(b=>b.onclick=()=>{if(b.dataset.mode!.startsWith('area-'))selected=null;else selectedArea=null;setMode(b.dataset.mode!);render();});
$('area-list').onclick=e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-area-select]');if(b){selectedArea=b.dataset.areaSelect!;selected=null;setMode('area-edit');render();}};
$('area-last').onclick=()=>{draftPoints.pop();render();};
$('area-cancel').onclick=()=>{draftPoints=[];setMode('navigate');render();};
input('draft-color').onchange=renderAreas;
input('draft-opacity').oninput=()=>{$('draft-opacity-value').textContent=`${input('draft-opacity').value} %`;renderAreas();};
$('area-finish').onclick=()=>{if(!project)return;const error=polygonError(draftPoints,project.plan);if(error){toast(error,true);return;}input('new-area-name').value=palette(input('draft-color').value).suggestion;$<HTMLDialogElement>('area-dialog').showModal();};
$('area-dialog-cancel').onclick=()=>$<HTMLDialogElement>('area-dialog').close();
$('area-dialog-save').onclick=()=>{if(!project)return;try{const next=clone(project),a=addArea(next,draftPoints,input('draft-color').value,Number(input('draft-opacity').value)/100,input('new-area-name').value);history.push(project);project=next;draftPoints=[];selected=null;selectedArea=a.id;$<HTMLDialogElement>('area-dialog').close();setMode('area-edit');changed();}catch(e){fail(e);}};
input('area-label').onchange=()=>{const a=selectedPolygon(),value=input('area-label').value.trim();if(!a||!project)return;if(!validLabel(project,value,a.id)){toast('Kennung ungültig oder bereits vergeben.',true);render();return;}mutate(()=>a.label=value);};
input('area-name').onchange=()=>{const a=selectedPolygon(),name=cleanName(input('area-name').value);if(!a)return;if(!name){toast('Bitte eine Bezeichnung eingeben.',true);render();return;}mutate(()=>a.name=name);};
input('area-color').onchange=()=>{const a=selectedPolygon();if(a)mutate(()=>a.color=input('area-color').value);};
input('area-opacity').oninput=()=>{$('area-opacity-value').textContent=`${input('area-opacity').value} %`;};
input('area-opacity').onchange=()=>{const a=selectedPolygon();if(a)mutate(()=>a.opacity=Number(input('area-opacity').value)/100);};
$('area-delete').onclick=()=>{if(selectedArea)mutate(p=>{p.areas=p.areas?.filter(a=>a.id!==selectedArea);selectedArea=null;});};
$('marker-list').onclick=e=>{const del=(e.target as HTMLElement).closest<HTMLElement>('[data-del]');if(del){const id=del.dataset.del!,m=project?.markers.find(x=>x.id===id);if(m&&!busy&&!cropping)mutate(p=>{p.markers=p.markers.filter(x=>x.id!==id);if(selected===id)selected=null;});if(m)toast(`${m.label} gelöscht – rückgängig mit Strg+Z.`);return;}const b=(e.target as HTMLElement).closest<HTMLElement>('[data-select]');if(b){selectedArea=null;selected=b.dataset.select!;setMode('edit');render();}};
input('next').onchange=()=>{const n=Number(input('next').value);if(!Number.isSafeInteger(n)||n<1||n>=1e9){toast('Bitte eine ganze Startnummer zwischen 1 und 999999999 eingeben.',true);render();return;}mutate(p=>p.nextSample=n);};
input('label').onchange=()=>{const m=selectedMarker();if(!m||!project)return;const label=input('label').value.trim();if(!validLabel(project,label,m.id)){toast('Kennung bereits vergeben oder ungültig. Bitte 1–16 Zeichen (Buchstaben, Zahlen, Leerzeichen, Punkt, _ oder -) verwenden.',true);render();return;}mutate(()=>m.label=label);};
input('note').onchange=()=>{const m=selectedMarker();if(m)mutate(()=>m.note=input('note').value);};
/** Räume des Projekts als Vorschlag (gleiche Schreibweise = gleicher Raum im Raumbuch). */
function raumVorschlaege(){if(!project)return;const seen=new Set<string>(),out:string[]=[];for(const r of [...allMarkers(project),...(project.pending||[])]){const v=(r.raum||'').trim();if(v&&!seen.has(v)){seen.add(v);out.push(v);}}
  $('raum-list').replaceChildren(...out.sort((a,b)=>a.localeCompare(b,'de',{numeric:true})).map(v=>{const o=document.createElement('option');o.value=v;return o;}));}
input('raum').addEventListener('focus',raumVorschlaege);
/** 2.13.0: Ortstermin einer von Hand gesetzten Probe in der Probenkarte (nur bei mehreren Ortsterminen). */
function markerTermin(m:Marker|null|undefined){const row=$('termin-row'),sel=$<HTMLSelectElement>('marker-termin'),an=!!m&&m.kind==='sample'&&!m.lab&&terminUI.aktiv();row.hidden=!an;if(!an||!m)return;
  const t=terminUI.tage(),opts:[string,string][]=[['','– ohne Ortstermin –'],...t.map(x=>[x.datum,tagName(x,true)] as [string,string])];
  if(m.datum&&!t.some(x=>x.datum===m.datum))opts.push([m.datum,`${datumLang(m.datum)} – kein Ortstermin`]);
  const sig=JSON.stringify(opts);if(sel.dataset.sig!==sig){sel.replaceChildren(...opts.map(([v,n])=>new Option(n,v)));sel.dataset.sig=sig;}
  if(sel.value!==(m.datum||''))sel.value=m.datum||'';}
$<HTMLSelectElement>('marker-termin').onchange=()=>{const m=selectedMarker(),v=$<HTMLSelectElement>('marker-termin').value;if(m&&m.kind==='sample'&&!m.lab&&(m.datum||'')!==v)mutate(()=>{if(v)m.datum=v;else delete m.datum;});};
input('raum').onchange=()=>{const m=selectedMarker(),v=input('raum').value.trim().slice(0,MAX_RAUM);if(m&&(m.raum||'')!==v)mutate(()=>{if(v)m.raum=v;else delete m.raum;delete m.raumSkizze;});};   // von Hand: gilt, Skizze ändert ihn nicht mehr
$<HTMLSelectElement>('surface').onchange=()=>{const m=selectedMarker(),v=$<HTMLSelectElement>('surface').value as Surface|'';if(m&&m.kind==='sample')mutate(()=>{if(v&&SURFACES.includes(v))m.surface=v;else delete m.surface;});};
$<HTMLSelectElement>('shape').onchange=()=>{const m=selectedMarker(),v=$<HTMLSelectElement>('shape').value as Shape;if(m&&m.kind==='sample'&&SHAPES.includes(v))mutate(()=>{if(v==='circle'&&!typeFromArt(m.lab?.art))delete m.shape;else m.shape=v;});};
for(const id of ['report','date'] as const)input(id).onchange=()=>mutate(p=>{const v=input(id).value;if(id==='report'||!v||/^\d{4}-/.test(v))p[id]=v;});   // Jahr mit fünf Ziffern: die Projektdatei ließe sich nicht mehr öffnen
$('delete').onclick=()=>{if(selected)delMarker(selected);};
$('offset').onclick=()=>{const m=selectedMarker();if(m)mutate(p=>{m.lx=m.x+markerSize(p)*3;m.ly=m.y-markerSize(p)*3;angleichen(p.markers,m);});};
$('recenter').onclick=()=>{const m=selectedMarker();if(m)mutate(p=>{m.lx=m.x;m.ly=m.y;angleichen(p.markers,m);});};
/** Doppelschild (2.15.0): lösen bzw. zwei gesetzte Punkte zusammenlegen – der gewählte Punkt behält beim Zusammenlegen seine Stelle. */
$('paar').onclick=()=>{const m=selectedMarker();if(!m||!project||m.kind!=='sample')return;const q=partner(project.markers,m);
  if(q){mutate(p=>{trennen(p.markers,m,markerSize(p)*4,p.plan.width);});toast(`${m.label} und ${q.label} sind getrennt – ${m.label} mit „Punkte verschieben“ an die richtige Stelle ziehen. Rückgängig mit Strg+Z.`);return;}
  const k=kandidat(project.markers,m);if(k){mutate(p=>{verbinden(p.markers,m,k);});toast(`${k.label} liegt jetzt am Punkt ${m.label}. Rückgängig mit Strg+Z.`);}};
function restored(old:Project['plan'],floor:number|undefined){if(!project)return;changed();if(old.data!==project.plan.data||old.width!==project.plan.width||old.height!==project.plan.height||floor!==project.active)fit();}
function undoable(){return !cropping||(!!zeichner?.aktiv&&!zeichner.zieht);}
/** Rückgängig während der Skizze: Arbeitskopie neu aus dem Projekt; ohne Skizze (z. B. Plan entfernt) endet der Skizzenmodus. */
function undo(){if(project&&undoable()&&requireFinished()){const vorher=project,old=project.plan,floor=project.active;project=history.undo(project);labUI?.nachUndo(vorher,project);restored(old,floor);zeichner?.resync();}}function redo(){if(project&&undoable()&&requireFinished()){const vorher=project,old=project.plan,floor=project.active;project=history.redo(project);labUI?.nachRedo(vorher,project);restored(old,floor);zeichner?.resync();}}
$('undo').onclick=undo;$('redo').onclick=redo;
window.addEventListener('keydown',e=>{
  const editing=(target:EventTarget|null)=>target instanceof Element&&(!!target.closest('input,textarea,select,dialog,[role="dialog"],[role="textbox"]')||(target instanceof HTMLElement&&target.isContentEditable));
  if(e.defaultPrevented||e.isComposing||editing(e.target)||editing(document.activeElement)||document.querySelector('dialog:modal,[role="dialog"][aria-modal="true"]'))return;
  if(e.key==='Escape'&&mode==='measure'){e.preventDefault();setMode('navigate');toast('Messen abgebrochen.');return;}
  if(e.key==='Escape'&&mode==='lab-place'&&labUI?.weiterAktiv()){e.preventDefault();labUI.fertig();return;}   // Weiter-Platzieren beenden
  if(e.key==='Escape'&&(selected||selectedArea)){e.preventDefault();selected=null;selectedArea=null;render();return;}
  if(e.key==='Escape'&&pk?.aktuell==='2'&&['sample','fire','edit','lab-place'].includes(mode)){e.preventDefault();pk.pause();return;}   // 2.0: Esc = Pause (wie V und der Knopf „Pause“)
  if((e.key==='<'||e.key==='>')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&project&&!cropping){e.preventDefault();setMarkerScale(stepMarkerScale(markerScale(project),e.key==='>'?1:-1));toast(`Punktgröße ${Math.round(markerScale(project)*100)} %`);return;}
  if((e.key==='Delete'||e.key==='Backspace')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    // Backspace must not navigate away from the plan, even without a selection.
    e.preventDefault();
    if(busy||cropping)return;
    const button=selectedMarker()?$('delete'):selectedPolygon()?$('area-delete'):null;
    if(button)button.click();
    return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}
});
$('zoom-in').onclick=()=>zoom(.8);$('zoom-out').onclick=()=>zoom(1.25);$('fit').onclick=fit;
// 2.19.0: Das Mausrad ändert keine Zahlenfelder mehr (VdS-Referenzwert, „Nächste Probe“, Winkel) – der Browser zählt nur im Feld mit Cursor, also Cursor heraus; die Spalte scrollt normal weiter.
document.addEventListener('wheel',e=>{const f=e.target;if(f instanceof HTMLInputElement&&f.type==='number'&&f===document.activeElement)f.blur();},{capture:true,passive:true});
svg.addEventListener('wheel',e=>{if(!project)return;e.preventDefault();if(cropDrag)return;zoom(Math.exp(e.deltaY*.0015),point(e));},{passive:false});
const pointers=new Map<number,{clientX:number;clientY:number}>();
type Drag={punkt?:string;id:number;start:{x:number;y:number};screen:{x:number;y:number};camera:typeof camera;marker?:Marker;part?:string;original?:Marker;before?:Project;area?:Area;areaOriginal?:Area;vertex?:number;pan:boolean;threshold:number;moved:boolean};
let drag:Drag|null=null,pinch:{distance:number;camera:typeof camera;anchor:{x:number;y:number}}|null=null;
svg.addEventListener('pointerdown',e=>{if(!project||cropping||e.button>0)return;svg.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY});if(pointers.size===2){if(drag?.before&&drag.original&&drag.marker){Object.assign(drag.marker,drag.original);angleichen(project.markers,drag.marker);}if(drag?.area&&drag.areaOriginal)Object.assign(drag.area,drag.areaOriginal);drag=null;const [a,b]=[...pointers.values()];pinch={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),camera:{...camera},anchor:point({clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2})};renderMarkers();return;}
  const target=e.target as Element,m=project.markers.find(m=>m.id===target.closest('[data-id]')?.getAttribute('data-id'));
  if(m&&['sample','fire','edit','lab-place'].includes(mode)){selected=m.id;render();reveal('inspector');}   // 2.0: auch beim Setzen – ein Tipp auf einen Punkt wählt ihn aus
  const placing=mode==='sample'||mode==='fire'||mode==='lab-place'||mode==='measure';
  // Only free-space gestures in placement tools pan; editor gestures stay unchanged.
  drag={punkt:m?.id,id:e.pointerId,start:point(e),screen:{x:e.clientX,y:e.clientY},camera:{...camera},pan:mode==='navigate'||(placing&&!m),threshold:placing&&!m?(e.pointerType==='touch'?8:6):4,moved:false};
  if(mode==='area-edit'){const a=project.areas?.find(a=>a.id===target.closest('[data-area]')?.getAttribute('data-area'));if(a){selected=null;selectedArea=a.id;reveal('area-inspector');drag.area=a;drag.areaOriginal=clone(a);drag.before=clone(project);const vertex=target.closest('[data-vertex]')?.getAttribute('data-vertex');if(vertex!==null&&vertex!==undefined)drag.vertex=Number(vertex);render();}}
  if(m&&mode==='edit'){drag.marker=m;drag.original=clone(m);drag.before=clone(project);drag.part=target.closest('[data-drag]')?.getAttribute('data-drag')||'point';
    // Automatisch versetztes Schild: Ziehen beginnt an der angezeigten Stelle und legt es danach fest (wie von Hand versetzt).
    const s=shown.get(m.id);if(drag.part==='label'&&s?.auto){drag.original.lx=s.doppel?.mx??s.lx;drag.original.ly=s.doppel?.my??s.ly;}}
});
svg.addEventListener('pointermove',e=>{if(!project||!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY});if(pinch&&pointers.size===2){const [a,b]=[...pointers.values()],distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),rect=svg.getBoundingClientRect();const width=Math.min(fitWidth*4,Math.max(fitWidth/20,pinch.camera.width*pinch.distance/Math.max(1,distance)));const height=width*rect.height/rect.width;camera={width,height,x:pinch.anchor.x-((a.clientX+b.clientX)/2-rect.left)/rect.width*width,y:pinch.anchor.y-((a.clientY+b.clientY)/2-rect.top)/rect.height*height};updateCamera();return;}
  if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.screen.x,dy=e.clientY-drag.screen.y;if(Math.hypot(dx,dy)>drag.threshold)drag.moved=true;if(!drag.moved)return;
  if(drag.pan){const rect=svg.getBoundingClientRect();camera={...drag.camera,x:drag.camera.x-dx/rect.width*drag.camera.width,y:drag.camera.y-dy/rect.height*drag.camera.height};updateCamera();}
  else if(drag.area&&drag.areaOriginal){const pos=point(e),o=drag.areaOriginal,clamp=(v:number,max:number)=>Math.min(max,Math.max(0,v));
    if(drag.vertex!==undefined){drag.area.points[drag.vertex]={x:clamp(pos.x,project.plan.width),y:clamp(pos.y,project.plan.height)};}
    else{const xs=o.points.map(p=>p.x),ys=o.points.map(p=>p.y),dx=Math.max(-Math.min(...xs),Math.min(project.plan.width-Math.max(...xs),pos.x-drag.start.x)),dy=Math.max(-Math.min(...ys),Math.min(project.plan.height-Math.max(...ys),pos.y-drag.start.y));drag.area.points=o.points.map(p=>({x:p.x+dx,y:p.y+dy}));}renderAreas();
  }
  else if(drag.marker&&drag.original){const pos=point(e),ox=pos.x-drag.start.x,oy=pos.y-drag.start.y,m=drag.marker,o=drag.original;
    if(drag.part==='label'){m.lx=o.lx+ox;m.ly=o.ly+oy;}else{m.x=Math.min(project.plan.width,Math.max(0,o.x+ox));m.y=Math.min(project.plan.height,Math.max(0,o.y+oy));if(Math.hypot(o.x-o.lx,o.y-o.ly)<=.01){m.lx=m.x;m.ly=m.y;}}
    angleichen(project.markers,m);   // Doppelschild: beide bewegen sich zusammen
    renderMarkers();
  }
});
function endPointer(e:PointerEvent,cancel=false){if(cropping)return;pointers.delete(e.pointerId);if(pinch){if(pointers.size===0)pinch=null;drag=null;return;}if(!drag||drag.id!==e.pointerId||!project)return;const d=drag;drag=null;if(cancel){if(d.marker&&d.original){Object.assign(d.marker,d.original);angleichen(project.markers,d.marker);}if(d.area&&d.areaOriginal)Object.assign(d.area,d.areaOriginal);renderMarkers();return;}
  // Some devices deliver the last movement only on release. It must not become a tap.
  if(d.pan&&Math.hypot(e.clientX-d.screen.x,e.clientY-d.screen.y)>d.threshold)d.moved=true;
  if(d.area&&d.areaOriginal&&d.before){const error=polygonError(d.area.points,project.plan);if(error){Object.assign(d.area,d.areaOriginal);render();toast(error,true);}else if(d.moved){history.push(d.before);changed();}}
  else if(!d.moved&&mode==='measure'){measureClick(point(e));}
  else if(!d.moved&&mode==='lab-place'){if(!d.punkt)labUI?.placeAt(point(e));else labUI?.anlegen(d.punkt);}   // 2.0: Tipp auf einen vorhandenen Punkt setzt keine Probe darauf – 2.15.0: außer ihr Gegenstück (Doppelschild)
  else if(!d.moved&&mode==='area-draw'){const pt=point(e);if(pt.x<0||pt.y<0||pt.x>project.plan.width||pt.y>project.plan.height){toast('Bitte innerhalb des Grundrisses zeichnen.');return;}if(draftPoints.length>=MAX_POINTS){toast(`Höchstens ${MAX_POINTS} Eckpunkte pro Fläche.`,true);return;}draftPoints.push(pt);render();}
  else if(d.marker&&d.moved&&d.before){history.push(d.before);changed();}
  else if(!d.moved&&(mode==='sample'||mode==='fire')){const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-id]');if(hit)return;const pt=point(e);if(pt.x<0||pt.y<0||pt.x>project.plan.width||pt.y>project.plan.height){toast('Bitte innerhalb des Grundrisses markieren.');return;}mutate(p=>{const m=addMarker(p,mode==='sample'?'sample':'fire',pt.x,pt.y),f=$<HTMLSelectElement>('next-shape').value as Shape;if(m.kind==='sample'&&f!=='circle'&&SHAPES.includes(f))m.shape=f;if(m.kind==='sample'){const d=terminUI.neuDatum();if(d)m.datum=d;}/* 2.13.0: gehört zum oben gewählten Ortstermin */if(p.plan.sketch&&quickSketchOn()){const r=roomAt(p.plan.sketch,pt);if(r){m.raum=r.name;m.raumSkizze=r.id;}}else if(p.plan.trace){const r=traceRoomAt(p.plan.trace,pt);if(r){m.raum=r.name;m.raumSkizze=r.id;}}selected=m.id;});}
}
svg.addEventListener('pointerup',e=>endPointer(e));svg.addEventListener('pointercancel',e=>endPointer(e,true));
// 2.0: Bühne oder Zeichenfläche ändert die Größe (Fenster, Spalte, auf dem Telefon die Leisten über/unter der Karte). War die Ansicht
// genau eingepasst, wird neu eingepasst; sonst bleibt der Maßstab und nur die Höhe passt sich an (wie bisher).
// 2.11.0: Beim Zeichnen bleibt der Maßstab auch beim Auf-/Zuklappen der Spalte – der linke Rand bleibt stehen, rechts kommt Karte dazu oder geht weg (nie neu einpassen).
const groesse=()=>{if(!project)return;const rect=svg.getBoundingClientRect();if(!(rect.width>0&&rect.height>0))return;if(letzteEinpassung===JSON.stringify(camera)&&!cropping){fit();return;}
  if(zeichner?.aktiv&&kameraBreite>0&&Math.abs(kameraBreite-rect.width)>.5)camera.width*=rect.width/kameraBreite;
  const h=camera.width*rect.height/rect.width;if(Number.isFinite(h)){camera.y+=(camera.height-h)/2;camera.height=h;updateCamera();}};
{const ro=new ResizeObserver(groesse);ro.observe($('stage'));ro.observe(svg);}
input('quality').onchange=dimensions;input('format').addEventListener('change',dimensions);input('view').addEventListener('change',dimensions);input('scope').addEventListener('change',dimensions);
/** Gemeinsame Namensregel (2.7.0): Probenplan <Ordner>[ - <Plan>][ - Termin TT.MM.JJJJ | - alle Termine][ - Ergebniskarte] – ein Termin wie bis 2.6.3. */
function exportName(p:Project,format:'png'|'jpeg'|'pdf',results=false,allFloors=false){const floor=allFloors?'':floorName(p);return planDateiName(folder?`Probenplan ${folder.name}`:p.report||'Probenplan',floor,terminUI.zusatz(),results,format==='jpeg'?'jpg':format);}
/** Ein Druckblatt rendern; bei Speichermangel automatisch mit 200 statt 300 dpi. */
async function sheetPage(view:Project,paper:Paper,rated:ReturnType<typeof rateMarkers>|null,page:number,pages:number):Promise<PdfPage>{
  const layout=sheetLayout(view,paper,rated),info={objekt:String(projectData.objekt||'').trim(),page,pages};
  for(const dpi of [300,200]){let canvas:HTMLCanvasElement|null=null;
    try{canvas=await renderSheet(view,layout,rated,info,dpi);return {widthMm:layout.width,heightMm:layout.height,pixelWidth:canvas.width,pixelHeight:canvas.height,rgb:canvasRGB(canvas)};}
    catch(e){if(dpi===200)throw Error(`${e instanceof Error?e.message:'PDF-Erstellung fehlgeschlagen.'} Bitte A4 wählen oder andere Apps schließen.`);}
    finally{if(canvas){canvas.width=1;canvas.height=1;}}
  }
  throw Error('PDF-Erstellung fehlgeschlagen.');
}
/** Ergebniskarte nur, wenn wenigstens eine Probe nach einer Skala eingefärbt wird – sonst sähe sie aus wie der Probenplan. */
function resultsProblem(view:Project):string{const r=rateMarkers(view),param=shortParameter(r.parameter||'Σ16 EPA-PAK');
  if(!r.groups.length)return `Keine Probe dieses Plans hat einen Wert für „${param}“ – die Ergebniskarte wäre grau. Parameter in der Liste unter „Ergebniskarte“ prüfen.`;
  if(!r.groups.some(g=>g.scale))return `Für „${param}“ (${[...new Set(r.groups.map(g=>g.unit))].join(', ')}) ist keine Bewertungsskala festgelegt – alle Proben blieben grau. In der Liste unter „Ergebniskarte“ eine Skala anlegen oder die VdS-Referenz wählen.`;
  return '';}
const framed=()=>input('framed').checked;
try{input('framed').checked=localStorage.getItem('plankit-bild-schriftfeld')!=='0';}catch{/* ohne Speicher */}
input('framed').addEventListener('change',()=>{try{localStorage.setItem('plankit-bild-schriftfeld',framed()?'1':'0');}catch{/* ohne Speicher */}dimensions();});
input('view').addEventListener('change',()=>dimensions());
/** Bild (PNG/JPG) mit Schriftfeld: dasselbe Blatt wie das PDF, Seitenverhältnis A4 ohne Heftrand, längste Seite = gewählte Auflösung. */
async function framedImage(view:Project,longSide:number,format:'png'|'jpeg',rated:ReturnType<typeof rateMarkers>|null,page=1,pages=1):Promise<Blob>{
  const layout=sheetLayout(view,'bild',rated),dpi=longSide/(Math.max(layout.width,layout.height)/25.4);
  let canvas:HTMLCanvasElement|null=null;
  try{canvas=await renderSheet(view,layout,rated,{objekt:String(projectData.objekt||'').trim(),page,pages},dpi);const c=canvas;
    return await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b&&b.size>100?resolve(b):reject(Error('Der Browser konnte das Bild nicht speichern.')),`image/${format}`,0.96));}
  catch(e){throw Error(`${e instanceof Error?e.message:'Bildexport fehlgeschlagen.'} Bitte die kleinere Exportstufe (3.500 px) wählen oder andere Apps schließen.`);}
  finally{if(canvas){canvas.width=1;canvas.height=1;}}
}
/** Gibt es Exporte gleichen Namens schon in „Pläne“? Einmal fragen: true = ersetzen, false = neue Fassung daneben („… (2)“). */
async function replaceExports(names:string[]):Promise<boolean>{
  if(!folder)return false;const found=await existingExports(folder.plaene,names);if(!found.length)return false;
  return window.confirm(`${found.length===1?'Diese Datei gibt es':'Diese Dateien gibt es'} in „${PLAENE}“ schon:\n• ${found.join('\n• ')}\n\nOK = ersetzen (auch was dort von Hand ergänzt wurde, geht verloren)\nAbbrechen = behalten und die neue Fassung daneben speichern, z. B. „… (2).pdf“`);
}
/** 2.7.0: Proben „ohne Termin“ würden in einer Termin-Ausgabe fehlen → Rückfrage (T15, sperrt nichts). blaetter: Pläne der Ausgabe. */
function terminRueckfrage(blaetter:number[],offen:boolean,was:string){return !project||terminUI.rueckfrage(terminUI.fehlend(project,blaetter,offen),was);}
/** 2.7.0 (T7): „Alle Pläne“ – Pläne ohne Probe des gewählten Ortstermins kommen nicht hinein; die Zeile sagt, welche. */
function ohneProbeText(weg:number[]){if(!project||!weg.length)return '';const w=terminUI.wahl();return ` ${weg.map(i=>floorName(project!,i)||`Plan ${i+1}`).join(', ')}: keine Probe vom ${w?datumLang(w.tag):''} – nicht in der Ausgabe.`;}
async function runPdf(paper:Paper,resultsView:boolean,all:boolean,aus:Project,blaetter:number[]){
  if(!project)return;const views=all?blaetter.map(i=>clone(sheetProject(aus,i))):[clone(aus)],pages:PdfPage[]=[];
  for(const [i,view] of views.entries()){$('export').textContent=views.length>1?`Blatt ${i+1} von ${views.length} wird erstellt …`:'PDF wird erstellt …';pages.push(await sheetPage(view,paper,resultsView?rateMarkers(view):null,i+1,views.length));}
  let name=exportName(aus,'pdf',resultsView,all);const blob=buildPdf(pages,{title:name.replace(/\.pdf$/,''),subject:[project.report&&`Gutachten ${project.report}`,String(projectData.objekt||'').trim()].filter(Boolean).join(' · '),author:COMPANY.name});
  if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(blob);const a=$<HTMLAnchorElement>('export-link');a.hidden=false;a.href=exportURL;a.download=name;a.textContent='PDF erneut herunterladen';$('export-result').hidden=false;
  const uncalibrated=views.filter(v=>!metersPerUnit(v.plan)).length,hint=uncalibrated?` ${uncalibrated===views.length?'Ohne':'Teilweise ohne'} Maßstab – Plan in Schritt ① kalibrieren („Strecke messen“).`:'',weg=all?ohneProbeText(terminUI.blaetter(aus).weg):'';
  if(folder){name=await writeExportFile(folder.plaene,name,blob,await replaceExports([name]));a.download=name;toast(`PDF gespeichert: ${PLAENE}/${name}.${hint}${weg}`,!!uncalibrated);}else{a.click();toast(`PDF erstellt (${pages.length} ${pages.length===1?'Blatt':'Blätter'}). Der Download ist bereit.${hint}`,!!uncalibrated);}
}
function annexKey(){return `plankit-anlage-titel:${folder?.name||''}`;}
function annexTitle(){try{return localStorage.getItem(annexKey())||'Anlage';}catch{return 'Anlage';}}
function collectCount(p:Project){return [...p.markers,...(p.sheets||[]).filter((_,i)=>i!==(p.active??0)).flatMap(s=>s.markers||[])].filter(m=>m.kind==='sample'&&!m[GRAU]).length+(p.pending?.length||0);}
async function runAnnex(){
  if(!project)return;const title=input('annex-title').value.trim()||'Anlage';try{localStorage.setItem(annexKey(),title);}catch{/* ohne Speicher */}
  if(folder&&!await flushFolder())throw Error(`Der Plan ist noch nicht in „${planPfad(folder)}“ gespeichert. Bitte „Speichern“ und erneut versuchen – die Anlage soll den gespeicherten Stand belegen.`);
  // 2.7.0 (T8): Anlage für den gewählten Ortstermin – Probenverzeichnis und Probenblätter nur mit dessen Proben (gesetzte und offene),
  // Lagepläne wie die Plan-Ausgabe (frühere grau), Deckblatt mit diesem Termin, Prüfprotokoll nennt Wahl und ausgelassene Proben
  const aus=terminUI.ansicht(project),w=terminUI.wahl(),bl=terminUI.blaetter(aus);
  const app=`PlanKit ${$('app-version').textContent?.replace(/^v/,'')}`,resultsView=hasValues(aus);   // Lageplan als Ergebniskarte, sobald Messwerte da sind
  for(let i=0;i<sheetCount(aus);i++)await ensureInk(sheetProject(aus,i).plan);
  let termin:AnnexTermin|undefined;
  if(w){const kopf=terminUI.kopf(),fehlt=terminUI.fehlend(project,Array.from({length:sheetCount(project)},(_,i)=>i),true),andere=terminUI.proben(project).filter(x=>x.z.tag&&w.tag!=='alle'&&x.z.tag!==w.tag);
    const checks:AnnexCheck[]=[{text:`Ortstermin: ${w.tag==='alle'?'alle Termine':kopf.titel.replace(/^Ortstermin /,'')}${w.tag!=='alle'&&andere.some(x=>x.z.tag!<w.tag)?` – frühere Termine im Lageplan ${w.frueher==='grau'?'grau':'ausgeblendet'}`:''}`,ok:true}];
    if(andere.length)checks.push({text:'Proben anderer Ortstermine nicht im Probenverzeichnis',ok:true,detail:andere.map(x=>`${x.label} (${datumLang(x.z.tag!)})`).join(', ')});
    if(fehlt.length)checks.push({text:'Proben ohne Ortstermin – nicht in dieser Anlage',ok:false,detail:fehlt.map(x=>`${x.label} (${x.grund})`).join(', ')});
    if(bl.weg.length&&bl.drin.length)checks.push({text:'Pläne ohne Probe dieses Ortstermins – keine Planseite',ok:true,detail:bl.weg.map(i=>floorName(project!,i)||`Plan ${i+1}`).join(', ')});
    // Nur offene Proben des Tages (noch nicht gesetzt): Lagepläne aller Pläne, damit die Anlage nicht ohne Plan bleibt
    const offenDesTags=(aus.pending||[]).length,blaetter=bl.drin.length||!offenDesTags?bl.drin:Array.from({length:sheetCount(aus)},(_,i)=>i);
    if(!bl.drin.length&&!offenDesTags)throw Error(`Für den ${datumLang(w.tag)} gibt es keine Probe – Anlage nicht erstellt. Oben einen anderen Ortstermin oder „Alle Termine“ wählen.`);
    termin={kopf:{feld:kopf.feld.split(' · ')[0],wert:w.tag==='alle'?kopf.wert:kopf.titel.replace(/^Ortstermin /,'')},blaetter,checks,projektProben:new Set(terminUI.proben(project).map(x=>x.label))};}
  const r=await createAnnex(aus,folder,{title,maxPhotos:Number(input('annex-photos').value),results:resultsView,objekt:String(projectData.objekt||'').trim(),projectData,projectDataSource:projectReader.state.file,projectDataStale:projectReader.state.stale,app,progress:t=>{$('export').textContent=t;},...(termin?{termin}:{})});
  const hint=r.warnings?` · ${r.warnings} Hinweis${r.warnings===1?'':'e'} im Prüfprotokoll`:'';
  const blob=new Blob([r.bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  if(folder){const saved=await saveAnnex(folder,title,r.bytes,r.source,app,r.created,w?anlageTerminTeil(w.tag):'');$('export-result').hidden=true;void anlagenPruefen();toast(`Anlage gespeichert: ${ANNEX_DIR}/${saved.name}${hint}. In Word: Einfügen › Objekt › Text aus Datei.`,!!r.warnings);}
  else{const d=new Date(),z=(n:number)=>String(n).padStart(2,'0'),name=annexFileName(project.report||'Probenplan',title,`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`,[]);
    if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(blob);const a=$<HTMLAnchorElement>('export-link');a.hidden=false;a.href=exportURL;a.download=name;a.textContent='Anlage erneut herunterladen';$('export-result').hidden=false;a.click();toast(`Anlage erstellt (ohne Fotos – dafür das Projekt aus der Projektzentrale öffnen)${hint}.`,!!r.warnings);}
}
/** 2.7.0: Die Termin-Wahl gilt vom Start bis zum Ende einer Ausgabe (Inhalt, Name und „erledigt“ passen immer zusammen). */
async function runExport(){try{await ausgabeLauf();}finally{if(terminUI.loslassen())render();}}
async function ausgabeLauf(){if(!project||busy||!requireFinished())return;
  const exporting=project,origin=folder;busy=true;$<HTMLButtonElement>('export').disabled=true;
  try{if(!await projectDataForExport()||project!==exporting||folder!==origin)return;
    const lkFrisch=await labelkitLesen();if(project!==exporting||folder!==origin)return;   // 2.7.0: Probenahmedaten aus LabelKit frisch für die Zuordnung
    // Codex #99: nicht lesbar (z. B. gerade im Speichern) – bei mehreren Ortsterminen nie still nach altem Stand zuordnen
    if(!lkFrisch&&terminUI.aktiv()&&!confirm('Die LabelKit-Datei dieses Projekts ist gerade nicht lesbar – vielleicht wird sie gerade gespeichert.\n\nDie Proben würden nach dem zuletzt gelesenen Stand den Ortsterminen zugeordnet.\n\nOK = trotzdem ausgeben · Abbrechen = gleich noch einmal versuchen'))return;
    terminUI.festhalten();
    // Schilder werden anhand des Planbilds platziert: vor Layout und Zeichnen für alle Pläne laden, damit Maße und Bild übereinstimmen.
    for(let i=0;i<sheetCount(project);i++)await ensureInk(sheetProject(project,i).plan);}finally{busy=false;$<HTMLButtonElement>('export').disabled=false;}
  if(exportFormat()==='anlage'){if(!terminRueckfrage(Array.from({length:sheetCount(project)},(_,i)=>i),true,'der Anlage Probenahme'))return;
    busy=true;$<HTMLButtonElement>('export').disabled=true;let ok=false;try{await runAnnex();ok=true;}catch(e){fail(e);}finally{busy=false;$<HTMLButtonElement>('export').disabled=false;dimensions();pk?.ausgegeben(ok);render();}return;}
  const resultsView=!$('view-field').hidden&&input('view').value==='results',all=sheetCount(project)>1&&input('scope').value==='all',chosen=exportFormat(),pdf=chosen.startsWith('pdf'),format=chosen as 'png'|'jpeg',quality=Number(input('quality').value);
  // 2.7.0: Termin-Ansicht (ein Termin: das Projekt selbst) und die Pläne der Ausgabe (T7)
  const aus=terminUI.ansicht(project),bl=all?terminUI.blaetter(aus):{drin:[project.active??0],weg:[]};
  if(all&&!bl.drin.length){toast(`Kein Plan hat eine Probe vom ${datumLang(terminUI.wahl()?.tag||'')} – oben einen anderen Ortstermin oder „Alle Termine“ wählen.`,true);return;}
  {const w=terminUI.wahl();if(!all&&w&&w.tag!=='alle'&&!terminUI.blaetter(aus).drin.includes(project.active??0)&&!window.confirm(`${floorName(project)||'Dieser Plan'} hat keine Probe vom ${datumLang(w.tag)} – die Ausgabe zeigt nur ${w.frueher==='grau'?'frühere Proben grau':'den Plan ohne Proben'}.\n\nOK = trotzdem ausgeben\nAbbrechen = nicht ausgeben`))return;}
  // Rückfrage über alle Pläne der Ausgabe – auch über die, die mangels Probe des Tages wegfallen (deren Proben „ohne Termin“ fehlen ebenso)
  if(!terminRueckfrage(all?Array.from({length:sheetCount(project)},(_,i)=>i):bl.drin,false,resultsView?'der Ergebniskarte':'dem Plan'))return;
  busy=true;$<HTMLButtonElement>('export').disabled=true;$('smaller').hidden=true;
  if(resultsView){const views=all?bl.drin.map(i=>sheetProject(aus,i)):[aus];const problem=views.map(resultsProblem).find(Boolean);if(problem){busy=false;$<HTMLButtonElement>('export').disabled=false;toast(problem,true);return;}}
  $('export').textContent=pdf?'PDF wird erstellt …':'Bild wird erstellt …';$('export-link').textContent='Bild erneut herunterladen';
  let ok=false;
  try{
    if(pdf)await runPdf(chosen.slice(4) as Paper,resultsView,all,aus,bl.drin);else
    if(all){const count=bl.drin.length,replace=await replaceExports(bl.drin.map(i=>exportName(sheetProject(aus,i),format,resultsView)));for(const [j,i] of bl.drin.entries()){$('export').textContent=`Bild ${j+1} von ${count} wird erstellt …`;const view=clone(sheetProject(aus,i));const image=framed()?await framedImage(view,quality,format,resultsView?rateMarkers(view):null,j+1,count):await exportImage(view,quality,format,resultsView?rateMarkers(view):null,footerExtra()),name=exportName(view,format,resultsView);if(folder)await writeExportFile(folder.plaene,name,image,replace);else await download(image,name);}
      $('export-result').hidden=true;toast((folder?`${count} Bilder in „${PLAENE}“ gespeichert – je Plan ein Bild.`:`${count} Bilder erstellt – je Plan ein Bild. Der Browser fragt eventuell einmal, ob mehrere Downloads erlaubt sind.`)+ohneProbeText(bl.weg));}
    else{const blob=framed()?await framedImage(clone(aus),quality,format,resultsView?rateMarkers(aus):null):await exportImage(clone(aus),quality,format,resultsView?rateMarkers(aus):null,footerExtra());if(exportURL)URL.revokeObjectURL(exportURL);exportURL=URL.createObjectURL(blob);const a=$<HTMLAnchorElement>('export-link');a.hidden=false;a.href=exportURL;a.download=exportName(aus,format,resultsView);$('export-result').hidden=false;if(folder){a.download=await writeExportFile(folder.plaene,a.download,blob,await replaceExports([a.download]));toast(`Bild gespeichert: ${PLAENE}/${a.download}`);}else{a.click();toast('Bild erstellt. Der Download ist bereit.');}}
    ok=true;
  }catch(e){fail(e);$('export-result').hidden=false;$('export-link').hidden=!exportURL||all||pdf;$('smaller').hidden=pdf||quality<=3500;}finally{busy=false;$<HTMLButtonElement>('export').disabled=false;dimensions();pk?.ausgegeben(ok);render();}}
// Hauptaktion „… speichern →“ wartet auf runExport; endet es ohne Erfolg (Abbruch, Prüfdialog), wird sie wieder frei
$('export').onclick=()=>{void runExport().finally(()=>pk?.ausgabeEnde());};$('smaller').onclick=()=>{input('quality').value='3500';dimensions();void runExport().finally(()=>pk?.ausgabeEnde());};$('help').onclick=()=>$<HTMLDialogElement>('help-dialog').showModal();
async function offline(){if(!('serviceWorker' in navigator)){ $('offline').textContent='○ Offline nicht verfügbar';return;}const update=()=>{$('offline').textContent=navigator.serviceWorker.controller?'● Offline bereit':'● Offline nach erneutem Öffnen bereit';$('offline').classList.add('ready');};navigator.serviceWorker.addEventListener('controllerchange',update);try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;update();}catch{if(navigator.serviceWorker.controller)update();else $('offline').textContent='○ Offline nicht eingerichtet';}}
labUI=new LabUI({project:()=>project,labelkitProject:()=>folder?.name||project?.report||null,resultkit:()=>folder?.name||null,blocked:()=>busy||cropping||!!draftPoints.length,busy:value=>{busy=value;render();},mutate,point,mode:next=>{if(next==='lab-place'){selected=null;selectedArea=null;}setMode(next);render();},error:fail,selected:id=>{selected=id;selectedArea=null;},pick:pickMarker,show:showMarker,hover:hoverMarker,del:delMarker,rueckgaengig:rueckgaengigMeldung,selectedMarker:()=>selected,activeSheet:()=>project?.active??0,wert:markerWert,storno:liste=>{stornoStand={folder,liste};render();},termin:(label,datum,vonHand)=>terminUI.zeile(label,datum,vonHand),meldung:text=>{void anlagenPruefen().then(v=>toast(text+(v.length?` Die gespeicherte Anlage Probenahme zeigt noch ${v.every(x=>x.ohneWerte)?'den Stand ohne Laborwerte':'einen älteren Laborstand'} – in ③ neu ausgeben.`:''),false,9000));}});
setMode('navigate');

// ---- PlanKit-Layout: Karte zuerst ----
// Kopfzeile mit Datei-Aktionen, Werkzeugleiste links, Plan in voller Größe, einklappbare Liste rechts, Export als Karte.
// Die Bedienelemente behalten ihre IDs; hier werden sie nur an ihren neuen Platz gesetzt.
function moveTo(target:Element,...ids:string[]){for(const id of ids){const e=document.getElementById(id);if(e)target.append(e);}}
const stageEl=$('stage'),panelScroll=document.querySelector('.panel-scroll')!;
moveTo(document.querySelector('.rail')!,'preparation');
moveTo(stageEl,'crop-actions','align-actions','import-status');
moveTo($('toolbar'),'area-draft');
moveTo($('file-actions'),'lab-import','lab-files');
document.querySelector('.markers-section')!.before($('lab-panel'));
panelScroll.append(document.querySelector('.areas-section')!);
const railLabel=(id:string,icon:string,text:string,title:string,key?:string)=>{const b=document.getElementById(id) as HTMLButtonElement|null;if(!b)return;b.innerHTML=`<span class="tool-icon">${icon}</span><span>${text}</span>`;b.title=title;b.classList.add('mode','rail-action');if(key)b.dataset.key=key;};
railLabel('rotate-left','↶','Links','90° nach links drehen (Umschalt+R)');
railLabel('rotate-right','↷','Rechts','90° nach rechts drehen (R)','r');
railLabel('crop-start','⌗','Zuschnitt','Bildausschnitt zuschneiden (C)','c');
railLabel('align-start','∡','Ausrichten','Plan fein drehen und am Raster ausrichten (A)','a');
railLabel('warp-start','⏢','Entzerren','Schräg fotografierten Plan über vier Ecken gerade rechnen (W)','w');
railLabel('sketch-edit','✎','Skizze','Skizze bearbeiten: Räume und Türen');
railLabel('sketch-tb','✎','Skizze','Kein Plan vorhanden? Skizze zeichnen: Räume mit Maßen, Türen und Fenster');
for(const [mode,key,text,title] of [['area-draw','f','Fläche +','Schadensfläche zeichnen (F)'],['area-edit','g','Fläche ✎','Schadensfläche bearbeiten (G)']] as const){const b=document.querySelector<HTMLButtonElement>(`[data-mode="${mode}"]`);if(!b)continue;b.dataset.key=key;b.title=title;const label=b.querySelector('span:last-child');if(label)label.firstChild!.textContent=text;}
document.querySelector('#help-dialog h2')!.insertAdjacentHTML('afterend','<h3>Tastenkürzel</h3><p><b>V</b> Ansicht · <b>P</b> Probe · <b>B</b> Brandherd · <b>E</b> Bearbeiten · <b>F</b> Fläche zeichnen · <b>G</b> Fläche bearbeiten · <b>R</b>/<b>Umschalt+R</b> drehen · <b>C</b> zuschneiden · <b>A</b> ausrichten · <b>L</b> Liste ein/aus · <b>+</b>/<b>−</b> Zoom · <b>0</b> Einpassen · <b>&lt;</b>/<b>&gt;</b> Punktgröße · <b>Bild↑</b>/<b>Bild↓</b> Plan wechseln · <b>Strg+Z</b> rückgängig · <b>Entf</b> löschen · <b>Esc</b> abwählen</p>');
const PANEL_KEY='plankit:panel';
function setPanel(open:boolean,remember=true){document.body.classList.toggle('panel-open',open);$('panel-toggle').setAttribute('aria-pressed',String(open));if(remember){try{localStorage.setItem(PANEL_KEY,open?'open':'closed');}catch{/* privates Fenster */}}}
const tabs=new PanelTabs($('side-panel'),()=>render());
function reveal(id:string){tabs.zeige(id);pk?.abschnitt(id);const wasOpen=document.body.classList.contains('panel-open');setPanel(true);if(!wasOpen||matchMedia('(min-width:701px)').matches){const target=document.getElementById(id);const box=target?.getBoundingClientRect(),view=panelScroll.getBoundingClientRect();if(target&&box&&(box.top<view.top||box.top>view.bottom-40))target.scrollIntoView({block:'nearest'});}}
let storedPanel:string|null=null;try{storedPanel=localStorage.getItem(PANEL_KEY);}catch{/* privates Fenster */}
setPanel(storedPanel!=='closed',false);   // 2.0: beim ersten Start offen, danach gemerkt
$('panel-toggle').onclick=()=>setPanel(!document.body.classList.contains('panel-open'));
$('panel-close').onclick=()=>setPanel(false);
$('marker-list').addEventListener('click',()=>reveal('inspector'));
$('area-list').addEventListener('click',()=>reveal('area-inspector'));
document.addEventListener('plankit:reveal',e=>reveal((e as CustomEvent<string>).detail));
const exportCard=$<HTMLDialogElement>('export-dialog');
$('export-open').onclick=()=>{if(exportCard.open)exportCard.close();else{exportCard.show();dimensions();}};
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  const editing=(t:EventTarget|null)=>t instanceof Element&&(!!t.closest('input,textarea,select,[role="textbox"]')||(t instanceof HTMLElement&&t.isContentEditable));
  if(editing(e.target)||editing(document.activeElement)||document.querySelector('dialog:modal,[role="dialog"][aria-modal="true"]'))return;
  if(e.key==='Escape'&&exportCard.open&&!selected&&!selectedArea&&!cropping&&pk?.aktuell!=='3'){exportCard.close();return;}   // 2.0: in ③ ist die Karte die Spalte – bleibt offen
  const key=e.key.toLowerCase(),click=(b:HTMLElement|null)=>{if(b&&!(b as HTMLButtonElement).disabled){e.preventDefault();b.click();}};
  // 2.0: Kürzel, deren Knopf in einem anderen Schritt liegt, wechseln erst dorthin (nie still in einem unsichtbaren Schritt); V = Pause
  if(pk&&(key.length===1)&&!(e.shiftKey&&key!=='r')&&!pk.kuerzel(key,e.shiftKey)){e.preventDefault();return;}
  if(key==='r'&&e.shiftKey)return click($('rotate-left'));
  if(e.shiftKey&&key!=='+')return;
  const tool=document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
  if(tool)return click(tool);
  if(key==='l'){e.preventDefault();setPanel(!document.body.classList.contains('panel-open'));return;}
  if(key==='+'||key==='=')return click($('zoom-in'));
  if(key==='-')return click($('zoom-out'));
  if(key==='0')return click($('fit'));
});

// ---- Mehrere Pläne (Geschosse) ----
// Leiste unter dem Plan: Vorschaubilder zum Wechseln, „＋ Plan“, Doppelklick/Rechtsklick/⋯ zum Umbenennen, Verschieben und Löschen.
document.body.insertAdjacentHTML('beforeend','<dialog id="sheet-dialog"><form method="dialog"><button class="close" aria-label="Schließen">×</button></form><span class="eyebrow">PLAN</span><h2>Plan bearbeiten</h2><label>Name <span class="optional">z. B. EG, 1. OG, Keller</span><input id="sheet-name" maxlength="40" autocomplete="off"></label><div class="dialog-actions"><button id="sheet-left">↑ Nach oben</button><button id="sheet-right">↓ Nach unten</button><button id="sheet-delete" class="danger">Plan löschen</button><button id="sheet-ok" class="primary">Fertig</button></div><p class="tiny">Beim Löschen kehren platzierte Laborproben in „Noch zu platzieren“ zurück. Rückgängig mit Strg+Z.</p></dialog>');
const thumbs=new Map<string,string>(),thumbsLoading=new Set<string>();
function thumbKey(plan:Plan){return `${plan.data.length}:${plan.data.slice(-48)}:${plan.width}x${plan.height}:${JSON.stringify(plan.preparation||'')}`;}
function thumb(plan:Plan){const key=thumbKey(plan),done=thumbs.get(key);if(done!==undefined)return done;
  if(!thumbsLoading.has(key)){thumbsLoading.add(key);void (async()=>{try{const img=await loadImage(plan.data),scale=Math.min(128/plan.width,76/plan.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(plan.width*scale));c.height=Math.max(1,Math.round(plan.height*scale));const ctx=c.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.scale(scale,scale);ctx.transform(...planMatrix(plan));const src=preparation(plan);ctx.drawImage(img,0,0,src.sourceWidth,src.sourceHeight);thumbs.set(key,c.toDataURL('image/png'));}catch{thumbs.set(key,'');}finally{thumbsLoading.delete(key);renderSheets();}})();}
  return '';}
let sheetSignature='',planGezogen=false;
function renderSheets(){
  if(planGezogen)return;   // nach dem Loslassen wird neu gezeichnet
  const strip=$('sheet-strip'),p=project;strip.hidden=!p;if(!p){sheetSignature='';return;}
  const count=sheetCount(p),active=p.active??0,single=count<2;strip.classList.toggle('single',single);
  const items=(p.sheets||[{id:'',name:firstFloorName(p)}]).map((sh,i)=>{const view=i===active?p:sheetProject(p,i),samples=view.markers.filter(m=>m.kind==='sample').length,fires=view.markers.length-samples;
    return {i,id:sh.id,name:sh.name,src:thumb(view.plan),info:[samples?`${samples} Probe${samples===1?'':'n'}`:'',fires?`${fires} Brandherd${fires===1?'':'e'}`:''].filter(Boolean).join(' · ')||'leer'};});
  const signature=JSON.stringify([active,items,busy,cropping,draftPoints.length>0]);if(signature===sheetSignature)return;sheetSignature=signature;
  const liste=$('sheet-list'),vorher=lagen(liste);
  liste.innerHTML=items.map(it=>`<div class="sheet${it.i===active?' active':''}" data-plan="${escape(it.id)}">${single?'':`<button class="sheet-grip" data-grip="${it.i}" title="Ziehen, um die Reihenfolge zu ändern" aria-label="${escape(it.name)}, Stelle ${it.i+1} von ${count} – mit Pfeil hoch/runter verschieben"><svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2" cy="2" r="1.6"/><circle cx="8" cy="2" r="1.6"/><circle cx="2" cy="8" r="1.6"/><circle cx="8" cy="8" r="1.6"/><circle cx="2" cy="14" r="1.6"/><circle cx="8" cy="14" r="1.6"/></svg></button>`}<button class="sheet-main" role="tab" aria-selected="${it.i===active}" data-sheet="${it.i}" title="${escape(it.name)}${it.i===active?' – Doppelklick zum Umbenennen':' – anzeigen'}"><span class="sheet-thumb">${it.src?`<img src="${it.src}" alt="">`:''}</span><span class="sheet-text"><b>${escape(it.name)}</b><small>${escape(it.info)}</small></span></button>${it.i===active?`<button class="sheet-more" data-sheet-menu="${it.i}" title="Plan umbenennen, verschieben oder löschen" aria-label="Plan ${escape(it.name)} bearbeiten">⋯</button>`:''}</div>`).join('');
  const neu=items.map(it=>it.id);if(vorher.size===neu.length&&neu.every(id=>vorher.has(id))&&[...vorher.keys()].join()!==neu.join())gleiten(liste,vorher);   // nur bei neuer Reihenfolge
  $<HTMLButtonElement>('sheet-add').disabled=$<HTMLButtonElement>('sheet-sketch').disabled=busy||cropping||!!draftPoints.length||count>=MAX_SHEETS;
  const floor=floorName(p);document.querySelector('.markers-section h2')!.textContent=floor?`Markierungen · ${floor}`:'Markierungen';
  $('scope-field').hidden=single;if(!single){(input('scope') as unknown as HTMLSelectElement).options[0].text=`Dieser Plan (${floor})`;(input('scope') as unknown as HTMLSelectElement).options[1].text=`Alle ${count} Pläne · je ein Bild`;}
}
function showSheet(index:number){
  if(!project||busy||cropping||!requireFinished())return;const count=sheetCount(project);if(count<2||index<0||index>=count||index===(project.active??0))return;
  if(mode==='measure')setMode('navigate');switchSheet(project,index);selected=null;selectedArea=null;$('export-result').hidden=true;render();fit();persist();
}
let menuIndex=0;
function openSheetMenu(index:number){if(!project||busy||cropping||!requireFinished())return;if(index!==(project.active??0))showSheet(index);menuIndex=project.active??0;const d=$<HTMLDialogElement>('sheet-dialog'),count=sheetCount(project);input('sheet-name').value=project.sheets?.[menuIndex]?.name||firstFloorName(project);$<HTMLButtonElement>('sheet-left').disabled=menuIndex===0;$<HTMLButtonElement>('sheet-right').disabled=menuIndex>=count-1;$<HTMLButtonElement>('sheet-delete').disabled=count<2;if(!d.open)d.showModal();input('sheet-name').select();}
function commitSheetName(){if(!project)return true;const name=input('sheet-name').value,current=project.sheets?.[menuIndex]?.name||firstFloorName(project);if(name.trim()===current)return true;try{const problem=planNameProblem(name);if(problem)throw Error(problem);   // 2.7.0: Plannamen-Schutz (BerichtKit/Projektzentrale lesen solche Namen als Termin bzw. Ergebniskarte)
  const test=clone(project);renameSheet(test,menuIndex,name);mutate(p=>renameSheet(p,menuIndex,name));return true;}catch(e){fail(e);return false;}}
$('sheet-list').addEventListener('click',e=>{const t=e.target as HTMLElement,menu=t.closest<HTMLElement>('[data-sheet-menu]');if(menu){openSheetMenu(Number(menu.dataset.sheetMenu));return;}const b=t.closest<HTMLElement>('[data-sheet]');if(b)showSheet(Number(b.dataset.sheet));});
$('sheet-list').addEventListener('dblclick',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-sheet]');if(b)openSheetMenu(Number(b.dataset.sheet));});
$('sheet-list').addEventListener('contextmenu',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-sheet],[data-sheet-menu]');if(b){e.preventDefault();openSheetMenu(Number(b.dataset.sheet??b.dataset.sheetMenu));}});
plaeneZiehbar($('sheet-list'),{darf:()=>!!project&&!busy&&!cropping&&!draftPoints.length&&sheetCount(project)>1&&requireFinished(),gezogen:an=>{planGezogen=an;if(!an)renderSheets();},verschieben:(von,nach)=>mutate(p=>moveSheet(p,von,nach))});
input('sheet-name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('sheet-ok').click();}});
$('sheet-ok').onclick=()=>{if(commitSheetName())$<HTMLDialogElement>('sheet-dialog').close();};
for(const [id,step] of [['sheet-left',-1],['sheet-right',1]] as const)$(id).onclick=()=>{if(!project||!commitSheetName())return;const to=menuIndex+step;mutate(p=>moveSheet(p,menuIndex,to));openSheetMenu(project.active??0);};
$('sheet-delete').onclick=()=>{if(!project||sheetCount(project)<2)return;const name=project.sheets![menuIndex].name;let back=0;mutate(p=>{back=(removeSheet(p,menuIndex).markers||[]).filter(m=>m.lab).length;});selected=null;selectedArea=null;$<HTMLDialogElement>('sheet-dialog').close();fit();toast(`Plan „${name}“ gelöscht${back?`; ${back} Laborprobe${back===1?'':'n'} wieder in „Noch zu platzieren“`:''}. Rückgängig mit Strg+Z.`);};
$('sheet-add').onclick=()=>{if(project&&!busy)input('sheet-file').click();};
input('file').insertAdjacentHTML('afterend','<input id="sheet-file" type="file" hidden>');input('sheet-file').accept=input('file').accept;
input('sheet-file').onchange=()=>{const f=input('sheet-file').files?.[0];if(f)void importFile(f,false,true);input('sheet-file').value='';};
window.addEventListener('keydown',e=>{
  if(e.key!=='PageUp'&&e.key!=='PageDown')return;if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!project)return;
  const editing=(t:EventTarget|null)=>t instanceof Element&&!!t.closest('input,textarea,select,[role="textbox"]');if(editing(e.target)||editing(document.activeElement)||document.querySelector('dialog:modal'))return;
  e.preventDefault();showSheet((project.active??0)+(e.key==='PageDown'?1:-1));
});
document.querySelector('#help-dialog h3')!.insertAdjacentHTML('beforebegin','<h3>Mehrere Pläne (Geschosse)</h3><p>Ein Projekt kann mehrere Pläne enthalten, z. B. EG, 1. OG und 2. OG. „＋ Plan“ unten fügt einen weiteren Grundriss hinzu; eine mehrseitige PDF kann mit „Alle Seiten als einzelne Pläne“ in einem Schritt übernommen werden. Ein Klick auf das Vorschaubild wechselt den Plan, <b>Bild↑</b>/<b>Bild↓</b> ebenfalls. Doppelklick, Rechtsklick oder „⋯“ benennt den Plan um, verschiebt oder löscht ihn. In der Planliste lassen sich die Pläne auch in die gewünschte Reihenfolge ziehen (mit dem Finger an den sechs Punkten links); in dieser Reihenfolge stehen sie auch im PDF und in der Anlage.</p><p>Proben werden über alle Pläne fortlaufend nummeriert; jede Kennung gibt es im Projekt nur einmal. Ein Laborbericht wird einmal importiert – die offenen Proben gelten für alle Pläne: zum passenden Plan wechseln und die Probe dort platzieren. Rückgängig wechselt bei Bedarf zum betroffenen Plan. Der Export erstellt wahlweise ein Bild des aktuellen Plans oder je Plan ein Bild; der Planname steht im Bild und im Dateinamen.</p>');

// ---- Ergebniskarte ----
// „Ergebnisse“ färbt Probenmarker nach Bewertungskategorie (Skalen wie in FotoKit, Farben im Projekt).
// Einstellungen in der Liste rechts; Export wahlweise als Probenplan oder Ergebniskarte.
// Punktgröße je Plan: Regler im Seitenfenster, Tasten < und > (ohne Seitenfenster nutzbar)
document.querySelector('.panel-scroll')!.insertAdjacentHTML('afterbegin','<section class="size-section" id="size-section" hidden><div class="section-heading"><h2>Punktgröße</h2><span id="size-value" class="size-value">100 %</span></div><input id="marker-size" type="range" min="20" max="300" step="5" value="100" aria-label="Punktgröße dieses Plans in Prozent"><div class="size-row"><button id="size-reset" class="tb" title="Auf 100 % zurücksetzen">100 %</button><p class="tiny">Gilt nur für diesen Plan. Tasten: <b>&lt;</b> kleiner · <b>&gt;</b> größer.</p></div></section>');
let sizeUndoAt=0,sizeTimer=0;
// ---- Beschriftung (ab 1.19) ----
// Schilder automatisch platzieren und Messwerte am Plan: je Plan schaltbar, gespeichert im Plan (nur Abweichungen vom Standard).
document.getElementById('size-section')!.insertAdjacentHTML('afterend','<section class="size-section" id="label-section" hidden><div class="section-heading"><h2>Beschriftung</h2></div><label class="check-row"><input type="checkbox" id="auto-labels"> Schilder automatisch platzieren</label><p class="tiny">Die Probenstelle bleibt exakt; nur das Schild weicht Text, Linien und anderen Schildern aus (mit Hinweislinie). Von Hand gezogene Schilder bleiben, wo sie sind.</p><label class="check-row"><input type="checkbox" id="surface-bars"> Oberflächenart am Plan</label><p class="tiny">Balken an der Probenstelle: oben Untersicht, links Ansicht, unten Aufsicht – auch in Legende und Export.</p><p class="tiny result-vorlaeufig" id="surface-missing" hidden></p><label class="check-row"><input type="checkbox" id="value-labels"> Messwerte am Plan</label><p class="tiny" id="value-labels-note">In der Ergebniskarte: Wertkästchen je Probe mit Wert wie im Prüfbericht, Einheit und Kategorie.</p><div class="size-row"><button id="labels-reset" class="tb" title="Alle von Hand versetzten Schilder dieses Plans wieder automatisch platzieren">Schilder neu anordnen</button></div></section>');
/** Die Oberflächenart (früher Testfunktion „Probenfläche“) ist seit 1.23 Standard; weitere Testfunktionen gibt es derzeit nicht. */
function updateTrialUI(){}
/* ---------- Raumbuch (ab 1.24) ----------
   Je Raum Befund und Bewertung aus den Proben (berechnet, nie gespeichert), dazu Maßnahme und Bemerkung des Sachverständigen.
   Räume ohne Probe mit Status (Sichtprüfung unauffällig/auffällig, nicht begangen). Keine Flächen, keine Mengen. */
document.getElementById('label-section')!.insertAdjacentHTML('afterend','<section class="size-section" id="raumbuch-section" hidden><div class="section-heading"><h2>Raumbuch</h2></div><p class="tiny" id="raumbuch-summary"></p><button type="button" id="raumbuch-open">Raumbuch bearbeiten …</button></section>');
document.body.insertAdjacentHTML('beforeend','<dialog id="raumbuch-dialog" aria-labelledby="raumbuch-title"><span class="eyebrow">RAUMBUCH</span><h2 id="raumbuch-title">Räume, Befund und Maßnahmen</h2><p class="tiny">Befund und Bewertung kommen aus den Proben und der Skala der Ergebniskarte. Ihre Eingaben: Maßnahme und Bemerkung je Raum, Räume ohne Probe mit Status. Keine Flächen und Mengen – '+escape(FOOTNOTE_MENGEN)+'</p><p id="raumbuch-termine" class="pk-warnung" hidden>Enthält Proben aller Ortstermine.</p><div id="raumbuch-hints"></div><div class="raumbuch-table-wrap"><table class="raumbuch-table"><thead><tr><th>Geschoss</th><th>Raum</th><th>Befund</th><th>Bewertung</th><th>Status</th><th>Maßnahme</th><th>Bemerkung</th><th></th></tr></thead><tbody id="raumbuch-rows"></tbody></table></div><form id="raumbuch-add" class="raumbuch-add"><input id="raumbuch-add-floor" list="raumbuch-floors" maxlength="40" placeholder="Geschoss" aria-label="Geschoss"><input id="raumbuch-add-name" maxlength="80" placeholder="Raum ohne Probe, z. B. HWR" aria-label="Raum ohne Probe"><button type="submit">Raum hinzufügen</button></form><datalist id="raumbuch-floors"></datalist><datalist id="raumbuch-massnahmen"></datalist><label class="raumbuch-title">Bezeichnung der Anlage<input id="raumbuch-anlage" maxlength="60" placeholder="z. B. Anlage 5"></label><div class="dialog-actions"><button type="button" class="primary" id="raumbuch-word">Word-Anlage speichern</button><button type="button" id="raumbuch-csv">Tabelle für Excel (CSV)</button><button type="button" id="raumbuch-close">Schließen</button></div></dialog>');
let raumbuchRows:RaumZeile[]=[];
const MASSNAHMEN_KEY='plankit-raumbuch-massnahmen';
function massnahmenVorschlaege():string[]{try{const v=JSON.parse(localStorage.getItem(MASSNAHMEN_KEY)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,30):[];}catch{return [];}}
function merkeMassnahme(v:string){const t=v.trim();if(!t)return;try{localStorage.setItem(MASSNAHMEN_KEY,JSON.stringify([t,...massnahmenVorschlaege().filter(x=>x!==t)].slice(0,30)));}catch{/* ohne Speicher */}}
function raumbuchKey(){return `plankit-raumbuch-anlage:${folder?.name||''}`;}
let raumbuchTimer=0;
/** Zusammenfassung verzögert berechnen – render() läuft auch beim Ziehen von Markern. */
function updateRaumbuchUI(){$('raumbuch-section').hidden=!project;clearTimeout(raumbuchTimer);raumbuchTimer=window.setTimeout(raumbuchSummary,250);}
function raumbuchSummary(){
  if(!project)return;
  const st=raumbuchStand(project),auff=st.rows.filter(r=>r.auffaellig).length,h=pruefhinweise(st).length;
  $('raumbuch-summary').textContent=st.rows.length?`${st.rows.length} ${st.rows.length===1?'Raum':'Räume'}${auff?`, ${auff} auffällig`:''}${h?` · ${h} Hinweis${h===1?'':'e'}`:''}`:'Noch keine Räume: „Raum“ an den Proben angeben (kommt aus LabelKit) oder Räume ohne Probe hinzufügen.';
  if($<HTMLDialogElement>('raumbuch-dialog').open)renderRaumbuch();
}
function renderRaumbuch(){
  if(!project)return;$('raumbuch-termine').hidden=!terminUI.aktiv();   // 2.7.0 (T9): Raumbuch bleibt über alle Termine – sagen
  // Wird neu gezeichnet, während jemand tippt (z. B. Sicherung im Hintergrund), bleiben Fokus, getippter Text und Cursor erhalten.
  const active=document.activeElement as HTMLElement|null,focus=active?.closest('#raumbuch-rows')?{k:active.dataset.k,f:active.dataset.f,value:(active as HTMLInputElement).value,a:(active as HTMLInputElement).selectionStart,b:(active as HTMLInputElement).selectionEnd}:null;
  const st:RaumbuchStand=raumbuchStand(project);raumbuchRows=st.rows;
  const hints=pruefhinweise(st),merges=st.doppelt.map(([a,b])=>{const [von,nach]=a.probes.length>b.probes.length||(a.probes.length===b.probes.length&&a.name.length>=b.name.length)?[b,a]:[a,b];return {von,nach};});
  $('raumbuch-hints').replaceChildren(...hints.map(h=>{const p=document.createElement('p');p.className='tiny raumbuch-hint';p.textContent=h.text+(h.detail?`: ${h.detail}`:'');return p;}),
    ...merges.map(({von,nach},i)=>{const b=document.createElement('button');b.type='button';b.className='raumbuch-merge';b.dataset.merge=String(i);b.textContent=`„${von.name}“ als „${nach.name}“ zusammenführen${von.floor?` (${von.floor})`:''}`;b.onclick=()=>{if(!project||busy)return;mutate(p=>mergeRaum(p,von,nach));};return b;}));
  const el=(tag:string,attrs:Record<string,string>={},text='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e;};
  const rows=st.rows.map((r,i)=>{
    const tr=el('tr',{'data-row':String(i)});if(r.auffaellig)tr.classList.add('auffaellig');
    tr.append(el('td',{},r.floor||'–'),el('td',{class:'raum'},r.name));
    const bef=el('td',{class:'befund'});for(const line of [...r.probes.map(x=>`${x.label}${x.wert?` ${x.wert}`:' (Wert ausstehend)'}${x.flaeche?` · ${x.flaeche}`:''}${x.placed?'':' (nicht im Plan)'}`),...(r.brandherd?['Brandherd']:[])]){bef.append(el('div',{},line));}
    if(!bef.childNodes.length)bef.textContent='–';
    tr.append(bef,el('td',{},r.bewertung||'–'));
    const stTd=el('td');
    if(r.sampled)stTd.textContent='beprobt';
    else{const sel=el('select',{'data-k':r.key,'data-f':'status','aria-label':`Status ${r.name}`}) as HTMLSelectElement;for(const s of RAUM_STATUS){const o=el('option',{value:s},STATUS_TEXT[s]) as HTMLOptionElement;sel.append(o);}if(r.brandherd){sel.prepend(el('option',{value:''},'– (Brandherd)'));}sel.value=r.status||'';stTd.append(sel);}
    const mass=el('input',{'data-k':r.key,'data-f':'massnahme',list:'raumbuch-massnahmen',maxlength:'500','aria-label':`Maßnahme ${r.name}`,placeholder:r.auffaellig?'Maßnahme eintragen':''}) as HTMLInputElement;mass.value=r.massnahme;if(r.auffaellig&&!r.massnahme)mass.classList.add('missing');
    const bem=el('input',{'data-k':r.key,'data-f':'bemerkung',maxlength:'500','aria-label':`Bemerkung ${r.name}`}) as HTMLInputElement;bem.value=r.bemerkung;
    const tdM=el('td');tdM.append(mass);const tdB=el('td');tdB.append(bem);const tdX=el('td');
    if(!r.sampled&&!r.brandherd){const x=el('button',{type:'button','data-remove':String(i),'aria-label':`${r.name} entfernen`,title:'Raum entfernen'},'✕');tdX.append(x);}
    tr.append(stTd,tdM,tdB,tdX);return tr;
  });
  $('raumbuch-rows').replaceChildren(...rows);
  if(!rows.length){const tr=el('tr');tr.append(el('td',{colspan:'8',class:'tiny'},'Noch keine Räume. „Raum“ steht an den Proben (aus LabelKit oder im Feld „Raum“ unter Markierungen).'));$('raumbuch-rows').append(tr);}
  const floors=[...new Set([...Array.from({length:sheetCount(project)},(_,i)=>floorName(project!,i)),...st.rows.map(r=>r.floor)].filter(Boolean))];
  $('raumbuch-floors').replaceChildren(...floors.map(f=>el('option',{value:f})));
  $('raumbuch-massnahmen').replaceChildren(...[...new Set([...massnahmenVorschlaege(),'keine Maßnahme erforderlich'])].map(v=>el('option',{value:v})));
  if(focus){const t=$('raumbuch-rows').querySelector<HTMLInputElement>(`[data-k="${CSS.escape(focus.k||'')}"][data-f="${focus.f}"]`);
    if(t){if(t instanceof HTMLInputElement&&typeof focus.value==='string'&&t.value!==focus.value){t.value=focus.value;t.classList.remove('missing');t.dataset.nachgetragen='1';}t.focus();if(t instanceof HTMLInputElement&&focus.a!=null)try{t.setSelectionRange(focus.a,focus.b??focus.a);}catch{/* select */}}}
}
// Nach dem Neuzeichnen übernommener Text gilt für den Browser nicht als Eingabe: beim Verlassen des Felds selbst speichern.
$('raumbuch-rows').addEventListener('focusout',e=>{const t=e.target as HTMLInputElement;if(t.dataset?.nachgetragen){delete t.dataset.nachgetragen;t.dispatchEvent(new Event('change',{bubbles:true}));}});
$('raumbuch-rows').addEventListener('input',e=>{const t=e.target as HTMLInputElement;if(t.dataset?.nachgetragen)delete t.dataset.nachgetragen;});
$('raumbuch-rows').addEventListener('change',e=>{
  const t=e.target as HTMLInputElement|HTMLSelectElement;if(!project||!t.dataset.f)return;
  const row=raumbuchRows.find(r=>r.key===t.dataset.k);if(!row)return;
  const v=t.value;if(t.dataset.f==='massnahme')merkeMassnahme(v);
  mutate(p=>setEintrag(p,row,t.dataset.f==='status'?{status:(v||undefined) as RaumStatus|undefined}:{[t.dataset.f!]:v}));
});
$('raumbuch-rows').addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-remove]');if(!b||!project)return;const r=raumbuchRows[Number(b.dataset.remove)];if(r)mutate(p=>removeRaum(p,r.floor,r.name));});
$('raumbuch-add').addEventListener('submit',e=>{e.preventDefault();if(!project)return;try{const f=input('raumbuch-add-floor').value,n=input('raumbuch-add-name').value;addRaum(clone(project),f,n);mutate(p=>addRaum(p,f,n));input('raumbuch-add-name').value='';input('raumbuch-add-name').focus();}catch(err){toast((err as Error).message,true);}});
$('raumbuch-open').onclick=()=>{if(!project)return;try{input('raumbuch-anlage').value=localStorage.getItem(raumbuchKey())||'';}catch{/* ohne Speicher */}renderRaumbuch();$<HTMLDialogElement>('raumbuch-dialog').showModal();};
$('raumbuch-close').onclick=()=>$<HTMLDialogElement>('raumbuch-dialog').close();
async function raumbuchExport(kind:'docx'|'csv'){
  if(!project||busy)return;const title=input('raumbuch-anlage').value.trim()||'Anlage';try{localStorage.setItem(raumbuchKey(),title);}catch{/* ohne Speicher */}
  busy=true;const buttons=[$<HTMLButtonElement>('raumbuch-word'),$<HTMLButtonElement>('raumbuch-csv')];buttons.forEach(b=>b.disabled=true);
  try{
    if(folder&&!await flushFolder())throw Error(`Der Plan ist noch nicht in „${planPfad(folder)}“ gespeichert. Bitte „Speichern“ und erneut versuchen.`);
    const st=raumbuchStand(project);if(!st.rows.length)throw Error('Das Raumbuch ist noch leer.');
    const hints=pruefhinweise(st),created=new Date().toISOString(),app=`PlanKit ${$('app-version').textContent?.replace(/^v/,'')}`;
    const source=folder?`${planPfad(folder)}/${projectFileName(folder)}`:'PlanKit-Projekt (nicht im Projektordner)';
    const bytes=kind==='docx'?buildDocx({title:`${title}: Raumbuch`,author:app,application:app,created,blocks:raumbuchBlocks(st,{title,nr:folder?.nr||project.report||'',ort:folder?.ort||'',projectData,created,app,source,hinweis:vorlaeufigText(vorlaeufigeBerichte(project))})}):new TextEncoder().encode(raumbuchCSV(st));
    const d=new Date(),z=(n:number)=>String(n).padStart(2,'0'),date=`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`,nr=folder?.nr||project.report||'Probenplan';
    const hint=hints.length?` · ${hints.length} Hinweis${hints.length===1?'':'e'}: ${hints.map(h=>h.text).join('; ')}`:'';
    if(folder){const saved=await saveDocument(folder,taken=>raumbuchName(nr,kind,date,taken),bytes,source,app,created);toast(`Raumbuch gespeichert: ${ANNEX_DIR}/${saved.name}${hint}`,!!hints.length);}
    else{await download(new Blob([bytes],{type:kind==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'text/csv;charset=utf-8'}),raumbuchName(nr,kind,date,[]));toast(`Raumbuch erstellt${hint}`,!!hints.length);}
  }catch(e){fail(e);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
$('raumbuch-word').onclick=()=>void raumbuchExport('docx');
$('raumbuch-csv').onclick=()=>void raumbuchExport('csv');

/* Wandansichten der Bohrkerne (ab 1.26): Kerne aus der neuesten LabelKit-Datei, Werte aus dem Projekt über die P-Nummer.
   Nichts davon wird im Projekt gespeichert – die Ansicht wird jedes Mal neu berechnet. */
document.getElementById('raumbuch-open')!.insertAdjacentHTML('afterend','<button type="button" id="wand-open" title="Bohrkerne je Wand mit Tiefenprofil – aus LabelKit (Wandblatt) und den Laborwerten">Wandansichten (Bohrkerne) …</button>');
document.body.insertAdjacentHTML('beforeend','<dialog id="wand-dialog" aria-labelledby="wand-title"><span class="eyebrow">BOHRKERNE</span><h2 id="wand-title">Wandansichten</h2><p class="tiny" id="wand-quelle"></p><p id="wand-termine" class="pk-warnung" hidden>Enthält Proben aller Ortstermine.</p><div class="wand-optionen"><label>Farbe und Wert<select id="wand-p1"></select></label><label>Zweiter Wert (nur Tabelle)<select id="wand-p2"></select></label><label>Bezeichnung der Anlage<input id="wand-anlage" maxlength="60" placeholder="z. B. Anlage 6"></label></div><div id="wand-hinweise"></div><div id="wand-vorschau" class="wand-vorschau"></div><div class="dialog-actions"><button type="button" class="primary" id="wand-word">Word-Anlage speichern</button><button type="button" id="wand-csv">Tabelle für Excel (CSV)</button><button type="button" id="wand-close">Schließen</button></div></dialog>');
let wandDaten:{st:WandStand;datei:string}|null=null,wandUrls:string[]=[];
function wandKey(){return `plankit-wand-anlage:${folder?.name||''}`;}
async function wandLaden(){
  if(!project)throw Error('Kein Projekt geöffnet.');
  if(!folder)throw Error('Die Wandansichten brauchen den Projektordner (Bohrkerne aus LabelKit). Bitte das Projekt aus der Projektzentrale öffnen.');
  const lk=await labelkitProjektdatei(folder),f=lk.datei,pfad=lk.pfad;   // „Laboraufträge“ oder künftig „_Spektron/LabelKit“; nur die Datei dieses Projekts (Audit m1)
  if(!f)throw Error(lk.fremd.length?keineLabelkitDateiText(pfad,folder.nr,lk.fremd):`In „${pfad}“ liegt keine LabelKit-Datei (…_Daten.json).`);
  let daten:unknown;try{if(lk.text===null)throw Error();daten=JSON.parse(lk.text);}catch{throw Error(`„${pfad}/${f.name}“ ist nicht lesbar.`);}
  return {st:wandStand(daten,project),datei:`${pfad}/${f.name}`};
}
function wandFreigeben(){for(const u of wandUrls)URL.revokeObjectURL(u);wandUrls=[];}
function renderWand(){
  if(!project||!wandDaten)return;$('wand-termine').hidden=!terminUI.aktiv();/* 2.7.0 (T9) */const {st,datei}=wandDaten;
  const sel=(id:string,opts:string[],value:string,leer:string)=>{const s=$<HTMLSelectElement>(id);s.replaceChildren(...[leer,...opts].map((v,i)=>{const o=document.createElement('option');o.value=i?v:'';o.textContent=i?shortParameter(v):v;return o;}));s.value=opts.includes(value)?value:'';};
  const [v1,v2]=wandVorschlag(st.parameter,project.results?.parameter||''),p1=$<HTMLSelectElement>('wand-p1').dataset.wahl??v1,p2=$<HTMLSelectElement>('wand-p2').dataset.wahl??v2;
  sel('wand-p1',st.parameter,p1,st.parameter.length?'– kein Wert –':'– noch keine Laborwerte –');sel('wand-p2',st.parameter.filter(x=>x!==$<HTMLSelectElement>('wand-p1').value),p2,'– keiner –');
  const n=st.waende.reduce((a,w)=>a+w.kerne.length,0);
  $('wand-quelle').textContent=st.waende.length?`${st.waende.length} ${st.waende.length===1?'Fläche':'Flächen'} mit ${n} ${n===1?'Bohrkern':'Bohrkernen'} aus ${datei}. Messwerte aus dem Plan (Prüfbericht importiert, über die Probennummer).`:`In ${datei} gibt es keine Bohrkerne mit Bezeichnung nach AidKit (z. B. EG-WZ-B-7-T2).`;
  const parameter=$<HTMLSelectElement>('wand-p1').value;
  $('wand-hinweise').replaceChildren(...[vorlaeufigText(vorlaeufigeBerichte(project)),...wandHinweise(st,parameter)].filter(Boolean).map(h=>{const p=document.createElement('p');p.className='tiny raumbuch-hint';p.textContent=h;return p;}));
  wandFreigeben();
  $('wand-vorschau').replaceChildren(...st.waende.map(w=>{const b=wandSvg(project!,w,parameter,{anteil:kwPaar(parameter,$<HTMLSelectElement>('wand-p2').value)}),u=URL.createObjectURL(new Blob([b.svg],{type:'image/svg+xml'}));wandUrls.push(u);const img=document.createElement('img');img.src=u;img.alt=`Wandansicht ${w.key}`;img.width=b.width;img.height=b.height;return img;}));
  $<HTMLButtonElement>('wand-word').disabled=$<HTMLButtonElement>('wand-csv').disabled=!st.waende.length&&!st.referenz.length;
}
for(const id of ['wand-p1','wand-p2'])$(id).addEventListener('change',()=>{$(id).dataset.wahl=$<HTMLSelectElement>(id).value;renderWand();});
$('wand-open').onclick=async()=>{
  if(!project||busy)return;
  try{wandDaten=await wandLaden();}catch(e){fail(e);return;}
  delete $('wand-p1').dataset.wahl;delete $('wand-p2').dataset.wahl;
  try{input('wand-anlage').value=localStorage.getItem(wandKey())||'';}catch{/* ohne Speicher */}
  renderWand();$<HTMLDialogElement>('wand-dialog').showModal();
};
$('wand-close').onclick=()=>$<HTMLDialogElement>('wand-dialog').close();
$('wand-dialog').addEventListener('close',()=>{wandFreigeben();$('wand-vorschau').replaceChildren();});
/** SVG → PNG (doppelte Auflösung) für die Word-Anlage. */
async function svgPng(svg:string,w:number,h:number,scale=2):Promise<WandBildDatei>{
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));let c:HTMLCanvasElement|null=document.createElement('canvas');
  try{const img=new Image();img.src=url;await img.decode();c.width=w*scale;c.height=h*scale;const g=c.getContext('2d');if(!g)throw Error('Kein Bildspeicher verfügbar.');g.drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise<Blob>((res,rej)=>c!.toBlob(b=>b?res(b):rej(Error('Der Browser konnte das Bild nicht erzeugen.')),'image/png'));
    return {data:new Uint8Array(await blob.arrayBuffer()),ext:'png',widthPx:c.width,heightPx:c.height};}
  finally{URL.revokeObjectURL(url);if(c){c.width=1;c.height=1;}c=null;}
}
async function wandExport(kind:'docx'|'csv'){
  if(!project||busy)return;const title=input('wand-anlage').value.trim()||'Anlage';try{localStorage.setItem(wandKey(),title);}catch{/* ohne Speicher */}
  busy=true;const buttons=[$<HTMLButtonElement>('wand-word'),$<HTMLButtonElement>('wand-csv')];buttons.forEach(b=>b.disabled=true);
  try{
    if(folder&&!await flushFolder())throw Error(`Der Plan ist noch nicht in „${planPfad(folder)}“ gespeichert. Bitte „Speichern“ und erneut versuchen.`);
    wandDaten=await wandLaden();const {st,datei}=wandDaten,p1=$<HTMLSelectElement>('wand-p1').value,p2=$<HTMLSelectElement>('wand-p2').value;
    if(!st.waende.length&&!st.referenz.length)throw Error('Keine Bohrkerne zum Darstellen.');
    const created=new Date().toISOString(),app=`PlanKit ${$('app-version').textContent?.replace(/^v/,'')}`,source=folder?`${planPfad(folder)}/${projectFileName(folder)}`:'PlanKit-Projekt';
    let bytes:Uint8Array;
    if(kind==='docx'){const bilder=new Map<string,WandBildDatei>();for(const w of st.waende){const b=wandSvg(project,w,p1,{titel:false,anteil:kwPaar(p1,p2)});bilder.set(w.key,await svgPng(b.svg,b.width,b.height));}
      bytes=buildDocx({title:`${title}: Bohrkerne – Wandansichten`,author:app,application:app,created,blocks:wandBlocks(project,st,bilder,p1,p2,{title,nr:folder?.nr||project.report||'',ort:folder?.ort||'',projectData,created,app,source,labelkit:datei,hinweis:vorlaeufigText(vorlaeufigeBerichte(project))})});}
    else bytes=new TextEncoder().encode(wandCSV(project,st,p1,p2));
    const d=new Date(),z=(n:number)=>String(n).padStart(2,'0'),date=`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`,nr=folder?.nr||project.report||'Probenplan';
    const hints=wandHinweise(st,p1),hint=hints.length?` · ${hints.length} Hinweis${hints.length===1?'':'e'}`:'';
    const saved=await saveDocument(folder!,taken=>wandName(nr,kind,date,taken),bytes,source,app,created);
    toast(`Wandansichten gespeichert: ${ANNEX_DIR}/${saved.name}${hint}`,!!hints.length);renderWand();
  }catch(e){fail(e);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
$('wand-word').onclick=()=>void wandExport('docx');
$('wand-csv').onclick=()=>void wandExport('csv');
function updateLabelUI(){const s=$('label-section');s.hidden=!project;if(!project)return;input('auto-labels').checked=autoLabels(project.plan);input('value-labels').checked=valueLabels(project.plan);input('surface-bars').checked=surfaceBars(project.plan);
  const manual=project.markers.filter(m=>m.kind==='sample'&&Math.hypot(m.x-m.lx,m.y-m.ly)>.01).length;$<HTMLButtonElement>('labels-reset').disabled=!manual;$('labels-reset').textContent=manual?`Schilder neu anordnen (${manual} von Hand)`:'Schilder neu anordnen';
  {const proben=project.markers.filter(m=>m.kind==='sample'),ohne=proben.filter(m=>!m.surface||m.surface==='other').length,el=$('surface-missing');
   const zeigen=surfaceBars(project.plan)&&proben.length>0&&ohne===proben.length;el.hidden=!zeigen;
   el.textContent=zeigen?'Keine Probe dieses Plans hat eine Oberflächenart. Sie kommt aus LabelKit („Oberflächenart“) – über ResultKit erst ab ResultKit 1.5: dort „Erneut übernehmen“, dann hier „Proben übernehmen …“ → Prüfbericht → „Alle Konflikte: Aktualisieren“. Oder je Probe unter „Markierungen“ wählen.':'';}
  $('value-labels-note').textContent=hasValues(project)?'In der Ergebniskarte: Wertkästchen je Probe mit Wert wie im Prüfbericht, Einheit und Kategorie.':'Erst nach dem Import von Messwerten sichtbar (Ergebniskarte).';}
function setLabelOption(kind:'auto'|'values'|'surface',on:boolean){if(!project||cropping)return;
  mutate(p=>{if(kind==='surface'){if(on)delete p.plan.surfaceBars;else p.plan.surfaceBars=false;}else if(kind==='auto'){if(on)delete p.plan.autoLabels;else p.plan.autoLabels=false;}else{if(on)p.plan.valueLabels=true;else delete p.plan.valueLabels;}});
  if(kind==='values'&&on&&!showResults&&hasValues(project))toast('Messwerte erscheinen in der Ergebniskarte („Ergebnisfarben zeigen“ unter der Probenliste, Taste K) und im Export „Ergebniskarte“.');}
input('auto-labels').onchange=()=>setLabelOption('auto',input('auto-labels').checked);
input('value-labels').onchange=()=>setLabelOption('values',input('value-labels').checked);
input('surface-bars').onchange=()=>setLabelOption('surface',input('surface-bars').checked);
input('values-export').onchange=()=>setLabelOption('values',input('values-export').checked);
$('labels-reset').onclick=()=>{if(!project)return;const n=project.markers.filter(m=>m.kind==='sample'&&Math.hypot(m.x-m.lx,m.y-m.ly)>.01).length;if(!n)return;
  mutate(p=>{for(const m of p.markers)if(m.kind==='sample'){m.lx=m.x;m.ly=m.y;}});toast(`${n} Schild${n===1?'':'er'} wieder automatisch platziert. Rückgängig mit Strg+Z.`);};
function updateSizeUI(){const s=$('size-section');s.hidden=!project;if(!project)return;const pct=Math.round(markerScale(project)*100);input('marker-size').value=String(pct);$('size-value').textContent=`${pct} %`;}
/** Ändert die Punktgröße des aktuellen Plans. Aufeinanderfolgende Änderungen (Ziehen, Tastenwiederholung) ergeben einen Rückgängig-Schritt. */
function setMarkerScale(value:number){
  if(!project||cropping)return;const v=Math.min(MARKER_SCALE.max,Math.max(MARKER_SCALE.min,Math.round(value*20)/20));if(v===markerScale(project))return;
  if(Date.now()-sizeUndoAt>1200)history.push(project);sizeUndoAt=Date.now();
  if(v===1)delete project.plan.markerScale;else project.plan.markerScale=v;
  renderMarkers();updateSizeUI();clearTimeout(sizeTimer);sizeTimer=window.setTimeout(()=>{if(project)changed();},300);
}
input('marker-size').addEventListener('input',()=>setMarkerScale(Number(input('marker-size').value)/100));
// Nach dem Ziehen den Fokus abgeben, damit < > und Strg+Z sofort wieder funktionieren (Tastaturbedienung per Pfeiltasten bleibt möglich).
input('marker-size').addEventListener('pointerup',()=>input('marker-size').blur());
$('size-reset').onclick=()=>setMarkerScale(1);
// Maßstab je Plan (zwei Punkte + wahre Länge) und optionaler Nordpfeil für das maßstäbliche PDF.
$('size-section').insertAdjacentHTML('afterend','<section class="size-section" id="scale-section" hidden><div class="section-heading"><h2>Maßstab &amp; Norden</h2><span id="scale-value" class="size-value">–</span></div><p class="tiny" id="scale-status"></p><div class="size-row"><button id="measure-start" class="tb" title="Zwei Punkte einer bekannten Strecke anklicken, dann die Länge eingeben">📏 Strecke messen …</button><button id="scale-clear" class="tb" hidden>Maßstab entfernen</button></div><label class="check-row"><input type="checkbox" id="north-on"> Nordpfeil im PDF</label><div class="size-row" id="north-controls" hidden><button id="north-left" class="tb" title="15° gegen den Uhrzeigersinn">↺</button><input id="north-angle" type="number" min="0" max="359" step="1" aria-label="Nordrichtung in Grad (0 = oben, 90 = rechts)"><span>°</span><button id="north-right" class="tb" title="15° im Uhrzeigersinn">↻</button><svg id="north-preview" viewBox="-12 -12 24 24" width="28" height="28" aria-hidden="true"><circle r="11" fill="none" stroke="currentColor" stroke-width="1"/><g id="north-needle"><path d="M0-9 3 6 0 3Z" fill="none" stroke="currentColor" stroke-width="1"/><path d="M0-9-3 6 0 3Z" fill="currentColor"/></g></svg></div><p class="tiny">Gilt je Plan. Norden: 0° = oben, 90° = rechts; beim Drehen des Plans dreht der Pfeil mit.</p></section>');
document.body.insertAdjacentHTML('beforeend','<dialog id="measure-dialog" aria-labelledby="measure-title"><form method="dialog" id="measure-form"><span class="eyebrow">MASSSTAB</span><h2 id="measure-title">Wie lang ist diese Strecke in Wirklichkeit?</h2><label>Länge in Metern<input id="measure-length" inputmode="decimal" autocomplete="off" placeholder="z. B. 4,85"></label><p class="tiny" id="measure-info"></p><p class="tiny error-text" id="measure-error" hidden></p><div class="dialog-actions"><button value="ok" class="primary" id="measure-ok">Maßstab übernehmen</button><button value="cancel" id="measure-cancel">Abbrechen</button></div></form></dialog>');
const measureLayer=document.createElementNS(ns,'g');measureLayer.id='measure-layer';measureLayer.setAttribute('pointer-events','none');svg.append(measureLayer);
const deNum=(n:number,digits=2)=>n.toLocaleString('de-DE',{maximumFractionDigits:digits});
/** Deutsche oder internationale Dezimalzahl (4,85 oder 4.85), ohne Tausendertrennzeichen. */
function parseMeters(text:string){const t=text.trim().replace(/\s*m$/i,'');if(!/^\d{1,6}([.,]\d{1,4})?$/.test(t))return null;const v=Number(t.replace(',','.'));return v>0&&v<=100_000?v:null;}
function renderMeasure(){
  if(!measurePoints.length){measureLayer.innerHTML='';return;}
  const r=camera.width/Math.max(1,svg.clientWidth)*6,[a,b]=measurePoints;
  measureLayer.innerHTML=`${b?`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="white" stroke-width="${r*.9}"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#c0392b" stroke-width="${r*.4}" stroke-dasharray="${r*1.5} ${r}"/>`:''}${measurePoints.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="white" stroke="#c0392b" stroke-width="${r*.4}"/>`).join('')}`;
}
function measureClick(pt:Point){
  if(!project)return;if(pt.x<0||pt.y<0||pt.x>project.plan.width||pt.y>project.plan.height){toast('Bitte innerhalb des Grundrisses messen.');return;}
  if(measurePoints.length>=2)measurePoints=[];measurePoints.push(pt);renderMeasure();
  if(measurePoints.length===1){$('mode-hint').textContent='Strecke messen: zweiten Punkt anklicken · Esc bricht ab';return;}
  const units=Math.hypot(measurePoints[1].x-measurePoints[0].x,measurePoints[1].y-measurePoints[0].y);
  if(units<Math.max(project.plan.width,project.plan.height)/200){measurePoints=[pt];renderMeasure();toast('Die Punkte liegen zu dicht beieinander. Bitte eine möglichst lange bekannte Strecke wählen.');return;}
  const mpu=metersPerUnit(project.plan);input('measure-length').value=mpu?deNum(units*mpu):'';
  $('measure-info').textContent=mpu?`Nach dem bisherigen Maßstab: ${deNum(units*mpu)} m. Zum Prüfen einfach abbrechen.`:'Je länger die Strecke, desto genauer der Maßstab – z. B. eine ganze Wand statt einer Tür.';
  $('measure-error').hidden=true;$<HTMLDialogElement>('measure-dialog').showModal();input('measure-length').select();
}
$('measure-form').addEventListener('submit',e=>{const submitter=(e as SubmitEvent).submitter as HTMLButtonElement|null;if(submitter?.value==='cancel')return;if(parseMeters(input('measure-length').value)===null){e.preventDefault();$('measure-error').textContent='Bitte eine Länge in Metern eingeben, z. B. 4,85.';$('measure-error').hidden=false;}});
$('measure-dialog').addEventListener('close',()=>{
  const dialog=$<HTMLDialogElement>('measure-dialog'),meters=parseMeters(input('measure-length').value);
  if(dialog.returnValue==='ok'&&meters!==null&&project&&measurePoints.length===2){const units=Math.hypot(measurePoints[1].x-measurePoints[0].x,measurePoints[1].y-measurePoints[0].y);
    mutate(p=>{p.plan.calibration={units,meters};});const b=bounds(project),mpu=meters/units;setMode('navigate');toast(`Maßstab gesetzt: Plan ca. ${deNum(b.width*mpu,1)} × ${deNum(b.height*mpu,1)} m. Rückgängig mit Strg+Z.`);}
  else{measurePoints=[];renderMeasure();if(mode==='measure')$('mode-hint').textContent='Strecke messen: ersten Punkt anklicken · Esc bricht ab';}
  dialog.returnValue='';
});
$('measure-start').onclick=()=>{if(!project||busy||cropping)return;if(project.plan.sketch?.schematic){toast('Die Skizze ist „nicht maßstäblich“. Zum Messen in der Skizze den Haken „Skizze – nicht maßstäblich“ entfernen – dann gilt der Maßstab der Skizze.',true);return;}setMode('measure');measurePoints=[];renderMeasure();toast('Zwei Punkte einer bekannten Strecke anklicken.');};
$('scale-clear').onclick=()=>{if(project?.plan.calibration)mutate(p=>{delete p.plan.calibration;});};
function setNorth(value:number|null){if(!project)return;const v=value===null?null:((Math.round(value)%360)+360)%360;if(v===northAngle(project.plan))return;mutate(p=>{if(v===null)delete p.plan.north;else p.plan.north=v;});}
input('north-on').addEventListener('change',()=>setNorth(input('north-on').checked?0:null));
input('north-angle').addEventListener('change',()=>{const v=Number(input('north-angle').value);if(Number.isFinite(v))setNorth(v);else updateScaleUI();});
$('north-left').onclick=()=>setNorth((northAngle(project!.plan)??0)-15);$('north-right').onclick=()=>setNorth((northAngle(project!.plan)??0)+15);
function updateScaleUI(){
  const sec=$('scale-section');sec.hidden=!project;if(!project)return;const plan=project.plan,mpu=metersPerUnit(plan),north=northAngle(plan);
  $('scale-value').textContent=mpu?'kalibriert':'–';$('scale-clear').hidden=!mpu;
  if(mpu){const b=bounds(project);$('scale-status').textContent=`Gemessen: ${deNum(plan.calibration!.meters)} m. Plan ca. ${deNum(b.width*mpu,1)} × ${deNum(b.height*mpu,1)} m. Prüfen: erneut messen, der bisherige Wert wird angezeigt.`;}
  else $('scale-status').textContent=plan.sketch?.schematic?'Skizze – nicht maßstäblich: kein Maßstab. Für einen Maßstab in der Skizze den Haken „nicht maßstäblich“ entfernen.':'Nicht kalibriert. Für maßstäbliche PDFs eine bekannte Strecke messen, z. B. eine Wandlänge.';
  $<HTMLButtonElement>('measure-start').disabled=!!plan.sketch?.schematic;
  input('north-on').checked=north!==null;$('north-controls').hidden=north===null;if(north!==null&&document.activeElement!==$('north-angle'))input('north-angle').value=String(Math.round(north));
  $('north-needle').setAttribute('transform',`rotate(${north??0})`);
}
document.querySelector('.panel-scroll')!.insertAdjacentHTML('afterbegin','<section class="results-section" id="results-section" hidden><div class="section-heading"><h2>Ergebniskarte</h2></div><label>Bewerteter Parameter<select id="result-param"></select></label><label>Nutzung / Referenz<select id="result-usage"><option value="">Eigene / FotoKit-Skala</option><option value="residential">VdS 2357 · Wohn-/Büroräume · 10 µg/m²</option><option value="industrial">VdS 2357 · Industrie · 100 µg/m²</option></select></label><p class="tiny" id="result-usage-hint" hidden></p><p class="tiny result-vorlaeufig" id="result-auto-hint" hidden></p><p class="tiny result-vorlaeufig" id="result-vorlaeufig" hidden></p><div id="result-scales"></div><p class="tiny">Kategorien aufsteigend: Ein Wert gehört zur letzten Kategorie, deren „ab“-Wert er erreicht; Unter BG nur bei „unter BG“ oder „&lt;“ mit gültiger Zahl. n.n.: Nicht nachgewiesen. n.b.: Nicht bestimmt / Bedeutung prüfen. Diese Angaben sind keine gemessenen Nullwerte; fehlerhafte „&lt;“-Angaben bleiben ohne Bewertung. Mehrdeutige Zahlen (z. B. 1.234) bleiben ohne Bewertung. Die Skalen gelten auch für die Ergebnistabelle in FotoKit. Farben werden im Projekt gespeichert. VdS 2357: Hintergrundreferenzen nur für Σ16 EPA-PAK auf Oberflächen, keine pauschalen Freigabe- oder Sanierungsgrenzwerte. Originalwerte und Einheiten bleiben erhalten.</p></section>');
document.querySelector('.canvas-footer')!.insertAdjacentHTML('beforeend','<span id="result-legend" hidden></span>');
let resultSignature='';
/** Die Farblegende liegt auf der Karte: Wird sie ein-, ausgeblendet oder höher, den eingepassten Plan neu in den freien Teil legen. */
let legendeHoehe=0;
function legendeEinpassen(){const h=$('result-legend').offsetHeight;if(h!==legendeHoehe){legendeHoehe=h;nachEinpassen();}}
/** Ergebniskarte angelegt, bevor _Projekt.json gelesen war: die Nutzung wählt die Referenz nach, solange niemand selbst gewählt hat. */
let autoUsageFor='';
function renderResults(){
  const p=project,available=!!p&&hasValues(p);$<HTMLButtonElement>('results-toggle').disabled=!available||busy;
  if(!available&&showResults)showResults=false;
  {const tt=$<HTMLButtonElement>('trace-toggle'),da=!!p?.plan.trace&&!traceLeer(p.plan.trace);tt.hidden=!da;tt.disabled=busy;tt.setAttribute('aria-pressed',String(da&&showTrace));const tv=$<HTMLButtonElement>('trace-vergleich');tv.hidden=nichtsZuPruefen(p?.plan.trace);tv.disabled=busy||cropping;}   // Schalter auch bei einer Nachzeichnung nur aus Objekten; der Vergleich braucht Räume
  $('results-toggle').setAttribute('aria-pressed',String(showResults));$('results-section').hidden=!showResults;
  $('view-field').hidden=!p;const opt=$<HTMLOptionElement>('view-results');opt.disabled=!available;opt.textContent=available?'Ergebniskarte':'Ergebniskarte (erst nach Import der Laborwerte)';if(!available)input('view').value='plan';
  const legend=$('result-legend');legend.hidden=!showResults;requestAnimationFrame(legendeEinpassen);
  if(!p||!showResults){resultSignature='';return;}
  const settings=p.results,list=parameters(p),rated=rateMarkers(p);
  const vorsatz=rated.groups.filter(g=>g.scale).length>1;
  // Mehrere Probenarten: je Art der Name einmal, dahinter kurz die Bereiche (voller Kategoriename als Tooltip).
  legend.innerHTML=rated.groups.flatMap(g=>{if(!g.scale)return [];if(!vorsatz)return g.cats.map(c=>`<span><i style="background:${c.color}"></i>${escape(c.name)}</span>`);
    const kurz=(i:number)=>{const t=rangeText(g.scale!,i,g.unit);return t==='laut Prüfbericht'?g.cats[i].name:t;};
    return [`<span class="legend-art"><b>${escape(shortParameter(g.parameter).replace(/\s*\(Cl\)$/,''))}</b>${g.cats.map((c,i)=>`<span title="${escape(c.name)}"><i style="background:${c.color}"></i>${escape(kurz(i))}</span>`).join('')}</span>`];}).join('')+qualifierGroups(rated).map(g=>`<span><i style="background:${g.color}"></i>${escape(g.name)}</span>`).join('')+(rated.unrated.length?`<span><i style="background:${UNRATED}"></i>ohne Bewertung</span>`:'');
  const signature=JSON.stringify([getNutzung(),settings,list,rated.groups.map(g=>g.cats.map(c=>c.labels)),rated.unrated,rated.below,rated.notDetected,rated.notDetermined,rated.pakBelow]);if(signature===resultSignature)return;resultSignature=signature;
  const select=input('result-param') as unknown as HTMLSelectElement;select.innerHTML=`<option value="${AUTO_PARAM}">Automatisch – je Probenart (Σ16 EPA-PAK, Chlorid, Asbest)</option><optgroup label="Nur ein Parameter">${list.map(x=>`<option value="${escape(x)}">${escape(x)}</option>`).join('')}</optgroup>`;select.value=settings?.parameter||AUTO_PARAM;
  (input('result-usage') as unknown as HTMLSelectElement).value=settings?.usage||'';
  {const n=getNutzung(),u=usageFromNutzung(n),hint=$('result-usage-hint');hint.hidden=!n;hint.textContent=n?`Nutzung laut Projektdaten: ${n}${u&&u!==settings?.usage?' – passende Referenz: '+(u==='industrial'?'Industrie':'Wohn-/Büroräume'):''}`:'';}
  {const el=$('result-auto-hint'),arten=new Set(paramUnits(p,AUTO_PARAM).map(x=>shortParameter(x.parameter)));const zeigen=settings?.parameter!==AUTO_PARAM&&arten.size>1;el.hidden=!zeigen;el.textContent=zeigen?`Im Plan sind ${[...arten].join(', ')} – „Automatisch – je Probenart“ färbt alle zugleich.`:'';}
  {const t=vorlaeufigText(vorlaeufigeBerichte(p)),el=$('result-vorlaeufig');el.hidden=!t;el.textContent=t?`⚠ ${t}`:'';}
  const parameter=settings?.parameter||'';
  $('result-scales').innerHTML=paramUnits(p,parameter).map(({parameter,unit})=>{
    const key=scaleKey(parameter,unit),eff=scaleFor(settings,parameter,unit),scale=eff.scale,group=rated.groups.find(g=>g.key===key);
    if(parameter===ASBEST_PARAM&&!unit&&scale)return `<div class="result-scale"><h3>Asbest</h3><p class="tiny">Befund wie im Prüfbericht (Asbestart, Gehalt) – nicht änderbar.</p>${scale.cats.map((c,i)=>`<p class="tiny"><i class="scale-dot" style="background:${c.color}"></i> ${escape(c.name)}${group?.cats[i]?.labels.length?` · ${escape(group.cats[i].labels.join(', '))}`:''}</p>`).join('')}</div>`;
    let herkunft=eff.vds?(eff.angepasst?`<p class="tiny">Angepasst aus „${escape(eff.vds.name)}“ – gilt nur in diesem Projekt.</p>`:`<p class="tiny">VdS-Referenz „${escape(eff.vds.name)}“. Änderungen hier ergeben eine angepasste Skala für dieses Projekt.</p>`):settings?.usage?'<p class="tiny">Keine VdS-Referenz für diesen Parameter / diese Einheit – es gilt die eigene Skala.</p>':'';
    {const o=eff.vds?.cats.find(c=>c.ueber);if(o)herkunft+=`<p class="tiny">Genau ${escape(o.from.toLocaleString('de-DE'))} ${escape(unit)} zählt noch „im Bereich“ (VdS 2357: 5–10 µg/cm²), „oberhalb“ erst darüber – auch in einer angepassten Skala mit denselben Grenzen. Mit anderen Grenzen zählt jede Kategorie ab ihrem „ab“-Wert.</p>`;}   // KORROSION-CHLORID v2
    if(!scale)return `<div class="result-scale" data-key="${escape(key)}"><h3>${escape(shortParameter(parameter))} in ${escape(unit||'(ohne Einheit)')}</h3>${herkunft}<p class="tiny">Noch keine Bewertungsskala – die Proben bleiben grau.</p><div class="inspector-actions"><button data-scale-new>Skala anlegen</button>${fromShared(key)?'<button data-scale-shared>Aus FotoKit übernehmen</button>':''}</div></div>`;
    return `<div class="result-scale" data-key="${escape(key)}"><h3>${escape(shortParameter(parameter))} in ${escape(unit||'(ohne Einheit)')}</h3>${herkunft}<label class="scale-name">Name der Skala <span class="optional">optional</span><input data-scale-name maxlength="160" value="${escape(scale.name)}" placeholder="z. B. PAK Wischproben, Stand 10/2026"></label>
      <table class="scale-table"><thead><tr><th></th><th>Kategorie</th><th>ab ${escape(unit)}</th><th></th></tr></thead><tbody>${scale.cats.map((c,i)=>`<tr data-cat="${i}"><td><input type="color" data-cat-color value="${c.color}" aria-label="Farbe ${escape(c.name)}"></td><td><input data-cat-name maxlength="60" value="${escape(c.name)}" aria-label="Kategorie ${i+1}"></td><td><input data-cat-from type="number" step="any" min="0" value="${c.from}" ${i===0?'disabled':''} aria-label="ab-Wert Kategorie ${i+1}"></td><td>${i?`<button data-cat-del title="Kategorie entfernen" aria-label="Kategorie entfernen">×</button>`:''}</td></tr><tr class="cat-samples"><td></td><td colspan="3">${escape(rangeText(scale,i,unit))}${group?.cats[i]?.labels.length?` · ${escape(group.cats[i].labels.join(', '))}`:''}</td></tr>`).join('')}</tbody></table>
      <div class="inspector-actions"><button data-cat-add ${scale.cats.length>=12?'disabled':''}>＋ Kategorie</button><button data-scale-auto title="Farben von grün (unterste) bis rot (oberste Kategorie)">Farben automatisch</button>${eff.vds?(eff.angepasst?'<button data-scale-del>Zurück zur VdS-Referenz</button>':''):'<button data-scale-del class="danger">Skala entfernen</button>'}</div></div>`;
  }).join('')+qualifierGroups(rated).map(g=>`<p class="tiny">${escape(g.name)}: ${escape(g.labels.join(', '))}</p>`).join('')+(rated.unrated.length?`<p class="tiny">Ohne Bewertung (grau): ${escape(rated.unrated.join(', '))}</p>`:'');
}
const keyParts=(key:string)=>{const i=key.lastIndexOf('|');return [key.slice(0,i),key.slice(i+1)] as const;};
/** Skala speichern. Bei einer VdS-Referenz wird daraus eine angepasste Skala (nur im Projekt, nicht für FotoKit); null führt zur Referenz zurück. */
function setScale(key:string,scale:Scale|null){if(!project?.results)return;const [parameter,unit]=keyParts(key);if(parameter===ASBEST_PARAM&&!unit)return;const vds=!!scaleFor(project.results,parameter,unit).vds;
  mutate(p=>{const r=p.results!;
    if(vds){const v={...r.vds};if(scale)v[key]=ohneUeber(scale);else delete v[key];if(Object.keys(v).length)r.vds=v;else delete r.vds;}
    else if(scale)r.scales[key]=ohneUeber(scale);else delete r.scales[key];});   // `ueber` nur im Speicher (KORROSION-CHLORID v2)
  if(!vds)saveShared(key,scale);}
function currentScale(key:string){const [parameter,unit]=keyParts(key);return scaleFor(project?.results,parameter,unit).scale;}
function recolor(scale:Scale):Scale{const colors=autoColors(scale.cats.length);return {...scale,cats:scale.cats.map((c,i)=>({...c,color:colors[i]}))};}
/** Einstellungen der Ergebniskarte ergänzen (Parameter, Skalen, Nutzung nachwählen). true = Projekt geändert. */
function resultsVorbereiten(p:Project){const fresh=!p.results,changed=prepare(p);if(fresh&&p.results&&!p.results.usage&&!getNutzung()&&folder)autoUsageFor=folder.name;return changed;}
$('trace-vergleich').onclick=()=>zeichner?.vergleich();
$('trace-toggle').onclick=()=>{if(!project?.plan.trace||busy)return;showTrace=!showTrace;render();};
$('results-toggle').onclick=()=>{if(!project||!hasValues(project))return;resultsManual=true;showResults=!showResults;if(showResults&&resultsVorbereiten(project))persist();render();if(showResults)reveal('results-section');};
(input('result-param') as unknown as HTMLSelectElement).onchange=()=>{const value=input('result-param').value;mutate(p=>{p.results={...p.results,parameter:value,scales:p.results?.scales||{}};prepare(p);});};
(input('result-usage') as unknown as HTMLSelectElement).onchange=()=>{autoUsageFor='';const usage=input('result-usage').value;mutate(p=>{if(!p.results)return;if(usage==='residential'||usage==='industrial')p.results.usage=usage;else delete p.results.usage;});};
$('result-scales').addEventListener('click',e=>{
  const t=e.target as HTMLElement,box=t.closest<HTMLElement>('[data-key]');if(!box||!project?.results)return;const key=box.dataset.key!,scale=currentScale(key);
  if(t.closest('[data-scale-new]')){const s:Scale={name:'',cats:[{name:'unauffällig',from:0,color:''},{name:'auffällig',from:1,color:''}]};setScale(key,recolor(s));toast('Skala angelegt – „ab“-Werte und Namen bitte an Ihre Vorgaben anpassen.');}
  else if(t.closest('[data-scale-shared]')){const s=fromShared(key);if(s)setScale(key,s);}
  else if(!scale)return;
  else if(t.closest('[data-cat-add]')){const last=scale.cats[scale.cats.length-1];setScale(key,recolor({...scale,cats:[...scale.cats,{name:`Kategorie ${scale.cats.length+1}`,from:last.from>0?last.from*2:1,color:''}]}));}
  else if(t.closest('[data-cat-del]')){const i=Number(t.closest<HTMLElement>('[data-cat]')!.dataset.cat);setScale(key,recolor({...scale,cats:scale.cats.filter((_,j)=>j!==i)}));}
  else if(t.closest('[data-scale-auto]'))setScale(key,recolor(scale));
  else if(t.closest('[data-scale-del]'))setScale(key,null);
});
// Referenzwert nur durch Tippen ändern – Pfeiltasten und die kleinen Pfeile im Feld zählten ihn sonst unbemerkt um 1 weiter
$('result-scales').addEventListener('keydown',e=>{if((e.key==='ArrowUp'||e.key==='ArrowDown')&&(e.target as HTMLElement).matches('[data-cat-from]'))e.preventDefault();});
$('result-scales').addEventListener('change',e=>{
  const t=e.target as HTMLInputElement,box=t.closest<HTMLElement>('[data-key]');if(!box||!project?.results)return;const key=box.dataset.key!,scale=currentScale(key);if(!scale)return;
  if(t.matches('[data-scale-name]')){setScale(key,{...scale,name:t.value.trim().slice(0,160)});return;}
  const i=Number(t.closest<HTMLElement>('[data-cat]')?.dataset.cat);if(!Number.isInteger(i))return;const cats=scale.cats.map(c=>({...c}));
  if(t.matches('[data-cat-color]')){if(/^#[0-9a-f]{6}$/i.test(t.value))cats[i].color=t.value.toLowerCase();}
  else if(t.matches('[data-cat-name]')){const name=t.value.trim().slice(0,60);if(!name){toast('Bitte einen Namen für die Kategorie eingeben.',true);resultSignature='';render();return;}cats[i].name=name;}
  else if(t.matches('[data-cat-from]')){const v=Number(t.value);if(!Number.isFinite(v)||v<0){toast('Bitte einen Zahlenwert ≥ 0 eingeben.',true);resultSignature='';render();return;}cats[i].from=v;cats.sort((a,b)=>a.from-b.from);cats[0].from=0;}
  setScale(key,{...scale,cats});
});
document.querySelector('#help-dialog h3')!.insertAdjacentHTML('beforebegin','<h3>Ergebniskarte</h3><p>Sobald Messwerte im Plan sind, schaltet sich die Ergebniskarte selbst ein (mit „Ergebnisse“ bzw. <b>K</b> wieder aus). Standard ist „Automatisch – je Probenart“: jede Probe wird nach ihrer Art bewertet – Σ16 EPA-PAK nach der VdS-Referenz der Nutzung, Chlorid nach 5–10 µg/cm², Asbest nach dem Befund im Prüfbericht („Asbest nachgewiesen“ hellrot). Unter „Bewerteter Parameter“ lässt sich auch ein einzelner Parameter wählen. Chlorid wird nach VdS 2357 bewertet (5–10 µg/cm² korrosionschemisch relevante Größenordnung: grün unter 5, amber 5 bis unter 10, rot ab 10 µg/cm²) – unabhängig von der Nutzung; anpassbar wie die PAK-Referenz. Nach dem Import einer Labor-XML speichert PlanKit die Messwerte je Probe (nur lokal). „Ergebnisse“ in der Kopfzeile (Taste <b>K</b>) färbt die Probenmarker nach Ihrer Bewertungsskala; Proben ohne Wert oder Skala bleiben grau. Ist eine Nutzung gewählt und gibt es für den Parameter eine VdS-Referenz, gilt sie; sonst Ihre eigene Skala. Beide lassen sich bearbeiten (eine geänderte VdS-Referenz gilt nur in diesem Projekt). Parameter (Standard „Automatisch“) und Skala je Einheit stellen Sie in der Liste rechts ein – dieselben Skalen nutzt FotoKit für die Ergebnistabelle. Beim Export „Darstellung: Ergebniskarte“ wählen; die Legende nennt Kategorien, Wertebereiche und Probennummern. Ältere Projekte: dieselbe XML erneut importieren und „Aktualisieren“ wählen, dann erhalten bereits platzierte Proben ihre Werte.</p>');

// ---- Projektordner (Projektzentrale) ----
// Mit ?projekt=<Ordnername> oder „Projekt …“ arbeitet PlanKit direkt im Ordner „Pläne“ des Projekts:
// automatisches Speichern als „Probenplan <Projekt>.probenplan“, Bilder ebenfalls dorthin, Laborberichte aus „Laborergebnisse“.
let folder:ProjectFolder|null=null,folderRevision:string|null=null,folderDirty=false,folderTimer=0,folderBlocked=false,projectData:Record<string,unknown>={};
let ortGewechselt=false;   // K1: Speicherort der PlanKit-Datei hat sich seit dem Öffnen geändert → nichts mehr speichern
let folderWriting:Promise<void>=Promise.resolve();
let folderOpening=0;
const projectReader=createProjectDataReader(projectDataChanged);
(window as any).SpektronProjectData=(name:string)=>folder?.name===name?projectReader.state:null;
/** No replacement may overwrite the only browser draft of unsaved folder work. */
async function preserveUnsavedProject(){
 while(folder&&project&&folderDirty){
  const f=folder,generation=saveRevision;
  await writeProjectCopy(f,'Wiederherstellung',JSON.stringify(clone(project)));
  if(folder===f&&saveRevision===generation)return;
 }
}
const folderKey=(f:ProjectFolder)=>`projekt:${f.name}`;
const clock=(t:number)=>new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
document.querySelector('#app-version')!.insertAdjacentHTML('afterend','<button id="project-badge" class="project-badge" type="button" aria-label="Gemeinsame Projektdaten neu einlesen" hidden></button>');
$('file-actions').insertAdjacentHTML('afterbegin','<button id="open-folder" class="tb" title="Projektordner wählen (z. B. „26.0123 Köln“) – PlanKit speichert seine Arbeitsdatei in „_Spektron/PlanKit“, bei älteren Projekten in „Pläne“">📁 Projekt</button>');
$('open-folder').hidden=!folderSupported();
document.querySelector('.topbar')!.insertAdjacentHTML('afterend','<div id="project-data-warning" class="project-data-warning" role="alert" hidden><span id="project-data-warning-text"></span><button id="project-data-retry">Erneut einlesen</button></div><div id="resultkit-warning" class="project-data-warning" role="status" hidden><span id="resultkit-warning-text"></span><button id="resultkit-warning-go">Proben übernehmen …</button></div><div id="storno-hinweis" class="project-data-warning storno-hinweis" role="status" hidden></div>');
// ---- Plan hinter ResultKit? „Laborergebnisse/_Ergebnisse.json“ beim Öffnen, beim Zurückkommen ins Fenster und alle 20 s lesen;
// die Warnleiste vergleicht sie bei jedem Zeichnen mit den Prüfberichten, aus denen der Plan Werte zeigt. Nur Hinweis – nichts wird still geändert.
let resultkitStand:{folder:ProjectFolder;e:Ergebnisse}|null=null;
/* ---------- 2.9.0: bleibender Hinweis „Anlage Probenahme neu ausgeben“ (anlage-stand.ts) ----------
   Je Gruppe (ohne Termin · Ortstermin · alle Termine) die neueste eigene Anlage in „Mitteilungen“; ihr Prüfprotokoll nennt die
   Laborbericht-Dateien. Fehlt darin ein Bericht, aus dem die Proben der Gruppe heute Werte haben → Zeile in ③.
   Nur lesen; Zwischenspeicher je Anlage (Name, Größe, Zeit), damit Fokus und Änderungen nichts neu einlesen. */
let anlagenVeraltet:Veraltet[]=[],anlagenLauf=0,anlagenTimer=0;
const anlageCache=new Map<string,Quelle[]|null>();
async function anlagenPruefen():Promise<Veraltet[]>{
  const lauf=++anlagenLauf,f=folder,p=project;let out:Veraltet[]=[];
  if(f&&p)try{
    const dir=await findSubdir(f.dir,ANNEX_DIR);
    if(dir){
      const mehrere=terminUI.aktiv(),tage=new Map(terminUI.proben(p).map(x=>[x.label,x.z.tag||'']));
      const neueste=new Map<string,{name:string;file:File;n:AnlageName}>();
      for await(const h of dir.values()){
        if(h.kind!=='file')continue;const n=anlageName(h.name,f.nr);if(!n||(mehrere?!n.gruppe:!!n.gruppe))continue;   // mehrere Termine: nur Anlagen mit Termin im Namen (ab 2.7.0)
        const file=await (h as FileSystemFileHandle).getFile(),alt=neueste.get(n.gruppe);
        if(!alt||file.lastModified>alt.file.lastModified||file.lastModified===alt.file.lastModified&&(n.datum>alt.n.datum||n.datum===alt.n.datum&&n.folge>alt.n.folge))neueste.set(n.gruppe,{name:h.name,file,n});
      }
      for(const [gruppe,a] of [...neueste].sort((x,y)=>x[0].localeCompare(y[0]))){
        const heute=erwarteteBerichte(p,gruppe,l=>tage.get(l)||'');if(!heute.length)continue;
        const k=`${a.name}|${a.file.size}|${a.file.lastModified}`;let q=anlageCache.get(k);if(q===undefined){q=await anlageLesen(a.file);anlageCache.set(k,q);}
        if(q&&fehlendeBerichte(heute,q).length)out.push({datei:a.name,gespeichert:a.file.lastModified,gruppe,ohneWerte:!q.length});   // q=null: keine lesbare PlanKit-Anlage → nie ein Hinweis
      }
    }
  }catch{out=[];}
  if(lauf!==anlagenLauf)return anlagenVeraltet;
  anlagenVeraltet=out;pk?.neuAusgeben(hinweisText(out));return out;
}
function anlagenBald(){window.clearTimeout(anlagenTimer);anlagenTimer=window.setTimeout(()=>void anlagenPruefen(),600);}
async function resultkitLesen(){
  const f=folder;if(!f){resultkitStand=null;resultkitHinweisZeigen();return;}
  let e:Ergebnisse|null=null;
  try{const dir=(await ort(f.dir,'resultkit')).dir,datei=dir?await fileInfo(dir,ERGEBNIS_DATEI):null;if(datei)e=liesErgebnisse(await datei.text());}catch{e=null;}   // „Laborergebnisse“ oder künftig „_Spektron/ResultKit“   // unlesbar: meldet „Proben übernehmen …“ selbst
  if(folder!==f)return;
  resultkitStand=e&&(!e.projekt||e.projekt===f.nr)?{folder:f,e}:null;resultkitHinweisZeigen();
}
function resultkitHinweisZeigen(){
  const leiste=document.getElementById('resultkit-warning');if(!leiste)return;
  const st=resultkitStand,aktuell=!!(st&&project&&st.folder===folder);
  // 2.18.0: Zurückgenommene Prüfberichte zuerst – dafür gibt es in ResultKit nichts Neues zu übernehmen, nur etwas zu entfernen.
  const zurueck=aktuell?zurueckText(zurueckgenommen(project!,st!.e)):'';
  const hinter=aktuell&&!zurueck?hinterText(planHinterResultKit(verwendeteBerichte(project!),project!.labReports||[],st!.e)):'';
  // 2.8.0: Nur wenn die Leiste sonst stumm bliebe – Plan schon gezeichnet (Punkte aus LabelKit ohne Werte), ResultKit hat die Ergebnisse übernommen.
  const faerben=!zurueck&&!hinter&&aktuell?einfaerbenText(einfaerbbar(project!,st!.e)):'',text=zurueck||hinter||faerben,knopf=zurueck?ZURUECK_KNOPF:faerben?EINFAERBEN_KNOPF:'Proben übernehmen …';
  leiste.hidden=!text;leiste.dataset.fall=zurueck?'zurueckgenommen':faerben?'einfaerben':'';if(text&&$('resultkit-warning-text').textContent!==`⚠ ${text}`)$('resultkit-warning-text').textContent=`⚠ ${text}`;
  if($('resultkit-warning-go').textContent!==knopf)$('resultkit-warning-go').textContent=knopf;
}
/** 2.18.0: Werte zurückgenommener Prüfberichte nach einer Rückfrage aus dem Plan nehmen. Die Punkte bleiben. */
async function alteWerteEntfernen(){
  const p=project,f=folder,lesen=()=>resultkitStand&&project&&resultkitStand.folder===folder?zurueckgenommen(project,resultkitStand.e):null;
  const z=lesen();if(!p||!z?.proben.length||busy||cropping)return;
  const n=z.proben.length,liste=n>12?`${z.proben.slice(0,12).join(', ')} und ${n-12} weitere`:z.proben.join(', ');
  const wahl=await ask('Alte Laborwerte entfernen?',`${z.berichte.join(', ')} ${z.berichte.length===1?'ist':'sind'} in ResultKit zurückgenommen. Messwerte, Labornummer und Prüfberichtsnummer werden bei ${n===1?'1 Probe':`${n} Proben`} entfernt: ${liste}. Punkte, Nummern und Beschreibungen bleiben. Schon ausgegebene Pläne und Anlagen ändern sich nicht – gib sie danach neu aus. Rückgängig mit Strg+Z.`,[{label:'Abbrechen',value:'nein'},{label:'Werte entfernen',value:'ja'}],'ja');
  if(wahl!=='ja'||project!==p||folder!==f||busy||cropping)return;
  // Während der Rückfrage neu gelesen? Nur entfernen, was angekündigt war.
  const jetzt=lesen();if(!jetzt||jetzt.proben.join()!==z.proben.join()||jetzt.berichte.join()!==z.berichte.join()){toast('Der Stand in ResultKit hat sich gerade geändert – es wurde nichts entfernt.');return;}
  mutate(q=>werteEntfernen(q,jetzt));toast(`Alte Werte bei ${n===1?'1 Probe':`${n} Proben`} entfernt – rückgängig mit Strg+Z.`);
}
// ---- In LabelKit stornierte Proben (ab LabelKit 4.49.0): Die Projektdatei „…_Daten.json“ wird wie „_Ergebnisse.json“ beim Öffnen,
// beim Zurückkommen ins Fenster und alle 20 s gelesen (ohne Projektordner: aus dem letzten LabelKit-Import). Stehen stornierte Proben
// noch im Plan, fragt ein Hinweis je Probe – nichts wird still entfernt. „Behalten“ merkt sich der Browser je Projekt und Stornierung.
let stornoStand:{folder:ProjectFolder|null;liste:Storno[]}|null=null,stornoBild='';
// 2.7.0 (T2): Probenahmedatum je P-Nummer aus derselben LabelKit-Datei (lkDaten) – für den Ortstermin zählt dieses Datum, nicht das am Punkt.
/** Gibt false zurück, wenn die LabelKit-Datei gerade nicht lesbar war (der bisherige Stand bleibt) – sonst true. */
async function labelkitLesen():Promise<boolean>{
  const f=folder;if(!f)return true;
  let liste:Storno[]|null=null,daten:Map<string,string>|null=null;
  try{const lk=await labelkitProjektdatei(f);   // wie „Proben übernehmen …“: die Datei dieses Projekts (Audit m1), nie eine fremde
   if(!lk.datei)liste=[];
   else{if(lk.text===null)throw Error('unlesbar');const data=JSON.parse(lk.text),nr=String(data?.projekt?.nr??'').trim();
    // Datei eines anderen Projekts (kopiert oder liegen geblieben): nichts daraus ableiten. Nummer mit Adresse dahinter zählt als Nummer.
    const eigen=!nr||/^\d{2}\.\d+/.exec(nr)?.[0]===f.nr;liste=eigen?stornierteProben(data):[];daten=eigen?labelkitDaten(data):null;}
  }catch{liste=null;}   // unlesbar oder gerade im Schreiben: bisherigen Stand behalten
  if(folder!==f)return true;if(!liste)return false;
  {const vorher=lkDaten&&lkDaten.folder===f?JSON.stringify([...(lkDaten.daten||[])]):null,jetzt=JSON.stringify([...(daten||[])]);lkDaten={folder:f,daten};if(vorher!==jetzt&&terminUI.aktiv())render();}
  stornoStand={folder:f,liste};stornoHinweisZeigen();return true;
}
const STORNO_BEHALTEN='plankit-storno-behalten',stornoBehalten=new Map<string,Set<string>>();
const stornoScope=()=>folder?.name||project?.report||'';
function behaltene(scope:string){let set=stornoBehalten.get(scope);if(set)return set;set=new Set();
  try{const all=JSON.parse(localStorage.getItem(STORNO_BEHALTEN)||'{}'),v=all&&typeof all==='object'?all[scope]:null;if(Array.isArray(v))for(const k of v)if(typeof k==='string')set.add(k);}catch{/* ohne Browserspeicher: nur für diese Sitzung */}
  stornoBehalten.set(scope,set);return set;}
function behalten(t:StornoTreffer){const scope=stornoScope(),set=behaltene(scope);set.add(stornoKey(t.storno));
  try{const raw=JSON.parse(localStorage.getItem(STORNO_BEHALTEN)||'{}'),all=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};all[scope]=[...set].slice(-500);localStorage.setItem(STORNO_BEHALTEN,JSON.stringify(all));}catch{/* nur für diese Sitzung */}
  render();}
function stornoHinweisZeigen(){
  const box=document.getElementById('storno-hinweis');if(!box)return;
  const st=stornoStand,treffer=st&&project&&st.folder===folder?stornoTreffer(project,st.liste,behaltene(stornoScope())):[];
  box.hidden=!treffer.length;const bild=treffer.map(t=>`${t.art}|${t.storno.label}|${t.art==='punkt'?t.id:''}|${t.storno.am}|${t.storno.kuerzel}|${t.storno.grund}`).join('\u0001');   // Kürzel/Grund mit: LabelKit kann sie nachträglich korrigieren
  if(bild===stornoBild)return;stornoBild=bild;
  box.replaceChildren(...treffer.map(t=>{
    const row=document.createElement('div'),text=document.createElement('span'),weg=document.createElement('button'),bleibt=document.createElement('button');
    row.className='storno-zeile';row.dataset.storno=t.storno.label;text.textContent=`⚠ ${stornoText(t)}`;text.title=stornoDetail(t.storno);
    weg.type='button';weg.dataset.stornoWeg='';weg.textContent=t.art==='punkt'?'Punkt entfernen …':'Aus der Liste nehmen';weg.title=t.art==='punkt'?'Nach einer Rückfrage aus dem Plan entfernen (rückgängig mit Strg+Z)':'Aus „Noch zu platzieren“ nehmen (rückgängig mit Strg+Z)';weg.onclick=()=>void stornoEntfernen(t);
    bleibt.type='button';bleibt.dataset.stornoBehalten='';bleibt.textContent='Behalten';bleibt.title='Lassen, wie es ist – der Hinweis kommt für diese Stornierung nicht wieder';bleibt.onclick=()=>behalten(t);
    row.append(text,weg,bleibt);return row;}));
}
async function stornoEntfernen(t:StornoTreffer){
  const p=project,label=t.storno.label;if(!p||busy||cropping)return;
  if(t.art==='offen'){mutate(q=>{q.pending=(q.pending||[]).filter(r=>r.label.toUpperCase()!==label.toUpperCase());});toast(`${label} aus „Noch zu platzieren“ genommen – rückgängig mit Strg+Z.`);return;}
  if(!allMarkers(p).some(m=>m.id===t.id))return;
  const wahl=await ask('Punkt entfernen?',`${label} ist in LabelKit storniert${t.storno.grund?` (Grund: ${t.storno.grund})`:''}. Den Punkt aus dem Plan entfernen? Die Nummer bleibt vergeben und wird nicht neu verwendet. Rückgängig mit Strg+Z.`,[{label:'Abbrechen',value:'nein'},{label:'Punkt entfernen',value:'ja'}],'ja');
  if(wahl!=='ja'||project!==p||busy||cropping||!allMarkers(p).some(m=>m.id===t.id))return;
  mutate(q=>{stornoPunktEntfernen(q,t.id);if(selected===t.id)selected=null;});toast(`${label} aus dem Plan entfernt – rückgängig mit Strg+Z.`);
}
for(const id of ['project-badge','project-data-retry'])$(id).onclick=()=>void refreshProjectData(true);
document.querySelector('#welcome-load')!.insertAdjacentHTML('afterend','<div id="folder-prompt" class="folder-prompt" hidden><p id="folder-prompt-text"></p><button id="folder-allow" class="primary">Zugriff erlauben und Projekt öffnen</button></div><div id="folder-plans" class="folder-plans" hidden></div>');
document.body.insertAdjacentHTML('beforeend','<dialog id="ask-dialog"><h2 id="ask-title"></h2><p id="ask-text"></p><div class="dialog-actions" id="ask-actions"></div></dialog><dialog id="lab-folder-dialog"><form method="dialog"><button class="close" aria-label="Schließen">×</button></form><span class="eyebrow">PROBEN ÜBERNEHMEN</span><h2>Welche Proben übernehmen?</h2><p class="muted">Die Probenerfassung aus LabelKit oder ein in ResultKit geprüfter Prüfbericht mit Messwerten.</p><div id="lab-folder-list"></div></dialog>');
/** Auswahl als Knöpfe; ein Knopf ist Text oder {label,value,title}. Grün ist `primary` (Wert), sonst der letzte Knopf. */
type Wahl=string|{label:string;value:string;title?:string};
function ask(title:string,text:string,choices:Wahl[],primary?:string):Promise<string>{return new Promise(resolve=>{const d=$<HTMLDialogElement>('ask-dialog');$('ask-title').textContent=title;$('ask-text').textContent=text;const list=choices.map(c=>typeof c==='string'?{label:c,value:c}:c),main=primary??list[list.length-1]?.value;$('ask-actions').replaceChildren(...list.map(c=>{const b=document.createElement('button');b.textContent=c.label;if(c.title)b.title=c.title;if(c.value===main)b.className='primary';b.onclick=()=>{d.close();resolve(c.value);};return b;}));d.oncancel=e=>{e.preventDefault();};d.showModal();});}
const FASSUNG_ART:Record<string,string>={'Speicherkandidat':'Speicherstand','Wiederherstellung':'Wiederherstellung','vorher':'Vorheriger Stand','Kopie vor dem Ersetzen':'Kopie vor dem Ersetzen','Kopie':'Kopie'};
/** „Speicherstand vom 30.10.2026, 19:23:05 Uhr“ – Art und Zeit statt Dateiname (der steht im Tooltip). */
function fassungName(target:ProjectFolder,name:string,lastModified:number){
 const {kind,time}=copyInfo(target.name,name),d=new Date(time??lastModified),z=(n:number)=>String(n).padStart(2,'0');
 const wann=`${z(d.getDate())}.${z(d.getMonth()+1)}.${d.getFullYear()}, ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} Uhr`;
 return kind?`${FASSUNG_ART[kind]} vom ${wann}`:`„${name.replace(/\.probenplan$/i,'')}“ vom ${wann}`;
}
/** Gültige Projektdatei: nur Kopien, die etwas enthalten, das sonst fehlt (copiesToOffer); sonst öffnet PlanKit ohne Frage.
 * Fehlt die Projektdatei oder ist sie beschädigt: alle abweichenden Fassungen, seitenweise zu je 20 (kein stiller Abbruch). */
async function chooseStoredVersion(target:ProjectFolder,main:File|null,revision:string|null,hasMain:boolean,exclude:string|null){
 const copies:(StoredCopy&{handle:FileSystemFileHandle;file:File})[]=[],versions:{name:string;label:string;handle:FileSystemFileHandle;revision:string|null}[]=[],seen=new Set<string>(),invalid:string[]=[];
 for(const candidate of await listFiles(planOrdner(target),/\.probenplan$/i)){
  if(candidate.name===projectFileName(target)||candidate.name===exclude)continue;
  try{const file=await candidate.handle.getFile();copies.push({name:candidate.name,kind:copyInfo(target.name,candidate.name).kind,revision:await fileRevision(file),lastModified:file.lastModified,handle:candidate.handle,file});}
  catch{invalid.push(candidate.name);}
 }
 const offered=hasMain?copiesToOffer(copies,{revision,lastModified:main?.lastModified??0}) as typeof copies:copies;
 if(hasMain)invalid.length=0; // Unlesbare alte Kopien sind kein Grund zu fragen; gemeldet werden nur die angebotenen.
 for(const c of offered){
  if(hasMain&&c.revision===revision||c.revision&&seen.has(c.revision))continue;
  try{await validateProject(JSON.parse(await c.file.text()));if(c.revision)seen.add(c.revision);versions.push({name:c.name,label:fassungName(target,c.name,c.lastModified),handle:c.handle,revision:c.revision});}
  catch{invalid.push(c.name);}
 }
 if(hasMain&&!versions.length)return undefined;
 if(!versions.length&&!invalid.length&&!(!hasMain&&revision))return undefined;
 const zaehler=new Map<string,number>();for(const v of versions){const n=(zaehler.get(v.label)||0)+1;zaehler.set(v.label,n);if(n>1)v.label+=` (${n})`;}
 const kaputt=invalid.length?` ${invalid.length} unlesbare/beschädigte Datei(en) bleiben unverändert: ${invalid.join(', ')}.`:'';
 let page=0;
 for(;;){
  const shown=versions.slice(page*20,(page+1)*20),pages=Math.max(1,Math.ceil(versions.length/20)),seite=pages>1?` Seite ${page+1} von ${pages}.`:'';
  const text=hasMain
   ?`Neben der Projektdatei liegt ${versions.length===1?'eine Fassung':`${versions.length} Fassungen`}, die nicht in der Projektdatei steht – vermutlich von einem abgebrochenen oder gleichzeitigen Speichern.${seite} „Datei verwenden“ öffnet die Projektdatei wie immer. Eine Fassung öffnest du nur zur Prüfung; es wird nichts zusammengeführt oder überschrieben.${kaputt}`
   :`${versions.length} abweichende Fassung(en).${seite} Sie können von früheren, parallelen oder unterbrochenen Speicherungen stammen. Öffne eine Fassung zur Prüfung; es wird nichts automatisch zusammengeführt oder überschrieben.${kaputt}`;
  const choice=await ask(hasMain?'Gespeicherte Fassungen prüfen':'Projektdatei fehlt oder ist beschädigt',text,['Abbrechen',...(hasMain?['Datei verwenden']:[]),...shown.map(v=>({label:v.label,value:v.name,title:v.name})),...(page?['Vorherige Seite']:[]),...(page+1<pages?['Weitere Fassungen']:[])],hasMain?'Datei verwenden':undefined);
  if(choice==='Abbrechen')return null;
  if(choice==='Datei verwenden')return undefined;
  if(choice==='Weitere Fassungen'){page++;continue;}if(choice==='Vorherige Seite'){page--;continue;}
  const selected=versions.find(x=>x.name===choice);if(!selected)return undefined;
  const file=await selected.handle.getFile();if(await fileRevision(file)!==selected.revision)throw Error('Die gewählte Fassung wurde während der Auswahl verändert. Bitte öffne den Projektordner erneut und prüfe die Fassungen.');
  return validateProject(JSON.parse(await file.text()));
 }
}
function footerExtra(){const o=String(projectData.objekt||'').trim();return o?`Objekt ${o}`:'';}
function showFolder(){$('emergency-copy').hidden=!folder;const b=$('project-badge');b.hidden=!folder;document.body.classList.toggle('in-project',!!folder);if(folder){b.innerHTML=`<b>${escape(folder.nr)}</b> ${escape(folder.ort)}`;b.title=`Projektordner „${folder.name}“ – PlanKit speichert in „${planPfad(folder)}“`;document.title=`${folder.name} · PlanKit`;}}
function scheduleFolderSave(){clearTimeout(folderTimer);$('saved').textContent=`Wird in „${folder?planPfad(folder):PLAENE}“ gespeichert …`;folderTimer=window.setTimeout(()=>void saveToFolder(false),700);}
async function flushFolder(){if(folderTimer){clearTimeout(folderTimer);folderTimer=0;await saveToFolder(false);}await folderWriting.catch(()=>{});await saveQueue.catch(()=>{});return !folderDirty;}
function saveToFolder(explicit:boolean){
 clearTimeout(folderTimer);folderTimer=0;const f=folder;if(!f||!project||(folderBlocked&&!explicit))return folderWriting;
 if(ortGewechselt){if(explicit)toast('Nicht gespeichert: der Speicherort der PlanKit-Datei hat sich geändert – bitte das Projekt neu öffnen.',true);return folderWriting;}   // K1
 // Request permission while still in the Save button's user gesture.
 const access=permission(f.dir,explicit),snapshot=clone(project),generation=saveRevision;
 folderWriting=folderWriting.catch(()=>{}).then(async()=>{
  if(folder!==f||generation!==saveRevision||(folderBlocked&&!explicit))return;
  try{
   if(!await access)throw Error('Schreibzugriff fehlt. Bitte „Speichern“ klicken und Zugriff erlauben.');
   let expected=folderRevision;
   for(;;){
    if(await ortWechselPruefen(f))return;   // K1: unmittelbar vor jedem Schreibversuch – auch eingereiht und nach „Meine Fassung übernehmen“
    try{
     const result=await saveFolderProject(f,JSON.stringify(snapshot),expected);folderRevision=result.revision;folderBlocked=false;
     if(folder===f&&generation===saveRevision){folderDirty=false;$('saved').textContent=`✓ In „${planPfad(f)}“ gespeichert`;
      saveQueue=saveQueue.catch(()=>{}).then(async()=>{if(folder===f&&generation===saveRevision)await saveLocal({savedAt:Date.now(),project:snapshot,dirty:false,baseRevision:result.revision},folderKey(f));}).catch(()=>{if(folder===f&&generation===saveRevision)toast('Projektdatei gespeichert; die zusätzliche Browsersicherung ist fehlgeschlagen.',true);});
     }
     if(explicit&&folder===f&&generation===saveRevision){toast(`Gespeichert: ${planPfad(f)}/${projectFileName(f)}`);savedToastRevision=generation;}return;
    }catch(e){
     if(!(e instanceof FolderConflict))throw e;
     folderBlocked=true;$('saved').textContent='⚠ Datei wurde andernorts geändert';
     await preserveUnsavedProject(); // Verified recovery exists before offering a destructive choice.
     const choice=await ask('Plan wurde zwischenzeitlich geändert',`„${projectFileName(f)}“ wurde an anderer Stelle gespeichert, ersetzt oder gelöscht. Was soll mit Ihren Änderungen geschehen?`,['Abbrechen','Andere Fassung laden','Meine Fassung als Kopie sichern','Meine Fassung übernehmen']);
     if(choice==='Abbrechen')return;
     if(choice==='Andere Fassung laden'){await reloadFromFolder();return;}
     if(choice==='Meine Fassung als Kopie sichern'){const copy=await writeProjectCopy(f,'Kopie',JSON.stringify(snapshot));await reloadFromFolder();toast(`Ihre Fassung liegt als „${copy}“ in „${planPfad(f)}“.`);return;}
     // Die Fassung des Kollegen wird gleich überschrieben: vorher dauerhaft sichern (nie automatisch gelöscht)
     // frisch lesen (eine File-Momentaufnahme wird ungültig, sobald die Datei erneut geändert wurde); hat sie sich inzwischen
     // wieder geändert, fragt die nächste Runde ohnehin erneut – gesichert wird genau die Fassung, die überschrieben wird
     {const cur=await fileInfo(planOrdner(f),projectFileName(f));if(cur&&await fileRevision(cur)===e.revision)await writeProjectCopy(f,ERSETZEN_KOPIE,await cur.text());}
     expected=e.revision; // If changed again while deciding, ask again; never silently overwrite it.
    }
   }
  }catch(e){if(folder===f){folderBlocked=true;$('saved').textContent=`⚠ Nicht im Projektordner gespeichert`;toast(`Speichern in „${planPfad(f)}“ fehlgeschlagen: ${e instanceof Error?e.message:'unbekannter Fehler'}. Änderungen bleiben geöffnet. Bitte „Speichern“ erneut versuchen oder eine Notfallkopie herunterladen.`,true);}}
 });return folderWriting;
}
async function reloadFromFolder(){
 if(!folder)return false;
 try{const file=await fileInfo(planOrdner(folder),projectFileName(folder));if(!file)throw Error('Projektdatei fehlt. Ihre Änderungen bleiben geöffnet.');
  const next=await validateProject(JSON.parse(await file.text())),revision=await fileRevision(file);await install(next,true,()=>{folderRevision=revision;folderDirty=false;folderBlocked=false;});$('saved').textContent=`✓ Aus „${planPfad(folder)}“ geladen`;return true;
 }catch(e){fail(e);return false;}
}
// Browser data is saved continuously; an unload warning covers writes still in flight.
window.addEventListener('beforeunload',e=>{if(folder&&folderDirty){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&folderDirty&&!folderBlocked)void saveToFolder(false);});
/** Projektdaten (_Projekt.json: Objekt, Schadendatum …) ändern sich auch in Projektzentrale oder bei Kollegen – beim Zurückkehren ins Fenster neu lesen,
 *  sonst steht im Schriftfeld, in der Fußzeile und in der Anlage das alte Objekt. Eine kurz leere/halb geschriebene Datei ersetzt vorhandene Angaben nicht. */
function projectDataChanged(){
  const status=projectReader.state,before=getNutzung(),termineVorher=JSON.stringify(terminUI.tage());projectData=status.data;setNutzung(projectData.nutzung);
  if(JSON.stringify(terminUI.tage())!==termineVorher)queueMicrotask(()=>render());   // 2.7.0: Ortstermine geändert (Projektzentrale) – Wahl, Liste und Karte neu
  if(autoUsageFor&&autoUsageFor===folder?.name&&project?.results&&!project.results.usage){const usage=usageFromNutzung();if(usage){autoUsageFor='';mutate(p=>{if(p.results&&!p.results.usage)p.results.usage=usage;});}}
  else if(getNutzung()!==before&&showResults){resultSignature='';renderResults();}
  const warning=$('project-data-warning'),text=$('project-data-warning-text'),button=$<HTMLButtonElement>('project-badge');
  warning.hidden=!folder||!status.stale;text.textContent=projectDataWarning(status);
  button.disabled=status.checking;button.setAttribute('aria-busy',String(status.checking));
  button.title=(status.status==='missing'&&!status.stale?'Keine _Projekt.json im erreichbaren Projektordner vorhanden. ':projectDataWarning(status)+' ')+'Gemeinsame Projektdaten ausdrücklich neu einlesen';
  button.dataset.status=status.status;button.dataset.stale=String(status.stale);
  try{(window as any).MosaikLeiste?.aktualisieren();}catch{/* Anzeige wird beim nächsten Leistenlauf erneuert. */}
}
async function refreshProjectData(request=false){projectReader.select(folder);void skalenAbgleich();   // gemeinsame Bewertungsskalen des Büros (Archivordner)
  return projectReader.refresh(request);}
async function projectDataForExport(){
  const f=folder;if(!f)return true;
  if(!await refreshProjectData()||folder!==f)return false;
  if(!projectReader.state.stale)return true;
  const status=projectReader.state;
  const choice=await ask('Gemeinsame Projektdaten möglicherweise veraltet',projectDataWarning(status),['Abbrechen','Für diesen Export ausdrücklich verwenden']);
  return folder===f&&projectReader.state===status&&choice==='Für diesen Export ausdrücklich verwenden';
}
window.addEventListener('focus',()=>{void refreshProjectData();void resultkitLesen();void labelkitLesen();void zweiOrteZeigen();void anlagenPruefen();});   // K1: Zeile auch beim Zurückkommen neu prüfen
setInterval(()=>{if(!document.hidden&&!busy&&folder&&!projectReader.state.checking)void refreshProjectData();if(!document.hidden&&folder){void resultkitLesen();void labelkitLesen();}},20000);
$('resultkit-warning-go').onclick=()=>{if($('resultkit-warning').dataset.fall==='zurueckgenommen')void alteWerteEntfernen();else $('lab-import').click();};
$('save-project').insertAdjacentHTML('afterend','<button id="emergency-copy" class="tb" title="Geöffnete Fassung zusätzlich als Datei herunterladen" hidden>Notfallkopie</button>');
$('emergency-copy').onclick=()=>{if(project)void download(new Blob([JSON.stringify(project)],{type:'application/json'}),`PlanKit Notfallkopie ${folder?.name||project.report||'Projekt'} ${Date.now()}.probenplan`);};
async function renderFolderPlans(){
  const box=$('folder-plans');if(!folder||project){box.hidden=true;return;}
  const files=(await listFiles(folder.plaene,/\.(pdf|svg|png|jpe?g|zip)$/i)).filter(f=>!/^Probenplan /i.test(f.name)).slice(0,8);
  box.hidden=!files.length;box.innerHTML=files.length?`<span class="eyebrow">AUS „${escape(PLAENE.toUpperCase())}“</span>`+files.map((f,i)=>`<button data-plan-file="${i}">${escape(f.name)}</button>`).join(''):'';
  box.onclick=async e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-plan-file]');if(!b)return;const f=files[Number(b.dataset.planFile)];await importFile(await f.handle.getFile());};
}
/** K1: App-Dateien an zwei Orten (in „_Spektron“ und am früheren Ort) – eine sichtbare Zeile je Bereich, den PlanKit nutzt. Nur lesen. */
async function zweiOrteZeigen(){
  const el=document.getElementById('zwei-orte'),f=folder;if(!el)return;
  const z=f?await zweiOrteZeilen(f.dir,['plankit','projekt','labelkit','resultkit','fotokit','anlagenProtokoll']):[];
  if(folder!==f)return;el.hidden=!z.length;el.innerHTML=z.map(t=>escape(t)).join('<br>');
  if(f)await ortWechselPruefen(f);
}
/** K1 (Codex): gilt für die PlanKit-Datei inzwischen ein anderer Ort als beim Öffnen (z. B. Umzug, während PlanKit offen war)?
    Dann nichts mehr über den alten Ordner speichern, bis das Projekt neu geöffnet ist. Beim Fokus und unmittelbar vor jedem
    Schreiben geprüft. Die Fassung bleibt als Browsersicherung; beim Neu-Öffnen bietet PlanKit sie an. → true = gewechselt */
async function ortWechselPruefen(f:ProjectFolder):Promise<boolean>{
  if(ortGewechselt)return true;
  const pk=await ort(f.dir,'plankit').catch(()=>null);
  if(folder!==f||!pk||(pk.wo==='neu')===!!f.daten)return false;
  ortGewechselt=true;clearTimeout(folderTimer);folderTimer=0;
  $('saved').textContent='⚠ Speicherort geändert – Projekt neu öffnen';
  toast(`Die PlanKit-Datei dieses Projekts liegt inzwischen in „${pk.pfad}“. PlanKit speichert nichts mehr über den alten Ordner – bitte das Projekt neu öffnen (Projektzentrale oder „Projektordner öffnen“). Deine Fassung bleibt als Browsersicherung erhalten.`,true);
  return true;
}
/** Audit m10: Projektordner umbenannt (z. B. „Dr.Ka“ → „Dr. Ka“) – die Projektdatei trägt noch den früheren Namen.
 *  Genau eine gültige Hauptdatei dieses Projekts nach der gemeinsamen Regel (SpektronOrdner.planHaupt: „Probenplan <Nummer> …“,
 *  keine Sicherung) → eine Frage. Nichts wird umbenannt, verschoben oder gelöscht. undefined = wie bisher weiter, null = Abbrechen. */
async function frueherenNamenPruefen(target:ProjectFolder):Promise<{project:Project;name:string}|null|undefined>{
  const so=(globalThis as unknown as {SpektronOrdner?:{planHaupt?:(n:string,a:string,k:{nr:string})=>boolean}}).SpektronOrdner;if(!so?.planHaupt)return undefined;
  const neu=projectFileName(target),kandidaten=(await listFiles(planOrdner(target),/\.probenplan$/i)).filter(d=>d.name!==neu&&so.planHaupt!(d.name,'file',{nr:target.nr}));
  if(kandidaten.length!==1)return undefined;   // keine oder mehrere: der bisherige Dialog mit allen Fassungen
  const alt=kandidaten[0];let project:Project;
  try{project=await validateProject(JSON.parse(await (await alt.handle.getFile()).text()));}catch{return undefined;}
  const OEFFNEN='Öffnen und unter neuem Namen speichern';
  const choice=await ask('Projektdatei unter früherem Ordnernamen',`In „${planPfad(target)}“ liegt „${alt.name}“ – der Projektordner heißt inzwischen „${target.name}“. PlanKit öffnet diese Datei und speichert ab jetzt unter „${neu}“. Die alte Datei bleibt unverändert liegen; sie kann später von Hand gelöscht werden.`,['Abbrechen','Andere Fassung wählen …',OEFFNEN],OEFFNEN);
  if(choice==='Abbrechen')return null;
  if(choice!==OEFFNEN)return undefined;
  return {project,name:alt.name};
}
async function enterFolder(dir:Parameters<typeof openFolder>[0]){
  const entering=++folderOpening;
  if(!await permission(dir,true)){toast('Ohne Schreibrecht auf den Projektordner kann PlanKit dort nicht speichern.',true);return;}
  let opened=await openFolder(dir,false);
  if(opened==='no-plaene'){if(await ask(`Ordner „${PLAENE}“ anlegen?`,`Im Projekt „${dir.name}“ gibt es noch keinen Unterordner „${PLAENE}“.`,['Abbrechen','Anlegen'])!=='Anlegen')return;opened=await openFolder(dir,true) as ProjectFolder;}
  const target=opened;if(!await flushFolder()){if(await ask('Ungespeicherte Änderungen','Vor dem Wechsel muss eine geprüfte Wiederherstellungsdatei Ihrer aktuellen Fassung angelegt werden.',['Abbrechen','Sichern und wechseln'])!=='Sichern und wechseln')return;await preserveUnsavedProject();}
  if(project&&!folder&&!await allowReplace('projekt'))return;
  const canonical=await fileInfo(planOrdner(target),projectFileName(target));let file=canonical,next:Project|null=null,recovered=false,preservedBrowserDraft:string|null=null;
  // 2.3.0: Eine Datei aus einer neueren PlanKit-Fassung ist nicht „beschädigt“ – melden und nichts anbieten (sonst lüde eine ältere Fassung zum Überschreiben ein).
  if(file){try{next=await validateProject(JSON.parse(await file.text()));}catch(e){if(e instanceof Error&&/neueren PlanKit-Version/.test(e.message)){fail(e);return;}/* Offer explicit recovery below; never overwrite a damaged file automatically. */}}
  let umbenannt:string|null=null;   // m10: Datei unter früherem Ordnernamen geöffnet → gleich unter dem neuen Namen speichern
  if(!canonical){const alt=await frueherenNamenPruefen(target);if(alt===null)return;if(alt){next=alt.project;umbenannt=alt.name;}}
  const local=await restoreLocal(folderKey(target)).catch(()=>null) as {savedAt:number;project:Project;dirty?:boolean;baseRevision?:string|null}|null;
  const currentRevision=await fileRevision(canonical);
  const localDiffers=local?.project&&JSON.stringify(local.project)!==JSON.stringify(next);
  if(localDiffers&&(local?.dirty||local?.baseRevision===undefined||!next)){
   const choice=await ask('Ungespeicherte Browser-Fassung',`Für „${target.name}“ liegt eine abweichende Browsersicherung vor. Sie kann von einem unterbrochenen Speichern stammen.`,['Abbrechen','Datei verwenden','Browser-Fassung verwenden']);
   if(choice==='Abbrechen')return;
   if(choice==='Datei verwenden'){try{preservedBrowserDraft=await writeProjectCopy(target,'Wiederherstellung',JSON.stringify(local!.project));}catch(e){fail(e);return;}}
   if(choice==='Browser-Fassung verwenden'){try{next=await validateProject(local!.project);recovered=true;}catch(e){fail(e);return;}}
  }
  if(!recovered&&!umbenannt){
   const selected=await chooseStoredVersion(target,canonical,currentRevision,!!next,preservedBrowserDraft);if(selected===null)return;
   if(selected){next=selected;recovered=true;}
  }
  const transition=()=>{if(entering!==folderOpening)throw Error('Ein neuerer Projektwechsel ist bereits aktiv.');folder=target;folderRevision=currentRevision;folderDirty=recovered;folderBlocked=false;ortGewechselt=false;projectReader.select(target);
    // 2.7.0: Termin-Wahl dieses Ordners laden, bevor zum ersten Mal gezeichnet wird; „mitteilung=“ nur für das Projekt aus dem Link (T11, P12)
    const link=!linkVerbraucht&&PROJEKT_URL.mitteilung&&PROJEKT_URL.projekt!==null&&PROJEKT_URL.projekt.normalize('NFC')===target.name.normalize('NFC')?PROJEKT_URL.mitteilung:'';if(link)linkVerbraucht=true;terminUI.ordnerGeoeffnet(target.name,link);lkDaten=null;};
  if(entering!==folderOpening)return;
  if(next){if(!next.report)next.report=target.name.slice(0,100);await install(next,true,transition);$('saved').textContent=recovered?'Wiederhergestellt – bitte prüfen und „Speichern“ klicken':`✓ Aus „${planPfad(target)}“ geladen`;}
  else{await preserveUnsavedProject();transition();labUI?.reset();project=null;history.clear();render();$('saved').textContent=`Projekt ${target.name}`;}
  showFolder();void zweiOrteZeigen();void refreshProjectData();resultkitStand=null;void resultkitLesen();stornoStand=null;void labelkitLesen();$('folder-prompt').hidden=true;await renderFolderPlans();
  PROJEKT_URL.setzen(target.name);
  (window as any).MosaikLeiste?.aktualisieren();
  toast(next?`Projekt ${target.name}: Probenplan aus „${planPfad(target)}“ geöffnet.`:`Projekt ${target.name}: noch kein Probenplan – Grundriss wählen.`);
  if(umbenannt&&!recovered&&folder===target&&project){folderDirty=true;await saveToFolder(true);if(folder===target&&!folderDirty)$('saved').textContent=`✓ Aus „${umbenannt}“ geöffnet, gespeichert als „${projectFileName(target)}“`;}   // nur nach bestätigtem Speichern (Codex #88); sonst bleibt die Meldung von saveToFolder
}
async function openFromZentrale(name:string){
  const root=await archiv();
  if(!root){toast(`Projekt „${name}“: Der Archivordner ist in diesem Browser nicht bekannt. Bitte in der Projektzentrale einmal den Archivordner wählen – oder hier „📁 Projekt …“.`,true);return;}
  const go=async()=>{try{await enterFolder(await root.getDirectoryHandle(name) as Parameters<typeof openFolder>[0]);startAction();}catch(e){toast(`Projekt „${name}“ nicht gefunden in „${root.name}“: ${e instanceof Error?e.message:''}`,true);}};
  if(await permission(root)){await go();return;}
  $('folder-prompt-text').innerHTML=`Projekt <b>${escape(name)}</b> aus der Projektzentrale`;$('folder-prompt').hidden=false;
  $('folder-allow').onclick=async()=>{if(await permission(root,true))await go();else toast('Ohne Zugriff auf den Archivordner kann das Projekt nicht geöffnet werden.',true);};
}
$('open-folder').onclick=async()=>{if(busy||cropping||!requireFinished())return;try{const dir=await pickFolder();if(!dir)return;const projectDir=await projectDirOf(dir);if(!projectDir){toast('Bitte den Projektordner (z. B. „26.0123 Köln“) oder dessen Ordner „Pläne“ wählen.',true);return;}await enterFolder(projectDir);}catch(e){fail(e);}};
/** LabelKit-Projektdatei am geltenden Ort (Audit m1, dieselbe Wahl wie LabelKit 5.1): nur Dateien, deren Name mit der
 *  Projektnummer beginnt; keine eigene → datei null (nie die neueste fremde). alle = jede …_Daten.json, neueste zuerst. */
async function labelkitProjektdatei(f:ProjectFolder){
  const lk=await ort(f.dir,'labelkit'),pfad=lk.wo==='neu'?lk.pfad:AUFTRAEGE,alle:FolderFile[]=lk.dir?await listFiles(lk.dir,/_Daten\.json$/i):[];
  const texte=new Map<FolderFile,string|null>();
  for(const d of alle)if(eigeneLabelkitDatei(d.name,f.nr))texte.set(d,await d.handle.getFile().then(x=>x.text()).catch(()=>null));
  const {datei,fremd}=labelkitDateiWaehlen(alle,f.nr,d=>texte.get(d)??null);
  return {datei,text:datei?texte.get(datei)??null:null,fremd,alle,pfad};
}
// Laborbericht im Projekt: Auswahl aus „Laborergebnisse“
$('lab-import').onclick=async()=>{
  if(!folder||!project){input('lab-files').click();return;}
  // Im Projekt kommen Messwerte nur noch aus ResultKit („Laborergebnisse/_Ergebnisse.json“); LabelKit-Probenerfassung wie bisher.
  const target=folder,dir=await findSubdir(target.dir,LABOR),files=dir?await listFiles(dir,/\.(xml|pdf)$/i):[];
  const lk=await labelkitProjektdatei(target),erfassung=lk.datei;   // Audit m1: nur die Datei dieses Projekts – auch im Stand (wie ResultKit 2.3, o13)
  let ergebnisse:Ergebnisse|null=null,ergebnisFehler='',veraltet=false;
  const ergDir=(await ort(target.dir,'resultkit')).dir;   // _Ergebnisse.json: „Laborergebnisse“ oder künftig „_Spektron/ResultKit“; Prüfberichte bleiben in „Laborergebnisse“
  if(ergDir)try{const datei=await fileInfo(ergDir,ERGEBNIS_DATEI);if(datei){ergebnisse=liesErgebnisse(await datei.text());
   const stand=await Promise.all([...files.map(async f=>({name:f.name,file:await f.handle.getFile()})),...(erfassung?[{name:`${AUFTRAEGE}/${erfassung.name}`,file:await erfassung.handle.getFile()}]:[])]);
   veraltet=ergebnisse.stand!==standKennung(stand.map(x=>({name:x.name,size:x.file.size,t:x.file.lastModified})));}}catch(e){ergebnisFehler=e instanceof Error?e.message:String(e);}
  if(folder!==target)return;
  // Datei aus einem anderen Projekt (kopiert oder liegen geblieben): nichts davon anbieten.
  if(ergebnisse&&ergebnisse.projekt&&ergebnisse.projekt!==target.nr){ergebnisFehler=`„${ERGEBNIS_DATEI}“ gehört zu Projekt ${ergebnisse.projekt}, geöffnet ist ${target.nr}. Bitte in ResultKit im richtigen Projekt übernehmen.`;ergebnisse=null;}
  const entries=ergebnisse?.berichte||[],im=new Set((project.labReports||[]).map(r=>`${r.bericht}|${r.vorlaeufig?1:0}`));
  const resultkit=`../resultkit/#projekt=${encodeURIComponent(target.name)}`;
  const stand=ergebnisFehler?`<p class="lab-resultkit warn">${escape(ergebnisFehler)}</p>`:!ergebnisse?`<p class="lab-resultkit${files.length?' warn':''}">${files.length?`In „${escape(LABOR)}“ liegen Prüfberichte, die noch nicht in ResultKit geprüft und übernommen sind.`:'Noch keine Laborergebnisse aus ResultKit.'} Laborberichte werden in ResultKit importiert und geprüft – danach stehen sie hier zur Auswahl.</p>`
   :`<p class="lab-resultkit${veraltet?' warn':''}">${!entries.length?`In ResultKit ist zurzeit kein Prüfbericht übernommen.${veraltet?' Der Ordner hat sich seitdem geändert – bitte dort prüfen und übernehmen.':''}`:veraltet?'Seit der Übernahme in ResultKit hat sich der Ordner geändert – bitte dort prüfen und erneut übernehmen. Bis dahin gilt der übernommene Stand:':`Aus ResultKit übernommen am ${escape(clock(Date.parse(ergebnisse.uebernommen)))}${ergebnisse.vollstaendig?'':' (Zwischenstand – noch nicht alle Proben)'}:`}</p>`;
  const d=$<HTMLDialogElement>('lab-folder-dialog');
  $('lab-folder-list').innerHTML=(erfassung?`<button class="choice labelkit-choice" data-labelkit="0">Probenerfassung aus LabelKit: ${escape(erfassung.name)}<small>${escape(clock(erfassung.lastModified))} · „${escape(lk.pfad)}“ – Proben vorab als „Noch zu platzieren“, Messwerte folgen aus ResultKit</small></button>${lk.fremd.length?`<p class="muted tiny" id="labelkit-fremd">${escape(`Daneben ${lk.fremd.length===1?'liegt':'liegen'} „${lk.fremd[0]}“${lk.fremd.length>1?` und ${lk.fremd.length-1} weitere`:''} – nach dem Namen nicht von Projekt ${target.nr}; PlanKit lädt sie nicht.`)}</p>`:''}`
   :lk.fremd.length?`<p class="muted tiny warn" id="labelkit-missing">${escape(keineLabelkitDateiText(lk.pfad,target.nr,lk.fremd))}</p>`:`<p class="muted tiny" id="labelkit-missing">Noch keine Probenerfassung aus LabelKit in „${escape(lk.pfad)}“ – zuerst in LabelKit im Projekt speichern.</p>`)
   +stand+entries.map((b,i)=>`<button class="choice" data-ergebnis="${i}">Prüfbericht ${escape(b.bericht||b.sources.xml||'ohne Nummer')}${b.vorlaeufig?' · vorläufig':''}<small>${b.proben.length} Probe${b.proben.length===1?'':'n'} mit Messwerten · ${escape([b.sources.xml,b.sources.pdf].filter(Boolean).join(' + '))}${im.has(`${b.bericht}|${b.vorlaeufig?1:0}`)?' · bereits im Plan':''}</small></button>`).join('')
   +`<p class="lab-resultkit-link"><a class="hilfe-link" href="${escape(resultkit)}" target="resultkit" rel="noopener" title="Laborergebnisse des Projekts in ResultKit prüfen, importieren und übernehmen">🧪 ResultKit öffnen</a></p>`;
  $('lab-folder-list').onclick=async e=>{const lkb=(e.target as HTMLElement).closest<HTMLElement>('[data-labelkit]');if(lkb&&erfassung){const target=folder,active=project;d.close();try{const text=await (await erfassung.handle.getFile()).text();if(!target||folder!==target||project!==active)throw Error('LabelKit-Import abgebrochen: Das aktive Projekt wurde während des Lesens gewechselt. Bitte die Datei erneut auswählen.');labUI?.show(labelkitReport(text,erfassung.name,target.name,message=>window.confirm(message)));}catch(err){fail(err);}return;}const b=(e.target as HTMLElement).closest<HTMLElement>('[data-ergebnis]');if(!b)return;d.close();if(folder!==target||!project){fail(Error('Abgebrochen: Das aktive Projekt wurde gewechselt.'));return;}labUI?.show(berichtAlsReport(entries[Number(b.dataset.ergebnis)]));};
  d.showModal();
};
document.querySelector('#help-dialog h3')!.insertAdjacentHTML('beforebegin',`<h3>Projektordner</h3><p>Aus der Projektzentrale „Plan bearbeiten“ wählen oder hier „📁 Projekt …“ und den Projektordner (z. B. „26.0123 Köln“) auswählen. PlanKit speichert dann jede Änderung automatisch als „Probenplan &lt;Projekt&gt;.probenplan“ im Ordner „_Spektron/PlanKit“, bei älteren, noch nicht umgezogenen Projekten in „${PLAENE}“. Exportierte Bilder und PDFs bleiben in „${PLAENE}“. Grundrisse aus „${PLAENE}“, die Probenerfassung aus LabelKit („_Spektron/LabelKit“, früher „${AUFTRAEGE}“) und die in ResultKit geprüften Ergebnisse („_Spektron/ResultKit/_Ergebnisse.json“, früher „${LABOR}/_Ergebnisse.json“) stehen direkt zur Auswahl. Mit LabelKit erfasste Proben erscheinen so schon vor dem Laborbericht unter „Noch zu platzieren“; liegt der Bericht in ResultKit vor, ergänzt „Alle Konflikte: Aktualisieren“ Labordaten und Messwerte. Laborberichte (XML/PDF) werden im Projekt nur in ResultKit importiert. Hat ein Kollege den Plan zwischenzeitlich gespeichert, fragt PlanKit nach, statt zu überschreiben. Vor jedem Überschreiben bleibt die vorherige Datei als eindeutig benannte „(vorher …)“-Kopie erhalten, dazu ein geprüfter „(Speicherkandidat …)“ der neuen Fassung; von beiden behält PlanKit die jeweils ${KEEP_RECENT} neuesten. Wird der Plan ersetzt (neuer Grundriss, neue Skizze, „Meine Fassung übernehmen“), bleibt die bisherige Fassung als „(${ERSETZEN_KOPIE} …)“ – diese Kopien werden nie automatisch gelöscht. Beim Öffnen fragt PlanKit nur, wenn neben einer gültigen Projektdatei eine Fassung liegt, die nicht in ihr steht (abgebrochenes oder gleichzeitiges Speichern); fehlt die Datei oder ist sie beschädigt, stehen alle Fassungen seitenweise zur Auswahl. Es wird nichts automatisch zusammengeführt. Bei Fehlern „Speichern“ erneut versuchen und ggf. Ordnerzugriff erlauben; „Notfallkopie“ lädt die geöffnete Fassung herunter. Nach einem Abbruch Wiederherstellungs-/Browserfassung ausdrücklich auswählen, prüfen und speichern.</p>`);
const startProject=PROJEKT_URL.projekt;
/** ?aktion=anlage (aus der Projektzentrale): nach dem Öffnen gleich den Export „Word · Anlage Probenahme“ zeigen. */
const startAktion=PROJEKT_URL.aktion;   // vor dem Öffnen merken – die Adresse wird dabei umgeschrieben
function startAction(){if(startAktion!=='anlage')return;
  if(!project){toast('Anlage Probenahme: In diesem Projekt gibt es noch keinen Plan – zuerst einen Grundriss laden und die Proben setzen.',true);return;}
  input('format').value='anlage';pk?.anlage();if(!exportCard.open)exportCard.show();dimensions();}
void (async()=>{if(startProject){await openFromZentrale(startProject);void offline();return;}try{const saved=await restoreLocal();if(saved){const frei=(saved as Partial<FreieKopie>).browserKopie?.frei===true,next=await validateProject(saved);   // validateProject lässt den Vermerk weg
  // Mit Vermerk im Datensatz ist es ein freier Plan (ohne Projektordner) – er kommt zurück, aber nicht stillschweigend als „Projekt“.
  // Ohne Vermerk (geschrieben von einer älteren Version, auch aus einem noch offenen alten Tab) kann es die Kopie eines
  // Projektordner-Plans sein: erst fragen, nie still öffnen.
  let offen=frei;
  if(!frei){const wahl=await ask('Browser-Zwischenspeicherung gefunden',`Im Browser liegt noch ein Probenplan („${next.report||next.plan.name}“), der zu keinem Projektordner gehört. Er kann die Kopie eines Projekts aus dem Projektordner sein; Änderungen daran landen nicht im Projekt. Öffne das Projekt besser aus der Projektzentrale („Plan bearbeiten“).`,[{label:'Als Datei sichern',value:'sichern'},{label:'Trotzdem öffnen',value:'oeffnen'}],'sichern');
   if(wahl==='sichern')await download(new Blob([JSON.stringify(next)],{type:'application/json'}),`${next.report||'Probenplan'} (Browserkopie).probenplan`);
   offen=wahl==='oeffnen';}
  if(offen){await install(next);$('saved').textContent='✓ Lokal gesichert – nicht in einem Projektordner';toast('Letzte Browser-Zwischenspeicherung geöffnet. Sie liegt in keinem Projektordner.');}}}catch{toast('Die letzte Browsersicherung konnte nicht geladen werden. Sie können eine Projektdatei öffnen.',true);}finally{void offline();}})();
/* Pflichtangabe in den Word-Exporten (wie Projektzentrale/FotoKit): die Bezeichnung der Anlage mit Nummer – „Anlage“ allein gilt als leer. Nie blockierend. */
const PFLICHT_ANLAGE=['annex-title','raumbuch-anlage','wand-anlage'];
const anlageFehlt=(v:string)=>!v.trim()||/^anlage$/i.test(v.trim());
function pflichtAnlagen(){for(const id of PFLICHT_ANLAGE){const el=document.getElementById(id) as HTMLInputElement|null,l=el?.closest('label');if(!el||!l)continue;
  if(!l.querySelector('.pflicht-tag')){const t=document.createElement('span');t.className='pflicht-tag';t.textContent='Pflicht';const text=[...l.childNodes].find(n=>n.nodeType===3&&n.textContent!.trim());
    if(text){const kopf=document.createElement('span');kopf.textContent=text.textContent;kopf.append(t);text.replaceWith(kopf);}else el.before(t);}
  l.classList.toggle('pflicht-offen',anlageFehlt(el.value));el.title=anlageFehlt(el.value)?'Pflichtangabe: Nummer der Anlage, z. B. „Anlage 5“':'';}}
document.addEventListener('input',e=>{if(PFLICHT_ANLAGE.includes((e.target as HTMLElement).id))pflichtAnlagen();});
{const beob=new MutationObserver(()=>requestAnimationFrame(pflichtAnlagen));for(const id of ['export-dialog','raumbuch-dialog','wand-dialog','annex-fields']){const el=document.getElementById(id);if(el)beob.observe(el,{attributes:true,attributeFilter:['open','hidden']});}pflichtAnlagen();}

/* Hilfe-Links ins Handbuch (ab 1.33): feste Kapiteladressen aus AidKit (hilfe-anker.json), immer dasselbe Fenster „aidkit“.
   Am Dateiende, damit der Verweis in der Kurzanleitung direkt unter der Überschrift steht. Nur Links, keine Daten. */
const handbuchLink=(anker:'app-plankit'|'bohrkern'|'bohrkern-ablauf',text:string,titel:string)=>`<a class="hilfe-link" href="../aidkit/#${anker}" target="aidkit" rel="noopener" title="${titel} – öffnet das Handbuch (AidKit) in einem eigenen Fenster">📘 ${text}</a>`;
document.querySelector('#help-dialog h2')!.insertAdjacentHTML('afterend',`<p class="hilfe-verweis">Ausführlich mit Übungen: ${handbuchLink('app-plankit','Handbuch – PlanKit Schritt für Schritt','Handbuch: PlanKit Schritt für Schritt')}</p>`);
document.getElementById('wand-title')!.insertAdjacentHTML('afterend',`<p class="hilfe-verweis">${handbuchLink('bohrkern','Probenbezeichnung Bohrkerne','Handbuch: Probenbezeichnung Bohrkerne mit ID-Baukasten')} ${handbuchLink('bohrkern-ablauf','Bohrkerne Schritt für Schritt','Handbuch: Bohrkerne von der Begehung bis zum Labor')}</p>`);

/* ---- PlanKit 2.0: einfache Oberfläche (Spektron Schritt 3) ----
   Kopfband (Leiste v3) · drei Schritte auf der Karte · rechte Spalte je Schritt · Hinweiskarte · Fußleiste. Nur Oberfläche: oberflaeche.ts setzt
   die vorhandenen Bedienelemente (IDs und Handler unverändert) an neue Plätze; die Kurzanleitung nennt die neuen Wege. */
{
  const hilfe=$('help-dialog');
  // Verweise auf die alte Oberfläche („Liste →“, „links in der Leiste“ …) auf Schritte und „Mehr …“ umschreiben
  const NEU:[string,string][]=[
    ['„📁 Projekt …“','„Mehr …“ › „Projektordner öffnen …“'],
    ['(mit „Ergebnisse“ bzw. K wieder aus)','(mit „Ergebnisfarben zeigen“ unter der Probenliste bzw. K wieder aus)'],
    ['„＋ Plan“ unten fügt einen weiteren Grundriss hinzu','In Schritt ① fügt „＋ Weiteren Plan (Geschoss) …“ einen weiteren Grundriss hinzu'],
    ['Ein Klick auf das Vorschaubild wechselt den Plan','Ein Klick auf einen Plan oben rechts auf der Karte (oder in der Planliste in Schritt ①) wechselt den Plan'],
    ['Doppelklick, Rechtsklick oder „⋯“ benennt den Plan um','Doppelklick, Rechtsklick oder „⋯“ in der Planliste benennt den Plan um'],
    ['„Entzerren“ (W) links in der Leiste','„Entzerren“ (W) in Schritt ① unter „Plan vorbereiten“'],
    ['Links in der Werkzeugleiste „✎ Skizze“ (ohne Plan: neue Skizze, sonst als weiterer Plan; auf einer Skizze: bearbeiten), Startseite „Kein Plan? Skizze zeichnen“ oder unten „＋ Skizze“ für ein weiteres Geschoss.','Startkarte „Kein Plan? Skizze zeichnen“; in Schritt ① „＋ Skizze als weiteren Plan“ für ein weiteres Geschoss und „Skizze bearbeiten“, wenn der Plan eine Skizze ist.'],
    ['Liste → „Raumbuch bearbeiten …“','Schritt ③ › „Weitere Anlagen“ › „Raumbuch bearbeiten …“'],
    ['Liste → „Wandansichten (Bohrkerne) …“','Schritt ③ › „Weitere Anlagen“ › „Wandansichten (Bohrkerne) …“'],
    ['Liste → „Beschriftung“, je Plan:','Schritt ③ › „Darstellung“, je Plan:'],
    ['Liste → „Maßstab & Norden“','Schritt ① › „Maßstab & Norden“'],
    ['Export → „Word · Anlage Probenahme“','Schritt ③ „Plan ausgeben“ › Dateiformat „Word · Anlage Probenahme“'],
    ['Im Export „PDF · A4“ oder „PDF · A3“ wählen','In Schritt ③ „PDF · A4“ oder „PDF · A3“ wählen'],
    ['Zum Verschieben der Ansicht können Sie zwischendurch „Ansicht bewegen“ wählen.','Ziehen an einer freien Stelle verschiebt zwischendurch die Ansicht.'],
    ['Unter „Fläche bearbeiten“ oder über die Flächenliste auswählen.','„Mehr …“ › „Schadensflächen …“, dann „Fläche bearbeiten“ (G) oder in der Flächenliste rechts auswählen.'],
    ['„Fläche zeichnen“ wählen,','„Mehr …“ › „Schadensflächen …“ (oder F), „Fläche zeichnen“ wählen,'],
    ['„Ansicht bewegen“ verschiebt den Plan. Auch unter „Probe setzen“ und „Brandherd setzen“ verschiebt','Ziehen an einer freien Stelle verschiebt den Plan – auch beim Setzen von Proben und Brandherden verschiebt'],
    ['„Projekt speichern“ sichert','„Als Datei speichern“ (unten, ohne Projektordner) sichert'],
    ['„Projekt öffnen“ lädt','„Mehr …“ › „Projektdatei öffnen …“ lädt'],
    ['Sobald oben „Offline bereit“ steht','Sobald unter „Mehr …“ › „Version, Offline und Änderungen“ „Offline bereit“ steht'],
    ['unter „Markierungen“ wählen','in der Karte „Probe …“ wählen (Punkt in Schritt ② antippen)'],
    ['unter „Markierungen“','in der Karte „Probe …“ (Punkt in Schritt ② antippen)'],
    ['Unter „Plan vorbereiten“ jeweils','In Schritt ① unter „Plan vorbereiten“ jeweils'],
    ['„Skizze“ links bearbeitet sie weiter','„Skizze bearbeiten“ in Schritt ① ändert sie später'],
    ['Die Seitenleiste hat drei Reiter: „Proben“ (eine Liste für','In Schritt ② steht rechts die Probenliste (für'],
    [', „Plan & Ausgabe“ und „Raumbuch“ – abschaltbar mit „Neue Liste (Test)“ oben in der Seitenleiste.','.'],
    ['dann hier unter „Proben übernehmen …“','dann in Schritt ② unter „Proben übernehmen …“'],
  ];
  const tw=document.createTreeWalker(hilfe,NodeFilter.SHOW_TEXT);const knoten:Text[]=[];while(tw.nextNode())knoten.push(tw.currentNode as Text);
  for(const n of knoten){let t=n.textContent||'';for(const [a,b] of NEU)if(t.includes(a))t=t.split(a).join(b);if(t!==n.textContent)n.textContent=t;}
  hilfe.querySelector('ol')!.innerHTML='<li><b>① Plan laden:</b> Grundriss als PDF, Polycam-ZIP, SVG, PNG oder JPG auswählen – oder ohne Plan eine Skizze zeichnen. Bei mehrseitigen PDFs eine Seite wählen. Bei Bedarf drehen, zuschneiden, ausrichten oder entzerren; „Maßstab &amp; Norden“ für ein maßstäbliches PDF. Weitere Geschosse mit „＋ Weiteren Plan (Geschoss) …“.</li>'
    +'<li><b>② Proben setzen:</b> „Proben übernehmen …“ holt die Proben aus LabelKit (im Projekt über ResultKit). Unten links steht, welche Probe als Nächstes dran ist – einfach in den Plan tippen; „Überspringen“ nimmt die nächste, „Pause“ hält an. Eigene Punkte mit „Probe von Hand“, Brandherde mit „Brandherd“, Punkte und Schilder mit „Punkte verschieben“. Ein Tipp auf einen Punkt zeigt rechts die Karte „Probe …“ (Form, Oberflächenart, Raum, Notiz, „Beschriftung versetzen“).</li>'
    +'<li><b>③ Plan ausgeben:</b> Gutachtennummer und Datum ergänzen, Format wählen (Word · Anlage Probenahme, PDF, Bild) und unten rechts speichern. Der gesamte Plan einschließlich außerhalb liegender Beschriftungen wird ausgegeben. Darstellung (Punktgröße, Beschriftung, Ergebniskarte) und weitere Anlagen (Raumbuch, Wandansichten) stehen ebenfalls hier.</li>';
  hilfe.querySelector('ol')!.insertAdjacentHTML('afterend','<h3>Mehrere Ortstermine</h3><p>Steht in der Projektzentrale mehr als ein Ortstermin, gehört jede Probe zu dem Termin, an dem sie laut LabelKit genommen wurde (Probenahmedatum). In ② steht der Tag an jeder Probe, oben „Ortstermin“: der Tag, den du ausgeben willst – vorgewählt ist der neueste mit Proben –, frühere Termine grau oder ausgeblendet, oder „Alle Termine“. Dieselbe Wahl gilt in ③ für Plan, Ergebniskarte und Anlage Probenahme; der Dateiname trägt den Termin („… - Termin 20.08.2026.pdf“), der Plan des ersten Termins bleibt liegen. Eine Probe von Hand gehört zu dem Ortstermin, der beim Setzen oben gewählt ist; ändern lässt er sich in der Probenkarte („Ortstermin“). Gelb „ohne Termin“: das Datum passt zu keinem Ortstermin (oder die Probe von Hand hat keinen) – solche Proben fehlen in der Ausgabe für einen Termin, PlanKit fragt vorher. Abhilfe: das Datum in LabelKit berichtigen, von Hand gesetzte Proben mit „… dem TT.MM. zuordnen“ (über der Probenliste) oder in der Probenkarte zuordnen – oder „Alle Termine“ wählen. Kommt PlanKit aus der Projektzentrale für eine Mitteilung, ist deren Termin vorgewählt.</p>');
  hilfe.querySelector('ol')!.insertAdjacentHTML('afterend','<p>Selten gebraucht steht unter <b>„Mehr …“</b> unten links: Schadensflächen, Projektdatei öffnen, Notfallkopie, Projektordner, Projektdaten neu einlesen, „Nach jeder Probe gleich die nächste wählen“, diese Kurzanleitung, Version und Handbuch.</p>');
  // Tastenkürzel: neue Namen; ein Kürzel aus einem anderen Schritt wechselt erst dorthin
  for(const h3 of hilfe.querySelectorAll('h3'))if(h3.textContent==='Tastenkürzel'){const p=h3.nextElementSibling as HTMLElement;p.innerHTML='<b>P</b> Probe von Hand · <b>B</b> Brandherd · <b>E</b> Punkte verschieben · <b>V</b> oder <b>Esc</b> Pause · <b>F</b> Fläche zeichnen · <b>G</b> Fläche bearbeiten · <b>R</b>/<b>Umschalt+R</b> drehen · <b>C</b> zuschneiden · <b>A</b> ausrichten · <b>W</b> entzerren · <b>K</b> Ergebnisfarben · <b>L</b> Spalte rechts ein/aus · <b>+</b>/<b>−</b> Zoom · <b>0</b> Einpassen · <b>&lt;</b>/<b>&gt;</b> Punktgröße · <b>Bild↑</b>/<b>Bild↓</b> Plan wechseln · <b>Strg+Z</b>/<b>Strg+Y</b> rückgängig/wiederholen · <b>Entf</b> löschen (eine Laborprobe steht danach wieder unter „Offen“). Liegt das Werkzeug in einem anderen Schritt, wechselt PlanKit erst dorthin (z. B. C → ① Plan laden).</p>';}
  // Version, Offline und Änderungen
  const neu=document.createElement('h3');neu.id='pk-aenderungen';neu.textContent='Neu in PlanKit 2.19.0 · 31.12.2026';
  const neuP=document.createElement('p');neuP.textContent='2.19.0: Nach „Rückgängig“ ist gleich dieselbe Probe wieder dran. „Löschen“ nimmt eine Laborprobe nur aus dem Plan; sie steht danach wieder unter „Offen“, und die Meldung hat einen Knopf „Rückgängig“. Ganz weg nimmt sie „⋯“ › „Aus der Liste entfernen“. Ein Doppelklick auf den Knopf unten rechts zählt nur einmal. Das Mausrad ändert keine Zahlen mehr, auch nicht den VdS-Referenzwert. In der Probenliste steht die ganze Beschreibung, und das Menü „⋯“ klappt nach oben auf, wenn unten kein Platz ist. 2.18.1: Nach „Rückgängig“ fragt PlanKit beim nächsten Öffnen nicht mehr grundlos „Gespeicherte Fassungen prüfen“. 2.18.0: Hast du Werte in ResultKit zurückgenommen, steht das jetzt oben im Plan. „Alte Werte entfernen …“ nimmt sie nach einer Rückfrage heraus; die Punkte bleiben, und Strg+Z holt die Werte zurück. 2.17.0: Ein Plan übernimmt das Geschoss aus dem Dateinamen: „Grundriss 1. OG.pdf“ heißt gleich „1. OG“ und nicht mehr „EG“. Steht kein Geschoss im Dateinamen, bleibt es wie bisher. Umbenennen geht weiter über „⋯“ in der Planliste. 2.16.0: Mehrere Pläne lassen sich in Schritt ① in die gewünschte Reihenfolge ziehen – mit der Maus an der ganzen Karte, mit dem Finger an den sechs Punkten links. In dieser Reihenfolge stehen sie auch oben auf der Karte, im PDF und in der Anlage. Unter „⋯“ heißt es jetzt „Nach oben“ und „Nach unten“. Lange Plannamen stehen vollständig in der Liste. 2.15.1: Die Word-Anlage lässt sich jetzt auch speichern, wenn PAK, Chlorid und Asbest zusammen in der Legende stehen (die Schrift wird dort etwas kleiner). Beim Zuschneiden und Entzerren verdeckt nichts mehr den unteren Rand des Plans. Das Raumbuch meldet keinen fehlenden Laborwert mehr, wenn die Probe auf etwas anderes untersucht wurde. Dazu mehrere kleine Korrekturen. 2.15.0: PAK- und Chloridprobe an derselben Stelle werden zusammen gesetzt. Ein Tipp in den Plan setzt beide, die Schilder sitzen nebeneinander (Kreis und Quadrat) und lassen sich zusammen verschieben. Liegen sie doch an verschiedenen Stellen: „Einzeln setzen“ im Hinweis oder später „Trennen“ in der Probenkarte. Schon gesetzte Punkte mit derselben Bezeichnung legt „Mit P4 zusammenlegen“ zusammen. 2.14.3: Im Schriftfeld des ausgegebenen Plans steht bei „Gutachten-Nr.“ jetzt der ganze Projektname. Bisher blieb davon oft nur die Nummer mit „…“ übrig. 2.14.2: Steht im Prüfbericht als Asbestgehalt „0 %“, gilt die Probe als „kein Asbest nachgewiesen“ – jetzt in allen Spektron-Apps gleich. Nennt der Prüfbericht eine Asbestart (z. B. Chrysotil), bleibt es „nachgewiesen“. 2.14.1: Steht im Prüfbericht bei der PAK-Summe „(n.b.)“, weil alle 16 Einzelverbindungen unter der Bestimmungsgrenze liegen, heißt der braune Punkt jetzt „PAK unter Bestimmungsgrenze (n.b.)“ statt „Nicht bestimmt / Bedeutung prüfen“ – auf dem Bildschirm, in der Ergebniskarte, in der Anlage und im Raumbuch. 2.14.0: Unten auf jedem ausgegebenen Plan steht jetzt eine Hinweiszeile: Der Plan dient nur der Dokumentation der Probenahmestellen und -flächen und ist nicht für Maß-, Flächen- oder Mengenermittlungen geeignet. Der Maßstab heißt auf dem Blatt „ca. 1:100“, und Skizzen werden ohne m² je Raum ausgegeben (in PlanKit selbst bleiben die m² stehen). 2.13.0: Mehrere Ortstermine – eine „Probe von Hand“ gehört jetzt zu dem Ortstermin, der oben gewählt ist, und kommt mit diesem Termin in Plan, Ergebniskarte und Anlage (bisher war sie immer „ohne Termin“ und fehlte). In der Probenkarte lässt sich ihr Ortstermin ändern. Schon gesetzte Proben von Hand ohne Termin ordnet „Dem 02.12. zuordnen“ über der Probenliste oder in ③ mit einem Klick zu. 2.12.0: Führt LabelKit (ab 5.12.0) die Asbestproben als A1, A2 …, heißen sie auch in PlanKit so – in „Noch zu platzieren“, am Punkt, in der Probenliste und im Laborbericht („Probe A1“). PAK, Chlorid und Sonstige bleiben P1, P2 …; der Zähler für neue Punkte zählt nur die P-Nummern. 2.11.1: Nach dem Nachzeichnen steht „Proben und Räume“ rechts in der Spalte statt auf dem Plan. 2.11.0: Beim Skizzieren liegt jetzt nur noch eine schmale Werkzeugzeile über dem Plan – alles andere steht rechts. 2.10.0: Neues Werkzeug „Objekt“ in Skizze und Nachzeichnung – Geräte und Einbauten (Notstromaggregat, Schaltschrank, Kanal, Trasse …) als Rechteck oder Kreis aufziehen und benennen; lang und schmal für Kanäle und Trassen. Die Namensliste schlägt deine schon benutzten Namen zuerst vor. In der Skizze stehen Objekte im Plan und in jeder Ausgabe, in der Nachzeichnung nur am Bildschirm. Pläne mit Objekten öffnen nur mit PlanKit 2.10.0 oder neuer – alle bitte einmal neu laden. 2.9.0: Zeigt eine gespeicherte Anlage Probenahme noch nicht die aktuellen Laborwerte, steht das in ③, bis du sie neu ausgibst – auch nach dem Schließen; die Kachel ③ sagt „Anlage veraltet“. 2.8.0: Plan schon gezeichnet, Ergebnisse kommen später – sobald ResultKit die Ergebnisse übernommen hat, sagt die gelbe Leiste „Ergebnisse sind da – 3 gesetzte Punkte können jetzt eingefärbt werden.“; „Ergebnisse an die Punkte übernehmen →“ öffnet den gewohnten Dialog, dort „Werte an 3 Punkte übernehmen“. Die Punkte bleiben, wo sie sind, und bekommen Werte und Farben; für die Farben in einer Datei in ③ die Ergebniskarte ausgeben. 2.7.0: Mehrere Ortstermine – hat ein Projekt in der Projektzentrale mehr als einen Ortstermin, zeigt PlanKit an jeder Probe ihren Tag (aus dem Probenahmedatum in LabelKit) und fragt in ② und ③ „Ortstermin“: ein Tag, frühere grau oder ausgeblendet, oder „Alle Termine“. Plan, Ergebniskarte und Anlage Probenahme tragen den Termin im Namen („… - Termin 20.08.2026.pdf“) – der Plan eines anderen Termins wird nie ersetzt. Proben ohne passenden Termin sind gelb; fehlen sie in einer Ausgabe, fragt PlanKit vorher. Ein Plan darf nicht „Termin 20.08.2026“, „alle Termine“ oder „Ergebniskarte“ heißen. Mit einem Ortstermin ändert sich nichts. 2.6.3: Anlage Probenahme – Fotos, die FotoKit in einem Unterordner von „Fotos“ führt („Unterordner/Datei“, ab FotoKit 2.7.0), werden dort gelesen. Lässt sich ein Foto nicht lesen, steht es im Prüfprotokoll als „fehlt“; die Anlage wird trotzdem erstellt. 2.6.2: Nennt die Auftragsreferenz eines Prüfberichts gar keine Projektnummer, zeigt PlanKit keinen Hinweis mehr – den zeigt jetzt ResultKit (2.6.1), wo die Berichte geprüft werden. Eine fremde Projektnummer meldet PlanKit weiter. 2.6.1: Wandansichten der Bohrkerne – Kinderzimmer und Treppenhaus heißen in Kern-IDs jetzt KIZ und TRH (wie im AidKit-Handbuch); IDs mit den früheren KZ und TH gelten weiter und zeigen den Raumnamen. 2.6.0: „Proben übernehmen …“ – steht am schon gesetzten Punkt eine andere Beschreibung als in der neuen Zeile, ist die Zeile gelb und nennt beide; „Alle Konflikte: Aktualisieren“ lässt sie aus, du wählst sie einzeln. Ein Datum in der Auftragsreferenz (z. B. „Ortstermin 18.11.2026“) gilt nicht mehr als Projektnummer. 2.5.0: Skizze – die Schrift der Raumnamen lässt sich je Raum einstellen: unter „↖ Auswählen“ den Raum antippen, dann „Schrift“: automatisch (wie bisher nach Raumgröße), klein, mittel, groß oder sehr groß. Die Zeile darunter (Fläche bzw. BRANDRAUM) wächst mit. 2.4.0: Nachzeichnen vollständig – in „Räume nachzeichnen“ gibt es jetzt auch „Wand“ (frei, auch schräg; die Enden rasten an Ecken und Kanten ein), „Tür“ und „Fenster“ (auf einer Wand von Kante zu Kante ziehen; ein Tipp setzt eine Tür oder ein Fenster, dessen Enden du ziehen kannst). Besteht ein Raum aus mehreren Rechtecken, wählst du das Rechteck, „gehört zu Raum …“ und tippst den Raum an – die Wand dazwischen verschwindet; „Verbindung lösen“ trennt wieder. Räume mit gleichem Namen bleiben getrennt, solange du sie nicht verbindest. Nach „Fertig“ bietet PlanKit einmal an, Proben ohne Raum den nachgezeichneten Raum zu geben (Liste, „Übernehmen“ oder „Nicht jetzt“), und zeigt unter „Bitte nachsehen“ Proben, an denen ein anderer Raum steht, als der Punkt liegt – daran ändert PlanKit nie etwas. Diese Liste öffnest du jederzeit wieder mit „Proben mit Räumen vergleichen …“ in Schritt ②. In Schritt ② blendet „Nachgezeichnete Räume zeigen“ die Nachzeichnung über dem Plan ein (nur am Bildschirm). Weiterhin keine Maße und keine Flächen; in den Ausgaben erscheint die Nachzeichnung nicht. 2.3.0: Räume nachzeichnen – in Schritt ① unter „Plan vorbereiten“ ziehst du über einem geladenen Plan (PDF, Bild) Rechtecke über die Räume und gibst ihnen ihre Namen; auch „Brandraum“. Der Plan bleibt, wie er ist; die Nachzeichnung liegt halb durchsichtig darüber und lässt sich aus- und einblenden. Am Ende prüfst du sie gegen den Plan („Ja, geprüft“ – mit Datum und deinem Kürzel). Eine Probe, die du in einen nachgezeichneten Raum setzt, bekommt dessen Namen (ein Raum aus LabelKit hat Vorrang). Drehen und Zuschneiden nehmen die Nachzeichnung mit; Ausrichten und Entzerren gehen nur davor. Keine Maße, keine Flächen; in den Ausgaben erscheint die Nachzeichnung nicht. Ein Plan mit Nachzeichnung braucht PlanKit ab 2.3.0 – ältere Fassungen öffnen die Datei nicht und bitten ums Aktualisieren. 2.2.0: Chlorid genau 10 µg/cm² (bzw. 100 mg/m²) liegt in der Ergebniskarte, im Raumbuch, in der Anlage Probenahme und in den Wandansichten jetzt „im Bereich“ der korrosionschemisch relevanten Größenordnung (VdS 2357: 5–10 µg/cm²), „oberhalb“ erst darüber; genau 5 bleibt „im Bereich“. Legende „5 – 10 µg/cm²“ · „> 10 µg/cm²“. Eine angepasste Chlorid-Skala mit denselben Grenzen folgt derselben Regel, eine mit anderen Grenzen zählt ab ihren „ab“-Werten. Gleich in ResultKit, FotoKit und BerichtKit. 2.1.1: Die Anlage Probenahme nimmt nur die LabelKit-Datei dieses Projekts (wie „Proben übernehmen“), und der Hinweis „Ordner seit der Übernahme geändert“ zählt nur diese Datei – wie ResultKit. 2.1.0: Laborproben aus LabelKit und ResultKit: Nummer, Beschreibung und Labordaten lassen sich beim Übernehmen nicht mehr ändern – Korrekturen in LabelKit bzw. im Prüfbericht. Im Projekt kommen Proben nur noch aus LabelKit und ResultKit dieses Projekts („Andere Datei …“ entfällt). Eine LabelKit-Datei eines anderen Projekts wird nie gelesen. Wurde der Projektordner umbenannt, fragt PlanKit einmal und speichert dann unter dem neuen Namen; die alte Datei bleibt liegen. – 2.0.1: Dateien an zwei Orten: Liegt die PlanKit-Datei (oder Projekt-, LabelKit-, Ergebnisdaten) in „_Spektron“ und zusätzlich am früheren Ort, z. B. eine Notfallkopie in „Pläne“, gilt immer die in „_Spektron“. Eine Zeile oben nennt beide Dateien mit Datum; gelöscht wird nichts. – 2.0.0: Einfache Oberfläche wie LabelKit und FotoKit: oben das Kopfband mit Projekt und Arbeitsschritten, auf der Karte drei Schritte – ① Plan laden, ② Proben setzen, ③ Plan ausgeben. Rechts steht je Schritt nur, was dazugehört; unten „Mehr …“, der Speicherstand und eine Hauptaktion. In ② ist gleich die nächste offene Probe dran („Als Nächstes setzen …“ – in den Plan tippen); ein Tipp auf einen vorhandenen Punkt wählt ihn aus, statt eine Probe darauf zu setzen. Kennungen von Laborproben kommen aus LabelKit und sind hier nicht mehr änderbar. Planformat, Speicherorte und Exporte sind unverändert.';
  const versionZeile=document.createElement('p');versionZeile.id='pk-version-zeile';versionZeile.className='tiny';versionZeile.append(`PlanKit ${$('app-version').textContent?.replace(/^v/,'')} · `,$('offline'));
  for(const h3 of hilfe.querySelectorAll('h3'))if(/^Neu in PlanKit/.test(h3.textContent||'')){h3.before(neu,versionZeile,neuP);break;}
}
pk=new Oberflaeche({zeichnen:()=>zeichner?.angedockt||'',project:()=>project,mode:()=>mode,setMode:m=>setMode(m),render,fit,refit:nachEinpassen,blocked:()=>busy||cropping||!!draftPoints.length,cropping:()=>cropping,folder:()=>folder?.name||null,labUI:()=>labUI,
  showSheet,openSheetMenu,deselect:still=>{selected=null;selectedArea=null;if(!still)render();},entwurf:()=>!!draftPoints.length,selectedId:()=>selected,exportCard,dimensions,folderSupported,toast,terminStand:()=>terminUI.stand()});
terminUI.aufbauen($('view-field'),$('proben-section'));
// 2.7.0: bestehende Pläne mit einem Namen, den BerichtKit/Projektzentrale als Termin oder Ergebniskarte lesen – gelb, nie still umbenannt
for(const [id,ziel] of [['plan-name-warnung','pk-plankarte'],['plan-name-warnung-3','pk-offen-warnung']] as const){const e=document.createElement('p');e.id=id;e.className='pk-warnung';e.hidden=true;const z=$(ziel);if(ziel==='pk-plankarte')z.append(e);else z.after(e);}
document.getElementById('pk-ordner-start')!.hidden=!folderSupported();
render();
