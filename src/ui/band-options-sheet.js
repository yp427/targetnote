// Band options sheet: one row an instrument (tap the icon to mute, the name to choose its sound, the setting on the right for
// how busy it plays, the slider for its volume), then the groove, the time signature and the revert buttons.
// sh: { type: 'style', where: 'free' | 'settings' | 'session', style, song, liveTempo }, plus what is open: menu, open (rows),
// fold ('style' | 'groove' | 'time') and ask (revert all waits for a second tap)
(function () {
  const IC = CT.bandIcons;
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const WORD = { drums: 'drums', bass: 'bass', keys: 'keys', two: 'guitar', guitar: 'guitar', extras: 'extras' };
  const FEELS = ['half', 'four', 'double'];
  // the drums setting
  const TIME = [
    ['hat', 'Hats', 'hat'],
    ['ride', 'Ride', 'ride'],
    ['brushes', 'Brushes', 'brushes'],
    ['auto', 'Mix', 'mix']
  ];
  // how busy: five words, with the places in two bars of eighths that the picture marks
  const BUSY = ['Sparse', 'Light', 'Medium', 'Busy', 'Packed'],
    HITS = [
      [0, 11],
      [0, 5, 11],
      [0, 3, 8, 11, 13],
      [0, 3, 5, 8, 9, 11, 14],
      [0, 2, 3, 5, 6, 8, 10, 11, 13, 14]
    ],
    step = v => Math.min(4, Math.floor(v * 5));
  // the instrument that plays the arpeggios of a style
  const ARPS = { rock: ['guitar'], lofi: ['keys', 'guitar'], bossa: ['guitar'], rnb: ['keys'] };

  // time signature of what the pop-up is for: { choice, M }. A song (sh.song) has its own choice and falls back
  // to its chart; everything else uses the drill setting.
  const songOf = sh => (sh && sh.song && CT.songs && CT.songs.get(sh.song)) || null;
  function meterOf(sh) {
    const song = songOf(sh);
    const style = sh && sh.style;
    if (!song) return { choice: CT.meterChosen(CT.meterSetting(), style), M: CT.meterFor(null, null, style) };
    const r = CT.songs.resolveBars(CT.songs.parseChart(song.music))[0];
    const m = CT.songs.playMeter(song);
    return { choice: CT.meterChosen(m, style), M: CT.meterFor(r ? r.ts : '44', m, style) };
  }

  // the styles as buttons under their headings. button(style) draws one, wrap is the class of the box around them.
  function styleMenu(button, wrap) {
    const groups = {};
    Object.values(CT.STYLES).forEach(s => (groups[s.group] = groups[s.group] || []).push(s));
    return Object.keys(groups)
      .map(g => `<div class="so-lab">${g}</div><div class="${wrap || 'so-styles'}">${groups[g].map(button).join('')}</div>`)
      .join('');
  }
  const btn = (act, cls, body, more) => `<button type="button" class="${cls}" data-act="${act}" ${more || ''}>${body}</button>`;
  const pick = (act, on, body, more) => btn(act, 'so-st' + (on ? ' on' : ''), body, `aria-pressed="${!!on}" ${more || ''}`);
  const toggle = (act, on, name, off) =>
    btn(
      act,
      'so-tgb',
      `<span class="tg${on ? ' on' : ''}"></span>`,
      `role="switch" aria-checked="${!!on}" aria-label="${name}"${off ? ' disabled' : ''}`
    );
  const slider = (act, k, v, max, name) =>
    `<input type="range" data-act="${act}" data-k="${k}" min="0" max="${max}" step="0.05" value="${v}" aria-label="${name}">`;
  const bars = v => Array.from({ length: 16 }, (_, i) => `<u${HITS[step(v)].includes(i) ? ' class="h"' : ''}></u>`).join('');

  const extrasOn = (id, o) => CT.LINEUP[id].extras.filter(x => CT.extraOn(o, x.id));
  const extraIcon = x =>
    x === 'organ'
      ? 'organ'
      : x === 'vinyl'
        ? 'record'
        : /bell|agogo/.test(x)
          ? 'bell'
          : /congas|bongos|timbales|surdo/.test(x)
            ? 'drums'
            : 'shaker';
  function iconOf(id, o, row) {
    if (row === 'two') return 'guitar';
    if (row !== 'extras') return row;
    const x = extrasOn(id, o)[0] || CT.LINEUP[id].extras[0];
    return x ? extraIcon(x.id) : 'shaker';
  }
  function labelOf(id, o, row) {
    if (row === 'extras') {
      const on = extrasOn(id, o);
      return on.length ? CT.EXTRAS[on[0].id] + (on.length > 1 ? ' + ' + (on.length - 1) : '') : 'Extras';
    }
    return soundName(id, row, row === 'drums' && id === 'lofi' ? 'midi' : o[CT.rowOpt('s', row)]);
  }
  function soundName(id, row, s) {
    if (row === 'drums' && s === 'real') return id === 'click' ? 'Click' : CT.STYLES[id].group === 'Latin' ? 'Percussion' : 'Real drums';
    return CT.SOUNDS[row][s];
  }

  // the setting on the right of a row and what it opens
  function setting(sh, id, o, row) {
    const S = CT.STYLES[id],
      open = sh.open === row,
      b = CT.rowOpt('b', row),
      name = WORD[row],
      button = (text, on, label) =>
        btn(
          'so-open',
          'so-set' + (open && on ? ' open' : ''),
          text + IC.chev,
          `data-k="${row}" aria-expanded="${open && on}" aria-label="${label}"${on ? '' : ' disabled'}`
        );
    if (row === 'bass' || (row === 'extras' && (!CT.extraOn(o, 'organ') || S.noBusy))) return ['', ''];
    if (row === 'drums') {
      if (id === 'click') return ['', ''];
      const cy = CT.CYMBALS[id],
        has = k => cy.find(c => c === k || (k === 'hat' && c === 'hat24')),
        now = TIME.find(t => has(t[0]) && has(t[0]) === o.cymbal),
        none = cy.includes('none') ? [['none', id === 'afro' ? 'Bell only' : 'None', 'off']] : [],
        list = TIME.concat(none);
      if (cy.length < 2) return [button('Fixed', false, 'The cymbals are fixed in this style'), ''];
      return [
        button(now ? now[1] : none[0][1], true, 'Hats, ride, brushes or mix'),
        `<div class="so-opts" style="grid-template-columns:repeat(${list.length},minmax(0,1fr))">${list
          .map(t =>
            pick(
              'so-set',
              o.cymbal === (has(t[0]) || t[0]),
              IC[t[2]] + t[1],
              `data-k="cymbal" data-v="${has(t[0]) || t[0]}"${has(t[0]) ? '' : ' disabled'}`
            )
          )
          .join('')}</div>`
      ];
    }
    if (S.noBusy) return [button('Fixed', false, 'This part is fixed in this style'), ''];
    let more = `<div class="so-busy"><div class="so-bars" aria-hidden="true">${bars(o[b])}</div><span>Sparse</span>${slider('so-busy', b, o[b], 1, `How busy the ${name} part is`)}<span>Busy</span></div>`;
    if ((ARPS[id] || []).includes(row)) {
      const on = o.arp === 'on';
      more += `<div class="so-line"><b>Arpeggios</b>${toggle('so-arp', on, 'Arpeggios')}${on ? `<small>Less</small><input type="range" data-act="so-num" data-k="arpAmt" min="0.05" max="1" step="0.05" value="${o.arpAmt}" aria-label="How often the part is arpeggios"><small>Always</small>` : ''}</div>`;
    }
    return [button(`<span>${BUSY[step(o[b])]}</span>`, true, `How busy the ${name} part is`), more];
  }

  function rowHTML(sh, id, o, row) {
    const L = CT.LINEUP[id],
      name = WORD[row],
      extras = row === 'extras';
    if (!(extras ? L.extras.length : L[row]))
      return `<div class="so-in no"><span class="so-mute">${IC[iconOf(id, o, row)]}</span><span class="so-nm">No ${name} in this style</span></div>`;
    const on = CT.rowOn(o, id, row),
      label = labelOf(id, o, row),
      menu = sh.menu === row,
      [set, more] = setting(sh, id, o, row),
      item = (act, v, sel, text, right) =>
        btn(act, sel ? 'on' : '', `<span>${text}</span>${right || ''}`, `data-k="${row}" data-v="${v}" aria-pressed="${sel}"`),
      sounds = extras ? [] : row === 'drums' && id === 'lofi' ? ['midi'] : L[row].sounds,
      list = extras
        ? L.extras.map(x =>
            item('so-extra', x.id, CT.extraOn(o, x.id), CT.EXTRAS[x.id], `<small>${CT.extraOn(o, x.id) ? 'On' : 'Off'}</small>`)
          )
        : sounds.map(
            (s, i) => (s === 'midi' && i ? '<hr>' : '') + item('so-sound', s, s === o[CT.rowOpt('s', row)], soundName(id, row, s))
          ),
      one = !extras && list.length < 2,
      pair = L.two && (row === 'two' || row === 'guitar') ? `<i>${row === 'two' ? 1 : 2}</i>` : '';
    return `<div class="so-in${on ? '' : ' dim'}" data-row="${row}">${btn('so-mute', 'so-mute' + (on ? '' : ' off'), IC[iconOf(id, o, row)] + pair, `data-k="${row}" aria-pressed="${!on}" aria-label="${on ? 'Mute' : 'Turn on'} ${name}"`)}
      <div><div class="so-ln">${btn('so-menu', 'so-nm' + (menu ? ' open' : ''), `<span>${label}</span>${one ? '' : IC.chev}`, `data-k="${row}" aria-expanded="${menu}" aria-label="${label}: choose the ${name} sound"${one ? ' disabled' : ''}`)}${on ? set : '<span class="so-off">Off</span>'}</div>
      ${slider('so-vol', CT.rowOpt('v', row), o[CT.rowOpt('v', row)], 1.5, `${label} volume`)}</div>${on && sh.open === row && more ? `<div class="so-more">${more}</div>` : ''}${menu ? `<div class="so-pop">${list.join('')}</div>` : ''}</div>`;
  }

  const fold = (sh, k, name, sum, body) =>
    `<div class="so-fold">${btn('so-fold', sh.fold === k ? 'open' : '', `<b>${name}</b><span data-sum="${k}">${sum}</span>${IC.chev}`, `data-k="${k}" aria-expanded="${sh.fold === k}"`)}${sh.fold === k ? `<div class="so-in2">${body}</div>` : ''}</div>`;
  const feelsOf = S => FEELS.filter(f => !S.feels || S.feels.includes(f));
  const hasTempo = sh => sh.where === 'free' || !!sh.liveTempo;
  // shuffle needs eighths to swing, so meters counted in eighths have none
  const shuffles = (sh, S) => !S.noShuffle && meterOf(sh).M.unit !== 8;
  function grooveSum(sh, api) {
    const S = CT.STYLES[sh.style],
      o = CT.styleOpts(sh.style);
    return [
      hasTempo(sh) && (o.bpm || api.defaultBpm(sh.style)) + ' bpm',
      feelsOf(S).length && cap(o.feel) + ' feel',
      o.shuffle && shuffles(sh, S) && 'shuffle'
    ]
      .filter(Boolean)
      .join(', ');
  }
  function grooveHTML(sh, api) {
    const id = sh.style,
      S = CT.STYLES[id],
      o = CT.styleOpts(id),
      feels = feelsOf(S);
    let h = '';
    if (hasTempo(sh)) {
      const def = api.defaultBpm(id),
        bpm = o.bpm || def,
        lo = Math.max(30, def - 100),
        hi = def + 100;
      h += `<div class="so-line"><b>Tempo</b>${btn('so-bpm-step', 'iconbtn', '−', 'data-v="-1" aria-label="Slower"')}<input class="so-bpm" type="number" inputmode="numeric" data-act="so-bpm-box" min="30" max="320" value="${bpm}" aria-label="Tempo in bpm">${btn('so-bpm-step', 'iconbtn', '+', 'data-v="1" aria-label="Faster"')}${btn('so-bpm-reset', 'so-reset' + (o.bpm != null && o.bpm !== def ? '' : ' hide'), `${IC.reset}<span>${def}</span>`, `aria-label="Back to ${def} bpm"`)}</div>
        <input type="range" data-act="so-bpm" min="${lo}" max="${hi}" step="1" value="${Math.min(hi, Math.max(lo, bpm))}" aria-label="Tempo">`;
    }
    if (feels.length)
      h += `<div class="so-line"><b>Feel</b><div class="so-opts" style="grid-template-columns:repeat(${feels.length},1fr)">${feels.map(f => pick('so-set', o.feel === f, cap(f), `data-k="feel" data-v="${f}"`)).join('')}</div></div>`;
    if (!S.noShuffle) {
      const can = shuffles(sh, S),
        on = o.shuffle && can;
      h += `<div class="so-line${can ? '' : ' dis'}"><b>Shuffle</b>${toggle('so-shuf', on, 'Shuffle', !can)}${on ? `<small>Light</small><input type="range" data-act="so-num" data-k="shufAmt" min="0.05" max="1" step="0.05" value="${o.shufAmt}" aria-label="Shuffle amount"><small>Heavy</small>` : ''}</div>`;
    }
    return h;
  }
  const countIn = () => !window.A || !A.settings || A.settings.countIn !== false;
  function timeHTML(sh) {
    const now = meterOf(sh).choice;
    return `<div class="so-meters">${['auto']
      .concat(CT.metersOf(sh.style))
      .map(m => pick('so-meter', now === m, m === 'auto' ? 'Auto' : m, `data-v="${m}"`))
      .join(
        ''
      )}</div><div class="so-line"><b class="wide">Count-in<small>A bar of clicks before the band starts</small></b>${toggle('so-countin', countIn(), 'Count-in')}</div>`;
  }
  function revertHTML(sh) {
    const n = CT.changedStyles().length;
    return (
      btn('so-restore', 'so-rest', IC.reset + 'Revert this style', CT.styleOptsChanged(sh.style) ? '' : 'disabled') +
      btn('so-all', 'so-rest' + (sh.ask ? ' sure' : ''), sh.ask ? `Yes, revert ${n}` : IC.reset + 'Revert all styles', n ? '' : 'disabled')
    );
  }

  function html(sh, api) {
    const id = sh.style,
      S = CT.STYLES[id],
      o = CT.styleOpts(id),
      playing = api.demoOn(),
      styles = sh.where !== 'session',
      choosing = styles && sh.fold === 'style',
      groove = grooveHTML(sh, api),
      m = meterOf(sh).choice;
    return `<div class="sheet so"><div class="so-head"><h3>${styles ? btn('so-fold', choosing ? 'open' : '', `<span>${S.name}</span>${IC.chev}`, `data-k="style" aria-expanded="${choosing}" aria-label="${S.name}: choose a style"`) : S.name}</h3>${btn('so-play', 'iconbtn' + (playing ? ' on' : ''), IC[playing ? 'stop' : 'play'], `aria-label="${playing ? 'Stop preview' : 'Preview'}"`)}${btn('close-sheet', 'iconbtn', IC.close, 'aria-label="Close"')}</div>
      ${choosing ? `<div class="so-sty">${styleMenu(s => pick('so-style', s.id === id, s.name + (CT.styleOptsChanged(s.id) ? '<i></i>' : ''), `data-v="${s.id}"`))}</div>` : ''}
      ${sh.menu ? '<div class="so-away" data-act="so-away"></div>' : ''}
      ${CT.rowsOf(id)
        .map(r => rowHTML(sh, id, o, r))
        .join('')}
      ${groove ? fold(sh, 'groove', 'Groove', grooveSum(sh, api), groove) : ''}${fold(sh, 'time', 'Time', (m === 'auto' ? 'Auto' : m) + (countIn() ? ', count-in' : ''), timeHTML(sh))}
      <div class="so-rests">${revertHTML(sh)}</div></div>`;
  }

  // returns true when the click was handled
  function click(act, el, api) {
    const sh = api.sheet();
    if (!sh || sh.type !== 'style') return false;
    const id = sh.style,
      d = el.dataset,
      o = CT.styleOpts(id),
      set = (k, v) => CT.setStyleOpt(id, k, v),
      flip = (k, v) => (sh[k] = sh[k] === v ? '' : v);
    let warm = false,
      show = '';
    if (act !== 'so-all') sh.ask = false;
    if (act !== 'so-menu' && act !== 'so-extra') sh.menu = '';
    if (act === 'so-away') {
      // closes the menu
    } else if (act === 'so-menu') {
      flip('menu', d.k);
      show = '.so-pop';
    } else if (act === 'so-open') {
      flip('open', d.k);
      show = '.so-more';
    } else if (act === 'so-fold') {
      flip('fold', d.k);
      show = d.k === 'style' ? '' : '.so-in2';
    } else if (act === 'so-mute') {
      const on = CT.rowOn(o, id, d.k);
      set(d.k, !on);
      // extras come back as they were, or with the first one
      if (d.k === 'extras' && !on && !CT.LINEUP[id].extras.some(x => o['x_' + x.id])) set('x_' + CT.LINEUP[id].extras[0].id, true);
      warm = !on;
    } else if (act === 'so-sound') {
      set(CT.rowOpt('s', d.k), d.v);
      set(d.k, true);
      warm = true;
    } else if (act === 'so-extra') {
      // from off, a tap turns on that one alone
      if (!o.extras) CT.LINEUP[id].extras.forEach(x => set('x_' + x.id, false));
      set('x_' + d.v, !CT.extraOn(o, d.v));
      set('extras', true);
      warm = true;
    } else if (act === 'so-style') {
      sh.style = d.v;
      sh.open = sh.fold = '';
      api.setStyle(d.v);
      if (api.demoOn()) {
        api.demo(false);
        api.demo(true);
      }
    } else if (act === 'so-set') {
      set(d.k, d.v);
      warm = d.k === 'cymbal';
    } else if (act === 'so-restore' || act === 'so-all') {
      if (act === 'so-restore') CT.resetStyleOpts(id);
      else {
        if (sh.ask) CT.resetAllStyles();
        sh.ask = !sh.ask;
      }
      if (act === 'so-restore' || !sh.ask) {
        api.tempoChanged();
        api.mixChanged();
        warm = true;
      }
    } else if (act === 'so-bpm-reset') {
      CT.resetStyleTempo(id);
      api.tempoChanged();
    } else if (act === 'so-bpm-step') return setBpm((o.bpm || api.defaultBpm(id)) + Number(d.v), api, true);
    else if (act === 'so-play') api.demo(!api.demoOn());
    else if (act === 'so-shuf') set('shuffle', !o.shuffle);
    else if (act === 'so-arp') set('arp', o.arp === 'on' ? 'off' : 'on');
    else if (act === 'so-meter') {
      const song = songOf(sh);
      if (song)
        CT.songs.trial.set(song, 'meter', d.v === 'auto' ? '' : d.v); // saved from Song details
      else {
        A.settings.meter = d.v;
        CT.saveSettings(A.settings);
      }
      api.meterChanged();
    } else if (act === 'so-countin') {
      A.settings.countIn = A.settings.countIn === false;
      CT.saveSettings(A.settings);
    } else return false;
    if (warm) api.warmBand();
    api.redraw();
    const box = show && document.querySelector('.so ' + show);
    if (box) box.scrollIntoView({ block: 'nearest' });
    return true;
  }
  function setBpm(v, api, redraw) {
    const sh = api.sheet();
    if (!sh || !isFinite(v)) return true;
    const id = sh.style,
      def = api.defaultBpm(id);
    v = Math.round(Math.max(30, Math.min(320, v)));
    if (v === def) CT.resetStyleTempo(id);
    else CT.setStyleOpt(id, 'bpm', v);
    api.tempoChanged();
    if (redraw) api.redraw();
    else {
      const bx = document.querySelector('[data-act="so-bpm-box"]'),
        sl = document.querySelector('[data-act="so-bpm"]'),
        rs = document.querySelector('[data-act="so-bpm-reset"]');
      if (bx && document.activeElement !== bx) bx.value = v;
      if (sl && document.activeElement !== sl) sl.value = v;
      if (rs) rs.classList.toggle('hide', v === def);
    }
    return true;
  }
  // a slider moves: save it and update what shows it, without redrawing the sheet under the finger
  function input(el, api) {
    const act = el.dataset.act,
      sh = api.sheet();
    if (!['so-bpm', 'so-num', 'so-busy', 'so-vol'].includes(act)) return false;
    if (!sh) return true;
    sh.ask = false;
    if (act === 'so-bpm') setBpm(parseFloat(el.value), api, false);
    else {
      const v = Math.round(parseFloat(el.value) * 20) / 20;
      CT.setStyleOpt(sh.style, el.dataset.k, v);
      if (act === 'so-vol') api.mixChanged();
      if (act === 'so-busy') {
        const row = el.closest('.so-in');
        row.querySelector('.so-bars').innerHTML = bars(v);
        row.querySelector('.so-set span').textContent = BUSY[step(v)];
      }
    }
    const sum = document.querySelector('.so [data-sum="groove"]'),
      rests = document.querySelector('.so-rests');
    if (sum) sum.textContent = grooveSum(sh, api);
    if (rests) rests.innerHTML = revertHTML(sh);
    return true;
  }
  function change(el, api) {
    return el.dataset.act === 'so-bpm-box' ? setBpm(parseFloat(el.value), api, true) : false;
  }
  // the band at a glance for the Open page and Settings: tempo, time signature and who plays. A tap opens the sheet.
  function summary(id, bpm, songId) {
    const o = CT.styleOpts(id),
      ms = meterOf({ song: songId, style: id }).choice,
      on = CT.rowsOf(id).filter(r => CT.rowOn(o, id, r));
    return `<button class="so-sum" data-act="style-opts">${bpm ? `<b>${bpm}</b><span class="small">bpm</span>` : ''}${ms !== 'auto' ? `<b class="so-sum-m">${ms}</b>` : ''}<span class="so-ics">${on.map(r => IC[iconOf(id, o, r)]).join('')}</span><span class="so-gear">${IC.gear}</span></button>`;
  }

  CT.styleUI = { html, styleMenu, click, input, change, summary, meterOf, IC };
})();
