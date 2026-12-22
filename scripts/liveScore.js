/*
 * Works out a manager's points while matches are still being played:
 * provisional bonus, likely automatic substitutions and the vice-captain rule.
 *
 * Check it against every finished gameweek with: npm run live-test
 */

/** 3, 2, 1 for the best bonus scores in a match, with the official rules for ties. */
function bonusFromBps(fixture) {
  const stat = (name) => {
    const s = fixture.stats.find((x) => x.identifier === name);
    return s ? [...s.h, ...s.a] : [];
  };
  const sorted = stat('bps').filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  const out = {};
  sorted.forEach((x) => {
    const better = sorted.filter((y) => y.value > x.value).length;
    if (better < 3) out[x.element] = 3 - better;
  });
  return out;
}

/** Points, minutes and match state of every player. */
function playerStates({ elements, teamOf, fixtures }) {
  const extra = {};
  fixtures.forEach((f) => {
    const awarded = f.stats.find((s) => s.identifier === 'bonus');
    if (!f.started || (awarded && awarded.h.length + awarded.a.length)) return;
    Object.entries(bonusFromBps(f)).forEach(([id, b]) => (extra[id] = (extra[id] || 0) + b));
  });
  const state = {};
  elements.forEach((e) => {
    const games = fixtures.filter((f) => f.team_h === teamOf[e.id] || f.team_a === teamOf[e.id]);
    const over = games.every((f) => f.finished_provisional || f.finished);
    state[e.id] = {
      points: e.stats.total_points + (extra[e.id] || 0),
      minutes: e.stats.minutes,
      // done: nothing left to play; playing: on the pitch now; waiting: still to come
      phase: over ? 'done' : games.some((f) => f.started && !f.finished_provisional) ? 'playing' : 'waiting',
    };
  });
  return state;
}

const MIN = { 1: 1, 2: 3, 3: 2, 4: 1 };

/**
 * picks: official picks in order; state: from playerStates; pos: { id: 1-4 }; chip: active chip.
 * settled: the official substitutions are already in the picks.
 */
function scoreTeam({ picks, state, pos, chip, settled }) {
  const get = (id) => state[id] || { points: 0, minutes: 0, phase: 'done' };
  const missed = (id) => get(id).minutes === 0 && get(id).phase === 'done';
  const team = picks.map((p) => ({ id: p.element, mult: p.multiplier, role: p.is_captain ? 'C' : p.is_vice_captain ? 'V' : null, cameOn: false }));

  if (!settled) {
    if (chip !== 'bboost') {
      const eleven = team.slice(0, 11);
      const bench = team.slice(11);
      eleven.filter((p) => missed(p.id)).forEach((out) => {
        const sub = bench.find((b) => {
          if (b.cameOn || missed(b.id)) return false;
          if ((pos[b.id] === 1) !== (pos[out.id] === 1)) return false;
          const left = eleven.filter((p) => p !== out && p.mult > 0 && pos[p.id] === pos[out.id]).length
            + bench.filter((p) => p.cameOn && pos[p.id] === pos[out.id]).length;
          return pos[b.id] === pos[out.id] || left >= MIN[pos[out.id]];
        });
        if (!sub) return;
        sub.cameOn = true;
        sub.mult = 1;
        // The captain's armband is dealt with below.
        out.replaced = true;
        if (out.role !== 'C') out.mult = 0;
      });
    }
    const captain = team.find((p) => p.role === 'C');
    const vice = team.find((p) => p.role === 'V');
    if (captain && missed(captain.id)) {
      if (vice && vice.mult > 0 && !missed(vice.id)) vice.mult = captain.mult;
      captain.mult = captain.replaced ? 0 : 1;
    }
  }
  const players = team.map(({ replaced, ...p }) => ({ ...p, ...get(p.id) }));
  return { players, points: players.reduce((s, p) => s + p.points * p.mult, 0) };
}

module.exports = { bonusFromBps, playerStates, scoreTeam };
