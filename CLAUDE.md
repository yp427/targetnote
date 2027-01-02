# targetnote: guide for Claude sessions

Read this before opening source files, then open only the files the task needs. Each file starts with a comment that says what it does.
Design rules: DESIGN.md (read when the task touches the pathway, scoring or drills).

## Never read by default
- `.claude/skills/`: motion guidance (`emil-design-eng`, and `apple-design` for swipes and gestures). Open one only when Yash asks for motion work.
- `src/styles/look-bold-art.css`, `src/ui/home-art.js`, `src/shell/splash-art.html`: drawings written by `tools/paper.py`.
- `docs/`, `dist/`: build output of `src/`. Rebuild them, don't read or diff them.
- `src/audio/recorded-notes.js`: written by `tools/make_band_samples.py`. `src/audio/drum-notes.js`: by `tools/make_drum_samples.py`.
- `assets/*.mp3`, `assets/fonts/`, `icons/*.png`.
- When diffing a branch, start with `git diff --stat`, then `git diff A...B -- src/<file>`.

## Build
- `python3 build.py` puts everything in `src/` into one page, in `dist/` (tests) and `docs/` (live).
- Commit `docs/` after building: GitHub Pages serves main `/docs` at https://yp427.github.io/targetnote/.
- A new script goes in the `SCRIPTS` list in build.py, a new style sheet in `STYLES`. Both lists are in load order. The build stops if a file is missing from them.
- Format before committing: `npx prettier@3 --write "src/**/*.js" test`.

## Test
- `node test/run.js screen songs` runs those tests side by side and serves `dist/` if needed. Without names it runs all of them (about 10 minutes).
- `node test/<name>.js` runs one, with the server from `python3 -m http.server 8765 --directory dist`.
- Run only the tests for the area you changed. `theory` and `pitch` need no browser.
- `render-*.js` write audio clips for listening. They check nothing.

## Source map
| Folder | What | Tests |
|---|---|---|
| core | helpers, music theory, saved data | theory, saved-data-upgrade, settings-undo |
| songs | chart text, play order, sharing, library, song playback, PDF | songs, song-ending, song-meter, stock-songs, playlists, forum-browser, live |
| audio | mic, how it opens for the output in use (`mic-route`), finding the notes in it (`note-finder`), loudspeaker fix, delay, limiter, samples | pitch, mic, mic-backing, mic-route, mic-off, calibration, speaker, latency, audio-session, audio-reroute, fret-sound, headroom-fret |
| band | the backing band, its styles and options. Who plays in each style and on what: `lineup`, `sounds`, `guests`. Jazz styles: `jazz*.js`, `voicings`, `archtop`, `upright`, `recorded-mix`. Contemporary, Latin and Practice styles: `stage*.js`, `latin-*.js`. Lo-fi: `comping`, `keys-phrasing`, `bass-lines`, `drum-patterns`, `guitars`. Recorded drums: `drum-kit` (any kit), `jazz-kit`, `stage-kits`, `latin-kit`. Synthesized choices: `midi`, `midi-grooves` | band, jazz-styles, stage-styles, drum-kit, midi-sounds, swing-feel, headroom, meters, band-options-audio, chords-as-written, lineup |
| pathway | steps, scoring, mastery, log summaries | guided-guitar, guided-landings, screen, screen-order |
| practice | a session: prompts, judging answers, landings | play-drills, landings, landings-landscape, screen-timing, screen-variety, lifecycle |
| ui | drawing: fretboard, staff, diagram, icons, band options sheet, count-in. `tidy` justifies button rows and squeezes near-fit pages | landing-staff, band-options, band-options-taps, count-in |
| app | the pages, starting sessions, calibration, taps, start-up | audio-recovery, all-screens, note-recording, navigation, resume, fit-screen, step-pictures, updates, splash, look-theme, now-playing, song-picker |
| song-screens | lead sheet library, chart editor, playing and practising a song | songs, playlists, live |
| shell | page template and the scripts that run before the app loads | splash |
| styles | CSS, one file per area. Colours only through the variables in `theme.css`. `look*.css` hold the two looks (Settings > Look: bold, simple) | fit-screen |

## How the code fits together
- `CT` is the one global. Each file wraps itself in a function, takes what it needs from `CT` and adds its own part.
- `CT.app` (`A`) holds the app's state and the functions that files in `app/` share. `CT.songUI` and `CT.songState` do that for `song-screens/`.
- A tap on an element with `data-act="name"` runs `A.actions.name(data, element, event)`. Lead sheet screens use `CT.songUI.actions` the same way. Put a new action in the file that draws its button.
- `CT.Band` and `CT.Session` are classes spread over several files. `band.js` and `session.js` hold the core, and the other files add methods to the prototype.
- Settings and their defaults are in `core/store.js`. Changing what a saved value means needs an upgrade step there.
- `python3 tools/paper.py` draws the bold look's paper art, both home screens and the splash. It writes `look-bold-art.css`, `ui/home-art.js` and `shell/splash-art.html`: change the script, never those files.
- Internal names that differ from the screen: Tap is `screen`, Play is `guitar`, Open mode is `free`, the storage prefix is `ct1.`.
- A style with `jazz: true` plays whole bars through `Band.jazzBar` and downloads its instruments (`recorded` in `band/styles.js`) when it is picked. Until they arrive the synthesized bass and Rhodes play the same parts.
- Every style but the jazz ones and Lo-fi has `stage: true` and is described in `band/stage-styles.js`: chord instruments (`players`, each with its row), bass, mix (`desk`, `level`), kit (`drumSet`). Its parts are written in `stage-soul|funk|blues|rock|latin|practice.js` with `CT.addStage`, and the top of `stage.js` explains how they read. Yash approved each one as a clip: `node test/render-styles.js` renders the same tunes through the app to compare.
- `triplets: true` (Sunday Gospel, Slow Blues): a 4/4 chart plays in twelve triplets (`CT.TRIPLETS` in meters.js) unless 4/4 is chosen.
- Band options are five rows: drums, bass, keys (or a second guitar, `two`), guitar, extras. `band/lineup.js` lists what each style offers and what is on at the start. Option names: `keys` (on), `sKeys` (sound), `vKeys` (volume), `bKeys` (how busy), `x_organ` (an extra). An instrument a style's own parts don't cover plays from `band/guests.js`. A new sound or pairing goes in `LINES` there, then `node test/balance-sounds.js <style>` prints the levels for `TRIM` in `band/sounds.js`.
- MIDI sounds (`band/midi.js`) are the synthesized instruments as an option, the last choice of every row (`sBass: 'midi'`). A part that plays recordings asks `band.recorded(instrument, 'Drums' | 'Bass' | 'Keys' | 'Guitar')` first. A recorded kit keeps the synthesized kit and each style's existing groove as its MIDI choice (Yash wants the old grooves kept). `midi-grooves.js` has them (`midiGroove: true` in the style).
- A style's `kit` (band/styles.js) names a recorded drum kit registered with `CT.addKit`: which sample files it downloads and what each drum call (`ride`, `snare`...) plays. The top of `band/drum-kit.js` explains it.
- Down the Middle has the id `jazz`, so older songs and settings keep working.

## Keeping the project lean (Yash's rule, 2026-12-14)
- A new feature gets its own file in the folder it belongs to. Keep files under about 500 lines.
- Don't commit screenshots or audio. Review files go to /mnt/project-files/outputs/<feature>/, and each round overwrites the last (no v2/v3 folders).
- Delete code when nothing uses it any more. Comments say what the code does now.
- Project memory: one short note per feature, updated in place, under 1.5 KB. No changelogs.

## Writing to Yash
Direct and concise. No em dashes, no "not X, it's Y", no rule of three, no filler.
