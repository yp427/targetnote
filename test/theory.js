// Where every CAGED shape lands on the neck: inside the fret limit, with every degree on the right pitch.
const CT = require('./helpers/load-src')('core/util', 'core/theory');
const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];
const SEMITONES = { major: { R: 0, 3: 4, 5: 7, 7: 11 }, minor: { R: 0, 3: 3, 5: 7, 7: 10 } };
let fails = 0;
for (const inst of [
  ['acoustic', 12],
  ['electric', 15]
]) {
  console.log('---', inst[0]);
  for (const u of CT.UNITS) {
    for (const q of ['major', 'minor']) {
      const p = CT.pool(u.id, q, { limit: inst[1] });
      for (const x of p) {
        const inside = x.tones.every(t => t.f >= 0 && t.f <= inst[1]);
        const inTune = x.tones.every(t => (OPEN_STRINGS[t.s] + t.f - x.key - SEMITONES[q][t.deg]) % 12 === 0);
        if (!inside || !inTune) {
          fails++;
          console.log('FAIL', u.id, q, x.key, x.lo, x.hi);
        }
      }
      console.log(u.id.padEnd(3), q.padEnd(6), p.length, p.map(x => CT.pcName(x.key, q) + '@' + x.lo + '-' + x.hi).join(' '));
    }
  }
}
const d = CT.placement('C', 2, 'major', { limit: 12 });
console.log('C shape D major', d.lo, d.hi, d.tones.map(t => `${t.s}:${t.f}${t.deg}`).join(' '));
const o = CT.pool('E', 'minor', { open: true });
console.log(
  'open E minor',
  o.map(p => p.label + ' ' + p.lo + '-' + p.hi)
);
console.log(fails ? 'FAIL ' + fails : 'PASS');
process.exit(fails ? 1 : 0);
