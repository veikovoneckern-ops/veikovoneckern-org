// Zweite Sprache der Website (Englisch unter /en/).
//
// Es gibt jede Seite nur EINMAL als Datei (inhalt/, deutsch). Die englische Fassung entsteht beim Bauen aus
// denselben Bausteinen: jedes Textstück wird in sprachen/en/<datei>.json nachgeschlagen (deutsch -> englisch).
// So können Aufbau, Bilder und Reihenfolge beider Sprachen nie auseinanderlaufen. Fehlt ein Eintrag, steht dort
// der deutsche Text, bis er übersetzt ist.
//
//   sprachen/en/seiten/<pfad>.json     Texte einer Seite (inhalt/<pfad>.html), Kopf und Inhalt
//   sprachen/en/bausteine/<name>.json  Texte eines interaktiven Bausteins (HTML und Texte im Skript)
//   sprachen/en/rahmen.json            Menü, Fuß, Vorlage und die festen Wörter aus bauen.js
//   sprachen/en/asi.json               Texte aus daten/asi.json
//
// Ein Eintrag mit leerem Wert ("") heißt: angesehen, bleibt wie im Deutschen (Namen, Codewörter).
// Als Programm:  node sprache.js offen            listet, was noch fehlt (JSON)
//                node sprache.js stuecke          liest {html, art} von stdin, gibt die Textstücke zurück
//                node sprache.js folge            wie stuecke, jedes Vorkommen einzeln
//                node sprache.js setzen           liest [{html, art, buch}, …] von stdin, gibt die Ergebnisse zurück
const fs = require('fs');
const path = require('path');

const WURZEL = __dirname;
const ORDNER = path.join(WURZEL, 'sprachen', 'en');

// Diese Elemente stehen MITTEN im Satz und bleiben Teil des Textstücks; alles andere trennt Textstücke.
const IM_SATZ = new Set(['a', 'abbr', 'b', 'bdi', 'br', 'cite', 'code', 'em', 'i', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'wbr', 'font']);
const LEER = new Set(['br', 'wbr', 'img', 'input', 'hr', 'link', 'meta', 'source']);
const TEXT_ATTR = /(\s(?:alt|title|aria-label|placeholder|data-name|data-titel)=)("([^"]*)"|'([^']*)')/g;
const BUCHSTABEN = /[A-Za-zÄÖÜäöüß]{2}/;

// HTML in Teile: {t:'tag'|'kommentar'|'text'|'skript'|'stil', s}
function teile(html) {
  const aus = [], re = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-zA-Z][^<>"']*(?:"[^"]*"[^<>"']*|'[^']*'[^<>"']*)*>|<![^>]*>/g;
  let i = 0, m;
  while ((m = re.exec(html))) {
    if (m.index > i) aus.push({ t: 'text', s: html.slice(i, m.index) });
    const s = m[0];
    aus.push({ t: s.startsWith('<!') ? 'kommentar' : /^<script/i.test(s) ? 'skript' : /^<style/i.test(s) ? 'stil' : 'tag', s });
    i = m.index + s.length;
  }
  if (i < html.length) aus.push({ t: 'text', s: html.slice(i) });
  return aus;
}
const nameVon = s => (s.match(/^<\/?([a-zA-Z][\w-]*)/) || [])[1].toLowerCase();

// Ein Lauf aus Text und Satz-Elementen: außen liegende Klammern (Tags ohne Gegenstück im Lauf und solche, die alles
// umschließen) gehören nicht zum Textstück. Rückgabe: [vorn, kern, hinten] als Teilelisten.
function schaelen(lauf) {
  let a = 0, b = lauf.length;
  const leerText = x => x.t === 'text' && !x.s.trim();
  for (;;) {
    while (a < b && leerText(lauf[a])) a++;
    while (b > a && leerText(lauf[b - 1])) b--;
    if (a >= b) break;
    const paar = {}, stapel = [];
    for (let k = a; k < b; k++) {
      const x = lauf[k];
      if (x.t !== 'tag' || LEER.has(nameVon(x.s))) continue;
      if (x.s[1] !== '/') stapel.push(k);
      else if (stapel.length && nameVon(lauf[stapel[stapel.length - 1]].s) === nameVon(x.s)) { const o = stapel.pop(); paar[o] = k; paar[k] = o; }
    }
    const erst = lauf[a], letzt = lauf[b - 1];
    if (erst.t === 'tag' && (paar[a] === undefined || paar[a] === b - 1)) { const zu = paar[a]; a++; if (zu !== undefined) b--; continue; }
    if (letzt.t === 'tag' && paar[b - 1] === undefined) { b--; continue; }
    break;
  }
  return [lauf.slice(0, a), lauf.slice(a, b), lauf.slice(b)];
}

const glatt = s => s.replace(/\s+/g, ' ').trim();

// Läuft über HTML und ruft fn(textstück, art) -> Ersatz oder null (unverändert).
function html(quelle, fn) {
  let aus = '', lauf = [];
  const attr = s => s.replace(TEXT_ATTR, (g, vor, roh, d, e) => {
    const wert = d !== undefined ? d : e;
    if (!BUCHSTABEN.test(wert)) return g;
    const neu = fn(glatt(wert), 'attr');
    return neu == null ? g : vor + (d !== undefined ? '"' + neu.replace(/"/g, '&quot;') + '"' : "'" + neu.replace(/'/g, '&#39;') + "'");
  });
  const raus = l => l.map(x => x.t === 'tag' ? attr(x.s) : x.s).join('');
  const fertig = () => {
    if (!lauf.length) return;
    const [vorn, kern, hinten] = schaelen(lauf);
    lauf = [];
    const roh = kern.map(x => x.s).join('');
    const sichtbar = kern.filter(x => x.t === 'text').map(x => x.s).join('').replace(/&[a-z#0-9]+;/gi, '').replace(/\{\{\w+\}\}/g, '');
    let mitte = raus(kern);
    // Zeilen der Spendenliste („24.12.2026: 50 €“) liest ein Baustein aus -- sie bleiben in beiden Sprachen gleich.
    if (BUCHSTABEN.test(sichtbar) && !/^\s*\d{1,2}\.\d{1,2}\.\d{4}\s*:/.test(sichtbar)) {
      const neu = fn(glatt(roh), 'text');
      if (neu != null) mitte = roh.match(/^\s*/)[0] + teile(neu).map(x => x.t === 'tag' ? attr(x.s) : x.s).join('') + roh.match(/\s*$/)[0];
      else mitte = raus(kern);
    }
    aus += raus(vorn) + mitte + raus(hinten);
  };
  for (const x of teile(quelle)) {
    if (x.t === 'text' || (x.t === 'tag' && IM_SATZ.has(nameVon(x.s)))) { lauf.push(x); continue; }
    fertig();
    if (x.t === 'skript') {
      const m = x.s.match(/^(<script[^>]*>)([\s\S]*)(<\/script\s*>)$/i);
      aus += /type=["']application\/(ld\+)?json/i.test(m[1]) ? x.s : m[1] + skript(m[2], fn) + m[3];
    } else aus += x.t === 'tag' ? attr(x.s) : x.s;
  }
  fertig();
  return aus;
}

// JavaScript: Zeichenketten finden ('…', "…", `…`), Kommentare und reguläre Ausdrücke überspringen.
function ketten(js) {
  const aus = [];
  function lauf(i, ende) {
    let vor = '';   // letztes bedeutsames Zeichen/Wort: entscheidet, ob "/" ein Ausdruck oder eine Teilung ist
    let tiefe = 0;
    while (i < js.length) {
      const c = js[i];
      if (ende && c === '}' && tiefe === 0) return i;
      if (c === '{') tiefe++; else if (c === '}') tiefe--;
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && js[i + 1] === '/') { while (i < js.length && js[i] !== '\n') i++; continue; }
      if (c === '/' && js[i + 1] === '*') { i = js.indexOf('*/', i + 2); if (i < 0) return js.length; i += 2; continue; }
      if (c === '/' && (!vor || /[(,=:[!&|?{};+\-*%~^<>]$/.test(vor) || /^(return|typeof|case|in|of|delete|void|throw|new)$/.test(vor))) {
        let kl = false; i++;
        while (i < js.length) { if (js[i] === '\\') { i += 2; continue; } if (js[i] === '[') kl = true; else if (js[i] === ']') kl = false; else if (js[i] === '/' && !kl) break; i++; }
        i++; while (/[a-z]/.test(js[i] || '')) i++;
        vor = ')'; continue;
      }
      if (c === '"' || c === "'") {
        const a = i++;
        while (i < js.length && js[i] !== c) i += js[i] === '\\' ? 2 : 1;
        i++; aus.push({ a, b: i, q: c, roh: js.slice(a + 1, i - 1) }); vor = ')'; continue;
      }
      if (c === '`') {
        const a = i++; let einfach = true;
        while (i < js.length && js[i] !== '`') {
          if (js[i] === '\\') { i += 2; continue; }
          if (js[i] === '$' && js[i + 1] === '{') { einfach = false; i = lauf(i + 2, true) + 1; continue; }
          i++;
        }
        i++; if (einfach) aus.push({ a, b: i, q: '`', roh: js.slice(a + 1, i - 1) }); vor = ')'; continue;
      }
      const w = js.slice(i).match(/^[\w$äöüÄÖÜß]+/);
      if (w) { vor = w[0]; i += w[0].length; } else { vor = c; i++; }
    }
    return i;
  }
  lauf(0, false);
  return aus.sort((x, y) => x.a - y.a);
}
const auspacken = s => s.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r?\n|[\s\S])/g, (g, x) => {
  if (/^u\{/.test(x)) return String.fromCodePoint(parseInt(x.slice(2, -1), 16));
  if (/^[ux]./.test(x)) return String.fromCharCode(parseInt(x.slice(1), 16));
  return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '', '\r\n': '' }[x] ?? x;
});
const einpacken = (s, q) => {
  s = s.replace(/\\/g, '\\\\').replace(/\u00a0/g, '\\u00a0');
  if (q === '`') return s.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  return s.replace(/\n/g, '\\n').replace(/\r/g, '\\r').split(q).join('\\' + q).replace(/<\/(script)/gi, '<\\/$1');
};
// Kleingeschriebene Einzelwörter sind im Skript fast immer Kennungen (Klassen, Zustände). Die wenigen sichtbaren stehen hier.
const EINZELN = new Set(['gemischt', 'katastrophal', 'moderiert', 'von', 'bis', '— umdrehen', '(optional)']);
// Sieht eine Zeichenkette nach sichtbarem Text aus? Großzügig: im Zweifel vorlegen, ein leerer Eintrag lässt sie stehen.
// Zahlen- und Datumsformate in Skripten: immer gleich, braucht kein Wörterbuch
const IMMER = { 'de-DE': 'en-GB', ' %': '%' };
function nachText(s) {
  if (IMMER[s]) return true;
  if (s.length > 20000 || /^(data:|https?:|mailto:|\/|#[\w-]+$|\.[\w-]+)/.test(s)) return false;
  if (/\s(?:alt|title|aria-label|placeholder)=["'][^"']*[A-Za-zÄÖÜäöüß]{3}/.test(s)) return true;
  const ohne = s.replace(/<[^>]*>?/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/^[^<]*>/, ' ').trim();
  if (!/[A-Za-zÄÖÜäöüß]{2}/.test(ohne)) return false;
  if (/\d/.test(ohne) && /^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/.test(ohne)) return false;    // SVG-Pfad (ohne Ziffer ist es ein Wort: „Macht“)
  if (/^[\w-]+\s*:\s*[^;]+;/.test(ohne) || /^[a-z-]+\([^)]*\)$/i.test(ohne)) return false;  // CSS
  if (/[äöüÄÖÜß]/.test(ohne) || s.includes('<') || EINZELN.has(ohne)) return true;
  if (/^[a-z][\w.:-]*$/.test(ohne) || /^[A-Z_0-9]+$/.test(ohne) && ohne.length > 5) return false;   // Kennung
  if (/^[.#[][^ ]/.test(ohne) || /^[a-z0-9.#[\]="':>,\s*()_-]+$/.test(ohne) && /[.#[\]=>_]/.test(ohne)) return false;   // Auswahl
  return /[A-ZÄÖÜ][a-zäöüß]/.test(ohne) || /[a-zäöüß]{2,}\s+[a-zäöüß]{2,}/.test(ohne);
}
function skript(js, fn) {
  let aus = '', i = 0;
  for (const k of ketten(js)) {
    const wert = auspacken(k.roh);
    if (!nachText(wert)) continue;
    const neu = fn(wert, 'skript');
    if (neu == null) continue;
    aus += js.slice(i, k.a) + k.q + einpacken(neu, k.q) + k.q; i = k.b;
  }
  return aus + js.slice(i);
}

function daten(o, fn) {           // Texte in JSON-Daten: nur, was wie ein Satz oder Name aussieht
  if (typeof o === 'string') { const n = nachText(o) ? fn(o, 'daten') : null; return n == null ? o : n; }
  if (Array.isArray(o)) return o.map(x => daten(x, fn));
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, FEST.has(k) ? v : daten(v, fn)]));
  return o;
}
const FEST = new Set(['id', 'url', 'quelle', 'tag', 'weg', 'href', 'bild', 'szenarien_ids']);

// Textstücke einer Quelle in Reihenfolge, ohne Doppelte
function stuecke(quelle, art) {
  const m = new Map();
  const fn = (s, a) => { if (!m.has(s) && !IMMER[s]) m.set(s, a); return null; };
  if (art === 'daten') daten(quelle, fn); else html(quelle, fn);
  return [...m].map(([de, a]) => ({ de, art: a }));
}
// Wie stuecke(), aber jedes Vorkommen einzeln -- für den Vergleich zweier Fassungen.
function folge(quelle, art) {
  const l = [], fn = s => { l.push(s); return null; };
  if (art === 'daten') daten(quelle, fn); else html(quelle, fn);
  return l;
}
// Wert im Buch: Text, "" (bleibt) oder Liste (gleicher Text, je Vorkommen eine eigene Übersetzung, der Reihe nach).
function setzen(quelle, art, ...buecher) {
  const n = new Map();
  const fn = s => {
    if (IMMER[s]) return IMMER[s];
    for (const b of buecher) if (b && Object.prototype.hasOwnProperty.call(b, s)) {
      if (!Array.isArray(b[s])) return b[s] || null;
      const k = n.get(s) || 0; n.set(s, k + 1);
      return b[s][Math.min(k, b[s].length - 1)] || null;
    }
    return null;
  };
  return art === 'daten' ? daten(quelle, fn) : html(quelle, fn);
}

const buchDatei = rel => path.join(ORDNER, rel);
function buch(rel) { try { return JSON.parse(fs.readFileSync(buchDatei(rel), 'utf8')); } catch (e) { return {}; } }

function alleHtml(dir, basis = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const rel = path.posix.join(basis, e.name);
    return e.isDirectory() ? alleHtml(path.join(dir, e.name), rel) : e.name.endsWith('.html') ? [rel] : [];
  });
}
// In welchen Sprachen es eine Seite gibt: "sprachen" im Kopf, ["de"] oder ["en"]; alles andere heißt beide
function sprachen(kopf) {
  const l = Array.isArray(kopf && kopf.sprachen) ? ['de', 'en'].filter(x => kopf.sprachen.includes(x)) : [];
  return l.length ? l : ['de', 'en'];
}
// Kopf einer Seite: diese Felder sind Text
function kopfTexte(kopf) {
  const b = kopf.blog || {};
  return [kopf.titel, kopf.beschreibung, b.auszug].filter(x => x && BUCHSTABEN.test(x));
}
function seiteLesen(rel) {
  const roh = fs.readFileSync(path.join(WURZEL, 'inhalt', rel), 'utf8').replace(/\r\n/g, '\n');
  const m = roh.match(/^\s*<!--seite\s*([\s\S]*?)-->/);
  let kopf = {};
  try { kopf = m ? JSON.parse(m[1]) : {}; } catch (e) { /* meldet der Bau */ }
  return { kopf, inhalt: m ? roh.slice(m[0].length) : roh };
}
// Menü, Fuß und feste Wörter. FESTE_WOERTER: was bauen.js selbst in die Seiten schreibt (dort W('…')).
const FESTE_WOERTER = ['aufklappen', 'Aktuell', 'Nach Thema filtern', 'Alle', 'Anmelden', 'Alle Beiträge', 'Mehr Inspiration', 'Inspiration'];
function rahmenTexte(cfg) {
  const aus = [...FESTE_WOERTER];
  (function w(l) { (l || []).forEach(p => { if (p.text) aus.push(p.text); w(p.unter); }); })(cfg.navigation);
  (cfg.aktionen || []).forEach(a => a.text && aus.push(a.text));
  if (cfg.fuss_text) aus.push(cfg.fuss_text);
  (cfg.fuss || []).forEach(f => (f.links || []).forEach(l => aus.push(l.text)));
  for (const f of alleHtml(path.join(WURZEL, 'inhalt'))) { const k = seiteLesen(f).kopf; if (k.blog) aus.push(k.blog.kategorie || 'Inspiration'); }
  return aus;
}
// Alle Quellen mit ihrem Wörterbuch: [{buch, name, texte:[{de, art}]}]
function quellen() {
  const aus = [];
  const cfg = JSON.parse(fs.readFileSync(path.join(WURZEL, 'seiten.json'), 'utf8'));
  const rahmen = new Map(rahmenTexte(cfg).map(t => [t, 'kopf']));
  stuecke(fs.readFileSync(path.join(WURZEL, 'vorlage', 'seite.html'), 'utf8').replace(/\r\n/g, '\n'), 'html').forEach(x => rahmen.has(x.de) || rahmen.set(x.de, x.art));
  aus.push({ buch: 'rahmen.json', name: 'Menü und Rahmen', texte: [...rahmen].map(([de, art]) => ({ de, art })) });
  for (const rel of alleHtml(path.join(WURZEL, 'inhalt'))) {
    const { kopf, inhalt } = seiteLesen(rel), m = new Map(kopfTexte(kopf).map(t => [t, 'kopf']));
    stuecke(inhalt, 'html').forEach(x => m.has(x.de) || m.set(x.de, x.art));
    aus.push({ buch: 'seiten/' + rel.replace(/\.html$/, '.json'), name: kopf.titel || rel, seite: rel, nurDeutsch: !sprachen(kopf).includes('en'), texte: [...m].map(([de, art]) => ({ de, art })) });
  }
  for (const f of alleHtml(path.join(WURZEL, 'bausteine')))
    aus.push({ buch: 'bausteine/' + f.replace(/\.html$/, '.json'), name: 'Baustein ' + f.replace(/\.html$/, ''), texte: stuecke(fs.readFileSync(path.join(WURZEL, 'bausteine', f), 'utf8').replace(/\r\n/g, '\n'), 'html') });
  const asi = path.join(WURZEL, 'daten', 'asi.json');
  if (fs.existsSync(asi)) aus.push({ buch: 'asi.json', name: 'KI-Monitor', texte: stuecke(JSON.parse(fs.readFileSync(asi, 'utf8')), 'daten') });
  return aus;
}
// Was fehlt je Wörterbuch, und welche Einträge braucht niemand mehr
function offen() {
  return quellen().map(q => {
    const b = buch(q.buch), da = new Set(q.texte.map(t => t.de));
    return { buch: q.buch, name: q.name, seite: q.seite, gesamt: q.texte.length, fehlt: q.nurDeutsch ? [] : q.texte.filter(t => !(t.de in b)),   // nur deutsch: nichts zu übersetzen
     
      alt: q.nurDeutsch ? [] : Object.keys(b).filter(k => !da.has(k)) };
  }).filter(q => q.fehlt.length || q.alt.length);
}

module.exports = { sprachen, stuecke, folge, setzen, buch, quellen, offen, seiteLesen, teile };

if (require.main === module) {
  const was = process.argv[2];
  const ein = () => JSON.parse(fs.readFileSync(0, 'utf8'));
  let aus;
  if (was === 'offen') aus = offen();
  else if (was === 'quellen') aus = quellen();
  else if (was === 'stuecke') { const d = ein(); aus = stuecke(d.html, d.art); }
  else if (was === 'folge') { const d = ein(); aus = folge(d.html, d.art); }
  else if (was === 'setzen') { const d = ein(); aus = (Array.isArray(d) ? d : [d]).map(x => ({ html: setzen(x.html, x.art, x.buch) })); }
  else { console.error('node sprache.js offen | quellen | stuecke | folge | setzen'); process.exit(2); }
  process.stdout.write(JSON.stringify(aus));
}
