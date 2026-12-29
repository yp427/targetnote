guitar.mp3: the notes behind fretboard taps and the splash, a subset of Karoryfer Shinyguitar (electric/pickup samples),
CC0 1.0 (https://github.com/sfzinstruments/karoryfer.shinyguitar). It holds the two softest velocity
layers, release noises and muted strums, about 1.8 MB. The app downloads it in the background on open. Rebuild with
`python3 tools/make_guitar_sprite.py /path/to/karoryfer.shinyguitar`. Slot layout is described in
src/audio/guitar-samples.js and must match the script.

band-*.mp3: the recorded band instruments, about 10 MB in all, downloaded only for a style that uses
them. Rebuild with `python3 tools/make_band_samples.py <samples folder>`, which also writes src/audio/recorded-notes.js.
- piano: Salamander Grand Piano (Yamaha C5) by Alexander Holm, CC BY 3.0, edited. The credit is shown in Settings.
- bass: karoryfer.meatbass, archtop: karoryfer.emilyguitar, perc: virtuosity_drums (all sfzinstruments on GitHub, CC0)
- steel: Meta-open-sound (facebookincubator on GitHub, CC0)
- strat: nyanshell.strat (nyanshell on GitHub, MIT, notice in strat-license.txt)
- nylon: spanish-classical-guitar, driven: electric-guitar-FSBS-direct (both freepats on GitHub, CC0)
- rhodes: jRhodes3d (sfzinstruments/jlearman.jRhodes3d on GitHub, CC BY 4.0, edited). The credit is shown in Settings.
- ebass: Meta-open-sound, with dead notes from karoryfer.black-and-blue-basses (CC0)

band-drum-*.mp3: recorded drums, about 5 MB, downloaded by the same rule. Rebuild with
`python3 tools/make_drum_samples.py <hits folder>`, which also writes src/audio/drum-notes.js.
- core (kick, cross-stick) and sticks (flat ride, snare, hi-hat foot): virtuosity_drums, brushes: karoryfer.swirly-drums
  (both sfzinstruments on GitHub, CC0)
- old and crack (an old dry kit): karoryfer.big-rusty-drums, blues: virtuosity_drums (CC0)
- studio: DRSKit by the DrumGizmo team and Jes Eiler (DrumGizmo.DRSKit on GitHub, CC BY 4.0, edited). The credit is shown
  in Settings.
- dark and bright (hi-hats): SMDrums (sfzinstruments on GitHub, public domain)
- tamb, congas, bongos, hands, samba: virtuosity_drums and VCSL (CC0)
