// iOS lock screen and Control Center "now playing" card. Playback audio shows there as a media session;
// without metadata it reads as the site address with blank artwork. Name it, show the logo, and wire the
// card's play/pause to the app's own pause and resume buttons. Seek and track skip do nothing in a
// practice session, so they stay unhandled and iOS greys them out.
(function () {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
  const ms = navigator.mediaSession;
  const ART = [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
  ];
  const app = () => CT.app || {};
  const songRun = () => (CT.songUI && CT.songUI.state && CT.songUI.state.run) || null;
  // what is playing now: { title, state } with state 'playing' | 'paused' | 'none'
  function now() {
    const A = app(),
      r = songRun(),
      s = A.session;
    if (r && (r.status === 'running' || r.status === 'paused'))
      return { title: (r.song && r.song.title) || 'Song', state: r.status === 'running' ? 'playing' : 'paused' };
    if (s && (s.status === 'running' || s.status === 'paused'))
      return { title: (s.cfg && s.cfg.title) || 'Practice', state: s.status === 'running' ? 'playing' : 'paused' };
    if (A.demo) return { title: 'Band preview', state: 'playing' };
    return { title: 'targetnote', state: 'none' };
  }
  let last = '';
  function sync() {
    const n = now(),
      key = n.title + '|' + n.state;
    if (key === last) return;
    last = key;
    try {
      ms.metadata = new MediaMetadata({
        title: n.title,
        artist: 'targetnote',
        album: n.title === 'targetnote' ? '' : 'targetnote',
        artwork: ART
      });
      ms.playbackState = n.state;
    } catch (e) {}
  }
  // press the first visible on-screen button for this action, so the card does exactly what a tap would
  function press(acts) {
    for (const a of acts) {
      const el = document.querySelector('[data-act="' + a + '"]');
      if (el && el.offsetParent !== null) {
        el.click();
        return true;
      }
    }
    return false;
  }
  function pause() {
    const n = now();
    if (n.state !== 'playing') return;
    const r = songRun();
    if (!press(['s-pause', 'sg-ppause', 'demo-band']) && r && r.o && r.o.mode === 'listen') press(['sg-play']);
    setTimeout(sync, 50);
  }
  function play() {
    const n = now();
    if (n.state !== 'paused') return;
    press(['s-resume', 'sg-presume', 'resume-active', 'sg-play']);
    setTimeout(sync, 50);
  }
  const set = (a, f) => {
    try {
      ms.setActionHandler(a, f);
    } catch (e) {}
  };
  set('play', play);
  set('pause', pause);
  ['seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack', 'stop'].forEach(a => set(a, null));
  sync();
  setInterval(sync, 1000);
  CT.media = { sync, now };
})();
