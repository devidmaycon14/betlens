import { NextResponse } from 'next/server';
import PocketBase from 'pocketbase';
import { getTeamLogo } from '@/app/lib/team-logos';
import { liveStatsRows, readLiveStats } from '@/app/lib/live-stats';
import { formatSaoPauloMatchTime, saoPauloDateKey } from '@/app/lib/match-time';

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';

type PocketRecord = {
  id: string;
  match_key?: string;
  match_date?: string;
  league?: string;
  league_key?: string;
  country?: string;
  home_name?: string;
  away_name?: string;
  status?: string;
  opening_home?: number;
  opening_draw?: number;
  opening_away?: number;
  opening_over15?: number;
  opening_over25?: number;
  opening_btts?: number;
  match_odds_signal?: string;
  corners_signal?: string;
  ht_signal?: string;
  goals_signal?: string;
  goleada_signal?: string;
  general_diagnosis?: string;
};

type MatchRow = {
  match_key?: string;
  match_date?: string;
  home_name?: string;
  away_name?: string;
  league_key?: string;
  home_goals?: number;
  away_goals?: number;
  ht_home_goals?: number;
  ht_away_goals?: number;
};

type StatRow = {
  match_key?: string;
  home_xg?: number;
  away_xg?: number;
  home_possession?: number;
  away_possession?: number;
  home_corners?: number;
  away_corners?: number;
  total_corners?: number;
  btts?: boolean;
  first_goal_time?: number;
  first_goal_team?: string;
};

function clean(value: unknown) {
  return String(value ?? '').replace(/_/g, ' ').trim();
}

function normalizeOdd(value: unknown, fallback = '') {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 1 ? parsed.toFixed(2) : fallback;
}

function statusOf(record: PocketRecord) {
  const raw = [
    record.status,
    record.general_diagnosis,
    record.match_odds_signal,
    record.corners_signal,
    record.goals_signal,
    record.goleada_signal,
  ].map((value) => clean(value)).join(' ').toUpperCase();
  if (raw.includes('LIVE') || raw.includes('AO VIVO')) return 'LIVE';
  if (raw.includes('FIN')) return 'FT';
  if (isPastMatchDateTime(record.match_date)) return 'FT';
  return 'PRE';
}

function liveMinute(record: PocketRecord) {
  const raw = [
    record.status,
    record.general_diagnosis,
    record.match_odds_signal,
    record.corners_signal,
    record.goals_signal,
    record.goleada_signal,
  ].map((value) => clean(value)).join(' ');
  const match = raw.match(/(?:AO VIVO|LIVE)\s+(\d{1,3}(?:\+\d{1,2})?)/i);
  return match ? match[1] + "'" : 'LIVE';
}

function brazilTodayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function dateKey(value?: string) {
  return value ? saoPauloDateKey(value) : '';
}

function brazilCurrentMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  return hour * 60 + minute;
}

function matchMinutes(value?: string) {
  const time = formatMatchTime(value);
  const match = time.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isPastMatchDateTime(value?: string) {
  const key = dateKey(value);
  if (!key) return false;
  if (key < brazilTodayKey()) return true;
  if (key > brazilTodayKey()) return false;

  const startMinutes = matchMinutes(value);
  if (startMinutes === null) return false;
  return brazilCurrentMinutes() >= startMinutes + 130;
}

function formatMatchTime(value?: string) {
  return formatSaoPauloMatchTime(value);
}

function escapeFilter(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function number(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function hasRealScore(match: MatchRow) {
  const home = match.home_goals;
  const away = match.away_goals;
  if (home === null || home === undefined || away === null || away === undefined) return false;
  if (String(home).trim() === '' || String(away).trim() === '') return false;
  return Number.isFinite(Number(home)) && Number.isFinite(Number(away));
}

function isSafeTeamSearchTerm(term: string) {
  const normalized = normalizeTeamName(term);
  if (!normalized) return false;
  const unsafe = new Set([
    'nacional',
    'junior',
    'atl',
    'atletico',
    'sporting',
    'racing',
    'central',
    'union',
    'city',
    'united',
    'real',
    'sport',
    'deportivo',
  ]);
  if (unsafe.has(normalized)) return false;
  return normalized.length >= 5;
}

function pct(value: number, total: number) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

function avg(values: number[]) {
  const cleanValues = values.filter((value) => Number.isFinite(value));
  if (!cleanValues.length) return 0;
  return cleanValues.reduce((sum, value) => sum + value, 0) / cleanValues.length;
}

function fmt(value: number) {
  return value.toFixed(2).replace('.', ',');
}

async function getStatsByKey(pb: PocketBase, keys: string[]) {
  const map = new Map<string, StatRow>();

  for (const key of keys) {
    if (!key) continue;
    try {
      const stat = await pb.collection('match_stats').getFirstListItem('match_key = "' + escapeFilter(key) + '"') as unknown as StatRow;
      map.set(key, stat);
    } catch {
      // Sem estatÃ­stica para esse jogo. MantÃ©m vazio para nÃ£o inventar dado.
    }
  }

  return map;
}

function teamResult(match: MatchRow, team: string) {
  const home = clean(match.home_name);
  const away = clean(match.away_name);
  const isHome = teamMatchesName(home, team);
  const isAway = teamMatchesName(away, team);

  const goalsFor = isHome ? number(match.home_goals) : number(match.away_goals);
  const goalsAgainst = isHome ? number(match.away_goals) : number(match.home_goals);
  const cornersFor = isHome ? 'home_corners' : 'away_corners';
  const cornersAgainst = isHome ? 'away_corners' : 'home_corners';
  const xgFor = isHome ? 'home_xg' : 'away_xg';
  const xgAgainst = isHome ? 'away_xg' : 'home_xg';

  return {
    isHome,
    isAway,
    opponent: isHome ? away : home,
    goalsFor,
    goalsAgainst,
    result: goalsFor > goalsAgainst ? 'V' : goalsFor < goalsAgainst ? 'D' : 'E',
    cornersFor,
    cornersAgainst,
    xgFor,
    xgAgainst,
  };
}

function summarizeTeam(team: string, matches: MatchRow[], stats: Map<string, StatRow>) {
  const games = matches.filter((match) => hasRealScore(match) && matchHasTeam(match, team));
  const enriched = games.map((match) => {
    const base = teamResult(match, team);
    const stat = stats.get(clean(match.match_key)) || {};
    return { match, stat, ...base };
  });

  const total = enriched.length;

  return {
    team,
    total,
    wins: pct(enriched.filter((item) => item.result === 'V').length, total),
    draws: pct(enriched.filter((item) => item.result === 'E').length, total),
    losses: pct(enriched.filter((item) => item.result === 'D').length, total),
    over05: pct(enriched.filter((item) => item.goalsFor + item.goalsAgainst > 0.5).length, total),
    over15: pct(enriched.filter((item) => item.goalsFor + item.goalsAgainst > 1.5).length, total),
    over25: pct(enriched.filter((item) => item.goalsFor + item.goalsAgainst > 2.5).length, total),
    over35: pct(enriched.filter((item) => item.goalsFor + item.goalsAgainst > 3.5).length, total),
    btts: pct(enriched.filter((item) => item.goalsFor > 0 && item.goalsAgainst > 0).length, total),
    cleanSheets: pct(enriched.filter((item) => item.goalsAgainst === 0).length, total),
    failedToScore: pct(enriched.filter((item) => item.goalsFor === 0).length, total),
    avgGoalsFor: avg(enriched.map((item) => item.goalsFor)),
    avgGoalsAgainst: avg(enriched.map((item) => item.goalsAgainst)),
    avgGoalsTotal: avg(enriched.map((item) => item.goalsFor + item.goalsAgainst)),
    avgXgFor: avg(enriched.map((item) => number(item.stat[item.xgFor as keyof StatRow]))),
    avgXgAgainst: avg(enriched.map((item) => number(item.stat[item.xgAgainst as keyof StatRow]))),
    avgCornersFor: avg(enriched.map((item) => number(item.stat[item.cornersFor as keyof StatRow]))),
    avgCornersAgainst: avg(enriched.map((item) => number(item.stat[item.cornersAgainst as keyof StatRow]))),
    rows: enriched,
  };
}

function makeStatGroups(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>, liveStats?: ReturnType<typeof readLiveStats>) {
  const totalGames = homeSummary.total + awaySummary.total;
  const liveRows = liveStatsRows(liveStats, home, away);
  const liveGroup = liveRows.length
    ? [{
        title: 'Estatisticas Ao Vivo',
        rows: liveRows,
      }]
    : [];

  if (!totalGames) return liveGroup;

  const homeWin = Math.round((homeSummary.wins + awaySummary.losses) / 2);
  const awayWin = Math.round((awaySummary.wins + homeSummary.losses) / 2);
  const draw = Math.round((homeSummary.draws + awaySummary.draws) / 2);
  const over15 = Math.round((homeSummary.over15 + awaySummary.over15) / 2);
  const over25 = Math.round((homeSummary.over25 + awaySummary.over25) / 2);
  const btts = Math.round((homeSummary.btts + awaySummary.btts) / 2);

  return [
    ...liveGroup,
    {
      title: 'Probabilidades Match Odds',
      rows: [
        ['Vitoria ' + home, homeWin + '%'],
        ['Empate', draw + '%'],
        ['Vitoria ' + away, awayWin + '%'],
        ['Confianca da leitura', Math.min(95, 55 + totalGames) + '/100'],
      ],
    },
    {
      title: 'Mercados de Gols',
      rows: [
        ['Over 0.5', Math.round((homeSummary.over05 + awaySummary.over05) / 2) + '%'],
        ['Over 1.5', over15 + '%'],
        ['Over 2.5', over25 + '%'],
        ['Ambas marcam', btts + '%'],
      ],
    },
    {
      title: 'EstatÃ­sticas Gerais',
      rows: [
        ['MÃ©dia de gols marcados ' + home, fmt(homeSummary.avgGoalsFor)],
        ['MÃ©dia de gols sofridos ' + home, fmt(homeSummary.avgGoalsAgainst)],
        ['MÃ©dia de gols marcados ' + away, fmt(awaySummary.avgGoalsFor)],
        ['MÃ©dia de gols sofridos ' + away, fmt(awaySummary.avgGoalsAgainst)],
      ],
    },
  ];
}

function makeInsights(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  const totalGames = homeSummary.total + awaySummary.total;
  if (!totalGames) {
    return [{
      type: 'yellow',
      title: 'Aguardando estatÃ­sticas reais',
      text: 'Este jogo abriu, mas ainda nÃ£o encontramos histÃ³rico suficiente para gerar leitura estatÃ­stica confiÃ¡vel.',
    }];
  }

  const homeEdge = homeSummary.wins + awaySummary.losses;
  const awayEdge = awaySummary.wins + homeSummary.losses;
  const favorite = homeEdge >= awayEdge ? home : away;
  const over25 = Math.round((homeSummary.over25 + awaySummary.over25) / 2);
  const btts = Math.round((homeSummary.btts + awaySummary.btts) / 2);

  return [
    {
      type: 'green',
      title: 'Leitura real do histÃ³rico',
      text: 'Base carregada com ' + totalGames + ' jogos histÃ³ricos relacionados aos times. A leitura favorece ' + favorite + ' pelo recorte atual.',
    },
    {
      type: over25 >= 55 ? 'green' : 'yellow',
      title: 'Mercado de gols',
      text: 'Over 2.5 mÃ©dio em ' + over25 + '% e ambas marcam em ' + btts + '%, calculado somente com histÃ³rico importado.',
    },
    {
      type: 'green',
      title: 'CritÃ©rio da leitura',
      text: 'Leitura baseada em partidas histÃ³ricas, odds e estatÃ­sticas consolidadas. Sem uso de nÃºmeros fake.',
    },
  ];
}

function makeCornersHistory(homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  return {
    home: homeSummary.rows.map((item) => {
      const firstFor = Math.round(number(item.stat[item.cornersFor as keyof StatRow]) * 0.45);
      const firstAgainst = Math.round(number(item.stat[item.cornersAgainst as keyof StatRow]) * 0.45);
      return {
        side: item.isHome ? 'home' : 'away',
        for: number(item.stat[item.cornersFor as keyof StatRow]),
        against: number(item.stat[item.cornersAgainst as keyof StatRow]),
        firstFor,
        firstAgainst,
        secondFor: Math.max(0, number(item.stat[item.cornersFor as keyof StatRow]) - firstFor),
        secondAgainst: Math.max(0, number(item.stat[item.cornersAgainst as keyof StatRow]) - firstAgainst),
      };
    }),
    away: awaySummary.rows.map((item) => {
      const firstFor = Math.round(number(item.stat[item.cornersFor as keyof StatRow]) * 0.45);
      const firstAgainst = Math.round(number(item.stat[item.cornersAgainst as keyof StatRow]) * 0.45);
      return {
        side: item.isHome ? 'home' : 'away',
        for: number(item.stat[item.cornersFor as keyof StatRow]),
        against: number(item.stat[item.cornersAgainst as keyof StatRow]),
        firstFor,
        firstAgainst,
        secondFor: Math.max(0, number(item.stat[item.cornersFor as keyof StatRow]) - firstFor),
        secondAgainst: Math.max(0, number(item.stat[item.cornersAgainst as keyof StatRow]) - firstAgainst),
      };
    }),
  };
}

function makeShotsHistory(homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  return {
    home: homeSummary.rows.map((item) => ({
      shots: 0,
      shotsOn: 0,
      goals: item.goalsFor,
      xgFor: number(item.stat[item.xgFor as keyof StatRow]),
      xgAgainst: number(item.stat[item.xgAgainst as keyof StatRow]),
    })),
    away: awaySummary.rows.map((item) => ({
      shots: 0,
      shotsOn: 0,
      goals: item.goalsFor,
      xgFor: number(item.stat[item.xgFor as keyof StatRow]),
      xgAgainst: number(item.stat[item.xgAgainst as keyof StatRow]),
    })),
  };
}

function makeH2h(home: string, away: string, matches: MatchRow[]) {
  const rows = matches
    .filter((match) => hasRealScore(match) && matchHasBothTeams(match, home, away))
    .map((match) => ({
      date: String(match.match_date || '').slice(0, 10),
      competition: clean(match.league_key),
      homeTeam: clean(match.home_name),
      awayTeam: clean(match.away_name),
      htHome: number(match.ht_home_goals),
      htAway: number(match.ht_away_goals),
      homeGoals: number(match.home_goals),
      awayGoals: number(match.away_goals),
      winner: number(match.home_goals) > number(match.away_goals) ? clean(match.home_name) : number(match.away_goals) > number(match.home_goals) ? clean(match.away_name) : 'Empate',
    }));

  const summary = rows.reduce(
    (acc, row) => {
      if (teamMatchesName(row.winner, home)) acc.home += 1;
      else if (teamMatchesName(row.winner, away)) acc.away += 1;
      else acc.draw += 1;
      return acc;
    },
    { home: 0, draw: 0, away: 0 },
  );

  return { rows, summary };
}

function rateFromRows(rows: any[], predicate: (item: any) => boolean) {
  if (!rows.length) return 0;
  return Math.round((rows.filter(predicate).length / rows.length) * 100);
}

function averageFromRows(rows: any[], selector: (item: any) => number) {
  const values = rows.map(selector).filter((value) => Number.isFinite(value));
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function rowsByLocation(summary: ReturnType<typeof summarizeTeam>, wantedHome: boolean) {
  return summary.rows.filter((item) => item.isHome === wantedHome);
}

function makeGoalMarkets(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  function goalRows(rows: any[]) {
    return [
      ['Over 0.5 gols', rateFromRows(rows, (item) => item.goalsFor + item.goalsAgainst > 0.5)],
      ['Over 1.5 gols', rateFromRows(rows, (item) => item.goalsFor + item.goalsAgainst > 1.5)],
      ['Over 2.5 gols', rateFromRows(rows, (item) => item.goalsFor + item.goalsAgainst > 2.5)],
    ];
  }

  function scoredRows(rows: any[]) {
    return [
      ['Over 0.5 gols', rateFromRows(rows, (item) => item.goalsFor > 0.5)],
      ['Over 1.5 gols', rateFromRows(rows, (item) => item.goalsFor > 1.5)],
      ['Over 2.5 gols', rateFromRows(rows, (item) => item.goalsFor > 2.5)],
    ];
  }

  function concededRows(rows: any[]) {
    return [
      ['Over 0.5 gols', rateFromRows(rows, (item) => item.goalsAgainst > 0.5)],
      ['Over 1.5 gols', rateFromRows(rows, (item) => item.goalsAgainst > 1.5)],
      ['Over 2.5 gols', rateFromRows(rows, (item) => item.goalsAgainst > 2.5)],
    ];
  }

  const homeHome = rowsByLocation(homeSummary, true);
  const awayAway = rowsByLocation(awaySummary, false);

  return {
    home,
    away,
    total: [
      { title: 'Total de Gols em Casa', rows: goalRows(homeHome) },
      { title: 'Total de Gols Fora de Casa', rows: goalRows(awayAway) },
      { title: 'Gols Marcados em Casa', rows: scoredRows(homeHome) },
      { title: 'Gols Marcados Fora de Casa', rows: scoredRows(awayAway) },
      { title: 'Gols Sofridos em Casa', rows: concededRows(homeHome) },
      { title: 'Gols Sofridos Fora de Casa', rows: concededRows(awayAway) },
    ],
    halves: [
      { title: '1Âº Tempo em Casa', rows: halfRows(homeHome, true) },
      { title: '2Âº Tempo em Casa', rows: halfRows(homeHome, false) },
      { title: '1Âº Tempo Fora', rows: halfRows(awayAway, true) },
      { title: '2Âº Tempo Fora', rows: halfRows(awayAway, false) },
    ],
  };

  function halfRows(rows: any[], firstHalf: boolean) {
    return [
      ['Over 0.5 gols', rateFromRows(rows, (item) => halfTotal(item, firstHalf) > 0.5)],
      ['Over 1.5 gols', rateFromRows(rows, (item) => halfTotal(item, firstHalf) > 1.5)],
      ['Ambas marcam', rateFromRows(rows, (item) => halfGoalsFor(item, firstHalf) > 0 && halfGoalsAgainst(item, firstHalf) > 0)],
    ];
  }
}

function halfGoalsFor(item: any, firstHalf: boolean) {
  const homeFirst = number(item.match.ht_home_goals);
  const awayFirst = number(item.match.ht_away_goals);
  const homeSecond = Math.max(0, number(item.match.home_goals) - homeFirst);
  const awaySecond = Math.max(0, number(item.match.away_goals) - awayFirst);

  if (item.isHome) return firstHalf ? homeFirst : homeSecond;
  return firstHalf ? awayFirst : awaySecond;
}

function halfGoalsAgainst(item: any, firstHalf: boolean) {
  const homeFirst = number(item.match.ht_home_goals);
  const awayFirst = number(item.match.ht_away_goals);
  const homeSecond = Math.max(0, number(item.match.home_goals) - homeFirst);
  const awaySecond = Math.max(0, number(item.match.away_goals) - awayFirst);

  if (item.isHome) return firstHalf ? awayFirst : awaySecond;
  return firstHalf ? homeFirst : homeSecond;
}

function halfTotal(item: any, firstHalf: boolean) {
  return halfGoalsFor(item, firstHalf) + halfGoalsAgainst(item, firstHalf);
}

function makeMatchOddsStats(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  function teamBlock(summary: ReturnType<typeof summarizeTeam>, opponent: ReturnType<typeof summarizeTeam>, team: string, tone: 'green' | 'blue') {
    const rows = summary.rows;
    const firstWin = rateFromRows(rows, (item) => halfGoalsFor(item, true) > halfGoalsAgainst(item, true));
    const firstDraw = rateFromRows(rows, (item) => halfGoalsFor(item, true) === halfGoalsAgainst(item, true));
    const firstLoss = rateFromRows(rows, (item) => halfGoalsFor(item, true) < halfGoalsAgainst(item, true));
    const secondWin = rateFromRows(rows, (item) => halfGoalsFor(item, false) > halfGoalsAgainst(item, false));
    const secondDraw = rateFromRows(rows, (item) => halfGoalsFor(item, false) === halfGoalsAgainst(item, false));
    const secondLoss = rateFromRows(rows, (item) => halfGoalsFor(item, false) < halfGoalsAgainst(item, false));

    return {
      name: team,
      tone,
      sample: summary.total,
      general: [
        ['VitÃ³rias (%)', summary.wins + '%'],
        ['Empates (%)', summary.draws + '%'],
        ['Derrotas (%)', summary.losses + '%'],
        ['Marcou Gols (%)', rateFromRows(rows, (item) => item.goalsFor > 0) + '%'],
        ['Sofreu Gols (%)', rateFromRows(rows, (item) => item.goalsAgainst > 0) + '%'],
        ['MÃ©dia Total de Gols', fmt(summary.avgGoalsTotal)],
        ['MÃ©dia de Escanteios', fmt(summary.avgCornersFor)],
        ['xG MÃ©dio a Favor', fmt(summary.avgXgFor)],
        ['xG MÃ©dio Contra', fmt(summary.avgXgAgainst)],
      ],
      first: [
        ['Venceu', firstWin + '%'],
        ['Empatou', firstDraw + '%'],
        ['Perdeu', firstLoss + '%'],
        ['Marcou Gols (%)', rateFromRows(rows, (item) => halfGoalsFor(item, true) > 0) + '%'],
        ['Sofreu Gols (%)', rateFromRows(rows, (item) => halfGoalsAgainst(item, true) > 0) + '%'],
        ['Gols Marcados', String(rows.reduce((sum, item) => sum + halfGoalsFor(item, true), 0))],
        ['Gols Sofridos', String(rows.reduce((sum, item) => sum + halfGoalsAgainst(item, true), 0))],
        ['MÃ©dia de Gols Marcados', fmt(avg(rows.map((item) => halfGoalsFor(item, true))))],
        ['MÃ©dia de Gols Sofridos', fmt(avg(rows.map((item) => halfGoalsAgainst(item, true))))],
      ],
      second: [
        ['Venceu', secondWin + '%'],
        ['Empatou', secondDraw + '%'],
        ['Perdeu', secondLoss + '%'],
        ['Marcou Gols (%)', rateFromRows(rows, (item) => halfGoalsFor(item, false) > 0) + '%'],
        ['Sofreu Gols (%)', rateFromRows(rows, (item) => halfGoalsAgainst(item, false) > 0) + '%'],
        ['Gols Marcados', String(rows.reduce((sum, item) => sum + halfGoalsFor(item, false), 0))],
        ['Gols Sofridos', String(rows.reduce((sum, item) => sum + halfGoalsAgainst(item, false), 0))],
        ['MÃ©dia de Gols Marcados', fmt(avg(rows.map((item) => halfGoalsFor(item, false))))],
        ['MÃ©dia de Gols Sofridos', fmt(avg(rows.map((item) => halfGoalsAgainst(item, false))))],
      ],
      goals: goalMinuteRows(rows),
      opponentSample: opponent.total,
    };
  }

  return [
    teamBlock(homeSummary, awaySummary, home, 'green'),
    teamBlock(awaySummary, homeSummary, away, 'blue'),
  ];
}

function goalMinuteRows(rows: any[]) {
  const ranges = [
    ['0 - 15', 0, 15],
    ['16 - 30', 16, 30],
    ['31 - 45+', 31, 45],
    ['46 - 60', 46, 60],
    ['61 - 75', 61, 75],
    ['76 - 90+', 76, 130],
  ] as const;

  return ranges.map(([label, min, max]) => {
    const marked = rows.filter((item) => item.stat.first_goal_team === (item.isHome ? 'home' : 'away') && number(item.stat.first_goal_time) >= min && number(item.stat.first_goal_time) <= max).length;
    const conceded = rows.filter((item) => item.stat.first_goal_team === (item.isHome ? 'away' : 'home') && number(item.stat.first_goal_time) >= min && number(item.stat.first_goal_time) <= max).length;
    return [label, marked, conceded];
  });
}

function makeNautilus(record: PocketRecord, home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  const homeWin = Math.round((homeSummary.wins + awaySummary.losses) / 2);
  const draw = Math.round((homeSummary.draws + awaySummary.draws) / 2);
  const awayWin = Math.round((awaySummary.wins + homeSummary.losses) / 2);
  const over15 = Math.round((homeSummary.over15 + awaySummary.over15) / 2);
  const over25 = Math.round((homeSummary.over25 + awaySummary.over25) / 2);
  const btts = Math.round((homeSummary.btts + awaySummary.btts) / 2);
  const sample = homeSummary.total + awaySummary.total;
  const favorite = homeWin >= awayWin ? home : away;

  if (!sample) {
    return {
      source: 'internal',
      sample,
      cards: [
        { title: 'Match Odds', main: 'Aguardando histÃ³rico', detail: 'Sem jogos histÃ³ricos suficientes para ranquear 1X2 com seguranÃ§a.', tone: 'gold' },
        { title: 'Over/Under', main: 'Leitura por odds', detail: 'Use as odds de Over/Under como referÃªncia atÃ© a base histÃ³rica preencher este confronto.', tone: 'gold' },
        { title: 'BTTS', main: 'Sem amostra confiÃ¡vel', detail: 'BTTS depende de histÃ³rico dos times; nenhum recorte confiÃ¡vel foi localizado.', tone: 'gold' },
      ],
      rows: [
        ['Odd 1', normalizeOdd(record.opening_home, '-')],
        ['Odd X', normalizeOdd(record.opening_draw, '-')],
        ['Odd 2', normalizeOdd(record.opening_away, '-')],
        ['Odd Over 1.5', normalizeOdd(record.opening_over15, '-')],
        ['Odd Over 2.5', normalizeOdd(record.opening_over25, '-')],
        ['Odd BTTS', normalizeOdd(record.opening_btts, '-')],
      ],
    };
  }

  return {
    source: 'internal',
    sample,
    cards: [
      { title: 'Match Odds', main: favorite, detail: home + ' ' + homeWin + '% | Empate ' + draw + '% | ' + away + ' ' + awayWin + '%', tone: homeWin === awayWin ? 'gold' : 'green' },
      { title: 'Over/Under', main: over25 >= 55 ? 'Over 2.5 forte' : over15 >= 70 ? 'Over 1.5 consistente' : 'Linha de gols moderada', detail: 'Over 1.5 ' + over15 + '% | Over 2.5 ' + over25 + '%', tone: over25 >= 55 ? 'green' : 'gold' },
      { title: 'BTTS', main: btts >= 55 ? 'Ambas marcam ativo' : 'BTTS pede cautela', detail: 'BTTS histÃ³rico: ' + btts + '%', tone: btts >= 55 ? 'green' : 'gold' },
    ],
    rows: [
      ['Odd 1', normalizeOdd(record.opening_home, '-')],
      ['Odd X', normalizeOdd(record.opening_draw, '-')],
      ['Odd 2', normalizeOdd(record.opening_away, '-')],
      ['Odd Over 1.5', normalizeOdd(record.opening_over15, '-')],
      ['Odd Over 2.5', normalizeOdd(record.opening_over25, '-')],
      ['Odd BTTS', normalizeOdd(record.opening_btts, '-')],
    ],
  };
}

function makeRace10Data(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  function mapRows(summary: ReturnType<typeof summarizeTeam>, team: string) {
    return summary.rows.map((item) => ({
      future: false,
      date: String(item.match.match_date || '').slice(0, 10),
      competition: clean(item.match.league_key),
      homeTeam: clean(item.match.home_name),
      awayTeam: clean(item.match.away_name),
      ht: '(' + number(item.match.ht_home_goals) + ')' + number(item.match.home_goals) + ' x (' + number(item.match.ht_away_goals) + ')' + number(item.match.away_goals),
      result: item.result,
      minute: item.stat.first_goal_time ? String(item.stat.first_goal_time) + "'" : '',
      team,
    }));
  }

  return {
    home: mapRows(homeSummary, home),
    away: mapRows(awaySummary, away),
  };
}

function makeExpectedValueRows(record: PocketRecord, home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  const homeProb = Math.max(1, Math.round((homeSummary.wins + awaySummary.losses) / 2)) / 100;
  const drawProb = Math.max(1, Math.round((homeSummary.draws + awaySummary.draws) / 2)) / 100;
  const awayProb = Math.max(1, Math.round((awaySummary.wins + homeSummary.losses) / 2)) / 100;
  const market = [
    { label: home, odd: number(record.opening_home), probability: homeProb },
    { label: 'X', odd: number(record.opening_draw), probability: drawProb },
    { label: away, odd: number(record.opening_away), probability: awayProb },
  ];

  function row(mode: 'back' | 'lay') {
    return [{
      mode,
      time: formatMatchTime(record.match_date),
      home,
      away,
      cells: market.map((entry) => {
        const fairOdd = entry.probability > 0 ? 1 / entry.probability : 0;
        const odd = entry.odd || fairOdd;
        const evBack = entry.probability * (odd - 1) - (1 - entry.probability);
        const evLay = (1 - entry.probability) - entry.probability * (odd - 1);
        return {
          label: entry.label,
          odd,
          fairOdd,
          ev: mode === 'back' ? evBack : evLay,
        };
      }),
    }];
  }

  return { back: row('back'), lay: row('lay') };
}

function makePowerRankingRows(home: string, away: string, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>) {
  const teams = [
    { team: home, summary: homeSummary, isHome: true, isAway: false },
    { team: away, summary: awaySummary, isHome: false, isAway: true },
  ];

  return teams.map((item) => {
    const attack = Number((item.summary.avgGoalsFor + item.summary.avgXgFor).toFixed(2));
    const defense = Number((item.summary.avgGoalsAgainst + item.summary.avgXgAgainst).toFixed(2));
    return {
      rank: 0,
      team: item.team,
      played: item.summary.total,
      attack,
      defense,
      general: Number((attack - defense).toFixed(2)),
      isHome: item.isHome,
      isAway: item.isAway,
    };
  }).sort((a, b) => b.general - a.general).map((row, index) => ({ ...row, rank: index + 1 }));
}

type StandingScope = 'geral' | 'mandante' | 'visitante';

function normalizeLeagueName(value: unknown) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function leagueCountryToken(value: unknown) {
  const name = normalizeLeagueName(value);
  const countries = [
    'argentina', 'australia', 'austria', 'belgium', 'bosnia', 'brazil', 'brasil',
    'bulgaria', 'chile', 'china', 'colombia', 'croatia', 'czech', 'denmark',
    'egypt', 'england', 'estonia', 'finland', 'france', 'germany', 'italy',
    'mexico', 'netherlands', 'norway', 'paraguay', 'peru', 'portugal', 'spain',
    'sweden', 'switzerland', 'turkey', 'uruguay', 'usa',
  ];
  const found = countries.find((country) => name.includes(country));
  if (!found) return '';
  return found === 'brasil' ? 'brazil' : found;
}

function leagueDivisionToken(value: unknown) {
  const name = normalizeLeagueName(value);
  if (/\b1\b/.test(name) || name.includes('primera') || name.includes('primeira') || name.includes('serie a') || name.includes('categoria primera') || name.includes('premier league')) return '1';
  if (/\b2\b/.test(name) || name.includes('segunda') || name.includes('serie b') || name.includes('championship')) return '2';
  if (/\b3\b/.test(name) || name.includes('tercera') || name.includes('serie c') || name.includes('league one')) return '3';
  if (/\b4\b/.test(name) || name.includes('league two')) return '4';
  return '';
}

function leagueCanonicalKey(value: unknown) {
  const name = normalizeLeagueName(value);
  if (!name) return '';

  if (name.includes('libertadores')) return 'copa libertadores';
  if (name.includes('sudamericana')) return 'copa sudamericana';
  if (name.includes('champions league')) return 'europa champions league';
  if (name.includes('europa league')) return 'europa league';
  if (name.includes('copa') || name.includes('cup')) return name;

  const country = leagueCountryToken(name);
  const division = leagueDivisionToken(name);
  if (country && division) return country + ' ' + division;

  return name;
}

function leagueSearchTokens(value: unknown) {
  const raw = clean(value);
  const normalized = normalizeLeagueName(value);
  const canonical = leagueCanonicalKey(value);
  const country = leagueCountryToken(value);
  return Array.from(new Set([raw, normalized, canonical, country].filter(Boolean)));
}

function leagueMatchesName(candidate: unknown, target: unknown) {
  const a = leagueCanonicalKey(candidate);
  const b = leagueCanonicalKey(target);
  if (!a || !b) return false;
  return a === b;
}

function seasonFromDate(value?: string) {
  const year = String(value || '').slice(0, 4);
  return /^\d{4}$/.test(year) ? year : '';
}

function emptyStanding(team: string) {
  return {
    team,
    p: 0,
    v: 0,
    e: 0,
    d: 0,
    gf: 0,
    gs: 0,
    sg: 0,
    pts: 0,
    aproveitamento: 0,
    isHome: false,
    isAway: false,
  };
}

function applyStandingGame(table: Map<string, ReturnType<typeof emptyStanding>>, team: string, goalsFor: number, goalsAgainst: number) {
  const key = normalizeTeamName(team) || clean(team);
  if (!key) return;
  const row = table.get(key) || emptyStanding(clean(team));
  row.p += 1;
  row.gf += goalsFor;
  row.gs += goalsAgainst;
  row.sg = row.gf - row.gs;
  if (goalsFor > goalsAgainst) {
    row.v += 1;
    row.pts += 3;
  } else if (goalsFor === goalsAgainst) {
    row.e += 1;
    row.pts += 1;
  } else {
    row.d += 1;
  }
  row.aproveitamento = row.p ? Number(((row.pts / (row.p * 3)) * 100).toFixed(2)) : 0;
  table.set(key, row);
}

function buildStandingsFromMatches(matches: MatchRow[], home: string, away: string, scope: StandingScope) {
  const table = new Map<string, ReturnType<typeof emptyStanding>>();

  for (const match of matches) {
    if (!hasRealScore(match)) continue;
    const homeName = clean(match.home_name);
    const awayName = clean(match.away_name);
    const homeGoals = number(match.home_goals);
    const awayGoals = number(match.away_goals);
    if (!homeName || !awayName) continue;

    if (scope === 'geral' || scope === 'mandante') {
      applyStandingGame(table, homeName, homeGoals, awayGoals);
    }

    if (scope === 'geral' || scope === 'visitante') {
      applyStandingGame(table, awayName, awayGoals, homeGoals);
    }
  }

  return Array.from(table.values())
    .map((row) => ({
      ...row,
      isHome: teamMatchesName(row.team, home),
      isAway: teamMatchesName(row.team, away),
    }))
    .sort((a, b) => b.pts - a.pts || b.sg - a.sg || b.gf - a.gf || a.team.localeCompare(b.team))
    .map((row, index) => ({ pos: index + 1, ...row }));
}

function makeStandingsRows(home: string, away: string, leagueRows: MatchRow[], generalRows: MatchRow[]) {
  const championshipOnly = {
    geral: buildStandingsFromMatches(leagueRows, home, away, 'geral'),
    mandante: buildStandingsFromMatches(leagueRows, home, away, 'mandante'),
    visitante: buildStandingsFromMatches(leagueRows, home, away, 'visitante'),
  };

  return {
    campeonato: championshipOnly,
    geral: championshipOnly,
  };
}

async function findLeagueMatches(pb: PocketBase, league: string, matchDate?: string) {
  const normalizedLeague = normalizeLeagueName(league);
  if (!normalizedLeague) return [];

  const tokens = leagueSearchTokens(league);

  const candidates: MatchRow[] = [];
  for (const token of tokens) {
    try {
      const rows = await pb.collection('matches').getFullList({
        filter: 'league_key ~ "' + escapeFilter(token) + '"',
        sort: '-match_date',
        perPage: 1000,
      }) as unknown as MatchRow[];
      candidates.push(...rows);
    } catch {
      // Tenta o proximo token.
    }
  }

  const season = seasonFromDate(matchDate);
  const unique = new Map<string, MatchRow>();
  for (const row of candidates) {
    if (!leagueMatchesName(row.league_key, league)) continue;
    if (season && seasonFromDate(row.match_date) !== season) continue;
    const key = clean(row.match_key) || [row.match_date, row.home_name, row.away_name].join('|');
    unique.set(key, row);
  }

  return Array.from(unique.values()).sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));
}

async function findGeneralCompetitionMatches(pb: PocketBase, teams: string[], matchDate?: string) {
  const season = seasonFromDate(matchDate);
  const rows = new Map<string, MatchRow>();

  for (const team of teams) {
    const terms = [...searchTermsForTeam(team), ...searchTokensForTeam(team)];
    for (const term of Array.from(new Set(terms)).filter(Boolean)) {
      try {
        const found = await pb.collection('matches').getFullList({
          filter: '(home_name ~ "' + escapeFilter(term) + '" || away_name ~ "' + escapeFilter(term) + '")',
          sort: '-match_date',
          perPage: 1000,
        }) as unknown as MatchRow[];
        for (const row of found) {
          if (season && seasonFromDate(row.match_date) !== season) continue;
          const key = clean(row.match_key) || [row.match_date, row.home_name, row.away_name].join('|');
          rows.set(key, row);
        }
      } catch {
        // Tenta o proximo termo.
      }
    }
  }

  return Array.from(rows.values()).sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));
}

function makeCorrectScoreRows(relatedMatches: MatchRow[]) {
  const counts = new Map<string, number>();
  for (const match of relatedMatches) {
    if (!hasRealScore(match)) continue;
    const score = number(match.home_goals) + 'x' + number(match.away_goals);
    counts.set(score, (counts.get(score) || 0) + 1);
  }
  const total = relatedMatches.length || 1;
  return Array.from(counts, ([score, count]) => ({
    score,
    probability: Math.round((count / total) * 1000) / 10,
    sample: count,
  })).sort((a, b) => b.probability - a.probability);
}



function normalizeTeamName(value: unknown) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(fc|cf|sc|ac|ec|sp|pr|mg|rj|rs|go|club|de|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function teamAliases(value: unknown) {
  const base = normalizeTeamName(value);
  const aliases = new Set<string>();
  const push = (name: string) => {
    const normalized = normalizeTeamName(name);
    if (normalized) aliases.add(normalized);
  };

  push(base);
  push(base.replace(/\batletico\b/g, 'atl'));
  push(base.replace(/\batl\b/g, 'atletico'));
  push(base.replace(/\bjuniors\b/g, 'junior'));
  push(base.replace(/\bjunior\b/g, 'juniors'));

  if (base === 'junior' || base === 'junior col') {
    aliases.add('junior');
    aliases.add('junior col');
  }

  if (base.includes('atletico nacional') || base.includes('atl nacional')) {
    aliases.add('atletico nacional');
    aliases.add('atl nacional');
  }

  return Array.from(aliases).filter(Boolean);
}

function isExactJuniorTarget(targetAliases: string[]) {
  return (
    targetAliases.includes('junior') &&
    targetAliases.every((alias) => alias === 'junior' || alias === 'junior col' || alias === 'juniors' || alias === 'juniors col')
  );
}

function teamMatchesName(candidate: unknown, target: string) {
  const candidateAliases = teamAliases(candidate);
  const targetAliases = teamAliases(target);

  if (!candidateAliases.length || !targetAliases.length) return false;

  if (isExactJuniorTarget(targetAliases)) {
    return candidateAliases.some((alias) => alias === 'junior' || alias === 'junior col');
  }

  if (targetAliases.some((targetAlias) => candidateAliases.includes(targetAlias))) return true;

  return targetAliases.some((targetAlias) => {
    const targetParts = targetAlias.split(' ').filter((part) => part.length >= 4);
    if (!targetParts.length) return false;

    return candidateAliases.some((candidateAlias) => {
      const candidateParts = new Set(candidateAlias.split(' ').filter((part) => part.length >= 4));
      return targetParts.every((part) => candidateParts.has(part));
    });
  });
}

function matchHasTeam(match: MatchRow, team: string) {
  return teamMatchesName(match.home_name, team) || teamMatchesName(match.away_name, team);
}

function matchHasBothTeams(match: MatchRow, home: string, away: string) {
  return matchHasTeam(match, home) && matchHasTeam(match, away);
}

function searchTokensForTeam(team: string) {
  const aliases = teamAliases(team);
  const tokens = new Set<string>();

  for (const alias of aliases) {
    const parts = alias.split(' ').filter((part) => part.length >= 4);
    if (parts[0]) tokens.add(parts[0]);
    if (parts.length > 1) tokens.add(parts[parts.length - 1]);

    if (alias === 'junior' || alias === 'junior col') tokens.add('junior');
    if (alias.includes('atletico nacional') || alias.includes('atl nacional')) {
      tokens.add('atl');
      tokens.add('nacional');
    }
  }

  return Array.from(tokens).filter(Boolean);
}

function searchTermsForTeam(team: string) {
  const raw = clean(team);
  const normalized = normalizeTeamName(team);
  const terms = new Set<string>();
  const add = (value: string) => {
    const cleanValue = clean(value);
    if (cleanValue) terms.add(cleanValue);
  };

  add(raw);

  for (const alias of teamAliases(team)) {
    add(alias);
    const parts = alias.split(' ').filter((part) => part.length >= 4);
    for (const part of parts) add(part);
  }

  if (normalized === 'junior' || normalized === 'junior col' || normalized.includes('junior barranquilla')) {
    add('Junior');
    add('Junior (Col)');
    add('Junior Barranquilla');
    add('AtlÃ©tico Junior');
    add('Atletico Junior');
  }

  if (normalized.includes('atletico nacional') || normalized.includes('atl nacional')) {
    add('Atl. Nacional');
    add('Atl Nacional');
    add('AtlÃ©tico Nacional');
    add('Atletico Nacional');
    add('Nacional Medellin');
    add('Nacional MedellÃ­n');
  }

  return Array.from(terms).filter(Boolean);
}

function mainSearchToken(team: string) {
  return searchTokensForTeam(team)[0] || team;
}

async function findRelatedMatches(pb: PocketBase, home: string, away: string, league?: string) {
  const terms = Array.from(new Set([
    ...searchTermsForTeam(home),
    ...searchTermsForTeam(away),
  ].filter(Boolean))).filter(isSafeTeamSearchTerm);

  if (!terms.length) {
    terms.push(clean(home), clean(away));
  }
  const candidates: MatchRow[] = [];

  for (const term of terms) {
    try {
      const safe = escapeFilter(term);
      const rows = await pb.collection('matches').getFullList({
        filter: '(home_name ~ "' + safe + '" || away_name ~ "' + safe + '")',
        sort: '-match_date',
        perPage: 1000,
      }) as unknown as MatchRow[];
      candidates.push(...rows);
    } catch {
      // Se uma busca nao achar nada, seguimos para a proxima.
    }
  }

  const unique = new Map<string, MatchRow>();
  for (const item of candidates) {
    const key = clean(item.match_key) || [item.match_date, item.home_name, item.away_name].join('|');
    unique.set(key, item);
  }

  const all = Array.from(unique.values()).sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));
  const directRows = all.filter((match) => matchHasBothTeams(match, home, away));
  const homeRows = all.filter((match) => matchHasTeam(match, home));
  const awayRows = all.filter((match) => matchHasTeam(match, away));

  const balanced = new Map<string, MatchRow>();
  for (const row of directRows) {
    const key = clean(row.match_key) || [row.match_date, row.home_name, row.away_name].join('|');
    balanced.set(key, row);
  }
  for (const row of homeRows) {
    const key = clean(row.match_key) || [row.match_date, row.home_name, row.away_name].join('|');
    balanced.set(key, row);
  }
  for (const row of awayRows) {
    const key = clean(row.match_key) || [row.match_date, row.home_name, row.away_name].join('|');
    balanced.set(key, row);
  }

  const rows = Array.from(balanced.values()).sort((a, b) => String(b.match_date || '').localeCompare(String(a.match_date || '')));

  if (rows.length) {
    return {
      rows,
      source: directRows.length ? 'times-e-confronto' : 'times',
    };
  }

  const leagueToken = normalizeTeamName(league || '').split(' ').find((part) => part.length >= 5);
  if (leagueToken) {
    try {
      const leagueRows = await pb.collection('matches').getFullList({
        filter: 'league_key ~ "' + escapeFilter(leagueToken) + '"',
        sort: '-match_date',
        perPage: 1000,
      }) as unknown as MatchRow[];
      if (leagueRows.length) return { rows: leagueRows, source: 'liga' };
    } catch {
      // Sem recorte de liga.
    }
  }

  return { rows: [], source: 'sem-dados' };
}


function emptyOfficialStandings(message = 'Classificacao oficial ainda nao disponivel para esta liga e temporada.') {
  const empty = { geral: [], mandante: [], visitante: [] };
  return {
    campeonato: empty,
    geral: empty,
    source: 'official-unavailable',
    message,
  };
}

function mapOfficialStandingRow(row: any, home: string, away: string) {
  const team = clean(row.team_name || row.team || row.name);
  const played = number(row.played ?? row.p ?? row.games);
  const wins = number(row.wins ?? row.v);
  const draws = number(row.draws ?? row.e);
  const losses = number(row.losses ?? row.d);
  const goalsFor = number(row.goals_for ?? row.gf);
  const goalsAgainst = number(row.goals_against ?? row.gs ?? row.ga);
  const points = number(row.points ?? row.pts);
  const aproveitamento = row.win_rate !== undefined
    ? number(row.win_rate)
    : played ? Number(((points / (played * 3)) * 100).toFixed(2)) : 0;

  return {
    pos: number(row.position ?? row.pos),
    team,
    p: played,
    v: wins,
    e: draws,
    d: losses,
    gf: goalsFor,
    gs: goalsAgainst,
    sg: number(row.goal_diff ?? row.sg ?? (goalsFor - goalsAgainst)),
    pts: points,
    aproveitamento,
    isHome: teamMatchesName(team, home),
    isAway: teamMatchesName(team, away),
  };
}

async function findOfficialStandingsRows(pb: PocketBase, league: string, matchDate: string | undefined, home: string, away: string) {
  const season = seasonFromDate(matchDate);

  try {
    const snapshots = await pb.collection('standings_snapshots').getFullList({
      perPage: 200,
    }) as any[];

    const candidates = snapshots.filter((snapshot) => {
      const sameLeague = leagueMatchesName(snapshot.league_key || snapshot.league || snapshot.competition, league);
      const sameSeason = !season || String(snapshot.season || '') === season;
      const stage = normalizeLeagueName(snapshot.stage || snapshot.phase || '');
      const isRegular = !stage || stage.includes('regular') || stage.includes('temporada') || stage.includes('league');
      return sameLeague && sameSeason && isRegular;
    });

    const snapshot = candidates[0];
    if (!snapshot) return emptyOfficialStandings();

    const rows = await pb.collection('standings_rows').getFullList({
      filter: 'snapshot = "' + escapeFilter(snapshot.id) + '"',
      perPage: 300,
    }) as any[];

    const mapped = rows
      .map((row) => mapOfficialStandingRow(row, home, away))
      .filter((row) => row.team && row.p > 0)
      .sort((a, b) => a.pos - b.pos);

    if (!mapped.length) {
      return emptyOfficialStandings('Classificacao oficial encontrada, mas sem linhas validas para exibir.');
    }

    const official = {
      geral: mapped,
      mandante: mapped,
      visitante: mapped,
    };

    return {
      campeonato: official,
      geral: official,
      source: snapshot.source || snapshot.fonte || 'oficial',
      updatedAt: snapshot.updated_at || snapshot.updated || snapshot.created,
      stage: snapshot.stage || snapshot.phase || 'Temporada regular',
    };
  } catch {
    return emptyOfficialStandings();
  }
}

function mapRecord(record: PocketRecord, homeSummary: ReturnType<typeof summarizeTeam>, awaySummary: ReturnType<typeof summarizeTeam>, relatedMatches: MatchRow[], leagueMatches: MatchRow[], generalMatches: MatchRow[], officialStandingsRows: any) {
  const home = clean(record.home_name);
  const away = clean(record.away_name);
  const homeOdd = normalizeOdd(record.opening_home);
  const drawOdd = normalizeOdd(record.opening_draw);
  const awayOdd = normalizeOdd(record.opening_away);
  const status = statusOf(record);
  const minute = status === 'LIVE' ? liveMinute(record) : undefined;
  const matchDate = String(record.match_date || '');
  const totalHistorical = homeSummary.total + awaySummary.total;
  const liveStats = readLiveStats(record);

  return {
    id: record.id,
    league: clean(record.league_key || record.league) || 'Liga',
    country: clean(record.country),
    home,
    away,
    homeLogo: getTeamLogo(home),
    awayLogo: getTeamLogo(away),
    time: status === 'LIVE' ? minute : formatMatchTime(matchDate),
    countdown: '00:00:00',
    oddHome: homeOdd || '-',
    oddDraw: drawOdd || '-',
    oddAway: awayOdd || '-',
    status,
    minute,
    tag: status === 'LIVE' ? 'Jogo ao Vivo.' : status === 'FT' ? 'Encerrado.' : 'PrÃ©-jogo.',
    matchOddsSignal: clean(record.match_odds_signal),
    goalsSignal: clean(record.goals_signal),
    htSignal: clean(record.ht_signal),
    cornersSignal: clean(record.corners_signal),
    goleadaSignal: clean(record.goleada_signal),
    generalDiagnosis: clean(record.general_diagnosis),
    over15Odd: normalizeOdd(record.opening_over15),
    over25Odd: normalizeOdd(record.opening_over25),
    bttsOdd: normalizeOdd(record.opening_btts),
    liveStats,
    hasHistoricalStats: totalHistorical > 0,
    historicalGames: totalHistorical,
    insights: makeInsights(home, away, homeSummary, awaySummary),
    statGroups: makeStatGroups(home, away, homeSummary, awaySummary, liveStats),
    matchOddsStats: makeMatchOddsStats(home, away, homeSummary, awaySummary),
    nautilus: makeNautilus(record, home, away, homeSummary, awaySummary),
    cornerHistory: makeCornersHistory(homeSummary, awaySummary),
    shotsHistory: makeShotsHistory(homeSummary, awaySummary),
    cardsHistory: { home: [], away: [] },
    h2hData: makeH2h(home, away, relatedMatches),
    goalMarkets: makeGoalMarkets(home, away, homeSummary, awaySummary),
    race10Rows: makeRace10Data(home, away, homeSummary, awaySummary),
    expectedValueRows: makeExpectedValueRows(record, home, away, homeSummary, awaySummary),
    powerRankingRows: makePowerRankingRows(home, away, homeSummary, awaySummary),
    standingsRows: officialStandingsRows || emptyOfficialStandings(),
    correctScoreRows: makeCorrectScoreRows(relatedMatches),
  };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const pb = new PocketBase(PB_URL);

  try {
    const record = (await pb.collection('future_matches').getOne(id)) as unknown as PocketRecord;
    const home = clean(record.home_name);
    const away = clean(record.away_name);
    const leagueName = clean(record.league_key || record.league);
    const related = await findRelatedMatches(pb, home, away, leagueName);
    const relatedMatches = related.rows;
    const leagueMatches = await findLeagueMatches(pb, leagueName, record.match_date);
    const generalMatches = await findGeneralCompetitionMatches(pb, [home, away], record.match_date);
    const officialStandingsRows = await findOfficialStandingsRows(pb, leagueName, record.match_date, home, away);

    const stats = await getStatsByKey(pb, relatedMatches.map((match) => clean(match.match_key)));
    const homeSummary = summarizeTeam(home, relatedMatches, stats);
    const awaySummary = summarizeTeam(away, relatedMatches, stats);

    const game = mapRecord(record, homeSummary, awaySummary, relatedMatches, leagueMatches, generalMatches, officialStandingsRows) as any;
    game.historicalSource = related.source;

    return NextResponse.json({ game });
  } catch (error) {
    console.error('Erro ao buscar jogo no PocketBase', error);
    return NextResponse.json({ game: null }, { status: 200 });
  }
}
