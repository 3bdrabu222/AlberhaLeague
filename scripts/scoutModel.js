/*
 * Expected-points model for the private scout page.
 *
 * Every fixture is broken into the things FPL pays for: minutes, goals, assists, clean
 * sheets, saves, bonus, defensive contributions, minus cards and goals conceded. Rates come
 * from expected goals and assists in past gameweeks (recent ones count more), pulled towards
 * the average for the position when a player has few minutes, and scaled by the opponent.
 *
 * Check it against past gameweeks with: npm run scout-test
 */
const GOAL = { 1: 10, 2: 6, 3: 5, 4: 4 };
const CLEAN = { 1: 4, 2: 4, 3: 1, 4: 0 };
const DEFCON_AT = { 2: 10, 3: 12, 4: 12 };

const RECENCY = 0.93; // weight of each gameweek relative to the one after it
const MINUTES_RECENCY = 0.7; // starting places change faster than quality does
const PRIOR_90S = 4; // "average player" matches mixed into every rate
const TEAM_PRIOR = 5; // same idea for team strength
const HOME = 1.12;

const num = (v) => Number(v) || 0;
const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

/**
 * players: bootstrap elements; teams: bootstrap teams; fixtures: all fixtures;
 * live: { gameweek: live elements }; upTo: last gameweek the model may look at.
 */
function buildModel({ players, teams, fixtures, live, upTo }) {
  const weeks = Array.from({ length: upTo }, (_, i) => i + 1).filter((w) => live[w]);
  const byWeek = Object.fromEntries(weeks.map((w) => [w, new Map(live[w].map((e) => [e.id, e.stats]))]));
  const teamOf = new Map(players.map((p) => [p.id, p.team]));
  const played = fixtures.filter((f) => f.event && f.event <= upTo && byWeek[f.event]);

  // --- Team strength: expected goals created and allowed, relative to the league.
  const created = {}; // team -> week -> xG
  weeks.forEach((w) => byWeek[w].forEach((s, id) => {
    const t = teamOf.get(id);
    if (!t) return;
    created[t] = created[t] || {};
    created[t][w] = (created[t][w] || 0) + num(s.expected_goals);
  }));
  const gamesIn = (t, w) => played.filter((f) => f.event === w && (f.team_h === t || f.team_a === t)).length || 1;
  const log = {};
  teams.forEach((t) => (log[t.id] = { att: 0, def: 0, n: 0 }));
  let total = 0, count = 0;
  played.forEach((f) => {
    const weight = RECENCY ** (upTo - f.event);
    [[f.team_h, f.team_a, HOME], [f.team_a, f.team_h, 1 / HOME]].forEach(([a, b, venue]) => {
      const xg = ((created[a] || {})[f.event] || 0) / gamesIn(a, f.event) / venue;
      log[a].att += xg * weight;
      log[b].def += xg * weight;
      log[a].n += weight;
      total += xg * weight;
      count += weight;
    });
  });
  const average = count ? total / count : 1.35;
  const attack = {}, defence = {}; // 1 = league average; defence above 1 leaks goals
  teams.forEach((t) => {
    const l = log[t.id];
    attack[t.id] = (l.att + TEAM_PRIOR * average) / (l.n + TEAM_PRIOR) / average;
    defence[t.id] = (l.def + TEAM_PRIOR * average) / (l.n + TEAM_PRIOR) / average;
  });

  // --- Player rates per 90 minutes.
  const KEYS = ['xg', 'xa', 'bonus', 'saves', 'cards', 'defcon'];
  const raw = players.map((p) => {
    const r = { p, n90: 0, goals: 0, assists: 0, rate: Object.fromEntries(KEYS.map((k) => [k, 0])), p60: 0, p1: 0, mins: [] };
    let mw = 0;
    weeks.forEach((w) => {
      const s = byWeek[w].get(p.id);
      const mWeight = MINUTES_RECENCY ** (upTo - w);
      mw += mWeight;
      if (!s || !s.minutes) return;
      r.mins.push([w, s.minutes]);
      r.p60 += mWeight * (s.minutes >= 60 ? 1 : 0);
      r.p1 += mWeight;
      const weight = RECENCY ** (upTo - w);
      r.n90 += (s.minutes / 90) * weight;
      r.rate.xg += num(s.expected_goals) * weight;
      r.rate.xa += num(s.expected_assists) * weight;
      r.rate.bonus += s.bonus * weight;
      r.rate.saves += s.saves * weight;
      r.rate.cards += (s.yellow_cards + 3 * s.red_cards) * weight;
      const at = DEFCON_AT[p.element_type];
      r.rate.defcon += at && num(s.defensive_contribution) >= at ? weight : 0;
      r.goals += s.goals_scored;
      r.assists += s.assists;
    });
    r.p60 = mw ? r.p60 / mw : 0;
    r.p1 = mw ? r.p1 / mw : 0;
    return r;
  });
  const norm = {};
  [1, 2, 3, 4].forEach((pos) => {
    const group = raw.filter((r) => r.p.element_type === pos);
    const n = sum(group, (r) => r.n90) || 1;
    norm[pos] = Object.fromEntries(KEYS.map((k) => [k, sum(group, (r) => r.rate[k]) / n]));
  });
  // FPL credits more assists than xA suggests; learn the ratio from the data itself.
  const allAssists = sum(raw, (r) => r.assists), allXa = sum(weeks, (w) => sum([...byWeek[w].values()], (s) => num(s.expected_assists)));
  const assistFactor = allXa > 20 ? allAssists / allXa : 1.2;

  const info = new Map(raw.map((r) => {
    const rate = Object.fromEntries(KEYS.map((k) => [k, (r.rate[k] + PRIOR_90S * norm[r.p.element_type][k]) / (r.n90 + PRIOR_90S)]));
    const strength = attack[r.p.team] || 1;
    // Rates already include the player's own team; keep them as they are and only swap the opponent.
    return [r.p.id, { ...r, rate, strength }];
  }));

  /** Expected points for one player in one fixture, with the parts that make it up. */
  const inFixture = (id, fixture, availability = 1) => {
    const r = info.get(id);
    const pos = r.p.element_type;
    const home = fixture.team_h === r.p.team;
    const opp = home ? fixture.team_a : fixture.team_h;
    const venue = home ? HOME : 1 / HOME;
    const p60 = r.p60 * availability, p1 = Math.max(r.p1, r.p60) * availability;
    const minutes = p60 * 86 + (p1 - p60) * 25;
    const share = minutes / 90;
    const going = (defence[opp] || 1) * venue;
    const against = average * (attack[opp] || 1) * (defence[r.p.team] || 1) / venue;
    const parts = {
      minutes: p60 * 2 + (p1 - p60),
      goals: r.rate.xg * going * share * GOAL[pos],
      assists: r.rate.xa * assistFactor * going * share * 3,
      clean: p60 * Math.exp(-against) * CLEAN[pos],
      saves: pos === 1 ? (r.rate.saves * share * (attack[opp] || 1)) / 3 * 0.85 : 0,
      bonus: r.rate.bonus * share * (0.5 + 0.5 * going),
      defcon: pos === 1 ? 0 : r.rate.defcon * share * 2,
      minus: -(r.rate.cards * share) - (pos <= 2 ? p60 * Math.max(0, against / 2 - 0.25 * (1 - Math.exp(-2 * against))) : 0),
    };
    return { points: sum(Object.values(parts), (v) => v), parts, opp, home, cleanChance: Math.exp(-against), against };
  };

  return { inFixture, info, attack, defence, average };
}

module.exports = { buildModel };
