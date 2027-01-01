# Änderungen

## 2.19.0 – 31. Dezember 2026 · Feinschliff: Rückgängig, Löschen, Doppelklick, Mausrad, Probenliste

Anlass (Dr. S, 31.12.2026): Durchsicht der Bedienung mit erfundenen Proben. Fünf Vorschläge mit Bildern, alle fünf ausgewählt.

- **Rückgängig beim Setzen**: Danach ist dieselbe Probe wieder dran. Bisher blieb die nächste gewählt: P4 falsch gesetzt, zurückgenommen, und der nächste Klick setzte P5 an die Stelle von P4. Bei „Pause“ bleibt Pause, der Hinweis nennt die zurückgenommene Probe. „Wiederholen“ geht mit der nächsten weiter.
- **„Löschen“ verliert keine Laborprobe mehr**: Knopf in der Probenkarte und Entf nehmen sie nur aus dem Plan, sie steht danach wieder unter „Offen“. Bisher war sie ohne Meldung aus Plan und Liste verschwunden, und die Liste sagte „Alle Laborproben platziert“. Ganz weg nimmt sie „⋯“ › „Aus der Liste entfernen“. Eigene Proben, Brandherde und in LabelKit stornierte Proben werden wie bisher gelöscht.
- **Meldung mit Knopf „Rückgängig“** nach dem Löschen eines Punkts und nach „Aus der Liste entfernen“: 20 Sekunden oder bis zur nächsten Änderung.
- **„Punkt löschen“** im Menü einer Laborprobe entfällt, es wäre jetzt dasselbe wie „Zurück zu offen“.
- **Doppelklick unten rechts zählt einmal**: Der zweite Klick auf „Plan fürs Gutachten ausgeben“ speicherte bisher gleich die Anlage, auch mit offenen Proben, und auf „Weiter: Proben setzen“ übersprang er Schritt ②. Die Tastatur ist nicht gebremst.
- **Das Mausrad ändert keine Zahlen mehr**: Beim Scrollen über dem angeklickten Feld „ab µg/m²“ wurde aus dem VdS-Referenzwert 100 unbemerkt 95. Er ändert sich jetzt nur noch durch Tippen, auch nicht mit den Pfeiltasten. Das Mausrad lässt auch „Nächste eigene Probe“, Drehwinkel, Nordrichtung und PDF-Seite in Ruhe; dort zählen die Pfeiltasten weiter.
- **Probenliste**: Die Beschreibung steht vollständig da, über mehrere Zeilen. Das Menü „⋯“ klappt nach oben auf, wenn unten kein Platz ist.
- **Tippen in der Probenliste** (Finger, Stift): gewählt wird genau die angetippte Probe, auch wenn die Liste dabei verrutscht.
- Projektdatei unverändert. Tests: `tests/feinschliff-browser.mjs`.

## 2.18.1 – 30. Dezember 2026 · Keine grundlose Rückfrage nach „Rückgängig“

Anlass (beim Testen von 2.18.0 gefunden, von Dr. S am 30.12.2026 freigegeben): Nach „Rückgängig“ und mehreren automatischen Speicherungen fragte PlanKit beim nächsten Öffnen „Gespeicherte Fassungen prüfen“, obwohl nichts fehlte.

- **Ursache**: Vor jedem Speichern legt PlanKit eine Sicherung ab und behält je Art nur die fünf neuesten. „Rückgängig“ speichert einen früheren Inhalt noch einmal; dadurch blieb eine der Sicherungen ohne ihr Gegenstück übrig und sah aus wie eine nie gespeicherte Fassung.
- **Jetzt** werden beide zusammen aufgeräumt. Eine Fassung, die wirklich nie in der Projektdatei stand (abgebrochenes Speichern, zwei PCs gleichzeitig), wird weiter angeboten.
- Liegt so eine übrig gebliebene Sicherung schon im Ordner, kann die Rückfrage dort noch kommen, bis neuere Sicherungen sie verdrängt haben. „Datei verwenden“ ist dann richtig.
- Projektdatei unverändert. Tests: `tests/folder-concurrency.mjs`.

## 2.18.0 – 29. Dezember 2026 · Zurückgenommene Laborwerte entfernen

Anlass (Dr. S, 29.12.2026): Seit ResultKit 2.10.0 lassen sich übernommene Werte zurücknehmen. Im Plan blieben sie stehen, und der Hinweis sagte fälschlich, der Prüfbericht sei „ersetzt“ und über „Proben übernehmen …“ zu aktualisieren. Dort gab es aber nichts zu übernehmen.

- **Eigener Hinweis** oben: „Prüfbericht … ist in ResultKit zurückgenommen. Im Plan stehen noch 8 Proben mit den alten Werten.“
- **Knopf „Alte Werte entfernen …“**: entfernt nach einer Rückfrage Messwerte, Labornummer und Prüfberichtsnummer auf allen Plänen und in der offenen Liste. Punkte, Nummern, Beschreibungen, Probenart und Datum bleiben, Werte aus anderen Prüfberichten auch. Rückgängig mit Strg+Z.
- **Später wieder übernommen**: PlanKit bietet die Werte dann wie neue Ergebnisse an.
- „Proben übernehmen …“ sagt, wenn in ResultKit zurzeit kein Prüfbericht übernommen ist.
- Ersetzte Prüfberichte (vorläufig → endgültig) laufen wie bisher. Projektdatei unverändert.
- Tests: `tests/ergebnisse.mjs`, `tests/folder.mjs`.

## 2.17.0 – 29. Dezember 2026 · Geschoss aus dem Dateinamen

Anlass (Durchsicht 2.15.1, von Dr. S am 29.12.2026 freigegeben): Der erste Plan hieß immer „EG“, auch wenn die Datei „Grundriss 1. OG.pdf“ hieß. Sobald ein zweiter Plan dazukam, stand das falsche Geschoss auf den Ausgaben.

- **Der Plan heißt wie das Geschoss im Dateinamen**: EG, KG, UG, DG, „1. OG“, „2. UG“ und ausgeschrieben („Erdgeschoss“, „1. Obergeschoss“, „Keller“). Gilt für den ersten und für jeden weiteren Plan.
- **Geraten wird nicht**: Steht kein Geschoss im Namen oder stehen mehrere darin, bleibt es wie bisher (erster Plan „EG“, danach „1. OG“, „2. OG“ …). „Musterstraße 12 OG“ zählt nicht als 12. OG.
- **Jeder automatische Name nur einmal**: ein zweiter Plan vom EG heißt „EG (2)“.
- Schon benannte Pläne bleiben, wie sie sind. Projektdatei unverändert. Das Raumbuch liest das Geschoss eines einzelnen Plans weiter nur am Anfang des Dateinamens, damit gespeicherte Maßnahmen beim gleichen Raum bleiben.
- Tests: `tests/geschoss-name.mjs`, `tests/floors.mjs`.

## 2.16.0 – 29. Dezember 2026 · Pläne durch Ziehen sortieren

Anlass (Dr. S, 29.12.2026): „Kann ich die Pläne in der Reihenfolge sortieren?“ Das ging nur über „⋯“ mit „← Nach links“/„Nach rechts →“, obwohl die Liste untereinander steht. Entwurf vorab freigegeben.

- **Ziehen in der Planliste** (Schritt ①): mit der Maus an der ganzen Karte, mit Finger oder Stift am Griff (sechs Punkte links), mit den Pfeiltasten auf dem Griff. Esc bricht ab, Strg+Z nimmt zurück. Der gewählte Plan bleibt gewählt. Die Reihenfolge gilt für die Plan-Chips, das PDF und die Anlage; eine Änderung zählt als Änderung seit der letzten Ausgabe.
- **Der Plan gleitet an seinen Platz** (260 ms), statt zu springen – beim Loslassen, bei „Nach oben/unten“, den Pfeiltasten und Rückgängig. Aus, wenn im System „Bewegung reduzieren“ eingestellt ist.
- **„↑ Nach oben“ / „↓ Nach unten“** unter „⋯“ statt „Nach links“/„Nach rechts“.
- **Lange Plannamen** brechen in der Liste um, statt abgeschnitten zu werden; der waagerechte Rollbalken entfällt.
- Kopfzeile: „2 Pläne“ statt „2 Plane“.
- Ohne zusätzliche Bibliothek. Projektdatei unverändert.
- Tests: `tests/plaene-sortieren.mjs`.

## 2.15.1 – 29. Dezember 2026 · Durchsicht: Word-Anlage, Legende, Raumbuch

Anlass: Durchsicht der ganzen App mit einem erfundenen Projekt (Dr. S, 29.12.2026).

- **Word-Anlage** ließ sich nicht speichern, wenn PAK, Chlorid und Asbest zusammen bewertet waren („Die Legende passt nicht auf die Planseite“). Die Planseite nimmt jetzt eine etwas kleinere Schrift, wenn die Legende sonst nicht passt; alle anderen Ausgaben bleiben unverändert. Felder ohne Wirkung auf die Anlage (Darstellung, Umfang, Schriftfeld) sind bei diesem Format ausgeblendet.
- **Farblegende auf der Karte** war bei mehreren Probenarten links abgeschnitten. Sie bricht jetzt um, und „Einpassen“ legt den Plan darüber. Beim Zuschneiden, Ausrichten und Entzerren ist sie ausgeblendet, ebenso beim Entzerren die leere schwarze Karte: Beides verdeckte die unteren Ecken.
- **Raumbuch**: Proben, die auf einen anderen Parameter untersucht wurden, standen als „Wert ausstehend“. Jetzt „anderer Parameter, hier nicht bewertet“.
- **Eigene Asbest-Nummern (A1, A2 …)** bekommen das Probenahmedatum aus LabelKit wie die P-Nummern.
- **Plan löschen**: Raum, Oberflächenart, Probenart und Form bleiben an den Proben, die in die Liste zurückkehren.
- **Hinweis „P7 ist storniert“** wurde bei jeder Änderung neu aufgebaut; der Knopf konnte dabei unter dem Mauszeiger verschwinden.
- **Projektdatei**: Ein Datum mit fünfstelligem Jahr oder ein Ordnername mit mehr als 100 Zeichen machte sie unlesbar. Beides wird jetzt abgefangen.
- **Nicht kalibrierter Plan**: Im Schriftfeld steht „Darstellung nicht maßstäblich“ statt einer Bedienanweisung.
- Kleineres: Raute in der Probenliste nicht mehr verzerrt, Fußzeile der Wandansichten deckt den Text darunter ab, Meldung beim Sichern einer Kopie nennt den richtigen Ordner, Hinweiskarte überdeckt „Rückgängig“ nicht mehr, veraltete Hinweise in der Kurzanleitung und nach dem Skizzieren angepasst.

## 2.15.0 – 29. Dezember 2026 · Doppelschild: PAK- und Chloridprobe an derselben Stelle

Anlass (Rückmeldung aus dem Büro, 29.12.2026): PAK- und Chloridproben werden fast immer an derselben Stelle genommen. Im Plan mussten dafür zwei Punkte gesetzt werden, die sich nur stark vergrößert dicht nebeneinander setzen ließen. Entscheidung Dr. S: Variante „Doppelschild“.

- **Ein Tipp setzt beide.** Der Hinweis nennt „P1 + P4“, die Probenliste „PAK mit P4“. Beide liegen auf demselben Punkt; auch Ziehen aus der Liste setzt das Paar, Rückgängig nimmt beide zurück.
- **Schilder Kante an Kante**: Kreis (PAK) und Quadrat (Chlorid), auf dem Bildschirm, im Planblatt, in der Anlage und in der Ergebniskarte. Bei gleicher Oberflächenart ein gemeinsamer Balken, bei versetztem Schild eine gemeinsame Hinweislinie. Jede Probe behält Nummer, Laborwert und Farbe.
- **Zusammen verschieben, trennen, zusammenlegen**: „Einzeln setzen“ im Hinweis; in der Probenkarte „Trennen“ bzw. „Mit P4 zusammenlegen“ für schon gesetzte Punkte mit derselben Bezeichnung. Ist das Gegenstück schon gesetzt, legt ein Tipp auf seinen Punkt die offene Probe daran.
- **Woher das Paar kommt**: aus der LabelKit-Datei – Verweis `sourcePakId` von „PAK → Chlorid“ (solange die Bezeichnung nicht widerspricht), sonst dieselbe Bezeichnung, wenn sie in der ganzen Probenliste bei PAK und Chlorid je genau einmal vorkommt. Geraten wird nie; schon gesetzte Punkte werden nie von selbst zusammengelegt.
- Projektdatei: Feld `paar` an der Chloridprobe, Formatnummer unverändert. Ältere Fassungen lassen es weg.
- Tests: `tests/paar.mjs`, `tests/paar-browser.mjs`.

## 2.14.3 – 29. Dezember 2026 · Ganzer Projektname im Schriftfeld

Anlass (Rückmeldung Dr. S, 29.12.2026): Im Schriftfeld des ausgegebenen Plans war hinter der Projektnummer der Name abgeschnitten („99.9001 …“).

Ursache: Aus einem Projektordner übernimmt PlanKit den ganzen Ordnernamen (Nummer, Straße, Ort, Auftraggeber) als Gutachten-Nr., das Feld war aber nur halb so breit wie das Schriftfeld. Beim Kürzen fiel zusätzlich immer das letzte Wort weg, das noch gepasst hätte.

- **Gutachten-Nr.** bekommt bei langen Namen den Platz, den das Datum nicht braucht. Nur die Nummer: Aufteilung wie bisher.
- **Alle Felder** des Schriftfelds: Lange Werte stehen erst in etwas kleinerer Schrift, dann in zwei Zeilen; „…“ gibt es nur noch, wenn auch das nicht reicht, und dann erst am Ende der zweiten Zeile.
- Höhe des Schriftfelds, Lage und Maßstab des Plans sind unverändert. Gilt für PDF A4/A3, Bild mit Schriftfeld und Word-Anlage.
- Test: `tests/schriftfeld.mjs`.

## 2.14.2 – 28. Dezember 2026 · Asbestgehalt „0 %“ ist kein Nachweis

Entscheidung Dr. S (28.12.2026): Steht im Prüfbericht als Asbestgehalt „0 %“, gilt die Probe als „kein Asbest nachgewiesen“ – jetzt in allen Spektron-Apps gleich. Nennt der Prüfbericht eine Asbestart (z. B. Chrysotil), bleibt es „nachgewiesen“.

- `asbestBefund` (`src/results.ts`) gleich in ResultKit 2.9.1, GlasKit 1.6.6, BerichtKit 1.38.3 und LagerKit 0.5.2; RundgangKit rechnete schon so.
- Test: `tests/chlorid.mjs`.

## 2.14.1 – 28. Dezember 2026 · „PAK unter Bestimmungsgrenze (n.b.)“ statt „Bedeutung prüfen“

Anlass (Rückfrage Dr. S, 28.12.2026): Braune Punkte hießen „Nicht bestimmt / Bedeutung prüfen (n.b.)“. Bei der PAK-Summe steht „(n.b.)“ im Prüfbericht für „nicht berechenbar“, wenn alle 16 Einzelverbindungen unter der Bestimmungsgrenze liegen – zu prüfen ist dann nichts.

- **Legende** auf dem Bildschirm und in der ausgegebenen Ergebniskarte: „PAK unter Bestimmungsgrenze (n.b.)“, am Wertkästchen „PAK unter Bestimmungsgrenze“.
- **Anlage Probenahme und Raumbuch:** Einordnung „PAK unter BG“ statt „n. b.“; unter der Tabelle der Anlage steht, was das heißt.
- **Nur wenn belegt:** alle 16 Einzelverbindungen derselben Probe stehen in der Einheit der Summe im Prüfbericht und sind „< BG“ oder „n. n.“. Fehlt eine, ist eine gemessen oder unklar, und bei „n.b.“ zu anderen Parametern bleibt „Nicht bestimmt / Bedeutung prüfen (n.b.)“. Gleiche 16 Namen wie in BerichtKit.
- Unverändert: Farbe (braun, wie in ResultKit), Rohwert „(n.b.)“, Projektdatei, keine Einordnung unter dem Referenzwert.
- Test: `tests/pak-nb.mjs`.

## 2.14.0 – 22. Dezember 2026 · Hinweiszeile „nicht für Maß-, Flächen- oder Mengenermittlungen“

Anlass (Wunsch Dr. S, 22.12.2026): Der Probenplan dokumentiert die Probenahmestellen; er soll nicht als Grundlage für Flächenberechnungen benutzt werden.

- **Hinweiszeile** unten im Plan: „Dieser Plan dient nur der Dokumentation der Probenahmestellen und -flächen. Er ist nicht maßgenau und nicht für Maß-, Flächen- oder Mengenermittlungen geeignet.“ – auf PDF A4/A3, Bild mit und ohne Schriftfeld und den Planseiten der Word-Anlage, bei Probenplan und Ergebniskarte. Auf dem Druckblatt liegt sie im vorhandenen Rand um den Plan: Größe, Lage und gewählter Maßstab bleiben gleich.
- **Kein Widerspruch mehr auf dem Blatt:** „Maßstab ca. 1:100“ statt „Maßstab 1:100“ (Maßstabsfeld, Schriftfeld, Bildunterschrift der Anlage); der Druckhinweis „Tatsächliche Größe“ steht nur noch in Kurzanleitung und README; Skizzen erscheinen in der Ausgabe ohne m² je Raum. In PlanKit selbst bleiben die m² stehen, auch bei schon gespeicherten Skizzen ändert sich die Datei nicht.
- Unverändert: Maße, die im importierten Grundriss selbst stehen. „Nicht maßstäblich“ steht bewusst nicht im Satz – bei kalibrierten Plänen wäre das falsch.
- Test: `tests/planhinweis.mjs`.

## 2.13.0 – 17. Dezember 2026 · Probe von Hand gehört zum gewählten Ortstermin

Anlass (Rückmeldung 17.12.2026): In einem Projekt mit mehreren Ortsterminen waren von Hand gesetzte Proben (z. B. Raumluft-Messpunkte) immer „ohne Termin“ – in ② blass, in der Ausgabe für einen Termin fehlten sie. Grund war Regel T16 aus 2.7.0: eine Probe von Hand hat kein Probenahmedatum. Den Weg aus der Rückfrage („Datum in LabelKit berichtigen“) gibt es für sie nicht, nur „Alle Termine“.

- **Beim Setzen:** Eine Probe von Hand bekommt den oben gewählten Ortstermin (`datum`, JJJJ-MM-TT, am Punkt). Bei „Alle Termine“ keinen (nie geraten). Mit nur einem Ortstermin dessen Tag – kommt später ein zweiter dazu, bleibt die Probe beim ersten.
- **Probenkarte:** Neue Zeile „Ortstermin“ (nur bei Proben von Hand und mehreren Ortsterminen): „– ohne Ortstermin –“ oder einer der Tage. Ein Rückgängig-Schritt.
- **Schon gesetzte Proben ohne Termin:** Über der Probenliste in ② und in ③ unter der gelben Zeile: „Von Hand gesetzt, ohne Ortstermin: P12, P13 · Alle dem 02.12. zuordnen“ – ein Klick, ein Rückgängig-Schritt. Die Rückfrage vor der Ausgabe nennt diesen Weg.
- **Regel:** Für eine Probe von Hand zählt nur ihr Ortstermin am Punkt, nie das LabelKit-Datum einer gleichnamigen Probe (wie bisher). Passt ihr Tag zu keinem Ortstermin mehr (Termin verschoben oder entfernt): „ohne Termin“ mit Grund, nie der nächstgelegene.
- **Anlage Probenahme:** Spalte „Probenahmedatum“ zeigt bei Proben von Hand ihren Ortstermin.
- **Datei:** `datum` nur an Proben ohne Labordaten, nur wenn gesetzt; Formatnummer bleibt. Ältere PlanKit-Fassungen öffnen die Datei wie bisher und lassen das Feld beim Speichern weg (die Probe ist dort wieder „ohne Termin“). Ungültige Werte werden beim Öffnen still weggelassen.
- Tests: `tests/termine.mjs` (Probe von Hand mit und ohne Ortstermin, Termin-Ansicht), `tests/ortstermine-browser.mjs` (Setzen, Knopf in ② und ③, Rückgängig, Probenkarte, `.probenplan`).

## 2.12.0 – 15. Dezember 2026 · eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0)

- Mit `asbestNummern: "A"` oben in der LabelKit-Datei heißen Asbestproben `A<n>` (Laborreferenz „Probe A<n>“), PAK/Chlorid/Sonstige bleiben `P<n>`; gleiche Zahl in beiden Kreisen ist nicht „doppelt vergeben“. Stornierte als `A2`. Gleich wie ResultKit 2.9.0.
- `referenceLabel` erkennt „Probe A5“, „A5“ und „99.9001-A5“; Fotos mit „A5“/„Probe A5“ (`photoLabels`, wie FotoKit 2.10.0).
- Offene Proben, Probenliste, Prüftabelle und Projektdatei nehmen `A<n>` an (`IST_PROBE_NR`); Sortierung P vor A (`probeSort`). Der Zähler für neue Punkte (`nextSample`) zählt nur P-Nummern (`pZahl`).
- Ohne das Feld alles wie bisher. Neuer Test `tests/asbest-nummern.mjs`.

## 2.11.1 – 4. Dezember 2026 · „Proben und Räume“ rechts in der Spalte

Folgeschritt zu 2.11.0 (Bastis Entscheidung vom 04.12.2026).

- Die Karte **„Proben und Räume“** (Angebot „Raum übernehmen?“ und „Bitte nachsehen“) – nach „Ja, geprüft ✓“/„Später prüfen“ und über „Proben mit Räumen vergleichen …“ in ② – steht jetzt **rechts oben in der Spalte** über dem jeweiligen Schritt, nicht mehr schwebend auf dem Plan. Der Plan bleibt ganz eingepasst.
- Die Spalte klappt für die Karte auf; „Schließen“ (bzw. wenn nichts mehr zu zeigen ist) stellt ihren vorherigen Zustand wieder her.
- Schmale Bildschirme (≤ 700 px): die Karte schwebt wie bisher über dem Plan (die Spalte liegt dort unter der Karte).
- Inhalt, Knöpfe und Verhalten der Karte unverändert; „Bitte nachsehen“-Einträge erscheinen als Verweise. Kein Dateiformat geändert.

## 2.11.0 – 4. Dezember 2026 · Skizze und Nachzeichnung: Werkzeugzeile oben, alles andere rechts

Bau-Prompt `claude/plankit-skizze-andocken-bau-prompt.md` im Spektron-Projekt (Bastis Entscheidung vom 04.12.2026: andocken, nicht frei verschiebbar; Skizze und Nachzeichnung). Anlass: Das Board oben in der Mitte verdeckte rund ein Drittel der Karte, beim Hineinzoomen lag es auf der Skizze.

- **Werkzeugzeile oben, eine Zeile:** Skizze Raum · Wand · Tür · Fenster · Objekt · Text · Auswählen · „Skizze fertig ✓“; Nachzeichnung Raum · Wand · Tür · Fenster · Objekt · Auswählen · „Fertig – jetzt prüfen →“. So breit wie ihr Inhalt (nicht mehr 760/860 px), höchstens 44 px hoch, bricht nie um; wird es eng, nur die Zeichen (Name als Tooltip und für Bildschirmleser). Im Prüfschritt steht dort „Prüfen – rechts bestätigen“.
- **Rechte Spalte „Skizze zeichnen“ / „Plan nachzeichnen“** statt Schritt ①: Hinweissatz; Skizze: „☰ Räume aus Liste“ (Textfeld klappt direkt darunter auf), „Skizze – nicht maßstäblich“, Zeichenfläche, Zähler; Nachzeichnung: Anzeige-Schalter, Zähler, „Nachzeichnung löschen …“; darunter **„Gewählt“** – Felder untereinander, Eingabefelder in voller Breite, ohne Auswahl „Nichts gewählt – etwas antippen, um es zu ändern.“ (der Block steht am Ende, damit beim Wählen nichts springt); „Schnellskizze (Test)“ klein ganz unten; Prüfschritt mit Kürzel. Zeichenfläche bzw. Zähler bleiben beim Wählen stehen (im Board verschwanden sie dafür).
- **Spalte auf/zu:** Beim Start auf, der vorherige Zustand kommt nach „fertig“ (auch Esc, „Später prüfen“, „Ja, geprüft“) zurück. Beim Zeichnen zugeklappt bleibt sie zu (Lasche „Skizze ‹“/„Nachzeichnung ‹“); Wählen klappt nicht auf. Doppeltipp auf Raum/Text/Objekt, „Räume aus Liste“, ein neu aufgezogener Raum oder ein Objekt (Fokus im Namen) und der Prüfschritt klappen sie auf.
- **Einpassen:** nur noch unter der schmalen Zeile – eine frisch eingepasste Skizze nutzt bei 1366 × 658 rund 86 % der Kartenhöhe (vorher je nach Board rund die Hälfte bis zwei Drittel). Auf-/Zuklappen beim Zeichnen hält den Maßstab, nichts wird neu eingepasst.
- **Schmale Bildschirme (≤ 700 px):** wie bis 2.10 das Board unter der Werkzeugzeile (gleiche Reihenfolge); die Werkzeugzeile bricht auch hier nicht mehr um (ab 375 px ganz sichtbar, darunter seitlich schiebbar). Ein Blatt von unten ist offen.
- Tastatur unverändert (Kürzel, Entf, Esc, Rückgängig je Schritt, Sperren während des Zeichnens); Tab geht von der Werkzeugzeile in die Spalte.
- Nur Oberfläche: Alle Bedienelemente behalten IDs und Handler, kein Dateiformat geändert, Ausgaben bytegleich.

## 2.10.1 – 3. Dezember 2026 · Kleinigkeiten aus dem Durchklicken (Spektron-Sweep vom 30.11.)

- **Probendetails in ②:** „Probenahme: 2026-10-08“ steht jetzt deutsch als „Probenahme: 08.10.2026“.
- **PDF-Plan:** Die Legende im Druckblatt trug „Legende“ zweimal untereinander (Kopf des Blatts und Kopf der Ergebnis-/Probenarten-Legende). Jetzt einmal; „Ergebnisse“ bzw. „Flächenkennzeichnung“ bleiben als Überschrift stehen.
- **„Laborproben prüfen“:** Das Fenster ist etwas breiter (1240 statt 1150 px), damit die Spalte „Reihenfolge“ mit ↑↓ und „Entfernen“ ohne waagerechtes Scrollen sichtbar ist.
- Kein Dateiformat geändert.

## 2.10.0 – 3. Dezember 2026 · Objekte: Geräte und Einbauten in Skizze und Nachzeichnung (Projektformat 9)

Plan: `claude/plankit-objekte-plan.md` im Spektron-Projekt (verbindlich Abschnitt 1, 5 und 12 – Bastis Entscheidungen vom 03.12.2026), Bau-Prompt `claude/plankit-objekte-bau-prompt.md`. Anlass: ein Technikraum mit Notstromaggregaten, Lüftungskanal, Kabeltrassen und Schaltschränken – „Wischprobe am Schaltschrank 2“ sagt auf einem Plan mit vier Wänden nichts.

> **Projektformat 9 – alle müssen aktualisieren, sobald ein Plan Objekte hat.** Format 9 wird nur gesetzt, wenn ein Plan Objekte bekommt, und nie herabgesetzt (auch nicht, wenn das letzte Objekt gelöscht wird). PlanKit 2.3.0–2.9.0 meldet bei einer solchen Datei „Diese Projektdatei stammt von einer neueren PlanKit-Version. Bitte PlanKit aktualisieren (Seite neu laden).“ und lässt das offene Projekt unverändert. Ohne neue Nummer gingen Objekte in älteren Fassungen still verloren (Skizze) bzw. hielte die Nachzeichnung die Datei für beschädigt. PlanKit bis 2.2.0 hat weiter die bekannte Falle aus Format 7. Dateien ohne Objekte behalten Format und Inhalt.

- **Ein Werkzeug „Objekt“** in beiden Leisten: Skizze Raum · Wand · Tür · Fenster · **Objekt** · Text · Auswählen; Nachzeichnung Raum · Wand · Tür · Fenster · **Objekt** · Auswählen. Hinweissatz: „Objekt: Rechteck oder Kreis aufziehen und benennen. Lang und schmal für Kanäle und Trassen.“ Kein Symbolkatalog, kein eigenes Trassen-Werkzeug.
- **Aufziehen** wie ein Raum. Form **Rechteck** oder **Rund**; ein neues Objekt bekommt die zuletzt gewählte Form (in der Sitzung gemerkt). **Rund erlaubt Ovale; weichen die Seiten um höchstens 10 % der längeren Seite voneinander ab, rastet es auf einen Kreis** (die längere Seite gilt; passt sie nicht in die Fläche, die kürzere). Danach ist das Objekt gewählt, der Fokus steht im Namensfeld. Ohne Auswahl zeigt die Zeile beim Werkzeug „Objekt“ nur „Form für neue Objekte“.
- **Einrasten:** Skizze wie Räume (Raster 10 cm, Kanten von Räumen und Wänden bis 25 cm), Nachzeichnung 12 px am Bildschirm an Raumkanten und Wänden. **Wände, Türen, Fenster und Räume rasten nie an Objekten** – Objekte stehen in keiner Kantenliste.
- **Mindestgröße:** Skizze 20 cm, Nachzeichnung 0,5 % der längeren Planseite (Räume bleiben 50 cm bzw. 1,2 %). Höchstens 200 Objekte je Plan, Name höchstens 60 Zeichen (leer erlaubt).
- **Auswählen:** Objekte liegen über Räumen und werden vor Räumen und Wänden getroffen. Verschieben; **Größe nur am Griff unten rechts** (obere linke Ecke bleibt); Name; Rechteck · Rund; **Duplizieren** (Name unverändert, kleiner Versatz – Skizze 50 cm, Nachzeichnung 1 % der längeren Planseite –, bleibt in der Fläche; kein Durchzählen); Löschen (Knopf und Entf). Jede Aktion ist **ein** Rückgängig-Schritt.
- **„Objekt gewählt“** ist eine Zeile in der vorhandenen Leiste (keine Karte rechts); die Leiste bleibt eine Zeile hoch. Zähler um „n Objekte“ ergänzt.
- **Namensliste** (`<datalist>` am Namensfeld): zuerst Namen, die in diesem Projekt schon an Objekten stehen (alle Pläne, Skizze und Nachzeichnung), dann die zuletzt in diesem Browser benutzten (`localStorage` `plankit-objektnamen`, zuletzt zuerst, höchstens 30, ohne Speicher still weiter), danach die Startnamen Notstromaggregat, Schaltschrank, Lüftungskanal, Kabeltrasse, Maschine, Regal, Tank, Trafo, USV/Batterie, Serverschrank, Lüftungsgerät. Doppelte nur einmal.
- **Skizze – Planbild:** Objekte nach den Raumflächen und **vor den Wänden** (Wandlinien laufen durch): Fläche hellgrau, dünner dunkler Umriss, Name in der Form (Arial wie die Skizze, Größe aus der kürzeren Seite 8–30 cm, bei langen Namen bis 12 cm kleiner, dann einzeilig mit „…“ gekürzt; hochkant stehende Objekte mit senkrechtem Namen). Damit stehen Objekte in allen Ausgaben eines Skizzen-Plans. „Skizze fertig“ schneidet kein Objekt ab und verschiebt Objekte mit; die Zeichenfläche lässt sich nicht unter ein Objekt verkleinern.
- **Nachzeichnung – nur Bildschirm:** Objekte über den Wänden und Türen/Fenstern, unter den Raumnamen (Rand #4a5a68, Fläche #e3e8ee, Name dunkel, einzeilig, gekürzt, feste Bildschirmstärken) – im Editor und mit „Nachgezeichnete Räume zeigen“ in ②. **Keine Ausgabe ändert sich** (E24; geprüft: PNG, PDF, Word-Bilder bytegleich, in der Anlage nur Prüfsumme/Stand der `.probenplan` anders).
- **„Geprüft“:** Objekte anlegen, ändern oder löschen nimmt „geprüft“ nicht weg (die Geometrie für „geprüft“ kennt keine Objekte).
- **„Leer“ und „nichts zu prüfen“ getrennt:** leer = auch keine Objekte (dann fällt die Nachzeichnung weg); nichts zu prüfen = keine Räume/Wände/Türen/Fenster (kein Prüfschritt, kein „geprüft“). Eine Nachzeichnung nur aus Objekten verschwindet nie still: „Fertig“ sagt „Objekte gespeichert. Ohne Räume und Wände gibt es nichts zu prüfen.“, ① zeigt „Nachzeichnung: nur Objekte – nichts zu prüfen“, der Schalter in ② bleibt, „Proben mit Räumen vergleichen …“ erscheint nur mit etwas zu prüfen.
- **Drehen um 90° und Zuschneiden** (nur Nachzeichnung) nehmen Objekte mit (Breite und Höhe tauschen, „Rund“ bleibt); ein Zuschnitt, der ein Objekt anschneiden würde, wird mit der vorhandenen Meldung abgelehnt. Ausrichten und Entzerren bleiben gesperrt, solange es eine Nachzeichnung gibt – auch nur aus Objekten.
- **„Nachzeichnung löschen …“** löscht auch die Objekte; die Rückfrage sagt „Alle nachgezeichneten Räume, Wände und Objekte dieses Plans werden entfernt.“ Ein Rückgängig-Schritt holt alles zurück. **„Diesen Plan ersetzen …“** nennt die Nachzeichnung auch, wenn es nur Objekte gibt, und nennt die Objekte.
- **Proben:** Eine Probe auf einem Objekt bekommt nichts vom Objekt – Raum beim Setzen unverändert über Räume. Probennamen, Kennungen, Laborwerte, Raum an der Probe werden nie angefasst.
- **Datei:** `plan.sketch.objects` (cm) bzw. `plan.trace.objects` (Planeinheiten, auf 0,01 gerundet) mit `{id, name, x, y, w, h, round?: true}` – nur, wenn es Objekte gibt. Keine Drehung, keine Art, keine Maße. Beim Öffnen streng geprüft (Anzahl, Name, Kennung, alles im Plan, Mindestgröße, keine unbekannten Felder); Ungültiges weist die Datei ab. Objekte in einer Datei unter Format 9: „Objekte benötigen Projektformat 9.“ Format 8 mit eigener Schrift öffnet weiter, ebenso Format 9 mit eigener Schrift (`schrift` gilt ab Format 8, nicht nur bei 8).
- **Nach dem unabhängigen Review:** Die Mindestgröße wird beim Öffnen mit 0,05 Spielraum geprüft und am Griff nie unter sie gerundet – ein Zuschnitt bis 0,01 in ein Objekt konnte sonst eine Datei erzeugen, die nicht mehr öffnet. Ein schmales Objekt direkt an einer Wand lässt sich aufziehen (rasten beide Kanten an dieselbe Wand, gilt für die zweite das Raster bzw. kein Einrasten). Ein eingetippter Name wird beim Antippen eines anderen Objekts am ersten übernommen. In der Nachzeichnung steht in Objekten, die am Bildschirm schmaler als 12 px sind, kein Name.
- Neues Modul `src/objekte.ts`; Tests `tests/objekte.mjs` (Node) und `tests/objekte-browser.mjs` (neu), `tests/nachzeichnen-ausgaben.mjs` (Anlage mit Objekten), `tests/skizze.mjs` (Planbild enthält den Objektnamen); `align.mjs` und `nachzeichnen-browser.mjs`: „zu neu“ ist jetzt Format 10.
- Unverändert: Dateien ohne Objekte, alle Ausgaben nachgezeichneter Pläne, Proben, Raum beim Setzen, Raumbuch, Oberfläche, Termine, Wände/Türen/Fenster/Räume und ihr Einrasten; GlasKit, BerichtKit, Projektzentrale, ResultKit, LabelKit, FotoKit (keine prüft die Formatnummer; GlasKit zeigt Objekte nicht).

## 2.9.0 – 3. Dezember 2026 · Anlage Probenahme neu ausgeben – Hinweis bleibt stehen

Prompt: `claude/plankit-neu-ausgeben-hinweis-prompt.md`, Befund und Stand: `claude/plankit-ergebnisse-einfaerben-stand.md` (Abschnitt „Bleibender Hinweis“). Bastis Wahl: Weg A (nur Anlage Probenahme, genau), nicht B.

- **Bleibende Zeile in ③** (`#pk-neu-ausgeben`, in der Karte „Ausgabe fürs Gutachten“): „Die gespeicherte Anlage Probenahme [für den Ortstermin am 20.08.2026] „…docx“ vom 01.12.2026 zeigt noch den Stand ohne Laborwerte. Gib sie als „Word · Anlage Probenahme“ [(Ortstermin 20.08.2026)] neu aus, damit die Werte auch in der Datei stehen.“ (älterer Bericht: „… zeigt noch einen älteren Laborstand.“). Bleibt über Schließen und Öffnen, weg sobald dieselbe Anlage (gleiche Termin-Gruppe) neu gespeichert ist. Dazu an der Kachel ③ der Zusatz „· Anlage veraltet“. Keine Sperre, kein Dialog.
- **Woran erkannt (kein neues Feld, keine Dateizeiten):** Je Gruppe (ohne Termin · Ortstermin · alle Termine) die neueste eigene Anlage in „Mitteilungen“ (Name wie `annexFileName`); ihr Prüfprotokoll („Quelldateien“) nennt jede verwendete Laborbericht-Datei. Fehlt darin eine Datei (Name), aus der die Proben dieser Gruppe heute Werte haben → veraltet. Gilt damit auch für einen zweiten oder berichtigten Prüfbericht (ResultKit legt ihn immer unter neuem Namen ab). Die Prüfsumme zählt bewusst nicht: eine von Hand ersetzte Datei ändert die Werte im Plan nicht. Automatisches Speichern ändert nichts. Nicht lesbar (keine PlanKit-Anlage) → nie ein Hinweis. In Word neu gespeicherte Anlagen (deflate) werden ebenfalls gelesen. Neue Datei `src/anlage-stand.ts`, Test `tests/anlage-stand.mjs`.
- **Meldung nach „Ergebnisse an die Punkte übernehmen“** (2.8.0) sagt nicht mehr „Ein schon gespeicherter Plan zeigt noch den Stand ohne Ergebnisse“ – der einfache Probenplan zeigt nie Farben. Jetzt: „3 Punkte haben jetzt Werte und Farben. Für die Farben in einer Datei: in ③ die Ergebniskarte ausgeben.“ und nur bei einer älteren Anlage zusätzlich „Die gespeicherte Anlage Probenahme zeigt noch den Stand ohne Laborwerte – in ③ neu ausgeben.“
- Nicht erfasst (Bastis Wahl B: nein): Ergebniskarte, Raumbuch, Wandansichten.
- Unverändert: `.probenplan`, Übernahme, Bewertung, Farben, Termine, Exportnamen, Leiste/Dialog/Sammelknopf aus 2.8.0, B4. PlanKit liest die Anlage nur.

## 2.8.0 – 3. Dezember 2026 · Ergebnisse an schon gesetzte Punkte

Prompt: `claude/plankit-ergebnisse-einfaerben-prompt.md`, Stand: `claude/plankit-ergebnisse-einfaerben-stand.md` im Spektron-Projekt. Anlass: Das Büro zeichnet den Plan, während die Proben beim Labor sind – dass PlanKit die Punkte danach einfärben kann, war nicht zu sehen.

- **Neuer Fall der gelben Leiste:** Gesetzte Punkte aus LabelKit ohne Werte (keine Messwerte, keine Labor-Nr., kein Bericht) und ResultKit hat nach seiner Übernahme (`_Ergebnisse.json` – ein bloßer Import in ResultKit schreibt sie nicht) in einem Prüfbericht, den der Plan noch nicht kennt, Werte für genau diese P-Nummern → „Ergebnisse sind da – 3 gesetzte Punkte können jetzt eingefärbt werden.“, Knopf „Ergebnisse an die Punkte übernehmen →“ (gleiche Kennung `resultkit-warning-go`, öffnet denselben Dialog). Gemischt mit neuen Proben: „Ergebnisse sind da – 3 Punkte einfärben · 2 neue Proben setzen.“ Nur wenn die Leiste sonst stumm wäre – alle bisherigen Fälle (ersetzter oder neuer Bericht bei einem Plan mit Werten) bleiben wortgleich. Ohne Werte in ResultKit für die gesetzten Punkte bleibt sie still wie bisher.
- **Dialog „Laborproben prüfen“:** oben „Diese Proben sind schon im Plan gesetzt. Die Punkte bleiben, wo sie sind – sie bekommen nur Werte und Farbe.“ (bzw. „3 Proben sind …“, „2 neue Proben kommen in die Liste zum Setzen.“); Wahl je Zeile „Werte an den Punkt übernehmen“; Sammelknopf „Werte an n Punkte übernehmen“, wenn er nur solche Punkte trifft (Kennung `lab-update-all` und Wirkung unverändert). B4 unverändert: weicht die Beschreibung am Punkt ab, ist die Zeile gelb, behält „Notiz, Labordaten und Herkunft ersetzen“, zählt nicht in n und der Sammelknopf lässt sie aus.
- **Meldung danach:** „3 Punkte haben jetzt Werte und Farben. Ein schon gespeicherter Plan zeigt noch den Stand ohne Ergebnisse – in ③ neu ausgeben.“ (9 s). Der Satz steht immer – ob schon eine Ausgabe im Ordner liegt, weiß PlanKit nur innerhalb einer Sitzung.
- Unverändert: `applyLabImport`, `mergeLab`, Bewertung, Skalen, Farben, Termine, Exportnamen, `.probenplan` (kein neues Feld). Neue reine Funktion `einfaerbbar` in `src/ergebnisse.ts`; `hasLabResult` in `src/lab-provenance.ts` nur exportiert.
- Tests: `tests/ergebnisse.mjs` – „Plan ohne Laborwerte meldet nichts“ bleibt, neu die Fälle a–e und „ohne Werte in ResultKit still“; `tests/folder.mjs` – Leiste, Dialog, Wahl je Zeile, Meldung im Browser, bisheriger Fall mit altem Knopftext.

## 2.7.0 – 28. November 2026 · Ortstermin je Probe (mehrere Ortstermine, Stufe 3)

Plan: `claude/plankit-ortstermine-plan.md` im Spektron-Projekt (Entscheidungen T1–T18, Prompt 2). Setzt BerichtKit 1.27.0 und Projektzentrale 1.56.0 voraus (lesen die Namen mit Termin).

- **Termin je Probe, gerechnet (T1, T2, T13):** Tage = Datum von Termin 1 und der weiteren Ortstermine (`ortstermine.js`, byte-gleich aus der Projektzentrale), je Tag ein Eintrag. Datum einer Probe aus der aktuellen LabelKit-Datei dieses Projekts, sonst am Punkt. Genau gleicher Tag → dieser Termin; sonst „ohne Termin“ mit Grund – nie geraten, nie der nächstgelegene. Von Hand gesetzte Proben bleiben ohne Termin (T16). Nichts davon steht in der `.probenplan` (kein neues Feld, Formatnummer bleibt – ältere PlanKit-Fassungen und GlasKit lesen sie wie bisher).
- **Termin-Wahl (nur bei mehreren Terminen, E6):** in ② über der Probenliste und in ③ über „Darstellung“ – „12.08. · 20.08. (Nachbeprobung) · Alle Termine“, dazu „frühere Termine: grau · ausblenden“. Vorwahl: der neueste Tag mit Proben, frühere grau. Gemerkt nur im Browser je Projektordner. Die Karte zeigt dasselbe wie die Ausgabe; was in der Ausgabe fehlt, ist blass und bleibt greifbar. In ② steht an jeder Probe klein ihr Tag, „ohne Termin“ gelb mit Grund; eine gelbe Zeile, wenn LabelKit-Datum und Datum am Punkt zu verschiedenen Terminen führen (T14 – es zählt LabelKit).
- **Ausgabe:** gewählter Tag normal, frühere grau (Rand, Schrift, Linie; ohne Ergebnisfarbe, Oberflächen-Balken, Messwertkästchen) oder weg, spätere und „ohne Termin“ weg; Brandherde und Flächen immer (T4). Legenden und Ergebniskarte zählen nur die Proben des Tages, dazu „grau: Proben vom 12.08.2026“. Schriftfeld/Fußzeile „Ortstermin 20.08.2026 (Nachbeprobung)“ bzw. „Ortstermine 12.08. · 20.08.2026“. „Alle Pläne“ lässt Geschosse ohne Probe des Tages weg und sagt welche (T7). Satz in ③: „Ausgabe für den Ortstermin am 20.08.2026 – 8 Proben, 10 frühere grau“.
- **Rückfrage (T15):** Würden Proben „ohne Termin“ in einer Termin-Ausgabe fehlen, nennt PlanKit sie mit Grund und dem Weg (Datum in LabelKit berichtigen oder „Alle Termine“) – „OK = trotzdem ausgeben“. Sperrt nichts. Plan, Ergebniskarte und Anlage Probenahme.
- **Dateinamen (T5, T6):** mehrere Termine immer mit Zusatz, auch für den Tag von Termin 1: `Probenplan <Ordner>[ - <Plan>] - Termin 20.08.2026[ - Ergebniskarte].pdf`, `… - alle Termine …`; Bilder ebenso. Gleicher Name schon da: die bisherige Rückfrage ersetzen / „(2)“. Eine Datei ohne Zusatz wird nie angefasst. Ein Termin: alle Namen wie bis 2.6.3.
- **Anlage Probenahme (T8):** folgt der Wahl – Probenverzeichnis und Probenblätter nur mit den Proben des Tages (gesetzte und offene), Fotos über die Proben, Lagepläne wie die Plan-Ausgabe; Deckblatt nennt den gewählten Termin; Prüfprotokoll nennt Wahl, ausgelassene Proben und Pläne. Name `<Nr>_<Titel>_Termin-20-08-2026_Probenahme_<Datum>.docx`; gekürzt wird nur Nummer und Titel, „_Probenahme_<Datum>“ bleibt immer ganz.
- **Raumbuch und Wandansichten (T9):** unverändert über alle Termine, bei mehreren Terminen gelbe Zeile „Enthält Proben aller Ortstermine.“
- **Link `mitteilung=` (T11):** nur gelesen und nur für das Projekt aus dem Link – ein Tag → dieser, alle Tage → „Alle Termine“, mehrere (nicht alle) → der neueste mit Satz „2. Mitteilung: Termine 20.08. und 03.09.“; unbekannt → Vorwahl. Danach gilt die eigene Wahl. `_Projekt.json` wird nie geschrieben.
- **Plannamen-Schutz (neu gegenüber dem Plan, folgt aus BerichtKit 1.27.0/Projektzentrale 1.56.0):** Als Name eines Plans lehnt PlanKit „Termin TT.MM.JJJJ“ (auch einstellig), „alle Termine“ und jeden Namen mit dem ganzen Wort „Ergebniskarte(n)“ ab – BerichtKit und Projektzentrale lassen solche Pläne im Termin-Betrieb aus. Ein bestehender Plan mit so einem Namen: gelbe Zeile „bitte umbenennen“, nie still umbenannt. „Termine“, „2. Termin“, „Terminal“ bleiben erlaubt.
- Tests: neu `tests/termine.mjs` (Regel), `tests/ortstermine-browser.mjs` (Ablauf mit zwei Terminen und zwei Geschossen, Ergebniskarte, Anlage, Link, ein Termin wie bis 2.6.3, Kette mit BerichtKit `anlagen.js` und Projektzentrale `mitteilungen.js`, Legende über die Module); `tests/export-name.mjs` (Namen, Anlage mit langem Titel, Plannamen-Schutz) und `tests/kopien.mjs` (#17 `ortstermine.js` Byte für Byte) erweitert.

## 2.6.3 – 26. November 2026 · Anlage Probenahme: Fotos in Unterordnern von „Fotos“ (vor FotoKit 2.7.0)

Plan: `claude/fotokit-ortstermine-plan.md` (4.3) und `claude/fotokit-ortstermine-entscheidungen.md` (O2, O3, O10) im Spektron-Projekt, Schritt 2.

- **Foto über den Weg:** FotoKit 2.7.0 wird Fotos in Unterordnern von `Fotos/` unter dem Schlüssel „Unterordner/Datei“ führen (`bilder["Bilder A/IMG_0001.jpg"]`, eine Ebene, „/“ als Trenner). PlanKit liest ein solches Foto jetzt erst im Unterordner, dann die Datei (`annex-run.ts`, `fotoDatei`). Ein Schlüssel ohne „/“ ist wie bisher eine Datei direkt in `Fotos/`. In der Anlage steht als Dateiname der Schlüssel (z. B. „Bilder A/IMG_0001.jpg“), gleiche Dateinamen in zwei Ordnern sind zwei Fotos.
- **Nur eine Ebene:** Ein Ordnerteil, der leer ist, „..“ heißt oder mit „_“ oder „.“ beginnt, und tiefere Wege werden nicht gelesen – das Foto gilt als „fehlt“.
- **Kein Abbruch mehr:** Bisher brach die ganze Anlage mit „Failed to execute 'getFileHandle' … Name is not allowed.“ ab, sobald ein Schlüssel mit „/“ eine Probe trug (nachgestellt auf 2.6.2). Jetzt wird jeder Fehler beim Lesen eines Fotos (Unterordner fehlt, Name nicht erlaubt, Datei nicht lesbar) je Foto abgefangen: das Foto steht im Prüfprotokoll unter „Fotos in FotoKit erfasst, aber nicht im Ordner „Fotos““, die Anlage wird erstellt.
- Ohne Unterordner-Fotos ändert sich nichts. Kein Dateiformat geändert, `_Bildumbenenner.json` wird nur gelesen.
- Tests: neu `tests/anlage-unterordner.mjs` (Chromium, erfundene Daten) – Foto direkt, in „Bilder A“ und gleichnamig in „Bilder B“ (zwei Prüfsummen), dazu ein fehlendes Foto und sechs Wege, die nicht gelesen werden dürfen, obwohl dort eine Datei liegt (`_aussortiert/…`, `.versteckt/…`, `../…`, `Bilder A/Tiefer/…`, `/…`, `Bilder A/`).

## 2.6.2 – 21. November 2026 · Hinweis ohne Projektnummer nur noch in ResultKit, Veröffentlichen nach den Tests, Kopien geprüft (Audit Lauf 5)

Plan: `claude/spektron-audit-2026-11-5-gesamt-plan.md` im Spektron-Projekt (PR 5). Nach ResultKit 2.6.1 (resultkit#38).

- **E11 (Entscheidung 5):** Nennt die Auftragsreferenz eines Prüfberichts **gar keine** Projektnummer, zeigt PlanKit keinen Hinweis „passt möglicherweise nicht zur Gutachtennummer“ mehr – ResultKit 2.6.1 zeigt ihn dort, wo die Berichte geprüft werden (in Projekten kommen PlanKits Berichte nur noch aus ResultKit). Eine **fremde** Projektnummer meldet PlanKit weiter.
- **Veröffentlichen nach den Tests:** `pages.yml` startet erst, wenn „Automated tests“ für genau diesen Stand von `main` grün ist (`workflow_run`, Checkout `head_sha`; wie ResultKit 2.6.1). Von Hand weiter jederzeit. Die Tests liefen schon seit B14 auch auf `main`, aber die Seite ging trotzdem sofort live.
- **Kopien (E4 #7/#8/#9/#11/#13/#15/#16):** neu `tests/kopien.mjs` – Bewertungskern (`results.ts`) wörtlich wie ResultKit `bewertung.ts`; `skalen-archiv.js` Byte für Byte wie ResultKit; Beschreibungsvergleich mit 1 296 Fällen wie ResultKit (`audit2.mjs` verglich nur `beschreibungWeichtAb` an wenigen Paaren); `RAEUME`, `RAEUME_ALT`, `MUSTER` wie AidKit `konventionen.js`; Word-Schreiber `docx.ts` erzeugt für drei Dokumente dieselben Bytes wie die Projektzentrale; F7-READER wörtlich wie LabelKit. Die CI holt dafür auch AidKit und LabelKit daneben (`KOPIEN_PFLICHT`).

## 2.6.1 – 20. November 2026 · Raumkürzel KIZ/TRH in Bohrkern-IDs (Audit Lauf 4, D14)

Plan: `claude/spektron-audit-2026-11-4-text-plan.md` im Spektron-Projekt (PR 6, Schritt 2 von 5). Folgt AidKit-Handbuch 0.31.0 (`konventionen.js`).

- **Wandansichten:** Die Raumliste für den Raumnamen über einer Wand (wenn LabelKit keinen Raum/Ort hat) kennt jetzt **KIZ** (Kinderzimmer) und **TRH** (Treppenhaus). Die früheren **KZ** und **TH** bleiben gültig (`RAEUME_ALT`) – alte LabelKit-Dateien zeigen weiter „Kinderzimmer“ bzw. „Treppenhaus“, nichts wird umgeschrieben. Kern-IDs bleiben in Großbuchstaben (`EG-KiZ-…` ist weiter keine gültige ID).
- **Alte und neue Kerne derselben Wand** (z. B. `EG-KZ-B-7` und `EG-KIZ-B-8` in einer Datei) stehen in **einer** Wandansicht: gruppiert wird nach der neuen Schreibweise. Die Kern-IDs in Zeichnung, Tabelle und CSV bleiben, wie LabelKit sie hat; die Wandkennung (z. B. im Word-Bildtext) kommt vom ersten Kern – reine Altdateien sehen genau aus wie bisher.
- Kein Dateiformat geändert; der `.probenplan` speichert keine Wandansichten.
- Tests: `wandansicht.mjs` – Wände aus alten IDs mit KZ und TH und aus neuen mit KIZ und TRH zeigen den Raumnamen; gemischt alt/neu ergibt eine Wand je Raum und Fläche.

## 2.6.0 – 20. November 2026 · Ersetzen mit anderer Beschreibung, Projektnummer neben einem Datum (Audit Lauf 2)

Plan: `claude/spektron-audit-2026-11-2-bericht-plan.md` im Spektron-Projekt (PR 5; Befunde B3, B4, B14).

- **B4 – andere Beschreibung beim Ersetzen:** In „Laborproben prüfen“ vergleicht PlanKit je Zeile mit Konflikt die Beschreibung am schon gesetzten Punkt – die sichtbare Notiz und die Beschreibung der Labordaten, auch bei einem Punkt ohne Labordaten – (bzw. in „Noch zu platzieren“) mit der neuen Zeile – gleich wie ResultKit (`beschreibungWeichtAb`: Leerraum, Groß/Klein, Striche, Anführungszeichen, Leerraum um Kommas; „Tiefe: …“ am Ende und Bohrkerne zählen nicht). Weicht sie ab, ist die Zeile gelb, die Warnung nennt beide Texte („P4: Beschreibung am Punkt: „…“ – im Prüfbericht: „…“. Gehört der Wert zu dieser Stelle?“), und **„Alle Konflikte: Aktualisieren“ lässt sie aus** – sie wird einzeln gewählt. Hintergrund: Hat LabelKit vor der ersten festen Nummer umnummeriert, übertrug „Notiz, Labordaten und Herkunft ersetzen“ still Beschreibung und Werte einer anderen Probe auf den Punkt. `applyLabImport` ist unverändert; kein neues Feld, kein neues Format.
- **B3 – Projektnummer in der Auftragsreferenz:** Der Hinweis „Auftragsreferenz … passt möglicherweise nicht zur Gutachtennummer …“ liest Nummern nach `PROJEKTNUMMER v1` (zeichengleich mit ResultKit und dem Datenarchiv der Projektzentrale): Ein Datum wie „18.11.2026“ ist nie eine Projektnummer, und stehen mehrere Nummern da, zählt die der Gutachtennummer. „Ortstermin 18.11.2026 / 26.0604“ im Projekt 26.0604 warnt nicht mehr. Ohne Nummer in der Referenz bleibt der Hinweis wie bisher.
- **B14 – Tests:** Die Testsuite läuft jetzt auch nach jedem Merge auf `main` und jede Nacht (wie ResultKit). ResultKit wird daneben geholt; `tests/audit2.mjs` prüft den Block `PROJEKTNUMMER v1` zeichengleich und den Beschreibungsvergleich gegen ResultKit (in der CI Pflicht).
- Tests: neu `tests/audit2.mjs` (Node), in `labreport.mjs` ein Browserfall je Engine (gelbe Zeile, Warnung, Sammelknopf lässt die Zeile aus, „Abbrechen“ ändert nichts).

## 2.5.0 – 17. November 2026 · Skizze: Schrift der Raumnamen einstellbar

Rückmeldung R-20261116-124630-SK: Auf einer Skizze waren die Raumnamen zu klein zum Lesen, und die Schriftgröße ließ sich nicht ändern.

- **„Schrift“ je Raum** (Skizze › „↖ Auswählen“ › Raum antippen, neben „Name“): *automatisch* · *klein* (20 cm) · *mittel* (30 cm) · *groß* (45 cm) · *sehr groß* (70 cm). *Automatisch* ist wie bisher (nach Raumgröße, 14–40 cm) und ist für alle bestehenden Räume eingestellt. Die Zeile darunter (Fläche bzw. BRANDRAUM) wächst mit (70 %). Jede Änderung ist ein Rückgängig-Schritt.
- **Daten:** neues Feld `fs` am Skizzenraum (`plan.sketch.rooms[].fs`, nur die vier Werte). **Projektformat 8** – aber nur, sobald ein Raum eine eigene Schrift hat; alle anderen Dateien bleiben in ihrem Format und öffnen unverändert. Ältere PlanKit-Fassungen (bis 2.4.0) öffnen Format 8 nicht („… stammt von einer neueren PlanKit-Version. Bitte PlanKit aktualisieren“), statt die Angabe beim Speichern still zu verlieren. „automatisch“ entfernt die Angabe wieder; das Format wird nie herabgesetzt. Eine eigene Schrift in einer Datei mit Format bis 7 wird abgewiesen („… benötigt Projektformat 8“).
- Andere Apps lesen von der PlanKit-Datei nur Name, Datum und Prüfsumme – für sie ändert sich nichts. Nachzeichnung (Format 7) unverändert; ihre Raumnamen stehen in keiner Ausgabe.
- Tests: `skizze.mjs` (Auswahl, Planbild, Format 8, „automatisch“, Abweisen); in `align.mjs` und `nachzeichnen-browser.mjs` gilt jetzt Format 9 als „zu neu“.

## 2.4.0 – 12. November 2026 · Nachzeichnen vollständig: Wände, Türen, Fenster, Verbinden (Stufe 2 von „Nachzeichnen“)

Plan: `claude/plankit-nachzeichnen-plan.md` im Spektron-Projekt (Entscheidungen vom 12.11.2026), Stand: `claude/plankit-nachzeichnen-stand.md`. **Kein neues Dateiformat** – Wände, Öffnungen und `joins` trug schon Format 7 aus 2.3.0.

- **Wand** (E14/E16): frei von Punkt zu Punkt, auch schräg. Die Enden rasten an Raumecken und Wandenden ein, sonst an Raumkanten und Wänden (12 px am Bildschirm), sonst bleiben sie frei – kein Raster. Liegt die Richtung nahe an einem 15°-Schritt (±4°), wird sie genau ausgerichtet (wie in der Skizze); trifft sie dabei eine Kante, endet sie genau auf ihr. Unter „Auswählen“ lässt sich eine Wand verschieben und jedes Ende einzeln ziehen.
- **Tür und Fenster** (E11): auf einer Raumkante oder Wand von Kante zu Kante ziehen; ein einfacher Tipp setzt eine Standardbreite (Anteil der längeren Planseite: Tür 2,5 %, Fenster 3,5 %, höchstens 80 % der Wand), deren Enden sich unter „Auswählen“ ziehen lassen. Türen und Fenster wandern mit ihrer Wand bzw. ihrem Raum; ohne Wand fallen sie weg. **Keine Meter-Felder, keine Längen, keine m² – nirgends.**
- **„gehört zu Raum …“ / „Verbindung lösen“** (E18): Rechteck wählen, „gehört zu Raum …“, den anderen Raum antippen (er muss das Rechteck berühren oder überlappen). Steht ausdrücklich in der Datei (`joins`), ist ein Rückgängig-Schritt; Name und „Brandraum“ gelten für den ganzen Raum, die gemeinsame Kante ist keine Wand mehr (Türen/Fenster darauf fallen weg). **Rechtecke mit gleichem Namen, die nicht verbunden sind, bleiben getrennte Räume mit Wand dazwischen.** Proben, deren Raum aus dem bisherigen Raum des Rechtecks stammte und die jetzt im Zielraum liegen, übernehmen dessen Namen (wie beim Umbenennen); Räume aus LabelKit und Handeingaben bleiben. Liegt das gewählte Rechteck über dem Ziel, bleibt das Ziel darunter antippbar. **Verliert ein verbundenes Rechteck den Kontakt zu seinem Raum** (verschoben, verkleinert, Zwischenstück gelöscht), wird es im selben Rückgängig-Schritt wieder ein eigener Raum – mit Hinweis.
- **Schon gesetzte Proben** (E22): Nach „Fertig“ (geprüft oder „Später prüfen“) erscheint einmal eine Karte. Oben das **Angebot** für Proben *ohne* Raum, die in einem nachgezeichneten Raum liegen – mit Liste („P3 → Küche“), „Übernehmen“ (ein Rückgängig-Schritt, setzt nur `raum`/`raumSkizze`) und „Nicht jetzt“. Darunter getrennt **„Bitte nachsehen“**: Proben, an denen ein anderer Raum steht, als der Punkt liegt („P7: an der Probe steht „Flur“, der Punkt liegt in „Küche““). Ein Klick zeigt die Probe im Plan; **geändert wird dort nie etwas**, es gibt keinen Sammelknopf. Als passend gilt auch, wenn der Raumname als ganzes Wort in der Angabe steht („EG Küche Brandraum“ ↔ „Küche“). Probennamen, Kennungen und Laborwerte bleiben unberührt.
- **Jederzeit wieder erreichbar:** In Schritt ② steht unter „Nachgezeichnete Räume zeigen“ die ruhige Zeile **„Proben mit Räumen vergleichen …“** (nur bei Plänen mit Nachzeichnung). Sie öffnet dieselbe Karte mit dem aktuellen, neu berechneten Stand, ohne die Nachzeichnung zu öffnen. Gibt es nichts zu zeigen, steht dort ein Satz („Nichts nachzusehen: …“) statt einer leeren Liste.
- **Schalter in ②** (E23): neben „Ergebnisfarben zeigen“ steht „Nachgezeichnete Räume zeigen“ (nur bei Plänen mit Nachzeichnung), Standard aus. Ausgeschaltet sieht die Karte aus wie bisher; eingeschaltet liegt die Nachzeichnung als eigene Ebene über dem Plan – nur am Bildschirm, in keiner Ausgabe.
- **Prüfen** (E19): die Frage heißt jetzt „Stimmen Wände und Räume mit dem Plan überein?“. Jede Änderung an der Geometrie – auch Wand, Tür, Fenster, Enden ziehen, Verbinden, Lösen – nimmt „geprüft“ weg; Umbenennen und Brandraum nicht.
- **Anleitung:** je Werkzeug genau ein Satz in der Leiste.
- **Ausgaben unverändert, jetzt auch für PDF und Word verglichen:** PNG und PDF · A4 sind mit und ohne Nachzeichnung bytegleich (mit Wand, Tür, Fenster, verbundenem Raum und eingeschaltetem Schalter). In der Word-„Anlage Probenahme“ sind alle Bilder bytegleich und der Text gleich – bis auf Prüfsumme und Stand der PlanKit-Datei im Prüfprotokoll (die Datei enthält dann die Nachzeichnung).
- Tests: neu `nachzeichnen-waende.mjs` (Node), `nachzeichnen-waende-browser.mjs`, `nachzeichnen-ausgaben.mjs`; in `nachzeichnen-browser.mjs` nur der Wortlaut der Prüffrage.

## 2.3.0 – 12. November 2026 · Räume nachzeichnen (Stufe 1 von „Nachzeichnen“)

Plan: `claude/plankit-nachzeichnen-plan.md` im Spektron-Projekt (Entscheidungen vom 12.11.2026).

- **Räume über einem geladenen Plan nachzeichnen:** Schritt ① „Plan vorbereiten“ › „Räume nachzeichnen“ (bei PDF-, Bild- und SVG-Plänen; bei Skizzen weiter „Skizze bearbeiten“). Rechteck über einen Raum ziehen, Namen geben, „Brandraum“. Plan darunter, Nachzeichnung halb durchsichtig in PlanKit-Blau; Schalter „Plan + Nachzeichnung · nur Plan · nur Nachzeichnung“. Kanten rasten an Nachbarräumen ein (12 px am Bildschirm), kein Raster. Jede Aktion ein Rückgängig-Schritt. **Keine Maße, keine Flächen; die Nachzeichnung liest und schreibt nie einen Maßstab.**
- **Prüfen:** „Fertig – jetzt prüfen →“ zeigt den Plan in voller Stärke und die Nachzeichnung als Umriss; „Ja, geprüft ✓“ schreibt Datum und Kürzel (`checked: {date, by}`). Das Kürzel wird beim ersten Bestätigen einmal erfragt (Vorschläge aus der Mitarbeiterliste) und je Browser gemerkt (`plankit-kuerzel`). Jede Änderung an der Geometrie nimmt „geprüft“ weg, Umbenennen und Brandraum nicht. Stand in ①: „Nachzeichnung: geprüft am … (Kürzel)“ bzw. gelb „noch nicht geprüft“; einmal je Sitzung ein Hinweis beim Wechsel nach ③.
- **Raum an der Probe:** Eine Probe, die in einen nachgezeichneten Raum gesetzt wird, bekommt `raum` und `raumSkizze` wie bei der Skizze (Raum aus LabelKit hat Vorrang; unabhängig vom Schalter „Schnellskizze“). Umbenennen des Raums zieht genau diese Proben nach. Schon gesetzte Proben werden nicht angefasst (Angebot und Prüfliste folgen in 2.4.0).
- **Daten:** neues Feld `plan.trace` (`src/trace.ts`): `rooms` (mit `joins` für ausdrücklich verbundene Rechtecke – Bedienung dazu in 2.4.0), `walls`, `openings`, `checked`. Planeinheiten wie die Probenpunkte. Nie zusammen mit `plan.sketch`. Strenge Prüfung beim Öffnen; höchstens 200 Räume, 1 000 Wände, 400 Öffnungen.
- **Projektformat 7:** nur, sobald ein Plan eine Nachzeichnung hat; alle anderen Dateien bleiben in ihrem Format und öffnen unverändert. PlanKit bis 2.2.0 öffnet Format 7 nicht („… stammt von einer neueren PlanKit-Version. Bitte PlanKit aktualisieren“). `alignProject` setzt das Format nicht mehr herab.
- **Plan vorbereiten:** Drehen um 90° und Zuschneiden nehmen die Nachzeichnung exakt mit („geprüft“ bleibt; ein Zuschnitt, der sie abschneiden würde, wird abgelehnt). **Ausrichten und Entzerren sind gesperrt, solange es eine Nachzeichnung gibt** („Erst ausrichten, dann nachzeichnen – oder die Nachzeichnung löschen“). „Diesen Plan ersetzen …“ nennt die Nachzeichnung in der Rückfrage.
- **Ausgaben unverändert:** Die Nachzeichnung ist eine eigene Ebene und steht in keiner Ausgabe (Probenplan, Anlage Probenahme, Ergebniskarte, Wandansichten, Raumbuch, CSV).
- **Projektordner:** Eine Projektdatei aus einer neueren PlanKit-Fassung gilt beim Öffnen des Ordners nicht mehr als „beschädigt“ – PlanKit meldet „bitte aktualisieren“ und bietet keine älteren Fassungen an.
- **Umbau ohne Verhaltensänderung:** Der Skizzen-Editor liegt in `src/zeichnen.ts` (eigener Commit, Editorblock zeichengleich); Skizze und Nachzeichnung teilen sich Zeiger, Auswahl, Tasten und Rückgängig.
- Tests: neu `nachzeichnen.mjs` (Node) und `nachzeichnen-browser.mjs`; angepasst nur `align.mjs` (Format 8 statt 7 ist „zu neu“; Modulliste), `areas.mjs` (Modulliste), `folder.mjs` (ein Prüfpunkt dazu).

## 2.2.0 – 11. November 2026 · Chlorid genau 10 µg/cm² „im Bereich“ (Audit m7, Entscheidung 4)

- **`KORROSION-CHLORID v2`** (gleich in ResultKit, PlanKit, FotoKit, BerichtKit): Die Stufe „oberhalb“ trägt `ueber: true` und zählt erst über 10 µg/cm² (100 mg/m² usw.); genau 10 liegt „im Bereich“, genau 5 bleibt „im Bereich“. Keine neue Zahl, keine Rundung. `rate`/`rangeText` → Ergebniskarte, Legende (Bildschirm, PDF/PNG-Export), Anlage Probenahme, Raumbuch, Wandansichten, Skalen-Editor („5 – 10 µg/cm²“ · „> 10 µg/cm²“).
- **Angepasste Chlorid-Skala** (`results.vds` in der `.probenplan`): gleiche Stufenzahl und Grenzen wie die Referenz → dieselbe Regel (`vdsRegel`, nur im Speicher); andere Grenzen → jede Kategorie ab ihrem „ab“-Wert wie bisher. `setScale` speichert ohne `ueber` – `.probenplan` unverändert. Hinweis im Skalen-Editor.

## 2.1.1 – 11. November 2026 · LabelKit-Dateiregel überall (Audit o7, o8, o13, m1)

- **„Ordner seit der Übernahme geändert“ (o13):** Der Stand zählt nur noch die LabelKit-Datei dieses Projekts (dieselbe Wahl wie „Proben übernehmen“) – wie ResultKit 2.3, Projektzentrale 1.44 und FotoKit 2.1.2. Eine fremde Datei gibt den Hinweis nicht mehr. Einmalig kann er erscheinen, wo bisher eine fremde oder eine nur nach Änderungsdatum neuere datierte Datei mitzählte: in ResultKit einmal „Erneut übernehmen“.
- **Anlage Probenahme:** Quelle „Probenerfassung LabelKit (Projektdatei)“ und Bohrkern-Zuordnung nur aus der Datei dieses Projekts (bisher die neueste beliebige). Keine eigene Datei, nur fremde → Prüfpunkt „Keine LabelKit-Datei dieses Projekts …“.
- `spektron-ordner.js` (LabelKit-Hauptdatei nach Projektnummer, o7) und Leiste v3 („Proben ✓“ nur für eine Datei dieses Projekts, o8) byte-gleich mit den anderen Apps. `.probenplan` unverändert.

## 2.1.0 – 11. November 2026 · Audit Kernkette (M5, m10, m1)

- **Laborproben prüfen (M5):** Kommt die Liste aus LabelKit oder aus ResultKit (`_Ergebnisse.json`), sind P-Nummer, Probenreferenz, Beschreibung, Probenart, Labor-Nr., Probenahmedatum, Berichtsnummer, Auftragsreferenz und Labor nur lesbar; „Zeile hinzufügen“ entfällt, unter „Bei belegter Kennung“ gibt es für solche Proben kein „Nächste freie P-Nummer“ mehr. Form, Reihenfolge und Entfernen bleiben. Eine Zeile sagt, woher die Daten kommen (LabelKit bzw. Prüfbericht). Freier Plan mit XML/PDF direkt: wie bisher änderbar (Messwerte waren und sind nirgends eintippbar).
- **Im Projekt keine beliebige Datei mehr (M5):** „Andere Datei …“ entfällt; Dateiauswahl und Ziehen ins Fenster lehnen im Projekt jede Datei ab. Proben kommen nur aus LabelKit und ResultKit dieses Projekts, an dem Ort, den `spektron-ordner.js` nennt.
- **„Probenliste speichern“:** aus dem Projekt vorbelegte Angaben (Berichtsnummer, Labor, Auftragsreferenz, Quelldatei) sind nur lesbar, leere Felder bleiben zum Ergänzen.
- **LabelKit-Datei (m1):** „Proben übernehmen …“, der Storno-Hinweis und die Wandansichten lesen nur noch die Datei dieses Projekts – dieselbe Wahl wie LabelKit 5.1 (Name beginnt mit der Projektnummer, auch die datierten Namen; „<Nr>_Daten.json“ vor später gespeicherten nach `gespeichertAm`). Liegt keine eigene Datei dort, lädt PlanKit nichts und sagt es in einer Zeile – nie die neueste fremde Datei.
- **Umbenannter Projektordner (m10):** Fehlt „Probenplan <Ordner>.probenplan“ und liegt genau eine Projektdatei dieses Projekts unter früherem Namen dort, fragt PlanKit „Projektdatei unter früherem Ordnernamen“ und speichert nach „Öffnen und unter neuem Namen speichern“ unter dem neuen Namen. Die alte Datei bleibt unverändert; beim nächsten Öffnen keine Frage mehr. Mehrere solche Dateien: der bisherige Dialog.
- `.probenplan`-Format, `spektron-ordner.js`, `mosaik-leiste.js` unverändert.

## 2.0.1 – 10. November 2026 · Dateien an zwei Orten (Audit K1)

- `src/spektron-ordner.js` byte-gleich mit Projektzentrale 1.43.0: liegt die PlanKit-Datei (`.probenplan`) in `_Spektron/PlanKit`, gilt sie – auch wenn in „Pläne“ eine weitere `.probenplan` liegt (z. B. eine Notfallkopie); vorher schaltete die das Projekt ohne Hinweis auf „Pläne“ zurück. Gleiches für Projekt-, LabelKit-, Ergebnis- und FotoKit-Dateien, die PlanKit liest.
- Neue Zeile `#zwei-orte` zwischen Kopf und Arbeitsfläche: beide Dateien mit Datum, welche gilt (`zweiOrteZeilen` in `src/so.ts`). Gelöscht wird nichts.
- Die Zeile wird auch beim Zurückkommen ins Fenster neu geprüft. Gilt für die PlanKit-Datei inzwischen ein anderer Ort als beim Öffnen (z. B. Umzug, während PlanKit offen war), speichert PlanKit nichts mehr über den alten Ordner, bis das Projekt neu geöffnet ist (Status „⚠ Speicherort geändert“).

## 2.0.0 – 5. November 2026

- **Einfache Oberfläche (Spektron Schritt 3)** wie LabelKit 5.0 und FotoKit 2.0: oben das Kopfband (Spektron-Leiste v3, kompakt), auf der Karte drei Schritte – ① Plan laden · ② Proben setzen · ③ Plan ausgeben. Rechts steht je Schritt nur, was dazugehört (Planliste und „Plan vorbereiten“ · Probenliste · Ausgabe mit „Darstellung“ und „Weitere Anlagen“), unten „Mehr …“, der Speicherstand und eine Hauptaktion.
- ② beginnt gleich mit der nächsten offenen Probe: „Als Nächstes setzen: P3 · EG Flur … · einfach in den Plan tippen“ mit „Überspringen“ und „Pause“. Ohne offene Probe hält PlanKit an („Probe von Hand“ wählen). Ein Tipp auf einen vorhandenen Punkt wählt ihn aus, statt eine Probe darauf zu setzen.
- „＋ Plan“ heißt jetzt „＋ Weiteren Plan (Geschoss) …“ bzw. „Diesen Plan ersetzen …“; Pläne wechseln oben rechts auf der Karte.
- Ausgabe: im Projektordner ist „Word · Anlage Probenahme“ vorgewählt, ohne Ordner PDF A4, danach die letzte Wahl. Nach dem Speichern „Weiter: Bericht →“, bis sich am Plan etwas ändert.
- Kennungen von Laborproben kommen aus LabelKit und sind in PlanKit nicht mehr änderbar.
- Entfallen (nur Darstellung): Werkzeugleiste links, Planleiste unten, Reiter der Seitenleiste, Schalter „Neue Liste (Test)“ mit der alten langen Spalte, Legende unter der Karte, Dunkelmodus-Regel. Alle Tastenkürzel bleiben; ein Kürzel aus einem anderen Schritt wechselt erst dorthin.
- Projektdatei, Speicherorte und Exporte unverändert.

## 1.53.0 – 1. November 2026

- Spektron-Leiste v2: Schritt „BerichtKit · Brandbericht“ bzw. „· Asbestbericht“, wenn BerichtKit sich die Berichtsart des Projekts gemerkt hat (der Link öffnet genau diese); Haken bei BerichtKit nur für einen gespeicherten Bericht dieser Art, dessen Datei noch in „Mitteilungen“ liegt (Projekte ohne BerichtKit-Angaben wie bisher nach dem Dateinamen). Nach dem gespeicherten Bericht heißt der Knopf „Weiter: Ans Büro übergeben →“ (Projektzentrale, eigenes Fenster). „Weiter“ nennt im Tooltip Ziel und Grund. Keine Nummern mehr an den Schritten (✓ reicht), die eigene App ist deutlicher markiert, „Aktuelles Projekt“ im Projektmenü lädt nicht mehr neu.
- Projektdatei unverändert.

## 1.52.0 – 31. Oktober 2026

- **Keine stille Browserkopie mehr** (Workflow-Review, Befund 20): Öffnest du PlanKit ohne Projekt (`#projekt`), kam bisher die zuletzt gesicherte Fassung als freier Plan zurück – auch wenn sie die Kopie eines Projekts aus dem Projektordner war. Änderungen daran landeten dann nur im Browser, nicht im Projekt.
  - **Projekte im Projektordner** sichern ihre Browserfassung nur noch unter dem Ordnerschlüssel (`projekt:<Ordner>`), nicht mehr als „letzte Sicherung“. Die freie Sicherung gehört damit nur noch zu Plänen ohne Projektordner und wird durch ein Projekt aus dem Ordner nicht mehr überschrieben.
  - **Freier Plan:** Der Status oben sagt „✓ Lokal gesichert – nicht in einem Projektordner“. Beim Neustart kommt er mit dem Hinweis „Sie liegt in keinem Projektordner“ zurück.
  - **Herkunftsvermerk:** Die freie Sicherung trägt den Vermerk „freier Plan“ im selben Datensatz (`browserKopie`, nur im Browser, nie in der Projektdatei). Überschreibt eine ältere PlanKit-Version – auch ein beim Update noch offener alter Tab – die Sicherung, fehlt der Vermerk, und es gilt der nächste Punkt.
  - **Sicherung aus einer älteren Version** (ohne Herkunftsvermerk) wird nicht mehr still geöffnet: Eine Rückfrage „Browser-Zwischenspeicherung gefunden“ bietet „Als Datei sichern“ (öffnet nichts, die Sicherung bleibt liegen) oder „Trotzdem öffnen“. Danach fragt PlanKit nicht mehr.
- **„Grundriss ersetzen …“ statt „＋ Plan“ oben:** Der Knopf oben ersetzt den ganzen Plan – mit allen Markierungen und Flächen –, nicht nur den Hintergrund. Mit offenem Plan heißt er jetzt „Grundriss ersetzen …“ (in schmalen Fenstern „Plan ersetzen …“, damit die Statusanzeige Platz behält; ohne Plan weiter „＋ Plan“). Im Projektordner steht die Versionsnummer unter 1700 px Fensterbreite nicht mehr als eigenes Feld oben, sondern im Tooltip von „PlanKit“. Ein weiteres Geschoss legt „＋ Plan“ unter dem Plan an; der Tooltip und die Kurzanleitung sagen das.
- **Rückfrage beim Ersetzen:** „Aktuellen Plan ersetzen?“ nennt, dass Markierungen und Flächen mit ersetzt werden, und bei einem Plan ohne Projektordner, dass er nur in diesem Browser liegt (Knopf „Projekt sichern & weiter“ wie bisher). Im Projektordner bleibt die Kopie „(Kopie vor dem Ersetzen …)“ wie bisher. Beim Öffnen eines Projekts aus dem Ordner über einen freien Plan lautet der Text entsprechend.
- Projektdatei unverändert. Neue Texte in „du“.
- Test: `tests/browser-kopie.mjs` (Chromium; Projektordner in Chromium).

## 1.51.0 – 31. Oktober 2026

- **Stornierte Proben aus LabelKit** (Folgeänderung zu LabelKit 4.49.0 „Proben stornieren“): Eine Probe mit `storniert` in der LabelKit-Projektdatei ist keine Probe mehr. PlanKit behandelt sie wie gelöscht, ihre Nummer bleibt aber vergeben.
  - **„Proben übernehmen …“** bietet sie nicht an; die Prüftabelle nennt sie („P2 ist in LabelKit storniert und wird nicht übernommen – die Nummer bleibt vergeben.“). Eine früher übernommene offene Probe kommt beim Übernehmen aus **„Noch zu platzieren“** und zählt nicht mehr als offen (Zähler, Reiter, Weiter-Platzieren).
  - Die Nummer wird **nicht neu vergeben**: „Nächste freie P-Nummer“ überspringt sie, und neue Proben im Plan beginnen hinter der höchsten übernommenen oder stornierten Nummer.
  - **Schon gesetzter Punkt:** Oben erscheint je Probe „P7 ist storniert – Punkt entfernen?“ (Tooltip: wann, Kürzel, Grund). **„Punkt entfernen …“** fragt noch einmal und entfernt den Punkt (rückgängig mit Strg+Z; er kommt nicht zurück in die offene Liste). **„Behalten“** lässt ihn stehen, wie er ist – der Browser merkt sich das je Projekt und Stornierung; wird später neu storniert, kommt der Hinweis wieder. Nichts wird von selbst entfernt.
  - **Im Projektordner** liest PlanKit dafür die neueste `…_Daten.json` (wie die Ergebnisse aus ResultKit: beim Öffnen, beim Zurückkommen ins Fenster und alle 20 s). Steht eine stornierte Probe noch unter „Noch zu platzieren“, fragt derselbe Hinweis („… aus „Noch zu platzieren“ nehmen?“). Datei eines anderen Projekts: kein Hinweis. Ohne Projektordner gilt der letzte LabelKit-Import.
  - **Storno aufgehoben:** Der Hinweis verschwindet, „Proben übernehmen …“ bietet die Probe wieder an – mit derselben Nummer.
  - **Alle Proben storniert** (z. B. alle schon platziert): „Übernehmen“ ist trotzdem möglich – die Prüftabelle sagt „Alle Proben der LabelKit-Datei sind storniert.“, die Nummern werden belegt und der Hinweis erscheint auch im freien Plan.
  - Korrigiert LabelKit Kürzel oder Grund einer Stornierung, zeigt der Hinweis den neuen Stand.
  - Projektdatei unverändert. Neue Texte in „du“.
- Tests: `tests/storno.mjs` (Node) und `tests/storno-browser.mjs` (Chromium und WebKit, Projektordner in Chromium).

## 1.50.0 – 30. Oktober 2026

- **Keine Frage „Gespeicherte Fassungen prüfen“ mehr bei fast jedem Öffnen** (Workflow-Review, Befund 5): Bisher bot PlanKit jede `.probenplan` im Planordner an, die von der Projektdatei abweicht – und weil jedes Speichern eine „(vorher …)“-Kopie anlegt, kam die Frage praktisch immer. Jetzt gilt: Ist die Projektdatei gültig, öffnet PlanKit sie ohne Frage. Nachgefragt wird nur noch bei einer Fassung, die nicht in der Projektdatei steht:
  - Wiederherstellung oder Speicherstand, neuer als die Projektdatei (abgebrochenes Speichern, Projektwechsel ohne Speichern);
  - Speicherstand, dessen Inhalt nie Projektdatei wurde und in keiner anderen Kopie liegt – auch wenn er älter ist. Das ist der Fall „zwei PCs speichern im selben Augenblick, der zweite überschreibt den ersten“: ohne diese Regel wäre die Arbeit des ersten nur noch auf der Festplatte zu finden.
  - „(vorher …)“-Kopien, „(Kopie …)“, „(Kopie vor dem Ersetzen …)“ und fremde Dateinamen nie; unlesbare Kopien allein auch nicht.
- Im Dialog ist **„Datei verwenden“ der grüne Hauptknopf** (bisher war es der letzte Knopf, also ein alter Dateiname).
- Fassungen heißen nach **Art und Zeit** statt nach dem Dateinamen: „Speicherstand vom 30.10.2026, 19:23:05 Uhr“, „Wiederherstellung vom …“, „Vorheriger Stand vom …“. Der Dateiname steht im Tooltip.
- Fehlt die Projektdatei oder ist sie beschädigt, bleibt alles wie bisher (alle abweichenden Fassungen, seitenweise).
- Neue Texte im Dialog in „du“.
- Tests: Die Folder-Suite klickt den Dialog nicht mehr automatisch weg – sie läuft ohne ihn durch. F2-Test (gleichzeitiges Speichern) prüft die Auswahlregel zusätzlich in Node und im Dialog den grünen Knopf und die Namen.

## 1.49.0 – 30. Oktober 2026

- Spektron-Leiste: neuer Schritt „BerichtKit“ (Asbest-Untersuchungsbericht) zwischen PlanKit und BelegKit – Haken, sobald ein Bericht in „Mitteilungen“ liegt. Gemeinsames Modul spektron-ordner.js: neuer Bereich „BerichtKit“ (Angaben zum Bericht in „_Spektron/BerichtKit“).

## 1.48.0 – 29. Oktober 2026

- **Seitenleiste mit Reitern und einer Probenliste (Test, abschaltbar):** Die lange Spalte ist in drei Reiter geteilt – **Proben** (Standard), **Plan & Ausgabe** (Punktgröße, Beschriftung, Maßstab & Norden, Ergebniskarte, Flächen) und **Raumbuch**. Am Reiter „Proben“ steht die Zahl der offenen Proben.
  - **Eine Liste für offene und platzierte Laborproben:** Fortschrittsbalken („10 von 37 platziert“), Filter Offen · Platziert · Alle, Suche nach Raum oder Kennung. Gruppiert nach Geschoss, dann Raum; Gruppen lassen sich auf- und zuklappen und zeigen ihren Stand („2/3“). Fertig platzierte Räume stehen zugeklappt am Ende. Im Raum stehen offene Proben vor den platzierten.
  - **Kompakte Zeilen (rund 32 px):** Kennung als Marke (durchgezogen = platziert, gestrichelt = offen), Bauteil · Oberfläche, Probenart. Mit der Maus über einer Zeile oder einem Punkt wird der Partner in Plan bzw. Liste hervorgehoben.
  - **⋯ je Zeile statt ✕:** Im Plan zeigen · Neu platzieren · Zurück zu offen · Punkt löschen (bei offenen: Aus der Liste entfernen). „Liste leeren“ und „Prüftabelle speichern“ stehen im ⋯-Menü der Liste. Alles ist mit Rückgängig umkehrbar.
  - Eine offene Zeile anwählen startet das Platzieren (mit Weiter-Platzieren); eine platzierte wählt den Punkt aus. Ziehen aus der Liste auf den Plan platziert genau diese Probe. Brandherde und Markierungen ohne Laborbezug stehen unter „Brandherde & weitere Markierungen“.
  - Mehrere Pläne: Die Liste zeigt die Proben aller Pläne; ein Punkt auf einem anderen Plan wird beim Anwählen dorthin gewechselt. Neu platzieren, Zurück zu offen und Löschen gelten für den aktiven Plan.
  - Ausschalten: Haken „Neue Liste (Test)“ oben in der Seitenleiste (gilt je Browser). Aus = Seitenleiste wie bisher mit der alten Probenliste.
  - Projektdatei unverändert (Schalter und Auf-/Zuklappen stehen nur im Browser).
- Formen: Ein gewählter Kreis bleibt am Punkt gespeichert – beim Platzieren, bei „Zurück zu offen“ und „Neu platzieren“. Bisher bekam eine Chlorid- oder Asbestprobe, die im Prüfdialog oder von Hand auf Kreis gestellt war, wieder die Form aus dem Probentyp (Quadrat/Raute).

## 1.47.0 – 29. Oktober 2026

- **Weiter-Platzieren (Test, abschaltbar):** Nach dem Platzieren einer Laborprobe wählt PlanKit gleich die nächste offene – zuerst im selben Raum, danach im nächsten Raum (Geschoss, dann Raum; Proben ohne Raum zuletzt). Der Platziermodus bleibt, der Punkt wird nicht mehr ausgewählt, die Fläche bleibt frei. Oben auf der Fläche steht „JETZT P11 · EG Flur · Decke · Untersicht – In den Plan tippen“ mit **Überspringen** (nächste Probe, im Raum reihum) und **Fertig (Esc)**; ist ein Raum durch, nennt der Hinweis ihn. Nach der letzten offenen Probe geht es wie bisher zurück zur Ansicht. Das Feld „Nächste Probe“ ist im Platziermodus ausgeblendet.
  - Ausschalten: Haken „Weiter-Platzieren (Test)“ im Bereich Laborproben (gilt je Browser). Aus = wie bisher: eine Probe platzieren, zurück zur Ansicht, Punkt ausgewählt.
  - Aus der Liste auf den Plan ziehen platziert weiter nur die eine Probe.
  - Nummerierte Untergeschosse in der richtigen Reihenfolge: 2. UG vor 1. UG (bisher gleichrangig, 1. UG zuerst) – gilt auch für die Reihenfolge im Raumbuch.
  - Projektdatei unverändert (der Schalter steht nur im Browser).
  - Vorbereitung für die Probenliste mit Reitern (nächste Version): die Raumreihenfolge steckt im neuen Modul `weiter.ts`.

## 1.46.0 – 29. Oktober 2026

- **Exporte überschreiben nichts mehr still** (Prüfbericht 29.10.): Gibt es das PDF oder Bild in „Pläne“ schon (z. B. von Hand ergänzt), fragt PlanKit einmal – ersetzen oder die neue Fassung daneben als „… (2).pdf“ speichern; die Meldung nennt den Namen.
- Gemeinsame Skalen: Hat ein Kollege die Datei inzwischen geändert, wird nichts überschrieben; die eigene Skala bleibt „noch nicht geteilt“ und geht beim nächsten Mal mit.
- Hilfe und Meldungen nennen den tatsächlichen Ort der PlanKit-Datei („_Spektron/PlanKit“ oder „Pläne“) und der Daten von LabelKit und ResultKit.

## 1.45.1 – 29. Oktober 2026

- Gemeinsames Modul spektron-ordner.js: Beim Umzug und bei der Ortswahl zählen in „Abrechnung“ nur noch die Dateien, die BelegKit selbst schreibt (Aufwand_<Kürzel>.json, _Abrechnung.json, <Nr>_Aufwand_<Datum>.json, _BelegKit_Sicherungen) – andere JSON dort bleiben liegen. Für PlanKit ändert sich nichts.

## 1.45.0 – 28. Oktober 2026

- **Spektron-Ordner:** Seit dem Umzug liegt die PlanKit-Datei in `_Spektron/PlanKit` (neue Projekte direkt dort); Bilder und PDFs weiter in „Pläne“. Meldungen nennen den tatsächlichen Ort. Gemeinsames Modul mit Umstellung an.

## 1.44.1 – 28. Oktober 2026

- Leiste oben: die Haken für Proben, Fotos, Ergebnisse, Plan und Abrechnung finden die App-Daten auch im künftigen Ordner „_Spektron“ (spektron-ordner.js). Keine sichtbare Änderung.

## 1.44.0 – 28. Oktober 2026

- **Vorbereitung „Spektron-Ordner“:** Die App-Daten eines Projekts ziehen später in den Unterordner `_Spektron` (Bilder und PDFs des Plans bleiben in „Pläne“). PlanKit liest und schreibt die PlanKit-Datei, die Projektdaten, die Daten von FotoKit, LabelKit und ResultKit sowie das Anlagen-Protokoll jetzt über `spektron-ordner.js` – bis zum Umzug am bisherigen Ort, es ändert sich nichts.

## 1.43.0 – 28. Oktober 2026

- **Ausschnitt nach dem Laden anbieten:** Nach dem Laden eines Plans (auch „＋ Plan“) fragt PlanKit oben auf der Fläche „Nur einen Teil des Plans?“ – „✂ Ausschnitt wählen“ oder „Ganzen Plan behalten“. Mit der ersten Markierung verschwindet das Angebot; „⌗ Zuschnitt“ links bleibt wie bisher.
- **Zuschneiden einfacher:** Ausschnitt aufziehen, danach an den acht Anfassern (Ecken und Kanten) anpassen oder innen verschieben, statt neu zu zeichnen. Außerhalb ziehen (oder mittlere Maustaste) bewegt die Ansicht, Mausrad zoomt – so lässt sich ein Gebäude auf einem großen Lageplan erst heranzoomen und dann genau rahmen. „Neu aufziehen“ beginnt von vorn, Enter übernimmt, Esc bricht ab.
- Während des Zuschneidens steht die Größe des Ausschnitts in Pixeln da, dazu Hinweise, wenn Markierungen außerhalb liegen oder der Ausschnitt eines Planbilds klein ist (im Export ggf. unscharf). Der Plan wird unter der Zuschnittleiste eingepasst, damit der obere Rand erreichbar bleibt; nach dem Zuschneiden oder Abbrechen zeigt die Ansicht wieder den ganzen Plan.
- Das Angebot steht nie im Weg: Es verschwindet, sobald ein Werkzeug gewählt, in den Plan getippt oder links/rechts etwas bedient wird.

## 1.42.0 – 28. Oktober 2026

- **Ergebniskarte „Automatisch – je Probenart“** (neuer Standard): Jede Probe wird nach ihrer Art bewertet – Σ16 EPA-PAK nach der VdS-Referenz der Nutzung, Chlorid nach 5–10 µg/cm², Asbest nach dem Befund im Prüfbericht („Asbest nachgewiesen“ hellrot, sonst grün; Befundtext wie in ResultKit). PAK-, Chlorid- und Asbestproben stehen so farbig auf einer Karte; Legende, Export, Anlage und Raumbuch nennen je Probe ihren Parameter. Ein einzelner Parameter bleibt unter „Bewerteter Parameter“ wählbar. Bestehende Ergebniskarten behalten ihren Parameter – sind mehrere Probenarten im Plan, weist ein Hinweis auf „Automatisch“ hin.
- **Ergebniskarte schaltet sich selbst ein**, sobald Messwerte im Plan sind (beim Öffnen und nach „Proben übernehmen“). „Ergebnisse“/K schaltet sie wie bisher aus; das gilt dann bis zum nächsten Öffnen des Projekts.
- **Oberflächenart und Raum aus ResultKit**: Proben aus dem Prüfbericht bringen Oberflächenart und Raum aus LabelKit mit (ab ResultKit 1.5). Bereits platzierte Proben: in ResultKit einmal „Erneut übernehmen“, dann hier „Proben übernehmen …“ → Prüfbericht → „Alle Konflikte: Aktualisieren“ – leere Felder werden gefüllt, Eingaben in PlanKit bleiben. Hat keine Probe eine Oberflächenart, sagt ein Hinweis unter „Beschriftung“, woher sie kommt.
- Projektdatei: `results.parameter:"*"` für „Automatisch“; ältere PlanKit-Versionen fallen dann auf den ersten Parameter zurück.

## 1.41.0 – 28. Oktober 2026

- **Schnellskizze (Test, abschaltbar)** – schneller zum Probenplan, wenn kein Grundriss da ist:
  - **„☰ Räume aus Liste“**: Räume eintippen (einer pro Zeile, Komma geht auch), „Raster erzeugen“ – PlanKit legt sie als beschriftete Rechtecke im Raster an. Danach nur noch ziehen und anordnen; Räume rasten dabei vorrangig an der Nachbarwand ein. Neue leere Skizzen öffnen die Liste gleich.
  - **„Skizze – nicht maßstäblich“** (Standard bei neuen Skizzen): kein Maßstab, keine m² unter den Raumnamen, Stempel „SKIZZE – NICHT MASSSTÄBLICH“ unten rechts auf dem Plan. Haken raus = wie bisher mit Maßstab und m².
  - **Brandraum** je Raum: Haken beim Raum oder „Küche Brandraum“ in der Liste – Raum hell orange, „BRANDRAUM“ unter dem Namen.
  - **Raum an der Probe**: Wird eine Probe (oder ein Brandherd) in einen Skizzenraum gesetzt, steht der Raumname gleich unter „Raum“ – fürs Raumbuch. Raum aus LabelKit hat Vorrang. Raum umbenennen zieht die Proben mit.
  - Ausschalten: Haken „Schnellskizze (Test)“ in der Skizzenleiste (gilt je Browser). Aus = Skizze genau wie bisher; gesetzte Kennzeichen bleiben in der Skizze erhalten.
- Projektdatei: `plan.sketch.schematic:true` und `rooms[].fire:true` nur wenn gesetzt; ältere PlanKit-Versionen lesen die Skizze weiter, übergehen aber diese beiden Kennzeichen.

## 1.40.1 – 27. Oktober 2026

- Warnleiste „Neuerer Laborstand in ResultKit“ erschien schon, wenn der Plan nur die Probenerfassung aus LabelKit enthielt (noch keine Messwerte). Die LabelKit-Herkunft hat keine Prüfberichtsnummer und zählt jetzt nicht mehr als Laborwert – die Leiste kommt erst, wenn Werte aus einem Prüfbericht im Plan stehen. Gefunden vom neuen Integrationstest „Spektron-Kette“ (ResultKit).

## 1.40.0 – 27. Oktober 2026

- **Warnleiste „Neuerer Laborstand in ResultKit“:** Im Projektordner prüft PlanKit beim Öffnen, beim Zurückkommen ins Fenster und alle 20 Sekunden `Laborergebnisse/_Ergebnisse.json`. Stammen Werte im Plan aus einem Prüfbericht, den ResultKit inzwischen als ersetzt führt (z. B. vorläufig → endgültig), oder hat ResultKit einen Bericht übernommen, den der Plan noch nicht kennt, erscheint oben eine Leiste mit dem Knopf **„Proben übernehmen …“**. Dort wie gewohnt den Bericht wählen und „Alle Konflikte: Aktualisieren“ – platzierte Proben bleiben, wo sie sind. Nichts wird still geändert.
- Pläne nur mit LabelKit-Proben (noch keine Messwerte) melden nichts; bewusst nicht übernommene Berichte, die der Plan schon einmal kannte, auch nicht.

## 1.39.0 – 27. Oktober 2026

- **Skizze immer erreichbar**: In der Werkzeugleiste links steht jetzt immer „✎ Skizze“. Ohne Plan beginnt damit eine neue Skizze, sonst kommt eine Skizze als weiterer Plan dazu (z. B. ein Geschoss ohne Grundriss); auf einer Skizze bearbeitet „✎ Skizze“ wie bisher die Skizze. Auf der Startseite ist „✎ Kein Plan? Skizze zeichnen“ deutlicher und erklärt in einer Zeile, was eine Skizze kann.

## 1.38.0 – 26. Oktober 2026

- **Dauerhafte Kopie vor dem Ersetzen**: Wird der Plan im Projektordner ersetzt (neuer Grundriss, neue Skizze) oder nach einer Rückfrage „Meine Fassung übernehmen“ gewählt, legt PlanKit vorher eine Kopie der bisherigen Fassung als „Probenplan <Projekt> (Kopie vor dem Ersetzen …).probenplan“ in „Pläne“ an. Diese Kopien werden nie automatisch gelöscht (die Bereinigung behält weiter nur die 5 neuesten „(vorher …)“- und „(Speicherkandidat …)“-Kopien). Scheitert die Kopie, wird der Plan nicht ersetzt. Hinweistexte entsprechend berichtigt.
- **Oberflächenart am Plan** (Liste → „Beschriftung“): Der Balken an der Probenstelle – oben Untersicht, links Ansicht, unten Aufsicht – lässt sich je Plan ausschalten (Standard: an). Aus: kein Balken im Plan, in der Legende und im Export; die Oberflächenart bleibt an den Proben gespeichert und steht weiter im Wertkästchen. Projektdatei: `plan.surfaceBars:false` nur wenn ausgeschaltet; ältere PlanKit-Versionen ignorieren es.
- „Alle Konflikte: Aktualisieren“ **ergänzt** jetzt wirklich Labordaten und Messwerte, statt sie zu ersetzen: Ein erneuter Import der LabelKit-Probenerfassung behält Messwerte, Labornummer und Prüfbericht. Derselbe Prüfbericht (gleiche Nummer, z. B. vorläufig → endgültig) ersetzt Werte je Parameter und Einheit, andere bleiben. Ein anderer Prüfbericht ersetzt die Messwerte der Probe wie bisher ganz, damit die Herkunftsangabe stimmt (eine Probe hat genau einen Herkunftsbericht).
- Gemeinsame Bewertungsskalen: Wird eine Skala geändert, während eine andere gerade in den Archivordner geschrieben wird, bleibt die Änderung erhalten und wird nachgereicht (vorher fiel sie auf den alten Stand zurück).
- Anlage Probenahme: Im Herkunftsnachweis stehen nur noch die Prüfberichte, aus denen Proben im Projekt stammen, jede Datei einmal. Ersetzte vorläufige oder mehrfach importierte Berichte führen nicht mehr zur falschen Warnung „Laborbericht-Dateien nicht gefunden“.
- Schadendatum „nicht bekannt“ aus der Projektzentrale erscheint in der Anlage als „nicht bekannt“.

## 1.37.1 – 26. Oktober 2026

- Liefert das Labor denselben Parameter je Probe und je Fläche (Eurofins: „Chlorid (Cl)“ in µg/Probe und berechnet in mg/m²; die Reihenfolge in der XML wechselt von Probe zu Probe), nehmen Ergebniskarte, Raumbuch und Anlage immer den Wert je Fläche – wie ResultKit. Vorher konnte eine Probe mit dem Wert je Probe grau bleiben. Im Skalenbereich erscheint keine leere Skala mehr für „µg/Probe“.

## 1.37.0 – 26. Oktober 2026

- **Chlorid wird bewertet** – wie in ResultKit und FotoKit: VdS 2357 nennt 5–10 µg/cm² als korrosionschemisch relevante Größenordnung. Ergebniskarte, Anlage und Wandansicht färben Chlorid grün (< 5 µg/cm²), amber (5 – < 10) und rot (≥ 10), unabhängig von der gewählten Nutzung. Ältere Berichte in mg/m² werden mit umgerechneten Grenzen bewertet (1 µg/cm² = 10 mg/m²).
- Die Chlorid-Referenz lässt sich wie die PAK-Referenz im Projekt anpassen („Angepasst aus …“) und zurücksetzen.

## 1.36.0 – 26. Oktober 2026

- Laborergebnisse im Projekt kommen aus **ResultKit**: „Proben übernehmen …“ zeigt jeden dort geprüften und übernommenen Prüfbericht (`Laborergebnisse/_Ergebnisse.json`) zur Auswahl – mit „vorläufig“ und „bereits im Plan“. Danach die gewohnte Prüftabelle, „Alle Konflikte: Aktualisieren“ ergänzt die LabelKit-Proben um Labordaten und Messwerte.
- Liegen Prüfberichte im Ordner, die noch nicht in ResultKit übernommen sind, oder hat sich der Ordner seit der Übernahme geändert, steht das im Dialog – mit „🧪 ResultKit öffnen“.
- Laborberichte (XML/PDF) werden im Projekt nicht mehr direkt importiert, sondern in ResultKit. Bei einem freien Plan ohne Projektordner geht der direkte Import wie bisher. Bestehende Pläne und ihre Messwerte bleiben unverändert.
- Spektron-Leiste mit fünftem Schritt ResultKit (zwischen FotoKit und PlanKit); passt auch auf schmale Handys.

## 1.35.0 – 26. Oktober 2026

- Spektron-Leiste oben: rechts „💬 Rückmeldung“ (bei schmalem Fenster nur 💬, auf dem Handy im Projektmenü ▾). Öffnet das Rückmeldeformular in einem eigenen Fenster; Programm, Version und – bei geöffnetem Projekt – die Projektnummer sind schon eingetragen (nur die Nummer, kein Ort). Die Leiste ist in allen Apps gleich.

## 1.34.0 – 26. Oktober 2026

- Raumbuch versteht die Wischprobenbezeichnung aus dem Handbuch, von groß nach klein mit Leerzeichen wie in LabelKit („Gebäude Geschoss Raum Zusatz Bauteil“, z. B. „EG Küche Brandraum Decke“, „Haus A 1OG Bad Wand B“): Geschoss aus seinem Wort, Raum = Gebäude (falls vorhanden) + Raum bis zum ersten Wort aus dem Handbuch-Baukasten (Zusatz wie Brandraum/Referenz/Freimessung, Bauteil wie Decke/Wand/Boden, Beaufschlagung, Oberflächenart). Zusatz und Bauteil bleiben bei der Probe – alle Proben einer Küche stehen in einer Zeile, auch zusammen mit „EG Küche“. Ohne Geschoss-Wort oder ohne solches Wort wie bisher; „ · “ als Trenner wird ebenfalls verstanden.
- Kurzanleitung „Raumbuch“ nennt das.
- Ältere Raumbuch-Eingaben unter dem vollen Namen (z. B. „EG“ / „Küche Brandraum Decke“) wandern mit: Maßnahme und Bemerkung erscheinen beim Raum („Küche“), wenn dort jetzt die Proben stehen – leere Felder gefüllt, abweichende Texte mit „; “ angehängt. Keine leeren Zeilen unter dem alten Namen. Festgeschrieben wird das bei der nächsten Änderung im Raumbuch; Räume ohne Probe bleiben unverändert.

## 1.33.0 – 26. Oktober 2026

- Hilfe-Links ins Handbuch (AidKit), immer im selben Fenster und direkt am Kapitel: in der Kurzanleitung („?“) oben „📘 Handbuch – PlanKit Schritt für Schritt“; in den Wandansichten „📘 Probenbezeichnung Bohrkerne“ und „📘 Bohrkerne Schritt für Schritt“. Nur Links.
- Neuer Test „hilfe-links“: nur feste Handbuch-Adressen (AidKit `hilfe-anker.json`).

## 1.32.0 – 24. Oktober 2026

- Pflichtangabe wie in Projektzentrale, FotoKit und LabelKit: Die Bezeichnung der Anlage (Anlage Probenahme, Raumbuch, Wandansichten) ist gelb mit „Pflicht“ markiert, solange sie fehlt oder nur „Anlage“ ohne Nummer lautet. Exportieren bleibt möglich.

## 1.31.0 – 24. Oktober 2026

- Eigene Bewertungsskalen gelten fürs ganze Büro: wie in FotoKit 1.15 liegen sie im Archivordner in `_Spektron-Skalen.json` und werden beim Öffnen eines Projekts geholt; Ändern oder Löschen einer Skala wirkt bei allen. Beim ersten Mal werden die eigenen Skalen dieses Browsers übernommen. Ohne Archivordner bleibt alles wie bisher im Browser. Projekte behalten ihre eigene Kopie der Skala; VdS-Referenz unverändert.
- Neuer Test „skalen-archiv“ (gleicher Test wie in FotoKit).

## 1.30.0 – 24. Oktober 2026

- Ergebniskarte mit Werten aus einem vorläufigen Prüfbericht: „VORLÄUFIG“ in Rot im Schriftfeld (PDF, Bild und Lageplan der Word-Anlage); ist in der Legende Platz frei, steht dort zusätzlich der Hinweis mit Berichtsnummer. Aufteilung und Maßstab des Blatts ändern sich dadurch nicht.
- Gilt je Blatt nur für die dort gezeigten Werte: Proben dieses Geschosses mit dem dargestellten Parameter. Eine vorläufige Probe auf einem anderen Geschoss, noch nicht platziert oder mit einem anderen Parameter macht ein Blatt mit endgültigen Werten nicht „vorläufig“.
- Word-Anlage Probenahme: derselbe Hinweis unter dem Lageplan (als Ergebniskarte) und unter dem Probenverzeichnis; das Prüfprotokoll nennt ihn wie bisher.
- Neuer Test „vorlaeufig“.
- Tests stabiler: Touch-/Stiftplatzierung wartet, bis die neue Probe gespeichert ist; Flächenauswahl nach dem Neuladen wird bei Bedarf wiederholt.

## 1.29.0 – 24. Oktober 2026

- Neues Erscheinungsbild aller Word-Anlagen (Probenahme und Laborergebnisse, Raumbuch, Wandansichten) – passend zur Bilddokumentation aus FotoKit: Titel mit feiner blauer Linie statt Unterstreichung, Abschnitte in Firmenblau, Tabellen mit Haarlinien zwischen den Zeilen statt schwarzem Gitter, helle Kopfzeile mit blauer Linie, Bezeichnungen in Faktentabellen grau.
- Spaltenbreiten so gewählt, dass „Probe“, Datum, „Wischprobe“, „Kinderzimmer“ oder „Referenzwert“ nicht mehr mitten im Wort umbrechen; „erreicht/überschritten“ bricht am Schrägstrich.
- Wandansichten: gemeinsame Einheit steht im Spaltenkopf (z. B. „KW C10-C40 [mg/kg TS]“), die Einordnung als farbiges Kästchen vor dem Text statt vollflächig eingefärbter Zelle.
- Inhalte, Werte, Dateinamen und Speicherorte unverändert. Die Anlagen bleiben ohne Formatvorlagen, damit sie sich mit „Einfügen › Objekt › Text aus Datei“ in das Gutachten einfügen.

## 1.28.2 – 24. Oktober 2026

- Behoben: Raumbuch – wurde die Tabelle während des Tippens im Hintergrund neu gezeichnet (z. B. nach einer Sicherung oder Neuberechnung der Schilder), ging der gerade getippte Text in „Maßnahme“/„Bemerkung“ verloren. Jetzt bleiben Text, Fokus und Cursor erhalten, und der Text wird beim Verlassen des Felds gespeichert.
- Tests stabiler: Tastatur- und Flächentests warten, bis die Auswahl gezeichnet ist; neuer Testfall für das Neuzeichnen während des Tippens.

## 1.28.1 – 24. Oktober 2026

- Leiste oben in allen Apps wieder identisch (FotoKit-Projektzuordnung und offenes Menü wie in FotoKit, aktuelle Projektdaten wie in LabelKit/PlanKit); Speicherkandidaten und Kopien von PlanKit zählen nicht als Plan.

## 1.28.0 – 24. Oktober 2026

- **Vorläufiger Prüfbericht**: Eine Labor-XML mit „vorläufig“ (`IsPreliminaryReport="true"`) wird beim Import genannt und bleibt an der Herkunft vermerkt (`labReports[].vorlaeufig`). Solange Werte daraus im Projekt stehen, steht ein Hinweis in der Ergebniskarte, in den Wandansichten und als Fußnote in Raumbuch und Wandansichten; die Anlage Probenahme führt ihn im Prüfprotokoll. Nach dem Import des endgültigen Berichts („Aktualisieren“) verschwindet der Hinweis von selbst. Ältere PlanKit-Versionen öffnen die Datei und lassen den Vermerk weg.

## 1.27.0 – 24. Oktober 2026

- **Eine Skalenregel überall** (Ergebniskarte, Raumbuch, Anlage, Wandansicht): Ist eine Nutzung gewählt und gibt es für Parameter und Einheit eine VdS-Referenz, gilt sie. Sonst gilt die eigene Skala des Projekts – auch bei gewählter Nutzung (bisher blieben dann alle anderen Parameter grau, z. B. MKW oder BaP).
- **VdS-Referenz bearbeitbar**: Änderungen ergeben eine angepasste Skala nur für dieses Projekt (Hinweis „Angepasst aus …“, in der Anlage „VdS-Referenz, im Projekt angepasst“). „Zurück zur VdS-Referenz“ verwirft sie. Die eigene Skala für denselben Parameter bleibt dabei erhalten, und an FotoKit geht nichts. Projektdatei: neues Feld `results.vds`; ältere PlanKit-Versionen öffnen die Datei und verwenden die unveränderte Referenz.
- **Wandansicht: Anteil C10–C22 an C10–C40** in Prozent, wenn beide Werte gewählt sind – neben jeder Tiefenzelle, als Spalte in Tabelle und CSV. Nur aus den beiden Laborwerten gerechnet; liegt C10–C22 unter der BG, steht eine Obergrenze („< 6 %“). Keine Zuordnung zu einer Ölart.

## 1.26.0 – 24. Oktober 2026

- **Wandansichten (Bohrkerne)** (Liste → „Wandansichten (Bohrkerne) …“): je Wand, Boden und Decke eine Zeichnung mit den Bohrkernen an ihrer Lage und je Kern einer Tiefensäule T1, T2 … mit dem Messwert und der Farbe der Einordnung; Rückstellproben gemustert, fehlende Laborwerte grau. Dazu je Fläche eine Tabelle (Probe, Kern/Tiefe, Lage, Material, Geruch, zwei Werte, Einordnung).
- Quelle: die neueste LabelKit-Datei in „Laboraufträge“ (Bohrkern-ID nach AidKit, Tiefe, Material, A/R; ab LabelKit 4.38 auch Abstand zur linken Ecke, Höhe über OKFF und Wandmaße – damit maßstäblich, sonst nach Raster 1–9). Messwerte aus dem importierten Prüfbericht über die Probennummer; die Bohrkerne müssen dafür nicht im Plan platziert sein.
- Wert und Farbe: Vorschlag MKW C10–C40, C10–C22 als zweiter Wert in der Tabelle; beides wählbar. Eingeordnet wird nur mit einer vorhandenen Skala (VdS-Referenz, Skala des Projekts oder aus FotoKit), sonst steht nur der Wert – keine eigenen Grenzwerte.
- Ausgabe als Word-Anlage (je Fläche eine Seite) und als Tabelle für Excel (CSV) in „Mitteilungen“, nie überschreibend, mit Zeile im Anlagen-Protokoll. Nichts davon wird im Projekt gespeichert.

## 1.25.0 – 24. Oktober 2026

- **Bohrkern-Fotos in der Anlage**: Steht in FotoKit unter „Probe-Nr.“ die Kern-ID (z. B. „EG-WZ-B-7“, wie auf dem Schild im Bild) oder die Segment-ID („EG-WZ-B-7-T2“), ordnet die Anlage das Foto über die neueste LabelKit-Datei in „Laboraufträge“ den Proben zu: Kern-ID → alle analysierten Segmente, Segment-ID → genau dieses. Rückstellproben zählen nicht. In der Fotoliste steht die Zuordnung mit der Angabe vom Foto, z. B. „P2, P3 (EG-WZ-B-7)“. Gleiche Regel wie FotoKit 1.11.0 (Ergebnistabelle).

## 1.24.1 – 24. Oktober 2026

- Bohrkerne aus LabelKit: Beschreibung mit der vollen Segment-ID (z. B. „EG-WZ-B-7-T2“) und dem Material statt nur der Kernbezeichnung – wie auf Etikett, Schnittplan und Laborauftrag. Rückstellproben (nur gesägt und aufbewahrt) kommen nicht mehr als offene Probe in den Plan, sie bekommen keinen Laborwert; die Prüfliste nennt ihre Anzahl.
- Laborbericht: eine Referenz wie „EG-WZ-B-10“ oder „REF-1“ wird nicht mehr als Probe 10 bzw. Probe 1 gelesen. Weiterhin erkannt: „Probe 7“, „P7“ und „<Projektnummer>-7“.
- Skizze: Zähler „2 Räume · 3 Wände“ statt „Raume/Wande“.

## 1.24.0 – 24. Oktober 2026

- **Raumbuch** (Liste → „Raumbuch bearbeiten …“): eine Zeile je Raum und Geschoss mit Befund (Proben mit Messwert und Oberflächenart, Brandherd) und Bewertung nach der Skala der Ergebniskarte – beides wird aus den Proben berechnet und nie gespeichert. Eingaben je Raum: Maßnahme (mit Vorschlägen aus den zuletzt benutzten) und Bemerkung. Räume ohne Probe kommen mit Status dazu: Sichtprüfung unauffällig, Sichtprüfung auffällig, nicht begangen / nicht zugänglich. Ähnliche Schreibweisen („Kü.“ / „Küche“) werden erkannt und lassen sich zusammenführen; „Küche“ und „Kueche“ gelten ohnehin als derselbe Raum. Hinweise vor dem Export: auffällige Räume ohne Maßnahme, Proben ohne Raum, fehlende Laborwerte.
- Ausgabe als **Word-Anlage** (zum Einfügen in den Bericht) und als **Tabelle für Excel (CSV)** für die Sanierung, im Projektordner in „Mitteilungen“ (nie überschreibend, mit Zeile im Anlagen-Protokoll). Keine Flächen und Mengen: „Flächenangaben und Mengenermittlung obliegen dem ausführenden Unternehmen.“
- **Raum** je Probe und Brandherd: kommt beim „Proben übernehmen“ aus LabelKit („Raum / Ort“), sonst unter „Markierungen“ im neuen Feld „Raum“. Eine Eingabe in PlanKit bleibt auch bei erneutem Import. Das Geschoss kommt aus dem Plannamen (EG, 1. OG …) oder aus dem Anfang des Raumnamens („EG Küche“).
- Projektdatei: `raum` an Markern und offenen Proben, `raumbuch` am Projekt. Ältere PlanKit-Versionen öffnen die Datei, verlieren beim Speichern aber Raum und Raumbuch.

## 1.23.0 – 24. Oktober 2026

- **Oberflächenart** statt Testfunktion „Probenfläche“: Aufsicht, Ansicht oder Untersicht je Probe kommt beim „Proben übernehmen“ aus LabelKit (Spalte „Oberflächenart“); fehlt sie dort, unter „Markierungen“ wählbar. Eine Eingabe in PlanKit bleibt auch bei erneutem Import. Immer sichtbar: Balken unten (Aufsicht), links (Ansicht) oder oben (Untersicht), im Wertkästchen und in der Legende. Ältere Projektdateien mit der Testfunktion bleiben lesbar.
- **Nutzung aus der Projektzentrale**: Beim ersten Anlegen der Ergebniskarte wählt PlanKit die VdS-2357-Referenz nach der Nutzung in `_Projekt.json` vor (Gewerbe/Industrie und Landwirtschaft → Industrie, sonst Wohn-/Büroräume). Eine in PlanKit gewählte Referenz bleibt. Bei „Gesundheit & Labor“ nennt die Legende „Gesundheit & Labor, Referenz < 10 µg/m²“. Unter der Auswahl steht die Nutzung laut Projektdaten.

## 1.22.1 – 24. Oktober 2026

- **Aufgeräumt:** Im Ordner „Pläne“ bleiben von den automatischen Kopien („(vorher …)“ und „(Speicherkandidat …)“) nur noch die 5 neuesten je Art; ältere werden beim nächsten Speichern entfernt. Wiederherstellungsdateien und manuelle Kopien bleiben unberührt.

## 1.22.0 – 24. Oktober 2026

- **Testfunktionen** (Liste → „Testfunktionen“): neue Ideen zum Ausprobieren im echten Projekt, je Projekt ein- und ausschaltbar (rückgängig machbar). Ausgeschaltet bleiben eingegebene Angaben erhalten, werden aber weder angezeigt noch exportiert.
- Erste Testfunktion **Probenfläche**: je Probe Decke, Wand, Boden oder Sonstige (unter „Markierungen“). Am Schild bzw. an der Probenstelle ein Balken oben (Decke), links (Wand) oder unten (Boden) – auch schwarzweiß lesbar; im Wertkästchen der Ergebniskarte („Decke · hoch“) und in der Legende („Probenfläche: Decke: P1 …“). Projektdatei: `trials` am Projekt, `surface` an der Probe; ältere Versionen ignorieren beides.

## 1.21.0 – 23. Oktober 2026

- **Skizze, wenn kein Plan vorliegt**: Startseite „Kein Plan? Skizze zeichnen“ bzw. unten „＋ Skizze“ für ein weiteres Geschoss. Räume als Rechtecke aufziehen (Raster 10 cm, Räume rasten an vorhandenen Wänden ein), Name, Breite und Tiefe in Metern eintippen; freie Wände, auch schräg (Richtungen nahe 15°-Schritten werden genau ausgerichtet, Länge eintippbar); Türen (0,90 m, Aufschlag wechselbar) und Fenster (1,20 m) per Tipp auf jede Wand, auch auf schräge; freier Text wie „Treppe“ in drei Größen. Räume, Wände und Texte verschieben, Räume in der Größe ändern, löschen mit Entf; Rückgängig auch während des Zeichnens. „Skizze fertig“ schneidet die Zeichenfläche auf den Inhalt zu (1 m Rand). Ergebnis ist ein normaler Vektorplan mit Raumnamen, Fläche in m² und automatisch gesetztem Maßstab – maßstäbliches PDF, Proben, Beschriftung und Anlage funktionieren wie bei jedem Plan. „Skizze“ links bearbeitet sie später weiter; Proben bleiben an ihrer Stelle. Drehen, Zuschneiden, Ausrichten und Entzerren sind bei Skizzen gesperrt.
- „Speichern“ bleibt während des Skizzierens möglich.

## 1.20.0 – 23. Oktober 2026

- **Entzerren** (W, links in der Leiste): schräg fotografierte Pläne – etwa der Fluchtplan im Treppenhaus – über vier Ecken gerade rechnen. Ecken antippen oder ziehen, die Lupe zeigt die Ecke vergrößert; die Ansicht lässt um alle Ecken Platz. Seitenverhältnis wie im Foto (geschätzt) oder DIN quer/hoch. Ergebnis ist ein gerades Rasterbild (höchstens 4.600 px bzw. 16 Megapixel); Proben, Beschriftungen und Flächen werden mitgerechnet. Ein vorhandener Maßstab und die Nordrichtung werden entfernt (neu messen bzw. setzen). Rückgängig stellt das Foto wieder her; die Fotodatei selbst bleibt unverändert, im Projektordner zusätzlich als „(vorher …)“-Kopie des Projekts.

## 1.19.0 – 23. Oktober 2026

- **Schilder automatisch platzieren** (Liste → „Beschriftung“, je Plan, Standard an): Die Probenstelle bleibt exakt, nur das Schild weicht Raumnamen, Linien, Schraffur und anderen Schildern aus – mit kurzer Hinweislinie und weißem Rand. Freie Proben behalten ihr Schild am Punkt. Die berechnete Lage wird nicht gespeichert; ein von Hand gezogenes Schild bleibt, wo es ist. „Schilder neu anordnen“ gibt von Hand versetzte Schilder dieses Plans wieder frei (rückgängig machbar). Bildschirm, PNG/JPG, PDF und Anlage zeigen dieselbe Anordnung.
- **Messwerte am Plan** (Liste → „Beschriftung“ oder Exportkarte bei „Ergebniskarte“, je Plan, Standard aus): In der Ergebniskarte ein Wertkästchen je Probe – Kennung, Wert wie im Prüfbericht, Einheit und Kategorie in der Farbe der Skala, Hinweislinie zur farbigen Probenstelle.
- Projektdatei: Abweichungen vom Standard stehen am Plan (`autoLabels: false`, `valueLabels: true`); das Projektformat bleibt unverändert. Ältere PlanKit-Versionen ignorieren die Einstellungen.

## 1.18.0 – 23. Oktober 2026

- Projektordner „26.0123 Köln Nad“: Mit der Mitarbeiterliste der Projektzentrale (im Archivordner) steht der Ort ohne Kürzel – in der Projektanzeige und in der Word-Anlage Probenahme („Projekt … · Ort“). PlanKit liest die Liste nur; ohne Liste unverändert.

## 1.17.0 – 23. Oktober 2026

- Die Spektron-Leiste oben zeigt „Nr. Ort · zuständige Person“: Liegt im Archivordner die Mitarbeiterliste der Projektzentrale, wird das Kürzel am Ende des Projektordners erkannt und mit Namen angezeigt; eine in der Projektzentrale abweichend gewählte Person hat Vorrang.

## 1.16.1 – 20. Oktober 2026

- Projektzentrale und Spektron-Leiste übergeben Projekte jetzt über #projekt im Fragment. Sonderzeichen bleiben erhalten; alte ?projekt-Links funktionieren weiterhin und werden nach dem Laden bereinigt. Projektwechsel laden auch bereits geöffnete App-Fenster neu; eine Warnung vor ungesicherten Eingaben kann den Wechsel abbrechen. Die Anlagenaktion aktion=anlage wird ebenfalls im Fragment übergeben. Installiertes PlanKit nach einer Online-Aktualisierung vollständig schließen und erneut öffnen.

## 1.16.0 – 19. Oktober 2026

- **Form schon beim Übernehmen festlegen:** Im Dialog „Laborproben prüfen“ hat jede Zeile eine Spalte „Form“ (Kreis, Quadrat, Raute), oben „Form der Probenpunkte für alle Zeilen“. LabelKit-Proben sind nach Probenart vorbelegt. Beim Platzieren bekommt der Punkt genau diese Form; in „Noch zu platzieren“ ist sie schon zu sehen.
- **Löschen direkt in den Listen:** ✕ neben jeder Probe in „Noch zu platzieren“ entfernt sie aus der Liste, „Liste leeren“ entfernt alle noch nicht platzierten Proben (mit Rückfrage). ✕ neben einer Markierung löscht den Probenpunkt samt Punkt im Plan. Alles rückgängig mit Strg+Z.

## 1.15.1 – 19. Oktober 2026

- Behoben: Die Leiste oben zeigt jetzt das Objekt aus der Projektzentrale neben dem Projekt. Sie suchte es bisher an einer Stelle in „_Projekt.json“, an der die Projektzentrale es nicht ablegt.

## 1.15.0 – 19. Oktober 2026

- **Formen für Probenahmestellen:** Kreis, Quadrat oder Raute – jeweils mit Nummer, gemeinsame Zählung P1, P2 … (die Zuordnung „Probe 3“ = P3 bleibt). Die Form wird beim Setzen gewählt (Werkzeug „Probe“ → „Form“) und lässt sich rechts im Seitenfeld je Punkt ändern.
- **Automatisch aus LabelKit:** Proben aus der LabelKit-Probenerfassung bekommen beim Platzieren die Form ihrer Probenart: PAK Kreis, Chlorid Quadrat, Asbest Raute, Sonstige Kreis. Die Probenart bleibt erhalten, wenn später der Laborbericht die Probe ergänzt.
- **Legende:** Sobald mehr als eine Form im Plan vorkommt, zeigt der Export einen Block „Probenarten“ (z. B. „PAK (Kreis)“, „Chlorid (Quadrat)“).
- **Brandherd als roter Stern** ohne Kennung; bestehende Pläne werden automatisch so dargestellt.
- **„Proben übernehmen …“** (vorher „Laborbericht importieren …“): nimmt neben Laborberichten auch die LabelKit-Datei (`…_Daten.json`) direkt an – auch ohne Projektordner. Im Projekt werden alle LabelKit-Dateien aus „Laboraufträge“ angeboten (neueste zuerst); fehlt noch eine, steht ein Hinweis im Dialog.

## 1.14.2 – 18. Oktober 2026

- Die Leiste oben zeigt links den Namen der App-Suite „Spektron“ (die Büro-Apps Projektzentrale, LabelKit, FotoKit, PlanKit, BelegKit und SpesenKit). Sonst unverändert.

## 1.14.1 – 17. Oktober 2026

- Behoben: Das Projektmenü der Leiste oben („Anderes Projekt“) schloss sich von selbst, wenn die Leiste sich im Hintergrund aktualisierte (alle 20 Sekunden und beim Zurückkehren ins Fenster).

## 1.14.0 – 17. Oktober 2026

- **Ausrichten für fotografierte Pläne:** neues Werkzeug „Ausrichten“ (A) neben „Zuschnitt“. Ein Raster liegt fest über der Karte, der Plan dreht sich darunter: im Plan ziehen (Umschalt = zehnmal feiner), Regler, Zahlenfeld, ±0,1° oder Pfeiltasten. „An Kante ausrichten“ legt zwei angeklickte Punkte entlang einer Wand waagerecht oder senkrecht. Bis ±45°, ein Rückgängig-Schritt.
- Gespeichert wird nur der Winkel; das Original bleibt unverändert. Ecken außerhalb des Fotos werden weiß (Bildschirm, PNG/JPG, PDF, Anlage). Probenpunkte, Beschriftungen, Flächen und Nordpfeil drehen mit und bleiben auf ihrer Stelle im Bild; Maßstab und Punktgröße bleiben.
- **Projektformat 6** für Projekte mit Feinausrichtung. Ältere PlanKit-Versionen lehnen diese Dateien ab, statt den Winkel zu übergehen; Dateien aus neueren Versionen meldet PlanKit jetzt verständlich („neuere PlanKit-Version“).

## 1.13.0 – 17. Oktober 2026

- **Leiste mit Projekt und Arbeitsschritten:** Neue schmale Leiste oben, in allen vier Apps gleich: Projekt mit Wechsel zu den zuletzt geöffneten, die vier Arbeitsschritte (LabelKit, FotoKit, PlanKit, BelegKit) mit Haken bei erledigten Schritten, und ein Knopf „Weiter: …“ zum nächsten offenen Schritt – öffnet die App mit demselben Projekt. Ohne geöffnetes Projekt bietet die Leiste „Weiter mit <zuletzt geöffnetes Projekt>“ an. Die Leiste liest den Projektordner nur und schreibt nie hinein; ohne Ordnerrecht fehlen nur die Haken. In PlanKit ist sie besonders schmal und die Kopfzeile etwas niedriger, damit der Plan seine Fläche behält.

## 1.12.2 – 17. Oktober 2026

- **Projektdaten aktuell:** Ändert sich „_Projekt.json“ (Objekt, Schadendatum …) in der Projektzentrale oder bei einem Kollegen, liest PlanKit sie beim Zurückkehren ins Fenster neu. Bisher blieb das Objekt vom Öffnen des Projekts stehen und kam so in Schriftfeld, Fußzeile und Anlage.

## 1.12.1 – 17. Oktober 2026

- **Sicherungskopien in Ortszeit:** „(vorher …)“- und „(Wiederherstellung …)“-Dateien heißen jetzt z. B. „Probenplan 26.0142 Teststadt (vorher 2026-10-16 21-37-16-853 a1b2c3d4).probenplan“. Bisher stand dort die UTC-Zeit („19-37“ für eine Speicherung um 21:37), was beim Wiederherstellen verwirrte. Das Aufräumen alter Sicherungen ordnet alte (UTC) und neue Namen nach ihrem tatsächlichen Zeitpunkt.

## 1.12.0 – 16. Oktober 2026

- **PNG/JPG mit Schriftfeld (Standard):** Bilder fürs Gutachten sehen jetzt aus wie das PDF – Seitenleiste mit Legende, Maßstabsleiste/Nordpfeil und Schriftfeld mit Firmenlogo, Objekt, Gutachten-Nr., Datum und „PROBENPLAN“ bzw. „ERGEBNISKARTE“; Seitenverhältnis A4 ohne Heftrand. „Mit Schriftfeld …“ abwählen ergibt das bisherige Bild (nur Plan mit Legende).
- **Ergebniskarte nur mit Bewertung:** „Darstellung“ ist immer sichtbar; ohne Laborwerte ist „Ergebniskarte (erst nach Import der Laborwerte)“ gesperrt. Ist für den gewählten Parameter keine Skala festgelegt (alle Proben wären grau), sagt der Export das und erstellt keine Ergebniskarte, die wie der Probenplan aussieht.
- **Aus der Projektzentrale direkt zur Anlage:** `?aktion=anlage` öffnet nach dem Laden den Export mit „Word · Anlage Probenahme“.

## 1.11.0 – 16. Oktober 2026

- Neu im Export: **„Word · Anlage Probenahme“** – Word-Datei zum Einfügen in den Bericht (Einfügen › Objekt › Text aus Datei): Arial, direkte Formatierung, keine Kopf-/Fußzeile, A4 mit den Rändern des Berichts.
  - Lageplan je Geschoss als Ergebniskarte bzw. Probenplan im genormten Maßstab (Planseite 159 × 192 mm, in Originalgröße eingesetzt, mit Schriftfeld, Legende, Maßstabsleiste).
  - Probenverzeichnis: Messwert in der Schreibweise des Prüfberichts, Einordnung in die Skala des Sachverständigen (Skala mit Bereichen angegeben), nicht platzierte Proben ausdrücklich genannt.
  - Je Probe ein Probenblatt: Angaben, Lageausschnitt mit Markierung, Fotos aus FotoKit (Zuordnung über die Probe-Nr., verkleinerte Kopien, FotoKit-Drehung angewendet) mit Dateiname, Aufnahmezeit und Prüfsumme, alle Laborwerte.
  - Prüfprotokoll: Vollständigkeit (Proben ohne Lage, Wert, Einordnung oder Foto; unbekannte Probe-Nr.; veränderte, fehlende oder ungeprüfte Fotos; Pläne ohne Maßstab; fehlende Laborberichtsdateien) und SHA-256 aller Quelldateien und Fotos.
  - Im Projektordner: gespeicherter Stand wird belegt (vorher gespeichert), Ablage datiert und nie überschreibend in „Mitteilungen“, Zeile in „_Anlagen-Protokoll.txt“ (wie die Anlagen der Projektzentrale). Ohne Projektordner: Download ohne Fotos.
- Word-Schreiber (`src/docx.ts`) als Kopie aus der Projektzentrale, ergänzt um Bilder in Tabellenzellen und einmalige Ablage mehrfach verwendeter Bilder.
- Test `anlage.mjs`.

## 1.10.0 – 16. Oktober 2026

- Maßstäbliches PDF für das Gutachten: Export als **PDF · A4** oder **PDF · A3** mit Rahmen, Schriftfeld (Firmenlogo, Dr. Schiffers & Partner, Planart und Geschoss, Objekt, Gutachten-Nr., Datum, Maßstab, Blatt), Legende, Maßstabsleiste und optionalem Nordpfeil. Der Plan wird im größten passenden genormten Maßstab (1:50, 1:100, 1:200 …) gedruckt; Hoch-/Querformat wählt PlanKit automatisch. „Alle Pläne“ ergibt ein PDF mit einem Blatt je Geschoss, jedes im eigenen Maßstab.
- Maßstab je Plan: „Strecke messen“ in der Liste – zwei Punkte einer bekannten Strecke anklicken und die wahre Länge eingeben. Erneutes Messen zeigt die Länge nach dem bisherigen Maßstab (zur Kontrolle). Drehen und Zuschneiden erhalten den Maßstab.
- Nordpfeil je Plan (Richtung in Grad), dreht beim Drehen des Plans mit.
- Das PDF ist ein verlustfrei komprimiertes 300-dpi-Blatt ohne Fremdbibliothek; auf dem Ausdruck stimmen Strecken auf Bruchteile eines Millimeters (Drucken mit „Tatsächliche Größe“). Ohne Kalibrierung wird auf die Blattgröße eingepasst und „ohne Maßstab“ vermerkt.
- Maßstab und Nordrichtung werden im Projekt gespeichert; ältere Dateien laden unverändert, ungültige Werte werden beim Import abgewiesen.

## 1.9.0 – 16. Oktober 2026

- Punktgröße je Plan: Bei sehr großen oder kleinen Plänen lassen sich die Probenpunkte jetzt anpassen. Regler „Punktgröße“ oben in der Liste (20–300 %) und die Tasten **<** (kleiner) und **>** (größer). Jeder Plan (Geschoss) behält seinen eigenen Wert; Export, Beschriftungen und Ergebniskarte folgen.
- Der Wert wird in der Projektdatei gespeichert (nur wenn er von 100 % abweicht); ältere Dateien laden unverändert, ungültige Werte werden beim Import abgewiesen. Mehrere Änderungen hintereinander sind ein Rückgängig-Schritt.

## 1.8.3 – 16. Oktober 2026

- Sicherungskopien „(vorher …)“ sammeln sich nicht mehr unbegrenzt im Ordner „Pläne“: PlanKit behält die neuesten 10 und je Tag die jeweils neueste der letzten 30 Tage. Wiederherstellungsdateien, manuelle Kopien und die Projektdatei werden nie gelöscht; ein Fehler beim Aufräumen lässt das Speichern nie scheitern.

## 1.8.2 – 16. Oktober 2026

- Büro-Dateisicherheit für Windows mit Chrome/Edge: Inhaltsvergleich statt Zeitstempeltoleranz, Konflikte auch bei gelöschten/ersetzten Dateien und erneute Prüfung nach der Konfliktentscheidung.
- Geprüfte, eindeutig benannte Sicherung vor jedem Überschreiben; Wiederherstellungsdatei vor dem Hauptschreiben, Erfolgsanzeige erst nach bestätigtem Speichern. Web Locks koordinieren PlanKit-Tabs.
- Projektgebundene Browserentwürfe, erneute Zugriffserlaubnis über „Speichern“, Notfallkopie, explizite Wiederherstellung bei Abbruch/beschädigter Datei und Warnung vor dem Schließen ungespeicherter Änderungen.
- Letzte Datenverlust-Sicherungen: ungespeicherte Fassungen vor Konfliktwahl, Import, Ordner-/Versionswechsel und Verwerfen eines Browserentwurfs geprüft als Wiederherstellungsdatei erhalten; Fehler verhindern den Wechsel. Speicherbestätigungen sind an die aktuellste Revision gebunden.
- Bestehendes Archiv, Projektformat und FotoKit-/LabelKit-Integration bleiben erhalten. Synthetische Browserregressionen in GitHub Actions; keine Cloud-/OneDrive- oder plattformspezifische Dateilogik.

## 1.8.1 – 16. Oktober 2026

- Sichere Zahleninterpretation für deutsche/internationale Formate; mehrdeutige und ungültige Angaben bleiben ohne Bewertung. Originalwerte und Einheiten bleiben erhalten.
- Qualifikatoren separat in Karte und Export: Unter BG nur für „unter BG“ oder `<` mit gültiger Zahl; n.n. = Nicht nachgewiesen, n.b. = Nicht bestimmt / Bedeutung prüfen. Fehlerhafte `<`-Angaben bleiben ohne Bewertung; kein Qualifikator wird als gemessene Null behandelt.
- Explizite VdS-2357-Nutzung: Wohn-/Büroräume 10 µg/m² oder Industrie 100 µg/m² für Σ16 EPA-PAK auf Oberflächen, mit passender Einheit und Referenz in der Legende. Eigene und FotoKit-Skalen bleiben erhalten.
- XML/PDF-Abgleich prüft Labor-IDs, Probenahmedaten und Probenarten. Synthetische Regressionstests für Parsing, BG, Referenzgrenzen, Projektroundtrip und FotoKit-Kompatibilität.

## 1.8.0 – 16. Oktober 2026

- **Projektordner:** Öffnen aus der Projektzentrale („Plan bearbeiten“, `?projekt=`) oder über „📁 Projekt“. Projektnummer und Ort als Kennung in der Kopfzeile.
- Automatisches Speichern als „Probenplan <Projekt>.probenplan“ im Ordner „Pläne“; „Speichern“ schreibt sofort dorthin statt herunterzuladen. Zusätzliche Browsersicherung je Projekt mit Rückfrage, falls sie neuer als die Datei ist.
- Kein stilles Überschreiben: Hat jemand anderes die Datei gespeichert, wählen Sie zwischen „Andere Fassung laden“, „Meine Fassung als Kopie sichern“ und „Meine Fassung übernehmen“. Beim Ersetzen bleibt die alte Datei als „(vorher …)“-Kopie.
- Bildexport direkt in „Pläne“ („Probenplan <Projekt> - <Plan>.png“); Objekt aus _Projekt.json in der Fußzeile; Gutachtennummer standardmäßig der Ordnername.
- Grundrisse aus „Pläne“ und Laborberichte aus „Laborergebnisse“ direkt zur Auswahl.
- **LabelKit → PlanKit:** Die Probenerfassung aus LabelKit (neueste `…_Daten.json` in „Laboraufträge“) wird vorab zu „Noch zu platzieren“ – Probe <Nr> wird P<Nr>, Beschreibung, Probenart und Datum wie in der Laborübergabe. Kommt der Laborbericht, ergänzt der neue Knopf „Alle Konflikte: Aktualisieren“ Labordaten und Messwerte in einem Schritt (auch bei bereits platzierten Proben).
- Kopfzeile kompakter („＋ Plan“, „↓ Export …“). Neue Testsuite `folder`.

## 1.7.0 – 16. Oktober 2026

- **Ergebniskarte:** „Ergebnisse“ in der Kopfzeile (Taste K) färbt Probenmarker nach Bewertungskategorie; Proben ohne Wert oder Skala grau. Kleine Legende unten links im Plan.
- Der XML-Import speichert die Messwerte je Probe (Parameter, Ergebnis wie gedruckt, Einheit); bereits platzierte Proben erhalten sie durch erneuten Import mit „Aktualisieren“.
- Parameter wählbar (Standard Σ16 EPA-PAK exkl. BG); Skala je Parameter und Einheit in der Liste rechts: Kategorien mit „ab“-Wert, Farben automatisch grün → rot oder einzeln. Gemeinsame Skalen mit FotoKits Ergebnistabelle; Skala und Farben zusätzlich im Projekt.
- Export „Darstellung: Probenplan oder Ergebniskarte“, auch für alle Pläne; Legende mit Kategorien, Wertebereichen und Probennummern.
- Neue Testsuite `results`.

## 1.6.0 – 16. Oktober 2026

- **Mehrere Pläne pro Projekt** (z. B. EG, 1. OG, 2. OG): Planleiste unter dem Plan mit Vorschaubildern, „＋ Plan“, Wechsel per Klick oder Bild↑/Bild↓; Umbenennen, Verschieben und Löschen per Doppelklick, Rechtsklick oder „⋯“.
- Mehrseitige PDF: „Alle Seiten als einzelne Pläne“ übernimmt jede Seite als eigenen Plan (bis 20 Seiten).
- Proben-, Brandherd- und Flächenkennungen laufen über alle Pläne fort und sind im ganzen Projekt eindeutig.
- Laborbericht einmal importieren, offene Proben auf beliebigen Plänen platzieren; die Laborliste zeigt die Verteilung je Plan. Beim Löschen eines Plans kehren dessen Laborproben in „Noch zu platzieren“ zurück. Die Probenliste (JSON) umfasst alle Pläne.
- Rückgängig/Wiederherstellen wechselt bei Bedarf zum betroffenen Plan.
- Export: „Dieser Plan“ oder „Alle Pläne“ (je Plan ein Bild); Planname in Fußzeile und Dateiname.
- Projektformat 5 für mehrere Pläne; Projekte mit einem Plan werden weiterhin im bisherigen Format gespeichert. Neue Testsuite `floors`.

## 1.5.0 – 15. Oktober 2026

- **Karte zuerst:** Die Planfläche wächst von 38–47 % auf 87–92 % des Fensters (Liste eingeklappt) bzw. 66–77 % (Liste offen), gemessen bei 1280 × 720 bis 1920 × 1080. Keine Seitenscrollleiste mehr.
- Eine Kopfzeile statt drei Leisten: Datei-Aktionen, Laborimport, Planname, Rückgängig/Wiederherstellen, Hilfe, Export und Liste.
- Werkzeugleiste links mit Tastenkürzeln (V, P, B, E, F, G, R, Umschalt+R, C, L, +, −, 0); Drehen und Zuschneiden ebenfalls dort.
- Werkzeughinweis, nächste Probennummer und die Flächenentwurfs-Steuerung schweben über dem Plan; Zoom unten rechts, Legende unten links.
- Liste rechts (offene Laborproben oben, dann Markierungen und Flächen) standardmäßig eingeklappt, öffnet sich bei Auswahl einer vorhandenen Markierung/Fläche und nach Laborimport; Zustand wird gemerkt.
- Export als schwebende Karte über „Exportieren …“ (gleiche Felder wie bisher).
- Schmale Fenster: bis 1279 px bricht die Kopfzeile um; auf Telefonen (≤ 700 px, nur Notbetrieb) stehen Werkzeuge, Plan und Liste untereinander, ohne dass etwas den Plan verdeckt.
- Keine Änderung an Projektformat, Plan-, Marker-, Flächen- oder Exportdarstellung. Tests an die neuen Plätze angepasst; neue Suite `layout`.

## 1.4.0 – 15. Oktober 2026

- Neuer Name **PlanKit** (früher Probenplan) in Kopfzeile, Browsertitel, installierter App und lokalem Startfenster. Repository, Webadresse, `Start-Probenplan.cmd` und das Projektformat `.probenplan` bleiben unverändert.
- Aussehen wie FotoKit/LabelKit: blaue Kopfzeile mit sichtbarer Versionsnummer, Schrift IBM Plex (lokal eingebunden, SIL OFL 1.1), helle Blautöne für Leisten, Bedienelemente und Dialoge, neues Symbol in Blau.
- Reine Darstellungsänderung: keine Änderung an Funktionen, Projektdaten, Plan-, Marker-, Flächen- oder Exportfarben.

## 1.3.1 – 15. Oktober 2026

- Labor-Herkunft bleibt in `.probenplan` und IndexedDB erhalten: Prüfberichtsnummer, Labor, vollständige Auftragsreferenz, optionale Batchkennung und XML-/PDF-Dateinamen.
- Optionale `labReports` und `reportId` erweitern Projektformat 4 rückwärtskompatibel; gleiche oder fehlende Berichtsnummern werden durch stabile interne IDs getrennt. Ältere Formate 1–4 bleiben lesbar.
- Der bestehende mosaik-probenliste-JSON-Export nutzt gespeicherte Herkunft und alle offenen/platzierten Proben des gewählten Berichts, ohne Schemaänderung.
- Reimport-Konflikte verlangen eine ausdrückliche Entscheidung, auch für offene Proben. Ersetzen benennt den Herkunftswechsel; Abbruch, Überspringen und Undo/Redo bewahren konsistente Zuordnungen. Widersprüchliche XML-/PDF-Paare werden abgewiesen.
- Nur benötigte Metadaten werden gespeichert: keine Labor-Rohdateien, Analysenwerte, absoluten Dateipfade, neuen Dienste oder Uploads.
- Neue ausschließlich synthetische Modell-/Browserprüfungen für Herkunft, P1–P9-Teilplatzierung, Wiederöffnung, JSON, Mehrfachberichte, Konflikte und ältere/ungültige Dateien.

## 1.3.0 – 14. Oktober 2026

- Eurofins-XML und PDF lokal importieren, gemeinsam vergleichen und in einer bearbeitbaren Prüftabelle bestätigen.
- Offene Laborproben per Maus-/Stift-/Touch-Geste oder Auswahl + Klick/Tippen platzieren; bestehende Kennungen ausdrücklich überspringen, aktualisieren oder umnummerieren.
- Projektformat 4 mit optionalen Labordaten und offenen Proben, einschließlich Sicherung, Wiederaufnahme und Undo/Redo. Ältere Projekte bleiben lesbar.
- Gemeinsame JSON-Probenliste für andere Apps, nativer Speicherdialog mit Download-Fallback.
- Synthetische Parser-/Browserprüfungen; kein Upload, OCR-Dienst, neue Abhängigkeit oder Änderung der CSP.

## 1.2.0

- Transparente Schadensflächen und automatische Exportlegende.
- Nachfolgend: geschützte Tastaturkürzel, eigenständige synthetische Tests und Pan beim Setzen von Proben/Brandherden.

## 1.1.0

- Lokaler PDF-Grundrissimport, Rotation und Zuschnitt.
