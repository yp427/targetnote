// Pitch detection and note tracking on synthetic plucks, with and without noise.
const CT = require('./helpers/load-src')('core/util', 'audio/note-finder');
const SR = 48000;
function mtof(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}
// plucked-string-ish: harmonics with decay, noisy attack
function pluck(buf, start, midi, dur, amp) {
  const f = mtof(midi);
  const n = Math.floor(dur * SR),
    s0 = Math.floor(start * SR);
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / SR;
    let v = 0;
    for (let h = 1; h <= 6; h++) v += (Math.sin(2 * Math.PI * f * h * t) * Math.exp(-t * (1.5 + h * 0.8))) / h;
    const atk = Math.min(1, t / 0.004, (n - i) / (0.015 * SR));
    v += (Math.random() - 0.5) * 0.4 * Math.exp(-t * 120);
    buf[s0 + i] += v * amp * atk;
  }
}
function run(notes, total, noiseAmp, backing, leak, dur) {
  const sig = new Float32Array(Math.floor(total * SR));
  for (const [t, m] of notes) pluck(sig, t, m, dur || 1.2, 0.25);
  if (noiseAmp) for (let i = 0; i < sig.length; i++) sig[i] += (Math.random() - 0.5) * noiseAmp;
  if (backing) for (let i = 4320; i < sig.length; i++) sig[i] += backing[i - 4320] * leak;
  const got = [];
  const tr = new CT.NoteFinder({ sampleRate: SR, gate: 0.015, onNote: n => got.push(n) });
  const hop = Math.round(CT.NOTE_HOP * SR);
  for (let end = CT.NOTE_LOOK; end < sig.length; end += hop)
    tr.process(sig.subarray(end - CT.NOTE_LOOK, end), backing && backing.subarray(end - CT.NOTE_LOOK, end), end / SR);
  return got;
}
let fail = 0;
const midis = [40, 45, 50, 55, 59, 64, 52, 57, 62, 67, 71, 76, 79, 84]; // low E ... G5 high register
for (const noise of [0, 0.01]) {
  const notes = midis.map((m, i) => [0.3 + i * 0.5, m]);
  const got = run(notes, 0.3 + midis.length * 0.5 + 0.8, noise);
  let ok = 0;
  notes.forEach(([t, m], i) => {
    const g = got.find(x => Math.abs(x.t - t) < 0.12);
    if (g && g.midi === m) ok++;
    else {
      fail++;
      console.log('  miss', m, 'at', t, 'got', g && g.midi, g && (g.t - t).toFixed(3));
    }
  });
  console.log('noise', noise, 'detected', ok, '/', notes.length, 'events', got.length);
}
// repeated same note re-strikes
const rep = run(
  [
    [0.3, 52],
    [0.8, 52],
    [1.3, 52],
    [1.8, 56]
  ],
  3,
  0
);
console.log('repeat', rep.map(x => x.midi + '@' + x.t.toFixed(2)).join(' '));
if (rep.length !== 4) {
  fail++;
  console.log('  repeat count wrong');
}
// timing accuracy
const tn = run(
  [
    [0.5, 55],
    [1.0, 59]
  ],
  2,
  0
);
console.log(
  'timing offsets (ms):',
  tn.map((x, i) => Math.round((x.t - [0.5, 1.0][i]) * 1000))
);
// a quiet guitar while the backing, as loud as the guitar, reaches the mic 90 ms after the app plays it
const chords = [
  [41, 57, 60, 64],
  [46, 58, 62, 65],
  [39, 55, 58, 62],
  [44, 56, 60, 63]
];
const backing = new Float32Array(20 * SR);
for (let i = 0; i < 24; i++) chords[(i >> 1) & 3].forEach(m => pluck(backing, 0.1 + i * 0.8, m, 1.2, 0.1));
const over = midis.map((m, i) => [1.7 + i * 1.23, m]);
const mixed = run(over, 20, 0.003, backing, 0.6);
const right = over.filter(([t, m]) => mixed.some(x => x.midi === m && Math.abs(x.t - t) < 0.12)).length;
const strays = mixed.filter(x => !over.some(([t, m]) => x.midi === m && Math.abs(x.t - t) < 0.12)).length;
console.log('over the backing', right, '/', over.length, 'other notes', strays);
if (right < over.length - 1 || strays > 2) fail++;
// a fast scale
const scale = [45, 47, 49, 50, 52, 54, 56, 57].map((m, i) => [0.4 + i * 0.15, m]);
const quick = run(scale, 2.4, 0, null, 0, 0.16);
const caught = scale.filter(([t, m]) => quick.some(x => x.midi === m && Math.abs(x.t - t) < 0.08)).length;
console.log('fast scale', caught, '/', scale.length);
if (caught < scale.length - 1) fail++;
// low strings through a phone mic: a weak fundamental and one harmonic louder than the rest
const phone = [
  [49, [0.15, 0.4, 0.65, 0.05, 1, 0.3, 0.4, 0.05, 0.05, 0.55]], // D♭3, loud 5th harmonic
  [51, [0.2, 0.1, 1, 0.05, 0.1, 0.1]] // E♭3, loud 3rd harmonic
];
for (const [midi, parts] of phone) {
  const sig = new Float32Array(SR * 2);
  for (let i = 0; i < SR; i++) {
    const t = i / SR;
    let v = 0;
    parts.forEach((a, h) => (v += a * Math.sin(2 * Math.PI * mtof(midi) * (h + 1) * t)));
    sig[SR / 2 + i] = v * Math.exp(-t * 2) * Math.min(1, t / 0.004) * 0.1;
  }
  const got = [];
  const tr = new CT.NoteFinder({ sampleRate: SR, gate: 0.015, onNote: n => got.push(n.midi) });
  for (let end = CT.NOTE_LOOK; end < sig.length; end += 768) tr.process(sig.subarray(end - CT.NOTE_LOOK, end), null, end / SR);
  console.log('weak fundamental', midi, 'got', got.join(' '));
  if (got.join() !== String(midi)) fail++;
}
console.log(fail ? 'FAIL ' + fail : 'PASS');
process.exit(fail ? 1 : 0);
