'use strict';
// Browse the iReal Pro forums and import the chart a person taps.
// A browser tab can't do this (a page can't watch taps inside another site, and iOS offers no Copy Link on
// irealb:// links), so the Import sheet shows Browse only when a native wrapper is present.
// When targetnote runs inside a native wrapper, the wrapper opens its own web view, cancels every
// irealb:// / irealbook:// navigation, closes the view and hands the link back. NATIVE-BRIDGE.md has the
// native side. Supported wrappers, first match wins:
//   webkit  WKWebView with a script message handler named "targetnoteBrowse" (iOS / macOS)
//   bridge  window.targetnoteNative.openBrowser(url) from an Electron preload or Android JS interface
//   iab     cordova-plugin-inappbrowser (Cordova, or Capacitor with the Cordova plugin)
// Every route ends at window.targetnoteImportLink(uri), which runs the same importer as a pasted link.
(function () {
  const FORUM = 'https://www.irealb.com/forums/';
  const isChart = u => /^irealb(?:ook)?:\/\//i.test(String(u || '').trim());
  let pending = null;

  function kind() {
    const w = window;
    if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.targetnoteBrowse) return 'webkit';
    if (w.targetnoteNative && typeof w.targetnoteNative.openBrowser === 'function') return 'bridge';
    if (w.cordova && w.cordova.InAppBrowser && typeof w.cordova.InAppBrowser.open === 'function') return 'iab';
    return null;
  }
  // the link goes to whoever opened the browser, else straight to the importer
  function deliver(uri) {
    if (!isChart(uri)) return false;
    const cb = pending;
    pending = null;
    if (cb) cb(String(uri).trim());
    else if (CT.songUI && CT.songUI.importLink) CT.songUI.importLink(String(uri).trim());
    return true;
  }
  function openIAB(url) {
    const ref = window.cordova.InAppBrowser.open(
      url,
      '_blank',
      'location=yes,toolbar=yes,toolbarposition=top,closebuttoncaption=Close,hidenavigationbuttons=no,beforeload=yes'
    );
    let done = false;
    const grab = u => {
      if (done || !isChart(u)) return false;
      done = true;
      try {
        ref.close();
      } catch (e) {
        /* already closed */
      }
      deliver(u);
      return true;
    };
    // beforeload asks before every navigation: cancel chart links, let the rest load
    ref.addEventListener('beforeload', (e, go) => {
      if (!grab(e.url) && typeof go === 'function') go(e.url);
    });
    ref.addEventListener('loadstart', e => grab(e.url));
    ref.addEventListener('customscheme', e => grab(e.url));
    ref.addEventListener('exit', () => {
      if (!done) pending = null;
    });
  }
  // open the forum browser; false when there is no native web view to open
  function open(cb, url) {
    const k = kind();
    if (!k) return false;
    pending = cb || null;
    url = url || FORUM;
    try {
      if (k === 'webkit') window.webkit.messageHandlers.targetnoteBrowse.postMessage({ url, schemes: ['irealb', 'irealbook'] });
      else if (k === 'bridge') {
        const r = window.targetnoteNative.openBrowser(url);
        if (r && typeof r.then === 'function')
          r.then(
            u => {
              if (u) deliver(u);
            },
            () => {
              pending = null;
            }
          );
      } else openIAB(url);
    } catch (e) {
      pending = null;
      return false;
    }
    return true;
  }

  window.targetnoteImportLink = deliver;
  // the native view was closed without a pick
  window.targetnoteBrowseClosed = () => {
    pending = null;
  };
  CT.browse = { FORUM, kind, open, deliver, isChart };
})();
