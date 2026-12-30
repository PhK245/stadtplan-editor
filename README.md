# stadtplan-editor

Offline-Webanwendung zum Erstellen und Bearbeiten von Stadt-, Dorf- und Gemeindeplänen.
Läuft komplett lokal im Browser – ohne Internetverbindung und ohne Installation.
Version wird oben links in der App angezeigt.

## Funktionen

- Leere Leinwand, mehrere Projekte (Karten) verwaltbar
- Linien-Typen: Gasse, Seitenstraße, Hauptstraße, Autobahn (dunkelblau, dick, mit
  Namensschild für die Autobahnnummer), Straßenbahn, Eisenbahn (schwarz-weiß),
  Fluss, andere Linie
- Flächen: Parks, Plätze, Gewässer
- **Abschnitte pro Linie**: zwischen zwei Punkten liegt ein editierbarer Abschnitt –
  pro Abschnitt ein-/ausschaltbar: **Tunnel** (verblasst), **Gleizahl** (Eisenbahn)
  und **eigene Breite in Metern**
- **Reale Breiten nach Kalibrierung**: Alle Linienstärken orientieren sich an der
  kalibrierten Länge und stehen zueinander in realer Relation:

  | Typ | Breite |
  | --- | --- |
  | Gasse | 4 m |
  | Seitenstraße | 7 m |
  | Hauptstraße | 12 m |
  | Autobahn | 32 m |
  | Straßenbahn | 3 m |
  | Eisenbahn | 1,435 m (Normalspur) × Gleise + 2 m |
  | Fluss | 8 m |

  Ohne Kalibrierung werden Pixel-Breiten verwendet. Pro Abschnitt kann die Breite
  überschrieben werden (Feld „Breite (m)", leer = Standard des Typs).
- **Ebenen-Baum mit Unterebenen**: Straßen → Autobahnen / Hauptstraßen / Nebenstraßen,
  Schienen → Eisenbahn / Straßenbahn, Gewässer → Flüsse. Unterebenen sind im Menü
  einklappbar; das Ausblenden einer Ebene vererbt sich auf die Unterebenen.
  Standardsbenen (Straßen, Schienen, Gewässer inklusive Unterebenen) sind nicht löschbar.
- **Automatische Ebenen-Zuordnung nach Typ** (z. B. Autobahn → Straßen/Autobahnen,
  Fluss → Gewässer/Flüsse); manuell änderbar. Objekte können **mehreren Ebenen**
  gleichzeitig zugeordnet werden (checkboxen im Attribut-Menü). Ein Objekt ist sichtbar,
  wenn alle seine Ebenen sichtbar sind.
- **Ebenen-Farben** nur für die Menü-Übersicht (Farbfeld pro Ebene)
- **Knoten** (Verknüpfungspunkte): Kreuzung oder **Kreisverkehr** (ringförmig
  dargestellt); Schalter „Linien treffen sich wirklich" – bei Nein gestrichelter
  Marker (z. B. Brücke über Straße)
- **Verzweigungen**: In den Attributen einer Linie „Verzweigung starten …", dann auf
  der Linie klicken – die neue Linie beginnt an einem neu eingefügten Punkt
- Straßennamen laufen entlang der Linie in Leserrichtung (auch senkrecht),
  Flächen-Namen in der Flächenmitte – beide per Schalter ausblendbar
- Undo/Redo (Strg+Z / Strg+Y), Punkteraster, Rechtsklick/Leertaste zum Verschieben
- Alle Elemente bearbeitbar: verschieben, Eckpunkte ziehen, per Doppelklick mittig
  Punkte einfügen, einzelne Punkte mit Entf löschen
- Maßstab in Metern: Kalibrierung, Längenanzeige, Maßstabsbalken, Messwerkzeug
- Hintergrundbild importieren mit **Deckkraft und Größe** einstellbar
- Export: JSON-Projektdatei, **PNG**, **SVG** und **PDF** (über den Druckdialog:
  „Als PDF speichern" wählen)
- Textmarkierung in der Karte ist deaktiviert

## Nutzung

`index.html` im Browser öffnen (Doppelklick reicht, kein Server nötig).
Das Werkzeug-Menü steht links, das Attribut-Menü (Auswahl) rechts.

### Werkzeuge

- **Auswählen (V)**: Element verschieben, Eckpunkte ziehen. Eckpunkt + `Entf` löscht
  nur den Punkt; Doppelklick auf Linie/Fläche fügt mittig einen Punkt ein;
  `Entf` ohne Punkt löscht das Element.
- **Linie (L)**: Klicks setzen Punkte, **Doppelklick/Enter** beendet. Name und Typ
  bleiben für die nächste Linie erhalten.
- **Fläche (A)**, **Knoten (N)**, **Messen (M)**, **Verschieben (H)**
- **Strg+Z / Strg+Y**: Rückgängig / Wiederholen.

### Abschnitte bearbeiten

Linie anklicken → im Attribut-Menü rechts erscheinen alle Abschnitte mit:
Tunnel-Schalter, Gleizahl (Eisenbahn) und optionaler Breite in Metern.

### Maßstab kalibrieren

1. „Maßstab kalibrieren …" und bekannte Entfernung in Metern eingeben.
2. Zwei entsprechende Punkte auf der Karte anklicken.

Danach werden Längen **und Linienstärken** in realen Metern angezeigt.

### Hintergrund und Export

- **Hintergrund → Bild laden**: Vorlage (Scan) als durchscheinende Unterlage,
  Deckkraft und Größe per Regler einstellbar. PDF-Seiten können nicht direkt
  importiert werden – wandle sie vorher in ein Bild um.
- **SVG / PNG**: Bilddatei der Karte. **PDF**: öffnet den Druckdialog – dort
  „Als PDF speichern" als Ziel wählen.

### Speicherung

Projekte werden automatisch lokal im Browser gespeichert (Export als JSON zur
Sicherung, Import auch auf anderen Computern).

## Entwicklung

Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne externe Abhängigkeiten.

Tests der Geometrie-Funktionen:

```bash
node tests/geometry.test.js
```
