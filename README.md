# Nexora Print Studio

Ein lokales Werkzeug für Drucklayouts in realen Abmessungen. Es prüft die effektive Bildauflösung in der eingestellten Druckgröße und exportiert die Gestaltung als PDF, SVG, PNG oder JPEG.

## Starten

Voraussetzung ist Node.js ab 22.12. Im Stammordner des Repositories ausführen:

```sh
npm ci
npm run build
npm start
```

Im Browser `http://127.0.0.1:4328` öffnen. Nach der Installation läuft die App offline. Unter Windows stehen nach dem Build auch `Start-PrintStudio.ps1` und `Stop-PrintStudio.ps1` zur Verfügung.

Das Tool ist eigenständig. Es verwendet keine Nexora-Office-Konten, keine Geschäftsdatenbank und keinen produktiven Server. Der lokale Server liefert nur Dateien aus `dist/`, akzeptiert keine Uploads/Schreibzugriffe und lauscht ausschließlich auf 127.0.0.1. Die Bilder werden im Browser verarbeitet.

## Ein Motiv vorbereiten

1. Druckformat in **Zentimetern** einstellen: Für eine 3 × 1,5 Meter große Plane 300 und 150 eingeben. Betrachtungsabstand wählen.
2. Ein oder mehrere PNG-, JPG- oder WebP-Bilder einfügen. Über **Geometrisches Beispiel ausprobieren** lässt sich ein mitgeliefertes Landschaftsmotiv laden. Setze es in unterschiedlichen Druckgrößen ein, um den Unterschied bei der effektiven Auflösung zu sehen.
3. Das Bild auf der Arbeitsfläche verschieben oder X/Y und Breite/Höhe eingeben. „Ganzes Bild“ lässt bei unterschiedlichen Seitenverhältnissen freie Ränder. „Ausfüllen“ beschneidet das Bild, ohne es zu verzerren. Eine Formatänderung skaliert vorhandene Elemente nicht automatisch: anschließend bei Bedarf neu einpassen.
4. **Text** fügt ein bearbeitbares Textelement hinzu. 13 mitgelieferte Schriftfamilien, Farbe, Schriftgröße (em-Größe in cm), Zeilenumbrüche und Position sind änderbar. **Fläche** ergänzt ein farbiges Rechteck. Über die Elementliste oder die Arbeitsfläche auswählen. Elemente duplizieren, löschen oder nach vorne/hinten verschieben.
5. Den **Druckcheck** lesen. Bei niedriger Auflösung das Bild kleiner platzieren oder eine bessere Originaldatei verwenden. Bloß mehr Pixel zu exportieren erzeugt keine neuen Details.
6. **Projekt speichern** lädt eine `.nexora`-Datei mit Bildern, Texten und Vektordaten herunter. Über **Öffnen** kann sie weiterbearbeitet werden. Der Browser hält zusätzlich den letzten Entwurf lokal vor; dieser Zwischenspeicher ersetzt keine Projektdatei. **Neu** beginnt ein leeres Projekt; Rückgängig holt den vorherigen Stand zurück.
7. **Exportieren** öffnet Formatwahl und Hinweise. Bei Warnungen muss der Export ausdrücklich bestätigt werden.

Tastatur: Strg+Z, Strg+Umschalt+Z, Entf; Pfeiltasten verschieben ausgewählte Elemente um 1 mm, mit Umschalt um 10 mm. Beim Bearbeiten von Textfeldern bleiben die normalen Tastaturfunktionen erhalten.

## Exporte

| Format | Verhalten |
| --- | --- |
| PDF | Physisches Endformat 1:1; Text als Vektorpfade, Bilder eingebettet. RGB, kein PDF/X, kein automatischer Beschnitt, kein CMYK-/ICC-Workflow. Druckerei-Anforderungen separat abgleichen. |
| SVG | Echte Text-/Formpfade und ggf. nachgezeichnete Bildpfade. Nicht vektorisierte Rasterbilder bleiben eingebettet. |
| PNG | Transparenz möglich, wählbare Ausgabeauflösung mit passenden pHYs-Metadaten. |
| JPEG | Transparente Bereiche werden weiß; wählbare Auflösung mit JFIF-Metadaten. |
| .nexora | Bearbeitbares Projekt. Texte bleiben Text, im Gegensatz zu den konturierten PDF-/SVG-Exporten. |

Transparenz entfernt ausschließlich den Seitenhintergrund. Ein schwarzer oder weißer Hintergrund innerhalb eines JPG wird nicht automatisch entfernt. Schrift innerhalb eines hochgeladenen Bildes wird nicht automatisch erkannt oder herausgelöst. Neue Texte sind frei bearbeitbar; für einen sauberen Austausch eingebrannter Schrift ist eine passende Bildvorlage bzw. manuelle Retusche erforderlich.

## Aussage des Druckchecks

**Aus dem Code abgeleitet:** Effektive ppi = Originalpixel × 25,4 / platzierte Größe in mm, jeweils das kleinere Ergebnis beider Achsen. Bei 180 × 180 px auf 150 × 150 cm bleiben nur 3,048 ppi. Hochskalieren ändert diesen Ausgangswert nicht.

Die internen Richtwerte sind eine Orientierung, keine verbindliche Norm oder Druckfreigabe:

| Profil | Ausreichende Auflösung | Bedingt geeignet |
| --- | --- | --- |
| Nah betrachtet | ab 300 ppi | ab 180 ppi |
| Poster, etwa 1 m | ab 150 ppi | ab 100 ppi |
| Plane, ab etwa 2–3 m | ab 100 ppi | ab 60 ppi |

Unter dem bedingten Richtwert ist das Ergebnis rot. Überstehende Elemente und fehlende Schriftzeichen werden ebenfalls gemeldet. Neu gesetzte Texte und Flächen sind Vektoren. Vektorisierte Bilder bleiben immer prüfpflichtig: Die Umwandlung erzeugt keine verlorenen Details. Bereits unscharfe Originale, inhaltliche Fehler, Farbwiedergabe, Material, Ösen, Sicherheitsabstände und Beschnitt werden nicht automatisch beurteilt.

## Vektorisierung und Grenzen

Lokales ImageTracerJS in einem separaten Worker. 8/16/32/64 Farben und maximal 1.200 px längste Kante für die Berechnung. Feine Details können beim Nachzeichnen verloren gehen. „Originalbild wiederherstellen“ entfernt die Vektorvariante.

Noch nicht enthalten: KI-Vergrößerung/Retusche, Befehle in natürlicher Sprache, OCR, automatische Freistellung, Pfadpunkteditor, Schriftimport, CMYK-Softproof und PDF/X-Preflight.

Grenzen: Formate 1–500 cm je Seite, maximal 80 Elemente, Rasterimport bis 25 MB/40 Megapixel/16.000 px je Kante. Rasterexport bis 32 Megapixel und 16.000 px je Kante. Für die 300 × 150 cm Plane passt 60 ppi ins Rasterlimit; höhere Ausgaben als PDF wählen. Das PDF behält die Originalbilddaten und physische Größe; dadurch verbessert sich die Bildqualität nicht automatisch.

## Entwicklung und Prüfung

```sh
npm test
```

`npm run dev` startet alternativ Vite, ebenfalls nur lokal auf Port 4328. Nicht gleichzeitig mit dem fertigen Server starten. `dist/` wird ausschließlich generiert. Der Build übernimmt die lokalen Schriften, Lizenzdateien und das Beispielmotiv. `scripts/download-fonts.mjs` erneuert die Schriften aus offiziellen Google-Fonts-Quellen; die Lizenz- und Herkunftsliste liegt unter `public/fonts/README.md`.

Für die Browserprüfung einmal `npx playwright install chromium` ausführen. Dann die gebaute Anwendung mit `npm start` starten und in einem zweiten Terminal `npm run test:browser` ausführen. Die Tests verwenden ein isoliertes Browserprofil und schreiben ihre Ergebnisse in `test-output/`.

## Lizenz

Der Anwendungscode und das geometrische Beispielmotiv stehen unter der [MIT-Lizenz](LICENSE). Die mitgelieferten Schriften stehen unter der SIL Open Font License 1.1. Herkunft und Lizenzdateien sind in [public/fonts](public/fonts/README.md) dokumentiert. Für npm-Abhängigkeiten gelten die jeweiligen Upstream-Lizenzen.
