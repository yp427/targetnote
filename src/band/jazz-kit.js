// The jazz kit: a flat ride and sticks, or brushes on the snare, by the Cymbals choice. Levels and strokes are the
// ones Yash approved in the jazz drum clips (2026-12-28).
(function () {
  const { loudness } = CT;

  // with brushes a stroke on the ride becomes a tap on the snare: [strength from, reference, dB there]
  const TAPS = [
    [0.68, 0.8, -43],
    [0.48, 0.6, -46.5],
    [0, 0.38, -48.5]
  ];
  // the ballad's taps sit inside the brush circles, so beats 1 and 3 barely show
  const BALLAD_TAPS = [
    [0.54, 0.62, -42.5],
    [0.38, 0, -49],
    [0, 0, -47.5]
  ];
  const slow = band => band.style.id === 'ballad';

  CT.addKit('jazz', {
    files: o =>
      ['drum-core'].concat(
        o.cymbal === 'brushes' ? [] : ['drum-sticks'],
        o.cymbal === 'brushes' || o.cymbal === 'auto' ? ['drum-brushes'] : []
      ),
    level: band => (slow(band) ? (band.br ? 2.2 : 3.2) : band.br ? 3 : 3.4),
    stirDb: band => (slow(band) ? -51 : -52),
    calls: {
      ride(t, v) {
        if (!this.br) return this.cymbalHit(t, 'flat', loudness(v, 0.8, -41.5, 24));
        const [, ref, db] = (slow(this) ? BALLAD_TAPS : TAPS).find(x => v >= x[0]);
        return this.drumHit(t, 'btap', ref ? loudness(v, ref, db) : db);
      },
      hat(t, v, open, pedal) {
        if (!pedal) return false;
        return this.br ? this.drumHit(t, 'bfoot', -42) : this.drumHit(t, 'foot', loudness(v, 0.46, -44));
      },
      snare(t, v) {
        return this.drumHit(t, this.br ? 'btap' : 'snare', loudness(v, 0.2, this.br ? -42 : -39, 17));
      },
      jazzKick(t, v) {
        return this.drumHit(t, 'kick', loudness(Math.max(v, 0.09), 0.2, -34));
      },
      xstick(t, v) {
        return this.drumHit(t, 'xstick', loudness(v, 0.24, -49));
      }
    },
    end(t) {
      if (!this.cymbalHit(t, this.br ? 'bride' : 'flat', this.br ? -44 : -43)) return false;
      this.jazzKick(t, this.br ? 0.09 : 0.2);
    }
  });
})();
