guitar.mp3: the notes behind fretboard taps and the splash, a subset of Karoryfer Shinyguitar (electric/pickup samples),
CC0 1.0 (https://github.com/sfzinstruments/karoryfer.shinyguitar). It holds the two softest velocity
layers, release noises and muted strums, about 1.8 MB. The app downloads it in the background on open. Rebuild with
`python3 tools/make_guitar_sprite.py /path/to/karoryfer.shinyguitar`. Slot layout is described in
src/audio/guitar-samples.js and must match the script.

band-*.mp3: the recorded band instruments, about 8 MB in all, downloaded only for a style that uses
them. Rebuild with `python3 tools/make_band_samples.py <samples folder>`, which also writes src/audio/recorded-notes.js.
- piano: Salamander Grand Piano (Yamaha C5) by Alexander Holm, CC BY 3.0, edited. The credit is shown in Settings.
- bass: karoryfer.meatbass, archtop: karoryfer.emilyguitar, perc: virtuosity_drums (all sfzinstruments on GitHub, CC0)
- steel: Meta-open-sound (facebookincubator on GitHub, CC0)
- strat: nyanshell.strat (nyanshell on GitHub, MIT, notice in strat-license.txt)
- nylon: spanish-classical-guitar (freepats on GitHub, CC0)
