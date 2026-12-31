# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.
Version wird oben links in der App angezeigt (aktuell v1.5.0).

## Einstellungen (⚙ oben)

Zentral einstellbare Standards, lokal im Browser gespeichert:
- Schriftgrößen für Linien- und Flächen-Namen
- Standard-Linientyp und Standard-FlächenTyp für neue Elemente
- Standard-Spuren und Standard-Gleise (für neue Abschnitte)
- Namen standardmäßig anzeigen

## Ebenen-System

**Feste Ebenen (🔒, nicht löschbar):**
- Straßen → Autobahnen, Hauptstraßen, Nebenstraßen, Nationalstraßen
- Schienen → Eisenbahn, Straßenbahn, U-Bahn, Bus
- Umwelt → Wald, Park, Gewässer
- Öffentliche Gebäude

**Eigene Ebenen:** frei anlegbar, auch als untergeordnete Ebenen (Dialog „Ebene hinzufügen …“),
mit Name, oberer Ebene, Farbe und Symbol. Im Menü unter „Eigene Ebenen“ getrennt.

- Sortierung mit ▲▼ (Menü und Karten-Darstellung)
- Symbole und Farben pro Ebene (Farben nur für die Menü-Übersicht)
- Automatische Zuordnung nach Typ beim Zeichnen **und beim Ändern des Typs**;
  untergeordnete Ebenen bringen ihre übergeordneten Ebenen automatisch mit (z. B. Autobahn + Straßen)
- Objekte können mehreren Ebenen gleichzeitig zugeordnet sein;
  Abwählen entfernt eine Ebene samt untergeordneter Ebenen
- Ein Objekt ist sichtbar, wenn alle seine Ebenen sichtbar sind;
  Ausblenden einer Ebene vererbt sich auf untergeordnete Ebenen

## Linien und Breiten

Typen: Gasse, Seitenstraße, Hauptstraße, Nationalstraße, Bundesstraße (beide
gelb-orange mit Nummern-Schild), Autobahn (dunkelblau, dick, Schild),
Straßenbahn, Eisenbahn (schwarz-weiß), U-Bahn, Bus, Fluss, andere Linie.

**Pro Abschnitt editierbar** (Attribut-Menü, unten, standardmäßig eingeklappt,
ausklappbar; Abschnitte auch im geklappten Zustand per Checkbox für die
Stapelbearbeitung auswählbar – ausgewählte Abschnitte sind hervorgehoben):
- Tunnel (verblasst)
- **Spuren** (Straßen, Standard einstellbar): Breite = Spuren × Typ-Breite pro Spur
- **Gleise** (Eisenbahn/U-Bahn): Breite = 1,435 m (Normalspur) × Gleise + 2 m
- Eigene **Breite in Metern** (leer = Standard)
- Stapelwerkzeuge für alle ausgewählten Abschnitte

Nach der Kalibrierung werden alle Breiten in realen Metern dargestellt.

## Knoten und Stationen

- **Kreuzungen sind entfernt.** Kreisverkehre werden über den Button
  **„⭘ Kreisverkehr hinzufügen"** im Knoten-Menü (links) platziert und sind
  als farbiger Ring (ohne weiße Fläche) im Stil eines wählbaren Linientyps
  sichtbar. Die Einstellungen zum Kreisverkehr (Stil, Verbindung) bleiben.
- **Bahnhöfe** (Werkzeug B): auf Schienen-Linien setzen, Typen Bahnhof,
  Haltepunkt, U-Bahnhof (blaues „U“); mit der Linie verbunden (folgen beim
  Bewegen, verschiebbar entlang der Linie); global ein-/ausblendbar.
  Stationen sind **benennbar**; Namensanzeige **lokal** (pro Station) und
  **global** (Ansicht → Stationsnamen) schaltbar.

## Flächen, Verwaltungsgebiete und Messwerkzeug

Typen: Park, **Wald (dunkelgrün)**, Gewässer, **Öffentliches Gebäude (orange)**,
Platz, andere Fläche. **Flächen haben keine Rahmen** und liegen immer
**hinter den Linien** (Straßen über Plätzen). Öffentliche Gebäude haben
**Typen mit Symbolen** (Rathaus 🏛️, Schule 🏫, Krankenhaus 🏥, Stadion 🏟️);
**Sonstiges ohne Symbol**. Haupt- und Nebenstraßen haben eine einheitliche
Farbe (die der Hauptstraße); Plätze nutzen den Grauton der Nebenstraßen
(transparent). Eigene Farbe pro Objekt (Linien und Flächen).
Flächen-Namen werden bei zu wenig Platz in die Form hineingezogen;
Flächen schließen per Doppelklick/Enter **oder Klick auf den Startpunkt**.

**Modus Verwaltung (G)**: Zeigt **alle Gebiets-Grenzen** (Polygon) mit Namen –
das Menü ist in **Burgunderrot** eingefärbt. Über **„＋ Neues Gebiet"** wird eine
neue Grenze gezeichnet (danach Rückkehr zur Übersicht). Grenzen sind **nur im
Verwaltungsmodus sichtbar und dort auch nur dort anwählbar**; in der
Normalansicht erscheinen die Gebiets-Namen nur bei **sehr starkem
Herauszoomen** (nur Namen, keine Grenzen). Farbe: Burgunderrot.

**Namen & Zoom**: Überlappende Namen werden ausgeblendet, damit alles lesbar
bleibt (wichtigste Straßen zuerst). Beim **Herauszoomen** verschwinden zuerst
Namen kleinerer Straßen (Gasse, Seitenstraße) und später Flächen-/Stations-
Namen; Hauptstraßen, National-/Bundesstraßen und Autobahnen bleiben. Die
**Zoom-Anzeige unten rechts** zeigt den aktuellen Zoom-Faktor. Zu breiter
Flächen-Text wird **verkleinert** (nicht gestaucht); die weiße Schrift-
Grundierung in Flächen ist entfernt, der Buchstabeabstand auf Straßen erhöht.

**Messen**: 2 Klicks = Distanz, ab 3 Klicks = **Flächeninhalt** (m²/km²);
Doppelklick/Enter beendet die Messung.

## Übrige Funktionen

- Attribut-Menü rechts: Info-Block oben (Länge bzw. Flächeninhalt, eingefärbt
  mit der Farbe der festen Ebene), Abschnitte ganz unten
- **Neue Linien starten mit leerem Namen** (Verzweigungen übernehmen weiterhin
  Typ, Name und Farbe der Ausgangslinie)
- Undo/Redo (Strg+Z / Strg+Y), Punkteraster (passt sich dem Zoom an),
  Namen entlang der Linien in Leserrichtung, Flächen-Namen in der Mitte
- Hintergrundbild mit Deckkraft und Größe; Export als JSON, PNG, SVG, PDF
  (Druckdialog → „Als PDF speichern“)
- Textmarkierung deaktiviert; Version oben links

## Nutzung

`index.html` im Browser öffnen (Doppelklick reicht, kein Server nötig).
Werkzeuge links, Attribute rechts.

### Maßstab kalibrieren

1. „Maßstab kalibrieren …" und bekannte Entfernung in Metern eingeben.
2. Zwei entsprechende Punkte anklicken. Danach Längen **und Breiten** in Metern.

### Speicherung

Automatisch lokal im Browser; Export/Import als JSON-Datei (auch für andere
Computer). PDF-Seiten können nicht direkt als Hintergrund importiert werden –
vorher in ein Bild umwandeln.

## Entwicklung

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne externe Abhängigkeiten.

```bash
node tests/geometry.test.js
```
