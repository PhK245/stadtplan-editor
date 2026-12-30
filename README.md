# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.
Version wird oben links in der App angezeigt (aktuell v1.2.0).

## Ebenen-System

**Feste Ebenen (🔒, nicht löschbar):**
- Straßen → Autobahnen, Hauptstraßen, Nebenstraßen, Nationalstraßen
- Schienen → Eisenbahn, Straßenbahn, U-Bahn, Bus
- Umwelt → Wald, Park, Gewässer
- Öffentliche Gebäude

**Eigene Ebenen:** frei anlegbar, auch als Unterebenen (Dialog „Ebene hinzufügen …“),
mit Name, oberer Ebene, Farbe und Symbol. Im Menü unter „Eigene Ebenen“ getrennt.

- Sortierung mit ▲▼ (Menü und Karten-Darstellung)
- Symbole und Farben pro Ebene (Farben nur für die Menü-Übersicht)
- Automatische Zuordnung nach Typ beim Zeichnen **und beim Ändern des Typs**
  (feste Ebenen werden mitgezogen, eigene Zuordnungen bleiben)
- Objekte können mehreren Ebenen gleichzeitig zugeordnet sein
- Ein Objekt ist sichtbar, wenn alle seine Ebenen sichtbar sind;
  Ausblenden einer Ebene vererbt sich auf Unterebenen

## Linien und Breiten

Typen: Gasse, Seitenstraße, Hauptstraße, Nationalstraße, Bundesstraße (beide
gelb-orange mit Nummern-Schild), Autobahn (dunkelblau, dick, Schild),
Straßenbahn, Eisenbahn (schwarz-weiß), U-Bahn, Bus, Fluss, andere Linie.

**Pro Abschnitt editierbar** (Attribut-Menü, unten, standardmäßig eingeklappt,
Ausklappbar; Abschnitte auch im geklappten Zustand per Checkbox für die
Stapelbearbeitung auswählbar):
- Tunnel (verblasst)
- **Spuren** (Straßen, Standard 2): Breite = Spuren × Typ-Breite pro Spur
- **Gleise** (Eisenbahn/U-Bahn): Breite = 1,435 m (Normalspur) × Gleise + 2 m
- Eigene **Breite in Metern** (leer = Standard)
- Stapelwerkzeuge: Tunnel setzen/entfernen, Spuren/Gleise/Breite für alle
  ausgewählten Abschnitte setzen

Nach der Kalibrierung werden alle Breiten in realen Metern dargestellt.

## Knoten, Kreuzungen und Stationen

- **Automatische Kreuzungserkennung**: graue Punkte an Linie-Schnittstellen;
  anklicken wandelt sie in bearbeitbare Knoten um (Kreuzung/Kreisverkehr,
  Schalter „Linien treffen sich wirklich“)
- **Kreisverkehr** als Ring im Stil eines wählbaren Linientyps
- **Bahnhöfe** (Werkzeug B): auf Schienen-Linien setzen, Typen Bahnhof,
  Haltepunkt, U-Bahnhof (blaues „U“); mit der Linie verbunden (folgen beim
  Bewegen, verschiebbar entlang der Linie); global ein-/ausblendbar

## Flächen und Messwerkzeug

Typen: Park, **Wald (dunkelgrün)**, Gewässer, **Öffentliches Gebäude (orange)**,
Platz, andere Fläche. Eigene Farbe pro Objekt (Linien und Flächen).
Flächen schließen per Doppelklick/Enter **oder Klick auf den Startpunkt**.

**Messen**: 2 Klicks = Distanz, ab 3 Klicks = **Flächeninhalt** (m²/km²);
Doppelklick/Enter beendet die Messung.

## Übrige Funktionen

- Attribut-Menü rechts: Info-Block oben (Länge bzw. Flächeninhalt, eingefärbt
  mit der festen Ebenentype), Abschnitte ganz unten
- Undo/Redo (Strg+Z / Strg+Y), Punkteraster (passt sich dem Zoom an),
  Namen entlang der Linien in Leserrichtung, Flächen-Namen in der Mitte
- Verzweigungen übernehmen Attribute der Ausgangslinie (Typ, Name, Farbe)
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
