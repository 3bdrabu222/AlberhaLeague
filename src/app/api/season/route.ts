import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { get } from '../../../../scripts/syncSquads';

/* League settings and season changes. Writes project files, so it only works on your own computer. */

const DATA = path.join(process.cwd(), 'src/data');
const FILES = ['league', 'players', 'weeks', 'squads', 'scores', 'fplTeams'] as const;
const file = (name: string) => path.join(DATA, `${name}.json`);
const read = (name: string) => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const write = (name: string, value: unknown) =>
  fs.writeFileSync(file(name), name === 'squads' || name === 'scores' ? JSON.stringify(value) : JSON.stringify(value, null, 2));

const fail = (code: string, status = 400) => NextResponse.json({ error: code }, { status });

/** ?team=ID looks up one team; ?league=ID lists everyone in a classic league. */
export async function GET(request: NextRequest) {
  const team = Number(request.nextUrl.searchParams.get('team'));
  const league = Number(request.nextUrl.searchParams.get('league'));
  try {
    if (team) {
      const data = await get(`entry/${team}/`);
      return data
        ? NextResponse.json({ teamName: data.name, manager: `${data.player_first_name} ${data.player_last_name}`.trim() })
        : fail('not-found', 404);
    }
    if (league) {
      const data = await get(`leagues-classic/${league}/standings/`);
      if (!data) return fail('not-found', 404);
      // Before gameweek 1 everyone is still listed under new_entries.
      const rows = [
        ...data.standings.results.map((r: any) => ({ fplId: r.entry, teamName: r.entry_name, manager: r.player_name })),
        ...data.new_entries.results.map((r: any) => ({ fplId: r.entry, teamName: r.entry_name, manager: `${r.player_first_name} ${r.player_last_name}`.trim() })),
      ];
      if (rows.length > 20 || data.standings.has_next || data.new_entries.has_next) return fail('too-big');
      return NextResponse.json({ name: data.league.name, rows });
    }
    return fail('bad-request');
  } catch {
    return fail('offline', 502);
  }
}

interface FormPlayer { id: number | null; name: string; nameAr: string; teamName: string; fplId: number | null; photo?: string | null }

export async function POST(request: NextRequest) {
  if (process.env.VERCEL) return fail('local-only', 403);
  try {
    const body = await request.json();
    const seasons = read('seasons');
    const weeks = read('weeks');
    const played = Object.keys(weeks).length;

    if (body.action === 'undo') {
      const last = seasons.pop();
      if (!last || played > 0) return fail('cannot-undo', 409);
      const archive = path.join(DATA, 'archive', `${last.file}.json`);
      const saved = JSON.parse(fs.readFileSync(archive, 'utf8'));
      FILES.forEach((name) => write(name, saved[name] ?? {}));
      write('seasons', seasons);
      fs.unlinkSync(archive);
      writeManifest(saved.league.name);
      return NextResponse.json({ success: true });
    }

    if (body.action !== 'create' && body.action !== 'edit') return fail('bad-request');

    const current = read('players').players;
    const form: FormPlayer[] = body.players;
    const name = String(body.name || '').trim();
    const season = String(body.season || '').trim();
    const chipDeadline = Number(body.chipDeadline);
    if (!name || !season || !Array.isArray(form) || form.length < 2 || form.length > 20) return fail('bad-request');
    if (!Number.isInteger(chipDeadline) || chipDeadline < 1 || chipDeadline > 37) return fail('bad-request');
    const names = form.map((p) => (p.name.trim() || p.nameAr.trim()).toLowerCase());
    if (names.some((n) => !n) || new Set(names).size !== names.length) return fail('names');
    const linked = form.map((p) => p.fplId).filter(Boolean);
    if (new Set(linked).size !== linked.length) return fail('fpl-duplicate');

    const isNew = body.action === 'create';
    if (!isNew) {
      const kept = new Set(form.map((p) => p.id));
      const hasResults = (id: number) => Object.values(weeks).some((w: any) => w.some((e: any) => e.playerId === id));
      if (current.some((p: any) => !kept.has(p.id) && hasResults(p.id))) return fail('has-results', 409);
    }

    // Ids are never reused, so photos and archived seasons always point at the right person.
    const used = [...current, ...seasons.flatMap((s: any) => s.table)].map((p: any) => p.id);
    let nextId = Math.max(0, ...used) + 1;
    const players = form.map((p) => {
      const old = current.find((c: any) => c.id === p.id);
      return {
        id: old ? old.id : nextId++,
        name: p.name.trim() || p.nameAr.trim(),
        nameAr: p.nameAr.trim() || p.name.trim(),
        teamName: p.teamName.trim(),
        totalPoints: isNew || !old ? 0 : old.totalPoints,
      };
    });

    if (isNew && played > 0) {
      const saved = Object.fromEntries(FILES.map((f) => [f, read(f)]));
      const slug = `${saved.league.season.replace(/[^0-9A-Za-z]+/g, '-')}-${Date.now()}`;
      fs.mkdirSync(path.join(DATA, 'archive'), { recursive: true });
      fs.writeFileSync(path.join(DATA, 'archive', `${slug}.json`), JSON.stringify(saved));
      seasons.push({
        file: slug,
        name: saved.league.name,
        season: saved.league.season,
        weeks: played,
        table: [...current]
          .sort((a: any, b: any) => b.totalPoints - a.totalPoints)
          .map((p: any) => ({ id: p.id, name: p.name, nameAr: p.nameAr, teamName: p.teamName, points: p.totalPoints })),
      });
      write('seasons', seasons);
    }

    if (isNew) {
      write('weeks', {});
      write('squads', { players: {}, weeks: {} });
      write('scores', {});
    }
    write('league', { name, season, chipDeadline, fplLeague: Number(body.fplLeague) || null });
    write('fplTeams', Object.fromEntries(players.flatMap((p, i) => (form[i].fplId ? [[p.id, form[i].fplId]] : []))));
    players.forEach((p, i) => {
      const photo = form[i].photo?.match(/^data:image\/jpeg;base64,(.+)$/);
      if (photo) fs.writeFileSync(path.join(process.cwd(), 'public/players', `player-${p.id}.jpg`), Buffer.from(photo[1], 'base64'));
    });
    write('players', { players: players.sort((a, b) => b.totalPoints - a.totalPoints) });
    writeManifest(name);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Season change failed:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'unknown' }, { status: 500 });
  }
}

/** The name shown when the site is installed on a phone. */
function writeManifest(name: string) {
  const target = path.join(process.cwd(), 'public/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(target, 'utf8'));
  fs.writeFileSync(target, JSON.stringify({ ...manifest, name, short_name: name, description: name }, null, 2));
}
