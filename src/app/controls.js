// HTML for the controls that change a setting: chips, segments, switches and sliders.
(function () {
  const A = CT.app;
  const { getS } = A;

  const parseV = v => (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v);

  const chip = (act, attrs, label, on, extra) =>
    `<button class="chip${on ? ' on' : ''}${extra || ''}" data-act="${act}" ${attrs}>${label}</button>`;

  const seg = (act, key, opts, cur) =>
    `<div class="seg">${opts.map(o => `<button class="${String(o[0]) === String(cur) ? 'on' : ''}" data-act="${act}" data-k="${key}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;

  const sw = (key, label, sub) =>
    `<div class="switch" data-act="toggle" data-k="${key}"><div><div>${label}</div>${sub ? `<div class="small">${sub}</div>` : ''}</div><div class="tg${getS(key) ? ' on' : ''}"></div></div>`;

  const range = (key, label, min, max, step, fmt) =>
    `<div class="field"><label>${label} <span class="small" id="rv-${key.replace('.', '-')}">${fmt ? fmt(getS(key)) : getS(key)}</span></label><input type="range" data-act="range" data-k="${key}" data-f="${fmt ? '1' : ''}" min="${min}" max="${max}" step="${step}" value="${getS(key)}"></div>`;

  const RANGEFMT = {
    screenTime: v => '+' + v + ' s',
    speedMs: v => (v / 1000).toFixed(1) + ' s',
    tempoAdj: v => (v > 0 ? '+' : '') + v + ' bpm',
    swing: v => (v < 0 ? 'style default' : Math.round(v * 100) + '%'),
    accPct: v => v + '%',
    micOffsetMs: v => v + ' ms',
    brightness: v => Math.round(v * 100) + '%',
    reverb: v => Math.round(v * 100) + '%'
  };

  const fmtFor = k => RANGEFMT[k.split('.').pop()] || null;

  Object.assign(A, { parseV, chip, seg, sw, range, RANGEFMT, fmtFor });
})();
