// Offene Seiten bleiben aktuell (25.12.2026). bauen.js gibt jeder Seite eine Kennung aus ihrem Inhalt
// (<meta name="fassung" content="<seite>.<kennung>">) und schreibt alle nach /stand.json. Diese Datei fragt sie nach:
// beim Zurückkehren zum Tab und sonst alle fünf Minuten. Unverändert antwortet der Server ohne Inhalt (304).
// Neu geladen wird nur, wenn sich genau diese Seite geändert hat und niemand gestört wird: gleich beim Zurückkehren und
// solange nichts eingetippt, bedient oder abgespielt wurde. Sonst erscheint ein kleiner Hinweis. Kein Speicher im Browser.
(function () {
  var m = document.querySelector('meta[name="fassung"]');
  if (!m || !window.fetch || !window.Promise) return;
  var teile = m.content.split('.'), seite = teile[0], hier = teile[1];
  var RUHE = 60000, TAKT = 300000, FRIST = 5000;
  var zuletzt = Date.now(), laeuft = false, zurueck = 0, getan = 0, bedient = false, weg = '', kasten = null;
  var en = document.documentElement.lang === 'en';

  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    addEventListener(t, function () { getan = Date.now(); }, { passive: true, capture: true });
  });
  ['input', 'change'].forEach(function (t) { document.addEventListener(t, function () { bedient = true; }, true); });
  // Aufgeklapptes, Spiele, Rechner: ein Neuladen würde den Stand verwerfen. Die Bühne läuft von selbst und zählt nicht.
  document.addEventListener('click', function (e) {
    var z = e.target && e.target.closest ? e.target : null;
    if (!z || z.closest('.buehne') || z.closest('a[href]')) return;
    if (z.closest('.baustein') || z.closest('main button, main summary, main [role="button"]')) bedient = true;
  }, true);

  function stoert() {
    if (bedient || document.hidden || getan >= zurueck || Date.now() - zurueck > FRIST) return true;
    if (document.documentElement.classList.contains('menu-offen') || document.querySelector('dialog[open], .netz-hinweis')) return true;
    if (document.activeElement && document.activeElement.tagName === 'IFRAME') return true;
    return [].some.call(document.querySelectorAll('video, audio'), function (v) { return !v.paused && !v.muted; });
  }
  function laden() {
    dispatchEvent(new Event('vve-auffrischen'));   // die Besucherstatistik führt denselben Besuch weiter (zaehler.js)
    location.reload();
  }
  function hinweis(neu) {
    if (kasten || weg === neu) return;
    kasten = document.createElement('div');
    kasten.className = 'neu-hinweis'; kasten.setAttribute('role', 'status');
    kasten.innerHTML = '<span></span><button type="button" class="neu-laden"></button><button type="button" class="neu-weg">×</button>';
    kasten.children[0].textContent = en ? 'A newer version of this page is available.' : 'Diese Seite wurde aktualisiert.';
    kasten.children[1].textContent = en ? 'Refresh' : 'Neu laden';
    kasten.children[2].setAttribute('aria-label', en ? 'Dismiss' : 'Schließen');
    kasten.children[1].addEventListener('click', laden);
    kasten.children[2].addEventListener('click', function () { weg = neu; kasten.remove(); kasten = null; });
    document.body.appendChild(kasten);
  }
  function nachsehen() {
    if (laeuft || document.hidden || navigator.onLine === false) return;
    laeuft = true; zuletzt = Date.now();
    fetch('/stand.json', { cache: 'no-cache', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (s) {
      var neu = s[seite];
      if (!neu || neu === hier || neu === weg) return;
      // Erst die neue Seite wirklich holen: liegt sie im Verteilnetz noch nicht vor, würde ein Neuladen die alte bringen.
      return fetch(location.pathname, { cache: 'reload', credentials: 'omit' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
        if (t.indexOf('content="' + seite + '.' + neu + '"') < 0) return;
        if (stoert()) hinweis(neu); else laden();
      });
    }).catch(function () { /* ohne Netz: beim nächsten Mal */ }).then(function () { laeuft = false; });
  }
  function wiederDa() { zurueck = Date.now(); if (Date.now() - zuletzt >= RUHE) nachsehen(); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wiederDa(); });
  addEventListener('pageshow', function (e) { if (e.persisted) wiederDa(); });
  setInterval(function () { if (Date.now() - zuletzt >= TAKT) nachsehen(); }, 30000);
})();
