// Shared charts: reading and writing chart links, chart files and targetnote's own export.
(function () {
  function descramble(s) {
    const ob = p => {
      const a = p.split('');
      for (let i = 0; i < 5; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      for (let i = 10; i < 24; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      return a.join('');
    };
    let r = '';
    while (s.length > 51) {
      r += ob(s.slice(0, 50));
      s = s.slice(50);
    }
    return r + s;
  }

  function scramble(s) {
    // the 50-character block swap is its own inverse
    const ob = p => {
      const a = p.split('');
      for (let i = 0; i < 5; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      for (let i = 10; i < 24; i++) {
        a[49 - i] = p[i];
        a[i] = p[49 - i];
      }
      return a.join('');
    };
    let r = '';
    while (s.length > 51) {
      r += ob(s.slice(0, 50));
      s = s.slice(50);
    }
    return r + s;
  }

  const PREFIX = '1r34LbKcu7';

  function unpackMusic(m) {
    if (m.startsWith(PREFIX)) m = descramble(m.slice(PREFIX.length));
    return m.replace(/Kcl/g, '| x').replace(/LZ/g, ' |').replace(/XyQ/g, '   ');
  }

  function packMusic(m) {
    return PREFIX + scramble(m.replace(/ \|/g, 'LZ').replace(/\| x/g, 'Kcl').replace(/   /g, 'XyQ'));
  }

  // Community charts sometimes carry a bare % ("50% swing"), which makes decodeURIComponent throw.
  // Escape the bare ones first; if a broken byte sequence still throws, decode each run of escapes on its own.
  function safeDecode(s) {
    try {
      return decodeURIComponent(s);
    } catch (e) {
      /* fall through */
    }
    s = s.replace(/%(?![0-9A-Fa-f]{2})/g, '%25');
    try {
      return decodeURIComponent(s);
    } catch (e) {
      /* fall through */
    }
    return s.replace(/(?:%[0-9A-Fa-f]{2})+/g, run => {
      try {
        return decodeURIComponent(run);
      } catch (e) {
        return run;
      }
    });
  }

  function decodeLink(url) {
    const s = safeDecode(String(url).trim());
    const m = /^(irealb|irealbook):\/\/(.*)$/is.exec(s);
    if (!m) return null;
    const scrambled = m[1].toLowerCase() === 'irealb';
    let parts = m[2].split('===');
    let playlist = null;
    // the segment after the last === is the playlist title when it has no = field separators
    if (parts.length > 1 && parts[parts.length - 1].indexOf('=') < 0) playlist = parts.pop().trim();
    const songs = [];
    parts.forEach(p => {
      if (!p) return;
      const f = p.split('=');
      let song;
      if (scrambled) {
        // Title = Composer = (unused) = Style = Key = (unused) = Music = Band style = Tempo = Repeats
        song = {
          title: f[0],
          composer: f[1],
          style: f[3],
          key: f[4],
          music: unpackMusic(f[6] || ''),
          comp: f[7] || '',
          bpm: +f[8] || 0,
          repeats: +f[9] || 0
        };
      } else {
        // Title = Composer = Style = Key = n = Music
        song = {
          title: f[0],
          composer: f[1],
          style: f[2],
          key: f[3],
          music: unpackMusic(f[5] || f[4] || ''),
          comp: '',
          bpm: 0,
          repeats: 0
        };
      }
      if (song.title && song.music) songs.push(song);
    });
    if (!playlist && songs.length > 1) playlist = 'Imported Playlist';
    return { playlist, songs };
  }

  // Chart links (iReal style) store a composer as "Last First"; the library stores "First Last", as typed in
  // Song details. flipName swaps a plain two-word name either way; anything else is left as it is.
  function flipName(c) {
    c = (c || '').trim();
    const w = c.split(/\s+/);
    return w.length === 2 && !/[()&,\/\d%]/.test(c) && !/^the$/i.test(w[0]) ? w[1] + ' ' + w[0] : c;
  }

  function composerDisplay(c) {
    return (c || '').trim();
  }

  // composers in a field: "A / B", "A & B", "A, B", "A and B"
  const splitComposers = c =>
    (c || '')
      .trim()
      .split(/\s*[\/&]\s*|\s*,\s*|\s+and\s+/i)
      .filter(Boolean);

  // "Miles Davis" -> "Davis, Miles"; a one-word name stays; a suffix (Jr., Sr., II, III) stays with the first names
  function lastFirst(name) {
    // bands and credits ("The Jackson 5 (Mizell-Perren)") stay as written
    const w = name.trim().split(/\s+/);
    if (w.length < 2 || /[()\d%]/.test(name) || /^the$/i.test(w[0])) return name.trim();
    let i = w.length - 1;
    if (i > 1 && /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w[i])) i--;
    return (
      w[i] +
      ', ' +
      w
        .slice(0, i)
        .concat(w.slice(i + 1))
        .join(' ')
    );
  }

  // the composer line shown when the list is sorted by composer
  function composerSorted(c) {
    return splitComposers(c).map(lastFirst).join(' / ');
  }

  // Every song in a shared chart file (HTML export), a pasted link, or a text with several links.
  function importText(text) {
    // a targetnote file carries every song's own settings in a data block; its link is for chart apps
    const tn = readTN(text);
    if (tn) return tn;
    // groups keep each link's playlist name with its songs, in the link's order
    const out = [],
      lists = [],
      groups = [];
    const t = String(text).replace(/&amp;/g, '&');
    // a raw link on its own (as a forum browser hands it over) may hold unencoded spaces, so take all of it;
    // anything else (an .html export, a page of text) is searched for each href-style link
    const raw = t.trim(),
      one = /^irealb(?:ook)?:\/\//i.test(raw) && (raw.match(/irealb(?:ook)?:\/\//gi) || []).length === 1;
    const links = one ? [raw] : t.match(/irealb(?:ook)?:\/\/[^"'<>\s]+/gi) || [];
    for (const link of links) {
      const d = decodeLink(link);
      if (!d || !d.songs.length) continue;
      const songs = d.songs.map(s => CT.songs.normSong(s));
      songs.forEach(s => out.push(s));
      const name = d.playlist && d.playlist.trim() ? d.playlist.trim() : null;
      if (name) lists.push(name);
      const g = groups.find(x => x.name === name);
      if (g) songs.forEach(s => g.songs.push(s));
      else groups.push({ name, songs });
    }
    return { songs: out, playlists: lists, groups };
  }

  const TN_RE = /<script type="application\/json" id="targetnote-data">([\s\S]*?)<\/script>/;

  function readTN(text) {
    const m = TN_RE.exec(String(text));
    if (!m) return null;
    let o;
    try {
      o = JSON.parse(m[1].replace(/<\\\//g, '</'));
    } catch (e) {
      return null;
    }
    if (!o || o.app !== 'targetnote' || !Array.isArray(o.songs)) return null;
    const songs = o.songs.filter(x => x && x.title && x.music).map(x => CT.songs.normSong(Object.assign({}, x, { id: null })));
    const name = o.playlist && String(o.playlist).trim() ? String(o.playlist).trim() : null;
    return { songs, playlists: name ? [name] : [], groups: songs.length ? [{ name, songs }] : [] };
  }

  // targetnote file: an HTML page with one chart link (read by chart apps such as iReal Pro) and a data block
  // with the full songs (tempo, band style, key, repeats) that targetnote reads back on import
  function exportHTML(songs, playlist) {
    const e = t =>
      String(t == null ? '' : t)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const name = playlist || (songs.length === 1 ? songs[0].title : songs.length + ' songs');
    const link = encodeLink(songs, songs.length > 1 ? playlist || 'targetnote' : playlist);
    const keep = songs.map(x => ({
      title: x.title,
      composer: x.composer,
      cn: 1,
      style: x.style,
      key: x.key,
      music: x.music,
      comp: x.comp,
      bpm: x.bpm,
      repeats: x.repeats,
      band: x.band,
      tempo: x.tempo,
      reps: x.reps,
      loop: x.loop,
      tr: x.tr,
      meter: x.meter
    }));
    const data = JSON.stringify({
      app: 'targetnote',
      format: 1,
      exported: new Date().toISOString(),
      playlist: playlist || null,
      songs: keep
    }).replace(/<\//g, '<\\/');
    const rows = songs.map(x => `<li><b>${e(x.title)}</b>${x.composer ? ' · ' + e(composerDisplay(x.composer)) : ''}</li>`).join('');
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="generator" content="targetnote"><title>${e(name)}</title></head>
<body style="font-family:-apple-system,system-ui,sans-serif;padding:20px;max-width:640px;margin:auto">
<h2><a href="${e(link)}">${e(name)}</a></h2>
<ul>${rows}</ul>
<p style="color:#777;font-size:13px">targetnote file. Import it in targetnote (Lead sheets, Import), or tap the title to open ${songs.length === 1 ? 'the chart' : 'the charts'} in a chart app that reads irealb:// links, such as iReal Pro.</p>
<script type="application/json" id="targetnote-data">${data}</script>
</body></html>`;
  }

  function encodeLink(songs, playlist) {
    const enc = s =>
      [
        s.title,
        flipName(s.composer) || 'Unknown',
        '',
        s.style || 'Medium Swing',
        s.key || 'C',
        '',
        packMusic(s.music),
        s.comp || '',
        s.bpm || 0,
        s.repeats || 0
      ].join('=');
    let body = songs.map(enc).join('===');
    if (songs.length > 1 || playlist) body += '===' + (playlist || 'targetnote');
    return 'irealb://' + encodeURIComponent(body).replace(/%3D/g, '=').replace(/%2F/g, '/');
  }

  Object.assign(CT.songs, {
    unpackMusic,
    packMusic,
    decodeLink,
    flipName,
    composerDisplay,
    composerSorted,
    importText,
    exportHTML,
    encodeLink
  });
})();
