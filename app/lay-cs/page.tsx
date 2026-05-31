'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { countryLabels, games } from '@/app/data/games';
import { usePersistentState } from '@/components/usePersistentState';

type LayMode = 'pre' | 'live';
type StatusFilter = 'Todos' | 'Ao vivo' | 'Encerrados' | 'Próximos' | 'Favoritos';
type DetailTab = 'Geral' | 'Classificação' | 'Últimos Jogos' | 'Escalação' | 'Placares corretos' | 'X-Score';

const statusFilters: StatusFilter[] = ['Todos', 'Ao vivo', 'Encerrados', 'Próximos', 'Favoritos'];
const detailTabs: DetailTab[] = ['Geral', 'Classificação', 'Últimos Jogos', 'Escalação', 'Placares corretos', 'X-Score'];
const LAY_CS_MODE_KEY = 'betlens:lay-cs:mode';
const LAY_CS_TAB_KEY = 'betlens:lay-cs:tab';
const LAY_CS_FILTER_KEY = 'betlens:lay-cs:filter';
const LAY_CS_GAME_KEY = 'betlens:lay-cs:game';

function readStoredValue<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  if (typeof window === 'undefined') return fallback;
  const stored = window.localStorage.getItem(key) as T | null;
  return stored && allowed.includes(stored) ? stored : fallback;
}

function readStoredText(key: string, fallback = '') {
  if (typeof window === 'undefined') return fallback;
  return window.localStorage.getItem(key) || fallback;
}
const periodFilters = ['FT', '1ª Parte', '2ª Parte'];
const sampleFilters = ['5', '10', '15'];
const locationFilters = ['Casa/Fora', 'Global'];
const competitionFilters = ['Campeonato'];
const targetScores = ['0x0', '1x0', '0x1', '1x1', '2x0'];
const liveScoreOptions = [
  '0 x 0', '0 x 1', '0 x 2', '0 x 3',
  '1 x 0', '1 x 1', '1 x 2', '1 x 3',
  '2 x 0', '2 x 1', '2 x 2', '2 x 3',
  '3 x 0', '3 x 1', '3 x 2', '3 x 3',
];
const xScoreDates = [
  { id: 'hoje', label: 'Hoje', date: '30/05/2026' },
  { id: 'amanha', label: 'Amanhã', date: '31/05/2026' },
  { id: 'mais2', label: '+2 dias', date: '01/06/2026' },
  { id: 'mais3', label: '+3 dias', date: '02/06/2026' },
];
const xScoreLevels = [
  { id: 'baixo', label: 'Baixo', hint: '≤ 5%' },
  { id: 'moderado', label: 'Moderado', hint: '5,1%–9%' },
  { id: 'alto', label: 'Alto', hint: '≥ 9,1%' },
];
const xScoreGroups = [
  { title: 'EMPATES', tone: 'draw', scores: ['0 x 0', '1 x 1', '2 x 2', '3 x 3', 'Outro empate'] },
  { title: 'VITÓRIA CASA', tone: 'home', scores: ['1 x 0', '2 x 0', '2 x 1', '3 x 0', '3 x 1', '3 x 2', 'Outra vitória casa'] },
  { title: 'VITÓRIA VISITANTE', tone: 'away', scores: ['0 x 1', '0 x 2', '1 x 2', '0 x 3', '1 x 3', '2 x 3', 'Outra vitória visitante'] },
];

const layExtraGames = [
  {
    id: 'porto-braga-laycs',
    league: 'Liga Portugal',
    country: 'Portugal',
    home: 'Porto',
    away: 'Braga',
    homeLogo: 'https://crests.football-data.org/503.png',
    awayLogo: 'https://crests.football-data.org/5613.png',
    time: '17:45',
    countdown: '03:10:00',
    oddHome: '1.72',
    oddDraw: '3.55',
    oddAway: '4.80',
    status: 'PRE' as const,
    tag: 'Jogo de Liga.',
    insights: [
      { type: 'green' as const, title: 'Mandante forte!', text: 'Porto costuma iniciar pressionando em casa.' },
      { type: 'yellow' as const, title: 'Visitante competitivo!', text: 'Braga pode criar perigo em transições.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitória Porto', '58%'], ['Empate', '24%'], ['Vitória Braga', '18%'], ['Confiança da leitura', '83/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '78%'], ['Over 2.5 gols', '54%'], ['Ambas marcam', '51%'], ['Gol no 2 tempo', '69%']] },
      { title: 'Força Recente', rows: [['Mandante em casa', 'Alta'], ['Visitante fora', 'Média'], ['Pressão ofensiva', 'Forte'], ['Risco de zebra', 'Médio']] },
    ],
  },
  {
    id: 'psg-lyon-laycs',
    league: 'Ligue 1',
    country: 'France',
    home: 'PSG',
    away: 'Lyon',
    homeLogo: 'https://crests.football-data.org/524.png',
    awayLogo: 'https://crests.football-data.org/523.png',
    time: '19:30',
    countdown: '05:20:00',
    oddHome: '1.48',
    oddDraw: '4.30',
    oddAway: '6.10',
    status: 'PRE' as const,
    tag: 'Jogo de Liga.',
    insights: [
      { type: 'green' as const, title: 'Favorito dominante!', text: 'PSG tem controle técnico e volume ofensivo.' },
      { type: 'green' as const, title: 'Lay CS com proteção!', text: 'Odd alta no placar correto pode abrir oportunidade.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitória PSG', '66%'], ['Empate', '20%'], ['Vitória Lyon', '14%'], ['Confiança da leitura', '86/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '85%'], ['Over 2.5 gols', '64%'], ['Ambas marcam', '48%'], ['Gol no 2 tempo', '75%']] },
      { title: 'Força Recente', rows: [['Mandante em casa', 'Muito alta'], ['Visitante fora', 'Média baixa'], ['Pressão ofensiva', 'Muito forte'], ['Risco de zebra', 'Baixo']] },
    ],
  },
  {
    id: 'benfica-sporting-laycs',
    league: 'Liga Portugal',
    country: 'Portugal',
    home: 'Benfica',
    away: 'Sporting',
    homeLogo: 'https://crests.football-data.org/1903.png',
    awayLogo: 'https://crests.football-data.org/498.png',
    time: '20:15',
    countdown: '06:40:00',
    oddHome: '2.12',
    oddDraw: '3.25',
    oddAway: '3.40',
    status: 'PRE' as const,
    tag: 'Clássico nacional.',
    insights: [
      { type: 'yellow' as const, title: 'Clássico equilibrado!', text: 'O placar correto tende a ser mais sensível ao momento.' },
      { type: 'green' as const, title: 'Boa leitura ao vivo!', text: 'Pressão e finalizações podem confirmar o lay.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitória Benfica', '42%'], ['Empate', '30%'], ['Vitória Sporting', '28%'], ['Confiança da leitura', '78/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '74%'], ['Over 2.5 gols', '49%'], ['Ambas marcam', '56%'], ['Gol no 2 tempo', '67%']] },
      { title: 'Força Recente', rows: [['Mandante em casa', 'Alta'], ['Visitante fora', 'Alta'], ['Pressão ofensiva', 'Moderada'], ['Risco de zebra', 'Médio']] },
    ],
  },
];

function scoreForIndex(index: number) {
  return targetScores[index % targetScores.length];
}

function layOdd(index: number, baseOdd?: string | number) {
  const odd = Number(baseOdd || 3.5);
  return (odd + 6.2 + index * 0.72).toFixed(2);
}

function layScore(index: number, isLive: boolean) {
  return Math.max(72, 94 - index * 4 + (isLive ? 3 : 0));
}

function riskLabel(score: number) {
  if (score >= 88) return 'Baixo';
  if (score >= 80) return 'Médio';
  return 'Alto';
}

type CorrectScoreRow = {
  label: string;
  probability: number;
  level: 'Alto' | 'Moderado' | 'Baixo';
  direction: 'up' | 'neutral' | 'down';
  layOdd: string;
  stake: string;
  liability: string;
};

function parseDecimal(value: string | number | undefined, fallback: number) {
  const parsed = Number(String(value ?? '').replace(',', '.').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function formatDecimal(value: number, digits = 2) {
  return value.toFixed(digits);
}

function stakeFromLiability(oddValue?: string, liabilityValue?: string) {
  const marketOdd = parseDecimal(oddValue, 2);
  const liability = parseDecimal(liabilityValue, 0);
  const divisor = Math.max(0.01, marketOdd - 1);
  return liability > 0 ? liability / divisor : 0;
}

function calculateLayScoreEv(row: CorrectScoreRow, oddValue?: string, stakeValue?: string) {
  const marketOdd = parseDecimal(oddValue, Number(row.layOdd));
  const stake = parseDecimal(stakeValue, Number(row.stake));
  const impliedProbability = marketOdd > 0 ? 100 / marketOdd : 0;
  const betLensProbability = row.probability / 100;
  const evPercent = (1 - betLensProbability * marketOdd) * 100;
  const liability = stake * Math.max(0, marketOdd - 1);
  const fairOdd = row.probability > 0 ? 100 / row.probability : 0;

  return {
    marketOdd,
    stake,
    impliedProbability,
    betLensProbability: row.probability,
    fairOdd,
    evPercent,
    liability,
    isPositive: evPercent > 0,
  };
}

function poisson(lambda: number, goals: number) {
  let factorial = 1;
  for (let index = 2; index <= goals; index++) factorial *= index;
  return (Math.exp(-lambda) * Math.pow(lambda, goals)) / factorial;
}

function buildCorrectScores(game: any): CorrectScoreRow[] {
  const homeOdd = Number(game?.oddHome || 2);
  const drawOdd = Number(game?.oddDraw || 3.4);
  const awayOdd = Number(game?.oddAway || 3.2);
  const over15 = readPercent(game, ['over 1.5'], 76) / 100;
  const over25 = readPercent(game, ['over 2.5'], 54) / 100;
  const btts = readPercent(game, ['ambas', 'btts'], 52) / 100;
  const confidence = readConfidence(game, 82) / 100;

  const homePower = Math.max(0.72, Math.min(2.75, 2.25 / Math.max(1.25, homeOdd)));
  const awayPower = Math.max(0.55, Math.min(2.25, 2.05 / Math.max(1.25, awayOdd)));
  const drawWeight = Math.max(0.78, Math.min(1.22, 3.6 / Math.max(2.6, drawOdd)));
  const goalTempo = 0.85 + over15 * 0.34 + over25 * 0.46;
  const liveBoost = game?.status === 'LIVE' ? 1.08 : 1;
  const homeLambda = Math.max(0.45, homePower * goalTempo * liveBoost);
  const awayLambda = Math.max(0.35, awayPower * goalTempo * (0.92 + btts * 0.14));

  function adjustedScoreProbability(home: number, away: number) {
    let probability = poisson(homeLambda, home) * poisson(awayLambda, away) * 100;
    if (home === away) probability *= drawWeight;
    if (home > 0 && away > 0) probability *= 0.82 + btts * 0.38;
    if (home + away >= 3) probability *= 0.82 + over25 * 0.34;
    probability *= 0.92 + confidence * 0.12;
    return Math.max(0.1, probability);
  }

  function makeRow(label: string, probability: number): CorrectScoreRow {
    const safeProbability = Math.max(0.1, probability);
    const layOdd = Math.max(3.5, Math.min(80, 100 / Math.max(0.45, safeProbability) + 1.1));
    const stake = 10;
    const liability = stake * (layOdd - 1);

    return {
      label,
      probability: Number(safeProbability.toFixed(1)),
      level: safeProbability >= 8 ? 'Alto' : safeProbability >= 5 ? 'Moderado' : 'Baixo',
      direction: safeProbability >= 8 ? 'up' : safeProbability >= 5 ? 'neutral' : 'down',
      layOdd: layOdd.toFixed(2),
      stake: stake.toFixed(2),
      liability: liability.toFixed(2),
    };
  }

  const fixedScores = [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 0],
    [2, 1],
    [2, 2],
    [2, 3],
    [3, 0],
    [3, 1],
    [3, 2],
    [3, 3],
  ] as const;

  const rows = fixedScores.map(([home, away]) => makeRow(home + '-' + away, adjustedScoreProbability(home, away)));

  let otherHomeWin = 0;
  let otherAwayWin = 0;
  let otherDraw = 0;

  for (let home = 0; home <= 7; home++) {
    for (let away = 0; away <= 7; away++) {
      const isFixed = fixedScores.some(([fixedHome, fixedAway]) => fixedHome === home && fixedAway === away);
      if (isFixed) continue;
      const probability = adjustedScoreProbability(home, away);
      if (home > away) otherHomeWin += probability;
      if (away > home) otherAwayWin += probability;
      if (home === away) otherDraw += probability;
    }
  }

  return [
    ...rows,
    makeRow('QUALQUER OUTRA VITÓRIA EM CASA', otherHomeWin),
    makeRow('QUALQUER OUTRA VITÓRIA DE VISITANTE', otherAwayWin),
    makeRow('QUALQUER OUTRO EMPATE', otherDraw),
  ];
}

type LineupTeamMode = 'home' | 'away';

type LineupPlayer = {
  number: number;
  name: string;
  rating: string;
  position: 'G' | 'D' | 'M' | 'A';
  goals: number;
  assists: number;
  cards: number;
  reds: number;
  age: number;
};

const lineupNameBank: Record<string, string[]> = {
  Arsenal: ['David Raya', 'William Saliba', 'Gabriel Magalhaes', 'Ben White', 'Declan Rice', 'Martin Odegaard', 'Bukayo Saka', 'Gabriel Martinelli', 'Kai Havertz', 'Leandro Trossard', 'Gabriel Jesus'],
  Chelsea: ['Robert Sanchez', 'Reece James', 'Levi Colwill', 'Marc Cucurella', 'Moises Caicedo', 'Enzo Fernandez', 'Cole Palmer', 'Nicolas Jackson', 'Pedro Neto', 'Christopher Nkunku', 'Raheem Sterling'],
  Barcelona: ['Marc-Andre ter Stegen', 'Jules Kounde', 'Pau Cubarsi', 'Alejandro Balde', 'Frenkie de Jong', 'Pedri', 'Gavi', 'Lamine Yamal', 'Raphinha', 'Robert Lewandowski', 'Ferran Torres'],
  Valencia: ['Giorgi Mamardashvili', 'Thierry Correia', 'Cristhian Mosquera', 'Jose Gaya', 'Pepelu', 'Javi Guerra', 'Diego Lopez', 'Hugo Duro', 'Luis Rioja', 'Andre Almeida', 'Dimitri Foulquier'],
  Milan: ['Mike Maignan', 'Theo Hernandez', 'Fikayo Tomori', 'Davide Calabria', 'Tijjani Reijnders', 'Yunus Musah', 'Rafael Leao', 'Christian Pulisic', 'Alvaro Morata', 'Samuel Chukwueze', 'Ismael Bennacer'],
  Lazio: ['Ivan Provedel', 'Adam Marusic', 'Alessio Romagnoli', 'Nicolo Rovella', 'Matteo Guendouzi', 'Mattia Zaccagni', 'Felipe Anderson', 'Taty Castellanos', 'Luis Alberto', 'Pedro', 'Elseid Hysaj'],
  Bayern: ['Manuel Neuer', 'Dayot Upamecano', 'Kim Min-jae', 'Joshua Kimmich', 'Leon Goretzka', 'Jamal Musiala', 'Leroy Sane', 'Harry Kane', 'Kingsley Coman', 'Alphonso Davies', 'Thomas Muller'],
  Dortmund: ['Gregor Kobel', 'Nico Schlotterbeck', 'Mats Hummels', 'Julian Brandt', 'Emre Can', 'Karim Adeyemi', 'Donyell Malen', 'Sebastien Haller', 'Marcel Sabitzer', 'Ramy Bensebaini', 'Marco Reus'],
};

function buildLineupPlayers(team: string, seed: number): LineupPlayer[] {
  const names = lineupNameBank[team] || [
    'Goleiro Titular',
    'Lateral Direito',
    'Zagueiro Central',
    'Lateral Esquerdo',
    'Volante',
    'Meia Central',
    'Meia Ofensivo',
    'Ponta Direita',
    'Centroavante',
    'Ponta Esquerda',
    'Atacante',
  ];
  const positions: LineupPlayer['position'][] = ['G', 'D', 'D', 'D', 'M', 'M', 'M', 'A', 'A', 'A', 'A'];
  const numbers = [1, 3, 5, 6, 8, 10, 11, 17, 19, 22, 27];

  return names.slice(0, 11).map((name, index) => ({
    number: numbers[index] || index + 1,
    name,
    rating: (6.45 + ((seed + index) % 8) * 0.13).toFixed(2).replace('.', ','),
    position: positions[index] || 'M',
    goals: index > 6 ? (seed + index) % 3 : index % 5 === 0 ? 1 : 0,
    assists: index > 4 ? (seed + index + 1) % 4 : 0,
    cards: index % 4 === 0 ? 1 : 0,
    reds: index === 10 && seed % 2 === 0 ? 1 : 0,
    age: 22 + ((seed + index * 3) % 14),
  }));
}

function buildLineup(game: any, side: LineupTeamMode) {
  const teamName = side === 'home' ? game?.home : game?.away;
  const sourceLineups = game?.lineups;
  const officialPlayers = sourceLineups?.[side]?.starters || sourceLineups?.[side];
  const hasOfficial = Array.isArray(officialPlayers) && officialPlayers.length > 0;

  return {
    teamName,
    source: hasOfficial ? (sourceLineups?.source || 'Sofascore/FotMob') : 'Provável',
    status: hasOfficial ? 'Escalação oficial' : 'Aguardando escalação oficial',
    players: hasOfficial ? officialPlayers : buildLineupPlayers(teamName, side === 'home' ? 2 : 7),
  };
}

type LastTeamMode = 'home' | 'away' | 'h2h';
type LastScopeMode = 'Geral' | 'Casa' | 'Fora';

function buildLastMatches(game: any, teamMode: LastTeamMode, scope: LastScopeMode) {
  const home = game?.home || 'Mandante';
  const away = game?.away || 'Visitante';
  const rivals = ['Palmeiras', 'Estudiantes', 'Athletico PR', 'Vitoria', 'Cruzeiro', 'Botafogo', 'Santos', 'Gremio', 'Fluminense', 'Bragantino'];
  const selectedTeam = teamMode === 'away' ? away : home;
  const isH2h = teamMode === 'h2h';
  const total = isH2h ? 8 : 12;

  return Array.from({ length: total }, (_, index) => {
    const day = String(Math.max(1, 27 - index * 3)).padStart(2, '0');
    const homeSide = scope === 'Casa' || (scope === 'Geral' && index % 2 === 0);
    const leftTeam = isH2h ? (index % 2 === 0 ? home : away) : homeSide ? selectedTeam : rivals[index % rivals.length];
    const rightTeam = isH2h ? (index % 2 === 0 ? away : home) : homeSide ? rivals[index % rivals.length] : selectedTeam;
    const leftGoals = index % 4 === 0 ? 2 : index % 3 === 0 ? 1 : 0;
    const rightGoals = index % 5 === 0 ? 1 : index % 2 === 0 ? 0 : 3;
    const bothScore = leftGoals > 0 && rightGoals > 0;
    const onlyOneScore = (leftGoals > 0 && rightGoals === 0) || (rightGoals > 0 && leftGoals === 0);
    const referenceTeam = isH2h ? home : selectedTeam;
    const referenceGoals = leftTeam === referenceTeam ? leftGoals : rightTeam === referenceTeam ? rightGoals : leftGoals;
    const opponentGoals = leftTeam === referenceTeam ? rightGoals : rightTeam === referenceTeam ? leftGoals : rightGoals;
    const selectedResult = referenceGoals > opponentGoals ? 'Vitória' : referenceGoals < opponentGoals ? 'Derrota' : 'Empate';

    return {
      id: game?.id + '-last-' + teamMode + '-' + scope + '-' + index,
      date: day + '/05/2026 00:30',
      tag: bothScore ? 'Ambos marcaram gol (BTTS)' : onlyOneScore ? 'Apenas um marcou gol' : 'Jogo sem gols',
      leftTeam,
      rightTeam,
      leftGoals,
      rightGoals,
      leftResult: leftGoals > rightGoals ? 'win' : leftGoals < rightGoals ? 'loss' : 'draw',
      rightResult: rightGoals > leftGoals ? 'win' : rightGoals < leftGoals ? 'loss' : 'draw',
      selectedResult,
    };
  });
}

const leagueTeams: Record<string, string[]> = {
  'Premier League': ['Arsenal', 'Chelsea', 'Manchester City', 'Liverpool', 'Tottenham', 'Manchester United', 'Newcastle', 'Aston Villa', 'Brighton', 'West Ham', 'Crystal Palace', 'Everton', 'Fulham', 'Brentford', 'Wolves', 'Bournemouth', 'Leeds', 'Burnley', 'Sunderland', 'Nottingham Forest'],
  'La Liga': ['Barcelona', 'Valencia', 'Real Madrid', 'Atletico Madrid', 'Villarreal', 'Athletic Bilbao', 'Real Sociedad', 'Betis', 'Sevilla', 'Girona', 'Celta Vigo', 'Osasuna', 'Mallorca', 'Getafe', 'Rayo Vallecano', 'Espanyol', 'Levante', 'Alaves', 'Elche', 'Oviedo'],
  'Serie A': ['Milan', 'Lazio', 'Inter', 'Juventus', 'Napoli', 'Roma', 'Atalanta', 'Fiorentina', 'Bologna', 'Torino', 'Genoa', 'Udinese', 'Monza', 'Parma', 'Cagliari', 'Verona', 'Lecce', 'Como', 'Sassuolo', 'Cremonese'],
  Bundesliga: ['Bayern', 'Dortmund', 'Leverkusen', 'Leipzig', 'Stuttgart', 'Frankfurt', 'Freiburg', 'Wolfsburg', 'Mainz', 'Werder Bremen', 'Augsburg', 'Hoffenheim', 'Union Berlin', 'Gladbach', 'Heidenheim', 'Hamburg', 'Koln', 'St. Pauli'],
  'Liga Portugal': ['Porto', 'Braga', 'Benfica', 'Sporting', 'Vitoria SC', 'Boavista', 'Casa Pia', 'Famalicao', 'Estoril', 'Rio Ave', 'Moreirense', 'Arouca', 'Gil Vicente', 'Farense', 'Nacional', 'AVS', 'Tondela', 'Alverca'],
  'Ligue 1': ['PSG', 'Lyon', 'Marseille', 'Monaco', 'Lille', 'Nice', 'Lens', 'Rennes', 'Strasbourg', 'Toulouse', 'Nantes', 'Montpellier', 'Brest', 'Auxerre', 'Angers', 'Metz', 'Paris FC', 'Le Havre'],
};

function buildStandings(game: any) {
  const baseTeams = leagueTeams[game?.league] || [game?.home, game?.away, 'Time 3', 'Time 4', 'Time 5', 'Time 6', 'Time 7', 'Time 8', 'Time 9', 'Time 10'].filter(Boolean);
  const ordered = [game?.home, game?.away, ...baseTeams].filter((team, index, arr) => team && arr.indexOf(team) === index);
  const rows = ordered.slice(0, 20).map((team, index) => {
    const played = 17 - (index % 2);
    const wins = Math.max(1, 12 - Math.floor(index * 0.58));
    const draws = 2 + (index % 5);
    const losses = Math.max(1, played - wins - draws);
    const goalsFor = Math.max(15, 32 - index + (team === game?.home ? 2 : 0));
    const goalsAgainst = Math.max(12, 14 + index + (team === game?.away ? 1 : 0));
    const gd = goalsFor - goalsAgainst;
    const points = wins * 3 + draws;
    const formSeed = ['win', 'draw', 'loss', 'win', 'win'];
    const form = Array.from({ length: 5 }, (_, formIndex) => formSeed[(index + formIndex) % formSeed.length]);

    return {
      position: index + 1,
      team,
      played,
      wins,
      draws,
      losses,
      goalsFor,
      goalsAgainst,
      gd,
      points,
      form,
      isMatchTeam: team === game?.home || team === game?.away,
    };
  });

  return rows.sort((a, b) => b.points - a.points || b.gd - a.gd).map((row, index) => ({
    ...row,
    position: index + 1,
  }));
}

function clampPercent(value: number) {
  return Math.max(4, Math.min(99, Math.round(value)));
}

function readPercent(game: any, labels: string[], fallback: number) {
  const groups = game?.statGroups || [];
  for (const group of groups) {
    for (const [label, value] of group.rows || []) {
      const normalized = String(label).toLowerCase();
      if (labels.some((item) => normalized.includes(item))) {
        const parsed = Number(String(value).replace(/[^0-9.,-]/g, '').replace(',', '.'));
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
  }
  return fallback;
}

function readConfidence(game: any, fallback: number) {
  const groups = game?.statGroups || [];
  for (const group of groups) {
    for (const [label, value] of group.rows || []) {
      if (String(label).toLowerCase().includes('confianca')) {
        const parsed = Number(String(value).split('/')[0].replace(/[^0-9.,-]/g, '').replace(',', '.'));
        if (!Number.isNaN(parsed)) return parsed;
      }
    }
  }
  return fallback;
}

function buildGeneralPrediction(game: any, period: string, sample: string, location: string, competitionOnly: boolean) {
  const sampleSize = Number(sample) || 10;
  const periodFactor = period === 'FT' ? 1 : period === '1ª Parte' ? 0.54 : 0.62;
  const sampleFactor = sampleSize === 5 ? 0.93 : sampleSize === 15 ? 1.06 : 1;
  const locationFactor = location === 'Casa/Fora' ? 1.05 : 0.98;
  const competitionFactor = competitionOnly ? 1.02 : 0.96;
  const totalFactor = periodFactor * sampleFactor * locationFactor * competitionFactor;

  const over15 = readPercent(game, ['over 1.5'], 76);
  const over25 = readPercent(game, ['over 2.5'], 54);
  const btts = readPercent(game, ['ambas', 'btts'], 52);
  const confidence = readConfidence(game, 82);
  const homeOdd = Number(game?.oddHome || 2);
  const awayOdd = Number(game?.oddAway || 3);
  const homeStrength = clampPercent(100 / Math.max(1.2, homeOdd) + confidence * 0.42);
  const awayStrength = clampPercent(100 / Math.max(1.2, awayOdd) + confidence * 0.22);

  const overs = [
    ['Over 0.5', clampPercent((over15 + 20) * totalFactor), clampPercent((over15 + 10) * totalFactor), 0],
    ['Over 1.5', clampPercent(over15 * totalFactor), clampPercent((over15 - 8) * totalFactor), 0],
    ['Over 2.5', clampPercent(over25 * totalFactor), clampPercent((over25 - 6) * totalFactor), 0],
    ['Over 3.5', clampPercent((over25 - 22) * totalFactor), clampPercent((over25 - 18) * totalFactor), 0],
  ].map(([label, home, away]) => {
    const gameValue = clampPercent((Number(home) + Number(away)) / 2);
    return [label, home + '%', away + '%', gameValue + '%'];
  });

  const homeGoalsFor = Math.max(0.4, (homeStrength / 48) * periodFactor * (location === 'Casa/Fora' ? 1.08 : 1)).toFixed(1);
  const awayGoalsFor = Math.max(0.3, (awayStrength / 55) * periodFactor).toFixed(1);
  const homeGoalsAgainst = Math.max(0.4, (awayStrength / 62) * periodFactor).toFixed(1);
  const awayGoalsAgainst = Math.max(0.5, (homeStrength / 55) * periodFactor).toFixed(1);

  const stats = [
    ['Média de gols marcados', homeGoalsFor, awayGoalsFor],
    ['Média de gols sofridos', homeGoalsAgainst, awayGoalsAgainst],
    ['Média de gols', (Number(homeGoalsFor) + Number(homeGoalsAgainst)).toFixed(1), (Number(awayGoalsFor) + Number(awayGoalsAgainst)).toFixed(1)],
    ['Primeiro a marcar', clampPercent(homeStrength * totalFactor) + '%', clampPercent(awayStrength * totalFactor) + '%'],
    ['Jogos sem marcar', clampPercent(100 - homeStrength * 0.84) + '%', clampPercent(100 - awayStrength * 0.88) + '%'],
    ['Jogos sem sofrer', clampPercent(100 - Number(homeGoalsAgainst) * 28) + '%', clampPercent(100 - Number(awayGoalsAgainst) * 28) + '%'],
    ['BTTS', clampPercent(btts * totalFactor) + '%', clampPercent((btts + 3) * totalFactor) + '%'],
  ];

  const ranges = ['0-15', '16-30', '31-45', '46-60', '61-75', '76-90'];
  const goals = ranges.map((range, index) => {
    const homeTotal = Math.max(0, Math.round((homeStrength / 28 + index * 0.55) * periodFactor * sampleSize / 10));
    const awayTotal = Math.max(0, Math.round((awayStrength / 30 + index * 0.48) * periodFactor * sampleSize / 10));
    const homeMade = Math.max(0, Math.round(homeTotal * 0.58));
    const awayMade = Math.max(0, Math.round(awayTotal * 0.55));
    const homeSuffered = Math.max(0, homeTotal - homeMade);
    const awaySuffered = Math.max(0, awayTotal - awayMade);
    const homePercent = clampPercent((homeTotal / Math.max(1, sampleSize * 2.2)) * 100);
    const awayPercent = clampPercent((awayTotal / Math.max(1, sampleSize * 2.2)) * 100);
    return [homePercent + '%', homeMade, homeSuffered, homeTotal, range, awayMade, awaySuffered, awayTotal, awayPercent + '%'];
  });

  return { overs, stats, goals };
}

function statValue(seed: number, side: 'home' | 'away') {
  const base = side === 'home' ? seed : Math.max(1, seed - 2);
  return base;
}

function parseScoreText(score: string) {
  const parts = score.split(' x ').map((item) => Number(item.trim()));
  if (parts.length !== 2 || parts.some((item) => !Number.isFinite(item))) {
    return { home: 0, away: 0 };
  }
  return { home: parts[0], away: parts[1] };
}

function parseMinute(value?: string) {
  const parsed = Number(String(value || '').replace(/[^0-9]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(90, parsed) : 45;
}

function parseLiveClock(value?: string) {
  const raw = String(value || '').trim();
  const added = raw.match(/(\d{1,3})\s*\+\s*(\d{1,2})/);
  if (added) {
    const base = Number(added[1]);
    const extra = Number(added[2]);
    return {
      minute: Math.min(90, Number.isFinite(base) ? base : 90),
      added: Number.isFinite(extra) ? extra : 0,
      isAddedTime: true,
      label: (Number.isFinite(base) ? base : 90) + '+' + (Number.isFinite(extra) ? extra : 0) + "'",
    };
  }

  const parsed = Number(raw.replace(/[^0-9]/g, ''));
  const minute = Number.isFinite(parsed) && parsed > 0 ? Math.min(90, parsed) : 45;
  return {
    minute,
    added: 0,
    isAddedTime: parsed >= 90,
    label: minute + "'",
  };
}

export default function LayCSPage() {
  const [activeMode, setActiveMode] = usePersistentState<LayMode>(LAY_CS_MODE_KEY, 'pre');
  const [activeFilter, setActiveFilter] = usePersistentState<StatusFilter>(LAY_CS_FILTER_KEY, 'Todos');
  const [activeTab, setActiveTab] = usePersistentState<DetailTab>(LAY_CS_TAB_KEY, 'Geral');
  const [search, setSearch] = usePersistentState('betlens:lay-cs:search', '');
  const [selectedDate, setSelectedDate] = usePersistentState('betlens:lay-cs:selected-date', new Date().toISOString().slice(0, 10));
  const [selectedGameId, setSelectedGameId] = usePersistentState(LAY_CS_GAME_KEY, games[0]?.id || '');
  const [generalPeriod, setGeneralPeriod] = usePersistentState('betlens:lay-cs:general-period', 'FT');
  const [generalSample, setGeneralSample] = usePersistentState('betlens:lay-cs:general-sample', '10');
  const [generalLocation, setGeneralLocation] = usePersistentState('betlens:lay-cs:general-location', 'Casa/Fora');
  const [generalCompetition, setGeneralCompetition] = usePersistentState('betlens:lay-cs:general-competition', true);
  const [openLeagues, setOpenLeagues] = usePersistentState<Record<string, boolean>>('betlens:lay-cs:open-leagues', {});
  const [lastTeamMode, setLastTeamMode] = usePersistentState<LastTeamMode>('betlens:lay-cs:last-team-mode', 'home');
  const [lastScope, setLastScope] = usePersistentState<LastScopeMode>('betlens:lay-cs:last-scope', 'Geral');
  const [showAllLastMatches, setShowAllLastMatches] = usePersistentState('betlens:lay-cs:show-all-last', false);
  const [lineupTeamMode, setLineupTeamMode] = usePersistentState<LineupTeamMode>('betlens:lay-cs:lineup-team-mode', 'home');
  const [activeCorrectScore, setActiveCorrectScore] = usePersistentState('betlens:lay-cs:active-correct-score', '');
  const [marketOdds, setMarketOdds] = usePersistentState<Record<string, string>>('betlens:lay-cs:market-odds', {});
  const [layStakes, setLayStakes] = usePersistentState<Record<string, string>>('betlens:lay-cs:lay-stakes', {});
  const [layRisks, setLayRisks] = usePersistentState<Record<string, string>>('betlens:lay-cs:lay-risks', {});
  const [xScoreDate, setXScoreDate] = usePersistentState('betlens:lay-cs:xscore-date', 'hoje');
  const [xScoreLevel, setXScoreLevel] = usePersistentState('betlens:lay-cs:xscore-level', 'baixo');
  const [xScorePick, setXScorePick] = usePersistentState('betlens:lay-cs:xscore-pick', '1 x 1');
  const [xScoreLiveOnly, setXScoreLiveOnly] = usePersistentState('betlens:lay-cs:xscore-live-only', false);
  const [xScoreView, setXScoreView] = usePersistentState<'cards' | 'table'>('betlens:lay-cs:xscore-view', 'table');
  const [xScoreSearched, setXScoreSearched] = usePersistentState('betlens:lay-cs:xscore-searched', false);
  const [liveCurrentScore, setLiveCurrentScore] = usePersistentState('betlens:lay-cs:live-current-score', '0 x 0');
  const [liveTargetScore, setLiveTargetScore] = usePersistentState('betlens:lay-cs:live-target-score', '1 x 1');
  const [liveLayOdd, setLiveLayOdd] = usePersistentState('betlens:lay-cs:live-lay-odd', '');


  const rows = useMemo(() => {
    return [...games, ...layExtraGames]
      .filter(Boolean)
      .map((game, index) => {
        const isLive = game?.status === 'LIVE';
        const score = layScore(index, isLive);

        return {
          ...game,
          isLive,
          targetScore: scoreForIndex(index),
          layOdd: layOdd(index, game.oddDraw),
          layScore: score,
          risk: riskLabel(score),
          favorite: index % 2 === 0,
          protection: score >= 88 ? 'Proteção forte' : score >= 80 ? 'Aguardar confirmação' : 'Entrada seletiva',
        };
      })
      .filter((game) => (activeMode === 'live' ? game.isLive : !game.isLive))
      .filter((game) => {
        const term = search.trim().toLowerCase();
        const matchesSearch =
          term === '' ||
          game.home.toLowerCase().includes(term) ||
          game.away.toLowerCase().includes(term) ||
          game.league.toLowerCase().includes(term);

        if (!matchesSearch) return false;
        if (activeFilter === 'Ao vivo') return game.isLive;
        if (activeFilter === 'Próximos') return !game.isLive;
        if (activeFilter === 'Favoritos') return game.favorite;
        if (activeFilter === 'Encerrados') return false;
        return true;
      });
  }, [activeMode, activeFilter, search]);

  const selectedGame = rows.find((game) => game.id === selectedGameId) || rows[0];

  const correctScoreRows = useMemo(() => {
    return selectedGame ? buildCorrectScores(selectedGame) : [];
  }, [selectedGame]);

  const lineupData = useMemo(() => {
    return selectedGame ? buildLineup(selectedGame, lineupTeamMode) : null;
  }, [selectedGame, lineupTeamMode]);

  const lastMatchesRows = useMemo(() => {
    return selectedGame ? buildLastMatches(selectedGame, lastTeamMode, lastScope) : [];
  }, [selectedGame, lastTeamMode, lastScope]);

  const visibleLastMatches = showAllLastMatches ? lastMatchesRows : lastMatchesRows.slice(0, 6);

  const standingsRows = useMemo(() => {
    return selectedGame ? buildStandings(selectedGame) : [];
  }, [selectedGame]);

  const generalPrediction = useMemo(() => {
    return selectedGame ? buildGeneralPrediction(selectedGame, generalPeriod, generalSample, generalLocation, generalCompetition) : null;
  }, [selectedGame, generalPeriod, generalSample, generalLocation, generalCompetition]);

  const liveLayAnalysis = useMemo(() => {
    if (!selectedGame) return null;

    const current = parseScoreText(liveCurrentScore);
    const target = parseScoreText(liveTargetScore);
    const homeNeeded = target.home - current.home;
    const awayNeeded = target.away - current.away;
    const liveClock = parseLiveClock(selectedGame.minute);
    const minute = liveClock.minute;
    const remaining = liveClock.isAddedTime ? 0 : Math.max(1, 90 - minute);
    const goalsNeeded = Math.max(0, homeNeeded) + Math.max(0, awayNeeded);
    const targetAlive = homeNeeded >= 0 && awayNeeded >= 0;

    const over25 = readPercent(selectedGame, ['over 2.5'], 54);
    const btts = readPercent(selectedGame, ['ambas', 'btts'], 52);
    const confidence = readConfidence(selectedGame, 82);
    const homeOdd = parseDecimal(selectedGame.oddHome, 2);
    const awayOdd = parseDecimal(selectedGame.oddAway, 3);
    const favoriteSide = homeOdd <= awayOdd ? 'home' : 'away';

    const homePressure = Math.max(4, Math.min(100, over25 * 0.48 + btts * 0.18 + (favoriteSide === 'home' ? 17 : 3) + confidence * 0.10));
    const awayPressure = Math.max(4, Math.min(100, over25 * 0.44 + btts * 0.20 + (favoriteSide === 'away' ? 17 : 3) + confidence * 0.09));
    const routePressure = Math.max(0, homeNeeded) * homePressure + Math.max(0, awayNeeded) * awayPressure;
    const pressurePerGoal = goalsNeeded > 0 ? routePressure / goalsNeeded : 100;

    const timeLeftRatio = remaining / 90;
    const timeDecay = Math.pow(timeLeftRatio, Math.max(1.15, goalsNeeded * 0.92));
    const distancePenalty = goalsNeeded === 0 ? 1 : Math.pow(0.58, Math.max(0, goalsNeeded - 1));
    const pressureBoost = Math.max(0.15, Math.min(1.85, pressurePerGoal / 58));
    const betLensProbability = targetAlive
      ? Math.max(0.01, timeDecay * distancePenalty * pressureBoost * 18)
      : 0.01;

    const marketOdd = parseDecimal(liveLayOdd, 0);
    const marketProbability = marketOdd > 0 ? 100 / marketOdd : 0;
    const fairOdd = 100 / Math.max(0.01, betLensProbability);
    const evPercent = marketOdd > 0 ? (1 - (betLensProbability / 100) * marketOdd) * 100 : 0;
    const valueGap = marketOdd > 0 ? fairOdd - marketOdd : 0;
    const timeFavor = Math.max(5, Math.min(100, 100 - timeLeftRatio * 48 + goalsNeeded * 16 + (liveClock.isAddedTime ? 10 : 0)));
    const timeStage = liveClock.isAddedTime ? 'acrescimos' : minute < 30 ? 'frio' : minute < 65 ? 'medio' : 'quente';
    const routeRisk = Math.max(1, Math.min(100, betLensProbability * 4.2 + pressurePerGoal * 0.45));
    const formLayer = Math.max(1, Math.min(100, confidence * 0.72 + over25 * 0.18 + btts * 0.10));
    const squadLayer = Math.max(1, Math.min(100, confidence * 0.64 + (favoriteSide === 'home' ? homePressure : awayPressure) * 0.22 + 8));
    const contextLayer = Math.max(1, Math.min(100, 50 + (selectedGame.isLive ? 10 : 0) + (favoriteSide === 'home' ? 8 : 4) + goalsNeeded * 5));
    const marketLayer = marketOdd > 0 ? Math.max(1, Math.min(100, 100 - Math.min(75, Math.abs(fairOdd - marketOdd) * 1.8))) : 50;
    const inPlayLayer = Math.max(1, Math.min(100, timeFavor * 0.48 + (100 - routeRisk) * 0.34 + pressurePerGoal * 0.18));
    const oddsmakerIndex = Math.round(formLayer * 0.18 + squadLayer * 0.14 + contextLayer * 0.12 + marketLayer * 0.18 + inPlayLayer * 0.38);
    const professionalMargin = 5;
    const dangerousPressure = targetAlive && pressurePerGoal > 76 && goalsNeeded <= 2 && remaining > 15;

    const hasPositiveEv = marketOdd > 0 && evPercent > professionalMargin;
    const decision = marketOdd <= 0
      ? 'Aguardar odd'
      : !targetAlive
        ? 'Boa entrada'
        : hasPositiveEv && !dangerousPressure
          ? 'Entrada EV+'
          : hasPositiveEv && dangerousPressure
            ? 'Aguardar confirmação'
            : 'Sem valor';

    const tone = decision === 'Boa entrada' || decision === 'Entrada EV+' ? 'good' : decision === 'Sem valor' ? 'bad' : 'wait';
    const reason = marketOdd <= 0
      ? 'Digite a odd da exchange para a BetLens comparar o preço do mercado com a probabilidade real estimada.'
      : !targetAlive
        ? 'O placar alvo saiu do caminho atual. O trade fica muito a favor do tempo e o EV tende a ser favorável.'
        : hasPositiveEv && !dangerousPressure
          ? 'A odd da exchange está pagando acima do risco estimado pela BetLens. No longo prazo, esse tipo de entrada tende a ser EV+.'
          : hasPositiveEv && dangerousPressure
            ? 'Existe EV matemático, mas a pressão do jogo está contra a entrada. Melhor aguardar mais confirmação ao vivo.'
            : 'A odd oferecida não compensa o risco real estimado pela BetLens neste momento. Melhor ficar de fora.';

    return {
      remaining,
      clockLabel: liveClock.label,
      isAddedTime: liveClock.isAddedTime,
      timeStage,
      neededEvents: goalsNeeded,
      homeNeeded: Math.max(0, homeNeeded),
      awayNeeded: Math.max(0, awayNeeded),
      timeFavor: Math.round(timeFavor),
      routeRisk: Math.round(routeRisk),
      oddsmakerIndex,
      formLayer: Math.round(formLayer),
      squadLayer: Math.round(squadLayer),
      contextLayer: Math.round(contextLayer),
      marketLayer: Math.round(marketLayer),
      inPlayLayer: Math.round(inPlayLayer),
      probability: betLensProbability.toFixed(2),
      marketProbability: marketProbability > 0 ? marketProbability.toFixed(2) : '--',
      fairOdd: fairOdd.toFixed(2),
      layMax: fairOdd.toFixed(2),
      evPercent: marketOdd > 0 ? evPercent.toFixed(1) : '--',
      valueGap: marketOdd > 0 ? valueGap.toFixed(2) : '--',
      asymmetry: marketOdd > 0 ? ((valueGap / Math.max(1, fairOdd)) * 100).toFixed(1) : '--',
      decision,
      tone,
      reason,
    };
  }, [selectedGame, liveCurrentScore, liveTargetScore, liveLayOdd]);


  const xScoreRows = useMemo(() => {
    if (!xScoreSearched || !xScorePick) return [];

    const levelMatches = (probability: number) => {
      if (xScoreLevel === 'baixo') return probability <= 5;
      if (xScoreLevel === 'moderado') return probability > 5 && probability <= 9;
      return probability > 9;
    };

    const estimateScoreProbability = (game: any, score: string) => {
      const homeOdd = parseDecimal(game?.oddHome, 2);
      const drawOdd = parseDecimal(game?.oddDraw, 3.4);
      const awayOdd = parseDecimal(game?.oddAway, 3.2);
      const over15 = readPercent(game, ['over 1.5'], 76) / 100;
      const over25 = readPercent(game, ['over 2.5'], 54) / 100;
      const btts = readPercent(game, ['ambas', 'btts'], 52) / 100;
      const confidence = readConfidence(game, 82) / 100;
      const homePower = Math.max(0.72, Math.min(2.75, 2.25 / Math.max(1.25, homeOdd)));
      const awayPower = Math.max(0.55, Math.min(2.25, 2.05 / Math.max(1.25, awayOdd)));
      const drawWeight = Math.max(0.78, Math.min(1.22, 3.6 / Math.max(2.6, drawOdd)));
      const goalTempo = 0.85 + over15 * 0.34 + over25 * 0.46;
      const liveBoost = game?.status === 'LIVE' || game?.isLive ? 1.08 : 1;
      const homeLambda = Math.max(0.45, homePower * goalTempo * liveBoost);
      const awayLambda = Math.max(0.35, awayPower * goalTempo * (0.92 + btts * 0.14));

      const singleProbability = (home: number, away: number) => {
        let probability = poisson(homeLambda, home) * poisson(awayLambda, away) * 100;
        if (home === away) probability *= drawWeight;
        if (home > 0 && away > 0) probability *= 0.82 + btts * 0.38;
        if (home + away >= 3) probability *= 0.82 + over25 * 0.34;
        probability *= 0.92 + confidence * 0.12;
        return Math.max(0.1, probability);
      };

      const normalized = score.toLowerCase();
      if (normalized.includes('outra vitória casa')) {
        let total = 0;
        for (let home = 0; home <= 7; home++) {
          for (let away = 0; away <= 7; away++) {
            if (home > away && !(home <= 3 && away <= 3)) total += singleProbability(home, away);
          }
        }
        return total;
      }
      if (normalized.includes('outra vitória visitante')) {
        let total = 0;
        for (let home = 0; home <= 7; home++) {
          for (let away = 0; away <= 7; away++) {
            if (away > home && !(home <= 3 && away <= 3)) total += singleProbability(home, away);
          }
        }
        return total;
      }
      if (normalized.includes('outro empate')) {
        let total = 0;
        for (let goals = 4; goals <= 7; goals++) total += singleProbability(goals, goals);
        return total;
      }

      const parts = score.split(' x ').map((item) => Number(item));
      if (parts.length !== 2 || parts.some((item) => !Number.isFinite(item))) return 0;
      return singleProbability(parts[0], parts[1]);
    };

    const baseRows = (xScoreLiveOnly ? rows.filter((game) => game.isLive) : rows);
    const sourceRows = baseRows.length ? baseRows : selectedGame ? [selectedGame] : [];

    return sourceRows
      .map((game, index) => {
        const probability = estimateScoreProbability(game, xScorePick);
        if (!levelMatches(probability)) return null;

        const layMax = Math.max(3.5, 100 / Math.max(0.15, probability)).toFixed(2);
        return {
          id: game.id + '-' + xScorePick + '-' + index,
          league: game.league,
          time: game.time || game.minute || '--:--',
          home: game.home,
          away: game.away,
          isLive: game.isLive,
          minute: game.minute,
          selectedScore: xScorePick,
          probability: probability.toFixed(2),
          layMax,
          status: game.isLive ? 'AO VIVO' : 'PRÉ-JOGO',
          reference: game.isLive ? 'Validar Lay Max pelo minuto do jogo.' : 'Referência pré-jogo.',
        };
      })
      .filter(Boolean);
  }, [rows, selectedGame, xScoreDate, xScoreLevel, xScorePick, xScoreLiveOnly, xScoreSearched]);

  const groupedRows = useMemo(() => {
    return rows.reduce((acc: Record<string, typeof rows>, game) => {
      if (!acc[game.league]) acc[game.league] = [];
      acc[game.league].push(game);
      return acc;
    }, {});
  }, [rows]);

  function isLeagueOpen(league: string) {
    return openLeagues[league] ?? true;
  }

  function toggleLeague(league: string) {
    setOpenLeagues((current) => ({
      ...current,
      [league]: !(current[league] ?? true),
    }));
  }

  return (
    <BetLensShell
      title="Lay CS"
      subtitle="Mercados de placar correto com maior potencial de proteção."
    >
      <section className="lay-workspace">
        <div className="mode-cards" aria-label="Modo Lay CS">
          <button className={activeMode === 'pre' ? 'mode-card active' : 'mode-card'} onClick={() => setActiveMode('pre')}>
            <span className="mode-icon">▦</span>
            <div>
              <strong>Lay CS Pré-jogo</strong>
              <p>Jogos, estatísticas, odds e EV</p>
            </div>
          </button>

          <button className={activeMode === 'live' ? 'mode-card active live' : 'mode-card'} onClick={() => setActiveMode('live')}>
            <span className="mode-icon">⌁</span>
            <div>
              <strong>Lay CS Ao Vivo</strong>
              <p>IA, estatísticas e entrada a favor do tempo</p>
            </div>
          </button>
        </div>

        <div className="main-grid">
          <aside className="left-rail">
            <section className="search-card">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por time ou liga" />
              <div className="date-row">
                <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
                <button type="button">Buscar</button>
              </div>
            </section>

            <section className="status-card">
              <div className="status-tabs">
                {statusFilters.map((filter) => (
                  <button
                    key={filter}
                    className={activeFilter === filter ? 'active' : ''}
                    onClick={() => setActiveFilter(filter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <div className="league-list">
                {Object.entries(groupedRows).map(([league, leagueGames]) => (
                  <article className="league-block" key={league}>
                    <button className="league-title" onClick={() => toggleLeague(league)}>
                      <span>☆ {countryLabels[leagueGames[0]?.country || ''] || league}</span>
                      <strong>{isLeagueOpen(league) ? '⌃' : '⌄'}</strong>
                    </button>

                    {isLeagueOpen(league) &&
                      leagueGames.map((game) => (
                        <button
                          key={game.id}
                          className={selectedGame?.id === game.id ? 'mini-match selected' : 'mini-match'}
                          onClick={() => setSelectedGameId(game.id)}
                        >
                          <span className={game.isLive ? 'mini-time live-time-global' : 'mini-time'}>
                            {game.isLive ? game.minute || 'LIVE' : game.time || '--:--'}
                          </span>
                          <div>
                            <strong>{game.home}</strong>
                            <strong>{game.away}</strong>
                          </div>
                          <div className="mini-odds">
                            <span>{game.oddHome}</span>
                            <span>{game.oddAway}</span>
                          </div>
                        </button>
                      ))}
                  </article>
                ))}

                {rows.length === 0 ? (
                  <div className="empty-side">
                    Nenhum jogo encontrado para esse filtro.
                  </div>
                ) : null}
              </div>
            </section>
          </aside>

          <section className="right-stage">
            {selectedGame ? (
              <>
                {activeMode === 'live' && liveLayAnalysis ? (
                  <section className="live-only-stage">
                    <article className="live-match-hero">
                      <div className="live-hero-top">
                        <span>Lay CS Ao Vivo</span>
                        <strong>{selectedGame.league}</strong>
                      </div>

                      <div className="live-hero-teams">
                        <div className="live-hero-team">
                          {selectedGame.homeLogo ? <img src={selectedGame.homeLogo} alt={selectedGame.home} /> : <span className="ball" />}
                          <strong>{selectedGame.home}</strong>
                          <small>{selectedGame.oddHome}</small>
                        </div>

                        <div className="live-hero-score">
                          <span className="live-badge">AO VIVO</span>
                          <strong>{liveCurrentScore}</strong>
                          <em>{selectedGame.minute || 'LIVE'}</em>
                          <p>Tempo restante: {liveLayAnalysis.remaining}'</p>
                        </div>

                        <div className="live-hero-team">
                          {selectedGame.awayLogo ? <img src={selectedGame.awayLogo} alt={selectedGame.away} /> : <span className="ball green" />}
                          <strong>{selectedGame.away}</strong>
                          <small>{selectedGame.oddAway}</small>
                        </div>
                      </div>
                    </article>

                    <section className="live-trade-panel">
                      <div className="live-engine-head">
                        <div>
                          <span>Motor BetLens</span>
                          <h2>Lay a favor do tempo</h2>
                          <p>Digite a odd do mercado e a BetLens cruza tempo, caminho do placar, pressão e assimetria.</p>
                        </div>
                        <strong className={'live-decision ' + liveLayAnalysis.tone}>{liveLayAnalysis.decision}</strong>
                      </div>

                      <div className="live-engine-controls">
                        <label>
                          Placar atual
                          <select value={liveCurrentScore} onChange={(event) => setLiveCurrentScore(event.target.value)}>
                            {liveScoreOptions.map((score) => <option key={'current-' + score}>{score}</option>)}
                          </select>
                        </label>
                        <label>
                          Placar Lay
                          <select value={liveTargetScore} onChange={(event) => setLiveTargetScore(event.target.value)}>
                            {liveScoreOptions.map((score) => <option key={'target-' + score}>{score}</option>)}
                          </select>
                        </label>
                        <label>
                          Odd atual
                          <input value={liveLayOdd} inputMode="decimal" placeholder="Digite a odd" onChange={(event) => setLiveLayOdd(event.target.value.replace(',', '.'))} />
                        </label>
                      </div>

                      <div className="live-engine-grid">
                        <article className={'time-thermo-card ' + liveLayAnalysis.timeStage}>
                          <div className="thermo-head">
                            <span>Tempo a favor</span>
                            <em>{liveLayAnalysis.clockLabel}</em>
                          </div>
                          <strong>{liveLayAnalysis.timeFavor}/100</strong>
                          <div className="thermo-track">
                            <i style={{ width: liveLayAnalysis.timeFavor + '%' }} />
                          </div>
                          <p>
                            {liveLayAnalysis.isAddedTime
                              ? 'Acréscimos: zona final do jogo. O tempo pesa muito a favor do Lay se o placar alvo ainda estiver distante.'
                              : 'Quanto mais o tempo passa sem o caminho acontecer, melhor para o Lay.'}
                          </p>
                        </article>
                        <article>
                          <span>Caminho do placar</span>
                          <strong>{liveLayAnalysis.neededEvents} evento(s)</strong>
                          <p>{liveLayAnalysis.homeNeeded} gol casa | {liveLayAnalysis.awayNeeded} gol visitante</p>
                        </article>
                        <article>
                          <span>Risco do caminho</span>
                          <strong>{liveLayAnalysis.routeRisk}/100</strong>
                          <p>Pressão estimada contra a entrada neste momento.</p>
                        </article>
                        <article>
                          <span>Odd justa BetLens</span>
                          <strong>{liveLayAnalysis.layMax}</strong>
                          <p>Prob. BetLens: {liveLayAnalysis.probability}% | Prob. Mercado: {liveLayAnalysis.marketProbability}%</p>
                        </article>
                        <article>
                          <span>EV esperado</span>
                          <strong>{liveLayAnalysis.evPercent}%</strong>
                          <p>{liveLayAnalysis.reason}</p>
                        </article>
                      </div>
                    </section>

                  </section>
                ) : (
                  <>
                <article className="match-spotlight">
                  <div className="spot-top">
                    <span>{selectedDate.split('-').reverse().join('/')} • {selectedGame.time || selectedGame.minute || '--:--'}</span>
                    <strong>{selectedGame.league}</strong>
                  </div>

                  <div className="spot-teams">
                    <div className="spot-team">
                      {selectedGame.homeLogo ? <img src={selectedGame.homeLogo} alt={selectedGame.home} /> : <span className="ball" />}
                      <h2>{selectedGame.home}</h2>
                      <small>{selectedGame.oddHome}</small>
                    </div>

                    <div className="score-card">
                      <strong>0 x 0</strong>
                      <span>{selectedGame.isLive ? 'AO VIVO' : 'PRÉ'}</span>
                      <p>Placar Lay: {selectedGame.targetScore}</p>
                    </div>

                    <div className="spot-team away">
                      {selectedGame.awayLogo ? <img src={selectedGame.awayLogo} alt={selectedGame.away} /> : <span className="ball green" />}
                      <h2>{selectedGame.away}</h2>
                      <small>{selectedGame.oddAway}</small>
                    </div>
                  </div>

                  <div className="spot-footer">
                    <span>Odd CS: {selectedGame.layOdd}</span>
                    
                    <Link className={selectedGame.isLive ? 'betlens-live-action' : ''} href={'/jogo/' + selectedGame.id}>Analisar</Link>
                  </div>
                </article>

                {activeMode === 'live' && liveLayAnalysis && (
                  <section className="live-lay-engine">
                    <div className="live-engine-head">
                      <div>
                        <span>Lay CS Ao Vivo</span>
                        <h2>Entrada a favor do tempo</h2>
                        <p>Escolha o placar, digite a odd atual e veja se o jogo esta contra ou a favor da entrada.</p>
                      </div>
                      <strong className={'live-decision ' + liveLayAnalysis.tone}>{liveLayAnalysis.decision}</strong>
                    </div>

                    <div className="live-engine-controls">
                      <label>
                        Placar atual
                        <select value={liveCurrentScore} onChange={(event) => setLiveCurrentScore(event.target.value)}>
                          {liveScoreOptions.map((score) => <option key={'current-' + score}>{score}</option>)}
                        </select>
                      </label>
                      <label>
                        Placar alvo Lay
                        <select value={liveTargetScore} onChange={(event) => setLiveTargetScore(event.target.value)}>
                          {liveScoreOptions.map((score) => <option key={'target-' + score}>{score}</option>)}
                        </select>
                      </label>
                      <label>
                        Odd atual
                        <input value={liveLayOdd} inputMode="decimal" placeholder="Digite a odd" onChange={(event) => setLiveLayOdd(event.target.value.replace(',', '.'))} />
                      </label>
                    </div>

                    <div className="live-engine-grid">
                      <article>
                        <span>Tempo restante</span>
                        <strong>{liveLayAnalysis.remaining}'</strong>
                        <p>Tempo a favor: {liveLayAnalysis.timeFavor}/100</p>
                      </article>
                      <article>
                        <span>Caminho do placar</span>
                        <strong>{liveLayAnalysis.neededEvents} evento(s)</strong>
                        <p>{liveLayAnalysis.homeNeeded} gol casa | {liveLayAnalysis.awayNeeded} gol visitante</p>
                      </article>
                      <article>
                        <span>Risco do caminho</span>
                        <strong>{liveLayAnalysis.routeRisk}/100</strong>
                        <p>Pressao do jogo contra a entrada.</p>
                      </article>
                      <article>
                        <span>Odd justa BetLens</span>
                        <strong>{liveLayAnalysis.layMax}</strong>
                        <p>Prob. BetLens: {liveLayAnalysis.probability}% | Prob. Mercado: {liveLayAnalysis.marketProbability}%</p>
                      </article>
                      <article>
                        <span>EV esperado</span>\n                          <strong>{liveLayAnalysis.evPercent}%</strong>
                        <p>{liveLayAnalysis.reason}</p>
                      </article>
                    </div>
                  </section>
                )}

                <div className="detail-tabs">
                  {detailTabs.map((tab) => (
                    <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>
                      {tab}
                    </button>
                  ))}
                </div>

                <article className="stats-panel">
                  {activeTab === 'Geral' && (
                    <button className="stats-title">
                      <span>▥ Previsões para o Jogo</span>
                      <strong>⌄</strong>
                    </button>
                  )}

                  {activeTab === 'Geral' && (
                    <div className="general-auto">
                      <div className="general-filters">
                        <div>
                          <span>Período</span>
                          <div className="segmented">
                            {periodFilters.map((item) => (
                              <button key={item} className={generalPeriod === item ? 'active' : ''} onClick={() => setGeneralPeriod(item)}>
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span>Jogos</span>
                          <div className="segmented">
                            {sampleFilters.map((item) => (
                              <button key={item} className={generalSample === item ? 'active' : ''} onClick={() => setGeneralSample(item)}>
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span>Localidade</span>
                          <div className="segmented">
                            {locationFilters.map((item) => (
                              <button key={item} className={generalLocation === item ? 'active' : ''} onClick={() => setGeneralLocation(item)}>
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span>Filtro</span>
                          <div className="segmented single-toggle">
                            <button className={generalCompetition ? 'active' : ''} onClick={() => setGeneralCompetition((current) => !current)}>
                              Campeonato
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="overs-table">
                        <div className="general-head">
                          <strong></strong>
                          <strong>{selectedGame.home}</strong>
                          <strong>{selectedGame.away}</strong>
                          <strong>Jogo</strong>
                        </div>

                        {(generalPrediction?.overs || []).map(([label, home, away, game]) => (
                          <div className="over-row" key={label}>
                            <strong>{label}</strong>
                            <span>{home}</span>
                            <span>{away}</span>
                            <em>{game}</em>
                          </div>
                        ))}
                      </div>

                      <section className="auto-section">
                        <button className="auto-title">
                          <span>Previsões para o Jogo</span>
                          <strong>⌃</strong>
                        </button>

                        <div className="stats-table">
                          {(generalPrediction?.stats || []).map(([label, home, away]) => (
                            <div className="stat-line" key={label}>
                              <strong>{home}</strong>
                              <span>{label}</span>
                              <strong>{away}</strong>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="auto-section">
                        <button className="auto-title">
                          <span>Gols</span>
                          <strong>⌃</strong>
                        </button>

                        <div className="goals-table">
                          <div className="goals-head">
                            <strong>%</strong>
                            <strong>M</strong>
                            <strong>S</strong>
                            <strong>T</strong>
                            <strong>Σ</strong>
                            <strong>M</strong>
                            <strong>S</strong>
                            <strong>T</strong>
                            <strong>%</strong>
                          </div>

                          {(generalPrediction?.goals || []).map(([homePercent, homeM, homeS, homeT, range, awayM, awayS, awayT, awayPercent]) => (
                            <div className="goal-row" key={range}>
                              <em>{homePercent}</em>
                              <span>{homeM}</span>
                              <span>{homeS}</span>
                              <span>{homeT}</span>
                              <strong>{range}</strong>
                              <span>{awayM}</span>
                              <span>{awayS}</span>
                              <span>{awayT}</span>
                              <em>{awayPercent}</em>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  )}

                  {activeTab === 'Classificação' && (
                    <div className="standings-board">
                      <button className="auto-title">
                        <span>Temporada regular</span>
                        <strong>⌃</strong>
                      </button>

                      <div className="standings-table">
                        <div className="standing-row standing-head">
                          <span>#</span>
                          <span>Equipe</span>
                          <span>P</span>
                          <span>V</span>
                          <span>E</span>
                          <span>D</span>
                          <span>GP</span>
                          <span>GC</span>
                          <span>SG</span>
                          <span>Pts</span>
                          <span>Últ. Jogos</span>
                        </div>

                        {standingsRows.map((row) => (
                          <div className={row.isMatchTeam ? 'standing-row highlight' : 'standing-row'} key={row.team}>
                            <span>{row.position}</span>
                            <strong>{row.team}</strong>
                            <span>{row.played}</span>
                            <span>{row.wins}</span>
                            <span>{row.draws}</span>
                            <span>{row.losses}</span>
                            <span>{row.goalsFor}</span>
                            <span>{row.goalsAgainst}</span>
                            <span>{row.gd}</span>
                            <b>{row.points}</b>
                            <em>
                              {row.form.map((item, index) => (
                                <i className={item} key={row.team + item + index} />
                              ))}
                            </em>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'Últimos Jogos' && (
                    <div className="last-games-board">
                      <div className="last-switcher">
                        <button className={lastTeamMode === 'home' ? 'active' : ''} onClick={() => { setLastTeamMode('home'); setShowAllLastMatches(false); }}>
                          {selectedGame.home}
                        </button>
                        <button className={lastTeamMode === 'away' ? 'active' : ''} onClick={() => { setLastTeamMode('away'); setShowAllLastMatches(false); }}>
                          {selectedGame.away}
                        </button>
                        <button className={lastTeamMode === 'h2h' ? 'active' : ''} onClick={() => { setLastTeamMode('h2h'); setShowAllLastMatches(false); }}>
                          Confrontos
                        </button>
                      </div>

                      <div className="last-scope">
                        {(['Geral', 'Casa', 'Fora'] as LastScopeMode[]).map((scope) => (
                          <button key={scope} className={lastScope === scope ? 'active' : ''} onClick={() => { setLastScope(scope); setShowAllLastMatches(false); }}>
                            {scope}
                          </button>
                        ))}
                      </div>

                      <button className="auto-title">
                        <span>Geral</span>
                        <strong>⌃</strong>
                      </button>

                      <div className="last-list">
                        {visibleLastMatches.map((match) => (
                          <article className="last-match" key={match.id}>
                            <div className="last-meta">
                              <strong>▿ {match.tag}</strong>
                              <span>{match.date}</span>
                            </div>

                            <div className="last-scoreline">
                              <span className={'team-pill ' + match.leftResult}>{match.leftTeam}</span>
                              <strong>{match.leftGoals}</strong>
                              <em>x</em>
                              <strong>{match.rightGoals}</strong>
                              <span className={'team-pill ' + match.rightResult}>{match.rightTeam}</span>
                            </div>

                            <div className="last-provider">
                              <span>BetLens</span>
                              <small className={match.selectedResult === 'Vitória' ? 'result-win' : match.selectedResult === 'Derrota' ? 'result-loss' : 'result-draw'}>
                                {match.selectedResult}
                              </small>
                            </div>
                          </article>
                        ))}
                      </div>

                      {lastMatchesRows.length > 6 && (
                        <button className="last-more" onClick={() => setShowAllLastMatches((current) => !current)}>
                          {showAllLastMatches ? 'Ver menos' : 'Ver mais'}
                        </button>
                      )}
                    </div>
                  )}

                  {activeTab === 'Escalação' && lineupData && (
                    <div className="lineup-board">
                      <div className="lineup-switcher">
                        <button className={lineupTeamMode === 'home' ? 'active' : ''} onClick={() => setLineupTeamMode('home')}>
                          {selectedGame.home}
                        </button>
                        <button className={lineupTeamMode === 'away' ? 'active' : ''} onClick={() => setLineupTeamMode('away')}>
                          {selectedGame.away}
                        </button>
                      </div>

                      <div className="lineup-status">
                        <span>Titulares</span>
                        <strong>{lineupData.status}</strong>
                        <em>Fonte: {lineupData.source}</em>
                      </div>

                      <div className="lineup-table">
                        <div className="lineup-row lineup-head">
                          <span>#</span>
                          <span>Nome</span>
                          <span>★</span>
                          <span>Pos.</span>
                          <span>G</span>
                          <span>A</span>
                          <span>CA</span>
                          <span>CV</span>
                          <span>Idade</span>
                        </div>

                        {lineupData.players.map((player: LineupPlayer) => (
                          <div className="lineup-row" key={player.number + player.name}>
                            <span>{player.number}</span>
                            <strong>{player.name}</strong>
                            <b>{player.rating}</b>
                            <em className={'pos-' + player.position}>{player.position}</em>
                            <span>{player.goals}</span>
                            <span>{player.assists}</span>
                            <i>{player.cards}</i>
                            <i className="red">{player.reds}</i>
                            <span>{player.age}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'Placares corretos' && (
                    <div className="correct-score-board">
                      <button className="auto-title">
                        <span>Placares</span>
                        <strong>⌃</strong>
                      </button>

                      <div className="correct-head">
                        <span>{selectedGame.home} x {selectedGame.away}</span>
                        <button type="button">Probabilidade ↕</button>
                        <span></span>
                        <strong>Calculadora de Lay</strong>
                      </div>

                      <div className="correct-list">
                        {correctScoreRows.map((row) => {
                          const scoreKey = selectedGame.id + '-' + row.label;
                          const oddValue = marketOdds[scoreKey] ?? row.layOdd;
                          const riskValue = layRisks[scoreKey];
                          const stakeValue = riskValue
                            ? formatDecimal(stakeFromLiability(oddValue, riskValue))
                            : layStakes[scoreKey] ?? row.stake;
                          const layEv = calculateLayScoreEv(row, oddValue, stakeValue);
                          const displayRisk = riskValue ?? formatDecimal(layEv.liability);

                          return (
                            <div className="correct-item" key={scoreKey}>
                              <article className={activeCorrectScore === scoreKey ? 'correct-row selected' : 'correct-row'} onClick={() => setActiveCorrectScore(scoreKey)}>
                                <strong>{row.label}</strong>
                                <span>{row.probability.toFixed(1)}%</span>
                                <em className={'score-level ' + row.direction}>
                                  {row.direction === 'up' ? '↑' : row.direction === 'down' ? '↓' : '→'} {row.level}
                                </em>
                                <div className="lay-calc">
                                  <label>
                                    ODD
                                    <input
                                      value={oddValue}
                                      inputMode="decimal"
                                      onFocus={() => setActiveCorrectScore(scoreKey)}
                                      onChange={(event) => {
                                        const value = event.target.value.replace(',', '.');
                                        setMarketOdds((current) => ({ ...current, [scoreKey]: value }));
                                        setActiveCorrectScore(scoreKey);
                                      }}
                                    />
                                  </label>
                                  <label>
                                    STAKE
                                    <input
                                      value={stakeValue}
                                      inputMode="decimal"
                                      onFocus={() => setActiveCorrectScore(scoreKey)}
                                      onChange={(event) => {
                                        const value = event.target.value.replace(',', '.');
                                        setLayStakes((current) => ({ ...current, [scoreKey]: value }));
                                        setLayRisks((current) => {
                                          const next = { ...current };
                                          delete next[scoreKey];
                                          return next;
                                        });
                                        setActiveCorrectScore(scoreKey);
                                      }}
                                    />
                                  </label>
                                  <label>
                                    RISCO
                                    <input
                                      value={displayRisk}
                                      inputMode="decimal"
                                      onFocus={() => setActiveCorrectScore(scoreKey)}
                                      onChange={(event) => {
                                        const value = event.target.value.replace(',', '.');
                                        setLayRisks((current) => ({ ...current, [scoreKey]: value }));
                                        setActiveCorrectScore(scoreKey);
                                      }}
                                    />
                                  </label>
                                </div>
                              </article>

                              {activeCorrectScore === scoreKey && (
                                <div className="lay-ev-panel">
                                  <button type="button" onClick={() => setActiveCorrectScore('')}>×</button>
                                  <strong>Probabilidade</strong>
                                  <div className="lay-ev-grid improved">
                                    <span>Prob. BetLens</span>
                                    <span>Prob. Mercado</span>
                                    <span>Odd justa Lay</span>
                                    <span>Placar</span>
                                    <span>EV LayScore</span>
                                    <em>{formatDecimal(layEv.betLensProbability, 1)}%</em>
                                    <em>{formatDecimal(layEv.impliedProbability, 1)}%</em>
                                    <em>{formatDecimal(layEv.fairOdd, 2)}</em>
                                    <em>{row.label}</em>
                                    <em className={layEv.isPositive ? 'positive' : 'negative'}>
                                      {formatDecimal(Math.abs(layEv.evPercent), 1)}% {layEv.isPositive ? 'Positivo' : 'Negativo'}
                                    </em>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeTab === 'X-Score' && (
                    <div className="xscore-board">
                      <section className="xscore-top">
                        <div className="xscore-hero">
                          <span>RAIO X</span>
                          <h2>Raio X Correct Score</h2>
                          <p>Filtre placares por probabilidade, encontre jogos do dia e avalie odds ao vivo.</p>
                        </div>

                        <div className="xscore-filters">
                          <div className="xscore-filter-block">
                            <strong>Data</strong>
                            <small>Hoje até +3 dias</small>
                            <div className="xscore-date-grid">
                              {xScoreDates.map((item) => (
                                <button key={item.id} className={xScoreDate === item.id ? 'active' : ''} onClick={() => setXScoreDate(item.id)}>
                                  <b>{item.label}</b>
                                  <span>{item.date}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="xscore-filter-block">
                            <strong>Nível de probabilidade</strong>
                            <small>Faixa estimada BetLens</small>
                            <div className="xscore-level-grid">
                              {xScoreLevels.map((item) => (
                                <button key={item.id} className={xScoreLevel === item.id ? 'active' : ''} onClick={() => setXScoreLevel(item.id)}>
                                  <b>{item.label}</b>
                                  <span>{item.hint}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>

                      <section className="xscore-picker">
                        <div className="xscore-picker-head">
                          <div>
                            <strong>Selecione o placar</strong>
                            <small>Selecionado: {xScorePick}</small>
                          </div>
                          <button type="button" onClick={() => { setXScorePick('1 x 1'); setXScoreSearched(false); }}>Limpar</button>
                        </div>

                        <div className="xscore-score-groups">
                          {xScoreGroups.map((group) => (
                            <article className={'xscore-score-group ' + group.tone} key={group.title}>
                              <strong>{group.title}</strong>
                              <div>
                                {group.scores.map((score) => (
                                  <button key={group.title + score} className={xScorePick === score ? 'active' : ''} onClick={() => { setXScorePick(score); setXScoreSearched(false); }}>
                                    {score}
                                  </button>
                                ))}
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>

                      <section className="xscore-actions">
                        <button className="xscore-search" type="button" onClick={() => setXScoreSearched(true)}>Buscar Jogos</button>
                        <label className={xScoreLiveOnly ? 'xscore-toggle active' : 'xscore-toggle'}>
                          <input type="checkbox" checked={xScoreLiveOnly} onChange={(event) => setXScoreLiveOnly(event.target.checked)} />
                          <span>Apenas ao vivo</span>
                        </label>
                        <div className="xscore-view">
                          <button className={xScoreView === 'cards' ? 'active' : ''} onClick={() => setXScoreView('cards')}>Cards</button>
                          <button className={xScoreView === 'table' ? 'active' : ''} onClick={() => setXScoreView('table')}>Tabela</button>
                        </div>
                      </section>

                      <section className={xScoreView === 'cards' ? 'xscore-results cards' : 'xscore-results'}>
                        <div className="xscore-results-head">
                          <div>
                            <strong>{xScoreRows.length} jogo(s) encontrado(s)</strong>
                            <span>Data: {xScoreDates.find((item) => item.id === xScoreDate)?.date} · Placar: {xScorePick}</span>
                          </div>
                        </div>

                        {xScoreRows.map((item) => (
                          <article className="xscore-row" key={item.id}>
                            <div className="xscore-match">
                              <span>{item.time}</span>
                              <div>
                                <small>{item.league}</small>
                                <strong>{item.home} <em>x</em> {item.away}</strong><i>Placar filtrado: {item.selectedScore}</i>
                                <b className={item.isLive ? 'live' : ''}>{item.status}</b>
                              </div>
                            </div>

                            <div className="xscore-metrics">
                              <div>
                                <span>Prob. IA</span>
                                <strong>{item.probability}%</strong>
                              </div>
                              <div>
                                <span>Lay Máx</span>
                                <strong>{item.layMax}</strong>
                              </div>
                              <label>
                                <span>Odd atual</span>
                                <input placeholder="Odd" inputMode="decimal" />
                              </label>
                              <aside>
                                <strong>{item.status}</strong>
                                <p>{item.reference}</p>
                              </aside>
                            </div>
                          </article>
                        ))}
                      </section>
                    </div>
                  )}

                  {activeTab !== 'Geral' && activeTab !== 'Classificação' && activeTab !== 'Últimos Jogos' && activeTab !== 'Escalação' && activeTab !== 'Placares corretos' && activeTab !== 'X-Score' && (
                    <div className="info-grid">
                      {selectedGame.statGroups.flatMap((group) =>
                        group.rows.map(([label, value]) => (
                          <div className="info-box" key={group.title + label}>
                            <span>{group.title}</span>
                            <strong>{label}</strong>
                            <p>{value}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
                  </>
                )}
              </>
            ) : (
              <div className="empty-main">Selecione um jogo para ver a análise Lay CS.</div>
            )}
          </section>
        </div>
      </section>

      <style jsx>{`
        .lay-workspace {
          display: grid;
          gap: 16px;
        }

        .mode-cards {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .mode-card {
          min-height: 72px;
          border-radius: 16px;
          border: 1px solid var(--bl-line);
          background: rgba(9,27,43,0.82);
          color: #d8e4ee;
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 14px 18px;
          text-align: left;
          cursor: pointer;
        }

        .mode-card.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, var(--bl-green), #12c985 58%, var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green);
        }

        .mode-card.live.active {
          background: linear-gradient(135deg, #19f58d, #13c6a3 52%, var(--bl-gold));
        }

        .mode-icon {
          width: 34px;
          height: 34px;
          border-radius: 11px;
          background: rgba(2,7,13,0.26);
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 950;
        }

        .mode-card strong {
          display: block;
          font-size: 16px;
          font-weight: 950;
        }

        .mode-card p {
          margin: 4px 0 0;
          font-size: 12px;
          opacity: 0.84;
        }

        .main-grid {
          display: grid;
          grid-template-columns: 315px minmax(0, 1fr);
          gap: 18px;
          align-items: start;
        }

        .left-rail,
        .right-stage {
          min-width: 0;
          display: grid;
          grid-template-rows: auto auto auto;
          gap: 14px;
          align-content: start;
        }

        .search-card,
        .status-card,
        .match-spotlight,
        .detail-tabs,
        .stats-panel {
          min-height: 314px;
          overflow: hidden;
        }

        .search-card {
          min-height: 104px;
          padding: 14px;
          display: grid;
          gap: 10px;
          align-self: start;
        }

        .search-card input {
          width: 100%;
          height: 42px;
          border-radius: 12px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(2,7,13,0.72);
          color: white;
          outline: none;
          padding: 0 14px;
          font-weight: 850;
        }

        .date-row {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 94px;
          gap: 10px;
          align-items: center;
        }

        .date-row button,
        .status-tabs button,
        .detail-tabs button,
        .spot-footer a {
          border: 1px solid var(--bl-line-soft);
          border-radius: 13px;
          background: rgba(9,27,43,0.86);
          color: #d8e4ee;
          font-weight: 950;
          cursor: pointer;
        }

        .date-row button,
        .spot-footer a {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green);
        }

        .status-card {
          overflow: hidden;
          min-height: 604px;
        }

        .status-tabs {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          border-bottom: 1px solid var(--bl-line-soft);
        }

        .status-tabs button {
          height: 42px;
          min-width: 0;
          border-radius: 0;
          border: 0;
          padding: 0 4px;
          font-size: 10px;
          white-space: nowrap;
        }

        .status-tabs button.active,
        .detail-tabs button.active {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
        }

        .league-list {
          min-height: 0;
          display: grid;
          gap: 10px;
          padding: 12px;
          align-content: start;
        }

        .league-block {
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(4,12,20,0.44);
        }

        .league-title {
          width: 100%;
          height: 42px;
          border: 0;
          background: rgba(255,255,255,0.035);
          color: #d8e4ee;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 18px;
          gap: 8px;
          align-items: center;
          padding: 0 12px;
          font-weight: 950;
          text-align: left;
        }

        .mini-match {
          width: 100%;
          min-height: 58px;
          border: 0;
          border-top: 1px solid var(--bl-line-soft);
          background: transparent;
          color: white;
          display: grid;
          grid-template-columns: 46px minmax(0, 1fr) 48px;
          align-items: center;
          gap: 8px;
          padding: 7px 10px;
          text-align: left;
          cursor: pointer;
        }

        .mini-match.selected {
          background: rgba(25,245,141,0.11);
        }

        .mini-time {
          color: #d8e4ee;
          font-weight: 950;
          font-size: 12px;
        }

        .mini-match strong {
          display: block;
          max-width: 145px;
          font-size: 11px;
          line-height: 1.35;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .mini-odds {
          display: grid;
          gap: 4px;
        }

        .mini-odds span,
        .spot-team small {
          min-width: 42px;
          border-radius: 8px;
          background: rgba(25,245,141,0.16);
          color: var(--bl-green);
          padding: 4px 7px;
          text-align: center;
          font-size: 11px;
          font-weight: 950;
        }

        .match-spotlight {
          min-height: 230px;
          padding: 18px;
          border-radius: 18px;
          border: 1px solid var(--bl-line);
          overflow: hidden;
          background:
            radial-gradient(circle at 50% 30%, rgba(25,245,141,0.18), transparent 28%),
            linear-gradient(135deg, rgba(25,245,141,0.10), rgba(71,66,210,0.52), rgba(7,19,31,0.98));
          box-shadow: var(--bl-shadow);
        }

        .spot-top,
        .spot-footer {
          display: grid;
          grid-template-columns: 1fr auto;
          align-items: center;
          gap: 12px;
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 950;
        }

        .spot-teams {
          min-height: 144px;
          display: grid;
          grid-template-columns: 1fr 180px 1fr;
          align-items: center;
          gap: 18px;
          text-align: center;
          justify-self: stretch;
        }

        .spot-team img,
        .ball {
          width: 58px;
          height: 58px;
          object-fit: contain;
          display: inline-flex;
          border-radius: 999px;
          background: #208ee4;
          box-shadow: 0 0 0 8px rgba(255,255,255,0.06);
        }

        .ball.green {
          background: #27d63c;
        }

        .spot-team h2 {
          margin: 12px 0 8px;
          font-size: 16px;
          font-weight: 950;
        }

        .score-card strong {
          display: block;
          font-size: 30px;
          line-height: 1;
        }

        .score-card span {
          margin-top: 10px;
          border-radius: 9px;
          background: rgba(25,245,141,0.18);
          color: var(--bl-green);
          display: inline-flex;
          padding: 6px 34px;
          font-size: 11px;
          font-weight: 950;
        }

        .score-card p {
          margin: 10px 0 0;
          color: var(--bl-gold);
          font-size: 12px;
          font-weight: 950;
          line-height: 1;
        }

        .score-card em {
          margin-top: 12px;
          color: white;
          font-size: 12px;
          line-height: 1;
          font-style: normal;
          font-weight: 950;
          display: block;
          text-align: center;
        }

        .spot-footer a {
          height: 34px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0 14px;
          text-decoration: none;
          font-size: 12px;
        }

        .live-only-stage {
          display: grid;
          gap: 16px;
        }

        .live-match-hero,
        .live-trade-panel,
        .live-reading-panel article {
          border: 1px solid rgba(25,245,141,0.28);
          border-radius: 18px;
          background:
            radial-gradient(circle at 15% 0%, rgba(25,245,141,0.16), transparent 36%),
            linear-gradient(135deg, rgba(8,27,42,0.96), rgba(4,12,20,0.94));
          box-shadow: 0 18px 45px rgba(0,0,0,0.24);
        }

        .live-match-hero {
          min-height: 236px;
          padding: 18px;
          display: grid;
          gap: 16px;
        }

        .live-hero-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          color: var(--bl-muted);
          font-weight: 950;
        }

        .live-hero-top span {
          color: var(--bl-gold);
          text-transform: uppercase;
          font-size: 11px;
        }

        .live-hero-top strong {
          color: #fff;
          padding: 8px 16px;
          border-radius: 999px;
          background: rgba(2,14,24,0.82);
          border: 1px solid rgba(25,245,141,0.22);
        }

        .live-hero-teams {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 220px minmax(0, 1fr);
          align-items: center;
          gap: 18px;
        }

        .live-hero-team,
        .live-hero-score {
          min-height: 156px;
          display: grid;
          place-items: center;
          align-content: center;
          gap: 8px;
          border-radius: 16px;
          background: rgba(3,16,27,0.72);
          border: 1px solid rgba(138,213,255,0.12);
        }

        .live-hero-team img {
          width: 58px;
          height: 58px;
          object-fit: contain;
          filter: drop-shadow(0 10px 20px rgba(0,0,0,0.35));
        }

        .live-hero-team strong,
        .live-hero-score strong {
          color: #fff;
          font-size: 22px;
          font-weight: 950;
        }

        .live-hero-team small {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          border-radius: 999px;
          color: #fff;
          background: rgba(2,10,18,0.95);
          border: 1px solid rgba(25,245,141,0.35);
          font-weight: 950;
        }

        .live-badge {
          padding: 6px 13px;
          border-radius: 999px;
          background: linear-gradient(135deg, #ff355d, var(--bl-gold));
          color: #fff;
          font-size: 11px;
          font-weight: 950;
          box-shadow: 0 0 22px rgba(255,53,93,0.26);
        }

        .live-hero-score em {
          color: #ff4a66;
          font-style: normal;
          font-weight: 950;
        }

        .live-hero-score p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 800;
        }

        .live-trade-panel {
          padding: 16px;
          display: grid;
          gap: 14px;
        }

        .live-reading-panel {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .oddsmaker-layers {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
        }

        .oddsmaker-layers article {
          min-height: 116px;
          padding: 14px;
          display: grid;
          align-content: center;
          gap: 6px;
          border: 1px solid rgba(25,245,141,0.20);
          border-radius: 15px;
          background:
            radial-gradient(circle at 20% 0%, rgba(25,245,141,0.11), transparent 45%),
            rgba(2,14,24,0.88);
        }

        .oddsmaker-layers span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .oddsmaker-layers strong {
          color: #fff;
          font-size: 20px;
          font-weight: 950;
        }

        .oddsmaker-layers p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 11px;
          font-weight: 800;
          line-height: 1.45;
        }

        .live-reading-panel article {
          min-height: 118px;
          padding: 16px;
          display: grid;
          align-content: center;
          gap: 7px;
        }

        .live-reading-panel span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-reading-panel strong {
          color: #fff;
          font-size: 18px;
          font-weight: 950;
        }

        .live-reading-panel p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 800;
        }

        @media (max-width: 920px) {
          .live-hero-teams,
          .live-reading-panel,
          .oddsmaker-layers {
            grid-template-columns: 1fr;
          }
        }

        .live-lay-engine {
          display: grid;
          gap: 14px;
          padding: 16px;
          border: 1px solid rgba(25,245,141,0.28);
          border-radius: 18px;
          background:
            radial-gradient(circle at 18% 0%, rgba(25,245,141,0.15), transparent 34%),
            linear-gradient(135deg, rgba(9,27,43,0.95), rgba(4,12,20,0.92));
          box-shadow: 0 20px 48px rgba(0,0,0,0.24);
        }

        .live-engine-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .live-engine-head span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-engine-head h2 {
          margin: 5px 0;
          color: white;
          font-size: 22px;
          font-weight: 950;
        }

        .live-engine-head p,
        .live-engine-grid p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 800;
        }

        .live-decision {
          min-width: 130px;
          padding: 12px 16px;
          border-radius: 999px;
          text-align: center;
          color: #03100a;
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          box-shadow: 0 0 22px rgba(25,245,141,0.28);
        }

        .live-decision.wait {
          color: #1b1400;
          background: linear-gradient(135deg, #ffd34e, #d6b957);
        }

        .live-decision.bad {
          color: #fff;
          background: linear-gradient(135deg, #ff3b57, #a61d2e);
        }

        .live-engine-controls {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .live-engine-controls label {
          display: grid;
          gap: 6px;
          color: #9fd0ff;
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-engine-controls select,
        .live-engine-controls input {
          width: 100%;
          height: 42px;
          border: 1px solid rgba(25,245,141,0.22);
          border-radius: 12px;
          background: rgba(2,10,18,0.9);
          color: #fff;
          font-weight: 950;
          outline: none;
          padding: 0 12px;
        }

        .live-engine-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
        }

        .live-engine-grid article {
          min-height: 112px;
          display: grid;
          align-content: center;
          gap: 7px;
          padding: 14px;
          border: 1px solid rgba(138,213,255,0.14);
          border-radius: 14px;
          background: rgba(2,14,24,0.82);
        }

        .live-engine-grid span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-engine-grid strong {
          color: #fff;
          font-size: 22px;
          font-weight: 950;
        }

        .time-thermo-card {
          position: relative;
          overflow: hidden;
        }

        .time-thermo-card::before {
          content: '';
          position: absolute;
          inset: 0;
          opacity: 0.18;
          pointer-events: none;
        }

        .time-thermo-card.frio::before {
          background: radial-gradient(circle at 20% 10%, #ff3b57, transparent 58%);
        }

        .time-thermo-card.medio::before {
          background: radial-gradient(circle at 20% 10%, #ffd34e, transparent 58%);
        }

        .time-thermo-card.quente::before,
        .time-thermo-card.acrescimos::before {
          background: radial-gradient(circle at 20% 10%, #19f58d, transparent 58%);
        }

        .thermo-head {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .thermo-head em {
          padding: 5px 9px;
          border-radius: 999px;
          color: #03100a;
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          font-style: normal;
          font-size: 11px;
          font-weight: 950;
        }

        .time-thermo-card.frio .thermo-head em {
          color: #fff;
          background: linear-gradient(135deg, #ff3b57, #8d1c2b);
        }

        .time-thermo-card.medio .thermo-head em {
          color: #1b1400;
          background: linear-gradient(135deg, #ffd34e, #c7a23a);
        }

        .time-thermo-card.acrescimos .thermo-head em {
          animation: pulseAddedTime 1.2s ease-in-out infinite;
        }

        .thermo-track {
          position: relative;
          height: 10px;
          border-radius: 999px;
          background: linear-gradient(90deg, rgba(255,59,87,0.7), rgba(255,211,78,0.75), rgba(25,245,141,0.82));
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08);
          overflow: hidden;
        }

        .thermo-track i {
          display: block;
          height: 100%;
          border-radius: inherit;
          background: rgba(255,255,255,0.85);
          box-shadow: 0 0 18px rgba(25,245,141,0.35);
        }

        @keyframes pulseAddedTime {
          0%, 100% { box-shadow: 0 0 0 rgba(25,245,141,0); }
          50% { box-shadow: 0 0 18px rgba(25,245,141,0.45); }
        }

        @media (max-width: 920px) {
          .live-engine-controls,
          .live-engine-grid {
            grid-template-columns: 1fr;
          }
        }

        .detail-tabs {
          min-height: 58px;
          padding: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          overflow-x: auto;
        }

        .detail-tabs button {
          height: 34px;
          padding: 0 15px;
          white-space: nowrap;
          font-size: 12px;
        }

        .stats-panel {
          overflow: hidden;
        }

        .stats-title {
          width: 100%;
          height: 54px;
          border: 0;
          background: linear-gradient(135deg, var(--bl-green), #13c6a3);
          color: #03100a;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0 18px;
          font-weight: 950;
        }

        .stats-table {
          display: grid;
          background: rgba(4,12,20,0.42);
        }

        .stat-line {
          min-height: 46px;
          display: grid;
          grid-template-columns: 110px 1fr 110px;
          align-items: center;
          padding: 0 22px;
          border-top: 1px solid var(--bl-line-soft);
          color: #d8e4ee;
        }

        .stat-line strong {
          color: var(--bl-green);
          font-size: 14px;
        }

        .stat-line strong:last-child {
          text-align: right;
          color: #67e8f9;
        }

        .stat-line span {
          text-align: center;
          font-size: 13px;
          font-weight: 850;
        }

        .correct-score-board {
          display: grid;
          background: rgba(4,12,20,0.42);
        }

        .correct-head {
          min-height: 46px;
          display: grid;
          grid-template-columns: 1fr 92px 120px 320px;
          align-items: center;
          gap: 10px;
          padding: 0 18px;
          border-bottom: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.035);
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 950;
        }

        .correct-head button {
          width: 100%;
          justify-self: stretch;
          height: 30px;
          border-radius: 999px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(9,27,43,0.86);
          color: #d8e4ee;
          font-size: 11px;
          font-weight: 950;
        }

        .correct-head strong {
          text-align: center;
          color: white;
        }

        .correct-list {
          display: grid;
        }

        .correct-row {
          min-height: 54px;
          display: grid;
          grid-template-columns: 1fr 92px 120px 320px;
          align-items: center;
          gap: 12px;
          padding: 8px 14px;
          border-bottom: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.025);
        }

        .correct-item:nth-child(even) .correct-row {
          background: rgba(255,255,255,0.045);
        }

        .correct-row.selected {
          background: rgba(25,245,141,0.08);
          box-shadow: inset 3px 0 0 var(--bl-green);
        }

        .correct-row strong {
          color: white;
          font-size: 13px;
          font-weight: 950;
        }

        .correct-row > span {
          color: white;
          text-align: center;
          font-size: 12px;
          font-weight: 950;
        }

        .score-level {
          width: 100%;
          min-width: 0;
          border-radius: 8px;
          padding: 5px 10px;
          color: white;
          font-size: 10px;
          font-style: normal;
          font-weight: 950;
          text-align: center;
        }

        .score-level.up {
          background: rgba(25,245,141,0.58);
          color: #03100a;
        }

        .score-level.neutral {
          background: rgba(231,211,91,0.24);
          color: var(--bl-gold);
        }

        .score-level.down {
          background: rgba(255,59,77,0.22);
          color: #ff5d6c;
        }

        .lay-calc {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }

        .lay-calc label {
          min-height: 34px;
          border-radius: 10px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(2,7,13,0.54);
          display: grid;
          grid-template-columns: 1fr;
          justify-items: center;
          align-content: center;
          color: var(--bl-muted);
          font-size: 8px;
          font-weight: 950;
        }

        .lay-calc input {
          width: 100%;
          max-width: 82px;
          border: 0;
          background: transparent;
          color: var(--bl-gold);
          text-align: center;
          font-size: 11px;
          font-weight: 950;
          outline: none;
        }

        .lay-calc b {
          margin-top: 2px;
          color: var(--bl-gold);
          font-size: 11px;
        }

        .lay-ev-panel {
          position: relative;
          display: grid;
          gap: 10px;
          padding: 14px 12px 16px;
          border-bottom: 1px solid var(--bl-line-soft);
          background: rgba(20,24,27,0.92);
        }

        .lay-ev-panel > button {
          position: absolute;
          top: 10px;
          right: 12px;
          width: 28px;
          height: 28px;
          border: 0;
          background: transparent;
          color: white;
          font-size: 24px;
          line-height: 1;
          cursor: pointer;
        }

        .lay-ev-panel > strong {
          color: white;
          font-size: 12px;
          font-weight: 950;
        }

        .lay-ev-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          align-items: center;
          text-align: center;
          gap: 0;
        }

        .lay-ev-grid span {
          color: white;
          font-size: 11px;
          font-weight: 850;
          padding-bottom: 8px;
        }

        .lay-ev-grid.improved span {
          color: #d8e4ee;
          font-size: 10px;
          text-transform: uppercase;
        }

        .lay-ev-grid em {
          min-height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255,255,255,0.12);
          color: white;
          font-size: 11px;
          font-style: normal;
          font-weight: 900;
        }

        .lay-ev-grid em:first-of-type {
          border-radius: 5px 0 0 5px;
          background: rgba(25,245,141,0.62);
          color: #03100a;
        }

        .lay-ev-grid em:nth-of-type(2) {
          background: rgba(231,211,91,0.62);
          color: #081018;
        }

        .lay-ev-grid em:nth-of-type(3) {
          background: rgba(103,232,249,0.18);
          color: #67e8f9;
        }

        .lay-ev-grid em:nth-of-type(4) {
          background: rgba(148,163,184,0.14);
          color: white;
        }

        .lay-ev-grid em.positive {
          border-radius: 0 5px 5px 0;
          background: rgba(25,245,141,0.72);
          color: #03100a;
        }

        .lay-ev-grid em.negative {
          border-radius: 0 5px 5px 0;
          background: rgba(220,38,38,0.88);
          color: white;
        }

        .lineup-board {
          display: grid;
          gap: 12px;
          padding: 14px;
          background: rgba(4,12,20,0.42);
        }

        .lineup-switcher {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          overflow: hidden;
          background: rgba(255,255,255,0.035);
        }

        .lineup-switcher button {
          height: 36px;
          border: 0;
          border-right: 1px solid var(--bl-line-soft);
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          font-weight: 950;
          cursor: pointer;
        }

        .lineup-switcher button:last-child {
          border-right: 0;
        }

        .lineup-switcher button.active {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
        }

        .lineup-status {
          display: flex;
          align-items: center;
          gap: 12px;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 850;
        }

        .lineup-status strong {
          color: var(--bl-green);
        }

        .lineup-status em {
          color: var(--bl-gold);
          font-style: normal;
        }

        .lineup-table {
          overflow: hidden;
          border: 1px solid var(--bl-line-soft);
          border-radius: 14px;
          background: rgba(2,7,13,0.34);
        }

        .lineup-row {
          min-height: 40px;
          display: grid;
          grid-template-columns: 48px minmax(180px, 1fr) 72px 58px repeat(5, 54px);
          align-items: center;
          gap: 8px;
          padding: 0 14px;
          border-top: 1px solid var(--bl-line-soft);
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 850;
        }

        .lineup-row:first-child {
          border-top: 0;
        }

        .lineup-head {
          min-height: 38px;
          background: rgba(255,255,255,0.045);
          color: var(--bl-muted);
          font-size: 10px;
          text-transform: uppercase;
        }

        .lineup-row strong {
          color: white;
        }

        .lineup-row b {
          color: white;
          font-weight: 950;
        }

        .lineup-row em {
          width: 28px;
          height: 24px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-style: normal;
          font-weight: 950;
        }

        .pos-G {
          color: #67e8f9;
        }

        .pos-D {
          color: var(--bl-green);
        }

        .pos-M {
          color: var(--bl-gold);
        }

        .pos-A {
          color: #ff5d6c;
        }

        .lineup-row i {
          width: 16px;
          height: 20px;
          border-radius: 4px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(231,211,91,0.20);
          color: var(--bl-gold);
          font-style: normal;
          font-weight: 950;
        }

        .lineup-row i.red {
          background: rgba(255,59,77,0.18);
          color: #ff5d6c;
        }

        .last-games-board {
          display: grid;
          gap: 12px;
          padding: 14px;
          background: rgba(4,12,20,0.42);
        }

        .last-switcher {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          overflow: hidden;
          background: rgba(255,255,255,0.035);
        }

        .last-switcher button,
        .last-scope button,
        .last-more {
          border: 1px solid var(--bl-line-soft);
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          font-weight: 950;
          cursor: pointer;
        }

        .last-switcher button {
          height: 36px;
          border-width: 0 1px 0 0;
        }

        .last-switcher button:last-child {
          border-right: 0;
        }

        .last-switcher button.active,
        .last-scope button.active {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
        }

        .last-scope {
          display: flex;
          justify-content: center;
          gap: 8px;
        }

        .last-scope button {
          min-width: 74px;
          height: 34px;
          border-radius: 999px;
        }

        .last-list {
          display: grid;
          border: 1px solid var(--bl-line-soft);
          border-radius: 14px;
          overflow: hidden;
        }

        .last-match {
          min-height: 86px;
          display: grid;
          grid-template-columns: 230px 1fr 90px;
          align-items: center;
          gap: 14px;
          padding: 12px 16px;
          background: rgba(255,255,255,0.025);
          border-top: 1px solid var(--bl-line-soft);
        }

        .last-match:first-child {
          border-top: 0;
        }

        .last-meta strong {
          display: block;
          color: white;
          font-size: 12px;
        }

        .last-meta span {
          display: block;
          margin-top: 5px;
          color: var(--bl-muted);
          font-size: 10px;
          font-weight: 800;
        }

        .last-scoreline {
          display: grid;
          grid-template-columns: minmax(130px, 1fr) 34px 20px 34px minmax(130px, 1fr);
          align-items: center;
          justify-items: center;
          gap: 8px;
        }

        .team-pill {
          max-width: 180px;
          border-radius: 8px;
          padding: 6px 10px;
          color: white;
          font-size: 12px;
          font-weight: 950;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .team-pill.win {
          background: rgba(25,245,141,0.76);
          color: #03100a;
          box-shadow: 0 0 18px rgba(25,245,141,0.22);
        }

        .team-pill.loss {
          background: linear-gradient(135deg, rgba(255,59,77,0.95), rgba(159,18,57,0.92));
          color: white;
          box-shadow: 0 0 18px rgba(255,59,77,0.18);
        }

        .team-pill.draw {
          background: rgba(231,211,91,0.18);
          color: var(--bl-gold);
          box-shadow: inset 0 0 0 1px rgba(231,211,91,0.18);
        }

        .last-scoreline strong {
          color: white;
          font-size: 14px;
          font-weight: 950;
        }

        .last-scoreline em {
          color: #d8e4ee;
          font-style: normal;
          font-weight: 950;
        }

        .last-provider {
          text-align: right;
        }

        .last-provider span {
          display: block;
          color: var(--bl-green);
          font-size: 10px;
          font-weight: 950;
        }

        .last-provider small {
          display: inline-flex;
          margin-top: 6px;
          border-radius: 999px;
          background: rgba(231,211,91,0.16);
          color: var(--bl-gold);
          padding: 4px 8px;
          font-size: 10px;
          font-weight: 950;
        }

        .last-provider small.result-win {
          background: rgba(25,245,141,0.20);
          color: var(--bl-green);
        }

        .last-provider small.result-loss {
          background: rgba(255,59,77,0.18);
          color: #ff5d6c;
        }

        .last-provider small.result-draw {
          background: rgba(231,211,91,0.18);
          color: var(--bl-gold);
        }

        .last-more {
          height: 34px;
          border-radius: 0 0 12px 12px;
          background: rgba(2,7,13,0.92);
          color: var(--bl-gold);
        }

        .standings-board {
          display: grid;
          background: rgba(4,12,20,0.42);
        }

        .standings-table {
          display: grid;
        }

        .standing-row {
          min-height: 34px;
          display: grid;
          grid-template-columns: 38px minmax(180px, 1fr) repeat(8, 54px) 118px;
          align-items: center;
          gap: 4px;
          padding: 0 14px;
          border-top: 1px solid var(--bl-line-soft);
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 850;
        }

        .standing-head {
          min-height: 38px;
          background: rgba(255,255,255,0.045);
          color: var(--bl-muted);
          font-size: 11px;
          text-transform: uppercase;
        }

        .standing-row strong {
          color: white;
          font-size: 12px;
        }

        .standing-row b {
          color: white;
          font-style: normal;
          font-weight: 950;
        }

        .standing-row.highlight {
          background: linear-gradient(90deg, rgba(25,245,141,0.16), rgba(231,211,91,0.08), transparent);
          box-shadow: inset 3px 0 0 var(--bl-green);
        }

        .standing-row em {
          display: flex;
          justify-content: flex-end;
          gap: 4px;
          font-style: normal;
        }

        .standing-row i {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          display: inline-block;
          background: #ef4444;
        }

        .standing-row i.win {
          background: var(--bl-green);
        }

        .standing-row i.draw {
          background: var(--bl-gold);
        }

        .xscore-board {
          display: grid;
          gap: 14px;
          padding: 14px;
          background: rgba(4,12,20,0.42);
        }

        .xscore-top {
          display: grid;
          grid-template-columns: 270px minmax(0, 1fr);
          gap: 14px;
        }

        .xscore-hero,
        .xscore-filters,
        .xscore-picker,
        .xscore-actions,
        .xscore-results {
          border: 1px solid var(--bl-line-soft);
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(9,27,43,0.92), rgba(5,14,23,0.86));
          box-shadow: 0 18px 44px rgba(0,0,0,0.22);
        }

        .xscore-hero {
          padding: 20px;
          background:
            radial-gradient(circle at 78% 20%, rgba(168,85,247,0.28), transparent 38%),
            linear-gradient(135deg, rgba(18,26,50,0.96), rgba(9,27,43,0.92));
        }

        .xscore-hero span {
          display: inline-flex;
          border-radius: 999px;
          background: rgba(168,85,247,0.20);
          color: #d8b4fe;
          padding: 6px 12px;
          font-size: 10px;
          font-weight: 950;
        }

        .xscore-hero h2 {
          margin: 18px 0 8px;
          color: white;
          font-size: 24px;
          font-weight: 950;
        }

        .xscore-hero p,
        .xscore-filter-block small,
        .xscore-picker small,
        .xscore-results-head span,
        .xscore-row small,
        .xscore-metrics span,
        .xscore-metrics p {
          color: var(--bl-muted);
          font-size: 11px;
        }

        .xscore-filters {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
          padding: 16px;
        }

        .xscore-filter-block {
          display: grid;
          gap: 10px;
        }

        .xscore-filter-block > strong,
        .xscore-picker-head strong,
        .xscore-results-head strong {
          color: white;
          font-size: 13px;
          font-weight: 950;
        }

        .xscore-date-grid,
        .xscore-level-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 8px;
        }

        .xscore-level-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        .xscore-date-grid button,
        .xscore-level-grid button,
        .xscore-score-group button,
        .xscore-picker-head button,
        .xscore-view button,
        .xscore-search {
          border: 1px solid var(--bl-line-soft);
          border-radius: 10px;
          background: rgba(7,19,31,0.88);
          color: #d8e4ee;
          cursor: pointer;
          font-weight: 950;
        }

        .xscore-date-grid button,
        .xscore-level-grid button {
          min-height: 48px;
          display: grid;
          justify-items: start;
          align-content: center;
          gap: 4px;
          padding: 8px 10px;
        }

        .xscore-date-grid button b,
        .xscore-level-grid button b {
          color: white;
          font-size: 11px;
        }

        .xscore-date-grid button span,
        .xscore-level-grid button span {
          color: var(--bl-muted);
          font-size: 9px;
        }

        .xscore-date-grid button.active,
        .xscore-level-grid button.active,
        .xscore-score-group button.active,
        .xscore-view button.active {
          border-color: rgba(25,245,141,0.78);
          background: linear-gradient(135deg, rgba(25,245,141,0.24), rgba(231,211,91,0.18));
          box-shadow: var(--bl-glow-green);
          color: white;
        }

        .xscore-picker {
          padding: 14px;
          display: grid;
          gap: 12px;
        }

        .xscore-picker-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .xscore-picker-head button {
          height: 30px;
          padding: 0 16px;
          background: #e8f2fb;
          color: #06120d;
        }

        .xscore-score-groups {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
        }

        .xscore-score-group {
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          padding: 12px;
          display: grid;
          gap: 10px;
          background: rgba(2,7,13,0.38);
        }

        .xscore-score-group > strong {
          color: var(--bl-green);
          font-size: 11px;
          font-weight: 950;
        }

        .xscore-score-group.away > strong,
        .xscore-score-group.draw > strong {
          color: var(--bl-gold);
        }

        .xscore-score-group div {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .xscore-score-group button {
          min-width: 48px;
          height: 28px;
          padding: 0 10px;
          font-size: 10px;
        }

        .xscore-actions {
          display: grid;
          grid-template-columns: 180px 1fr 150px;
          align-items: center;
          gap: 12px;
          padding: 12px;
        }

        .xscore-search {
          height: 42px;
          background: linear-gradient(135deg, var(--bl-green), #12c985);
          color: #03100a;
        }

        .xscore-toggle {
          height: 42px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 0 14px;
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 850;
        }

        .xscore-toggle input {
          accent-color: var(--bl-green);
        }

        .xscore-toggle.active {
          border-color: rgba(25,245,141,0.7);
          color: var(--bl-green);
        }

        .xscore-view {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
        }

        .xscore-view button {
          height: 34px;
        }

        .xscore-results {
          overflow: hidden;
        }

        .xscore-results-head {
          padding: 14px 16px;
          border-bottom: 1px solid var(--bl-line-soft);
        }

        .xscore-row {
          min-height: 86px;
          display: grid;
          grid-template-columns: minmax(260px, 1fr) minmax(430px, 0.9fr);
          gap: 18px;
          align-items: center;
          padding: 14px 16px;
          border-bottom: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.025);
        }

        .xscore-row:nth-child(even) {
          background: rgba(255,255,255,0.04);
        }

        .xscore-match {
          display: grid;
          grid-template-columns: 58px minmax(0, 1fr);
          gap: 12px;
          align-items: center;
        }

        .xscore-match > span {
          color: white;
          font-size: 15px;
          font-weight: 950;
        }

        .xscore-match strong {
          color: white;
          font-size: 13px;
        }

        .xscore-match em {
          color: var(--bl-gold);
          font-style: normal;
          margin: 0 7px;
        }

        .xscore-match i {
          display: block;
          margin-top: 4px;
          color: var(--bl-green);
          font-size: 10px;
          font-style: normal;
          font-weight: 950;
        }

        .xscore-match b {
          display: inline-flex;
          width: max-content;
          margin-top: 6px;
          border-radius: 999px;
          background: rgba(148,163,184,0.14);
          color: #d8e4ee;
          padding: 4px 8px;
          font-size: 9px;
        }

        .xscore-match b.live {
          background: rgba(255,59,77,0.20);
          color: #ff6b7b;
        }

        .xscore-metrics {
          display: grid;
          grid-template-columns: 82px 82px 94px minmax(130px, 1fr);
          gap: 10px;
          align-items: center;
        }

        .xscore-metrics div,
        .xscore-metrics label,
        .xscore-metrics aside {
          min-height: 48px;
          border-radius: 12px;
          background: rgba(2,7,13,0.48);
          border: 1px solid var(--bl-line-soft);
          display: grid;
          justify-items: center;
          align-content: center;
          gap: 4px;
          padding: 7px 10px;
        }

        .xscore-metrics strong {
          color: white;
          font-size: 14px;
        }

        .xscore-metrics div:nth-child(2) strong {
          color: var(--bl-gold);
        }

        .xscore-metrics input {
          width: 64px;
          border: 0;
          outline: none;
          background: transparent;
          color: var(--bl-gold);
          text-align: center;
          font-size: 12px;
          font-weight: 950;
        }

        .xscore-metrics aside {
          align-items: start;
          justify-items: start;
          background: rgba(231,211,91,0.10);
        }

        .xscore-metrics aside strong {
          color: var(--bl-gold);
          font-size: 11px;
        }

        .xscore-results.cards .xscore-row {
          grid-template-columns: 1fr;
        }

        .info-grid {
          padding: 16px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .info-box {
          border-radius: 14px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(4,12,20,0.58);
          padding: 14px;
        }

        .info-box span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .info-box strong {
          display: block;
          margin-top: 8px;
          color: white;
          font-size: 13px;
        }

        .info-box p {
          margin: 6px 0 0;
          color: var(--bl-green);
          font-size: 16px;
          font-weight: 950;
        }


        .general-auto {
          display: grid;
          gap: 12px;
          background: rgba(4,12,20,0.42);
        }

        .general-filters {
          padding: 12px;
          display: grid;
          grid-template-columns: 1.3fr 0.9fr 1fr 0.9fr;
          gap: 10px;
          border-bottom: 1px solid var(--bl-line-soft);
          background: rgba(2,7,13,0.50);
        }

        .general-filters > div {
          display: grid;
          gap: 6px;
        }

        .general-filters span {
          color: var(--bl-muted);
          font-size: 10px;
          font-weight: 950;
          text-align: center;
          text-transform: uppercase;
        }

        .segmented {
          min-height: 30px;
          border-radius: 999px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.035);
          display: grid;
          grid-auto-flow: column;
          overflow: hidden;
        }

        .segmented button {
          border: 0;
          background: transparent;
          color: #d8e4ee;
          font-size: 10px;
          font-weight: 950;
          cursor: pointer;
        }

        .segmented button.active {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
        }

        .single-toggle button:not(.active) {
          background: rgba(9,27,43,0.92);
          color: #d8e4ee;
        }

        .overs-table,
        .goals-table {
          display: grid;
        }

        .general-head,
        .over-row {
          min-height: 42px;
          display: grid;
          grid-template-columns: 1.1fr repeat(3, 1fr);
          align-items: center;
          border-top: 1px solid var(--bl-line-soft);
        }

        .general-head {
          background: rgba(255,255,255,0.035);
        }

        .general-head strong,
        .over-row strong,
        .over-row span,
        .over-row em {
          padding: 0 12px;
          text-align: center;
          font-size: 12px;
          font-style: normal;
          font-weight: 950;
        }

        .over-row strong {
          text-align: left;
          color: white;
        }

        .over-row span {
          color: white;
        }

        .over-row em {
          width: max-content;
          justify-self: center;
          border-radius: 7px;
          background: rgba(25,245,141,0.22);
          color: var(--bl-green);
          padding: 7px 16px;
        }

        .auto-section {
          overflow: hidden;
          border-top: 1px solid var(--bl-line);
        }

        .auto-title {
          width: 100%;
          height: 48px;
          border: 0;
          background: linear-gradient(135deg, var(--bl-green), #13c6a3);
          color: #03100a;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 18px;
          font-weight: 950;
        }

        .goals-head,
        .goal-row {
          min-height: 34px;
          display: grid;
          grid-template-columns: 70px repeat(3, 52px) 1fr repeat(3, 52px) 70px;
          align-items: center;
          border-top: 1px solid var(--bl-line-soft);
          text-align: center;
          font-size: 11px;
          font-weight: 950;
        }

        .goals-head {
          background: rgba(255,255,255,0.035);
          color: var(--bl-muted);
        }

        .goal-row span,
        .goal-row strong {
          color: white;
        }

        .goal-row em {
          width: max-content;
          min-width: 54px;
          justify-self: center;
          border-radius: 6px;
          background: rgba(25,245,141,0.22);
          color: var(--bl-green);
          padding: 5px 8px;
          font-style: normal;
        }

        .empty-side,
        .empty-main {
          padding: 18px;
          color: var(--bl-muted);
          text-align: center;
        }

        @media (max-width: 1100px) {
          .main-grid,
          .mode-cards,
          .spot-teams,
          .info-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </BetLensShell>
  );
}
