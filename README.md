# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.

## Funktionen

- Leere Leinwand zum selbstständigen Zeichnen, mehrere Projekte (Karten) verwaltbar
- Linien-Elemente mit eigenem Stil: Straßen (grau), Autobahn, Straßenbahn, Eisenbahn
- Flächen-Elemente: Parks, Plätze, Gewässer
- 45°-Raster zum Ziehen gerader Linien (zur Zeichnung zuschaltbar), freies Zeichnen ebenfalls möglich
- Alle Elemente nachträglich bearbeitbar: Name, Typ, Ebene, Punkte verschieben, löschen
- Straßennamen werden als Label in der Karte angezeigt; der Name bleibt für die nächste Linie erhalten
- Ebenen zum Ein-/Ausblenden, inkl. technischer Ebenen (Verwaltung, ÖPNV); eigene Ebenen zusätzlich anlegbar
- Maßstab in Metern: Kalibrierung über eine bekannte Strecke, Längenanzeige und Maßstabsbalken
- Messwerkzeug für Distanzen zwischen zwei Punkten
- Lokale Speicherung im Browser (localStorage) sowie Export/Import als JSON-Datei

## Nutzung

`index.html` im Browser öffnen (Doppelklick reicht, kein Server nötig).

### Werkzeuge

- **Auswählen (V)**: Element anklicken und verschieben, Eckpunkte ziehen. `Entf` löscht das ausgewählte Element.
- **Linie (L)**: Klicks setzen Punkte, **Doppelklick oder Enter** beendet die Linie. Name und Typ bleiben für die nächste Linie erhalten.
- **Fläche (A)**: Klicks setzen Eckpunkte, **Doppelklick oder Enter** schließt die Fläche.
- **Messen (M)**: Zwei Punkte anklicken für die Distanz.
- **Verschieben (H)** oder **Leertaste**: Karte verschieben. **Mausrad** zoomt.

### Maßstab kalibrieren

1. „Maßstab kalibrieren …" klicken und die bekannte Entfernung in Metern eingeben.
2. Zwei Punkte auf der Karte anklicken, die dieser Entfernung entsprechen.

Danach werden Längen in Metern angezeigt.

### Speicherung

Projekte werden automatisch lokal im Browser gespeichert. Über **Export** als JSON-Datei sichern,
über **Import** wieder laden (auch auf einem anderen Computer).

## Entwicklung

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne externe Abhängigkeiten.

Tests der Geometrie-Funktionen:

```bash
node tests/geometry.test.js
```
