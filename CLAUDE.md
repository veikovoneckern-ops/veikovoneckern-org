# CLAUDE.md

Arbeitsregeln für Claude Code in diesem Repo. Aufbau der Website und die
Bausteine stehen in der README.md.

## Sprache und Umgangston

Antworte auf Deutsch, auch in Commit-Nachrichten. Veiko ist kein Entwickler von
Beruf: Git-Schritte in Alltagssprache erklären (was passiert, woran man sieht,
dass es geklappt hat).

## Das Repo ist öffentlich

Alles, was hier committet wird, ist für jeden lesbar, auch Kommentare,
Zweignamen und Commit-Nachrichten. Deshalb:

- Keine internen Namen von Werkzeugen, Assistenten, Servern oder Abläufen
  hinter der Website. Neutral schreiben („der Editor“, „der Assistent“).
- `bauen.js` bricht den öffentlichen Bau ab, wenn ein gesperrtes Wort in den
  ausgelieferten Dateien steht. Diese Prüfung nicht abschwächen.
- Die Historie wurde schon einmal bereinigt. Alte Stände nie wieder hochladen:
  Hat ein lokaler Klon keinen gemeinsamen Vorfahren mit `origin/main`
  (`git merge-base origin/main HEAD` liefert nichts), dann nicht mergen und
  nicht pushen. Eigene Änderungen per `cherry-pick` auf `origin/main` setzen.

## Zwei Wege, dieselbe Website

Die Seiten werden auf zwei Wegen bearbeitet:

1. **Im Editor** (Normalweg für Texte, Bilder, neue Seiten). Er arbeitet
   direkt auf `main` und veröffentlicht mit einem Klick. Er darf nur
   `inhalt/`, `bilder/`, `bausteine/` und `seiten.json` ändern und kennt
   keine anderen Zweige.
2. **Mit Claude Code** für alles andere: `vorlage/` (Gestaltung, Rahmen),
   `bauen.js`, größere Umbauten über mehrere Seiten.

Daraus folgen die Regeln:

- **Vor jeder Arbeit `git fetch` und vom aktuellen `origin/main` ausgehen.**
  Der Editor hat seit dem letzten Mal fast sicher etwas veröffentlicht.
- **Eigene Arbeit auf einem kurzen Zweig mit neutralem Namen** (z. B.
  `seite/hr-strategie`), nie direkt auf `main`. Ein Push auf `main`
  veröffentlicht sofort.
- **Vorschau vor der Abnahme:** `node vorschau.js` → http://localhost:4180
  (Rechner und Telefonbreite prüfen).
- **Nach `main` erst auf Veikos ausdrückliches Okay**, dann zügig: Solange
  eine Änderung nur auf einem Zweig liegt, sieht der Editor die alte Fassung,
  und Bearbeitungen dort führen zu Konflikten.
- **Nach der Übernahme den Zweig löschen**, lokal und auf GitHub.
- Vor dem Push auf `main` noch einmal `git fetch`. Liegt dort inzwischen
  Neues, erst darauf aufsetzen (`git rebase origin/main`), bauen
  (`node bauen.js`) und dann pushen. Nie `--force` auf `main`.
