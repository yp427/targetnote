// Where the sound is going decides how the mic opens. The iPhone's call mode (micRoute voice, or pair's second
// stream) is only there to keep the backing off the earpiece while the mic is on, and it makes the backing sound
// like a phone call. Headphones, Bluetooth or wired speakers, AirPlay and CarPlay can't fall back to the earpiece,
// so with any of them the mic opens plainly, from the phone's own microphone.
(function () {
  const BUILT_IN = /^(iphone |ipad |built-?in )?(speaker|receiver|earpiece)$/i;
  const isDefault = d => d.deviceId === 'default' || /^default\b/i.test(d.label);
  const named = (list, kind) => list.filter(d => d.kind === kind && d.label && !isDefault(d));

  // true when an output other than the phone's own speaker and earpiece is on offer
  function outside(devices) {
    return named(devices, 'audiooutput').some(d => !BUILT_IN.test(d.label.trim()));
  }
  // the phone's microphone, when another one (a headset's, a speaker's) could be picked instead
  function phoneMic(devices) {
    const ins = named(devices, 'audioinput');
    const own = ins.find(d => /iphone|ipad|built-?in/i.test(d.label));
    return ins.length > 1 && own ? own.deviceId : '';
  }
  // known is false until the mic has been allowed in this page, because devices have no names before that
  async function look() {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      return { known: list.some(d => d.label), outside: outside(list), mic: phoneMic(list) };
    } catch (e) {
      return { known: false, outside: false, mic: '' };
    }
  }

  CT.micRoute = { outside, phoneMic, look };
})();
