// Besucherstatistik ohne Cookies (19.12.2026). Gemeldet werden Seite, Titel, verweisende Seite, Fensterbreite,
// Lesezeit und wie weit gescrollt wurde -- an den eigenen Server, nie an Dritte. Kein Speicher im Browser, ausser wer
// ausdrücklich ?nicht-zaehlen=1 aufruft (dann wird dieser Browser nie gezählt). Do-Not-Track und GPC werden beachtet.
// Die Zieladresse setzt bauen.js beim öffentlichen Bau ein; in der Vorschau fehlt das Skript ganz.
(function () {
  var Z = '__ZIEL__';
  try {
    if (/[?&]nicht-zaehlen=1\b/.test(location.search)) localStorage.setItem('vve-nicht-zaehlen', '1');
    if (/[?&]wieder-zaehlen=1\b/.test(location.search)) localStorage.removeItem('vve-nicht-zaehlen');
    if (localStorage.getItem('vve-nicht-zaehlen')) return;
  } catch (e) { /* ohne Speicher: zählen wie sonst */ }
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl || navigator.webdriver) return;
  if (!window.JSON || !Date.now) return;
  var id = (Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 20);
  function senden(d) {
    var b = JSON.stringify(d);
    try { if (navigator.sendBeacon && navigator.sendBeacon(Z, new Blob([b], { type: 'text/plain' }))) return; } catch (e) { /* weiter */ }
    try { fetch(Z, { method: 'POST', body: b, keepalive: true, mode: 'no-cors', credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }); } catch (e) { /* egal */ }
  }
  var u = {}, m = location.search.match(/[?&]utm_(source|medium|campaign)=([^&#]*)/g) || [];
  m.forEach(function (x) { var t = x.slice(1).split('='); try { u[t[0].slice(4)] = decodeURIComponent(t[1]).slice(0, 80); } catch (e) { /* egal */ } });
  // Hat auffrischen.js die Seite selbst neu geladen, ist das kein neuer Besuch: Kennung, Lesezeit und Tiefe reisen im
  // Verlaufseintrag dieses Tabs mit (history.state, kein Speicher) und werden hier einmal übernommen.
  var weiter = history.state && history.state.vveBesuch;
  if (weiter) { id = weiter.id; try { history.replaceState(null, ''); } catch (e) { /* egal */ } }
  else senden({ a: 'v', id: id, p: location.pathname, t: document.title, r: document.referrer, w: innerWidth, l: navigator.language || '', u: u });

  // Lesezeit = Zeit, in der die Seite sichtbar im Vordergrund war; Tiefe = wie weit nach unten gescrollt wurde.
  var sicht = weiter ? weiter.sicht : 0, seit = document.hidden ? 0 : Date.now(), tiefe = weiter ? weiter.tiefe : 0;
  function messen() {
    var h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) || 1;
    tiefe = Math.max(tiefe, Math.min(100, Math.round(100 * (scrollY + innerHeight) / h)));
  }
  messen();
  addEventListener('scroll', function () { messen(); }, { passive: true });
  function zwischenstand() {
    if (seit) { sicht += Date.now() - seit; seit = 0; }
    senden({ a: 'e', id: id, d: Math.round(sicht / 1000), m: tiefe });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) zwischenstand(); else seit = Date.now(); });
  addEventListener('pagehide', zwischenstand);
  addEventListener('vve-auffrischen', function () {
    zwischenstand();
    try { history.replaceState({ vveBesuch: { id: id, sicht: sicht, tiefe: tiefe } }, ''); } catch (e) { /* zählt dann neu */ }
  });

  // Klicks, die etwas aussagen: nach aussen, Downloads, Mail, Telefon, Library, Newsletter, Termin, Videos
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '', k = '';
    if (/^mailto:/i.test(h)) k = 'mail';
    else if (/^tel:/i.test(h)) k = 'telefon';
    else if (a.host && a.host !== location.host) k = /library\./.test(a.host) ? (/newsletter/.test(a.pathname) ? 'newsletter' : 'library') : 'ausgang';
    else if (/\.(pdf|docx?|pptx?|xlsx?|zip|mp3|mp4|m4a)$/i.test(a.pathname)) k = 'download';
    else if (/^\/(en\/)?termin/.test(a.pathname)) k = 'termin';
    if (k) senden({ a: 'x', id: id, p: location.pathname, k: k, z: a.href || h });
  }, true);
  var videos = {};
  document.addEventListener('play', function (e) {
    var v = e.target, s = v && (v.currentSrc || v.src);
    if (!s || videos[s] || v.muted) return;   // stumm laufende Bühnenvideos zählen nicht, nur ein bewusstes Abspielen
    s = s.split('?')[0];   // ohne Fassungskennung (?v=…), sonst zählte dasselbe Video doppelt
    videos[v.currentSrc || v.src] = 1;
    senden({ a: 'x', id: id, p: location.pathname, k: 'video', z: s });
  }, true);
})();
