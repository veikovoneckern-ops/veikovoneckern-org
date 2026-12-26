#!/usr/bin/env node
// Baut die Website aus inhalt/ + vorlage/ nach _site/.
// Ohne Fremdpakete, damit es auf jedem Rechner mit Node und in GitHub Actions
// gleich läuft. Aufruf: node bauen.js
//
// Jede Datei unter inhalt/ beginnt mit einem Kopf als HTML-Kommentar:
//   <!--seite { "titel": "...", "beschreibung": "..." } -->
// Blogartikel tragen zusätzlich "blog": { "reihe": 1, "bild": "/bilder/...", "auszug": "..." }.
// Kleinere "reihe" steht in der Übersicht weiter oben.
// Optional "sichtbarkeit" (03.11.2026): "oeffentlich" (Vorgabe), "link" (gebaut und per Adresse
// erreichbar, aber nicht im Menü, nicht in Blogliste und Sitemap, für Suchmaschinen gesperrt) oder
// "entwurf" (im öffentlichen Bau gar nicht vorhanden, nur in der Vorschau des WebSpace).
// Optional "sprachen" (25.12.2026): ["de"] oder ["en"] -- die Seite gibt es dann nur in dieser Sprache, auch in Menü, Übersichten
// und Sitemap. Ohne Angabe: beide. Eine Folie der Bühne trägt dasselbe als data-sprachen="de". Die Startseite hat immer beide.
// Die Datei inhalt/x/y.html wird zu _site/x/y.html; GitHub Pages liefert sie
// auch unter /x/y (ohne Endung) aus, so bleiben die alten Adressen gültig.
// Jede Seite entsteht zusätzlich auf Englisch unter _site/en/x/y.html (sprache.js, Wörterbücher in sprachen/en/).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sprache = require('./sprache.js');

const WURZEL = __dirname;
// AUSGABE: eigener Ordner für die Vorschau im WebSpace, damit sie
// nicht mit einem Bau für die Veröffentlichung kollidiert.
const AUS = path.join(WURZEL, process.env.AUSGABE || '_site');
const cfg = JSON.parse(fs.readFileSync(path.join(WURZEL, 'seiten.json'), 'utf8'));
const vorlage = fs.readFileSync(path.join(WURZEL, 'vorlage', 'seite.html'), 'utf8').replace(/\r\n/g, '\n');
// Zwei Sprachen: Deutsch an der Wurzel, Englisch unter /en/ -- aus denselben Dateien, siehe sprache.js.
// SP ist die Sprache, die gerade gebaut wird; W() liefert ein festes Wort des Rahmens in dieser Sprache.
const RAHMEN = sprache.buch('rahmen.json');
const VORLAGEN = { de: vorlage, en: sprache.setzen(vorlage, 'html', RAHMEN).replace('<html lang="de">', '<html lang="en">') };
let SP = 'de';
const W = t => (SP === 'en' && RAHMEN[t]) || t;
// Vorspann für den Probebetrieb unter https://<konto>.github.io/<repo>/:
// dort liegt die Seite nicht an der Wurzel. Mit eigener Domain (Datei CNAME)
// ist BASIS leer. Der Workflow setzt die Variable, lokal bleibt sie leer.
const BASIS = (process.env.BASIS || '').replace(/\/$/, '');
function mitBasis(html) {
  if (!BASIS) return html;
  return html
    .replace(/(\s(?:href|src|content)=")\/(?!\/)/g, '$1' + BASIS + '/')
    .replace(/url\((['"]?)\/(?!\/)/g, 'url($1' + BASIS + '/')
    .replace(/(["'])\/bilder\//g, '$1' + BASIS + '/bilder/');
}

// Vorschau = jeder Bau mit eigenem Ausgabeordner (WebSpace). Der Bau für GitHub Pages
// setzt AUSGABE nicht -- nur dort fallen Entwürfe weg. Die Vorschau zeigt sie, mit Hinweis oben.
const VORSCHAU = !!process.env.AUSGABE && process.env.AUSGABE !== '_site';
// Fassungen (25.12.2026): eine Datei bekommt nur dann eine neue Adresse (?v=…), wenn sich ihr Inhalt geändert hat -- vorher
// lud jeder Besucher die Gestaltung nach jedem Veröffentlichen neu. Die Vorschau bleibt bei der Uhrzeit und ohne Bildkennung,
// damit der Editor nie eine Kennung in eine Seite speichert.
const kennung = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 8);
const BILDER = new Map();
function bildAdressen(text) {
  if (VORSCHAU) return text;
  return text.replace(/((?:\s(?:src|poster)=\\?["'])|url\((?:["']|&quot;|&#39;)?)(\/bilder\/[^"'()\\?#&\s]+)(?=["'\\)&])/g, (ganz, vor, adr) => {
    if (!BILDER.has(adr)) {
      const f = path.join(WURZEL, decodeURI(adr));
      BILDER.set(adr, fs.existsSync(f) && fs.statSync(f).isFile() ? kennung(fs.readFileSync(f)) : '');
    }
    return BILDER.get(adr) ? vor + adr + '?v=' + BILDER.get(adr) : ganz;
  });
}
const STIL = mitBasis(bildAdressen(fs.readFileSync(path.join(WURZEL, 'vorlage', 'stil.css'), 'utf8').replace(/\r\n/g, '\n')));
const stand = VORSCHAU ? Date.now().toString(36) : kennung(STIL);
// Kennung je Seite für vorlage/auffrischen.js. In stand.json steht jede Seite nur als Prüfsumme ihrer Adresse: „nur per
// Link“ erreichbare Seiten sollen dort nicht aufgelistet sein.
const FASSUNGEN = {};
const AUFFRISCHEN = VORSCHAU ? '' : '<script>' + fs.readFileSync(path.join(WURZEL, 'vorlage', 'auffrischen.js'), 'utf8').replace(/\r\n/g, '\n').replace("'/stand.json'", `'${BASIS}/stand.json'`) + '</script>';
function mitFassung(html, ort) {
  if (VORSCHAU) return html;
  const seite = kennung(ort);
  FASSUNGEN[seite] = kennung(html);
  return html.replace('<meta name="theme-color"', () => `<meta name="fassung" content="${seite}.${FASSUNGEN[seite]}">\n<meta name="theme-color"`);
}
const stufe = kopf => (kopf.sichtbarkeit === 'entwurf' || kopf.sichtbarkeit === 'link') ? kopf.sichtbarkeit : 'oeffentlich';
// Sprachen einer Seite: nur eine eindeutige Angabe schränkt ein, alles andere heißt beide
const sprachenVon = s => s.rel === 'index.html' ? ['de', 'en'] : sprache.sprachen(s.kopf);
const HINWEIS = {
  entwurf: 'Entwurf: diese Seite ist nicht veröffentlicht. Sichtbar machen in den Seiteneinstellungen.',
  link: 'Nur per Link: erreichbar, aber nicht im Menü, nicht in der Blogübersicht und nicht bei Google.',
};

// Library-Dienst (Konto, Kündigung): Adresse aus seiten.json "library" oder für die Vorschau aus der Umgebung.
// Im Repo bleibt sie leer, solange die Library nur im Tailnet läuft -- dessen Adresse gehört nicht in ein öffentliches Repo.
const LIB = (process.env.LIBRARY_URL || cfg.library || '').replace(/\/$/, '');
// Besucherstatistik (19.12.2026, vorlage/zaehler.js): nur im öffentlichen Bau -- eine Vorschau soll nie mitzählen.
const ZAEHLER = !VORSCHAU && LIB
  ? '<script>' + fs.readFileSync(path.join(WURZEL, 'vorlage', 'zaehler.js'), 'utf8').replace('__ZIEL__', LIB + '/z') + '</script>'
  : '';

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function alleDateien(dir, basis = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const rel = path.posix.join(basis, e.name);
    return e.isDirectory() ? alleDateien(path.join(dir, e.name), rel) : [rel];
  });
}

function lesen(rel) {
  const roh = fs.readFileSync(path.join(WURZEL, 'inhalt', rel), 'utf8');
  const m = roh.match(/^\s*<!--seite\s*([\s\S]*?)-->/);
  if (!m) throw new Error(`${rel}: Kopf <!--seite {...} --> fehlt`);
  let kopf;
  try { kopf = JSON.parse(m[1]); } catch (e) { throw new Error(`${rel}: Kopf ist kein gültiges JSON (${e.message})`); }
  if (!kopf.titel) throw new Error(`${rel}: "titel" fehlt im Kopf`);
  return { rel, kopf, inhalt: roh.slice(m[0].length).trim() };
}

// Adresse einer Seite, wie sie im Browser steht
function adresse(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'index.html'.length);
  return '/' + rel.replace(/\.html$/, '');
}

// Adressen, die nicht ins Menü gehören (Entwurf, nur per Link) -- im öffentlichen Bau.
let verborgen = new Set();
// Entwürfe gibt es im öffentlichen Bau gar nicht: ihre Fußlinks fallen dann weg (nur-per-Link-Seiten wie Impressum bleiben).
let verborgenFuss = new Set();
// Adressen, die es in der gerade gebauten Sprache nicht gibt (nur in der anderen)
let NUR_ANDERE = new Set();
function sichtbareNavigation(liste) {
  return liste.filter(p => !verborgen.has(p.href) && !NUR_ANDERE.has(p.href)).map(p => p.unter ? { ...p, unter: sichtbareNavigation(p.unter) } : p)
    .map(p => (p.unter && !p.unter.length) ? (({ unter, ...rest }) => rest)(p) : p);
}

function navigation(aktuell) {
  const punkt = (p, tief) => {
    const aktiv = p.href === aktuell ? ' aria-current="page"' : '';
    if (!p.unter) return `<li><a href="${p.href}"${aktiv}>${esc(W(p.text))}</a></li>`;
    return `<li><div class="eintrag"><a href="${p.href}"${aktiv}>${esc(W(p.text))}</a>` +
      `<button class="klapp" aria-expanded="false" aria-label="${esc(W(p.text))} ${W('aufklappen')}"></button></div>` +
      `<ul>${p.unter.map(u => punkt(u, tief + 1)).join('')}</ul></li>`;
  };
  return '    <ul>' + sichtbareNavigation(cfg.navigation).map(p => punkt(p, 0)).join('\n      ') + '</ul>';
}

function blogliste(artikel) {
  const liste = artikel
    .sort((a, b) => (a.kopf.blog.reihe ?? 999) - (b.kopf.blog.reihe ?? 999))
    .map((a, n) => `  <a class="blogeintrag${n === 0 ? ' aktuell' : ''}" href="${adresse(a.rel)}" data-kat="${esc(W(a.kopf.blog.kategorie || 'Inspiration'))}">
    ${a.kopf.blog.bild ? `<img src="${a.kopf.blog.bild}" alt="" loading="lazy">` : '<span></span>'}
    <div>${n === 0 ? '<span class="blog-aktuell">' + W('Aktuell') + '</span>' : ''}<small class="artikel-kat">${esc(W(a.kopf.blog.kategorie || 'Inspiration'))}</small><h2>${esc(a.kopf.titel)}</h2><p>${esc(a.kopf.blog.auszug || '')}</p></div>
  </a>`).join('\n');
  // Filter nach den drei Kategorien (19.12.2026): KI, Arbeit & Organisation, Performance -- in der Reihenfolge des Menüs
  const kats = ['KI', 'Arbeit & Organisation', 'Performance'].filter(k => artikel.some(x => x.kopf.blog.kategorie === k));
  const filter = kats.length > 1 ? `<div class="blog-filter" role="group" aria-label="${W('Nach Thema filtern')}"><button class="an" data-kat="">${W('Alle')}</button>${kats.map(k => `<button data-kat="${esc(W(k))}">${esc(W(k))}</button>`).join('')}</div>\n` : '';
  return `${filter}<div class="blogliste">\n${liste}\n</div>`;
}

// Kopfknöpfe rechts oben (Pillen wie „Join us“ / „Sign in“) und Fußspalten kommen aus seiten.json, damit sie im
// WebSpace über das Menü-Fenster änderbar bleiben. art: "blau" (Hauptknopf) oder leer (schwarz).
function aktionen() {
  const knoepfe = (cfg.aktionen || []).filter(a => a && a.text && a.href)
    .map((a, n) => `<a class="pille${a.art === 'blau' ? ' blau' : ''}${n > 0 ? ' nur-breit' : ''}" href="${esc(a.href)}">${esc(W(a.text))}</a>`).join('');
  // Anmelden als schlichter Textlink (Veiko, 18.12.: oben darf nichts dominant hervorstechen). Seit 22.12.2026 immer sichtbar
  // (Veiko): am Firmennotebook erreichte die Abfrage der Library den Dienst nicht, und das Symbol fehlte ganz.
  // data-vorschau sagt dem Skript, dass es nichts abfragen darf (abgeschottete Vorschau).
  const konto = LIB ? `<a class="konto-link" href="${esc(LIB)}/konto?sprache=${SP}" data-pruefen="${esc(LIB)}/status"${VORSCHAU ? ' data-vorschau' : ''} aria-label="${W('Anmelden')}" title="${W('Anmelden')}"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="5.4" r="5.4"/><path d="M0 22c0-6.2 4.6-9.6 11-9.6s11 3.4 11 9.6z"/></svg></a>` : '';
  // Sprachwahl (25.12.2026, Veiko): DE und EN stehen immer beide da, die gewählte fett. Die andere führt auf dieselbe Seite dort.
  const sprachen = [['de', 'DE', 'Diese Seite auf Deutsch'], ['en', 'EN', 'This page in English']].map(([s, kurz, sagt]) => s === SP
    ? `<span lang="${s}" aria-current="true">${kurz}</span>`
    : `<a href="{{wechsel}}" hreflang="${s}" lang="${s}" aria-label="${sagt}">${kurz}</a>`).join('');
  return knoepfe + `<div class="sprachwahl">${sprachen}</div>` + konto;
}
function fuss() {
  // Eine Zeile (19.12.2026, Veiko: „viel zu hoch … nebeneinander unten“): die Links aller Fußspalten hintereinander, ohne Überschriften
  return (cfg.fuss || []).flatMap(sp => (sp.links || []).filter(l => !verborgenFuss.has(l.href))).map(l =>
    `<a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener"' : ''}>${esc(W(l.text))}</a>`).join('')
    // Newsletter (19.12.2026): nur, wenn die Library antwortet (data-lib-offen, siehe seite.html) -- vorher führte er ins Leere.
    // Library führt seit 26.12.2026 auf die eigene Seite /library/ -- sie sagt vor der Anmeldung, was es dort gibt.
    + (verborgenFuss.has('/library/') ? '' : '<a href="/library/">Library</a>')
    + (LIB ? `<a href="${esc(LIB)}/newsletter?sprache=${SP}" data-lib-offen${VORSCHAU ? '' : ' hidden'}>Newsletter</a>` : '');
}

// Spotlight auf der Startseite: <!--blogauswahl 5--> setzt die neuesten Beiträge ein (Reihenfolge wie in der
// Blogübersicht). Der erste erscheint als blaue Karte, die ersten beiden groß -- wie „Spotlight“ bei weforum.org.
function blogauswahl(artikel, anzahl, schlicht) {
  const liste = [...artikel].sort((a, b) => (a.kopf.blog.reihe ?? 999) - (b.kopf.blog.reihe ?? 999)).slice(0, anzahl);
  return '<div class="spot">' + liste.map((a, n) => {
    const b = a.kopf.blog, gross = !schlicht && n < 2, kat = esc(W(b.kategorie || 'Inspiration'));
    const bild = b.bild ? `<img src="${esc(b.bild)}" alt="" loading="lazy">` : '';
    if (n === 0 && !schlicht) return `<a class="gross blau-karte" href="${adresse(a.rel)}"><div class="spot-bild">${bild}<b>${esc(a.kopf.titel)}</b></div><small>${kat}</small><strong>${esc(b.auszug || '').slice(0, 140)}${(b.auszug || '').length > 140 ? ' …' : ''}</strong></a>`;
    return `<a${gross ? ' class="gross"' : ''} href="${adresse(a.rel)}"><div class="spot-bild">${bild}</div><small>${kat}</small><strong>${esc(a.kopf.titel)}</strong></a>`;
  }).join('') + '</div>';
}

// Inspiration als Wischleiste (20.12.2026, Veiko: „immer die neuesten zuerst, alle eine einheitliche Größe, und so eine
// Laufleiste, dass man rüberwischen kann“): <!--blogband--> setzt ALLE Beiträge in der Reihenfolge der Blogübersicht
// in ein Kartenband (dieselben Pfeile und dasselbe Wischen wie die Themenkarten oben). Jede Karte gleich groß: Bild,
// Kategorie, Titel, zwei Zeilen Auszug -- der Titel steht nie im Bild, weil manche Beitragsbilder selbst Schrift tragen.
function blogband(artikel) {
  const liste = [...artikel].sort((a, b) => (a.kopf.blog.reihe ?? 999) - (b.kopf.blog.reihe ?? 999));
  return '<div class="kartenband blogleiste">' + liste.map(a => {
    const b = a.kopf.blog, bild = b.bild ? `<img src="${esc(b.bild)}" alt="" loading="lazy">` : '';
    return `<a class="blogkarte" href="${adresse(a.rel)}"><div class="blogkarte-bild">${bild}</div><small>${esc(W(b.kategorie || 'Inspiration'))}</small>` +
      `<strong>${esc(a.kopf.titel)}</strong><p>${esc(b.auszug || '')}</p></a>`;
  }).join('') + '</div>';
}

// Farbe der Textfläche neben Bild oder Video (19.12.2026): gemessen vom WebSpace beim Bau (daten/flaechenfarben.json,
// webspace.flaechenfarben_schreiben), hier fest in die Seite geschrieben -- so stimmt sie auch dort, wo der Browser
// keine Pixel lesen darf (abgeschottete Vorschau). Blöcke mit eigenem data-farbe bleiben unberührt.
let FLAECHEN = {};
try { FLAECHEN = JSON.parse(fs.readFileSync(path.join(WURZEL, 'daten', 'flaechenfarben.json'), 'utf8')); } catch (e) { FLAECHEN = {}; }
function flaechenSetzen(html) {
  return html.replace(/<(article)\s+class="folie"(?![^>]*data-farbe)([^>]*)>([\s\S]*?)<\/article>|<(a)\s+class="thema-buehne"(?![^>]*data-farbe)([^>]*)>([\s\S]*?)<\/a>/g,
    (ganz, a1, r1, i1, a2, r2, i2) => {
      const art = a1 || a2, rest = a1 ? r1 : r2, innen = a1 ? i1 : i2, klasse = a1 ? 'folie' : 'thema-buehne';
      const q = innen.match(/<video[^>]*\ssrc="(\/[^"]+)"/) || innen.match(/<img[^>]*\ssrc="(\/[^"]+)"/);
      const t = q && FLAECHEN[art + '|' + q[1]];
      if (!t || !/^hsl\([\d. %]+\)$/.test(t.farbe)) return ganz;
      return `<${art} class="${klasse}${t.hell ? ' flaeche-hell' : ''}" data-gemessen style="--flaechenfarbe:${t.farbe}"${rest}>${innen}</${art}>`;
    });
}

// Neue Seiten erscheinen überall, wo ihr Bereich aufgereiht ist (24.12.2026). Eine Reihe von Bildkarten (kartenband oder
// kachelraster), die mindestens drei Seiten desselben Bereichs zeigt, bekommt fehlende öffentliche Seiten dieses Bereichs am
// Ende dazu -- außer der Seite selbst. Bereich = gleicher Ordner unter inhalt/. Eine Karte von Hand geht immer vor.
// Bild der Karte: "bild" im Kopf, sonst das erste Bild der Seite. "karte": false im Kopf nimmt eine Seite davon aus.
let BEREICHSSEITEN = [];
function kartenErgaenzen(html, rel) {
  return html.replace(/(<div class="(?:kartenband|kachelraster)">)([\s\S]*?)(<\/div>)/g, (ganz, auf, innen, zu) => {
    const drin = new Set([...innen.matchAll(/<a class="bildkarte" href="([^"#?]+)/g)].map(m => m[1]));
    const zahl = {};
    BEREICHSSEITEN.forEach(s => { if (drin.has(adresse(s.rel))) { const o = path.posix.dirname(s.rel); zahl[o] = (zahl[o] || 0) + 1; } });
    const bereich = Object.keys(zahl).find(o => zahl[o] >= 3);
    if (!bereich) return ganz;
    const neu = BEREICHSSEITEN.filter(s => path.posix.dirname(s.rel) === bereich && s.rel !== rel && !drin.has(adresse(s.rel))).map(s => {
      const bild = s.kopf.bild || (s.inhalt.match(/\/bilder\/[\w./-]+\.(?:jpe?g|png|webp)/i) || [])[0];
      const gruppe = cfg.navigation.find(p => p.href === '/' + bereich + '/');
      return `<a class="bildkarte" href="${adresse(s.rel)}">${bild ? `<img src="${esc(bild)}" alt="" loading="lazy">` : ''}<span><small>${esc(W(gruppe ? gruppe.text : 'Aktuell'))}</small>${esc(s.kopf.titel)}</span></a>`;
    });
    return neu.length ? auf + innen.trimEnd() + '\n    ' + neu.join('\n    ') + '\n  ' + zu : ganz;
  });
}

function seiteBauen(s, artikel) {
  let inhalt = s.inhalt.replace(/[ \t]*<article class="folie"[^>]*\sdata-sprachen="(de|en)"[^>]*>[\s\S]*?<\/article>[ \t]*\n*/g, (ganz, nur) => nur === SP ? ganz : '');
  // Karten von Hand auf Seiten, die es in dieser Sprache nicht gibt
  if (NUR_ANDERE.size) inhalt = inhalt.replace(/[ \t]*<a class="bildkarte" href="([^"#?]+)[^>]*>[\s\S]*?<\/a>[ \t]*\n?/g, (ganz, ziel) => NUR_ANDERE.has(ziel) ? '' : ganz);
  inhalt = kartenErgaenzen(flaechenSetzen(inhalt), s.rel);
  if (s.kopf.blog && s.kopf.blog.kopfbild && s.kopf.blog.bild) {
    // Bildkopf (03.11.2026, Veiko: "das Bild sollte auch im Blogbeitrag ganz oben mit dem Titel enthalten sein"):
    // das Titelbild über die volle Breite, darauf Rücksprung und Titel. Nur mit "kopfbild": true im Kopf -- die
    // bestehenden Beiträge tragen ihr Bild im Text und behalten ihren schlichten Kopf.
    inhalt = `<section class="band blogband" style="--h:480px"><div class="band-bild" style="background-image:url('${esc(s.kopf.blog.bild)}')"></div>` +
      `<div class="band-innen"><a class="blogzurueck" href="/inspiration-blog/">← ${W('Alle Beiträge')}</a><h1>${esc(s.kopf.titel)}</h1></div></section>\n` + inhalt;
  } else if (s.kopf.blog) {
    // Artikelkopf wie bei weforum.org (19.12.2026): Rücksprung, Kategorie, großer Titel -- darunter der Text in Lesebreite
    inhalt = `<div class="blogkopf"><a href="/inspiration-blog/">← ${W('Inspiration')}</a><p class="artikel-kat">${esc(W(s.kopf.blog.kategorie || 'Inspiration'))}</p><h1>${esc(s.kopf.titel)}</h1></div>\n` + inhalt;
  }
  if (s.kopf.blog) {
    // Am Ende jedes Beitrags: drei weitere Beiträge (ohne diesen), damit man im Lesen bleibt
    const andere = artikel.filter(a => a.rel !== s.rel);
    if (andere.length) inhalt += `\n<section class="abschnitt artikel-mehr"><div class="abschnitt-kopf"><div><h2>${W('Mehr Inspiration')}</h2></div><a class="mehr" href="/inspiration-blog/">${W('Alle Beiträge')}</a></div>${blogauswahl(andere, 3, true)}</section>`;
    inhalt = `<article class="artikel">${inhalt}</article>`;
  }
  inhalt = inhalt.replace(/<!--blogband-->/g, () => blogband(artikel));
  inhalt = inhalt.replace(/<!--blogauswahl(?: (\d+))?-->/g, (m, n) => blogauswahl(artikel, Number(n) || 5));
  if (inhalt.includes('<!--blogliste-->')) inhalt = inhalt.replace('<!--blogliste-->', blogliste(artikel));
  // Interaktive Bausteine liegen in bausteine/<name>.html; in der Seite steht nur
  // <!--baustein name-->. So bleibt die Seite für den Editor und für den Assistenten kurz.
  inhalt = inhalt.replace(/<!--baustein ([a-z0-9-]+)-->/g, (m, name) => {
    const f = path.join(WURZEL, 'bausteine', name + '.html');
    if (!fs.existsSync(f)) throw new Error(`${s.rel}: Baustein "${name}" fehlt (bausteine/${name}.html)`);
    const roh = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
    const fertig = SP === 'en' ? sprache.setzen(roh, 'html', sprache.buch(`bausteine/${name}.json`)).replace(/' %(?=['<)])/g, "'%") : roh;
    // Englisch schreibt Prozent ohne Leerzeichen (4.8%); die Skripte der Bausteine setzen sonst das deutsche ' %'.
    return `<div class="baustein">\n${fertig.replace(/\n$/, '')}\n</div>`;
  });
  // ASI-Daten direkt in die Seite (nur wo sie gebraucht werden): die abgeschottete Vorschau im WebSpace darf keine
  // Datei nachladen, und auf GitHub Pages wird ohnehin bei jeder neuen daten/asi.json neu gebaut.
  if (/data-asi=|class="asi-baum"/.test(inhalt)) {
    const f = path.join(WURZEL, 'daten', 'asi.json');
    if (fs.existsSync(f)) {
      let roh = fs.readFileSync(f, 'utf8').trim();
      if (SP === 'en') roh = JSON.stringify(sprache.setzen(JSON.parse(roh), 'daten', sprache.buch('asi.json')));
      inhalt = `<script>window.ASI_ROH=${roh.replace(/</g, '\\u003c')};</script>\n` + inhalt;
    }
  }
  // Links in die Library tragen die Sprache der Seite: der Dienst merkt sie sich und antwortet auf Deutsch oder Englisch
  inhalt = inhalt.replace(/((?:href|action)="\{\{library\}\}\/[a-z0-9\/-]*)"/g, `$1?sprache=${SP}"`).replace(/\{\{library\}\}/g, esc(LIB));
  const st = stufe(s.kopf);
  if (VORSCHAU && st !== 'oeffentlich') {
    inhalt = vorschauHinweis(HINWEIS[st]) + inhalt;
  }
  const hat = sprachenVon(s), wechselDa = hat.includes(SP === 'en' ? 'de' : 'en');
  if (VORSCHAU && !hat.includes(SP)) inhalt = vorschauHinweis(SP === 'en' ? 'Diese Seite gibt es nur auf Deutsch. Die englische Fassung wird nicht veröffentlicht.' : 'Diese Seite gibt es nur auf Englisch. Die deutsche Fassung wird nicht veröffentlicht.') + inhalt;
  if (SP === 'en' && RECHTLICH.has(s.rel)) {
    const satz = '<p class="sprach-hinweis">This English version is provided for convenience. The German version is legally binding.</p>';
    inhalt = /<div class="fliess[^>]*>/.test(inhalt) ? inhalt.replace(/<div class="fliess[^>]*>/, m => m + '\n' + satz) : satz + inhalt;
  }
  const url = adresse(s.rel);
  const urlHier = (SP === 'en' ? '/en' : '') + url;
  const sprachen = s.rel === '404.html' ? '' : hat.map(x => `\n<link rel="alternate" hreflang="${x}" href="${cfg.domain}${x === 'en' ? '/en' : ''}${url}">`).join('') + `\n<link rel="alternate" hreflang="x-default" href="${cfg.domain}${hat.includes('de') ? '' : '/en'}${url}">\n<meta property="og:locale" content="${SP === 'en' ? 'en_GB' : 'de_DE'}">`;
  const bild = s.kopf.bild || (s.kopf.blog && s.kopf.blog.bild);
  const werte = {
    titel: esc(s.kopf.titel),
    titel_voll: esc(s.rel === 'index.html' ? s.kopf.titel : `${s.kopf.titel} | ${cfg.name}`),
    beschreibung: esc(s.kopf.beschreibung || ''),
    kanonisch: cfg.domain + urlHier,
    og_bild: (bild ? `<meta property="og:image" content="${cfg.domain}${bild}">` : '')
      + (st !== 'oeffentlich' ? '\n<meta name="robots" content="noindex, nofollow">' : '') + sprachen,
    navigation: navigation(url),
    aktionen: wechselDa ? aktionen() : aktionen().replace('Diese Seite auf Deutsch', 'Website auf Deutsch').replace('This page in English', 'Website in English'),
    fuss: fuss(),
    fuss_text: esc(W(cfg.fuss_text || '')),
    inhalt,
    mail: cfg.mail,
    name: esc(cfg.name),
    jahr: new Date().getFullYear(),
    stand,
    zaehler: ZAEHLER,
    auffrischen: AUFFRISCHEN,
  };
  const html = VORLAGEN[SP].replace(/\{\{(\w+)\}\}/g, (_, k) => (k in werte ? werte[k] : `{{${k}}}`));
  const hier = sprachLinks(html);
  // Gibt es die Seite in der anderen Sprache nicht, führt der Wechsel dort auf die Übersicht statt ins Leere
  const dort = s.kopf.blog ? '/inspiration-blog/' : '/';
  if (!wechselDa) return hier.replace(/\{\{wechsel\}\}/g, SP === 'en' ? dort : '/en' + dort);
  return hier.replace(/\{\{wechsel\}\}/g, s.rel.startsWith('_') || s.rel === '404.html' ? (SP === 'en' ? '/' : '/en/') : (SP === 'en' ? url : '/en' + url));
}

// Rechtstexte: die englische Fassung trägt oben einen Satz dazu, welche gilt.
const RECHTLICH = new Set(['agb.html', 'widerruf.html', 'datenschutz.html', 'impressum.html', 'abo-kuendigen.html']);
// Interne Links der englischen Seiten (auch in Skripten) zeigen auf die englische Fassung; Bilder, Schrift und Daten bleiben gemeinsam.
// Gibt es ein Ziel nur in der anderen Sprache, führt der Link dorthin.
let ADRESSEN = new Set();
function sprachLinks(html) {
  if (!ADRESSEN.size) return html;
  return html.replace(/(\shref=\\?["'])(\/[^"'\\#?]*)(?=[#?"'\\])/g, (g, vor, ziel) => (ADRESSEN.has(ziel) || ADRESSEN.has(ziel + '/') ? vor + '/en' + ziel : g));
}
function vorschauHinweis(text) {
  return `<div style="position:sticky;top:0;z-index:50;background:#7a4b00;color:#fff;font:600 14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">${text}</div>\n`;
}
// Eine Seite in Englisch: gleiche Datei, Texte aus dem Wörterbuch der Seite
function aufEnglisch(s) {
  const b = sprache.buch('seiten/' + s.rel.replace(/\.html$/, '.json')), t = x => (x && b[x]) || x;
  const kopf = { ...s.kopf, titel: t(s.kopf.titel), beschreibung: t(s.kopf.beschreibung) };
  if (kopf.blog) kopf.blog = { ...kopf.blog, auszug: t(kopf.blog.auszug) };
  return { rel: s.rel, kopf, inhalt: sprache.setzen(s.inhalt, 'html', b) };
}

function kopieren(von, nach) {
  if (!fs.existsSync(von)) return;
  fs.cpSync(von, nach, { recursive: true });
}

// --- los ---
fs.rmSync(AUS, { recursive: true, force: true });
fs.mkdirSync(AUS, { recursive: true });
const alle = alleDateien(path.join(WURZEL, 'inhalt')).filter(f => f.endsWith('.html')).map(lesen);
// Öffentlicher Bau: Entwürfe gibt es gar nicht; "nur per Link" wird gebaut, aber nirgends verlinkt.
// Die Startseite ist immer öffentlich -- eine Website ohne Startseite wäre keine.
const seiten = VORSCHAU ? alle : alle.filter(s => s.rel === 'index.html' || stufe(s.kopf) !== 'entwurf');
if (!VORSCHAU) verborgenFuss = new Set(alle.filter(s => stufe(s.kopf) === 'entwurf').map(s => adresse(s.rel)));
if (!VORSCHAU) verborgen = new Set(alle.filter(s => s.rel !== 'index.html' && stufe(s.kopf) !== 'oeffentlich').map(s => adresse(s.rel)));
const oeffentlich = seiten.filter(s => s.rel === 'index.html' || stufe(s.kopf) === 'oeffentlich');
const artikel = (VORSCHAU ? seiten : oeffentlich).filter(s => s.kopf.blog);

const englisch = seiten.map(aufEnglisch);
const artikelEn = englisch.filter((s, n) => artikel.includes(seiten[n]));
const inSprache = (liste, sp) => liste.filter(s => sprachenVon(s).includes(sp));
// Menü, Übersichten und Links für eine Sprache einstellen. ADRESSEN: Ziele, deren Links unter /en liegen.
function spracheWaehlen(sp) {
  SP = sp;
  NUR_ANDERE = new Set(seiten.filter(s => !sprachenVon(s).includes(sp)).map(s => adresse(s.rel)));
  ADRESSEN = new Set(seiten.filter(s => sp === 'en' ? sprachenVon(s).includes('en') : !sprachenVon(s).includes('de')).map(s => adresse(s.rel)));
}
for (const [sp, alleSeiten, alleArtikel] of [['de', seiten, artikel], ['en', englisch, artikelEn]]) {
  spracheWaehlen(sp);
  const liste = VORSCHAU ? alleSeiten : inSprache(alleSeiten, sp), art = inSprache(alleArtikel, sp);
  BEREICHSSEITEN = inSprache(liste, sp).filter(s => s.rel.includes('/') && !s.rel.endsWith('/index.html') && !s.kopf.blog && s.kopf.karte !== false && stufe(s.kopf) === 'oeffentlich');
  for (const s of liste) {
    const ziel = path.join(AUS, sp === 'en' ? 'en' : '', s.rel);
    fs.mkdirSync(path.dirname(ziel), { recursive: true });
    fs.writeFileSync(ziel, mitFassung(mitBasis(bildAdressen(seiteBauen(s, art))), sp + '/' + s.rel));
  }
}
spracheWaehlen('de');
kopieren(path.join(WURZEL, 'bilder'), path.join(AUS, 'bilder'));
kopieren(path.join(WURZEL, 'schrift'), path.join(AUS, 'schrift'));
// daten/: kleine Dateien, die Bausteine zur Laufzeit lesen (z. B. daten/asi.json für den ASI-Baum, nachts erneuert)
kopieren(path.join(WURZEL, 'daten'), path.join(AUS, 'daten'));
fs.writeFileSync(path.join(AUS, 'stil.css'), STIL);
if (!VORSCHAU) fs.writeFileSync(path.join(AUS, 'stand.json'), JSON.stringify(FASSUNGEN));
if (fs.existsSync(path.join(WURZEL, 'CNAME'))) fs.copyFileSync(path.join(WURZEL, 'CNAME'), path.join(AUS, 'CNAME'));
fs.writeFileSync(path.join(AUS, '.nojekyll'), '');

// Sitemap und robots.txt
const urls = oeffentlich.flatMap(s => sprachenVon(s).map(x => `  <url><loc>${cfg.domain}${x === 'en' ? '/en' : ''}${adresse(s.rel)}</loc></url>`)).join('\n');
fs.writeFileSync(path.join(AUS, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.writeFileSync(path.join(AUS, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cfg.domain}/sitemap.xml\n`);

// Leerer Seitenrahmen für den Editor im WebSpace: Kopf, Menü, Fuß und Gestaltung
// wie auf der echten Seite, an Stelle des Inhalts die Marke <!--EDITOR-->.
if (process.env.EDITOR_RAHMEN) {
  fs.writeFileSync(path.join(AUS, '_editor.html'), mitBasis(seiteBauen({ rel: '_editor.html', kopf: { titel: 'Editor' }, inhalt: '<!--EDITOR-->' }, artikel)));
  spracheWaehlen('en');
  fs.writeFileSync(path.join(AUS, '_editor.en.html'), mitBasis(seiteBauen({ rel: '_editor.html', kopf: { titel: 'Editor' }, inhalt: '<!--EDITOR-->' }, artikelEn)));
  spracheWaehlen('de');
}

// 404-Seite
fs.writeFileSync(path.join(AUS, '404.html'), mitBasis(seiteBauen({ rel: '404.html', kopf: { titel: 'Seite nicht gefunden' },
  inhalt: '<div class="fliess"><h1>Seite nicht gefunden</h1><p>Diese Seite gibt es nicht (mehr). <a href="/">Zur Startseite</a></p><p lang="en">This page does not exist (any more). <a href="/en/">Go to the home page</a></p></div>' }, artikel)));

// Wortwahl (19.12.2026, Vorgabe: ein bestimmtes Wort darf auf der Website nirgends stehen): jede ausgelieferte
// Textdatei wird durchsucht, auch Kommentare im Quelltext. Im öffentlichen Bau bricht ein Fund ab -- dann
// veröffentlicht GitHub nichts und die bisherige Seite bleibt stehen. Die Vorschau warnt nur. Der WebSpace ersetzt das
// Wort schon beim Speichern; diese Prüfung fängt ab, was an ihm vorbei ins Repo kommt.
{
  const WORT = /c[o]ckpit/i;
  const funde = [];
  const durch = (ordner) => {
    for (const e of fs.readdirSync(ordner, { withFileTypes: true })) {
      const p = path.join(ordner, e.name);
      if (e.isDirectory()) durch(p);
      else if (/\.(html|json|css|js|txt|xml|svg)$/i.test(e.name)) {
        const t = fs.readFileSync(p, 'utf8');
        const m = t.match(WORT);
        if (m) funde.push(path.relative(AUS, p).replace(/\\/g, '/') + ': …' + t.slice(Math.max(0, m.index - 40), m.index + 47).replace(/\s+/g, ' ') + '…');
      }
    }
  };
  durch(AUS);
  if (funde.length) {
    console.error('Ein gesperrtes Wort steht in ' + funde.length + ' ausgelieferten Datei(en):\n  ' + funde.slice(0, 20).join('\n  '));
    if (!VORSCHAU) { console.error('Abgebrochen: so wird nicht veröffentlicht.'); process.exit(1); }
  }
}

const luecken = sprache.offen().filter(q => q.fehlt.length);
if (luecken.length) console.log('Englisch: ' + luecken.reduce((n, q) => n + q.fehlt.length, 0) + ' Textstücke noch nicht übersetzt (dort steht der deutsche Text): ' + luecken.slice(0, 8).map(q => q.name + ' (' + q.fehlt.length + ')').join(', ') + (luecken.length > 8 ? ' …' : ''));
const nichtOeff = alle.length - oeffentlich.length;
console.log(`${seiten.length} Seiten gebaut (${artikel.length} Blogartikel)` + (nichtOeff ? `, ${nichtOeff} nicht öffentlich` + (VORSCHAU ? ' (in der Vorschau mit Hinweis)' : '') : '') + ` -> ${path.basename(AUS)}/`);
