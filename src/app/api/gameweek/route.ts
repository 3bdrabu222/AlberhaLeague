import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { fetchWeek, syncSquads } from '../../../../scripts/syncSquads';

/** Lineups are a bonus: if the FPL site is down, the gameweek is still saved. */
const refreshLineups = async () => {
  try {
    await syncSquads();
    return 'Lineups refreshed.';
  } catch (error) {
    console.error('Lineup sync failed:', error);
    return 'Lineups could not be refreshed; run "npm run sync" later.';
  }
};

/** The official numbers for ?week=N, used to fill the admin form. */
export async function GET(request: NextRequest) {
  try {
    return NextResponse.json(await fetchWeek(Number(request.nextUrl.searchParams.get('week'))));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, week, data } = body;

    // Read current data files
    const playersPath = path.join(process.cwd(), 'src/data/players.json');
    const weeksPath = path.join(process.cwd(), 'src/data/weeks.json');

    const playersData = JSON.parse(fs.readFileSync(playersPath, 'utf8'));
    const weeksData = JSON.parse(fs.readFileSync(weeksPath, 'utf8'));

    // Weeks line up with official gameweek numbers, so they are added and removed only at the end.
    const lastWeek = Object.keys(weeksData).length;
    if ((action === 'add' && week !== lastWeek + 1) || (action === 'delete' && week !== lastWeek)) {
      return NextResponse.json({ error: `The last saved gameweek is ${lastWeek}. Reload the page.` }, { status: 409 });
    }

    if (action === 'add') {
      // Add new gameweek
      const weekKey = `week${week}`;
      
      // Sort data by points
      const sortedData = [...data].sort((a, b) => b.points - a.points);
      weeksData[weekKey] = sortedData;

      // Update player totals (including transfer costs)
      data.forEach((entry: any) => {
        const player = playersData.players.find((p: any) => p.id === entry.playerId);
        if (player) {
          // Add points and subtract transfer costs (negatives are already negative numbers)
          player.totalPoints += entry.points + (entry.negatives || 0);
        }
      });

      // Re-sort players by total points
      playersData.players.sort((a: any, b: any) => b.totalPoints - a.totalPoints);

      // Save updated data
      fs.writeFileSync(playersPath, JSON.stringify(playersData, null, 2));
      fs.writeFileSync(weeksPath, JSON.stringify(weeksData, null, 2));

      return NextResponse.json({ 
        message: `Gameweek ${week} added successfully! Rankings updated. ${await refreshLineups()}`,
        success: true 
      });

    } else if (action === 'update') {
      // Update existing gameweek
      const weekKey = `week${week}`;
      const oldWeekData = weeksData[weekKey];

      if (!oldWeekData) {
        return NextResponse.json({ 
          error: `Gameweek ${week} not found` 
        }, { status: 404 });
      }

      // Subtract old points from player totals (including transfer costs)
      oldWeekData.forEach((entry: any) => {
        const player = playersData.players.find((p: any) => p.id === entry.playerId);
        if (player) {
          player.totalPoints -= entry.points + (entry.negatives || 0);
        }
      });

      // Add new points to player totals (including transfer costs)
      data.forEach((entry: any) => {
        const player = playersData.players.find((p: any) => p.id === entry.playerId);
        if (player) {
          player.totalPoints += entry.points + (entry.negatives || 0);
        }
      });

      // Sort new week data by points
      const sortedData = [...data].sort((a, b) => b.points - a.points);
      weeksData[weekKey] = sortedData;

      // Re-sort players by total points
      playersData.players.sort((a: any, b: any) => b.totalPoints - a.totalPoints);

      // Save updated data
      fs.writeFileSync(playersPath, JSON.stringify(playersData, null, 2));
      fs.writeFileSync(weeksPath, JSON.stringify(weeksData, null, 2));

      return NextResponse.json({ 
        message: `Gameweek ${week} updated successfully! Rankings updated. ${await refreshLineups()}`,
        success: true 
      });

    } else if (action === 'delete') {
      // Delete gameweek
      const weekKey = `week${week}`;
      const weekToDelete = weeksData[weekKey];

      if (!weekToDelete) {
        return NextResponse.json({ 
          error: `Gameweek ${week} not found` 
        }, { status: 404 });
      }

      // Subtract points from player totals (including transfer costs)
      weekToDelete.forEach((entry: any) => {
        const player = playersData.players.find((p: any) => p.id === entry.playerId);
        if (player) {
          player.totalPoints -= entry.points + (entry.negatives || 0);
        }
      });

      // Delete the week
      delete weeksData[weekKey];

      // Re-sort players by total points
      playersData.players.sort((a: any, b: any) => b.totalPoints - a.totalPoints);

      // Save updated data
      fs.writeFileSync(playersPath, JSON.stringify(playersData, null, 2));
      fs.writeFileSync(weeksPath, JSON.stringify(weeksData, null, 2));

      return NextResponse.json({ 
        message: `Gameweek ${week} deleted successfully!`,
        success: true 
      });
    }

    return NextResponse.json({ 
      error: 'Invalid action' 
    }, { status: 400 });

  } catch (error) {
    console.error('Error processing gameweek:', error);
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Unknown error occurred' 
    }, { status: 500 });
  }
}
