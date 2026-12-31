/*
 * Pulls every manager's lineup, captain, bench and player points from the official
 * Fantasy Premier League site into src/data/squads.json.
 *
 * Runs by itself when a gameweek is saved in the admin page, or by hand: npm run sync
 * Gameweeks the Premier League has finalised are never downloaded twice.
 */
const fs = require('fs');
const path = require('path');
const { settle } = require('./settle');

const API = 'https://fantasy.premierleague.com/api/';

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(API + url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 404) return null; // no team that gameweek
      if (!res.ok) throw new Error(`FPL answered ${res.status} for ${url}`);
      return await res.json();
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}

const statsOf = (live) => Object.fromEntries(live.elements.map((e) => [e.id, e.stats]));

/** Runs jobs a few at a time so we stay polite to the FPL servers. */
async function pool(jobs, size = 6) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await queue.shift()();
  }));
}

/**
 * Points and minutes in every week of everyone who had been in a squad by then, so the
 * lazy twin can fall asleep after any gameweek. { week: { player: [points, minutes] } }
 * `changed`: weeks to fetch again because their lineups were.
 */
async function syncScores(weeks, root = process.cwd(), changed = []) {
  const file = path.join(root, 'src/data/scores.json');
  const scores = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const seen = new Set();
  const jobs = [];
  Object.keys(weeks).map(Number).sort((a, b) => a - b).forEach((w) => {
    Object.values(weeks[w].teams).forEach((t) => t.picks.forEach(([id]) => seen.add(id)));
    if (scores[w] && !changed.includes(w)) return;
    const ids = [...seen];
    jobs.push(async () => {
      const live = await get(`event/${w}/live/`);
      if (!live) return;
      const stats = Object.fromEntries(live.elements.map((e) => [e.id, e.stats]));
      scores[w] = Object.fromEntries(ids.map((id) => [id, [stats[id]?.total_points ?? 0, stats[id]?.minutes ?? 0]]));
    });
  });
  await pool(jobs);
  if (jobs.length) fs.writeFileSync(file, JSON.stringify(scores));
}

/** `over`: gameweeks whose matches are over but are not official yet, to be added up here (see settle.js). */
async function syncSquads(root = process.cwd(), over = []) {
  const file = path.join(root, 'src/data/squads.json');
  const entries = JSON.parse(fs.readFileSync(path.join(root, 'src/data/fplTeams.json'), 'utf8'));
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { players: {}, weeks: {} };

  const boot = await get('bootstrap-static/');
  if (!boot) throw new Error('FPL data is unavailable');
  const club = Object.fromEntries(boot.teams.map((t) => [t.id, t.short_name]));
  const info = Object.fromEntries(boot.elements.map((e) => [e.id, e]));
  const posOf = Object.fromEntries(boot.elements.map((e) => [e.id, e.element_type]));
  const weeks = { ...old.weeks };
  const todo = boot.events.filter(
    (e) => (e.finished || e.is_current || over.includes(e.id)) && !(weeks[e.id] && weeks[e.id].final)
  );

  await pool(todo.flatMap((event) => {
    const week = { final: Boolean(event.finished && event.data_checked), teams: {} };
    // Saved before it was official (see autoWeek.js), and still not official.
    if ((weeks[event.id]?.early || over.includes(event.id)) && !week.final) week.early = true;
    weeks[event.id] = week;
    const live = get(`event/${event.id}/live/`);
    live.catch(() => {}); // reported by the jobs awaiting it
    return Object.entries(entries).map(([managerId, entryId]) => async () => {
      const [answer, scores] = await Promise.all([get(`entry/${entryId}/event/${event.id}/picks/`), live]);
      if (!answer || !scores) return;
      const data = over.includes(event.id) && !week.final ? settle(answer, statsOf(scores), posOf) : answer;
      const points = Object.fromEntries(scores.elements.map((e) => [e.id, e.stats.total_points]));
      week.teams[managerId] = {
        // [player, multiplier, 1 = captain / 2 = vice, points before multiplier]
        picks: data.picks
          .sort((a, b) => a.position - b.position)
          .map((p) => [p.element, p.multiplier, p.is_captain ? 1 : p.is_vice_captain ? 2 : 0, points[p.element] ?? 0]),
        subs: data.automatic_subs.map((s) => [s.element_in, s.element_out]),
        points: data.entry_history.points,
        cost: data.entry_history.event_transfers_cost,
        bench: data.entry_history.points_on_bench,
        value: data.entry_history.value,
        rank: data.entry_history.overall_rank,
      };
    });
  }));

  // What players sold in the last two gameweeks scored without their old owners (the regret museum).
  const owned = (w) => new Set(Object.values(weeks[w]?.teams ?? {}).flatMap((t) => t.picks.map(([id]) => id)));
  await pool(Object.keys(weeks).map(Number).filter((w) => !weeks[w].sold).map((w) => async () => {
    const now = owned(w);
    const gone = [...new Set([...owned(w - 1), ...owned(w - 2)])].filter((id) => !now.has(id));
    const scores = gone.length ? await get(`event/${w}/live/`) : null;
    if (gone.length && !scores) return;
    const points = Object.fromEntries((scores?.elements ?? []).map((e) => [e.id, e.stats.total_points]));
    weeks[w].sold = Object.fromEntries(gone.map((id) => [id, points[id] ?? 0]));
  }));

  const players = { ...old.players };
  Object.values(weeks).forEach((w) => Object.values(w.teams).forEach((t) => t.picks.forEach(([id]) => {
    const e = info[id];
    // Keep the club a player was first seen with; only fill in newcomers.
    if (e && !players[id]) players[id] = { name: e.web_name, club: club[e.team], pos: e.element_type };
  })));

  await syncScores(weeks, root, todo.map((e) => e.id));
  fs.writeFileSync(file, JSON.stringify({ players, weeks }));
  return todo.map((e) => e.id);
}

const CHIP = { wildcard: 'Wildcard', bboost: 'Bench Boost', freehit: 'Free Hit', '3xc': 'Triple Captain' };

/** Points, chip and transfer hit of every manager for one gameweek, for the admin form.
 * `over`: its matches are over, so add it up here if it is not official yet (see settle.js). */
async function fetchWeek(week, root = process.cwd(), over = false) {
  const entries = JSON.parse(fs.readFileSync(path.join(root, 'src/data/fplTeams.json'), 'utf8'));
  const boot = await get('bootstrap-static/');
  const event = boot && boot.events.find((e) => e.id === week);
  if (!event) throw new Error(`Gameweek ${week} does not exist`);
  if (!event.finished && !event.is_current && !over) return { status: 'upcoming', deadline: event.deadline_time, rows: [] };

  const final = event.finished && event.data_checked;
  const live = over && !final ? await get(`event/${week}/live/`) : null;
  if (over && !final && !live) throw new Error(`No player points for gameweek ${week}`);
  const posOf = Object.fromEntries(boot.elements.map((e) => [e.id, e.element_type]));
  const rows = await Promise.all(Object.entries(entries).map(async ([id, entry]) => {
    const answer = await get(`entry/${entry}/event/${week}/picks/`);
    const data = answer && live ? settle(answer, statsOf(live), posOf) : answer;
    return data && {
      playerId: Number(id),
      points: data.entry_history.points,
      negatives: -data.entry_history.event_transfers_cost || 0,
      property: CHIP[data.active_chip] || 'None',
    };
  }));
  return { status: final ? 'final' : 'live', linked: Object.keys(entries).map(Number), rows: rows.filter(Boolean) };
}

module.exports = { syncScores, get, syncSquads, fetchWeek };

if (require.main === module) {
  syncSquads()
    .then((done) => console.log(done.length ? `Lineups updated for gameweeks: ${done.join(', ')}` : 'Lineups already up to date'))
    .catch((error) => {
      console.error(`Could not update lineups: ${error.message}`);
      process.exitCode = 1;
    });
}
