'use strict';
// Keeps the backing on the iPhone loudspeaker while the mic is open. Opening the mic puts iOS in call mode,
// and with echo cancellation off (needed for clean guitar pitch) it plays through the earpiece (WebKit bug
// 326286). Web Audio can't pick an output in Safari, but setSinkId on any loaded media element sets the
// preferred output of the whole page (WebKit RemoteAudioSessionProxy::setPreferredSpeakerID).
(function () {
  const CT = window.CT;
  const SPEAKER = /speaker/i,
    EARPIECE = /receiver|earpiece/i;
  const real = d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && !/^default\b/i.test(d.label);
  // Speaker id, or '' (iOS chooses) when headphones, CarPlay or Bluetooth are also on offer.
  function pickSpeaker(devices) {
    const outs = devices.filter(real);
    if (!outs.length || !outs.every(d => SPEAKER.test(d.label) !== EARPIECE.test(d.label))) return '';
    const sp = outs.find(d => SPEAKER.test(d.label));
    // "Speaker" on its own is the built-in one; "JBL Speaker" is not
    return sp && outs.filter(d => SPEAKER.test(d.label)).length === 1 && /^(iphone |ipad |built-?in )?speaker$/i.test(sp.label.trim())
      ? sp.deviceId
      : '';
  }
  const supported = () =>
    !!(
      navigator.audioSession &&
      window.HTMLMediaElement &&
      HTMLMediaElement.prototype.setSinkId &&
      navigator.mediaDevices &&
      navigator.mediaDevices.enumerateDevices
    );
  let el = null,
    loaded = null,
    want = '',
    have = '',
    ear = '',
    nudge = false,
    last = '',
    labels = [],
    pill = null,
    watching = false,
    active = false;

  function element() {
    if (!el) {
      const n = 800,
        b = new ArrayBuffer(44 + n),
        v = new DataView(b),
        w = (o, t) => {
          for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i));
        };
      w(0, 'RIFF');
      v.setUint32(4, 36 + n, true);
      w(8, 'WAVEfmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true);
      v.setUint32(28, 8000, true);
      v.setUint16(32, 1, true);
      v.setUint16(34, 8, true);
      w(36, 'data');
      v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      el = document.createElement('audio');
      el.preload = 'auto';
      el.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
      // the choice only reaches the audio session once the element has a player
      loaded = new Promise(r => {
        el.onloadedmetadata = el.onerror = r;
        setTimeout(r, 400);
      });
      el.load();
    }
    return el;
  }
  // Safari only accepts setSinkId inside a tap. If the tap that opened the mic has expired, the next tap does it.
  const onTap = () => {
    apply();
  };
  function arm(on) {
    ['touchend', 'click'].forEach(t => document[on ? 'addEventListener' : 'removeEventListener'](t, onTap, true));
    if (on && want && active && !pill) {
      pill = document.createElement('div');
      pill.className = 'spkpill';
      pill.setAttribute('role', 'status');
      pill.textContent = 'Tap for speaker';
      document.body.appendChild(pill);
    } else if ((!on || !want || !active) && pill) {
      pill.remove();
      pill = null;
    }
  }
  function apply() {
    if (want === have) {
      arm(false);
      return Promise.resolve(true);
    }
    const id = want,
      set = x => {
        try {
          return Promise.resolve(element().setSinkId(x));
        } catch (e) {
          return Promise.reject(e);
        }
      };
    return (nudge && ear && id ? set(ear).then(() => set(id)) : set(id)).then(
      () => {
        have = id;
        last = 'set';
        if (want === have) arm(false);
        return true;
      },
      e => {
        last = (e && e.name) || 'error';
        if (e && e.name === 'NotAllowedError') arm(true);
        else {
          want = have;
          arm(false);
        }
        return false;
      }
    );
  }
  async function refresh(again) {
    try {
      const devs = (await Promise.all([navigator.mediaDevices.enumerateDevices(), loaded]))[0],
        e = devs.find(d => real(d) && EARPIECE.test(d.label));
      labels = devs.filter(d => d.kind === 'audiooutput').map(d => d.label);
      ear = e ? e.deviceId : '';
      want = pickSpeaker(devs);
      if (!want) last = 'none';
    } catch (e) {
      last = 'list';
      return false;
    }
    // Safari ignores a repeat of the current id, so clear it first to route the new mic session. Without a
    // live tap this is refused and the earlier choice stands.
    if (again && want && want === have) {
      try {
        await element().setSinkId('');
        have = '';
      } catch (e) {
        return true;
      }
    }
    return apply();
  }
  // call after getUserMedia succeeds: outputs are only listed once the mic is allowed
  function micOn(viaEarpiece) {
    nudge = !!viaEarpiece;
    if (!supported()) return Promise.resolve(false);
    active = true;
    element();
    if (!watching) {
      watching = true;
      navigator.mediaDevices.addEventListener('devicechange', () => {
        if (active || have) refresh();
      });
    }
    return refresh(true);
  }
  // The choice is kept for the next mic start.
  function micOff() {
    active = false;
    if (pill) {
      pill.remove();
      pill = null;
    }
  }

  CT.speaker = { micOn, micOff, info: () => ({ supported: supported(), last, labels }), pick: pickSpeaker };
})();
