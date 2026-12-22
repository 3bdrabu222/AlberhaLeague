/* Gathers everything the private scout page shows, straight from the official FPL site. */
const fs = require('fs');
const path = require('path');
const { get } = require('./syncSquads');
const { buildModel } = require('./scoutModel');
const { backtest } = require('./scoutTest');

const HORIZON = 6; // gameweeks to look ahead
const MIN_WEEKS = 3; // fewer results than this say nothing useful

const round = (v, d = 2) => Number((v || 0).toFixed(d));

// Finished gameweeks never change, so keep them while the dev server runs.
const cache = (globalThis.__fplLive = globalThis.__fplLive || {});

async function loadLive(boot) {
  const queue = boot.events.filter((e) => e.finished);
  const live = {};
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (queue.length) {
      const event = queue.shift();
      const key = `${boot.events[0].deadline_time}-${event.id}`;
      const elements = cache[key] || (await get(`event/${event.id}/live/`))?.elements;
      if (!elements) continue;
      if (event.data_checked) cache[key] = elements;
      live[event.id] = elements;
    }
  }));
  return live;
}

/** Date in notes such as "Knee injury - Expected back 30 Dec" or "Suspended until 3 Jan". */
function returnDate(p) {
  const m = /(?:back|until) (\d{1,2} [A-Z][a-z]{2})/.exec(p.news || '');
  if (!m) return null;
  const since = new Date(p.news_added || Date.now());
  const date = new Date(`${m[1]} ${since.getUTCFullYear()} UTC`);
  if (date < since - 7 * 864e5) date.setUTCFullYear(date.getUTCFullYear() + 1);
  return Number.isNaN(+date) ? null : date;
}

/** Chance of being available, for a fixture `ahead` gameweeks after the next one. */
function availability(p, kickoff, ahead) {
  if (p.status === 'u' || p.status === 'n') return 0;
  if (p.status === 'a') return 1;
  const chance = (p.chance_of_playing_next_round ?? 100) / 100;
  if (ahead === 0) return chance;
  const back = returnDate(p);
  if (back) return new Date(kickoff) >= back ? 0.85 : 0;
  if (chance === 0) return ahead >= 4 ? 0.3 : 0;
  return chance + (1 - chance) * 0.7;
}

/** The squad a manager will start the next gameweek with, its selling prices and transfers. */
async function loadSquad(entry, lastEvent, price, chipDeadline) {
  const [history, transfers] = await Promise.all([get(`entry/${entry}/history/`), get(`entry/${entry}/transfers/`)]);
  if (!history || !transfers) return null;
  const chipIn = Object.fromEntries(history.chips.map((c) => [c.event, c.name]));
  // A Free Hit squad disappears after its gameweek, so go back to the one before.
  let week = lastEvent;
  while (week > 1 && chipIn[week] === 'freehit') week--;
  const picks = await get(`entry/${entry}/event/${week}/picks/`);
  if (!picks) return null;

  const bought = {};
  [...transfers].sort((a, b) => a.time.localeCompare(b.time))
    .filter((t) => chipIn[t.event] !== 'freehit')
    .forEach((t) => (bought[t.element_in] = t.element_in_cost));
  const sell = {};
  picks.picks.forEach(({ element: id }) => {
    const p = price[id];
    const paid = bought[id] ?? p.start;
    // You keep half of any rise, rounded down, and take all of any fall.
    sell[id] = p.now > paid ? paid + Math.floor((p.now - paid) / 2) : p.now;
  });

  let free = 1;
  history.current.slice(1).forEach((h) => {
    if (['wildcard', 'freehit'].includes(chipIn[h.event])) return;
    free = Math.min(5, Math.max(0, free - h.event_transfers) + 1);
  });
  return {
    picks: picks.picks.map((p) => p.element),
    sell,
    bank: picks.entry_history.bank,
    free,
    chips: history.chips.map((c) => ({ name: c.name, half: c.event <= chipDeadline ? 1 : 2 })),
  };
}

async function scoutData(root = process.cwd()) {
  const json = (name) => JSON.parse(fs.readFileSync(path.join(root, `src/data/${name}.json`), 'utf8'));
  const entries = json('fplTeams');
  const { chipDeadline } = json('league');
  const [boot, fixtures] = await Promise.all([get('bootstrap-static/'), get('fixtures/')]);
  if (!boot || !fixtures) throw new Error('FPL data is unavailable');

  const next = boot.events.find((e) => e.is_next);
  if (!next) return { state: 'season-over' };
  const live = await loadLive(boot);
  const upTo = Math.max(0, ...Object.keys(live).map(Number));
  if (upTo < MIN_WEEKS) return { state: 'too-early', need: MIN_WEEKS };

  const weeks = boot.events.filter((e) => e.id >= next.id).slice(0, HORIZON).map((e) => e.id);
  const model = buildModel({ players: boot.elements, teams: boot.teams, fixtures, live, upTo });
  const price = Object.fromEntries(boot.elements.map((p) => [p.id, { now: p.now_cost, start: p.now_cost - p.cost_change_start }]));
  const squads = Object.fromEntries((await Promise.all(
    Object.entries(entries).map(async ([id, entry]) => [id, await loadSquad(entry, next.id - 1, price, chipDeadline)])
  )).filter(([, s]) => s));

  const games = (team, week) => fixtures.filter((f) => f.event === week && (f.team_h === team || f.team_a === team));
  const teams = Object.fromEntries(boot.teams.map((t) => [t.id, {
    short: t.short_name,
    name: t.name,
    games: weeks.map((w) => games(t.id, w).map((f) => {
      const home = f.team_h === t.id;
      const opp = home ? f.team_a : f.team_h;
      const venue = home ? 1.12 : 1 / 1.12;
      // Above 1 is easier than an average match.
      return { opp: boot.teams.find((x) => x.id === opp).short_name, home, attack: round(model.defence[opp] * venue), defence: round(venue / model.attack[opp]) };
    })),
  }]));

  const owned = new Set(Object.values(squads).flatMap((s) => s.picks));
  const players = boot.elements.filter((p) => p.status !== 'u' || owned.has(p.id)).map((p) => {
    const r = model.info.get(p.id);
    const forecast = weeks.map((w, ahead) => games(p.team, w).map((f) => model.inFixture(p.id, f, availability(p, f.kickoff_time, ahead))));
    const total = (list) => list.reduce((s, g) => s + g.points, 0);
    const parts = {};
    forecast[0].forEach((g) => Object.entries(g.parts).forEach(([k, v]) => (parts[k] = round((parts[k] || 0) + v))));
    return {
      id: p.id, name: p.web_name, team: p.team, pos: p.element_type, price: p.now_cost,
      status: p.status, news: p.news, chance: p.chance_of_playing_next_round ?? 100,
      xp: forecast.map((g) => round(total(g))),
      parts,
      cleanChance: forecast[0].length ? round(forecast[0][0].cleanChance) : 0,
      form: Number(p.form), total: p.total_points, minutes: p.minutes,
      last: Array.from({ length: Math.min(5, upTo) }, (_, i) => upTo - Math.min(5, upTo) + 1 + i)
        .map((w) => live[w]?.find((e) => e.id === p.id)?.stats.total_points ?? 0),
      xg: round(p.expected_goals_per_90), xa: round(p.expected_assists_per_90),
      starts: round(r.p60),
      owned: Number(p.selected_by_percent),
      owners: Object.entries(squads).filter(([, s]) => s.picks.includes(p.id)).map(([id]) => Number(id)),
      pens: p.penalties_order === 1,
      move: Math.round(Number(p.price_change_percent) || 0),
    };
  });

  const testable = upTo >= 8;
  return {
    state: 'ready',
    updated: new Date().toISOString(),
    deadline: next.deadline_time,
    weeks, teams, players, squads, chipDeadline,
    test: testable ? backtest({ players: boot.elements, teams: boot.teams, fixtures, live }) : null,
  };
}

module.exports = { scoutData, loadLive };
