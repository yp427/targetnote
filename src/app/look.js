// Marks which section is on screen (home, tap, play or songs) on <html>, so each look can colour it.
(function () {
  const A = CT.app,
    root = document.documentElement;

  function mark() {
    const songs = document.getElementById('songroot'),
      open = songs && !songs.hidden && songs.children.length;
    const sec = open ? 'songs' : A.pathway === 'guitar' ? 'play' : A.pathway === 'screen' || A.session ? 'tap' : 'home';
    if (root.dataset.sec !== sec) root.dataset.sec = sec;
  }

  new MutationObserver(mark).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  mark();
})();
