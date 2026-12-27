# veikovoneckern.org

Die Website von Veiko von Eckern als einfache Dateien. Sie ersetzt den
one.com-Baukasten. Domain und Mail bleiben bei one.com, ausgeliefert wird die
Seite über GitHub Pages.

## Wie es zusammenhängt

```
inhalt/…/*.html   Texte der Seiten (je Seite eine Datei)
vorlage/          Rahmen: Kopf, Menü, Fuß, Gestaltung (stil.css)
seiten.json       Menü, Name, Mailadresse
bausteine/        interaktive Bausteine (Fragen, Personen, Lernverfahren …)
bilder/, schrift/ Bilder, Videos, Schriften Inter und Outfit
daten/            kleine Daten für Bausteine (asi.json, nachts erneuert)
sprachen/en/      Wörterbücher für die englische Fassung (sprache.js)
bauen.js          setzt alles zu fertigen Seiten in _site/ zusammen
```

Ein Push auf `main` baut und veröffentlicht automatisch
(`.github/workflows/pages.yml`). **Öffentlich wird nur, was auf `main` liegt.**
Änderungen vom Assistenten kommen als eigener Zweig und gehen erst nach
Veikos Übernahme live.

## Zwei Sprachen

Deutsch liegt an der Wurzel, Englisch unter `/en/…`; oben rechts führt ein Globus auf dieselbe Seite in der anderen
Sprache. Es gibt **keine zweiten Seitendateien**: `bauen.js` setzt die englische Fassung aus derselben Datei und einem
Wörterbuch zusammen (`sprachen/en/`, deutsches Textstück → englisches, Technik in `sprache.js`). Aufbau und Bilder sind
dadurch immer gleich; fehlt eine Übersetzung, steht dort der deutsche Text, und der Bau meldet, wie viele fehlen.

- Im Editor lässt sich jede der beiden Sprachen bearbeiten, die andere wird von selbst nachgezogen.
- Wer hier von Hand ändert: `node sprache.js offen` zeigt, was fehlt. Ein leerer Wert (`""`) heißt „bleibt wie im
  Deutschen“ (Namen, Codewörter).
- Feste Wörter in `bauen.js` laufen über `W('…')` und stehen in `FESTE_WOERTER` (`sprache.js`).

## Neue Seiten erscheinen überall in ihrem Bereich

Zeigt eine Kartenreihe (`kartenband`, `kachelraster`) mindestens drei Seiten desselben Ordners, ergänzt der Bau fehlende
öffentliche Seiten dieses Ordners am Ende. Bild ist `"bild"` aus dem Kopf, sonst das erste Bild der Seite. Eine Karte von
Hand geht vor; `"karte": false` im Kopf nimmt eine Seite davon aus.

## Eine Seite ändern oder anlegen

Jede Datei unter `inhalt/` beginnt mit einem Kopf:

```html
<!--seite
{ "titel": "Alignment", "beschreibung": "Ein Satz für Suchmaschinen" }
-->
```

Danach folgt normales HTML. Grundgrößen wie im früheren Original: H1 64 px,
H2 42 px, H3 32 px, Text 18 px. Abweichende Größen stehen direkt am Element
(`style="font-size:50px"`). Bausteine, die die Gestaltung kennt:

- Band (dunkelgrauer Streifen mit Bild, weiße Schrift):
  ```html
  <section class="band" data-effekt="aufdecken" style="--h:430px">
    <div class="band-bild" style="background-image:url('/bilder/x.jpg');opacity:0.4"></div>
    <div class="band-innen"><h2>ÜBERSCHRIFT</h2></div>
  </section>
  ```
  `--h` ist die Höhe, `opacity` die Deckkraft des Bildes (ohne Angabe: voll).
  `data-effekt`: `aufdecken` (Bild steht still, Inhalt gleitet darüber),
  `parallax` (Bild läuft beim Scrollen versetzt mit) oder weglassen. Beide
  Effekte wirken wie im früheren Original nur am Rechner, nicht auf Telefon und Tablet.
- `<div class="fliess">…</div>` Fließtext in Lesebreite
- `<div class="balken"><h3>…</h3></div>` dunkler Balken mit Überschrift
- `<div class="spalten"><div>…</div><div>…</div></div>` zwei Spalten nebeneinander
- `<div class="karten"><div class="karte">…</div></div>` Kartenraster
- `<p class="knopfzeile"><a class="knopf" href="…">TEXT</a></p>` Knopf
- `<!--baustein name-->` setzt einen interaktiven Baustein aus `bausteine/name.html` ein
  (bringt sein eigenes CSS und Skript mit; die Seite selbst bleibt dadurch kurz)

**Nur eine Sprache:** Jede Seite gibt es auf Deutsch und Englisch. Steht im Kopf `"sprachen": ["de"]` oder `["en"]`, erscheint sie nur
in dieser Sprache, auch in Menü, Übersichten und Sitemap. Eine Folie der Bühne trägt dafür `data-sprachen="de"` bzw. `"en"`.

Der Dateipfad ist die Adresse: `inhalt/ki-ani-agi-asi/alignment.html` wird zu
`/ki-ani-agi-asi/alignment`, `inhalt/x/index.html` zu `/x/`.
Neue Menüpunkte trägt man in `seiten.json` ein.

## Bausteine der Gestaltung 2027 (WEF-Richtung)

Seit dem Neuaufbau (Zweig `neu/2027`) gibt es zusätzlich diese Bausteine. Alles bleibt normales HTML im Inhalt;
die Technik (Wechsel, Reiter-Knöpfe, Pfeile) setzt die Vorlage selbst dazu.

- **Bühne mit wechselnden Folien** (Startseite oben). `data-takt` = Sekunden je Folie. Je Folie Farbe
  `blau`, `nacht` oder `schwarz`; rechts ein Video, ein Bild oder ein Baustein:
  ```html
  <section class="buehne" data-takt="9">
    <article class="folie" data-farbe="blau">
      <div class="folie-text"><div><p class="folie-ober">Oberzeile</p><h2>Große Aussage</h2><p class="folie-unter">Satz darunter</p></div>
        <p class="folie-link"><a href="/ziel">Linktext</a></p></div>
      <div class="folie-medium"><video src="/bilder/x.mp4" poster="/bilder/x.png" muted loop playsinline preload="metadata"></video></div>
    </article>
  </section>
  ```
- **Grundregel für Bühne, Banner und Themenblock: nie eine harte Schnittkante.** Bild oder Video und Farbfläche müssen
  in jeder Fensterbreite ineinander übergehen (Rechner, schmales Fenster, Tablet, Telefon). Ist ein Medium schmaler
  als sein Feld, füllt die Vorlage den Rand selbst mit einem weichgezeichneten Hof aus demselben Bild oder Video,
  lässt das Medium links und rechts darin auslaufen und tönt Schwarz im Bild in die Farbe der Fläche. Dafür gilt:
  - Bilder und Videos nur als `<img>` oder `<video>` direkt in `folie-medium` bzw. im Bildfeld des Themenblocks
    einsetzen, ohne eigene Rahmen, Hintergründe, feste Breiten oder Inline-Stile, die das Einpassen aushebeln.
  - Die Farbe der Fläche kommt aus dem Bild (ohne `data-farbe` misst die Seite selbst). Ein fester Wert
    (`data-farbe="#040a22"`) nur, wenn er sichtbar zum Bild passt, etwa zum Nachtblau des Seitenkopfs.
  - Neue Folien und Bänder vor dem Veröffentlichen in breiter und in schmaler Ansicht ansehen.
  - Ausnahme: helle Aufnahmen vor weißer Wand (Fläche wird hell) behalten ihre eigene Einpassung.
- **Ton-Knopf auf Videos in Bühne und Bannern: nur das Lautsprecher-Zeichen**, nie ein Text wie „Ton an“ oder
  „Ton aus“ daneben. Die Vorlage setzt den Knopf selbst (`.ton-knopf`); was er tut, steht nur im Namen für
  Vorleseprogramme und beim Darüberfahren.
- **Abschluss-Band in den Farben des Kopfbildes:** Hat eine Seite oben ein Band mit Bild, nimmt das Aufruf-Band
  unten (`.aufruf`) dessen Farben für Verlauf und Schimmer. Ohne Kopfbild bleibt das Signalblau.
- **Abschnitt mit Kopf** (großer Titel, graue Unterzeile, Link rechts):
  `<section class="abschnitt"><div class="abschnitt-kopf"><div><h2>Titel</h2><p>Unterzeile</p></div><a class="mehr" href="/x">Mehr</a></div> … </section>`
- **Leitsatz**: `<p class="leitsatz">Dunkler Teil. <span>Grauer Teil.</span></p>`
- **Reiter** (Pillen-Umschalter): `<div class="reiter"><div class="reiter-teil" data-name="Name">…</div>…</div>`
- **Kartenband** (wischbar): `<div class="kartenband"><a class="bildkarte" href="/x"><img src="/bilder/x.jpg" alt=""><span><small>Kategorie</small>Titel</span></a>…</div>`
- **Themenblock**: `<div class="thema">` mit `thema-kopf`, `thema-buehne` (Farbfeld + Bild) und `thema-liste` (Einträge mit Vorschaubild).
- **Zahlenleiste**: `<div class="zahlen"><div><b>42</b><span>Beschreibung</span><small>Quelle</small></div>…</div>`
- **Aufruf-Band** am Seitenende: `<section class="aufruf"><div class="aufruf-innen"><div><h2>…</h2><p>…</p></div><a class="pille hell" href="/x">Knopf</a></div></section>`
- **Neueste Beiträge** (Spotlight): `<!--blogauswahl 5-->`; im Blogkopf optional `"kategorie": "…"` (Vorgabe „Inspiration“).
- **ASI live**: `<!--baustein asi-baum-->` zeichnet den Scenario-Tree aus `daten/asi.json` (wird nachts erneuert
  die Datei nachts). Jede Stelle mit `data-asi="…"` bekommt einen Live-Wert: `top-name`, `top-p`, `zweit-name`,
  `zweit-p`, `stand`, `meldungen`, `fazit`, `stichtag`, `stunden`, `eci`, `diffusion` (je mit `-beleg`).

In `seiten.json` stehen außerdem die Knöpfe oben rechts (`aktionen`, `art: "blau"` für den Hauptknopf), der Text
links im Fuß (`fuss_text`) und die Fußspalten (`fuss`).

## Alle Geräte

Jede Seite muss auf Telefon (hoch und quer), Foldable (zu und auf), Tablet, Notebook und großem Bildschirm passen. Die Regeln
dafür stehen gesammelt am Ende von `vorlage/stil.css` („Geräte“). Beim Ändern gilt:

- Reihen und Spalten nur mit den Bausteinen hier, nicht mit festen Breiten in Pixeln. Raster immer mit
  `minmax(0, 1fr)` oder `minmax(min(280px, 100%), 1fr)`, sonst schiebt ein langes Wort die Seite auf.
- Die Bühne steht unter 900 Punkt Breite übereinander, am Telefon im **Querformat** aber nebeneinander. Die Bedingung
  `(max-width: 900px) and (min-height: 480px), (max-width: 560px)` steht in `stil.css` und in `seite.html`: immer beide ändern.
- Ein `<button>` erbt keine Schriftfarbe: bei `currentColor` immer `color: inherit` dazusetzen.
- Fensterhöhen als `svh`, nicht `vh`, wo etwas genau ins Fenster passen soll (Adressleiste am Telefon).
- Prüfgrößen: 280, 320, 393, 690, 744, 820, 884, 1032, 1180, 1280×600, 1440, 1920, 2560 und quer 667×331, 852×340.
  Der Editor misst geänderte Seiten vor jedem Veröffentlichen von selbst nach.

## Blogartikel

Eine Datei unter `inhalt/inspiration-blog/`, im Kopf zusätzlich:

```json
"blog": { "reihe": 1, "bild": "/bilder/titelbild.jpg", "auszug": "Zwei Sätze für die Übersicht" }
```

Kleinere `reihe` steht in der Übersicht weiter oben; ein neuer Artikel bekommt
`0` oder eine negative Zahl, damit er vorn steht. Die Übersicht baut sich von selbst.

## Ansehen auf dem eigenen Rechner

```bash
node vorschau.js
```

Danach `http://localhost:4180` öffnen. Die Seite wird bei jedem Aufruf frisch gebaut.

## Umstellung der Domain

Solange in diesem Repo **keine** Datei `CNAME` liegt, ist die Seite nur unter
`https://veikovoneckern-ops.github.io/veikovoneckern-org/` erreichbar
(Probebetrieb). Zum Umschalten: Datei `CNAME` mit dem Inhalt
`veikovoneckern.org` anlegen und bei one.com die DNS-Einträge umstellen.
Die MX-Einträge (Mail) bleiben unverändert.

## Offene Seiten bleiben aktuell

`bauen.js` gibt jeder Seite eine Kennung aus ihrem Inhalt und schreibt alle nach `/stand.json` (die Seiten stehen dort nur
als Prüfsumme). `vorlage/auffrischen.js` fragt diese Datei beim Zurückkehren zum Tab und sonst alle fünf Minuten ab. Hat sich
genau diese Seite geändert, lädt sie sich beim Zurückkehren still neu; wer gerade liest, tippt oder etwas abspielt, sieht nur
einen Hinweis. Gestaltung und Bilder tragen `?v=<Kennung>` und bekommen nur bei geändertem Inhalt eine neue Adresse. In der
Vorschau ist beides aus.
