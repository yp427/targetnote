# targetnote: guide for Claude sessions

Read this before opening source files. Read only the files the task needs.
Design rules and history: HANDOFF.md (read only when the task touches pathway or mastery design).

## Never read (generated or binary)
- `docs/index.html`, `dist/`: build output of `src/`. Rebuild, don't read or diff them. `.gitattributes` hides their diffs.
- `screens/`, `assets/guitar.mp3`, `icons/*.png`, `docs/fonts/`: images and audio.
- When diffing a branch, use `git diff --stat` first, then `git diff A...B -- src/<file>`.

## Build and test
- `python3 build.py` concatenates `src/0*.js` in sort order (file name sets load order) into `dist/` and `docs/`.
- Serve: `python3 -m http.server 8765 --directory dist &`
- Run one test: `node test/<name>.js` (Playwright at /opt/node-tools/node_modules/playwright, Chrome at /usr/bin/google-chrome). Each prints `ERRORS none` on success.
- Run only the tests for the area you changed (table below). Node-only unit tests: `t_theory.js`, `t_pitch.js`.
- Commit `docs/` after building: GitHub Pages serves main `/docs` at https://yp427.github.io/targetnote/.

## Source map (src/, all wrapped in IIFEs that add to the global `CT`)
| File | What | Tests |
|---|---|---|
| 01_theory.js | notes, CAGED shapes, degree math | t_theory |
| 02_store.js | localStorage (prefix `ct1.`), settings defaults, progress, log | reset_v4, settings_revert |
| 03_pitch.js | YIN pitch, mic gate, calibration helpers | t_pitch, mic_pipeline, cal, mic_off |
| 03b_speaker.js | keeps playback on the iPhone loudspeaker while the mic is open (`setSinkId`) | speaker |
| 09k_speaker_test.js | speaker test in Calibrate: tries each `micRoute`, saves the one that plays from the loudspeaker | speaker |
| 03c_latency.js | output delay (`heardTime` for the screen), landing judge time, why landings were missed | land, latency |
| 04_band.js | backing band synth: chord ladder, voicings, drums, bass, comping, swing | band_offline, swing_feel |
| 04b_style_opts.js | per-style band option defaults and storage, shuffle (`swingFor`) | style_opts |
| 04c_guitar.js | comping guitar sample sprite loader | style_opts_audio |
| 04d_fretsound.js | fret tap sounds in Screen drills | fret_sound |
| 04g_rock.js | Rock Dreams style: drums, bass, comping | meter |
| 04h_meter.js | playback time signatures (METERS, meterFor, remapSegs, `meterBar` groove for non-4/4); songs play as written, override per song (`song.meter`) | meter, song_meter |
| 04i_arp.js | Arpeggios option (rock, lo-fi, R&B, bossa): switch + Less..Always amount | meter |
| 04j_splash_sound.js | splash sound: plays assets/splash.mp3 (Yash's recorded arpeggio, cleaned, fade baked in) (`loadSplash`, `splashArp`, `SPLASH_LEAD`) | splash |
| 05_program.js | pathway steps, `how` text, mastery rules | packet, order |
| 06_session.js | Session class: prompts, taps, play/sweep, Screen timing, finish | drills, screen, screen_timing, screen_variety |
| 06b_land.js | Session landing methods (`land*`, `buildLoopFor`) | land, land_ls, guided_land |
| 07_stats.js | evaluation, day/week/month summaries, export | ui_smoke |
| 08_ui_core.js | `CT.ui` helpers, fretboard SVG, formatting | ui_smoke |
| 08b_ui_kit.js | icons, glyphs, rings, steppers, coach cards | ui_smoke |
| 08c_style_ui.js | band options pop-up | style_opts |
| 08g_countin.js | visual count-in card (beat slashes over the screen) | countin |
| 09_app.js | app state `A`, all screens, click routing, calibration, splash, init | ui_smoke, lifecycle, nav_bpm, splash, staff, audio_reroute |
| 08f_reps.js | times-through picker (1 to 10, default 3, Loop) | songs, live |
| 09e_song_run.js | SongRun: song playback, `update()` live changes, Loop | songs, live |
| 09h_song_pick.js | Open mode song search picker (title/composer, playlist chips, recent, capped rows) | song_pick |
| 09j_media.js | iOS now-playing card: mediaSession title, logo, play/pause | media_session |
| style.css | all CSS; colours only through theme variables | |
| template.html | page shell; build.py fills BRAND, SPLASH, CSS, JS | |

## Finding things in the big files (grep the function name, then read that range)
09_app.js (about 940 lines): `setS` settings write, `applyTheme`, `ensureAudio`/`audioSession` iOS audio, `titleHTML` title screen, `homeHTML` pathway home, `freeHTML`/`freeCfg` Open mode, `logHTML` log tab, `settingsHTML`, `sheetHTML` step sheet, `render`, `startSession`, `boardHTML` fretboard, `staffData`/`updateStaff` landing staff, `landPanel`, `renderSession`, `resultHTML`, `cal*` calibration, `onClick` (all `data-act` handlers), `startOpenMode`, `openStyleOpts`, `splashChord`, `init`.

04_band.js (about 830 lines): `swingFrac`, `buildLoop` progression ladder, `tempoFor`, `voicing`, `rideBuffer` ride samples, class `Band`: `open`/`close`, drum voices (`kick` to `click`), `bassNote`, `rhodes`, `guitarNote`, `scheduleBar` (entry per bar), `compPart`, `bassPart`, `comp`, `jazzDrums`, `walkBass`, style drum parts (`lofiDrums`, `rnbDrums`, `funkDrums`).

06_session.js: `KNOB` timing constants at the top, `newPrompt`, `tap`, `onNote`, `sweepNote`, `screenCredit`, `resolve`, `finish`.

## Keeping the project lean (Yash's rule, 2026-12-14)
- New features go in new `src/` files (next free number/letter), not appended to 09_app.js or 04_band.js. Keep each file under about 500 lines.
- Don't commit screenshots or audio to the repo. Review files go to /mnt/project-files/outputs/<feature>/ and each new round overwrites the last (no v2/v3 folders).
- Run only the tests for the files you changed.
- Project memory: one short note per feature, updated in place, under 1.5 KB. No changelogs.

## Conventions
- Internal ids keep old names: Open mode is `free`, app id `targetnote`, storage prefix `ct1.`.
- Writing to Yash: direct, concise, no em dashes, no "not X, it's Y", no rule of three, no filler.
