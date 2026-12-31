/*
 * A manager's gameweek once its matches are over, without waiting for the official site to add it up:
 * it can take many hours to refresh team totals and make the automatic substitutions.
 *
 * data: official picks answer; stats: { player: live stats }; posOf: { player: 1 GK, 2 DEF, 3 MID, 4 FWD }
 */
const LEAST = { 1: 1, 2: 3, 3: 2, 4: 1 };

function settle(data, stats, posOf) {
  const picks = data.picks.map((p) => ({ ...p })).sort((a, b) => a.position - b.position);
  const subs = [...data.automatic_subs];
  const s = (p) => stats[p.element] || {};
  // A card without playing counts as having played.
  const played = (p) => s(p).minutes > 0 || s(p).yellow_cards > 0 || s(p).red_cards > 0;

  // The armband first: it passes to the vice-captain only if he played.
  const captain = picks.find((p) => p.is_captain);
  const vice = picks.find((p) => p.is_vice_captain);
  if (captain && vice && captain.multiplier > 1 && !played(captain) && played(vice)) {
    vice.multiplier = captain.multiplier;
    captain.multiplier = data.active_chip === 'bboost' ? 1 : 0;
  }

  if (data.active_chip !== 'bboost') {
    const used = new Set(subs.map((x) => x.element_out));
    for (let on = 11; on < picks.length; on++) {
      const sub = picks[on];
      if (used.has(sub.element) || !played(sub)) continue;
      const off = picks.findIndex((p, i) => {
        if (i > 10 || played(p)) return false;
        const from = posOf[p.element], to = posOf[sub.element];
        if (from === to) return true;
        if (from === 1 || to === 1) return false;
        return picks.slice(0, 11).filter((x) => posOf[x.element] === from).length > LEAST[from];
      });
      if (off < 0) continue;
      const out = picks[off];
      subs.push({ element_in: sub.element, element_out: out.element });
      used.add(out.element);
      picks[off] = { ...sub, position: out.position, multiplier: Math.max(1, sub.multiplier) };
      picks[on] = { ...out, position: sub.position, multiplier: 0 };
    }
  }

  const points = (p) => s(p).total_points ?? 0;
  return {
    ...data,
    picks,
    automatic_subs: subs,
    entry_history: {
      ...data.entry_history,
      points: picks.reduce((sum, p) => sum + points(p) * p.multiplier, 0),
      points_on_bench: picks.filter((p) => !p.multiplier && p.position > 11).reduce((sum, p) => sum + points(p), 0),
    },
  };
}

module.exports = { settle };
