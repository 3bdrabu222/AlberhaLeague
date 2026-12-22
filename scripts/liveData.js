/* Everything the live page shows for the current gameweek. */
const { get } = require('./syncSquads');
const { playerStates, scoreTeam } = require('./liveScore');

/** Remembers slow-changing answers so a busy matchday stays light on the FPL servers. */
const memory = new Map();
async function remember(url, seconds) {
  const hit = memory.get(url);
  if (hit && Date.now() - hit.at < seconds * 1000) return hit.value;
  const value = await get(url);
  if (value) memory.set(url, { at: Date.now(), value });
  return value;
}

/** entries: { managerId: FPL team number } */
async function liveData(entries) {
  const boot = await remember('bootstrap-static/', 120);
  if (!boot) throw new Error('FPL data is unavailable');
  const event = boot.events.find((e) => e.is_current);
  const next = boot.events.find((e) => e.is_next);
  const upcoming = next ? { week: next.id, deadline: next.deadline_time } : null;
  if (!event) return { week: null, upcoming };

  const week = event.id;
  const settled = event.finished && event.data_checked;
  const [live, fixtures, ...teams] = await Promise.all([
    get(`event/${week}/live/`),
    get(`fixtures/?event=${week}`),
    ...Object.entries(entries).map(async ([id, entry]) => {
      const [now, before] = await Promise.all([
        remember(`entry/${entry}/event/${week}/picks/`, 300),
        week > 1 ? remember(`entry/${entry}/event/${week - 1}/picks/`, 3600) : null,
      ]);
      return now && { id: Number(id), now, before: before ? before.entry_history.total_points : 0 };
    }),
  ]);
  if (!live || !fixtures) throw new Error('FPL live data is unavailable');

  const info = Object.fromEntries(boot.elements.map((e) => [e.id, e]));
  const club = Object.fromEntries(boot.teams.map((t) => [t.id, t.short_name]));
  const pos = Object.fromEntries(boot.elements.map((e) => [e.id, e.element_type]));
  const state = playerStates({ elements: live.elements, teamOf: Object.fromEntries(boot.elements.map((e) => [e.id, e.team])), fixtures });
  const stats = Object.fromEntries(live.elements.map((e) => [e.id, e.stats]));

  return {
    week,
    settled,
    updated: new Date().toISOString(),
    upcoming,
    fixtures: fixtures.map((f) => ({
      id: f.id, home: club[f.team_h], away: club[f.team_a], homeGoals: f.team_h_score, awayGoals: f.team_a_score,
      kickoff: f.kickoff_time, minutes: f.minutes,
      phase: f.finished || f.finished_provisional ? 'done' : f.started ? 'playing' : 'waiting',
    })),
    teams: teams.filter(Boolean).map(({ id, now, before }) => {
      const official = settled || now.automatic_subs.length > 0;
      const { players, points } = scoreTeam({
        picks: now.picks, state, pos, chip: now.active_chip,
        settled: official,
      });
      const cost = now.entry_history.event_transfers_cost;
      return {
        id, before, cost, chip: now.active_chip, points: points - cost, total: before + points - cost,
        players: players.map((p, i) => ({
          ...p, benched: official || now.active_chip === 'bboost' ? i >= 11 : p.mult === 0, name: info[p.id].web_name, club: club[info[p.id].team], pos: pos[p.id],
          goals: stats[p.id]?.goals_scored ?? 0, assists: stats[p.id]?.assists ?? 0,
        })),
      };
    }),
  };
}

module.exports = { liveData };
