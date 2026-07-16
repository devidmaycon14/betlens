export type Game = {
  id: string;
  league: string;
  country?: string;
  home: string;
  away: string;
  homeLogo?: string;
  awayLogo?: string;
  time?: string;
  countdown?: string;
  oddHome?: string | number;
  oddDraw?: string | number;
  oddAway?: string | number;
  status?: 'PRE' | 'LIVE' | 'FT';
  minute?: string;
  tag?: string;
  leg?: 'first' | 'second' | string;
  competitionType?: string;
  phase?: string;
  round?: string;
  aggregateScore?: string;
  previousLegScore?: string;
  isTwoLeggedCup?: boolean;
  firstLegScore?: string;
  liveStats?: {
    minute?: string;
    possession?: { home: number | null; away: number | null };
    corners?: { home: number | null; away: number | null };
    shots?: { home: number | null; away: number | null };
    dangerousAttacks?: { home: number | null; away: number | null };
  } | null;
  insights: {
    type: 'green' | 'yellow';
    title: string;
    text: string;
  }[];
  statGroups: {
    title: string;
    rows: [string, string][];
  }[];
};

export const countryLabels: Record<string, string> = {
  England: 'Inglaterra',
  Spain: 'Espanha',
  Italy: 'Italia',
  Germany: 'Alemanha',
  Brazil: 'Brasil',
  Argentina: 'Argentina',
  France: 'Franca',
  Portugal: 'Portugal',
  Netherlands: 'Holanda',
  Belgium: 'Belgica',
  'South America': 'America do Sul',
};

export const games: Game[] = [];

export function findGameById(id?: string) {
  return games.find((game) => game.id === id);
}
