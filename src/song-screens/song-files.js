// Getting charts in and out: import, forum browser, share, PDF.
(function () {
  const S = CT.songs;
  const G = CT.songState;
  const UI = CT.songUI;
  const { $ } = CT.ui;
  const { cur, songView, toast, plural, curList, stopRun } = UI;

  // Only inside a native wrapper (forum-browser.js): the forums can't be framed or watched from a web page,
  // and iOS gives no Copy Link on irealb:// links, so the web app has no Browse button.
  function browse() {
    if (CT.browse && CT.browse.open(uri => importLink(uri))) {
      G.sheet = null;
      UI.draw();
    }
  }

  // a chart link handed over by the forum browser, from anywhere in the app
  function importLink(uri) {
    if (G.view === 'practice') stopRun();
    if (!G.view || G.view === 'practice') {
      G.view = 'lib';
      G.id = null;
    }
    doImport(uri);
  }

  function doImport(text) {
    const fail = m => {
      if (!G.sheet || G.sheet.type !== 'import') G.sheet = { type: 'import' };
      G.sheet.msg = m;
      UI.draw();
    };
    const r = S.importText(text || '');
    if (!r.songs.length) {
      fail('No chart links found in that text.');
      return;
    }
    const pl = curList(),
      a = S.importGroups(r.groups, pl && pl.id);
    if (!a.ok) {
      fail('Storage is full. Some songs were not saved.');
      return;
    }
    G.sheet = null;
    const skipped = r.songs.length - a.added,
      lists = a.made.concat(a.into);
    let t = a.added
      ? `Added ${plural(a.added, 'song')}${skipped ? ', ' + skipped + ' already here' : ''}`
      : 'Those songs are already in the library';
    if (a.made.length === 1) t += `. New playlist: ${a.made[0].name}`;
    else if (a.made.length > 1) t += `. ${a.made.length} new playlists`;
    else if (a.into.length === 1) t += `. Playlist: ${a.into[0].name}`;
    toast(t);
    // a whole playlist opens on that playlist; one loose song opens its chart
    if (lists.length === 1) {
      G.pl = lists[0].id;
      G.view = 'lib';
      G.keepScroll = false;
      UI.draw();
      return;
    }
    if (r.songs.length === 1 && a.ids.length === 1) {
      UI.open('chart', a.ids[0]);
      return;
    }
    G.view = 'lib';
    UI.draw();
  }

  const fileName = t =>
    (
      String(t || 'chart')
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, ' ')
        .trim() || 'chart'
    ).slice(0, 80);

  // share sheet with the file where the phone has one (iOS: Save to Files, Mail, AirDrop), else a download
  async function saveFile(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    try {
      const f = new File([blob], name, { type });
      if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
        await navigator.share({ files: [f], title: name });
        return true;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return true;
    }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1500);
      toast('Saved ' + name);
      return true;
    } catch (e) {
      toast('Could not save the file');
      return false;
    }
  }

  async function makePDF(song) {
    const v = songView(song),
      sh = (G.sheet = { type: 'pdf' });
    UI.draw();
    try {
      const r = await CT.songPDF.render(song, { transpose: v.tr, flats: v.flats });
      if (G.sheet !== sh) return;
      sh.img = r.pages.map(c => c.toDataURL('image/jpeg', 0.7));
      sh.blob = r.pdf();
      UI.draw();
    } catch (e) {
      if (G.sheet === sh) {
        sh.err = 'Could not draw the lead sheet. ' + ((e && e.message) || '');
        UI.draw();
      }
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied');
    } catch (e) {
      toast('Could not copy. Select the text and copy it.');
    }
  }

  Object.assign(CT.songUI.actions, {
    'sg-import'() {
      G.sheet = { type: 'import' };
      UI.draw();
    },
    'sg-doimport'() {
      doImport(($('#sgpaste') || {}).value);
    },
    'sg-browse'() {
      browse();
    },
    'sg-share'() {
      G.sheet = { type: 'share' };
      UI.draw();
    },
    'sg-copylink'() {
      const song = cur();

      copy(S.encodeLink([song]));
    },
    'sg-savehtml'() {
      const song = cur();

      G.sheet = null;
      UI.draw();
      saveFile(fileName(song.title) + '.html', S.exportHTML([song]), 'text/html');
    },
    'sg-pdf'() {
      const song = cur();

      makePDF(song);
    },
    'sg-pdfsave'() {
      const song = cur();

      const sh = G.sheet;
      if (sh && sh.blob) saveFile(fileName(song.title) + '.pdf', sh.blob, 'application/pdf');
    }
  });

  Object.assign(UI, { importLink, doImport, fileName, saveFile });
})();
