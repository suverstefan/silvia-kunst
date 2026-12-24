# Website von Silvia Sulovsky (silviasulovsky-kunst.com)

Statische Künstlerinnen-Website auf GitHub Pages. Antworten und Commit-Texte auf Deutsch, einfach formuliert: Die Auftraggeber sind keine Entwickler.

## Aufbau
- `inhalt/werke/*.json`: ein Werk je Datei (Titel, Technik, Maße Breite × Höhe in cm, Bilder). Der Dateiname ist die Kennung.
- `inhalt/seiten/*.json`: Texte und Anordnung je Seite. `reihen` verweisen auf Werk-Kennungen.
- `bilder/`: Fotos in Originalgröße (jpg, png, webp). Verkleinert wird beim Bauen.
- `statisch/`: `stil.css`, `lupe.js` (Vollbildansicht), Schrift, Schriftzug, Favicon und App-Symbole.
- Vorschaubilder für WhatsApp und Co. (`teilen-*.jpg`) entstehen beim Bauen: zwei Reihen ganzer Gemälde der jeweiligen Seite, dazwischen der Schriftzug.
- `bau.mjs`: erzeugt alle Seiten nach `_site/` (nicht im Repo).
- `.pages.yml`: Felder der Bearbeitungsoberfläche Pages CMS.

## Regeln
- Inhalte gehören in `inhalt/`, nicht in `bau.mjs`. Wer dort ein Feld ergänzt, umbenennt oder entfernt, passt `.pages.yml` mit an.
- Gestaltung: ruhig, viel Weiß, die Bilder stehen im Mittelpunkt. Schrift Alegreya Sans, eine Akzentfarbe je Seite. Jede Bildreihe schließt links und rechts bündig ab, alle Bilder einer Reihe sind gleich hoch. Werke nie beschneiden, außer im Kopfbild und auf den Kacheln der Startseite.
- Keine Cookies, keine Statistik, nichts von fremden Servern laden (Schriften, Skripte, Karten, Videos). Sonst stimmt die Datenschutzseite nicht mehr.
- Titel, Maße, Technik, Lebenslauf und Ausstellungen nie erfinden. Fehlt etwas: nachfragen.
- Alte Adressen (`umleitung` in `bau.mjs`) bestehen lassen.
- Dieses Repository ist öffentlich: keine privaten Daten, Preise oder Zugangsdaten ablegen.

## Prüfen
`npm ci && npm run bau`, danach `_site/` am Desktop und bei 375 px Breite ansehen. Meldungen mit „Hinweis“ beheben.
Änderungen als Pull Request vorschlagen. Nach dem Zusammenführen in `main` geht die Seite von selbst online.
