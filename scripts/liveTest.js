/* Compares the live points with the official ones: every finished gameweek, and the running one. */
const fs = require('fs');
const path = require('path');
const { get } = require('./syncSquads');
const { liveData } = require('./liveData');
const { playerStates, scoreTeam } = require('./liveScore');

(async () => {
  const entries = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/data/fplTeams.json'), 'utf8'));
  const [boot, all] = await Promise.all([get('bootstrap-static/'), get('fixtures/')]);
  const teamOf = Object.fromEntries(boot.elements.map((e) => [e.id, e.team]));
  let right = 0, total = 0;
  const wrong = [];
  const check = (label, mine, official) => {
    total++;
    if (mine === official) right++;
    else wrong.push(`${label}: ${mine}, official ${official}`);
  };
  for (const event of boot.events.filter((e) => e.finished)) {
    const [live, ...teams] = await Promise.all([get(`event/${event.id}/live/`), ...Object.values(entries).map((id) => get(`entry/${id}/event/${event.id}/picks/`))]);
    const state = playerStates({ elements: live.elements, teamOf, fixtures: all.filter((f) => f.event === event.id) });
    teams.forEach((t, i) => t && check(`GW${event.id} manager ${Object.keys(entries)[i]}`, scoreTeam(t.picks, state).points, t.entry_history.points));
  }
  console.log(`Finished gameweeks: ${right}/${total} team scores match.`);

  const now = await liveData(entries);
  if (now.week) {
    right = total = 0;
    await Promise.all(now.teams.map(async (t) => {
      const official = await get(`entry/${entries[t.id]}/`);
      check(`now, manager ${t.id}, gameweek`, t.points + t.cost, official.summary_event_points);
      check(`now, manager ${t.id}, season`, t.total, official.summary_overall_points);
    }));
    console.log(`Gameweek ${now.week} right now: ${right}/${total} match (the official totals can lag a minute or two during matches).`);
  }
  wrong.slice(0, 15).forEach((w) => console.log('  ' + w));
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
