/* Replays past gameweeks using only what was known before each one, and scores the model. */
const { buildModel } = require('./scoutModel');

const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const correlation = (a, b) => {
  const ma = mean(a), mb = mean(b);
  const cov = mean(a.map((x, i) => (x - ma) * (b[i] - mb)));
  return cov / Math.sqrt(mean(a.map((x) => (x - ma) ** 2)) * mean(b.map((x) => (x - mb) ** 2)));
};

/** Compares the model with two simple habits: season average and form over four gameweeks. */
function backtest({ players, teams, fixtures, live, from = 6 }) {
  const last = Math.max(...Object.keys(live).map(Number));
  const methods = { model: [], average: [], form: [] };
  const bias = [];
  for (let w = from; w <= last; w++) {
    const model = buildModel({ players, teams, fixtures, live, upTo: w - 1 });
    const actual = new Map(live[w].map((e) => [e.id, e.stats]));
    const points = (id, weeks) => weeks.map((g) => live[g].find((e) => e.id === id)?.stats).map((s) => (s ? s.total_points : 0));
    const past = Array.from({ length: w - 1 }, (_, i) => i + 1);
    const rows = players
      .filter((p) => (model.info.get(p.id)?.p60 ?? 0) > 0.5 && actual.has(p.id))
      .map((p) => {
        const games = fixtures.filter((f) => f.event === w && (f.team_h === p.team || f.team_a === p.team));
        const all = points(p.id, past);
        return { actual: actual.get(p.id).total_points, model: games.reduce((s, f) => s + model.inFixture(p.id, f).points, 0), average: mean(all), form: mean(all.slice(-4)) };
      });
    bias.push(mean(rows.map((r) => r.model)) - mean(rows.map((r) => r.actual)));
    Object.keys(methods).forEach((k) => {
      const best = [...rows].sort((a, b) => b[k] - a[k]);
      methods[k].push({
        correlation: correlation(rows.map((r) => r[k]), rows.map((r) => r.actual)),
        error: mean(rows.map((r) => Math.abs(r[k] - r.actual))),
        captain: best[0].actual,
        top10: mean(best.slice(0, 10).map((r) => r.actual)),
        top30: mean(best.slice(0, 30).map((r) => r.actual)),
      });
    });
  }
  const summary = Object.fromEntries(Object.entries(methods).map(([k, list]) => [k, Object.fromEntries(Object.keys(list[0]).map((m) => [m, Number(mean(list.map((x) => x[m])).toFixed(3))]))]));
  return { weeks: last - from + 1, bias: Number(mean(bias).toFixed(3)), summary };
}

module.exports = { backtest };

if (require.main === module) {
  const { get } = require('./syncSquads');
  const { loadLive } = require('./scoutData');
  (async () => {
    const [boot, fixtures] = await Promise.all([get('bootstrap-static/'), get('fixtures/')]);
    const result = backtest({ players: boot.elements, teams: boot.teams, fixtures, live: await loadLive(boot) });
    console.log(`Tested on ${result.weeks} past gameweeks (average over-estimate: ${result.bias} points)`);
    console.table(result.summary);
  })().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
