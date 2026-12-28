// Progress through the pathway: what is mastered, what is unlocked, what to practise next, and the tempo tiers.
(function () {
  const { stepDef, SCREEN, ADV, SCR, scrUnit, isScr, stepFits, coreFor } = CT;

  function entry(prog, u, k) {
    return (prog[u] && prog[u][k]) || { sessions: [], mastered: false };
  }

  function isMastered(prog, u, k) {
    return !!entry(prog, u, k).mastered;
  }

  function coreDone(prog, u) {
    return coreFor(u).every(s => isMastered(prog, u, s.key));
  }

  function unitUnlocked(prog, idx, st) {
    if (st.unlockAll || idx === 0) return true;
    return coreDone(prog, CT.UNITS[idx - 1].id);
  }

  function stepUnlocked(prog, u, k, st) {
    if (st.unlockAll) return true;
    const s0 = stepDef(k);
    if (s0.track === 'screen') {
      const i0 = SCREEN.findIndex(x => x.key === k);
      return i0 === 0 || isMastered(prog, isScr(u) ? u : SCR, SCREEN[i0 - 1].key);
    }
    const idx = CT.UNITS.findIndex(x => x.id === u);
    if (!unitUnlocked(prog, idx, st)) return false;
    if (!stepFits(u, k)) return false;
    const s = stepDef(k),
      list = s.core ? coreFor(u) : ADV;
    if (!s.core && !coreDone(prog, u)) return false;
    const i = list.findIndex(x => x.key === k);
    return i === 0 || isMastered(prog, u, list[i - 1].key);
  }

  function frontier(prog, st) {
    for (let i = 0; i < CT.UNITS.length; i++) {
      const u = CT.UNITS[i].id;
      if (!unitUnlocked(prog, i, st)) break;
      const s = coreFor(u).find(x => !isMastered(prog, u, x.key));
      if (s) return { unitId: u, stepKey: s.key };
    }
    for (const un of CT.UNITS) {
      if (!coreDone(prog, un.id)) break;
      const s = ADV.find(x => !isMastered(prog, un.id, x.key));
      if (s) return { unitId: un.id, stepKey: s.key };
    }
    return null;
  }

  function screenFrontier(prog, q) {
    const u = scrUnit(q);
    const s = SCREEN.find(x => !isMastered(prog, u, x.key));
    return s ? { unitId: SCR, stepKey: s.key } : null;
  }

  function planScreen(prog, st, count, stepKey) {
    const f = screenFrontier(prog, st.quality),
      key = stepKey || (f && f.stepKey) || SCREEN[SCREEN.length - 1].key;
    return { unitId: SCR, segs: [{ unitId: SCR, stepKey: key, count }], count, main: key, screen: true };
  }

  function tierKey(u, rung) {
    return u + ':' + rung;
  }

  function tierOf(tiers, u, rung) {
    const k = tierKey(u, rung);
    if (tiers[k] != null) return tiers[k];
    const idx = CT.UNITS.findIndex(x => x.id === u);
    if (idx > 0) {
      const p = tiers[tierKey(CT.UNITS[idx - 1].id, rung)];
      if (p != null) return Math.max(0, p - 1);
    }
    return 0;
  }

  function planGuitar(prog, st, count, unitOverride) {
    const f = frontier(prog, st);
    if (!f && !unitOverride) return null;
    const unitId = unitOverride || f.unitId;
    const main = unitOverride
      ? coreFor(unitId)
          .concat(ADV)
          .find(s => !isMastered(prog, unitId, s.key) && stepUnlocked(prog, unitId, s.key, st)) || stepDef('L1r')
      : stepDef(f.stepKey);
    return { unitId, segs: [{ unitId, stepKey: main.key, count }], count, main: main.key };
  }

  function needFor(step, st) {
    return step && step.track === 'screen' ? 1 : st.sessionsNeeded;
  }

  function recordResult(prog, unitId, step, ev, sid, st) {
    prog[unitId] = prog[unitId] || {};
    const e = (prog[unitId][step.key] = prog[unitId][step.key] || { sessions: [], mastered: false });
    if (ev.valid) {
      e.sessions.push({
        sid,
        ts: Date.now(),
        n: ev.n,
        acc: Math.round(ev.acc * 1000) / 1000,
        speed: ev.speed == null ? null : Math.round(ev.speed),
        pass: ev.pass,
        keys: ev.keys,
        tm: ev.timed ? 1 : undefined
      });
      if (e.sessions.length > 30) e.sessions.shift();
      const need = needFor(step, st),
        last = e.sessions.slice(-need);
      if (!e.mastered && last.length >= need && last.every(x => x.pass)) {
        e.mastered = true;
        e.masteredAt = Date.now();
      }
    }
    return e;
  }

  function stepStatus(prog, u, k, st) {
    const e = entry(prog, u, k),
      unlocked = stepUnlocked(prog, u, k, st);
    const need = needFor(stepDef(k), st);
    const recentPass = e.sessions.slice(-need).filter(x => x.pass).length;
    const last = e.sessions[e.sessions.length - 1];
    return {
      mastered: !!e.mastered,
      unlocked,
      recentPass,
      need,
      last,
      best: e.sessions.reduce((b, x) => (!b || x.acc > b.acc ? x : b), null),
      count: e.sessions.length
    };
  }

  function unitProgress(prog, u) {
    const steps = coreFor(u);
    return { core: steps.filter(s => isMastered(prog, u, s.key)).length / steps.length };
  }

  Object.assign(CT, {
    isMastered,
    coreDone,
    unitUnlocked,
    stepUnlocked,
    frontier,
    screenFrontier,
    planScreen,
    tierKey,
    tierOf,
    planGuitar,
    needFor,
    recordResult,
    stepStatus,
    unitProgress
  });
})();
