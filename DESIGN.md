# targetnote design notes

An iPhone web app for learning where the 3rds and 5ths sit inside the CAGED shapes. It ships as one HTML page on GitHub Pages. The mic and saved data need https.

## Pathways
- The splash shows once per launch. The title screen comes next, where the player picks Screen or Guitar. Tapping the header logo returns there.
- **Screen** has seven levels: roots, 3rds, 5ths, R then 3, R then 5, 3 then 5, and R 3 5. Each question uses a random shape and key with nothing marked. Notes are tapped in the order asked, and a wrong tap ends the prompt.
- Screen passes with one set of at least 10 questions at 90%. Passing unlocks the next level. Scores are kept per chord quality. The timer is off by default.
- **Guitar** has 3rds, 5ths, a mix, sweeps, then landing on a chord tone over a backing track. A step is mastered after 2 clean sessions in a row: 90% accuracy, 3 or more keys, under 2.0 s a note (2.5 s when playing a called note), landings within 170 ms at the median.
- Shapes come in this order: C, A, C+A, G, E, G+E, D, D+E. A pair uses the frets of both shapes. Keys avoid open strings. The limit is fret 12 on acoustic and 15 on electric.
- Every step has a first-time instruction, the `how` text in `src/pathway/steps.js`.
- Accuracy, speed, sessions and keys can be changed in Settings > Mastery.

## Practice
- Sessions are counted in prompts: 10, 20 or 30, default 20.
- The Guitar pathway shows no fretboard. Landing drills scroll a slash-chart staff with the target on beat 1. Play and sweep prompts show a one-bar staff card, and the note name appears after the answer.
- A small CAGED diagram shows the shape. Colours: C red, A blue, G teal, E green, D yellow. Pairs blend, and roots are rings.
- Prompts and sweeps change key every time.
- A sweep runs one shape in one direction, with each octave of the note once. The right note in the wrong octave neither advances nor counts as an error. The first third goes low to high, the next third high to low, the rest is mixed.
- Guitar sessions listen through the mic. When the mic fails, the backing keeps playing and nothing is scored.

## Open mode
- Its internal name is `free`, so saved sessions and exports keep working.
- Mixed picks any shape or pair at random.
- The 7th can be added to the notes asked for. It is off by default and never part of the pathway.

## Backing band
- Landing drills climb from one chord to I-IV, ii-V-I and four-chord loops.
- Chords play as written: Gm7 never sounds as Gm9.
- Style rules sit at the top of the files in `src/band/`.
