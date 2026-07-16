'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { findGameById } from '@/app/data/games';
import { BetLensShell } from '@/components/BetLensShell';
import { usePersistentState } from '@/components/usePersistentState';

type TopMode = 'ia' | 'live';
type MarketButton = 'matchOdds' | 'nautilus' | 'escalacoes' | 'power' | 'golsMercados' | 'abel';
type Tab = 'ia' | 'estatisticas' | 'race' | 'confronto' | 'classificacao' | 'gols';
type StatScope = 'geral' | 'casa' | 'fora';
type GoalMarketTab = 'gols' | 'escanteios' | 'finalizacoes' | 'cartoes';
type LivePeriod = 'total' | 'first' | 'second';

function parseCountdownToSeconds(value?: string) {
  if (!value) return 0;
  const parts = value.split(':').map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return 0;
  return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
}

function formatCountdownSeconds(totalSeconds: number) {
  const total = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return pad(hours) + ':' + pad(minutes) + ':' + pad(seconds);
}

function getCountryFlag(country?: string) {
  const flags: Record<string, string> = {
    Brazil: 'BR',
    England: 'EN',
    Spain: 'ES',
    Italy: 'IT',
    Germany: 'DE',
    France: 'FR',
    Portugal: 'PT',
  };
  return flags[country || ''] || 'LG';
}

function getCountryName(country?: string) {
  const names: Record<string, string> = {
    Brazil: 'Brasil',
    England: 'Inglaterra',
    Spain: 'Espanha',
    Italy: 'Italia',
    Germany: 'Alemanha',
    France: 'Franca',
    Portugal: 'Portugal',
  };
  return names[country || ''] || country || '';
}

function buildLeagueHeader(game: any) {
  const country = getCountryName(game.country);
  const round = game.round || game.phase || 'Rodada 18';
  return [game.league, country, round].filter(Boolean).join(' - ');
}

function makeEmptyGame(id: string) {
  return {
    id,
    league: 'Carregando',
    country: '',
    home: 'Carregando',
    away: 'Carregando',
    homeLogo: '',
    awayLogo: '',
    time: '--:--',
    countdown: '00:00:00',
    oddHome: '-',
    oddDraw: '-',
    oddAway: '-',
    status: 'PRE',
    insights: [],
    statGroups: [],
  };
}

const marketButtons: { id: MarketButton; label: string }[] = [
  { id: 'matchOdds', label: 'Análise MatchOdds' },
  { id: 'nautilus', label: 'Pré-Análise' },
  { id: 'escalacoes', label: 'Análise Escalações' },
  { id: 'power', label: 'Power Ranking e Valor Esperado' },
  { id: 'golsMercados', label: 'Gols e Outros Mercados' },
  { id: 'abel', label: 'Pergunte ao Abel' },
];


function readStatPercent(game: any, labels: string[], fallback: number) {
  for (const group of game.statGroups || []) {
    for (const [label, value] of group.rows || []) {
      const normalized = String(label).toLowerCase();
      if (labels.some((item) => normalized.includes(item))) {
        const parsed = Number(String(value).replace(/[^0-9.,-]/g, '').replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return 0;
}

function liveStatLabel(pair?: { home: number | null; away: number | null }, suffix = '') {
  if (!pair) return '- x -';
  const home = pair.home === null || pair.home === undefined ? '-' : String(pair.home) + suffix;
  const away = pair.away === null || pair.away === undefined ? '-' : String(pair.away) + suffix;
  return home + ' x ' + away;
}

function liveValue(value: number | null | undefined) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function liveShare(home: number | null | undefined, away: number | null | undefined) {
  const homeValue = Math.max(0, liveValue(home) ?? 0);
  const awayValue = Math.max(0, liveValue(away) ?? 0);
  const total = homeValue + awayValue;
  if (!total) return 50;
  return Math.round((homeValue / total) * 100);
}

function liveDisplay(value: number | null | undefined, suffix = '') {
  const parsed = liveValue(value);
  return parsed === null ? '-' : String(parsed) + suffix;
}

function periodValue(value: number | null | undefined, period: LivePeriod) {
  const parsed = liveValue(value);
  if (parsed === null) return null;
  if (period === 'total') return parsed;
  if (period === 'first') return Math.max(0, Math.round(parsed * 0.45));
  return Math.max(0, parsed - Math.max(0, Math.round(parsed * 0.45)));
}

function periodPair(pair: any, period: LivePeriod) {
  if (!pair) return undefined;
  return {
    home: periodValue(pair.home, period),
    away: periodValue(pair.away, period),
  };
}

function buildLivePremiumRows(game: any, period: LivePeriod) {
  const stats = game.liveStats || {};
  const possession = stats.possession;
  const corners = periodPair(stats.corners, period);
  const shots = periodPair(stats.shots, period);
  const shotsOnGoal = periodPair(stats.shotsOnGoal, period);
  const shotsOffGoal = periodPair(stats.shotsOffGoal, period);
  const shotsBlocked = periodPair(stats.shotsBlocked, period);
  const shotsInsideBox = periodPair(stats.shotsInsideBox, period);
  const shotsOutsideBox = periodPair(stats.shotsOutsideBox, period);
  const dangerousAttacks = periodPair(stats.dangerousAttacks, period);
  const attacks = periodPair(stats.attacks, period);
  const passAccuracy = stats.passAccuracy;
  const ballSafe = periodPair(stats.ballSafe, period);
  const goalAttempts = periodPair(stats.goalAttempts, period);
  const saves = periodPair(stats.saves, period);
  const throwIns = periodPair(stats.throwIns, period);
  const goalKicks = periodPair(stats.goalKicks, period);
  const tackles = periodPair(stats.tackles, period);
  const fouls = periodPair(stats.fouls, period);
  const yellowCards = periodPair(stats.yellowCards, period);
  const redCards = periodPair(stats.redCards, period);
  const xg = periodPair(stats.xg, period);
  const pressureHome = Math.round((liveValue(dangerousAttacks?.home) ?? 0) * 0.65 + (liveValue(shots?.home) ?? 0) * 1.8 + (liveValue(corners?.home) ?? 0) * 2.4);
  const pressureAway = Math.round((liveValue(dangerousAttacks?.away) ?? 0) * 0.65 + (liveValue(shots?.away) ?? 0) * 1.8 + (liveValue(corners?.away) ?? 0) * 2.4);

  return [
    {
      group: 'Geral',
      rows: [
        { label: 'Posse de bola', home: possession?.home, away: possession?.away, suffix: '%' },
        { label: 'Pressão BetLens', home: pressureHome, away: pressureAway, suffix: '' },
      ],
    },
    {
      group: 'Finalização',
      rows: [
        { label: 'xG', home: xg?.home, away: xg?.away, suffix: '' },
        { label: 'Total de chutes', home: shots?.home, away: shots?.away, suffix: '' },
        { label: 'Chutes no gol', home: shotsOnGoal?.home, away: shotsOnGoal?.away, suffix: '' },
        { label: 'Chutes fora', home: shotsOffGoal?.home, away: shotsOffGoal?.away, suffix: '' },
        { label: 'Chutes bloqueados', home: shotsBlocked?.home, away: shotsBlocked?.away, suffix: '' },
        { label: 'Chutes dentro da area', home: shotsInsideBox?.home, away: shotsInsideBox?.away, suffix: '' },
        { label: 'Chutes fora da area', home: shotsOutsideBox?.home, away: shotsOutsideBox?.away, suffix: '' },
        { label: 'Tentativas de gol', home: goalAttempts?.home, away: goalAttempts?.away, suffix: '' },
      ],
    },
    {
      group: 'Ataque',
      rows: [
        { label: 'Ataques', home: attacks?.home, away: attacks?.away, suffix: '' },
        { label: 'Ataques perigosos', home: dangerousAttacks?.home, away: dangerousAttacks?.away, suffix: '' },
        { label: 'Escanteios', home: corners?.home, away: corners?.away, suffix: '' },
        { label: 'Laterais', home: throwIns?.home, away: throwIns?.away, suffix: '' },
        { label: 'Tiros de meta', home: goalKicks?.home, away: goalKicks?.away, suffix: '' },
      ],
    },
    {
      group: 'Passes',
      rows: [
        { label: 'Precisao passes', home: passAccuracy?.home, away: passAccuracy?.away, suffix: '%' },
        { label: 'Bola segura', home: ballSafe?.home, away: ballSafe?.away, suffix: '' },
      ],
    },
    {
      group: 'Defesa',
      rows: [
        { label: 'Defesas do goleiro', home: saves?.home, away: saves?.away, suffix: '' },
        { label: 'Desarmes', home: tackles?.home, away: tackles?.away, suffix: '' },
      ],
    },
    {
      group: 'Disciplina',
      rows: [
        { label: 'Faltas', home: fouls?.home, away: fouls?.away, suffix: '' },
        { label: 'Cartoes amarelos', home: yellowCards?.home, away: yellowCards?.away, suffix: '' },
        { label: 'Cartoes vermelhos', home: redCards?.home, away: redCards?.away, suffix: '' },
      ],
    },
  ].filter((section) => section.rows.some((row) => liveValue(row.home) !== null || liveValue(row.away) !== null));
}

function clampValue(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}


function buildMatchOddsAi(game: any) {
  if (!game.hasHistoricalStats) {
    return game.insights && game.insights.length ? game.insights : [{
      type: 'yellow',
      title: 'Aguardando estatísticas reais',
      text: 'Sem histórico suficiente para gerar leitura MatchOdds sem dados simulados.',
    }];
  }
  const homeOdd = Number(game.oddHome || 0);
  const drawOdd = Number(game.oddDraw || 0);
  const awayOdd = Number(game.oddAway || 0);
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 0);
  const draw = readStatPercent(game, ['empate'], 0);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 0);
  const over15 = readStatPercent(game, ['over 1.5'], 0);
  const over25 = readStatPercent(game, ['over 2.5'], 0);
  const btts = readStatPercent(game, ['ambas', 'btts'], 0);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 0);
  const favorite = homeOdd && awayOdd ? (homeOdd <= awayOdd ? game.home : game.away) : homeWin >= awayWin ? game.home : game.away;
  const favoriteChance = favorite === game.home ? homeWin : awayWin;
  const dog = favorite === game.home ? game.away : game.home;
  const dogChance = favorite === game.home ? awayWin : homeWin;
  const favoriteOdd = favorite === game.home ? homeOdd : awayOdd;
  const dogOdd = favorite === game.home ? awayOdd : homeOdd;
  const gap = Math.abs(homeWin - awayWin);
  const drawRisk = draw >= 28 || drawOdd <= 3.35;
  const goalsLean = over25 >= 58 ? 'aberto para gols' : over15 >= 75 ? 'com boa chance de ao menos dois gols' : 'mais controlado para gols';
  const bttsLean = btts >= 55 ? 'ambas marcam tem presença estatística' : 'BTTS não aparece como leitura principal';
  const valueSide = favoriteChance > 55 && favoriteOdd >= 1.65 ? favorite : drawRisk ? 'empate/entrada mais tardia' : 'favorito com cautela';

  return [
    {
      type: 'green',
      title: 'Leitura principal do MatchOdds',
      text: `${favorite} é o lado mais forte pela combinação de odds e estatísticas. A leitura aponta ${favoriteChance}% para o favorito contra ${dogChance}% de ${dog}, com diferença de ${gap} pontos percentuais.`,
    },
    {
      type: drawRisk ? 'yellow' : 'green',
      title: drawRisk ? 'Empate exige proteção' : 'Empate sob controle',
      text: drawRisk
        ? `O empate aparece com ${draw}% e odd ${drawOdd || '--'}, então a entrada seca no favorito pede confirmação por pressão, volume e tempo de jogo.`
        : `O empate está em ${draw}% e não domina a leitura. O favorito pode ser trabalhado com menor exposição se o volume confirmar.`,
    },
    {
      type: over25 >= 58 ? 'green' : 'yellow',
      title: 'Ritmo e gols influenciam o 1X2',
      text: `O mercado está ${goalsLean}: Over 1.5 em ${over15}%, Over 2.5 em ${over25}% e BTTS em ${btts}%. Isso ajuda a medir se o favorito precisa de placar aberto ou jogo controlado.`,
    },
    {
      type: confidence >= 82 ? 'green' : 'yellow',
      title: 'Confiança da leitura',
      text: `A confiança MatchOdds está em ${confidence}/100. Com esse nível, a IA prioriza ${valueSide}, mas ainda cruza a entrada com odds ao vivo, finalizações e ataques perigosos.`,
    },
    {
      type: 'green',
      title: 'Resumo objetivo da IA',
      text: `Pelos dados disponíveis, a melhor leitura é respeitar o favoritismo de ${favorite}, evitar exposição alta se o empate crescer e procurar valor quando odds, posse ofensiva e finalizações estiverem alinhadas.`,
    },
  ];
}

function buildAbelAnswer(game: any, question: string, matchOddsAi: { title: string; text: string; type?: string }[]) {
  const cleanQuestion = question.trim() || 'Faça uma análise geral deste jogo.';
  const homeOdd = Number(game.oddHome || 0);
  const drawOdd = Number(game.oddDraw || 0);
  const awayOdd = Number(game.oddAway || 0);
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 0);
  const draw = readStatPercent(game, ['empate'], 0);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 0);
  const over15 = readStatPercent(game, ['over 1.5'], 0);
  const over25 = readStatPercent(game, ['over 2.5'], 0);
  const btts = readStatPercent(game, ['ambas', 'btts'], 0);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 0);
  const favorite = homeWin >= awayWin ? game.home : game.away;
  const favoriteOdd = favorite === game.home ? homeOdd : awayOdd;
  const opponent = favorite === game.home ? game.away : game.home;
  const favoriteChance = favorite === game.home ? homeWin : awayWin;
  const impliedChance = favoriteOdd ? 100 / favoriteOdd : 0;
  const valueGap = favoriteChance - impliedChance;
  const evRead = valueGap >= 4 ? 'existe sinal de valor pela diferença entre probabilidade estimada e odd' : 'o valor precisa ser confirmado com preço melhor, volume ofensivo ou leitura ao vivo';
  const aiResume = matchOddsAi.map((item) => item.text).join(' ');

  return [
    `Pergunta analisada: "${cleanQuestion}"`,
    `Leitura do Abel: ${favorite} aparece como lado mais forte contra ${opponent}. O mercado mostra odds ${homeOdd || '--'} / ${drawOdd || '--'} / ${awayOdd || '--'}, com projeção estatística de ${homeWin}% para ${game.home}, ${draw}% para empate e ${awayWin}% para ${game.away}.`,
    `Gols e ritmo: Over 1.5 está em ${over15}%, Over 2.5 em ${over25}% e ambas marcam em ${btts}%. Isso ajuda a medir se a entrada precisa de jogo aberto ou controle de risco.`,
    `Valor e risco: ${evRead}. Confiança atual da leitura: ${confidence}/100.`,
    `Resumo técnico: ${aiResume}`,
  ].join('\n\n');
}


type EvMode = 'back' | 'lay';
type PowerTab = 'ranking' | 'valor';
type H2HMode = 'geral' | 'casa' | 'fora';
type LineupSide = 'home' | 'away';
type StandingsMode = 'campeonato' | 'geral' | 'mandante' | 'visitante' | 'performance';
type RaceFilter = 'geral' | 'mandante' | 'visitante';

function formatRaceDate(index: number, future = false) {
  const base = new Date(2026, 4, 29);
  const date = new Date(base);
  date.setDate(base.getDate() + (future ? index * 4 + 5 : -index * 4));
  return date.toLocaleDateString('pt-BR');
}

function normalizeRaceText(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function raceNamesMatch(candidate: unknown, target: unknown) {
  const a = normalizeRaceText(candidate);
  const b = normalizeRaceText(target);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function sameRaceCompetition(rowCompetition: unknown, gameLeague: unknown) {
  const a = normalizeRaceText(rowCompetition);
  const b = normalizeRaceText(gameLeague);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function buildRace10Team(game: any, side: 'home' | 'away', filter: RaceFilter, hideNext: boolean, sameCompetition: boolean) {
  const source = game?.race10?.[side] || game?.race10Rows?.[side] || [];
  if (!Array.isArray(source)) return [];

  const team = side === 'home' ? game?.home : game?.away;
  const league = game?.league || game?.competition || game?.leagueKey || game?.league_key;

  return source.filter((row: any) => {
    if (hideNext && row?.future) return false;
    if (sameCompetition && !sameRaceCompetition(row?.competition, league)) return false;
    if (filter === 'mandante') return raceNamesMatch(row?.homeTeam, team);
    if (filter === 'visitante') return raceNamesMatch(row?.awayTeam, team);
    return true;
  }).slice(0, 20);
}



function buildMatchOddsStats(game: any, scope: StatScope) {
  if (Array.isArray(game?.matchOddsStats) && game.matchOddsStats.length) {
    return game.matchOddsStats;
  }

  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 0);
  const draw = readStatPercent(game, ['empate'], 0);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 0);
  const over15 = readStatPercent(game, ['over 1.5'], 0);
  const over25 = readStatPercent(game, ['over 2.5'], 0);
  const btts = readStatPercent(game, ['ambas', 'btts'], 0);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 0);
  const scopeBoost = scope === 'casa' ? 1.08 : scope === 'fora' ? 0.94 : 1;
  const awayBoost = scope === 'fora' ? 1.08 : scope === 'casa' ? 0.94 : 1;

  function teamBlock(name: string, tone: 'green' | 'blue', win: number, boost: number, opponentWin: number) {
    const adjustedWin = clampValue(win * boost);
    const adjustedDraw = clampValue(draw * (2 - boost), 5, 70);
    const loss = clampValue(100 - adjustedWin - adjustedDraw, 0, 90);
    const scored = clampValue((over15 * 0.58 + btts * 0.32 + adjustedWin * 0.22) * boost);
    const suffered = clampValue((over25 * 0.38 + opponentWin * 0.35 + btts * 0.18) / boost);
    const avgGoals = ((scored + suffered) / 55).toFixed(2);
    const shots = clampValue(7 + adjustedWin / 8 + confidence / 18, 6, 22);
    const shotsOn = clampValue(shots * 0.34, 2, 9);
    const xgFor = Math.max(0.25, scored / 62).toFixed(2);
    const xgAgainst = Math.max(0.20, suffered / 68).toFixed(2);

    return {
      name,
      tone,
      general: [
        ['Vitórias (%)', adjustedWin + '%'],
        ['Primeiro a Marcar (%)', clampValue(adjustedWin * 0.55 + scored * 0.22) + '%'],
        ['Marcou Gols (%)', scored + '%'],
        ['Sofreu Gols (%)', suffered + '%'],
        ['Média Total de Gols', avgGoals],
        ['Média de Finalizações', String(shots)],
        ['Média de Finalizações no Alvo', String(shotsOn)],
        ['Expectativa de Gols a Favor Neste Confronto', xgFor],
        ['Expectativa de Gols Contra Neste Confronto', xgAgainst],
      ],
      first: [
        ['Venceu', clampValue(adjustedWin * 0.45) + '%'],
        ['Empatou', clampValue(adjustedDraw * 1.4) + '%'],
        ['Perdeu', clampValue(loss * 0.55) + '%'],
        ['Marcou Gols (%)', clampValue(scored * 0.42) + '%'],
        ['Sofreu Gols (%)', clampValue(suffered * 0.45) + '%'],
        ['Gols Marcados', String(clampValue(scored / 18, 0, 8))],
        ['Gols Sofridos', String(clampValue(suffered / 18, 0, 8))],
        ['Média de Gols Marcados', (scored / 100).toFixed(2)],
        ['Média de Gols Sofridos', (suffered / 100).toFixed(2)],
      ],
      second: [
        ['Venceu', clampValue(adjustedWin * 0.55) + '%'],
        ['Empatou', clampValue(adjustedDraw * 1.15) + '%'],
        ['Perdeu', clampValue(loss * 0.48) + '%'],
        ['Marcou Gols (%)', clampValue(scored * 0.58) + '%'],
        ['Sofreu Gols (%)', clampValue(suffered * 0.55) + '%'],
        ['Gols Marcados', String(clampValue(scored / 16, 0, 10))],
        ['Gols Sofridos', String(clampValue(suffered / 16, 0, 10))],
        ['Média de Gols Marcados', (scored / 92).toFixed(2)],
        ['Média de Gols Sofridos', (suffered / 92).toFixed(2)],
      ],
      goals: [
        ['0 - 15', clampValue(scored / 30, 0, 5), clampValue(suffered / 34, 0, 5)],
        ['16 - 30', clampValue(scored / 26, 0, 6), clampValue(suffered / 27, 0, 6)],
        ['31 - 45+', clampValue(scored / 22, 0, 7), clampValue(suffered / 22, 0, 7)],
        ['46 - 60', clampValue(scored / 24, 0, 7), clampValue(suffered / 29, 0, 7)],
        ['61 - 75', clampValue(scored / 20, 0, 8), clampValue(suffered / 21, 0, 8)],
        ['76 - 90+', clampValue(scored / 18, 0, 9), clampValue(suffered / 19, 0, 9)],
      ],
    };
  }

  return [
    teamBlock(game.home, 'green', homeWin, scopeBoost, awayWin),
    teamBlock(game.away, 'blue', awayWin, awayBoost, homeWin),
  ];
}

function buildNautilus(game: any) {
  return game?.nautilus || {
    source: 'Aguardando dados',
    sample: 0,
    cards: [],
    rows: [],
  };
}



function percentTone(value: number) {
  if (value >= 55) return 'high';
  if (value >= 35) return 'mid';
  return 'low';
}




function buildCardsMarketStats(game: any) {
  type CardGame = {
    received: number;
    opponent: number;
    first: number;
    second: number;
  };

  const source = game.cardsHistory || { home: [], away: [] };
  const homeGames: CardGame[] = source.home || [];
  const awayGames: CardGame[] = source.away || [];

  function avg(items: number[]) {
    if (!items.length) return 0;
    return items.reduce((sum, value) => sum + value, 0) / items.length;
  }

  function hitRate(games: CardGame[], predicate: (item: CardGame) => boolean) {
    if (!games.length) return 0;
    return Math.round((games.filter(predicate).length / games.length) * 100);
  }

  function fmt(value: number) {
    return value.toFixed(2).replace('.', ',');
  }

  function averageRows(place: string, games: CardGame[]) {
    return [
      ['Média de cartões no 1º tempo ' + place, fmt(avg(games.map((item) => item.first)))],
      ['Média de cartões no 2º tempo ' + place, fmt(avg(games.map((item) => item.second)))],
      ['Média de cartões recebidos ' + place, fmt(avg(games.map((item) => item.received)))],
      ['Média total de cartões nos jogos ' + place + ' (contando com os do visitante)', fmt(avg(games.map((item) => item.received + item.opponent)))],
    ];
  }

  function receivedRows(place: string, games: CardGame[]) {
    return [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5].map((line) => [
      'Mais de ' + line + ' cartões recebidos',
      hitRate(games, (item) => item.received > line) + '%',
    ]);
  }

  function totalRows(place: string, games: CardGame[]) {
    return [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5].map((line) => [
      'Mais de ' + line + ' cartões',
      hitRate(games, (item) => item.received + item.opponent > line) + '%',
    ]);
  }

  return [
    { title: 'Média de Cartões em casa', rows: averageRows('em casa', homeGames) },
    { title: 'Média de Cartões fora', rows: averageRows('fora', awayGames) },
    { title: 'Cartões recebidos em Casa', rows: receivedRows('em casa', homeGames) },
    { title: 'Cartões Recebidos Fora', rows: receivedRows('fora', awayGames) },
    { title: 'Total de Cartões em Casa (contando com os do visitante)', rows: totalRows('em casa', homeGames) },
    { title: 'Total de Cartões Fora (contando com os do mandante)', rows: totalRows('fora', awayGames) },
  ];
}


function buildShotsMarketStats(game: any) {
  const source = game.shotsHistory || { home: [], away: [] };
  const homeGames = source.home || [];
  const awayGames = source.away || [];

  function avg(items: number[]) {
    if (!items.length) return 0;
    return items.reduce((sum, value) => sum + value, 0) / items.length;
  }

  function fmt(value: number) {
    return value.toFixed(2).replace('.', ',');
  }

  function rows(games: any[]) {
    const hasShots = games.some((item) => Number(item.shots) > 0 || Number(item.shotsOn) > 0);
    const xgFor = avg(games.map((item) => Number(item.xgFor || 0)));
    const xgAgainst = avg(games.map((item) => Number(item.xgAgainst || 0)));
    const result = [];

    if (hasShots) {
      const shots = avg(games.map((item) => Number(item.shots || 0)));
      const shotsOn = avg(games.map((item) => Number(item.shotsOn || 0)));
      const goals = avg(games.map((item) => Number(item.goals || 0)));
      result.push(['Media de Finalizacoes', fmt(shots)]);
      result.push(['Media de Finalizacoes no alvo', fmt(shotsOn)]);
      result.push(['Finalizacoes para marcar um gol', fmt(shots / Math.max(0.25, goals))]);
      result.push(['Finalizacoes no alvo para marcar um gol', fmt(shotsOn / Math.max(0.25, goals))]);
    }

    if (xgFor || xgAgainst) {
      result.push(['xG medio a favor por jogo', fmt(xgFor)]);
      result.push(['xG medio contra por jogo', fmt(xgAgainst)]);
    }

    return result;
  }

  return [
    { title: 'Finalizacoes em Casa', rows: rows(homeGames) },
    { title: 'Finalizacoes Fora de Casa', rows: rows(awayGames) },
  ].filter((group) => group.rows.length);
}


function buildCornersMarketStats(game: any) {
  type CornerGame = {
    side: 'home' | 'away';
    for: number;
    against: number;
    firstFor: number;
    firstAgainst: number;
    secondFor: number;
    secondAgainst: number;
  };

  const source = game.cornerHistory || { home: [], away: [] };
  const homeGames: CornerGame[] = source.home || [];
  const awayGames: CornerGame[] = source.away || [];

  function avg(items: number[]) {
    if (!items.length) return 0;
    return items.reduce((sum, value) => sum + value, 0) / items.length;
  }

  function hitRate(games: CornerGame[], predicate: (item: CornerGame) => boolean) {
    if (!games.length) return 0;
    return Math.round((games.filter(predicate).length / games.length) * 100);
  }

  function fmt(value: number) {
    return value.toFixed(2).replace('.', ',');
  }

  function mainRows(place: string, games: CornerGame[]) {
    const forAvg = avg(games.map((item) => item.for));
    const againstAvg = avg(games.map((item) => item.against));

    return [
      ['Terminou com mais escanteios ' + place, hitRate(games, (item) => item.for > item.against) + '%'],
      ['Média de cantos a favor jogando ' + place, fmt(forAvg)],
      ['Média de cantos contra jogando ' + place, fmt(againstAvg)],
      ['Média total de cantos jogando ' + place, fmt(forAvg + againstAvg)],
    ];
  }

  function halfRows(place: string, label: string, games: CornerGame[], half: 'first' | 'second') {
    const forKey = half === 'first' ? 'firstFor' : 'secondFor';
    const againstKey = half === 'first' ? 'firstAgainst' : 'secondAgainst';
    const forAvg = avg(games.map((item) => item[forKey]));

    return [
      ['Terminou o ' + label + ' com mais escanteios ' + place, hitRate(games, (item) => item[forKey] > item[againstKey]) + '%'],
      ['Média de cantos a favor no ' + label + ' ' + place, fmt(forAvg)],
      ['Ganhou mais de 2 cantos no ' + label + ' ' + place, hitRate(games, (item) => item[forKey] > 2) + '%'],
      ['Ganhou mais de 3 cantos no ' + label + ' ' + place, hitRate(games, (item) => item[forKey] > 3) + '%'],
    ];
  }

  return [
    { title: 'Escanteios em Casa', rows: mainRows('em casa', homeGames) },
    { title: 'Escanteios Fora', rows: mainRows('fora', awayGames) },
    { title: 'Escanteios em Casa - 1º Tempo', rows: halfRows('em casa', '1º tempo', homeGames, 'first') },
    { title: 'Escanteios Fora - 1º Tempo', rows: halfRows('fora', '1º tempo', awayGames, 'first') },
    { title: 'Escanteios em Casa - 2º Tempo', rows: halfRows('em casa', '2º tempo', homeGames, 'second') },
    { title: 'Escanteios Fora - 2º Tempo', rows: halfRows('fora', '2º tempo', awayGames, 'second') },
  ];
}

function buildGoalsMarketStats(game: any) {
  if (game?.goalMarkets) return game.goalMarkets;

  return {
    home: game.home,
    away: game.away,
    total: [],
    halves: [],
  };
}
function buildH2HRows(game: any, mode: H2HMode) {
  return game.h2hData || { rows: [], summary: { home: 0, draw: 0, away: 0 } };
}



function buildStandingsRows(game: any, mode: StandingsMode) {
  const source = game?.standingsRows;
  if (!source) return [];

  if (Array.isArray(source)) return source;

  if (mode === 'campeonato') return source?.campeonato?.geral || [];
  if (mode === 'mandante') return source?.campeonato?.mandante || source?.geral?.mandante || [];
  if (mode === 'visitante') return source?.campeonato?.visitante || source?.geral?.visitante || [];
  if (mode === 'performance') return source?.campeonato?.geral || source?.geral?.geral || [];

  return source?.geral?.geral || source?.campeonato?.geral || [];
}
function buildExpectedValueRows(game: any, mode: EvMode) {
  const source = game?.expectedValueRows?.[mode] || game?.expectedValueRows || [];
  if (!Array.isArray(source)) return [];
  return source;
}



function buildPowerRankingRows(game: any) {
  return game.powerRankingRows || [];
}



function buildGoalModeRows(game: any, side: 'home' | 'away') {
  const source = game?.goalModeRows?.[side] || game?.goalModeRows || [];
  if (!Array.isArray(source)) return [];
  return source;
}


function buildLineupAnalysis(game: any) {
  const emptyLeaders = { scorer: null, assister: null, defender: null, keeper: null, starterScore: 0 };
  return {
    hasOfficial: Boolean(game.lineupsOfficial),
    home: game.lineups?.home || [],
    away: game.lineups?.away || [],
    homeLeaders: game.lineupLeaders?.home || emptyLeaders,
    awayLeaders: game.lineupLeaders?.away || emptyLeaders,
  };
}



const tabs: { id: Tab; label: string }[] = [
  { id: 'ia', label: 'Análise I.A.' },
  { id: 'estatisticas', label: 'Estatísticas' },
  { id: 'race', label: 'Race 10' },
  { id: 'confronto', label: 'Confronto Direto' },
  { id: 'classificacao', label: 'Classificação' },
  { id: 'gols', label: 'Modo dos Gols' },
];

export default function GameDetailsPage() {
  const params = useParams<{ id: string }>();
  const localGame = null;
  const [remoteGame, setRemoteGame] = useState<any | null>(null);
  const [loadingGame, setLoadingGame] = useState(true);
  const game = remoteGame || localGame || makeEmptyGame(params.id);
  const hasGame = Boolean(remoteGame || localGame);

  useEffect(() => {
    let active = true;
    setLoadingGame(true);

    fetch('/api/game/' + encodeURIComponent(params.id), { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (active) setRemoteGame(data.game || null);
      })
      .catch(() => {
        if (active) setRemoteGame(null);
      })
      .finally(() => {
        if (active) setLoadingGame(false);
      });

    return () => {
      active = false;
    };
  }, [params.id]);

  const memoryPrefix = 'betlens:jogo:' + params.id + ':';
  const [activeTopMode, setActiveTopMode] = usePersistentState<TopMode>(memoryPrefix + 'top-mode', 'ia');
  const [activeMarket, setActiveMarket] = usePersistentState<MarketButton>(memoryPrefix + 'market', 'matchOdds');
  const [activeTab, setActiveTab] = usePersistentState<Tab>(memoryPrefix + 'tab', 'ia');
  const [statScope, setStatScope] = usePersistentState<StatScope>(memoryPrefix + 'stat-scope', 'geral');
  const [goalMarketTab, setGoalMarketTab] = usePersistentState<GoalMarketTab>(memoryPrefix + 'goal-market-tab', 'gols');
  const [raceHomeFilter, setRaceHomeFilter] = usePersistentState<RaceFilter>(memoryPrefix + 'race-home-filter', 'geral');
  const [raceAwayFilter, setRaceAwayFilter] = usePersistentState<RaceFilter>(memoryPrefix + 'race-away-filter', 'geral');
  const [raceHideNextHome, setRaceHideNextHome] = usePersistentState(memoryPrefix + 'race-hide-next-home', false);
  const [raceHideNextAway, setRaceHideNextAway] = usePersistentState(memoryPrefix + 'race-hide-next-away', false);
  const [raceSameCompetitionHome, setRaceSameCompetitionHome] = usePersistentState(memoryPrefix + 'race-same-competition-home', false);
  const [raceSameCompetitionAway, setRaceSameCompetitionAway] = usePersistentState(memoryPrefix + 'race-same-competition-away', false);
  const [raceShowAllHome, setRaceShowAllHome] = usePersistentState(memoryPrefix + 'race-show-all-home', false);
  const [raceShowAllAway, setRaceShowAllAway] = usePersistentState(memoryPrefix + 'race-show-all-away', false);
  const [standingsMode, setStandingsMode] = usePersistentState<StandingsMode>(memoryPrefix + 'standings-mode', 'campeonato');
  const [h2hMode, setH2hMode] = usePersistentState<H2HMode>(memoryPrefix + 'h2h-mode', 'geral');
  const [h2hShowAll, setH2hShowAll] = usePersistentState(memoryPrefix + 'h2h-show-all', false);
  const [lineupSide, setLineupSide] = usePersistentState<LineupSide>(memoryPrefix + 'lineup-side', 'home');
  const [powerTab, setPowerTab] = usePersistentState<PowerTab>(memoryPrefix + 'power-tab', 'ranking');
  const [evMode, setEvMode] = usePersistentState<EvMode>(memoryPrefix + 'ev-mode', 'back');
  const [livePeriod, setLivePeriod] = usePersistentState<LivePeriod>(memoryPrefix + 'live-period', 'total');
  const [countdownSeconds, setCountdownSeconds] = useState(() => parseCountdownToSeconds(game.countdown));

  useEffect(() => {
    setCountdownSeconds(parseCountdownToSeconds(game.countdown));
  }, [game.countdown, game.id]);

  useEffect(() => {
    if (game.status === 'LIVE') return;
    const timer = window.setInterval(() => {
      setCountdownSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [game.status]);

  useEffect(() => {
    if (!hasGame || game.status !== 'LIVE') return;
    setActiveTopMode('live');
    setActiveMarket('matchOdds');
    setActiveTab('estatisticas');
  }, [game.id, game.status, hasGame, setActiveMarket, setActiveTab, setActiveTopMode]);

  const displayCountdown = game.status === 'LIVE'
    ? game.countdown || '--:--:--'
    : game.status === 'FT'
      ? 'Encerrado'
      : formatCountdownSeconds(countdownSeconds);
  const matchTimeLabel = game.status === 'LIVE' ? game.minute || 'LIVE' : game.status === 'FT' ? 'Encerrado' : game.time;
  const matchOddsStats: any[] = buildMatchOddsStats(game, statScope);
  const nautilus: any = buildNautilus(game);
  const matchOddsAi: any[] = buildMatchOddsAi(game);
  const goalsMarketStats: any = buildGoalsMarketStats(game);
  const cornersMarketStats: any = buildCornersMarketStats(game);
  const shotsMarketStats: any = buildShotsMarketStats(game);
  const cardsMarketStats: any = buildCardsMarketStats(game);
  const raceHomeRows: any[] = buildRace10Team(game, 'home', raceHomeFilter, raceHideNextHome, raceSameCompetitionHome);
  const raceAwayRows: any[] = buildRace10Team(game, 'away', raceAwayFilter, raceHideNextAway, raceSameCompetitionAway);
  const standingsRows: any[] = buildStandingsRows(game, standingsMode);
  const h2hData: any = buildH2HRows(game, h2hMode);
  const goalModeHomeRows: any[] = buildGoalModeRows(game, 'home');
  const goalModeAwayRows: any[] = buildGoalModeRows(game, 'away');
  const lineupAnalysis: any = buildLineupAnalysis(game);
  const powerRankingRows: any[] = buildPowerRankingRows(game);
  const expectedValueRows: any[] = buildExpectedValueRows(game, evMode);
  const selectedLineup = lineupSide === 'home'
    ? { team: game.home, rows: lineupAnalysis.home, leaders: lineupAnalysis.homeLeaders, tone: 'home' }
    : { team: game.away, rows: lineupAnalysis.away, leaders: lineupAnalysis.awayLeaders, tone: 'away' };
  const [abelQuestion, setAbelQuestion] = useState('');
  const [abelAnswer, setAbelAnswer] = useState('');
  const [abelLoading, setAbelLoading] = useState(false);
  const abelSuggestions = [
    'Análise Geral',
    'Estatísticas e Forma',
    'Gols e Placares',
    'Valor e Odds',
    'Mercados Alternativos',
    'Escalações e Elenco',
    'Backtesting',
    'Lesões e Notícias',
  ];
  if (loadingGame) {
    return (
      <BetLensShell title="Análise BetLens" subtitle="Carregando dados reais da partida">
        <section style={{
          marginTop: 16,
          border: '1px solid rgba(30, 232, 139, 0.25)',
          borderRadius: 18,
          padding: 24,
          background: 'linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98))'
        }}>
          <span style={{ color: '#e5d36a', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>
            BetLens Intelligence
          </span>
          <h2 style={{ margin: '8px 0', fontSize: 24 }}>Carregando análise do jogo...</h2>
          <p style={{ margin: 0, color: '#9db6cc', fontWeight: 800 }}>
            Buscando odds e estatísticas.
          </p>
        </section>
      </BetLensShell>
    );
  }

  if (!hasGame) {
    return (
      <BetLensShell title="Análise BetLens" subtitle="Dados reais da partida">
        <section style={{
          marginTop: 16,
          border: '1px solid rgba(30, 232, 139, 0.25)',
          borderRadius: 18,
          padding: 24,
          background: 'linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98))'
        }}>
          <span style={{ color: '#e5d36a', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>
            BetLens Intelligence
          </span>
          <h2 style={{ margin: '8px 0', fontSize: 24 }}>Jogo real não encontrado</h2>
          <p style={{ margin: 0, color: '#9db6cc', fontWeight: 800 }}>
            Esta página só abre quando o jogo estiver disponível com dados reais.
          </p>
        </section>
      </BetLensShell>
    );
  }

  async function askAbel(nextQuestion = abelQuestion) {
    const question = nextQuestion.trim() || 'Faça uma análise geral deste jogo.';
    setAbelQuestion(question);
    setAbelLoading(true);
    setAbelAnswer('');
    try {
      const response = await fetch('/api/abel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: params.id,
          question,
          localContext: matchOddsAi.map((item: { title: string; text: string }) => item.title + ': ' + item.text).join('\n'),
        }),
      });
      const data = await response.json();
      const sources = Array.isArray(data.sources) && data.sources.length
        ? '\n\nReferências da resposta:\n' + data.sources.map((source: { title: string; url: string }) => '- ' + source.title + ': ' + source.url).join('\n')
        : '';
      const warning = data.warning ? '\n\nObservação: ' + data.warning : '';
      setAbelAnswer((data.answer || buildAbelAnswer(game, question, matchOddsAi)) + sources + warning);
    } catch {
      setAbelAnswer(buildAbelAnswer(game, question, matchOddsAi));
    } finally {
      setAbelLoading(false);
    }
  }

  return (
    <main className={activeTopMode === 'live' ? 'detail-page live-mode' : 'detail-page'}>
      <header className="topbar">
        <Link href="/pre-live" className="back">Voltar</Link>
        <div className="brand">
          <h1>I.A. MATCH ODDS - ANÁLISE PRÉ COMPLETA</h1>
          <strong>BetLens</strong>
        </div>
        <div className="actions">
          <button
            className={activeTopMode === 'ia' ? 'active' : ''}
            onClick={() => {
              setActiveTopMode('ia');
              setActiveMarket('matchOdds');
              setActiveTab('ia');
            }}
          >
            Análise IA
          </button>
          <button
            className={activeTopMode === 'live' ? 'active live' : 'live'}
            onClick={() => {
              setActiveTopMode('live');
              setActiveMarket('matchOdds');
              setActiveTab('estatisticas');
            }}
          >
            Live
          </button>
        </div>
      </header>

      <section className="hero hero-cscore">
        <div className="league match-league">
          <span className="league-flag">{getCountryFlag(game.country)}</span>
          <span>{buildLeagueHeader(game)}</span>
          <span className="league-live-icon">5</span>
        </div>
        <div className="teams">
          <article className="team-card home-card">
            {game.homeLogo ? <img src={game.homeLogo} alt={game.home} /> : <span className="team-logo-fallback">{game.home.slice(0, 2).toUpperCase()}</span>}
            <h2>{game.home}</h2>
            <div className="open-odd"><span>ODDS DE ABERTURA</span><b>{game.oddHome}</b></div>
          </article>

          <aside className="score-card">
            <h3 className={game.status === 'LIVE' ? 'live-time' : ''}>{matchTimeLabel}</h3>
            <p><span className="clock-dot">◷</span> {displayCountdown}</p>
            <div className="draw"><span>X</span><b>{game.oddDraw}</b></div>
          </aside>

          <article className="team-card away-card">
            {game.awayLogo ? <img src={game.awayLogo} alt={game.away} /> : <span className="team-logo-fallback">{game.away.slice(0, 2).toUpperCase()}</span>}
            <h2>{game.away}</h2>
            <div className="open-odd away"><b>{game.oddAway}</b></div>
          </article>
        </div>
      </section>

      {activeTopMode === 'live' && game.status === 'LIVE' && game.liveStats ? (
        <>
        <section className="live-premium-panel">
          <div className="live-premium-top">
            <span>AO VIVO</span>
            <strong>{game.minute || game.liveStats.minute || 'LIVE'}</strong>
            <em>{game.league}</em>
          </div>

          <div className="live-premium-scoreboard">
            <article>
              {game.homeLogo ? <img src={game.homeLogo} alt={game.home} /> : <span>{game.home.slice(0, 2).toUpperCase()}</span>}
              <strong>{game.home}</strong>
              <small>{game.oddHome}</small>
            </article>

            <div className="live-score-core">
              <b>LIVE</b>
              <strong>{game.minute || game.liveStats.minute || '0\''}</strong>
              <span>Estatisticas reais em campo</span>
            </div>

            <article>
              {game.awayLogo ? <img src={game.awayLogo} alt={game.away} /> : <span>{game.away.slice(0, 2).toUpperCase()}</span>}
              <strong>{game.away}</strong>
              <small>{game.oddAway}</small>
            </article>
          </div>

          <div className="live-premium-tabs">
            <button className={livePeriod === 'total' ? 'active' : ''} onClick={() => setLivePeriod('total')} type="button">Total</button>
            <button className={livePeriod === 'first' ? 'active' : ''} onClick={() => setLivePeriod('first')} type="button">1º Tempo</button>
            <button className={livePeriod === 'second' ? 'active' : ''} onClick={() => setLivePeriod('second')} type="button">2º Tempo</button>
          </div>

          <div className="live-field-card">
            <div className="field-line center" />
            <div className="field-box left" />
            <div className="field-box right" />
            <div
              className="field-pressure"
              style={{ left: Math.max(12, Math.min(78, liveShare(game.liveStats?.dangerousAttacks?.away, game.liveStats?.dangerousAttacks?.home))) + '%' }}
            />
            <div className="field-team home">
              <strong>{game.home}</strong>
              <span>{liveDisplay(game.liveStats?.dangerousAttacks?.home)}</span>
            </div>
            <div className="field-team away">
              <strong>{game.away}</strong>
              <span>{liveDisplay(game.liveStats?.dangerousAttacks?.away)}</span>
            </div>
            <div className="field-caption">
              <span>Território por ataques perigosos</span>
              <b>{liveStatLabel(game.liveStats?.dangerousAttacks)}</b>
            </div>
          </div>

          <div className="live-premium-stats">
            {buildLivePremiumRows(game, livePeriod).map((section) => (
              <section key={section.group}>
                <h3>{section.group}</h3>
                {section.rows.map((row) => {
                  const homePercent = liveShare(row.home, row.away);
                  const awayPercent = 100 - homePercent;
                  return (
                    <div className="live-stat-row" key={row.label}>
                      <div className="live-stat-values">
                        <strong>{liveDisplay(row.home, row.suffix)}</strong>
                        <span>{row.label}</span>
                        <strong>{liveDisplay(row.away, row.suffix)}</strong>
                      </div>
                      <div className="live-stat-bars">
                        <i className="home" style={{ width: homePercent + '%' }} />
                        <i className="away" style={{ width: awayPercent + '%' }} />
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        </section>

        <section className="live-stats-strip" hidden>
          <article>
            <span>Posse real</span>
            <strong>{liveStatLabel(game.liveStats.possession, '%')}</strong>
            <p>{game.home} x {game.away}</p>
          </article>
          <article>
            <span>Escanteios</span>
            <strong>{liveStatLabel(game.liveStats.corners)}</strong>
            <p>Atualizado pelo jogo ao vivo</p>
          </article>
          <article>
            <span>Finalizações</span>
            <strong>{liveStatLabel(game.liveStats.shots)}</strong>
            <p>Volume ofensivo real</p>
          </article>
          <article>
            <span>Ataques perigosos</span>
            <strong>{liveStatLabel(game.liveStats.dangerousAttacks)}</strong>
            <p>Pressão atual da partida</p>
          </article>
        </section>
        </>
      ) : null}

      <nav className="market-buttons">
        {marketButtons.map((button) => (
          <button
            key={button.id}
            className={activeMarket === button.id ? 'active' : ''}
            onClick={() => setActiveMarket(button.id)}
          >
            {button.label}
          </button>
        ))}
      </nav>

      <nav className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section className="content">
        {activeMarket === 'nautilus' ? (
          <div className="nautilus-panel">
            <section className="nautilus-head">
              <div>
                <span>Radar</span>
                <h2>Central de Pré-Análise</h2>
                <p>Match Odds, Over/Under e BTTS organizados com os dados internos da análise pré-live.</p>
              </div>
              <strong>{nautilus.sample || 0} jogos no recorte</strong>
            </section>

            <div className="nautilus-cards">
              {nautilus.cards.map((card: any) => (
                <article className={'nautilus-card ' + (card.tone || 'gold')} key={card.title}>
                  <span>{card.title}</span>
                  <strong>{card.main}</strong>
                  <p>{card.detail}</p>
                </article>
              ))}
            </div>

            <section className="nautilus-odds">
              <h3>Odds de Referência</h3>
              <div>
                {nautilus.rows.map(([label, value]: [string, string]) => (
                  <article key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'estatisticas' ? (
          <div className="matchodds-stats">
            <div className="stat-scope-tabs">
              {[
                ['geral', 'Geral'],
                ['casa', 'Casa'],
                ['fora', 'Fora'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={statScope === id ? 'active' : ''}
                  onClick={() => setStatScope(id as StatScope)}
                >
                  {label}
                </button>
              ))}
            </div>

            {matchOddsStats
              .filter((team: any, index: number) => statScope === 'geral' || (statScope === 'casa' ? index === 0 : index === 1))
              .map((team: any) => (
              <section className={'mo-block ' + team.tone} key={team.name}>
                <h3>Geral {team.name}</h3>
                <div className="mo-grid general">
                  {team.general.map(([label, value]: [string, string]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <h3>1º Tempo</h3>
                <div className="mo-grid half">
                  {team.first.map(([label, value]: [string, string]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <h3>2º Tempo</h3>
                <div className="mo-grid half">
                  {team.second.map(([label, value]: [string, string]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <h3>Tempo dos Gols (min)</h3>
                <div className="goal-time-table">
                  <div className="goal-head">
                    <span>Status</span>
                    {team.goals.map(([range]: [string, number, number]) => <span key={range}>{range}</span>)}
                  </div>
                  <div>
                    <strong>Marcou</strong>
                    {team.goals.map(([range, marked]: [string, number, number]) => <b className="good" key={range + 'm'}>{marked}</b>)}
                  </div>
                  <div>
                    <strong>Sofreu</strong>
                    {team.goals.map(([range, , conceded]: [string, number, number]) => <b className="bad" key={range + 's'}>{conceded}</b>)}
                  </div>
                </div>
              </section>
            ))}
          </div>
        ) : activeMarket === 'power' ? (
          <div className="power-panel">
            <div className="power-tabs">
              <button className={powerTab === 'ranking' ? 'active' : ''} onClick={() => setPowerTab('ranking')}>
                Power Ranking
              </button>
              <button className={powerTab === 'valor' ? 'active' : ''} onClick={() => setPowerTab('valor')}>
                Valor Esperado Match Odds
              </button>
            </div>

            {powerTab === 'ranking' ? (
              <section className="power-ranking-card">
                <h3>Power Ranking</h3>
                <div className="power-table">
                  <div>
                    <span>Power Ranking</span>
                    <span>Time</span>
                    <span>Partidas Jogadas na Temporada</span>
                    <span>Índice de Ataque (maior é melhor)</span>
                    <span>Índice de Defesa (menor é melhor)</span>
                    <span>Índice Geral</span>
                  </div>
                  {powerRankingRows.map((row) => (
                    <div className={row.isHome ? 'home' : row.isAway ? 'away' : ''} key={row.team}>
                      <b>{row.rank}º</b>
                      <strong>{row.team}</strong>
                      <span>{row.played}</span>
                      <span className={row.attack >= 1 ? 'good' : row.attack >= 0.85 ? 'mid' : 'bad'}>{row.attack.toFixed(2)}</span>
                      <span className={row.defense <= 0.85 ? 'good' : row.defense <= 1.12 ? 'mid' : 'bad'}>{row.defense.toFixed(2)}</span>
                      <span className={row.general >= 0.20 ? 'good' : row.general >= -0.10 ? 'mid' : 'bad'}>{row.general.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section className="expected-value-panel">
                <div className="ev-mode-row">
                  <button className={evMode === 'back' ? 'ev-word active-back' : 'ev-word'} onClick={() => setEvMode('back')}>
                    BACK
                  </button>
                  <span
                    className="ev-switch"
                    role="button"
                    tabIndex={0}
                    onClick={() => setEvMode(evMode === 'back' ? 'lay' : 'back')}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') setEvMode(evMode === 'back' ? 'lay' : 'back');
                    }}
                    aria-label="Alternar Back Lay"
                  >
                    <i className={evMode === 'lay' ? 'lay' : 'back'} />
                  </span>
                  <button className={evMode === 'lay' ? 'ev-word active-lay' : 'ev-word'} onClick={() => setEvMode('lay')}>
                    LAY
                  </button>
                </div>
                <h3>Valor Esperado Match Odds ({evMode === 'back' ? 'Back' : 'Lay'})</h3>

                <div className="ev-games">
                  {expectedValueRows.map((row) => (
                    <article className="ev-game-card" key={evMode + row.time + row.home + row.away}>
                      <div className="ev-game-head">
                        <strong>{row.time}</strong>
                        <span>{row.home}</span>
                        <b>X</b>
                        <span>{row.away}</span>
                      </div>
                      <div className="ev-game-lines">
                        <strong>Odd Mercado (Atual)</strong>
                        {row.cells.map((cell: any) => <span key={cell.label + 'odd'}>{cell.odd.toFixed(2)}</span>)}
                        <strong>Odd Justa</strong>
                        {row.cells.map((cell: any) => <span key={cell.label + 'fair'}>{cell.fairOdd.toFixed(2)}</span>)}
                        <strong className="ev-label">
                          Valor Esperado{' '}
                          <span
                            style={{
                              color: evMode === 'back' ? '#4da3ff' : '#ff4fc3',
                              background: 'transparent',
                              border: 0,
                              boxShadow: 'none',
                              padding: 0,
                              margin: 0,
                              minWidth: 0,
                              height: 'auto',
                              borderRadius: 0,
                              display: 'inline',
                              fontWeight: 950,
                            }}
                          >
                            ({evMode === 'back' ? 'Back' : 'Lay'})
                          </span>
                        </strong>
                        {row.cells.map((cell: any) => (
                          <span className={cell.ev >= 0 ? 'positive' : 'negative'} key={cell.label + 'ev'}>
                            {cell.ev.toFixed(2)}
                          </span>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              </section>            )}
          </div>
        ) : activeMarket === 'escalacoes' ? (
          <div className="lineup-panel">
            {!lineupAnalysis.hasOfficial ? (
              <div className="lineup-alert">
                ATENÇÃO: As escalações deste jogo ainda não estão disponíveis. O tempo médio para chegada das escalações é de 30 minutos antes do início da partida. Confira abaixo o elenco das equipes:
              </div>
            ) : (
              <div className="lineup-alert ok">
                Escalações oficiais detectadas. A I.A. já está cruzando titulares, artilheiros, assistências e força defensiva.
              </div>
            )}

            <div className="lineup-ai-grid single">
              <article>
                <h3>{selectedLineup.team}</h3>
                <div><span>Força provável dos titulares</span><b>{selectedLineup.leaders.starterScore}%</b></div>
                <div><span>Artilheiro monitorado</span><b>{selectedLineup.leaders.scorer?.name || 'Aguardando dados'}</b></div>
                <div><span>Líder em assistências</span><b>{selectedLineup.leaders.assister?.name || 'Aguardando dados'}</b></div>
                <div><span>Melhor defensor</span><b>{selectedLineup.leaders.defender?.name || 'Aguardando dados'}</b></div>
                <div><span>Goleiro provável</span><b>{selectedLineup.leaders.keeper?.name || 'Aguardando dados'}</b></div>
              </article>
            </div>

            <div className="lineup-team-tabs">
              <button className={lineupSide === 'home' ? 'active' : ''} onClick={() => setLineupSide('home')}>
                Mandante - {game.home}
              </button>
              <button className={lineupSide === 'away' ? 'active' : ''} onClick={() => setLineupSide('away')}>
                Visitante - {game.away}
              </button>
            </div>

            <section className={'lineup-table-card single ' + selectedLineup.tone}>
              <h3>{selectedLineup.team}</h3>
              <div className="lineup-table">
                <div>
                  <span>Nº</span>
                  <span>Nome</span>
                  <span>Conf.</span>
                  <span>Pos.</span>
                  <span>Gols</span>
                  <span>Assist.</span>
                  <span>Desarmes</span>
                  <span>CA</span>
                  <span>CV</span>
                  <span>Idade</span>
                </div>
                {selectedLineup.rows.map((player: any) => (
                  <div key={player.team + player.name}>
                    <span>{player.number}</span>
                    <strong>{player.name}</strong>
                    <span className="chance"><i style={{ width: player.chance + '%' }} /><b>{player.chance}%</b></span>
                    <span>{player.role}</span>
                    <span>{player.goals}</span>
                    <span>{player.assists}</span>
                    <span>{player.tackles}</span>
                    <span>{player.yellow}</span>
                    <span>{player.red}</span>
                    <span>{player.age}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'race' ? (
          <div className="race10-panel">
            {[
              {
                side: 'home',
                team: game.home,
                rows: raceHomeRows,
                filter: raceHomeFilter,
                setFilter: setRaceHomeFilter,
                hideNext: raceHideNextHome,
                setHideNext: setRaceHideNextHome,
                sameCompetition: raceSameCompetitionHome,
                setSameCompetition: setRaceSameCompetitionHome,
                showAll: raceShowAllHome,
                setShowAll: setRaceShowAllHome,
                tone: 'home',
              },
              {
                side: 'away',
                team: game.away,
                rows: raceAwayRows,
                filter: raceAwayFilter,
                setFilter: setRaceAwayFilter,
                hideNext: raceHideNextAway,
                setHideNext: setRaceHideNextAway,
                sameCompetition: raceSameCompetitionAway,
                setSameCompetition: setRaceSameCompetitionAway,
                showAll: raceShowAllAway,
                setShowAll: setRaceShowAllAway,
                tone: 'away',
              },
            ].map((block) => (
              <section className={'race-card ' + block.tone} key={block.side}>
                <div className="race-controls">
                  {[
                    ['geral', block.side === 'home' ? 'Casa - Geral' : 'Fora - Geral'],
                    ['mandante', block.side === 'home' ? 'Casa - Mandante' : 'Fora - Mandante'],
                    ['visitante', block.side === 'home' ? 'Casa - Visitante' : 'Fora - Visitante'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      className={block.filter === id ? 'active' : ''}
                      onClick={() => block.setFilter(id as RaceFilter)}
                    >
                      {label}
                    </button>
                  ))}
                  <button className={block.hideNext ? 'active muted' : 'muted'} onClick={() => block.setHideNext(!block.hideNext)}>
                    Ocultar Próx. Jogos
                  </button>
                  <label className={block.sameCompetition ? 'checked' : ''}>
                    <input
                      type="checkbox"
                      checked={block.sameCompetition}
                      onChange={(event) => block.setSameCompetition(event.target.checked)}
                    />
                    Mesma Competição
                  </label>
                </div>

                <div className="race-table">
                  <div className="race-head">
                    <span>Data</span>
                    <span>Competição</span>
                    <span>Confronto</span>
                    <span>Placar (HT)/FT</span>
                    <span>Result.</span>
                  </div>
                  {(block.showAll ? block.rows : block.rows.slice(0, 10)).map((row, index) => (
                    <div className={row.future ? 'future' : ''} key={row.date + row.homeTeam + row.awayTeam + index}>
                      <span>{row.date}</span>
                      <span>{row.competition}</span>
                      <span>
                        <b>{row.homeTeam}</b>
                        <b>{row.awayTeam}</b>
                      </span>
                      <span>
                        {row.minute ? <small>{row.minute}</small> : null}
                        {row.ht}
                      </span>
                      <span className={'race-result ' + (row.result === 'V' ? 'win' : row.result === 'D' ? 'loss' : row.result === 'E' ? 'draw' : 'next')}>
                        {row.result}
                      </span>
                    </div>
                  ))}
                </div>
                {block.rows.length > 10 ? (
                  <button className="race-more-button" onClick={() => block.setShowAll(!block.showAll)}>
                    {block.showAll ? 'Ver menos' : 'Ver mais'}
                    <span>{block.showAll ? 'Mostrando 20 jogos no maximo' : 'Mostrar mais ' + Math.min(10, block.rows.length - 10) + ' jogos'}</span>
                  </button>
                ) : null}
              </section>
            ))}
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'confronto' ? (
          <div className="h2h-panel">
            <div className="h2h-controls">
              {[
                ['geral', 'Geral'],
                ['casa', 'Casa - Mandante'],
                ['fora', 'Fora - Mandante'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={h2hMode === id ? 'active' : ''}
                  onClick={() => setH2hMode(id as H2HMode)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="h2h-summary">
              <div>
                <strong>{game.home}</strong>
                <b>{h2hData.summary.home}</b>
              </div>
              <div>
                <strong>Empate</strong>
                <b>{h2hData.summary.draw}</b>
              </div>
              <div>
                <strong>{game.away}</strong>
                <b>{h2hData.summary.away}</b>
              </div>
            </div>

            <div className="h2h-last">
              <span>Últimas 5 partidas</span>
              <div>
                {h2hData.rows.slice(0, 5).map((row: any, index: number) => (
                  <i className={row.winner === game.home ? 'home' : row.winner === game.away ? 'away' : 'draw'} key={index} />
                ))}
              </div>
            </div>

            <div className="h2h-table">
              <div className="h2h-head">
                <span>Data</span>
                <span>Competição</span>
                <span>Confronto</span>
                <span>Placar HT (1º Tempo)</span>
                <span>Placar FT (Jogo Inteiro)</span>
              </div>
              {(h2hShowAll ? h2hData.rows.slice(0, 20) : h2hData.rows.slice(0, 10)).map((row: any) => (
                <div key={row.date + row.homeTeam + row.awayTeam}>
                  <span>{row.date}</span>
                  <span>{row.competition}</span>
                  <span>
                    <b className={row.homeTeam === game.home ? 'home' : 'away'}>{row.homeTeam}</b>
                    <b className={row.awayTeam === game.home ? 'home' : 'away'}>{row.awayTeam}</b>
                  </span>
                  <span>
                    <b>{row.htHome}</b>
                    <b>{row.htAway}</b>
                  </span>
                  <span>
                    <b>{row.homeGoals}</b>
                    <b>{row.awayGoals}</b>
                  </span>
                </div>
              ))}
            </div>
            {h2hData.rows.length > 10 ? (
              <button className="race-more-button h2h-more-button" onClick={() => setH2hShowAll(!h2hShowAll)}>
                {h2hShowAll ? 'Ver menos' : 'Ver mais'}
                <span>{h2hShowAll ? 'Mostrando 20 jogos no maximo' : 'Mostrar mais ' + Math.min(10, h2hData.rows.length - 10) + ' jogos'}</span>
              </button>
            ) : null}
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'classificacao' ? (
          <div className="standings-panel">
            <div className="standings-controls">
              {[
                ['campeonato', 'Campeonato'],
                ['geral', 'Geral'],
                ['mandante', 'Mandante'],
                ['visitante', 'Visitante'],
                ['performance', 'Gráfico de Performance'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={standingsMode === id ? 'active' : ''}
                  onClick={() => setStandingsMode(id as StandingsMode)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="standings-legend">
              <span><i className="libertadores" /> Campeonato: tabela da competição do jogo</span>
              <span><i className="prelib" /> Geral: recorte com ligas e copas disponíveis</span>
              <span><i className="home-team" /> Time Mandante</span>
              <span><i className="away-team" /> Time Visitante</span>
            </div>

            {standingsMode === 'performance' ? (
              <div className="performance-chart">
                {standingsRows.slice(0, 12).map((row) => (
                  <div className={row.isHome ? 'home' : row.isAway ? 'away' : ''} key={row.team}>
                    <span>{row.team}</span>
                    <b style={{ width: row.aproveitamento + '%' }} />
                    <strong>{row.aproveitamento.toFixed(2)}%</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="standings-table">
                <div className="standings-head">
                  <span>POS</span>
                  <span>TIME</span>
                  <span>P</span>
                  <span>V</span>
                  <span>E</span>
                  <span>D</span>
                  <span>GF</span>
                  <span>GS</span>
                  <span>SG</span>
                  <span>PTS</span>
                  <span>APROVEITAMENTO</span>
                </div>
                {!standingsRows.length ? (
                  <div className="standings-empty">
                    <strong>Sem classificação disponível</strong>
                    <span>Quando houver jogos históricos suficientes, a tabela será montada automaticamente.</span>
                  </div>
                ) : standingsRows.map((row) => (
                  <div className={row.isHome ? 'home-team-row' : row.isAway ? 'away-team-row' : ''} key={row.team}>
                    <span className={'pos pos-' + row.pos}>{row.pos}</span>
                    <strong>{row.team}</strong>
                    <span>{row.p}</span>
                    <span>{row.v}</span>
                    <span>{row.e}</span>
                    <span>{row.d}</span>
                    <span>{row.gf}</span>
                    <span>{row.gs}</span>
                    <span>{row.sg}</span>
                    <b>{row.pts}</b>
                    <span>{row.aproveitamento.toFixed(2)}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'gols' ? (
          <div className="goal-mode-panel">
            {[
              { title: 'Modo dos Gols - Time da Casa', rows: goalModeHomeRows, tone: 'home' },
              { title: 'Modo dos Gols - Time Visitante', rows: goalModeAwayRows, tone: 'away' },
            ].map((block) => (
              <section className={'goal-mode-card ' + block.tone} key={block.title}>
                <h3>{block.title}</h3>
                <div className="goal-mode-table">
                  <div>
                    <span>Tipo de Gol</span>
                    <span>Marcados</span>
                    <span>Sofridos</span>
                  </div>
                  {block.rows.map(([label, marked, suffered]: [string, number, number]) => (
                    <div key={label}>
                      <strong>{label}</strong>
                      <b className="marked">{marked}</b>
                      <b className="suffered">{suffered}</b>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : activeMarket === 'golsMercados' && activeTab === 'estatisticas' ? (
          <div className="goals-market-stats">
            <div className="goal-market-tabs">
              {[
                ['gols', 'Gols'],
                ['escanteios', 'Escanteios'],
                ['finalizacoes', 'Finalizações'],
                ['cartoes', 'Cartões'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={goalMarketTab === id ? 'active' : ''}
                  onClick={() => setGoalMarketTab(id as GoalMarketTab)}
                >
                  {label}
                </button>
              ))}
            </div>

            {goalMarketTab === 'gols' ? (
              <>
                <section className="goal-market-panel">
                  <div className="goal-panel-head">
                    <strong>{goalsMarketStats.home}</strong>
                    <div>
                      <h3>Total de Gols</h3>
                      <p>Dados automáticos baseados nos mercados e estatísticas disponíveis</p>
                    </div>
                    <strong>{goalsMarketStats.away}</strong>
                  </div>

                  <div className="goal-card-grid">
                    {goalsMarketStats.total.map((card: any) => (
                      <article className="goal-stat-card" key={card.title}>
                        <h4>{card.title}</h4>
                        {card.rows.map(([label, value]: [string, string]) => (
                          <div key={label}>
                            <span>{label}</span>
                            <b className={percentTone(Number(value))}>{value}%</b>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                </section>

                <section className="goal-market-panel compact">
                  <div className="goal-panel-head centered">
                    <div>
                      <h3>Gols - Primeiro e Segundo Tempo</h3>
                      <p>Dados automáticos baseados nos mercados e estatísticas disponíveis</p>
                    </div>
                  </div>

                  <div className="goal-card-grid halves">
                    {goalsMarketStats.halves.map((card: any) => (
                      <article className="goal-stat-card" key={card.title}>
                        <h4>{card.title}</h4>
                        {card.rows.map(([label, value]: [string, string]) => (
                          <div key={label}>
                            <span>{label}</span>
                            <b className={percentTone(Number(value))}>{value}%</b>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                </section>
              </>
            ) : goalMarketTab === 'finalizacoes' ? (
              <section className="goal-market-panel">
                <div className="goal-panel-head">
                  <strong>{game.home}</strong>
                  <div>
                    <h3>Finalizações</h3>
                    <p>Dados automáticos baseados nos mercados e estatísticas disponíveis</p>
                  </div>
                  <strong>{game.away}</strong>
                </div>

                <div className="goal-card-grid">
                  {shotsMarketStats.map((card: any) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]: [string, string]) => {
                        const numeric = Number(String(value).replace(',', '.'));
                        const positive = label.includes('a favor') || label.includes('Finalizações');
                        const tone = positive ? (numeric >= 8 || numeric >= 1.6 ? 'high' : numeric >= 4 || numeric >= 1 ? 'mid' : 'low') : (numeric <= 0.8 ? 'high' : numeric <= 1.4 ? 'mid' : 'low');
                        return (
                          <div key={label}>
                            <span>{label}</span>
                            <b className={tone}>{value}</b>
                          </div>
                        );
                      })}
                    </article>
                  ))}
                </div>
              </section>
            ) : goalMarketTab === 'escanteios' ? (
              <section className="goal-market-panel">
                <div className="goal-panel-head">
                  <strong>{game.home}</strong>
                  <div>
                    <h3>Escanteios</h3>
                    <p>Dados automáticos baseados nos mercados e estatísticas disponíveis</p>
                  </div>
                  <strong>{game.away}</strong>
                </div>

                <div className="goal-card-grid">
                  {cornersMarketStats.map((card: any) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]: [string, string]) => {
                        const numeric = Number(String(value).replace('%', '').replace(',', '.'));
                        const isPercent = String(value).includes('%');
                        return (
                          <div key={label}>
                            <span>{label}</span>
                            <b className={isPercent ? percentTone(numeric) : ''}>{value}</b>
                          </div>
                        );
                      })}
                    </article>
                  ))}
                </div>
              </section>
            ) : goalMarketTab === 'cartoes' ? (
              <section className="goal-market-panel">
                <div className="goal-panel-head">
                  <strong>{game.home}</strong>
                  <div>
                    <h3>Cartões</h3>
                    <p>Dados automáticos baseados nos mercados e estatísticas disponíveis</p>
                  </div>
                  <strong>{game.away}</strong>
                </div>

                <div className="goal-card-grid">
                  {cardsMarketStats.map((card: any) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]: [string, string]) => {
                        const numeric = Number(String(value).replace('%', '').replace(',', '.'));
                        const isPercent = String(value).includes('%');
                        return (
                          <div key={label}>
                            <span>{label}</span>
                            <b className={isPercent ? percentTone(numeric) : ''}>{value}</b>
                          </div>
                        );
                      })}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : activeMarket === 'abel' ? (
          <div className="abel-chat-shell">
            <aside className="abel-sidebar">
              <button type="button" onClick={() => { setAbelQuestion(''); setAbelAnswer(''); setAbelLoading(false); }}>
                + Novo chat
              </button>
              <input type="search" placeholder="Buscar em chats" />
              <strong>Histórico de chats</strong>
              <div className="abel-history">
                <span>{game.home} x {game.away}</span>
                <small>Análise do jogo atual</small>
              </div>
            </aside>

            <section className="abel-chat-main">
              <header className="abel-chat-top">
                <div className="abel-face">A</div>
                <div>
                  <h2>CONVERSE COM O ABEL!</h2>
                  <p>Faça perguntas e receba análises aprofundadas.</p>
                </div>
              </header>

              <div className="abel-chat-center">
                <strong className="abel-logo">BetLens</strong>
                <h3>Sua Análise Inteligente de Futebol</h3>
                <p>Pergunte sobre estatísticas, tendências e análises profundas da partida.</p>

                <form
                  className="abel-input"
                  onSubmit={(event) => {
                    event.preventDefault();
                    askAbel();
                  }}
                >
                  <input
                    value={abelQuestion}
                    onChange={(event) => setAbelQuestion(event.target.value)}
                    placeholder="Pergunte alguma coisa..."
                  />
                  <button
                    type="button"
                    aria-label="Ditado por voz"
                    onClick={() => setAbelQuestion((current) => current || 'Faça uma análise completa deste jogo.')}
                  >
                    Mic
                  </button>
                  <button type="submit" aria-label="Enviar pergunta" disabled={abelLoading || !abelQuestion.trim()}>{abelLoading ? 'Analisando' : 'Enviar'}</button>
                </form>

                <span className="abel-suggestions-title">Sugestões de perguntas:</span>
                <div className="abel-suggestions">
                  {abelSuggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => setAbelQuestion(suggestion)}>
                      {suggestion}
                    </button>
                  ))}
                </div>

                {abelLoading ? (
                  <article className="abel-answer loading">
                    <strong>Abel está analisando</strong>
                    <p>Estou cruzando estatísticas, odds e contexto atual da partida.</p>
                  </article>
                ) : null}

                {abelAnswer ? (
                  <article className="abel-answer">
                    <strong>Resposta do Abel</strong>
                    <p>{abelAnswer}</p>
                  </article>
                ) : null}

                <small>A I.A. pode cometer erros. Verifique as informações importantes.</small>
              </div>
            </section>
          </div>
        ) : (
          <>
            <h2>O que a Inteligência Artificial tem a dizer sobre este jogo?</h2>
            <div className="insights">
              {(activeMarket === 'matchOdds' && activeTab === 'ia' ? matchOddsAi : game.insights).map((item: any) => (
                <article className={item.type === 'yellow' ? 'yellow' : ''} key={item.title}>
                  <strong>{item.title}</strong>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      <style jsx>{`
        .detail-page {
          min-height: 100vh;
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.14), transparent 28%),
            radial-gradient(circle at 85% 3%, rgba(231,211,91,0.11), transparent 24%),
            #02070d;
          color: white;
          font-family: Arial, sans-serif;
        }

        .topbar {
          height: 58px;
          border-bottom: 1px solid rgba(231,211,91,0.26);
          display: grid;
          grid-template-columns: 180px 1fr 190px;
          align-items: center;
          padding: 0 16px;
          background: rgba(2,7,13,0.86);
        }

        .back,
        .actions button.active,
        .market-buttons button.active,
        .tabs button.active {
          border: 1px solid rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
          box-shadow: 0 0 24px rgba(25,245,141,0.20);
        }

        .back {
          width: max-content;
          min-width: 92px;
          height: 32px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          font-size: 12px;
          font-weight: 950;
          transition: transform 0.14s ease, box-shadow 0.14s ease;
        }

        .back:hover {
          transform: translateY(-1px);
          box-shadow: 0 0 30px rgba(25,245,141,0.28);
        }

        .brand {
          text-align: center;
        }

        .brand h1 {
          margin: 0;
          font-size: 16px;
          line-height: 1;
          font-weight: 950;
        }

        .brand strong {
          display: block;
          margin-top: 8px;
          color: #19f58d;
          font-size: 14px;
        }

        .actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }

        .actions button {
          height: 30px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.22);
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          padding: 0 14px;
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
          cursor: pointer;
        }

        .actions button.live.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
        }

        .hero {
          max-width: 1460px;
          margin: 0 auto;
          padding: 18px 16px 14px;
        }

        .league {
          width: max-content;
          margin: 0 auto 10px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.28);
          background: rgba(9,27,43,0.88);
          color: white;
          padding: 8px 18px;
          font-weight: 950;
        }

        .teams {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 230px minmax(0, 1fr);
          gap: 16px;
          align-items: stretch;
        }

        .teams article,
        .teams aside {
          min-height: 180px;
          border: 1px solid rgba(25,245,141,0.22);
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(9,27,43,0.95), rgba(7,19,31,0.92));
          display: grid;
          place-items: center;
          text-align: center;
          padding: 18px;
          box-shadow: 0 18px 50px rgba(0,0,0,0.26);
        }

        .teams img {
          width: 72px;
          height: 72px;
          object-fit: contain;
        }

        .teams h2 {
          margin: 8px 0;
          font-size: 20px;
          font-weight: 950;
        }

        .teams span {
          color: #93c5fd;
          font-size: 10px;
          font-weight: 950;
        }

        .open-odd {
          width: 100%;
          display: grid;
          grid-template-columns: 1fr 46px 1fr;
          align-items: center;
          justify-items: center;
          gap: 10px;
        }

        .open-odd span {
          justify-self: end;
          text-align: right;
          line-height: 1.05;
        }

        .open-odd b {
          grid-column: 2;
          margin-left: 0;
        }

        .open-odd.away {
          display: flex;
          justify-content: center;
        }

        .teams b,
        .draw b {
          min-width: 42px;
          height: 42px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.42);
          background: rgba(2,7,13,0.8);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-left: 8px;
        }

        .teams aside h3 {
          margin: 0;
          font-size: 28px;
          line-height: 1;
        }

        .live-time {
          color: #ff4d5d;
          text-shadow: 0 0 14px rgba(255,77,93,0.38), 0 0 18px rgba(231,211,91,0.26);
        }

        .teams aside p {
          color: #93c5fd;
          margin: 0;
          font-size: 12px;
          font-weight: 900;
        }

        .draw {
          min-width: 80px;
          border-radius: 14px;
          background: rgba(2,7,13,0.72);
          padding: 10px;
        }

        .draw span {
          display: block;
          color: white;
          font-size: 20px;
        }

        .teams aside > strong {
          margin-top: 8px;
          border-radius: 999px;
          background: rgba(231,211,91,0.16);
          color: #e7d35b;
          padding: 8px 15px;
          font-size: 12px;
          line-height: 1;
        }

        /* BetLens: alinhamento fino do topo do jogo */
        .teams .team-card,
        .teams .score-card {
          display: grid;
          place-items: center;
          justify-items: center;
          align-content: center;
          text-align: center;
        }

        .teams .team-card {
          grid-template-rows: 74px 32px 50px;
          gap: 8px;
        }

        .teams .score-card {
          grid-template-rows: 32px 22px 68px 34px;
          gap: 7px;
          padding-top: 18px;
          padding-bottom: 14px;
        }

        .teams .team-card img,
        .team-logo-fallback {
          align-self: end;
        }

        .team-logo-fallback {
          width: 58px;
          height: 58px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid rgba(30, 232, 139, 0.55);
          background: linear-gradient(135deg, rgba(30, 232, 139, 0.18), rgba(229, 211, 106, 0.18));
          color: #e5d36a;
          font-size: 16px;
          font-weight: 950;
          box-shadow: 0 0 24px rgba(30, 232, 139, 0.14);
        }

        .teams .team-card h2 {
          align-self: center;
          margin: 0;
        }

        .teams .team-card .open-odd {
          align-self: start;
          min-height: 48px;
        }

        .open-odd.away {
          display: grid;
          grid-template-columns: 1fr 46px 1fr;
          align-items: center;
          justify-items: center;
        }

        .open-odd.away b {
          grid-column: 2;
        }

        .teams b,
        .draw b {
          margin-left: 0;
        }

        .teams .score-card p {
          min-height: 22px;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding-bottom: 2px;
        }

        .teams .score-card .draw {
          align-self: end;
          display: grid;
          justify-items: center;
          align-content: center;
          min-height: 66px;
          padding: 7px 10px;
          transform: translateY(4px);
        }

        .teams .score-card > strong {
          align-self: start;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 28px;
          margin-top: 6px;
          padding: 7px 15px;
          transform: translateY(2px);
        }

        /* BetLens: topo estilo CScore compacto */
        .hero-cscore {
          max-width: none;
          margin: 0;
          padding: 8px 18px 10px;
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.10), transparent 34%),
            linear-gradient(180deg, rgba(15,25,43,0.96), rgba(8,15,26,0.96));
          border-bottom: 1px solid rgba(231,211,91,0.18);
        }

        .hero-cscore .match-league {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          margin: 0 auto 8px;
          border: 0;
          background: transparent;
          color: #ffffff;
          padding: 0;
          font-size: 12px;
          line-height: 1;
          box-shadow: none;
        }

        .hero-cscore .league-flag,
        .hero-cscore .league-live-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 14px;
          border-radius: 4px;
          color: #06120d;
          font-size: 8px;
          font-weight: 950;
        }

        .hero-cscore .league-flag {
          background: linear-gradient(135deg, #19f58d, #e7d35b);
        }

        .hero-cscore .league-live-icon {
          width: 16px;
          height: 16px;
          background: rgba(25,245,141,0.18);
          color: #19f58d;
          border: 1px solid rgba(25,245,141,0.34);
        }

        .hero-cscore .teams {
          grid-template-columns: minmax(0, 1fr) 170px minmax(0, 1fr);
          min-height: 120px;
          gap: 18px;
          align-items: stretch;
        }

        .hero-cscore .teams article,
        .hero-cscore .teams aside {
          min-height: 120px;
          border: 0;
          border-radius: 0;
          background: transparent;
          box-shadow: none;
          padding: 0;
        }

        .hero-cscore .teams .team-card {
          grid-template-rows: 58px 28px 30px;
          gap: 4px;
          align-content: start;
        }

        .hero-cscore .teams .score-card {
          grid-template-rows: 28px 22px 48px;
          gap: 4px;
          align-content: start;
          padding: 0;
        }

        .hero-cscore .teams img {
          width: 58px;
          height: 58px;
        }

        .hero-cscore .teams h2 {
          font-size: 13px;
          line-height: 1;
          margin: 0;
        }

        .hero-cscore .teams aside h3 {
          font-size: 15px;
          line-height: 1;
          align-self: end;
        }

        .hero-cscore .teams .score-card p {
          min-height: 20px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          padding: 3px 8px;
          border-radius: 999px;
          background: rgba(148,163,184,0.12);
          color: #d8e4ee;
          font-size: 10px;
        }

        .hero-cscore .clock-dot {
          color: #d8e4ee;
          font-size: 11px;
        }

        .hero-cscore .draw {
          min-width: 48px;
          min-height: 46px;
          padding: 0;
          border-radius: 0;
          background: transparent;
          transform: translateY(12px);
          gap: 5px;
        }

        .hero-cscore .draw span {
          font-size: 12px;
          color: #d8e4ee;
        }

        .hero-cscore .teams b,
        .hero-cscore .draw b {
          min-width: 32px;
          height: 26px;
          padding: 0 8px;
          border-radius: 999px;
          border: 0;
          background: rgba(15,30,51,0.92);
          color: #ffffff;
          font-size: 11px;
          box-shadow: 0 10px 24px rgba(0,0,0,0.28);
        }

        .hero-cscore .open-odd {
          min-height: 30px;
          grid-template-columns: 1fr 38px 1fr;
          gap: 8px;
          align-self: start;
        }

        .hero-cscore .open-odd span {
          color: #8fc6ff;
          font-size: 8px;
          line-height: 1.05;
        }

        .hero-cscore .open-odd.away {
          display: grid;
          grid-template-columns: 1fr 38px 1fr;
        }

        .live-mode .market-buttons,
        .live-mode .tabs,
        .live-mode .content {
          display: none;
        }

        .live-premium-panel {
          max-width: 720px;
          margin: 16px auto 28px;
          border: 1px solid rgba(25, 245, 141, 0.22);
          border-radius: 18px;
          background: linear-gradient(180deg, #07110e 0%, #050807 100%);
          box-shadow: 0 26px 80px rgba(0, 0, 0, 0.48);
          overflow: hidden;
        }

        .live-premium-top {
          min-height: 42px;
          padding: 10px 16px;
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .live-premium-top span {
          justify-self: start;
          border-radius: 999px;
          background: rgba(239, 68, 68, 0.16);
          color: #ff6464;
          padding: 5px 10px;
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-premium-top strong {
          color: #19f58d;
          font-size: 12px;
          font-weight: 950;
        }

        .live-premium-top em {
          justify-self: end;
          color: #9db6cc;
          font-size: 11px;
          font-style: normal;
          font-weight: 850;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .live-premium-scoreboard {
          padding: 18px 18px 14px;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 150px minmax(0, 1fr);
          gap: 14px;
          align-items: center;
        }

        .live-premium-scoreboard article {
          display: grid;
          justify-items: center;
          gap: 8px;
          min-width: 0;
        }

        .live-premium-scoreboard img,
        .live-premium-scoreboard article > span {
          width: 46px;
          height: 46px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: rgba(25, 245, 141, 0.12);
          border: 1px solid rgba(25, 245, 141, 0.28);
          color: #19f58d;
          font-size: 12px;
          font-weight: 950;
          object-fit: contain;
        }

        .live-premium-scoreboard article strong {
          color: #f8fafc;
          font-size: 13px;
          font-weight: 950;
          text-align: center;
          line-height: 1.2;
        }

        .live-premium-scoreboard small {
          color: #e5d36a;
          font-weight: 950;
        }

        .live-score-core {
          min-height: 116px;
          border-radius: 16px;
          background: radial-gradient(circle at center, rgba(25, 245, 141, 0.12), rgba(3, 8, 6, 0.92));
          border: 1px solid rgba(255, 255, 255, 0.08);
          display: grid;
          place-items: center;
          padding: 12px;
          text-align: center;
        }

        .live-score-core b {
          color: #ff6464;
          font-size: 10px;
          font-weight: 950;
          letter-spacing: 0;
        }

        .live-score-core strong {
          color: #fff;
          font-size: 34px;
          font-weight: 950;
        }

        .live-score-core span {
          color: #9db6cc;
          font-size: 11px;
          font-weight: 850;
        }

        .live-premium-tabs {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 7px;
          padding: 10px 14px;
          background: rgba(255, 255, 255, 0.025);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .live-premium-tabs button {
          min-height: 34px;
          border: 0;
          border-radius: 8px;
          background: rgba(148, 163, 184, 0.10);
          color: #9db6cc;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
          transition: transform 0.14s ease, background 0.14s ease, color 0.14s ease;
        }

        .live-premium-tabs button:hover {
          transform: translateY(-1px);
          background: rgba(25, 245, 141, 0.18);
          color: #d8e4ee;
        }

        .live-premium-tabs button.active {
          background: #19c97f;
          color: #03100a;
        }

        .live-field-card {
          position: relative;
          min-height: 176px;
          margin: 12px 14px 4px;
          border: 1px solid rgba(25, 245, 141, 0.20);
          border-radius: 16px;
          overflow: hidden;
          background:
            linear-gradient(90deg, rgba(25, 245, 141, 0.08) 0 1px, transparent 1px 100%),
            linear-gradient(0deg, rgba(25, 245, 141, 0.08) 0 1px, transparent 1px 100%),
            radial-gradient(circle at 50% 50%, rgba(25, 245, 141, 0.10), transparent 18%),
            linear-gradient(135deg, rgba(3, 28, 17, 0.96), rgba(2, 16, 12, 0.98));
          background-size: 28px 28px, 28px 28px, auto, auto;
        }

        .field-line.center {
          position: absolute;
          inset: 0 auto 0 50%;
          width: 1px;
          background: rgba(216, 228, 238, 0.22);
        }

        .field-line.center::after {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          width: 64px;
          height: 64px;
          border: 1px solid rgba(216, 228, 238, 0.20);
          border-radius: 50%;
          transform: translate(-50%, -50%);
        }

        .field-box {
          position: absolute;
          top: 38px;
          width: 72px;
          height: 100px;
          border: 1px solid rgba(216, 228, 238, 0.18);
        }

        .field-box.left {
          left: 0;
          border-left: 0;
          border-radius: 0 12px 12px 0;
        }

        .field-box.right {
          right: 0;
          border-right: 0;
          border-radius: 12px 0 0 12px;
        }

        .field-pressure {
          position: absolute;
          top: 50%;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #e5d36a;
          box-shadow: 0 0 0 7px rgba(229, 211, 106, 0.16), 0 0 32px rgba(229, 211, 106, 0.55);
          transform: translate(-50%, -50%);
          transition: left 0.2s ease;
        }

        .field-team {
          position: absolute;
          top: 14px;
          display: grid;
          gap: 3px;
          max-width: 42%;
        }

        .field-team.home {
          left: 14px;
        }

        .field-team.away {
          right: 14px;
          text-align: right;
        }

        .field-team strong {
          color: #fff;
          font-size: 12px;
          font-weight: 950;
        }

        .field-team span {
          color: #19f58d;
          font-size: 18px;
          font-weight: 950;
        }

        .field-caption {
          position: absolute;
          left: 14px;
          right: 14px;
          bottom: 12px;
          min-height: 34px;
          border-radius: 10px;
          background: rgba(2, 8, 6, 0.72);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 0 12px;
        }

        .field-caption span {
          color: #9db6cc;
          font-size: 11px;
          font-weight: 900;
        }

        .field-caption b {
          color: #e5d36a;
          font-size: 12px;
          font-weight: 950;
        }

        .live-premium-stats {
          padding: 12px 16px 18px;
          display: grid;
          gap: 12px;
        }

        .live-premium-stats section {
          display: grid;
          gap: 10px;
        }

        .live-premium-stats h3 {
          margin: 0;
          color: #9db6cc;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-stat-row {
          display: grid;
          gap: 5px;
        }

        .live-stat-values {
          display: grid;
          grid-template-columns: 64px minmax(0, 1fr) 64px;
          align-items: center;
          gap: 10px;
        }

        .live-stat-values strong {
          color: #fff;
          font-size: 14px;
          font-weight: 950;
        }

        .live-stat-values strong:last-child {
          text-align: right;
        }

        .live-stat-values span {
          color: #d8e4ee;
          font-size: 11px;
          font-weight: 950;
          text-align: center;
          text-transform: uppercase;
        }

        .live-stat-bars {
          position: relative;
          height: 8px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.08);
          overflow: hidden;
          display: flex;
        }

        .live-stat-bars i {
          display: block;
          height: 100%;
        }

        .live-stat-bars .home {
          background: #19f58d;
        }

        .live-stat-bars .away {
          background: #ef4444;
        }

        .live-stats-strip {
          max-width: 1460px;
          margin: 14px auto 0;
          padding: 0 16px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }

        .live-stats-strip article {
          border: 1px solid rgba(25, 245, 141, 0.24);
          border-radius: 12px;
          background: rgba(7, 19, 31, 0.92);
          padding: 14px;
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.24);
        }

        .live-stats-strip span {
          display: block;
          color: #e5d36a;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .live-stats-strip strong {
          display: block;
          margin-top: 6px;
          color: #19f58d;
          font-size: 22px;
          font-weight: 950;
        }

        .live-stats-strip p {
          margin: 5px 0 0;
          color: #9db6cc;
          font-size: 12px;
          font-weight: 800;
        }

        .market-buttons,
        .tabs {
          display: flex;
          justify-content: center;
          gap: 8px;
          padding: 9px 12px;
          border-top: 1px solid rgba(255,255,255,0.06);
        }

        .market-buttons button,
        .tabs button {
          height: 34px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.20);
          background: rgba(224,238,249,0.94);
          color: #07131f;
          padding: 0 16px;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
          transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
        }

        .market-buttons button:hover,
        .tabs button:hover {
          transform: translateY(-1px);
          border-color: rgba(25,245,141,0.50);
        }

        .tabs button {
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
        }

        .content {
          max-width: 1460px;
          margin: 0 auto;
          padding: 16px;
        }

        @media (max-width: 900px) {
          .live-premium-panel {
            max-width: calc(100% - 24px);
          }

          .live-premium-scoreboard {
            grid-template-columns: 1fr;
          }

          .live-score-core {
            order: -1;
          }

          .live-stats-strip {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 560px) {
          .live-stats-strip {
            grid-template-columns: 1fr;
          }
        }


        .goal-mode-panel {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          min-height: 430px;
          border: 1px solid rgba(25,245,141,0.18);
          border-radius: 16px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(4,12,23,0.98));
          padding: 18px;
          box-shadow: 0 24px 70px rgba(0,0,0,0.26);
        }

        .goal-mode-card {
          border: 1px solid rgba(148,163,184,0.14);
          border-radius: 12px;
          overflow: hidden;
          align-self: start;
          background: rgba(7,19,31,0.76);
        }

        .goal-mode-card h3 {
          margin: 0;
          min-height: 38px;
          display: grid;
          place-items: center;
          font-size: 13px;
          font-weight: 950;
          color: white;
        }

        .goal-mode-card.home h3 {
          background: linear-gradient(90deg, rgba(21,128,61,0.95), rgba(25,245,141,0.50));
        }

        .goal-mode-card.away h3 {
          background: linear-gradient(90deg, rgba(37,99,235,0.86), rgba(96,165,250,0.42));
        }

        .goal-mode-table {
          display: grid;
        }

        .goal-mode-table > div {
          display: grid;
          grid-template-columns: 1fr 110px 110px;
          align-items: center;
          min-height: 44px;
          padding: 0 14px;
          border-bottom: 1px solid rgba(148,163,184,0.16);
          text-align: center;
        }

        .goal-mode-table > div:first-child {
          min-height: 32px;
          background: rgba(31,45,65,0.88);
          color: #d8e4ee;
          font-size: 11px;
          font-weight: 950;
        }

        .goal-mode-table strong {
          text-align: center;
          color: #eaf4ff;
          font-size: 12px;
          font-weight: 900;
        }

        .goal-mode-table b {
          font-size: 13px;
          font-weight: 950;
        }

        .goal-mode-table .marked {
          color: #19f58d;
        }

        .goal-mode-table .suffered {
          color: #f04452;
        }

        .h2h-panel {
          display: grid;
          gap: 12px;
          border: 1px solid rgba(25,245,141,0.18);
          border-radius: 16px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(4,12,23,0.98));
          padding: 14px;
          overflow: hidden;
          box-shadow: 0 24px 70px rgba(0,0,0,0.26);
        }

        .h2h-controls {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .h2h-controls button {
          height: 32px;
          border-radius: 7px;
          border: 1px solid rgba(148,163,184,0.22);
          background: rgba(27,45,68,0.92);
          color: #eaf4ff;
          padding: 0 12px;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          cursor: pointer;
        }

        .h2h-controls button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 52%, #e7d35b);
          color: #03100a;
        }

        .h2h-summary {
          width: min(420px, 100%);
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          text-align: center;
        }

        .h2h-summary div {
          border: 1px solid rgba(148,163,184,0.18);
          border-radius: 12px;
          background: rgba(7,19,31,0.80);
          padding: 10px;
          display: grid;
          gap: 5px;
        }

        .h2h-summary strong {
          color: #d8e4ee;
          font-size: 12px;
        }

        .h2h-summary b {
          color: #e7d35b;
          font-size: 20px;
        }

        .h2h-last {
          text-align: center;
          color: #8da4bb;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          display: grid;
          gap: 8px;
          justify-items: center;
        }

        .h2h-last div {
          display: flex;
          gap: 7px;
        }

        .h2h-last i {
          width: 12px;
          height: 12px;
          border-radius: 999px;
          display: inline-block;
        }

        .h2h-last .home,
        .h2h-table .home {
          color: #19f58d;
        }

        .h2h-last .away,
        .h2h-table .away {
          color: #60a5fa;
        }

        .h2h-last .draw {
          background: #e7d35b;
        }

        .h2h-last .home {
          background: #19f58d;
        }

        .h2h-last .away {
          background: #60a5fa;
        }

        .h2h-table {
          display: grid;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(148,163,184,0.12);
        }

        .h2h-head,
        .h2h-table > div:not(.h2h-head) {
          display: grid;
          grid-template-columns: 120px 170px minmax(210px, 1fr) 190px 190px;
          align-items: center;
          gap: 10px;
          min-height: 44px;
          padding: 0 12px;
          border-bottom: 1px solid rgba(148,163,184,0.14);
        }

        .h2h-head {
          min-height: 38px;
          color: #19f58d;
          background: rgba(7,19,31,0.98);
          font-size: 11px;
          font-weight: 950;
        }

        .h2h-table > div:not(.h2h-head) {
          color: #eaf4ff;
          font-size: 13px;
          font-weight: 850;
        }

        .h2h-table b {
          display: block;
          line-height: 1.35;
        }

        .standings-panel {
          display: grid;
          gap: 10px;
          border: 1px solid rgba(25,245,141,0.20);
          border-radius: 16px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(4,12,23,0.98));
          padding: 14px;
          overflow: hidden;
          box-shadow: 0 24px 70px rgba(0,0,0,0.26);
        }

        .standings-controls {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .standings-controls button {
          height: 32px;
          border-radius: 7px;
          border: 1px solid rgba(148,163,184,0.22);
          background: rgba(27,45,68,0.92);
          color: #eaf4ff;
          padding: 0 12px;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          cursor: pointer;
        }

        .standings-controls button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 52%, #e7d35b);
          color: #03100a;
        }

        .standings-legend {
          min-height: 34px;
          border-radius: 8px;
          background: rgba(27,45,68,0.82);
          display: flex;
          align-items: center;
          gap: 18px;
          flex-wrap: wrap;
          padding: 6px 10px;
          font-size: 11px;
          font-weight: 800;
          color: #d8e4ee;
        }

        .standings-legend i {
          width: 13px;
          height: 13px;
          border-radius: 999px;
          display: inline-block;
          margin-right: 6px;
          vertical-align: -2px;
        }

        .standings-legend .libertadores,
        .form-dots .win {
          background: #19d66f;
        }

        .standings-legend .prelib,
        .form-dots .draw {
          background: #3b82f6;
        }

        .standings-legend .sula {
          background: #60a5fa;
        }

        .standings-legend .rebaixamento,
        .form-dots .loss {
          background: #f04452;
        }

        .standings-legend .home-team {
          width: 32px;
          border-radius: 999px;
          background: #15803d;
        }

        .standings-legend .away-team {
          width: 32px;
          border-radius: 999px;
          background: #2563eb;
        }

        .standings-table {
          display: grid;
          border-radius: 10px;
          overflow: hidden;
        }

        .standings-head,
        .standings-table > div:not(.standings-head) {
          display: grid;
          grid-template-columns: 54px minmax(190px, 1.65fr) repeat(8, minmax(48px, 0.6fr)) minmax(120px, 0.9fr);
          align-items: center;
          gap: 6px;
          min-height: 38px;
          padding: 0 10px;
        }

        .standings-head {
          background: rgba(36,52,72,0.96);
          color: #19f58d;
          font-size: 10px;
          font-weight: 950;
          letter-spacing: 0;
        }

        .standings-table > div:not(.standings-head) {
          background: rgba(8,22,36,0.78);
          color: #eaf4ff;
          border-bottom: 1px solid rgba(148,163,184,0.08);
          font-size: 12px;
          font-weight: 850;
        }

        .standings-empty {
          grid-template-columns: 1fr !important;
          min-height: 92px !important;
          text-align: center;
          place-items: center;
          gap: 4px !important;
          color: #dbeafe !important;
        }

        .standings-empty strong {
          color: #19f58d;
          font-size: 13px;
        }

        .standings-empty span {
          color: #9fc0d9;
          font-size: 11px;
        }

        .standings-table span,
        .standings-table b,
        .standings-table strong {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .standings-table span:not(:nth-child(2)),
        .standings-table b {
          text-align: center;
        }

        .standings-table .home-team-row {
          background: rgba(25,245,141,0.13) !important;
          box-shadow: inset 4px 0 0 rgba(25,245,141,0.92);
        }

        .standings-table .away-team-row {
          background: rgba(37,99,235,0.18) !important;
          box-shadow: inset 4px 0 0 rgba(37,99,235,0.82);
        }

        .pos {
          width: 24px;
          height: 24px;
          border-radius: 999px;
          display: inline-grid;
          place-items: center;
          justify-self: center;
          font-weight: 950;
        }

        .pos-1,
        .pos-2,
        .pos-3,
        .pos-4 {
          background: #19d66f;
        }

        .pos-5,
        .pos-6,
        .pos-7,
        .pos-8,
        .pos-9,
        .pos-10,
        .pos-11 {
          background: #3b82f6;
        }

        .pos-17,
        .pos-18,
        .pos-19,
        .pos-20 {
          background: #f04452;
        }

        .form-dots {
          display: inline-flex;
          justify-content: center;
          align-items: center;
          gap: 5px;
          width: 100%;
          min-width: 0;
          overflow: hidden;
        }

        .form-dots i {
          width: 8px;
          height: 8px;
          min-width: 8px;
          border-radius: 999px;
          display: inline-block;
          box-shadow: 0 0 8px rgba(255,255,255,0.10);
        }

        @media (max-width: 1200px) {
          .standings-panel {
            overflow-x: auto;
          }

          .standings-table {
            min-width: 1040px;
          }
        }

        .performance-chart {
          display: grid;
          gap: 9px;
          padding: 12px;
        }

        .performance-chart > div {
          display: grid;
          grid-template-columns: 170px 1fr 70px;
          align-items: center;
          gap: 12px;
          font-size: 12px;
          font-weight: 900;
        }

        .performance-chart b {
          height: 12px;
          border-radius: 999px;
          background: linear-gradient(90deg, #19f58d, #e7d35b);
          box-shadow: 0 0 16px rgba(25,245,141,0.20);
        }

        .performance-chart .away b {
          background: linear-gradient(90deg, #2563eb, #60a5fa);
        }

        .power-panel {
          display: grid;
          gap: 10px;
          border: 1px solid rgba(25,245,141,0.18);
          border-radius: 16px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(4,12,23,0.98));
          padding: 14px;
          overflow: hidden;
          box-shadow: 0 24px 70px rgba(0,0,0,0.26);
        }

        .power-tabs {
          display: flex;
          justify-content: center;
          gap: 0;
        }

        .power-tabs button {
          height: 40px;
          border: 0;
          border-bottom: 2px solid transparent;
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          padding: 0 18px;
          font-size: 13px;
          font-weight: 950;
          cursor: pointer;
        }

        .power-tabs button.active {
          background: linear-gradient(135deg, #19f58d, #4ade80 52%, #e7d35b);
          color: #03100a;
          border-radius: 8px 8px 0 0;
        }

        .power-ranking-card {
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(148,163,184,0.14);
        }

        .power-ranking-card h3 {
          margin: 0;
          min-height: 34px;
          display: grid;
          place-items: center;
          background: rgba(21,128,61,0.95);
          color: white;
          font-size: 15px;
          font-weight: 950;
        }

        .power-table {
          display: grid;
        }

        .power-table > div {
          display: grid;
          grid-template-columns: 120px minmax(170px, 1fr) 210px 240px 240px 140px;
          align-items: center;
          gap: 8px;
          min-height: 42px;
          padding: 0 14px;
          border-bottom: 1px solid rgba(148,163,184,0.10);
          text-align: center;
          font-size: 13px;
          font-weight: 850;
        }

        .power-table > div:first-child {
          min-height: 38px;
          background: rgba(31,45,65,0.88);
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 950;
        }

        .power-table strong {
          color: #eaf4ff;
        }

        .power-table .home {
          background: rgba(25,245,141,0.10);
          box-shadow: inset 4px 0 0 rgba(25,245,141,0.82);
        }

        .power-table .away {
          background: rgba(37,99,235,0.16);
          box-shadow: inset 4px 0 0 rgba(37,99,235,0.82);
        }

        .power-table .good {
          color: #19f58d;
        }

        .power-table .mid {
          color: #e7d35b;
        }

        .power-table .bad {
          color: #f04452;
        }

        .expected-value-panel {
          display: grid;
          gap: 8px;
          width: 100%;
          max-width: none;
        }

        .ev-mode-row {
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .ev-mode-row .ev-word {
          all: unset;
          color: #d8e4ee;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
        }

        .ev-mode-row .ev-word.active-back {
          color: #4da3ff;
        }

        .ev-mode-row .ev-word.active-lay {
          color: #ff4fc3;
        }

        .ev-switch {
          all: unset;
          width: 30px;
          height: 14px;
          border-radius: 999px;
          background: rgba(96,165,250,0.36);
          position: relative;
          cursor: pointer;
        }

        .ev-switch i {
          width: 10px;
          height: 10px;
          border-radius: 999px;
          position: absolute;
          top: 2px;
          transition: left 0.14s ease, background 0.14s ease;
        }

        .ev-switch i.back {
          left: 3px;
          background: #8fb7ff;
        }

        .ev-switch i.lay {
          left: 17px;
          background: #ff8fd4;
        }

        .expected-value-panel h3 {
          margin: 0;
          min-height: 30px;
          display: grid;
          place-items: center;
          border-radius: 4px;
          background: #15803d;
          color: white;
          font-size: 14px;
          font-weight: 950;
        }

        .ev-games {
          display: grid;
          gap: 10px;
          width: 100%;
        }

        .ev-game-card {
          width: 100%;
          border: 1px solid rgba(148,163,184,0.36);
          border-radius: 0;
          background: #081422;
          overflow: hidden;
        }

        .ev-game-head {
          min-height: 48px;
          display: grid;
          grid-template-columns: 180px repeat(3, minmax(0, 1fr));
          align-items: center;
          gap: 8px;
          padding: 0 14px;
          background: #1c2b3d;
          color: #eaf4ff;
          text-align: center;
          font-size: 12px;
          font-weight: 950;
        }

        .ev-game-lines {
          display: grid;
          grid-template-columns: 180px repeat(3, minmax(0, 1fr));
          grid-auto-rows: 30px;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          color: #eaf4ff;
          text-align: center;
          font-size: 12px;
          font-weight: 850;
        }

        .ev-game-lines strong {
          color: #d8e4ee;
          text-align: center;
        }

        .ev-label em {
          font-style: normal;
          font-weight: 950;
        }

        .ev-label em.back {
          color: #4da3ff;
        }

        .ev-label em.lay {
          color: #ff6fc8;
        }


        .ev-label {
          color: #eaf4ff !important;
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
          min-width: 0 !important;
          height: auto !important;
          border-radius: 0 !important;
          display: inline !important;
        }

        .ev-game-lines .positive {
          color: #19f58d;
        }

        .ev-game-lines .negative {
          color: #f04452;
        }

        .ev-placeholder {
          min-height: 280px;
          display: grid;
          place-items: center;
          align-content: center;
          gap: 8px;
          background: rgba(7,19,31,0.80);
          text-align: center;
          padding: 20px;
        }

        .ev-placeholder strong {
          color: #e7d35b;
          font-size: 18px;
        }

        .ev-placeholder p {
          max-width: 620px;
          color: #d8e4ee;
          font-weight: 850;
        }

        .lineup-panel {
          display: grid;
          gap: 14px;
          border: 1px solid rgba(25,245,141,0.18);
          border-radius: 16px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(4,12,23,0.98));
          padding: 14px;
          overflow: hidden;
        }

        .lineup-alert {
          min-height: 34px;
          border-radius: 8px;
          display: grid;
          place-items: center;
          background: rgba(231,211,91,0.14);
          color: #e7d35b;
          font-size: 12px;
          font-weight: 950;
          text-align: center;
          padding: 8px 12px;
        }

        .lineup-alert.ok {
          background: rgba(25,245,141,0.13);
          color: #19f58d;
        }

        .lineup-ai-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .lineup-ai-grid article {
          border: 1px solid rgba(148,163,184,0.15);
          border-radius: 14px;
          background: rgba(7,19,31,0.78);
          padding: 14px;
          display: grid;
          gap: 9px;
        }

        .lineup-ai-grid.single {
          grid-template-columns: minmax(0, 760px);
          justify-content: center;
        }

        .lineup-ai-grid h3 {
          margin: 0 0 4px;
          color: #19f58d;
          font-size: 15px;
        }

        .lineup-ai-grid div {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 850;
        }

        .lineup-ai-grid b {
          color: #e7d35b;
        }

        .lineup-team-tabs {
          display: flex;
          justify-content: center;
          gap: 8px;
        }

        .lineup-team-tabs button {
          min-width: 120px;
          height: 32px;
          border-radius: 7px;
          border: 1px solid rgba(148,163,184,0.22);
          background: rgba(27,45,68,0.92);
          color: #eaf4ff;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
        }

        .lineup-team-tabs button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 52%, #e7d35b);
          color: #03100a;
        }

        .lineup-table-card {
          border: 1px solid rgba(148,163,184,0.13);
          border-radius: 12px;
          overflow: hidden;
          background: rgba(7,19,31,0.76);
        }

        .lineup-table-card h3 {
          margin: 0;
          min-height: 36px;
          display: grid;
          place-items: center;
          color: white;
          font-size: 13px;
          font-weight: 950;
          background: rgba(31,45,65,0.88);
        }

        .lineup-table {
          display: grid;
          min-width: 720px;
        }

        .lineup-table > div {
          display: grid;
          grid-template-columns: 42px minmax(130px, 1fr) 90px 44px repeat(6, 54px);
          align-items: center;
          gap: 6px;
          min-height: 34px;
          padding: 0 10px;
          border-bottom: 1px solid rgba(148,163,184,0.13);
          text-align: center;
          font-size: 11px;
          font-weight: 850;
        }

        .lineup-table > div:first-child {
          background: rgba(31,45,65,0.88);
          color: #19f58d;
          font-weight: 950;
        }

        .lineup-table strong {
          text-align: left;
          color: #eaf4ff;
        }

        .lineup-table .chance {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .lineup-table .chance i {
          width: 46px;
          height: 5px;
          border-radius: 999px;
          background: #19f58d;
          display: inline-block;
        }

        .lineup-table .chance b {
          color: #d8e4ee;
          font-size: 10px;
        }

        .lineup-table-card {
          overflow-x: auto;
        }

        .lineup-table-card.single {
          width: min(1040px, 100%);
          justify-self: center;
        }

        .race10-panel {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          border: 1px solid rgba(25,245,141,0.18);
          border-radius: 16px;
          background: rgba(7,19,31,0.74);
          overflow: hidden;
        }

        .race-card {
          min-width: 0;
          padding: 12px;
          background: linear-gradient(180deg, rgba(9,27,43,0.94), rgba(6,16,28,0.98));
        }

        .race-card.home {
          border-right: 1px solid rgba(148,163,184,0.16);
        }

        .race-controls {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
          margin-bottom: 12px;
        }

        .race-controls button,
        .race-controls label {
          min-height: 30px;
          border-radius: 7px;
          border: 1px solid rgba(148,163,184,0.20);
          background: rgba(27,45,68,0.92);
          color: #eaf4ff;
          padding: 0 10px;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
        }

        .race-controls button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 52%, #e7d35b);
          color: #03100a;
        }

        .race-controls button.muted {
          margin-left: auto;
        }

        .race-controls label.checked {
          color: #e7d35b;
          border-color: rgba(231,211,91,0.44);
        }

        .race-controls input {
          accent-color: #19f58d;
        }

        .race-table {
          display: grid;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid rgba(148,163,184,0.16);
        }

        .race-head,
        .race-table > div:not(.race-head) {
          display: grid;
          grid-template-columns: 92px 126px minmax(150px, 1fr) 112px 72px;
          align-items: center;
          gap: 8px;
          min-height: 46px;
          padding: 0 10px;
          border-bottom: 1px solid rgba(148,163,184,0.17);
        }

        .race-head {
          min-height: 38px;
          background: rgba(7,19,31,0.98);
          color: #19f58d;
          font-size: 11px;
          font-weight: 950;
        }

        .race-table > div:not(.race-head) {
          color: #eaf4ff;
          font-size: 13px;
          font-weight: 850;
        }

        .race-table > div.future {
          background: rgba(25,245,141,0.035);
        }

        .race-table b {
          display: block;
          font-size: 13px;
          line-height: 1.35;
        }

        .race-table small {
          color: #93c5fd;
          margin-right: 8px;
          font-size: 10px;
        }

        .race-result {
          width: 28px;
          height: 28px;
          border-radius: 7px;
          display: inline-grid;
          place-items: center;
          justify-self: center;
          font-weight: 950;
        }

        .race-result.win {
          background: #16c95f;
          color: white;
        }

        .race-result.loss {
          background: #f04452;
          color: white;
        }

        .race-result.draw {
          background: #e7c51f;
          color: #111827;
        }

        .race-result.next {
          background: rgba(148,163,184,0.14);
          color: #93a8bb;
        }

        .race-more-button {
          width: 100%;
          min-height: 38px;
          margin-top: 10px;
          border: 1px solid rgba(25,245,141,0.48);
          border-radius: 10px;
          background: linear-gradient(135deg, rgba(25,245,141,0.95), rgba(74,222,128,0.88) 48%, rgba(231,211,91,0.92));
          color: #03100a;
          font-size: 12px;
          font-weight: 950;
          letter-spacing: 0;
          cursor: pointer;
          box-shadow: 0 12px 28px rgba(25,245,141,0.12);
        }

        .race-more-button span {
          display: block;
          margin-top: 2px;
          color: rgba(3,16,10,0.72);
          font-size: 10px;
          font-weight: 850;
        }

        .h2h-more-button {
          justify-self: stretch;
        }

        .abel-chat-shell {
          display: grid;
          grid-template-columns: 190px minmax(0, 1fr);
          min-height: 560px;
          border: 1px solid rgba(25,245,141,0.20);
          border-radius: 18px;
          overflow: hidden;
          background: rgba(4,12,23,0.94);
          box-shadow: 0 24px 80px rgba(0,0,0,0.32);
        }

        .abel-sidebar {
          border-right: 1px solid rgba(25,245,141,0.18);
          background: linear-gradient(180deg, rgba(9,27,43,0.98), rgba(3,12,22,0.98));
          padding: 14px;
          display: grid;
          align-content: start;
          gap: 12px;
        }

        .abel-sidebar button,
        .abel-sidebar input,
        .abel-input,
        .abel-suggestions button {
          border: 1px solid rgba(148,163,184,0.25);
          background: rgba(9,27,43,0.88);
          color: #eaf4ff;
        }

        .abel-sidebar button {
          height: 34px;
          border-radius: 8px;
          font-weight: 900;
          text-align: left;
          padding: 0 12px;
          cursor: pointer;
        }

        .abel-sidebar input {
          height: 36px;
          border-radius: 8px;
          padding: 0 12px;
          outline: none;
          font-weight: 800;
        }

        .abel-sidebar strong {
          margin-top: 10px;
          font-size: 12px;
          color: #d8e4ee;
        }

        .abel-history {
          border: 1px solid rgba(25,245,141,0.16);
          border-radius: 12px;
          background: rgba(2,7,13,0.42);
          padding: 10px;
          display: grid;
          gap: 4px;
        }

        .abel-history span {
          font-size: 12px;
          font-weight: 950;
        }

        .abel-history small,
        .abel-chat-center small {
          color: #7f93a8;
          font-weight: 800;
        }

        .abel-chat-main {
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.08), transparent 35%),
            rgba(8,18,34,0.96);
        }

        .abel-chat-top {
          min-height: 68px;
          border-bottom: 1px solid rgba(25,245,141,0.15);
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 24px;
        }

        .abel-face {
          width: 38px;
          height: 38px;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
          font-weight: 950;
          box-shadow: 0 0 22px rgba(25,245,141,0.28);
        }

        .abel-chat-top h2,
        .abel-chat-center h3 {
          margin: 0;
          color: #31f493;
          font-size: 18px;
          font-weight: 950;
        }

        .abel-chat-top p,
        .abel-chat-center p {
          margin: 6px 0 0;
          color: #d8e4ee;
        }

        .abel-chat-center {
          max-width: 920px;
          margin: 0 auto;
          min-height: 470px;
          padding: 32px 18px;
          text-align: center;
          display: grid;
          align-content: start;
          justify-items: center;
          gap: 14px;
        }

        .abel-logo {
          letter-spacing: 4px;
          color: #eaf4ff;
          font-size: 16px;
        }

        .abel-chat-center h3 {
          font-size: 26px;
        }

        .abel-input {
          width: min(760px, 100%);
          min-height: 48px;
          border-radius: 999px;
          display: grid;
          grid-template-columns: 1fr auto auto;
          align-items: center;
          padding: 5px 6px 5px 18px;
        }

        .abel-input input {
          border: 0;
          outline: none;
          background: transparent;
          color: white;
          font-weight: 850;
        }

        .abel-input button {
          height: 36px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.25);
          background: rgba(20,36,58,0.92);
          color: #d8e4ee;
          padding: 0 12px;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
        }

        .abel-input button[type='submit'] {
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
        }

        .abel-suggestions-title {
          color: #8da4bb;
          font-size: 11px;
          font-weight: 900;
        }

        .abel-suggestions {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 9px;
        }

        .abel-suggestions button {
          min-height: 32px;
          border-radius: 999px;
          padding: 0 14px;
          font-size: 11px;
          font-weight: 900;
          cursor: pointer;
        }

        .abel-suggestions button:hover {
          border-color: rgba(25,245,141,0.62);
          box-shadow: 0 0 18px rgba(25,245,141,0.14);
        }

        .abel-answer {
          width: min(840px, 100%);
          border: 1px solid rgba(25,245,141,0.22);
          border-left: 6px solid #19f58d;
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(5,52,43,0.72), rgba(9,27,43,0.90));
          padding: 18px;
          text-align: left;
          white-space: pre-line;
        }

        .abel-answer strong {
          display: block;
          color: #e7d35b;
          margin-bottom: 8px;
        }

        .abel-answer.loading {
          border-left-color: #e7d35b;
          background: linear-gradient(135deg, rgba(71,55,12,0.55), rgba(9,27,43,0.90));
        }

        .abel-input button:disabled {
          opacity: 0.72;
          cursor: wait;
        }

        .matchodds-stats {
          display: grid;
          gap: 12px;
        }

        .nautilus-panel {
          display: grid;
          gap: 14px;
        }

        .nautilus-head {
          border-radius: 16px;
          border: 1px solid rgba(25,245,141,0.24);
          background: linear-gradient(135deg, rgba(25,245,141,0.12), rgba(9,27,43,0.94));
          padding: 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
        }

        .nautilus-head span {
          color: #e7d35b;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .nautilus-head h2 {
          margin: 6px 0 0;
          text-align: left;
          color: white;
          font-size: 22px;
          font-weight: 950;
        }

        .nautilus-head p {
          margin: 8px 0 0;
          color: #d8e4ee;
          font-size: 13px;
          font-weight: 850;
        }

        .nautilus-head strong {
          min-width: 150px;
          height: 42px;
          border-radius: 999px;
          background: rgba(25,245,141,0.14);
          border: 1px solid rgba(25,245,141,0.32);
          color: #19f58d;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 950;
        }

        .nautilus-cards {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .nautilus-card,
        .nautilus-odds {
          border-radius: 16px;
          border: 1px solid rgba(148,163,184,0.22);
          background: rgba(9,27,43,0.86);
          padding: 16px;
        }

        .nautilus-card.green {
          border-color: rgba(25,245,141,0.32);
          background: linear-gradient(135deg, rgba(25,245,141,0.10), rgba(9,27,43,0.88));
        }

        .nautilus-card.gold {
          border-color: rgba(231,211,91,0.32);
          background: linear-gradient(135deg, rgba(231,211,91,0.10), rgba(9,27,43,0.88));
        }

        .nautilus-card span {
          color: #e7d35b;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .nautilus-card strong {
          display: block;
          margin-top: 8px;
          color: white;
          font-size: 18px;
          font-weight: 950;
        }

        .nautilus-card p {
          margin: 10px 0 0;
          color: #d8e4ee;
          font-size: 12px;
          line-height: 1.45;
          font-weight: 850;
        }

        .nautilus-odds h3 {
          margin: 0 0 12px;
          color: #e7d35b;
          font-size: 15px;
          font-weight: 950;
        }

        .nautilus-odds > div {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: 8px;
        }

        .nautilus-odds article {
          min-height: 58px;
          border-radius: 12px;
          border: 1px solid rgba(148,163,184,0.18);
          background: rgba(4,12,24,0.72);
          display: grid;
          place-items: center;
          text-align: center;
          padding: 8px;
        }

        .nautilus-odds span {
          color: #d8e4ee;
          font-size: 10px;
          font-weight: 950;
        }

        .nautilus-odds strong {
          color: #19f58d;
          font-size: 15px;
          font-weight: 950;
        }

        .goals-market-stats {
          display: grid;
          gap: 14px;
        }

        .goal-market-tabs {
          display: flex;
          justify-content: center;
          gap: 9px;
          flex-wrap: wrap;
        }

        .goal-market-tabs button {
          height: 34px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.24);
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          padding: 0 15px;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
          text-transform: uppercase;
        }

        .goal-market-tabs button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
          box-shadow: 0 0 24px rgba(25,245,141,0.20);
        }

        .goal-market-panel {
          border-radius: 12px;
          border: 1px solid rgba(148,163,184,0.24);
          background: rgba(9,27,43,0.48);
          padding: 18px;
        }

        .goal-panel-head {
          display: grid;
          grid-template-columns: 180px 1fr 180px;
          align-items: center;
          gap: 12px;
          margin-bottom: 18px;
        }

        .goal-panel-head.centered {
          grid-template-columns: 1fr;
          text-align: center;
        }

        .goal-panel-head strong {
          color: #d8e4ee;
          font-size: 14px;
          font-weight: 950;
        }

        .goal-panel-head strong:last-child {
          text-align: right;
        }

        .goal-panel-head h3 {
          margin: 0;
          color: white;
          text-align: center;
          font-size: 18px;
          font-weight: 950;
        }

        .goal-panel-head p {
          margin: 7px 0 0;
          color: #e7d35b;
          text-align: center;
          font-size: 11px;
          font-weight: 950;
        }

        .goal-card-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .goal-card-grid.halves {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .goal-stat-card {
          overflow: hidden;
          border-radius: 14px;
          border: 1px solid rgba(148,163,184,0.24);
          background: rgba(4,12,24,0.82);
        }

        .goal-stat-card h4 {
          height: 40px;
          margin: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255,255,255,0.045);
          color: #d8e4ee;
          font-size: 13px;
          font-weight: 950;
        }

        .goal-stat-card div {
          min-height: 48px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          border-top: 1px solid rgba(148,163,184,0.14);
          padding: 0 14px;
        }

        .goal-stat-card span {
          color: #d8e4ee;
          font-size: 12px;
          font-weight: 900;
        }

        .goal-stat-card b {
          min-width: 58px;
          height: 30px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 950;
        }

        .goal-stat-card b.high {
          background: rgba(25,245,141,0.22);
          border: 1px solid rgba(25,245,141,0.40);
          color: #19f58d;
        }

        .goal-stat-card b.mid {
          background: rgba(231,211,91,0.22);
          border: 1px solid rgba(231,211,91,0.40);
          color: #e7d35b;
        }

        .goal-stat-card b.low {
          background: rgba(255,77,93,0.20);
          border: 1px solid rgba(255,77,93,0.40);
          color: #ff4d5d;
        }

        .empty-goal-market {
          border-radius: 14px;
          border: 1px solid rgba(148,163,184,0.24);
          background: rgba(9,27,43,0.72);
          color: #d8e4ee;
          padding: 34px 18px;
          text-align: center;
          font-weight: 950;
        }

        .stat-scope-tabs {
          display: flex;
          gap: 6px;
          align-items: center;
        }

        .stat-scope-tabs button {
          height: 28px;
          border: 1px solid rgba(148,163,184,0.20);
          border-radius: 7px;
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
          padding: 0 14px;
          font-size: 11px;
          font-weight: 950;
          cursor: pointer;
          text-transform: uppercase;
        }

        .stat-scope-tabs button.active {
          border-color: rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
        }

        .mo-block {
          display: grid;
          gap: 9px;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid rgba(25,245,141,0.18);
          background: rgba(9,27,43,0.62);
        }

        .mo-block h3 {
          min-height: 28px;
          margin: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(25,245,141,0.42);
          color: white;
          font-size: 13px;
          font-weight: 950;
        }

        .mo-block.blue h3 {
          background: rgba(14,116,144,0.72);
        }

        .mo-grid {
          display: grid;
          gap: 1px;
          background: rgba(148,163,184,0.16);
        }

        .mo-grid.general,
        .mo-grid.half {
          grid-template-columns: repeat(9, minmax(0, 1fr));
        }

        .mo-grid div {
          min-height: 54px;
          background: rgba(10,22,38,0.94);
          display: grid;
          place-items: center;
          text-align: center;
          padding: 7px 5px;
        }

        .mo-grid span {
          color: #d8e4ee;
          font-size: 10px;
          font-weight: 950;
          line-height: 1.2;
        }

        .mo-grid strong {
          color: #19f58d;
          font-size: 12px;
          font-weight: 950;
        }

        .mo-grid div:nth-child(1) strong,
        .mo-grid div:nth-child(4) strong {
          color: #ff4d5d;
        }

        .goal-time-table {
          display: grid;
          background: rgba(10,22,38,0.94);
          padding-bottom: 10px;
        }

        .goal-time-table > div {
          min-height: 28px;
          display: grid;
          grid-template-columns: 120px repeat(6, minmax(0, 1fr));
          align-items: center;
          text-align: center;
        }

        .goal-head {
          background: rgba(255,255,255,0.045);
          color: white;
          font-size: 10px;
          font-weight: 950;
        }

        .goal-time-table strong {
          color: white;
          font-size: 11px;
        }

        .goal-time-table b {
          font-size: 12px;
          font-weight: 950;
        }

        .goal-time-table .good {
          color: #19f58d;
        }

        .goal-time-table .bad {
          color: #ff4d5d;
        }

        .content h2 {
          text-align: center;
          font-size: 20px;
          margin: 0 0 14px;
        }

        .insights {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .insights article {
          min-height: 116px;
          border-radius: 14px;
          border: 1px solid rgba(25,245,141,0.24);
          border-left: 7px solid #19f58d;
          background: linear-gradient(135deg, rgba(25,245,141,0.13), rgba(9,27,43,0.94));
          display: grid;
          place-items: center;
          text-align: center;
          padding: 16px;
        }

        .insights article.yellow {
          border-left-color: #e7d35b;
          background: linear-gradient(135deg, rgba(231,211,91,0.14), rgba(9,27,43,0.94));
        }

        .insights p {
          margin: 8px 0 0;
          color: #19f58d;
          font-weight: 900;
        }

        .yellow p {
          color: #e7d35b;
        }

        .stats {
          margin-top: 14px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .stats article {
          border-radius: 16px;
          border: 1px solid rgba(25,245,141,0.22);
          background: rgba(9,27,43,0.92);
          padding: 16px;
        }

        .stats h3 {
          margin: 0 0 10px;
          color: #e7d35b;
        }

        .stats div {
          min-height: 34px;
          border-top: 1px solid rgba(148,163,184,0.14);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .stats b {
          color: #19f58d;
        }



        :global(a.back),
        .back {
          width: max-content !important;
          min-width: 94px !important;
          height: 34px !important;
          border-radius: 999px !important;
          border: 1px solid rgba(25,245,141,0.76) !important;
          background: linear-gradient(135deg, #19f58d 0%, #4ade80 48%, #e7d35b 100%) !important;
          color: #03100a !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 0 18px !important;
          text-decoration: none !important;
          font-size: 12px !important;
          line-height: 1 !important;
          font-weight: 950 !important;
          box-shadow:
            0 0 0 1px rgba(25,245,141,0.16),
            0 0 24px rgba(25,245,141,0.28),
            inset 0 1px 0 rgba(255,255,255,0.35) !important;
          transition: transform 0.14s ease, box-shadow 0.14s ease !important;
        }

        :global(a.back:hover),
        .back:hover {
          transform: translateY(-1px);
          box-shadow:
            0 0 0 1px rgba(25,245,141,0.22),
            0 0 32px rgba(25,245,141,0.34),
            inset 0 1px 0 rgba(255,255,255,0.38) !important;
        }



        .draw {
          display: grid !important;
          justify-items: center !important;
          align-items: center !important;
          gap: 6px !important;
        }

        .draw b {
          margin-left: 0 !important;
          justify-self: center !important;
          align-self: center !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          text-align: center !important;
          line-height: 1 !important;
          padding: 0 !important;
        }



        .market-buttons,
        .tabs {
          gap: 10px !important;
        }

        .market-buttons button,
        .tabs button {
          min-height: 38px !important;
          height: 38px !important;
          padding: 0 18px !important;
          font-size: 12px !important;
          line-height: 1 !important;
          font-weight: 900 !important;
          letter-spacing: 0 !important;
          text-rendering: geometricPrecision;
          -webkit-font-smoothing: antialiased;
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.12),
            0 8px 20px rgba(0,0,0,0.16);
        }

        .market-buttons button:not(.active) {
          background: linear-gradient(180deg, #f1f8ff, #d7e7f4) !important;
          color: #06111c !important;
          border-color: rgba(224,238,249,0.70) !important;
        }

        .tabs button:not(.active) {
          background: linear-gradient(180deg, rgba(13,34,53,0.98), rgba(8,24,39,0.98)) !important;
          color: #f8fbff !important;
          border-color: rgba(125,180,225,0.30) !important;
        }

        .market-buttons button.active,
        .tabs button.active {
          color: #03100a !important;
          text-shadow: 0 1px 0 rgba(255,255,255,0.18);
        }



        .tabs button:not(.active) {
          background: #071827 !important;
          color: #ffffff !important;
          border: 1px solid rgba(90,158,214,0.42) !important;
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.06),
            0 0 0 1px rgba(2,7,13,0.45) !important;
          text-shadow: none !important;
          font-weight: 900 !important;
        }

        .market-buttons button:not(.active) {
          background: #eaf4fc !important;
          color: #04111d !important;
          border: 1px solid rgba(255,255,255,0.78) !important;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.88) !important;
          text-shadow: none !important;
          font-weight: 900 !important;
        }

        .market-buttons button,
        .tabs button {
          font-family: Arial, Helvetica, sans-serif !important;
          transform: none;
          filter: none !important;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        .market-buttons button:hover,
        .tabs button:hover {
          transform: none !important;
          box-shadow:
            0 0 0 1px rgba(25,245,141,0.20),
            0 0 18px rgba(25,245,141,0.10) !important;
        }



        .expected-value-panel .ev-mode-row .ev-switch {
          all: unset !important;
          width: 30px !important;
          min-width: 30px !important;
          max-width: 30px !important;
          height: 14px !important;
          min-height: 14px !important;
          max-height: 14px !important;
          border-radius: 999px !important;
          border: 0 !important;
          padding: 0 !important;
          margin: 0 !important;
          background: rgba(96,165,250,0.36) !important;
          box-shadow: none !important;
          display: inline-block !important;
          position: relative !important;
          cursor: pointer !important;
          vertical-align: middle !important;
          transform: none !important;
          filter: none !important;
        }

        .expected-value-panel .ev-mode-row .ev-switch i {
          width: 10px !important;
          height: 10px !important;
          min-width: 10px !important;
          min-height: 10px !important;
          border-radius: 999px !important;
          padding: 0 !important;
          margin: 0 !important;
          background: #8fb7ff !important;
          box-shadow: none !important;
          display: block !important;
          position: absolute !important;
          top: 2px !important;
          left: 3px !important;
          transform: none !important;
        }

        .expected-value-panel .ev-mode-row .ev-switch i.lay {
          left: 17px !important;
          background: #ff8fd4 !important;
        }

        .expected-value-panel .ev-mode-row .ev-word {
          all: unset !important;
          display: inline !important;
          background: transparent !important;
          border: 0 !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
          height: auto !important;
          min-width: 0 !important;
          color: #d8e4ee !important;
          font-size: 11px !important;
          font-weight: 950 !important;
          cursor: pointer !important;
        }

        .expected-value-panel .ev-mode-row .ev-word.active-back {
          color: #4da3ff !important;
        }

        .expected-value-panel .ev-mode-row .ev-word.active-lay {
          color: #ff4fc3 !important;
        }

        @media (max-width: 900px) {
          .topbar,
          .teams,
          .insights,
          .stats,
          .nautilus-head,
          .nautilus-cards,
          .nautilus-odds > div {
            grid-template-columns: 1fr;
          }

          .nautilus-head {
            display: grid;
          }

          .topbar {
            height: auto;
            gap: 10px;
            padding: 12px;
          }

          .market-buttons,
          .tabs {
            justify-content: flex-start;
            overflow-x: auto;
          }
        }
      `}</style>
    </main>
  );
}

