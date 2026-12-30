# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.

## Funktionen

- Leere Leinwand zum selbstständigen Zeichnen, mehrere Projekte (Karten) verwaltbar
- Linien mit vordefinierten Typen und Dicken: Gasse, Seitenstraße, Hauptstraße,
  Autobahn (dunkelblau mit Namensschild für die Autobahnnummer), Straßenbahn, Eisenbahn
- Flächen-Elemente: Parks, Plätze, Gewässer
- 45°-Raster zum Ziehen gerader Linien (zuschaltbar), freies Zeichnen ebenfalls möglich
- Alle Elemente bearbeitbar: verschieben, Eckpunkte ziehen, mittig neue Punkte per
  Doppelklick einfügen, einzelne Punkte mit Entf löschen, Element löschen
- Verknüpfungspunkte (Knoten) für z. B. Brücken setzen, verschieben und entfernen
- Straßennamen laufen entlang der Linie in Leserrichtung (auch senkrecht),
  Namen von Flächen werden in der Flächenmitte angezeigt – beide per Schalter ausblendbar
- Undo/Redo (Strg+Z / Strg+Y) für alle Änderungen
- Punkteraster im Hintergrund (ein-/ausblendbar)
- Karte mit rechter Maustaste oder Leertaste verschieben, Mausrad zoomt
- Ebenen ein-/ausblenden, umbenennen (Doppelklick) und löschen, eigene Ebenen anlegbar
- Maßstab in Metern: Kalibrierung über bekannte Strecke, Längenanzeige, Maßstabsbalken,
  Messwerkzeug für Distanzen
- Hintergrundbild importieren (z. B. Scan einer Vorlage) mit einstellbarer Deckkraft
- Export als JSON-Projektdatei (Speichern/Laden) sowie als PNG- oder SVG-Bild
- Lokale Speicherung im Browser (localStorage)

## Nutzung

`index.html` im Browser öffnen (Doppelklick reicht, kein Server nötig).

### Werkzeuge

- **Auswählen (V)**: Element anklicken und verschieben, Eckpunkte ziehen.
  Eckpunkt anklicken + `Entf` löscht nur den Punkt, `Entf` ohne Punkt löscht das Element.
  **Doppelklick auf eine Linie/Fläche** fügt an dieser Stelle einen neuen Punkt ein.
- **Linie (L)**: Klicks setzen Punkte, **Doppelklick oder Enter** beendet die Linie.
  Name und Typ bleiben für die nächste Linie erhalten.
- **Fläche (A)**: Klicks setzen Eckpunkte, **Doppelklick oder Enter** schließt die Fläche.
- **Knoten (N)**: Klick setzt einen Verknüpfungspunkt (z. B. für Brücken).
- **Messen (M)**: Zwei Punkte anklicken für die Distanz.
- **Verschieben (H)**, **Leertaste** oder **rechte Maustaste**: Karte verschieben. **Mausrad** zoomt.
- **Strg+Z / Strg+Y**: Rückgängig / Wiederholen.

### Maßstab kalibrieren

1. „Maßstab kalibrieren …" klicken und die bekannte Entfernung in Metern eingeben.
2. Zwei Punkte auf der Karte anklicken, die dieser Entfernung entsprechen.

Danach werden Längen in Metern angezeigt.

### Hintergrundbild und Bild-Export

Über **Hintergrund → Bild laden** eine Vorlage (z. B. Scan) als durchscheinende Unterlage
ereinlesen. Über **SVG** oder **PNG** in der Kopfzeile wird die Karte als Bilddatei exportiert.

### Speicherung

Projekte werden automatisch lokal im Browser gespeichert. Über **Export** als JSON-Datei sichern,
über **Import** wieder laden (auch auf einem anderen Computer).

## Entwicklung

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne externe Abhängigkeiten.

Tests der Geometrie-Funktionen:

```bash
node tests/geometry.test.js
```
