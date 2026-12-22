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
// Die Datei inhalt/x/y.html wird zu _site/x/y.html; GitHub Pages liefert sie
// auch unter /x/y (ohne Endung) aus, so bleiben die alten Adressen gültig.
const fs = require('fs');
const path = require('path');

const WURZEL = __dirname;
// AUSGABE: eigener Ordner für die Vorschau im WebSpace, damit sie
// nicht mit einem Bau für die Veröffentlichung kollidiert.
const AUS = path.join(WURZEL, process.env.AUSGABE || '_site');
const cfg = JSON.parse(fs.readFileSync(path.join(WURZEL, 'seiten.json'), 'utf8'));
const vorlage = fs.readFileSync(path.join(WURZEL, 'vorlage', 'seite.html'), 'utf8');
const stand = Date.now().toString(36);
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
const stufe = kopf => (kopf.sichtbarkeit === 'entwurf' || kopf.sichtbarkeit === 'link') ? kopf.sichtbarkeit : 'oeffentlich';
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
function sichtbareNavigation(liste) {
  return liste.filter(p => !verborgen.has(p.href)).map(p => p.unter ? { ...p, unter: sichtbareNavigation(p.unter) } : p)
    .map(p => (p.unter && !p.unter.length) ? (({ unter, ...rest }) => rest)(p) : p);
}

function navigation(aktuell) {
  const punkt = (p, tief) => {
    const aktiv = p.href === aktuell ? ' aria-current="page"' : '';
    if (!p.unter) return `<li><a href="${p.href}"${aktiv}>${esc(p.text)}</a></li>`;
    return `<li><div class="eintrag"><a href="${p.href}"${aktiv}>${esc(p.text)}</a>` +
      `<button class="klapp" aria-expanded="false" aria-label="${esc(p.text)} aufklappen"></button></div>` +
      `<ul>${p.unter.map(u => punkt(u, tief + 1)).join('')}</ul></li>`;
  };
  return '    <ul>' + sichtbareNavigation(cfg.navigation).map(p => punkt(p, 0)).join('\n      ') + '</ul>';
}

function blogliste(artikel) {
  const liste = artikel
    .sort((a, b) => (a.kopf.blog.reihe ?? 999) - (b.kopf.blog.reihe ?? 999))
    .map((a, n) => `  <a class="blogeintrag${n === 0 ? ' aktuell' : ''}" href="${adresse(a.rel)}" data-kat="${esc(a.kopf.blog.kategorie || 'Inspiration')}">
    ${a.kopf.blog.bild ? `<img src="${a.kopf.blog.bild}" alt="" loading="lazy">` : '<span></span>'}
    <div>${n === 0 ? '<span class="blog-aktuell">Aktuell</span>' : ''}<small class="artikel-kat">${esc(a.kopf.blog.kategorie || 'Inspiration')}</small><h2>${esc(a.kopf.titel)}</h2><p>${esc(a.kopf.blog.auszug || '')}</p></div>
  </a>`).join('\n');
  // Filter nach den drei Kategorien (19.12.2026): KI, Arbeit & Organisation, Performance -- in der Reihenfolge des Menüs
  const kats = ['KI', 'Arbeit & Organisation', 'Performance'].filter(k => artikel.some(x => x.kopf.blog.kategorie === k));
  const filter = kats.length > 1 ? `<div class="blog-filter" role="group" aria-label="Nach Thema filtern"><button class="an" data-kat="">Alle</button>${kats.map(k => `<button data-kat="${esc(k)}">${esc(k)}</button>`).join('')}</div>\n` : '';
  return `${filter}<div class="blogliste">\n${liste}\n</div>`;
}

// Kopfknöpfe rechts oben (Pillen wie „Join us“ / „Sign in“) und Fußspalten kommen aus seiten.json, damit sie im
// WebSpace über das Menü-Fenster änderbar bleiben. art: "blau" (Hauptknopf) oder leer (schwarz).
function aktionen() {
  const knoepfe = (cfg.aktionen || []).filter(a => a && a.text && a.href)
    .map((a, n) => `<a class="pille${a.art === 'blau' ? ' blau' : ''}${n > 0 ? ' nur-breit' : ''}" href="${esc(a.href)}">${esc(a.text)}</a>`).join('');
  // Anmelden als schlichter Textlink (Veiko, 18.12.: oben darf nichts dominant hervorstechen). Seit 22.12.2026 immer sichtbar
  // (Veiko): am Firmennotebook erreichte die Abfrage der Library den Dienst nicht, und das Symbol fehlte ganz.
  // data-vorschau sagt dem Skript, dass es nichts abfragen darf (abgeschottete Vorschau).
  const konto = LIB ? `<a class="konto-link" href="${esc(LIB)}/konto" data-pruefen="${esc(LIB)}/status"${VORSCHAU ? ' data-vorschau' : ''} aria-label="Anmelden" title="Anmelden"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0"/></svg></a>` : '';
  return knoepfe + konto;
}
function fuss() {
  // Eine Zeile (19.12.2026, Veiko: „viel zu hoch … nebeneinander unten“): die Links aller Fußspalten hintereinander, ohne Überschriften
  return (cfg.fuss || []).flatMap(sp => (sp.links || []).filter(l => !verborgenFuss.has(l.href))).map(l =>
    `<a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener"' : ''}>${esc(l.text)}</a>`).join('')
    // Newsletter (19.12.2026): nur, wenn die Library antwortet (data-lib-offen, siehe seite.html) -- vorher führte er ins Leere.
    + (LIB ? `<a href="${esc(LIB)}/" data-lib-offen${VORSCHAU ? '' : ' hidden'}>Library</a><a href="${esc(LIB)}/newsletter" data-lib-offen${VORSCHAU ? '' : ' hidden'}>Newsletter</a>` : '');
}

// Spotlight auf der Startseite: <!--blogauswahl 5--> setzt die neuesten Beiträge ein (Reihenfolge wie in der
// Blogübersicht). Der erste erscheint als blaue Karte, die ersten beiden groß -- wie „Spotlight“ bei weforum.org.
function blogauswahl(artikel, anzahl, schlicht) {
  const liste = [...artikel].sort((a, b) => (a.kopf.blog.reihe ?? 999) - (b.kopf.blog.reihe ?? 999)).slice(0, anzahl);
  return '<div class="spot">' + liste.map((a, n) => {
    const b = a.kopf.blog, gross = !schlicht && n < 2, kat = esc(b.kategorie || 'Inspiration');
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
    return `<a class="blogkarte" href="${adresse(a.rel)}"><div class="blogkarte-bild">${bild}</div><small>${esc(b.kategorie || 'Inspiration')}</small>` +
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

function seiteBauen(s, artikel) {
  let inhalt = flaechenSetzen(s.inhalt);
  if (s.kopf.blog && s.kopf.blog.kopfbild && s.kopf.blog.bild) {
    // Bildkopf (03.11.2026, Veiko: "das Bild sollte auch im Blogbeitrag ganz oben mit dem Titel enthalten sein"):
    // das Titelbild über die volle Breite, darauf Rücksprung und Titel. Nur mit "kopfbild": true im Kopf -- die
    // bestehenden Beiträge tragen ihr Bild im Text und behalten ihren schlichten Kopf.
    inhalt = `<section class="band blogband" style="--h:480px"><div class="band-bild" style="background-image:url('${esc(s.kopf.blog.bild)}')"></div>` +
      `<div class="band-innen"><a class="blogzurueck" href="/inspiration-blog/">← Alle Beiträge</a><h1>${esc(s.kopf.titel)}</h1></div></section>\n` + inhalt;
  } else if (s.kopf.blog) {
    // Artikelkopf wie bei weforum.org (19.12.2026): Rücksprung, Kategorie, großer Titel -- darunter der Text in Lesebreite
    inhalt = `<div class="blogkopf"><a href="/inspiration-blog/">← Inspiration</a><p class="artikel-kat">${esc(s.kopf.blog.kategorie || 'Inspiration')}</p><h1>${esc(s.kopf.titel)}</h1></div>\n` + inhalt;
  }
  if (s.kopf.blog) {
    // Am Ende jedes Beitrags: drei weitere Beiträge (ohne diesen), damit man im Lesen bleibt
    const andere = artikel.filter(a => a.rel !== s.rel);
    if (andere.length) inhalt += `\n<section class="abschnitt artikel-mehr"><div class="abschnitt-kopf"><div><h2>Mehr Inspiration</h2></div><a class="mehr" href="/inspiration-blog/">Alle Beiträge</a></div>${blogauswahl(andere, 3, true)}</section>`;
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
    return `<div class="baustein">\n${fs.readFileSync(f, 'utf8').replace(/\n$/, '')}\n</div>`;
  });
  // ASI-Daten direkt in die Seite (nur wo sie gebraucht werden): die abgeschottete Vorschau im WebSpace darf keine
  // Datei nachladen, und auf GitHub Pages wird ohnehin bei jeder neuen daten/asi.json neu gebaut.
  if (/data-asi=|class="asi-baum"/.test(inhalt)) {
    const f = path.join(WURZEL, 'daten', 'asi.json');
    if (fs.existsSync(f)) inhalt = `<script>window.ASI_ROH=${fs.readFileSync(f, 'utf8').trim().replace(/</g, '\\u003c')};</script>\n` + inhalt;
  }
  inhalt = inhalt.replace(/\{\{library\}\}/g, esc(LIB));
  const st = stufe(s.kopf);
  if (VORSCHAU && st !== 'oeffentlich') {
    inhalt = `<div style="position:sticky;top:0;z-index:50;background:#7a4b00;color:#fff;font:600 14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">${HINWEIS[st]}</div>\n` + inhalt;
  }
  const url = adresse(s.rel);
  const bild = s.kopf.bild || (s.kopf.blog && s.kopf.blog.bild);
  const werte = {
    titel: esc(s.kopf.titel),
    titel_voll: esc(s.rel === 'index.html' ? s.kopf.titel : `${s.kopf.titel} | ${cfg.name}`),
    beschreibung: esc(s.kopf.beschreibung || ''),
    kanonisch: cfg.domain + url,
    og_bild: (bild ? `<meta property="og:image" content="${cfg.domain}${bild}">` : '')
      + (st !== 'oeffentlich' ? '\n<meta name="robots" content="noindex, nofollow">' : ''),
    navigation: navigation(url),
    aktionen: aktionen(),
    fuss: fuss(),
    fuss_text: esc(cfg.fuss_text || ''),
    inhalt,
    mail: cfg.mail,
    name: esc(cfg.name),
    jahr: new Date().getFullYear(),
    stand,
    zaehler: ZAEHLER,
  };
  return vorlage.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in werte ? werte[k] : `{{${k}}}`));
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

for (const s of seiten) {
  const ziel = path.join(AUS, s.rel);
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(ziel, mitBasis(seiteBauen(s, artikel)));
}
kopieren(path.join(WURZEL, 'bilder'), path.join(AUS, 'bilder'));
kopieren(path.join(WURZEL, 'schrift'), path.join(AUS, 'schrift'));
// daten/: kleine Dateien, die Bausteine zur Laufzeit lesen (z. B. daten/asi.json für den ASI-Baum, nachts erneuert)
kopieren(path.join(WURZEL, 'daten'), path.join(AUS, 'daten'));
fs.writeFileSync(path.join(AUS, 'stil.css'), mitBasis(fs.readFileSync(path.join(WURZEL, 'vorlage', 'stil.css'), 'utf8')));
if (fs.existsSync(path.join(WURZEL, 'CNAME'))) fs.copyFileSync(path.join(WURZEL, 'CNAME'), path.join(AUS, 'CNAME'));
fs.writeFileSync(path.join(AUS, '.nojekyll'), '');

// Sitemap und robots.txt
const urls = oeffentlich.map(s => `  <url><loc>${cfg.domain}${adresse(s.rel)}</loc></url>`).join('\n');
fs.writeFileSync(path.join(AUS, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.writeFileSync(path.join(AUS, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${cfg.domain}/sitemap.xml\n`);

// Leerer Seitenrahmen für den Editor im WebSpace: Kopf, Menü, Fuß und Gestaltung
// wie auf der echten Seite, an Stelle des Inhalts die Marke <!--EDITOR-->.
if (process.env.EDITOR_RAHMEN) {
  fs.writeFileSync(path.join(AUS, '_editor.html'), mitBasis(seiteBauen({ rel: '_editor.html', kopf: { titel: 'Editor' }, inhalt: '<!--EDITOR-->' }, artikel)));
}

// 404-Seite
fs.writeFileSync(path.join(AUS, '404.html'), mitBasis(seiteBauen({ rel: '404.html', kopf: { titel: 'Seite nicht gefunden' },
  inhalt: '<div class="fliess"><h1>Seite nicht gefunden</h1><p>Diese Seite gibt es nicht (mehr). <a href="/">Zur Startseite</a></p></div>' }, artikel)));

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

const nichtOeff = alle.length - oeffentlich.length;
console.log(`${seiten.length} Seiten gebaut (${artikel.length} Blogartikel)` + (nichtOeff ? `, ${nichtOeff} nicht öffentlich` + (VORSCHAU ? ' (in der Vorschau mit Hinweis)' : '') : '') + ` -> ${path.basename(AUS)}/`);
