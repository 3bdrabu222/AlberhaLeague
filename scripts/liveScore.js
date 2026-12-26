/*
 * A manager's points while matches are still being played, exactly as the official site counts them.
 * Bonus and automatic substitutions count once the official data has them, never before.
 *
 * Check it against every finished gameweek with: npm run live-test
 */

/** Official points, minutes and match state of every player. */
function playerStates({ elements, teamOf, fixtures }) {
  const state = {};
  elements.forEach((e) => {
    const games = fixtures.filter((f) => f.team_h === teamOf[e.id] || f.team_a === teamOf[e.id]);
    const over = games.every((f) => f.finished_provisional || f.finished);
    state[e.id] = {
      points: e.stats.total_points,
      minutes: e.stats.minutes,
      // done: nothing left to play; playing: on the pitch now; waiting: still to come
      phase: over ? 'done' : games.some((f) => f.started && !f.finished_provisional) ? 'playing' : 'waiting',
    };
  });
  return state;
}

/** picks: official picks in order; state: from playerStates. Points are before any transfer hit. */
function scoreTeam(picks, state) {
  const players = picks.map((p) => ({
    id: p.element,
    mult: p.multiplier,
    role: p.is_captain ? 'C' : p.is_vice_captain ? 'V' : null,
    ...(state[p.element] || { points: 0, minutes: 0, phase: 'done' }),
  }));
  return { players, points: players.reduce((s, p) => s + p.points * p.mult, 0) };
}

module.exports = { playerStates, scoreTeam };
