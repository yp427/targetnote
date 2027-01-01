// A band style or time signature picked while a song plays lasts only while that song stays open.
// Song details in the editor saves them to the song; going back to the library drops them.
(function () {
  const S = CT.songs;
  let t = null; // { id, band?, meter? } for the open song

  const saved = {
    band: song => song.band || S.styleFor(song),
    meter: song => song.meter || ''
  };

  const get = song => (t && song && t.id === song.id ? t : null);

  function set(song, k, v) {
    if (!t || t.id !== song.id) t = { id: song.id };
    if (v === saved[k](song)) delete t[k];
    else t[k] = v;
    if (!('band' in t) && !('meter' in t)) t = null;
  }

  // what the song plays with now
  function playStyle(song) {
    const x = get(song);
    return x && x.band ? x.band : saved.band(song);
  }
  function playMeter(song) {
    const x = get(song);
    return x && 'meter' in x ? x.meter : saved.meter(song);
  }

  Object.assign(S, {
    trial: { get, set, clear: () => (t = null) },
    savedStyle: saved.band,
    playStyle,
    playMeter
  });
})();
