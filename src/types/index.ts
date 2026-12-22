export interface Player {
  id: number;
  name: string;
  nameAr?: string;
  teamName?: string;
  totalPoints: number;
}

export interface WeeklyScore {
  playerId: number;
  playerName: string;
  teamName?: string;
  points: number;
  property?: string;
  negatives?: number;
}
