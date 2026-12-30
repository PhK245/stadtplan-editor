# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.

## Geplante Funktionen

- Leere Leinwand zum selbstständigen Zeichnen, mehrere Projekte (Karten) verwaltbar
- Linien-Elemente mit eigenem Stil: Straßen (grau), Straßenbahn, Eisenbahn, Autobahn
- Flächen-Elemente: Parks, Plätze, Gewässer
- 45°-Raster zum Ziehen gerader Linien, freies Zeichnen ebenfalls möglich
- Alle Elemente nachträglich bearbeitbar (Name, Typ, Punkte, Löschen)
- Ebenen zum Ein-/Ausblenden, inkl. technischer Ebenen (Verwaltungsgliederung, ÖPNV-Linien)
- Maßstab in Metern: Kalibrierung über bekannte Strecke, Längenanzeige
- Lokale Speicherung im Browser sowie Export/Import als JSON-Datei

## Nutzung

`index.html` im Browser öffnen (Doppelklick reicht). Ein Projekt anlegen und loslegen.

## Entwicklung

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne externe Abhängigkeiten.

Tests der Geometrie-Funktionen:

```bash
node tests/geometry.test.js
```
