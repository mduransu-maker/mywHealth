# MicroFit

MicroFit ist ein leichter, offline-fähiger Desktop-Begleiter für kurze Bewegungspausen. Die App zeigt ein kompaktes Liquid-Glass-Schwebefenster mit einheitlichen warmweißen Flow-Silhouetten, Timer und einer kurzen deutschen Cue.

Es gibt kein Konto, kein Backend, keine Cloud-Synchronisierung, kein Tracking und keine Laufzeit-KI. Übungen, Animationen und Einstellungen bleiben lokal.

## Projektstruktur

```text
microfit/
  src/
    data/            Übungs-JSON und Typen
    engine/          sessionEngine, routineGenerator, scheduler, Timer-Mathematik
    animation/       3-Frame-Silhouetten-Player mit Crossfade
    platform/        Tauri-Adapter mit Browser-Fallback
    components/      Widget, Countdown-Ring, Steuerung, Einstellungen
    styles/          Liquid-Glass-Widget-Layout
  public/flow/       lokale, normalisierte Flow-PNG-Frames (CC0) plus Lizenzhinweise
  scripts/           Rasterung und einheitliche Silhouetten-Normalisierung
  src-tauri/         Tauri-2-Hülle, Tray-Menü, nativer Break-Scheduler
  tests/             Vitest für Timer, Session, Generator, Scheduler, Einstellungen und Silhouetten
```

Die Fachlogik bleibt von der Oberfläche getrennt:

- `src/data/` beschreibt Übungen inklusive `mode: ("desk" | "alltag" | "training")[]`. Alte Training-Einstellungen bleiben ladbar, die Oberfläche zeigt Alltag statt Equipment.
- `src/engine/sessionEngine.ts` steuert Start, Pause, Weiter, Überspringen, Beenden und Abschluss.
- `src/engine/routineGenerator.ts` baut Desk-Pausen, beginnt jede Pause mit einer aktiven Beinbewegung und vermeidet direkte Wiederholungen.
- `src/engine/everydayRoutines.ts` liefert wechselnde Alltagsabläufe für den Morgen, nach dem Sitzen, Gehen und den Abend. Schreibtischpausen enden mit einem kurzen Blick in die Ferne.
- `src/engine/scheduler.ts` plant Erinnerungen über absolute Zielzeitpunkte.
- `src/animation/` spielt die drei Flow-Frames als ruhige Crossfade-Schleife `1 → 2 → 3 → 2 → 1` ab und pausiert mit der Session.
- `src/platform/` kapselt `hide()`, `show()`, Drag-Region, Tray-Ereignisse und lokale Speicherung. Im Browser greift ein Fallback.

## Voraussetzungen

- Node.js 20 oder neuer
- Für die Desktop-App: Rust, Tauri-2-CLI und die plattformüblichen Systemabhängigkeiten
- Zielplattformen: macOS und Windows

Auf dem Mac:

```bash
xcode-select --install
curl --proto '=https' --tlsv1.2 https://sh.rustup.rs -sSf | sh
```

## Browser-Vorschau

Die Oberfläche läuft ohne Tauri:

```bash
npm install
npm run dev
```

Danach `http://localhost:5173` öffnen. Pause starten, Pause, Weiter, Überspringen und Beenden funktionieren lokal. `hide()` wird im Browser als ausgeblendeter Zustand simuliert.

Weitere Befehle:

```bash
npm run typecheck
npm test
npm run build
```

## Tauri-Desktop-App auf macOS

```bash
npm install
npm run tauri dev
```

Für ein lokales App-Bundle:

```bash
npm run tauri build
```

Das Fenster ist rahmenlos, immer im Vordergrund und über die Kopfzeile verschiebbar (`data-tauri-drag-region`). **Beenden** in der Session kehrt zum Leerlauf zurück und lässt das Fenster offen. **+5 Min verschieben** beendet die laufende Pause, plant die Erinnerung in 5 Minuten neu und blendet das Fenster aus. `×` blendet das Fenster in die Menüleiste aus. Nach einer abgeschlossenen Routine ruft die App `hide()` auf, nicht Minimieren. Linksklick auf das Tray-Icon blendet das Fenster ein oder aus. Das Tray-Menü enthält:

- den aktuellen Status **Nächste Pause in XX Min**, **Heute pausiert** oder **Erinnerungen aus**
- **MicroFit öffnen**
- **Einstellungen**
- **Pause starten**
- **Heute pausieren**
- **Beenden**

Unter Einstellungen kann **Beim Start öffnen** den macOS-Login-Start über einen LaunchAgent aktivieren.

Der native Rust-Scheduler prüft den nächsten Erinnerungszeitpunkt im Hintergrund, damit ausgeblendete WebView-Timer auf macOS die Pause nicht verschlucken. Session- und Pausenzeiten werden aus absoluten Zielzeitpunkten berechnet, damit Pause und Ruhezustand korrekt bleiben.

Auf macOS erscheint MicroFit als nicht aktivierendes `NSPanel` auf jedem Space, auch wenn eine andere App in den Vollbildmodus wechselt. Ein- und Ausblenden läuft über das Panel selbst, damit das Fenster auf dem aktuellen Space bleibt. Die letzte Fensterposition wird lokal gespeichert und beim nächsten Start auf die verfügbaren Monitore begrenzt. Unter Einstellungen lässt sich die Fenstergröße zwischen Klein, Normal und Groß wählen.

## Desk Mode

- Schreibtisch-Übungen ohne Equipment und ohne Boden, mit lokalen Flow-Silhouetten
- Einstellbar: Intervall Aus/30/45/60 Min, Dauer 3/5/8 Min, Blocklänge 20/30/45 s, Ton, Start bei Login, Fenstergröße und einzelne Übungen
- Faire Tagesrotation: zuerst kommen Übungen, die heute noch nicht dran waren. Jede Schreibtischpause beginnt mit einer aktiven Beinbewegung. Ein Klick auf den Orb zeigt die ruhige Wochenbilanz.
- Erinnerungen können nach Abwesenheit neu starten, während Gesprächen warten und auf aktive Stunden begrenzt werden.
- Manueller Start im Leerlauf über **Pause starten**, plus Pause, +5 Min (blendet das Fenster aus und erinnert nach 5 Minuten erneut), Überspringen und Beenden
- Animationen aus dem [Flow Exercise Dataset](https://github.com/ozansozuozgit/flow-exercise-dataset): Daten MIT, Artwork CC0-1.0. Hinweise in `public/flow/`
- `scripts/prepare-flow-assets.py` rastert die Frames, behält die inneren Konturen der Originale und färbt jede Silhouette einheitlich `#F4F2ED`

Die Übungstexte sind vorläufig und bewusst knapp gehalten. Sie ersetzen keine fachliche Prüfung und enthalten keine medizinischen Wirkversprechen.

## Alltag

Alltag ersetzt den früheren Training Mode. Statt Band, Hanteln und Fokusfiltern gibt es ruhige Abläufe: **Eine Minute**, **Am Morgen**, **Nach dem Sitzen**, **Spaziergang** und **Zum Abend**. Die Startseite schlägt je nach Tageszeit einen davon vor. Nach dem Sitzen bleibt die Folge auf dem Boden, sobald sie dort angekommen ist. Gehen, Atmen und der abschließende Fernblick nutzen den abstrakten Orb.
