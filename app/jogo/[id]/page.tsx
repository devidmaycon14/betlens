'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { findGameById } from '@/app/data/games';
import { usePersistentState } from '@/components/usePersistentState';

type TopMode = 'ia' | 'live';
type MarketButton = 'matchOdds' | 'escalacoes' | 'power' | 'golsMercados' | 'abel';
type Tab = 'ia' | 'estatisticas' | 'race' | 'confronto' | 'classificacao' | 'gols';
type StatScope = 'geral' | 'casa' | 'fora';
type GoalMarketTab = 'gols' | 'escanteios' | 'finalizacoes' | 'cartoes';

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

const marketButtons: { id: MarketButton; label: string }[] = [
  { id: 'matchOdds', label: 'Análise MatchOdds' },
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
  return fallback;
}

function clampValue(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}


function buildMatchOddsAi(game: any) {
  const homeOdd = Number(game.oddHome || 0);
  const drawOdd = Number(game.oddDraw || 0);
  const awayOdd = Number(game.oddAway || 0);
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const draw = readStatPercent(game, ['empate'], 25);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const over15 = readStatPercent(game, ['over 1.5'], 78);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 84);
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
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const draw = readStatPercent(game, ['empate'], 25);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const over15 = readStatPercent(game, ['over 1.5'], 78);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 84);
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
type StandingsMode = 'geral' | 'mandante' | 'visitante' | 'performance';
type RaceFilter = 'geral' | 'mandante' | 'visitante';

function formatRaceDate(index: number, future = false) {
  const base = new Date(2026, 4, 29);
  const date = new Date(base);
  date.setDate(base.getDate() + (future ? index * 4 + 5 : -index * 4));
  return date.toLocaleDateString('pt-BR');
}

function buildRace10Team(game: any, side: 'home' | 'away', filter: RaceFilter, hideNext: boolean, sameCompetition: boolean) {
  const team = side === 'home' ? game.home : game.away;
  const opponent = side === 'home' ? game.away : game.home;
  const teamWin = readStatPercent(game, ['vitoria ' + String(team).toLowerCase(), 'vitória ' + String(team).toLowerCase()], side === 'home' ? 56 : 19);
  const oppWin = readStatPercent(game, ['vitoria ' + String(opponent).toLowerCase(), 'vitória ' + String(opponent).toLowerCase()], side === 'home' ? 19 : 56);
  const draw = readStatPercent(game, ['empate'], 25);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const competitions = sameCompetition
    ? [game.league]
    : [game.league, 'Copa Nacional', 'Copa Continental'];
  const opponents = side === 'home'
    ? ['Tottenham', 'Palmeiras', 'Estudiantes', 'Athletico PR', 'Cruzeiro', 'Botafogo', 'Santos', 'Vitoria', 'Gremio', 'Internacional']
    : ['Bahia', 'Santos', 'Internacional', 'Vitoria', 'Gremio', 'Atletico Mineiro', 'Botafogo', 'Fluminense', 'Bragantino', 'Chapecoense'];
  const baseRows = Array.from({ length: 10 }, (_, index) => {
    const isHome = filter === 'mandante' ? true : filter === 'visitante' ? false : (side === 'home' ? index % 3 !== 1 : index % 3 === 1);
    const strength = teamWin - oppWin + (isHome ? 8 : -6) + (index % 4) * 3 - index;
    const result = strength > 18 ? 'V' : strength < 2 ? 'D' : 'E';
    const teamGoals = result === 'V' ? (over25 > 58 ? 2 + (index % 2) : 1 + (index % 2)) : result === 'E' ? (btts > 50 ? 1 : 0) : index % 3 === 0 ? 1 : 0;
    const oppGoals = result === 'D' ? (over25 > 58 ? 2 + (index % 2) : 1 + (index % 2)) : result === 'E' ? teamGoals : index % 4 === 0 ? 1 : 0;
    return {
      future: false,
      date: formatRaceDate(index + 1),
      competition: competitions[index % competitions.length],
      homeTeam: isHome ? team : opponents[index % opponents.length],
      awayTeam: isHome ? opponents[index % opponents.length] : team,
      ht: `(${Math.floor(teamGoals / 2)})${teamGoals} x (${Math.floor(oppGoals / 2)})${oppGoals}`,
      result,
      minute: teamGoals + oppGoals > 2 ? String(2 + (index * 3) % 16) + 'º' : '',
    };
  });
  const nextRows = hideNext ? [] : Array.from({ length: 4 }, (_, index) => {
    const isHome = filter === 'visitante' ? false : true;
    return {
      future: true,
      date: formatRaceDate(index + 1, true),
      competition: game.league,
      homeTeam: isHome ? team : opponents[(index + 4) % opponents.length],
      awayTeam: isHome ? opponents[(index + 4) % opponents.length] : team,
      ht: '-',
      result: '-',
      minute: '',
    };
  });
  return [...nextRows, ...baseRows];
}



function buildMatchOddsStats(game: any, scope: StatScope) {
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const draw = readStatPercent(game, ['empate'], 25);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const over15 = readStatPercent(game, ['over 1.5'], 78);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 84);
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

  const fallbackHistory: Record<string, { home: CardGame[]; away: CardGame[] }> = {
    'arsenal-chelsea': {
      home: [
        { received: 2, opponent: 3, first: 1, second: 4 },
        { received: 3, opponent: 2, first: 2, second: 3 },
        { received: 1, opponent: 4, first: 1, second: 4 },
        { received: 4, opponent: 3, first: 2, second: 5 },
        { received: 2, opponent: 2, first: 0, second: 4 },
        { received: 3, opponent: 4, first: 1, second: 6 },
      ],
      away: [
        { received: 4, opponent: 3, first: 2, second: 5 },
        { received: 3, opponent: 4, first: 1, second: 6 },
        { received: 5, opponent: 2, first: 2, second: 5 },
        { received: 2, opponent: 3, first: 1, second: 4 },
        { received: 4, opponent: 4, first: 3, second: 5 },
        { received: 3, opponent: 2, first: 1, second: 4 },
      ],
    },
  };

  const source = game.cardsHistory || fallbackHistory[game.id] || fallbackHistory['arsenal-chelsea'];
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
  type ShotGame = {
    shots: number;
    shotsOn: number;
    goals: number;
    xgFor: number;
    xgAgainst: number;
  };

  const fallbackHistory: Record<string, { home: ShotGame[]; away: ShotGame[] }> = {
    'arsenal-chelsea': {
      home: [
        { shots: 17, shotsOn: 6, goals: 2, xgFor: 2.10, xgAgainst: 0.70 },
        { shots: 15, shotsOn: 5, goals: 1, xgFor: 1.75, xgAgainst: 0.92 },
        { shots: 19, shotsOn: 7, goals: 3, xgFor: 2.65, xgAgainst: 1.05 },
        { shots: 14, shotsOn: 4, goals: 1, xgFor: 1.44, xgAgainst: 0.58 },
        { shots: 18, shotsOn: 6, goals: 2, xgFor: 2.22, xgAgainst: 0.80 },
        { shots: 16, shotsOn: 5, goals: 2, xgFor: 1.95, xgAgainst: 0.66 },
      ],
      away: [
        { shots: 11, shotsOn: 4, goals: 1, xgFor: 1.28, xgAgainst: 1.72 },
        { shots: 9, shotsOn: 3, goals: 0, xgFor: 0.92, xgAgainst: 1.88 },
        { shots: 13, shotsOn: 5, goals: 2, xgFor: 1.56, xgAgainst: 1.35 },
        { shots: 10, shotsOn: 3, goals: 1, xgFor: 1.10, xgAgainst: 1.64 },
        { shots: 12, shotsOn: 4, goals: 1, xgFor: 1.38, xgAgainst: 1.44 },
        { shots: 8, shotsOn: 2, goals: 0, xgFor: 0.72, xgAgainst: 1.90 },
      ],
    },
  };

  const source = game.shotsHistory || fallbackHistory[game.id] || fallbackHistory['arsenal-chelsea'];
  const homeGames: ShotGame[] = source.home || [];
  const awayGames: ShotGame[] = source.away || [];

  function avg(items: number[]) {
    if (!items.length) return 0;
    return items.reduce((sum, value) => sum + value, 0) / items.length;
  }

  function fmt(value: number) {
    return value.toFixed(2).replace('.', ',');
  }

  function rows(games: ShotGame[]) {
    const shots = avg(games.map((item) => item.shots));
    const shotsOn = avg(games.map((item) => item.shotsOn));
    const goals = avg(games.map((item) => item.goals));
    const xgFor = avg(games.map((item) => item.xgFor));
    const xgAgainst = avg(games.map((item) => item.xgAgainst));

    return [
      ['Média de Finalizações', fmt(shots)],
      ['Média de Finalizações no alvo', fmt(shotsOn)],
      ['Finalizações para marcar um gol', fmt(shots / Math.max(0.25, goals))],
      ['Finalizações no alvo para marcar um gol', fmt(shotsOn / Math.max(0.25, goals))],
      ['xG médio a favor por jogo', fmt(xgFor)],
      ['xG médio contra por jogo', fmt(xgAgainst)],
    ];
  }

  return [
    { title: 'Finalizações em Casa', rows: rows(homeGames) },
    { title: 'Finalizações Fora de Casa', rows: rows(awayGames) },
  ];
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

  const fallbackHistory: Record<string, { home: CornerGame[]; away: CornerGame[] }> = {
    'arsenal-chelsea': {
      home: [
        { side: 'home', for: 7, against: 3, firstFor: 3, firstAgainst: 1, secondFor: 4, secondAgainst: 2 },
        { side: 'home', for: 6, against: 5, firstFor: 2, firstAgainst: 2, secondFor: 4, secondAgainst: 3 },
        { side: 'home', for: 8, against: 4, firstFor: 4, firstAgainst: 1, secondFor: 4, secondAgainst: 3 },
        { side: 'home', for: 5, against: 2, firstFor: 2, firstAgainst: 1, secondFor: 3, secondAgainst: 1 },
        { side: 'home', for: 9, against: 6, firstFor: 5, firstAgainst: 2, secondFor: 4, secondAgainst: 4 },
        { side: 'home', for: 4, against: 4, firstFor: 1, firstAgainst: 2, secondFor: 3, secondAgainst: 2 },
      ],
      away: [
        { side: 'away', for: 5, against: 6, firstFor: 2, firstAgainst: 3, secondFor: 3, secondAgainst: 3 },
        { side: 'away', for: 4, against: 5, firstFor: 1, firstAgainst: 2, secondFor: 3, secondAgainst: 3 },
        { side: 'away', for: 7, against: 7, firstFor: 3, firstAgainst: 4, secondFor: 4, secondAgainst: 3 },
        { side: 'away', for: 3, against: 6, firstFor: 1, firstAgainst: 3, secondFor: 2, secondAgainst: 3 },
        { side: 'away', for: 6, against: 4, firstFor: 2, firstAgainst: 1, secondFor: 4, secondAgainst: 3 },
        { side: 'away', for: 5, against: 8, firstFor: 2, firstAgainst: 4, secondFor: 3, secondAgainst: 4 },
      ],
    },
  };

  const source = game.cornerHistory || fallbackHistory[game.id] || fallbackHistory['arsenal-chelsea'];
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
  const over15 = readStatPercent(game, ['over 1.5'], 78);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 84);

  function values(base: number, attack: number, defense: number) {
    return [
      ['Over 0.5 gols', clampValue(base + attack * 0.18 + defense * 0.10, 0, 100)],
      ['Over 1.5 gols', clampValue(over15 * 0.48 + attack * 0.20 + defense * 0.10, 0, 100)],
      ['Over 2.5 gols', clampValue(over25 * 0.42 + btts * 0.16 + attack * 0.10, 0, 100)],
    ];
  }

  const homeAttack = clampValue(homeWin * 0.72 + confidence * 0.18);
  const awayAttack = clampValue(awayWin * 0.72 + confidence * 0.14);
  const homeDefenseRisk = clampValue(awayAttack * 0.62 + btts * 0.20);
  const awayDefenseRisk = clampValue(homeAttack * 0.70 + btts * 0.18);

  return {
    home: game.home,
    away: game.away,
    total: [
      { title: 'Total de Gols em Casa', rows: values(over15, homeAttack, awayDefenseRisk) },
      { title: 'Total de Gols Fora de Casa', rows: values(over15 + 6, awayAttack, homeDefenseRisk) },
      { title: 'Gols Marcados em Casa', rows: values(over15 - 12, homeAttack, btts) },
      { title: 'Gols Marcados Fora de Casa', rows: values(over15 - 18, awayAttack, btts) },
      { title: 'Gols Sofridos em Casa', rows: values(over25 - 18, homeDefenseRisk, awayAttack) },
      { title: 'Gols Sofridos Fora de Casa', rows: values(over25 - 8, awayDefenseRisk, homeAttack) },
    ],
    halves: [
      { title: 'Gols no 1º Tempo em casa', rows: values(over15 * 0.42, homeAttack * 0.48, awayDefenseRisk * 0.42) },
      { title: 'Gols no 1º Tempo fora', rows: values(over15 * 0.38, awayAttack * 0.48, homeDefenseRisk * 0.42) },
      { title: 'Gols no 2º Tempo em casa', rows: values(over15 * 0.52, homeAttack * 0.58, awayDefenseRisk * 0.52) },
      { title: 'Gols no 2º Tempo fora', rows: values(over15 * 0.48, awayAttack * 0.58, homeDefenseRisk * 0.52) },
    ],
  };
}
function buildH2HRows(game: any, mode: H2HMode) {
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const drawRate = readStatPercent(game, ['empate'], 25);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const dates = ['20/08/23', '16/04/23', '06/11/22', '16/07/22', '16/06/21', '10/06/21', '21/11/20', '15/08/20', '16/11/17', '22/07/17', '20/11/16', '31/07/16', '17/09/15', '13/06/15', '16/11/14', '03/09/14', '27/08/14', '17/08/14'];
  const rows = dates.map((date, index) => {
    const homeIsHost = mode === 'fora' ? false : mode === 'casa' ? true : index % 2 === 0;
    const firstTeam = homeIsHost ? game.home : game.away;
    const secondTeam = homeIsHost ? game.away : game.home;
    const edge = homeWin - awayWin + (homeIsHost ? 8 : -5) - index * 0.6;
    const isDraw = index % 5 === 2 || drawRate > 29 && index % 4 === 0;
    const homeGoals = isDraw ? (over25 > 58 ? 2 : 1) : edge >= 8 ? 2 + (index % 2) : index % 3 === 0 ? 1 : 0;
    const awayGoals = isDraw ? homeGoals : edge >= 8 ? index % 3 === 0 ? 1 : 0 : 2 + (index % 2);
    const htHome = Math.max(0, Math.floor(homeGoals / 2));
    const htAway = Math.max(0, Math.floor(awayGoals / 2));
    const winner = homeGoals > awayGoals ? firstTeam : awayGoals > homeGoals ? secondTeam : 'Empate';
    return {
      date,
      competition: index % 6 === 4 ? 'Copa Nacional' : game.league,
      homeTeam: firstTeam,
      awayTeam: secondTeam,
      htHome,
      htAway,
      homeGoals,
      awayGoals,
      winner,
    };
  });
  const summary = rows.reduce(
    (acc, row) => {
      if (row.winner === game.home) acc.home += 1;
      else if (row.winner === game.away) acc.away += 1;
      else acc.draw += 1;
      return acc;
    },
    { home: 0, draw: 0, away: 0 },
  );
  return { rows, summary };
}



function buildStandingsRows(game: any, mode: StandingsMode) {
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const names = [
    game.home,
    'Palmeiras',
    'Flamengo',
    'Fluminense',
    'Bragantino',
    game.away,
    'Sao Paulo',
    'Bahia',
    'Cruzeiro',
    'Botafogo',
    'Vitoria',
    'Atletico Mineiro',
    'Internacional',
    'Gremio',
    'Corinthians',
    'Vasco da Gama',
    'Santos',
    'Mirassol',
    'Remo',
    'Chapecoense',
  ];
  const uniqueNames = Array.from(new Set(names)).slice(0, 20);
  const rows = uniqueNames.map((name, index) => {
    const isHome = name === game.home;
    const isAway = name === game.away;
    const boost = isHome ? homeWin / 7 : isAway ? awayWin / 7 : 8 - index * 0.28;
    const modeBoost = mode === 'mandante' ? (isHome ? 2 : index % 2) : mode === 'visitante' ? (isAway ? 2 : (index + 1) % 2) : 0;
    const p = 16 + (index % 2);
    const v = Math.max(1, Math.round(10 - index * 0.38 + boost * 0.18 + modeBoost));
    const e = Math.max(2, Math.round(3 + (index % 4) + (mode === 'geral' ? 1 : 0)));
    const d = Math.max(1, p - v - e);
    const gf = Math.max(12, Math.round(30 - index * 0.68 + over25 * 0.08 + (isHome ? 3 : 0)));
    const gs = Math.max(10, Math.round(14 + index * 0.88 - boost * 0.12 + (isAway ? 4 : 0)));
    const sg = gf - gs;
    const pts = v * 3 + e;
    const aproveitamento = Math.round((pts / (p * 3)) * 10000) / 100;
    return {
      pos: index + 1,
      team: name,
      p,
      v,
      e,
      d,
      gf,
      gs,
      sg,
      pts,
      aproveitamento,
      isHome,
      isAway,
      form: Array.from({ length: 5 }, (_, formIndex) => {
        const score = pts - formIndex * 3 + (isHome || isAway ? 4 : 0);
        return score > 28 ? 'win' : score > 20 ? 'draw' : 'loss';
      }),
    };
  });
  return rows.sort((a, b) => b.pts - a.pts || b.sg - a.sg || b.gf - a.gf).map((row, index) => ({ ...row, pos: index + 1 }));
}
function buildExpectedValueRows(game: any, mode: EvMode) {
  const homeProb = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56) / 100;
  const drawProb = readStatPercent(game, ['empate'], 25) / 100;
  const awayProb = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19) / 100;
  const market = [
    { label: game.home, odd: Number(game.oddHome || 0), probability: homeProb },
    { label: 'X', odd: Number(game.oddDraw || 0), probability: drawProb },
    { label: game.away, odd: Number(game.oddAway || 0), probability: awayProb },
  ];
  const variations = [
    { time: game.time || '15:00', teams: [game.home, game.away], shift: 0 },
    { time: '16:00', teams: ['Athletico PR', 'Mirassol'], shift: 0.09 },
    { time: '17:30', teams: ['Bahia', 'Botafogo'], shift: -0.05 },
    { time: '17:30', teams: ['Gremio', 'Corinthians'], shift: 0.04 },
    { time: '20:00', teams: ['Santos', 'Vitoria'], shift: -0.02 },
  ];

  return variations.map((item, index) => {
    const cells = market.map((entry, entryIndex) => {
      const adjustedProbability = Math.max(0.03, Math.min(0.92, entry.probability + item.shift / 10 - index * 0.006 + entryIndex * 0.002));
      const fairOdd = Math.max(1.12, 1 / adjustedProbability);
      const backOdd = Math.max(1.15, entry.odd + item.shift + entryIndex * 0.08 + index * 0.04);
      const layOdd = Math.max(1.15, backOdd + 0.02 + entryIndex * 0.04);
      const odd = mode === 'back' ? backOdd : layOdd;

      // Back: lucro esperado por unidade apostada.
      const evBack = adjustedProbability * (odd - 1) - (1 - adjustedProbability);
      // Lay: ganha 1 unidade quando a seleção não acontece; perde (odd - 1) quando acontece.
      const evLay = (1 - adjustedProbability) - adjustedProbability * (odd - 1);

      return {
        label: entry.label,
        odd,
        fairOdd,
        ev: mode === 'back' ? evBack : evLay,
      };
    });
    return {
      mode,
      time: '30/05 - ' + item.time,
      home: item.teams[0],
      away: item.teams[1],
      cells,
    };
  });
}



function buildPowerRankingRows(game: any) {
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 56);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 19);
  const names = [
    game.home,
    'Palmeiras',
    'Flamengo',
    'Fluminense',
    'Athletico PR',
    'Sao Paulo',
    'Bragantino',
    game.away,
    'Botafogo',
    'Bahia',
    'Internacional',
    'Gremio',
    'Atletico Mineiro',
    'Vitoria',
    'Corinthians',
    'Cruzeiro',
    'Santos',
    'Mirassol',
    'Vasco da Gama',
    'Remo',
    'Chapecoense',
  ];
  const rows = Array.from(new Set(names)).slice(0, 20).map((team, index) => {
    const isHome = team === game.home;
    const isAway = team === game.away;
    const power = isHome ? homeWin : isAway ? awayWin : 58 - index * 2.2 + (index % 4) * 2.5;
    const played = 16 + (index % 2);
    const attack = Math.max(0.62, Math.round((0.72 + power / 98 + (index % 3) * 0.04) * 100) / 100);
    const defense = Math.max(0.48, Math.round((1.52 - power / 120 + index * 0.018) * 100) / 100);
    const general = Math.round((attack - defense) * 100) / 100;
    return { team, played, attack, defense, general, isHome, isAway };
  });
  return rows.sort((a, b) => b.general - a.general).map((row, index) => ({ ...row, rank: index + 1 }));
}



function buildGoalModeRows(game: any, side: 'home' | 'away') {
  const team = side === 'home' ? game.home : game.away;
  const opponent = side === 'home' ? game.away : game.home;
  const teamWin = readStatPercent(game, ['vitoria ' + String(team).toLowerCase(), 'vitória ' + String(team).toLowerCase()], side === 'home' ? 56 : 19);
  const oppWin = readStatPercent(game, ['vitoria ' + String(opponent).toLowerCase(), 'vitória ' + String(opponent).toLowerCase()], side === 'home' ? 19 : 56);
  const over15 = readStatPercent(game, ['over 1.5'], 78);
  const over25 = readStatPercent(game, ['over 2.5'], 55);
  const btts = readStatPercent(game, ['ambas', 'btts'], 52);
  const attack = Math.max(3, Math.round((teamWin * 0.16 + over15 * 0.10 + over25 * 0.09) / 2));
  const sufferedBase = Math.max(2, Math.round((oppWin * 0.14 + btts * 0.08 + over25 * 0.06) / 2));
  return [
    ['Cruzamentos e Bolas Paradas', String(Math.max(1, Math.round(attack * 0.32))), String(Math.max(0, Math.round(sufferedBase * 0.34)))],
    ['Jogada armada, rebotes, chutes...', String(attack), String(sufferedBase)],
    ['Pênaltis', String(Math.max(0, Math.round((teamWin + over25) / 46))), String(Math.max(0, Math.round((oppWin + btts) / 54)))],
  ];
}


function buildLineupAnalysis(game: any) {
  const hasOfficial = Boolean(game.lineupsOfficial || game.status === 'LIVE');
  const homeNames = ['Gabriel', 'Saliba', 'Rice', 'Odegaard', 'Saka', 'Martinelli', 'Havertz', 'Trossard', 'White', 'Raya', 'Timber'];
  const awayNames = ['Sanchez', 'James', 'Caicedo', 'Palmer', 'Jackson', 'Enzo', 'Colwill', 'Cucurella', 'Nkunku', 'Sterling', 'Chilwell'];

  function players(team: string, names: string[], boost: number) {
    return names.map((name, index) => {
      const role = index === 9 ? 'G' : index === 1 || index === 2 || index === 8 || index === 10 ? 'D' : index === 3 || index === 5 || index === 6 ? 'M' : 'A';
      const rating = Math.min(100, Math.max(68, 82 + boost + (index % 5) * 3 - index));
      return {
        number: [9, 16, 4, 1, 21, 52, 26, 3, 20, 15, 10, 2, 22, 27, 13, 7][index] || index + 1,
        name,
        team,
        role,
        chance: rating,
        goals: role === 'A' ? 6 + (index % 4) : role === 'M' ? 2 + (index % 3) : 0,
        assists: role === 'M' || role === 'A' ? 3 + (index % 5) : index % 2,
        tackles: role === 'D' ? 4 + (index % 4) : role === 'M' ? 2 + (index % 3) : 1,
        yellow: index % 4,
        red: index % 9 === 0 ? 1 : 0,
        age: 23 + (index * 2) % 13,
      };
    });
  }

  const home = players(game.home, homeNames, 4);
  const away = players(game.away, awayNames, -1);

  function leaders(list: any[]) {
    const scorer = [...list].sort((a, b) => b.goals - a.goals)[0];
    const assister = [...list].sort((a, b) => b.assists - a.assists)[0];
    const defender = [...list].sort((a, b) => b.tackles - a.tackles)[0];
    const keeper = list.find((item) => item.role === 'G') || list[0];
    const starterScore = Math.round(list.slice(0, 11).reduce((sum, item) => sum + item.chance, 0) / 11);
    return { scorer, assister, defender, keeper, starterScore };
  }

  return {
    hasOfficial,
    home,
    away,
    homeLeaders: leaders(home),
    awayLeaders: leaders(away),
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
  const game = findGameById(params.id);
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
  const [standingsMode, setStandingsMode] = usePersistentState<StandingsMode>(memoryPrefix + 'standings-mode', 'geral');
  const [h2hMode, setH2hMode] = usePersistentState<H2HMode>(memoryPrefix + 'h2h-mode', 'geral');
  const [lineupSide, setLineupSide] = usePersistentState<LineupSide>(memoryPrefix + 'lineup-side', 'home');
  const [powerTab, setPowerTab] = usePersistentState<PowerTab>(memoryPrefix + 'power-tab', 'ranking');
  const [evMode, setEvMode] = usePersistentState<EvMode>(memoryPrefix + 'ev-mode', 'back');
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

  const displayCountdown = game.status === 'LIVE'
    ? game.countdown || '--:--:--'
    : formatCountdownSeconds(countdownSeconds);
  const matchOddsStats = buildMatchOddsStats(game, statScope);
  const matchOddsAi = buildMatchOddsAi(game);
  const goalsMarketStats = buildGoalsMarketStats(game);
  const cornersMarketStats = buildCornersMarketStats(game);
  const shotsMarketStats = buildShotsMarketStats(game);
  const cardsMarketStats = buildCardsMarketStats(game);
  const raceHomeRows = buildRace10Team(game, 'home', raceHomeFilter, raceHideNextHome, raceSameCompetitionHome);
  const raceAwayRows = buildRace10Team(game, 'away', raceAwayFilter, raceHideNextAway, raceSameCompetitionAway);
  const standingsRows = buildStandingsRows(game, standingsMode);
  const h2hData = buildH2HRows(game, h2hMode);
  const goalModeHomeRows = buildGoalModeRows(game, 'home');
  const goalModeAwayRows = buildGoalModeRows(game, 'away');
  const lineupAnalysis = buildLineupAnalysis(game);
  const powerRankingRows = buildPowerRankingRows(game);
  const expectedValueRows = buildExpectedValueRows(game, evMode);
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
          localContext: matchOddsAi.map((item) => item.title + ': ' + item.text).join('\n'),
        }),
      });
      const data = await response.json();
      const sources = Array.isArray(data.sources) && data.sources.length
        ? '\n\nFontes consultadas:\n' + data.sources.map((source: { title: string; url: string }) => '- ' + source.title + ': ' + source.url).join('\n')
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
    <main className="detail-page">
      <header className="topbar">
        <Link href="/pre-live" className="back">Voltar</Link>
        <div className="brand">
          <h1>I.A. MATCH ODDS - ANÁLISE PRÉ COMPLETA</h1>
          <strong>BetLens</strong>
        </div>
        <div className="actions">
          <button className={activeTopMode === 'ia' ? 'active' : ''} onClick={() => setActiveTopMode('ia')}>
            Análise IA
          </button>
          <button className={activeTopMode === 'live' ? 'active live' : 'live'} onClick={() => setActiveTopMode('live')}>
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
            <img src={game.homeLogo} alt={game.home} />
            <h2>{game.home}</h2>
            <div className="open-odd"><span>ODDS DE ABERTURA</span><b>{game.oddHome}</b></div>
          </article>

          <aside className="score-card">
            <h3 className={game.status === 'LIVE' ? 'live-time' : ''}>{game.status === 'LIVE' ? game.minute || 'LIVE' : game.time}</h3>
            <p><span className="clock-dot">◷</span> {displayCountdown}</p>
            <div className="draw"><span>X</span><b>{game.oddDraw}</b></div>
          </aside>

          <article className="team-card away-card">
            <img src={game.awayLogo} alt={game.away} />
            <h2>{game.away}</h2>
            <div className="open-odd away"><b>{game.oddAway}</b></div>
          </article>
        </div>
      </section>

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
        {activeMarket === 'matchOdds' && activeTab === 'estatisticas' ? (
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
              .filter((team, index) => statScope === 'geral' || (statScope === 'casa' ? index === 0 : index === 1))
              .map((team) => (
              <section className={'mo-block ' + team.tone} key={team.name}>
                <h3>Geral {team.name}</h3>
                <div className="mo-grid general">
                  {team.general.map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <h3>1º Tempo</h3>
                <div className="mo-grid half">
                  {team.first.map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <h3>2º Tempo</h3>
                <div className="mo-grid half">
                  {team.second.map(([label, value]) => (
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
                    {team.goals.map(([range]) => <span key={range}>{range}</span>)}
                  </div>
                  <div>
                    <strong>Marcou</strong>
                    {team.goals.map(([range, marked]) => <b className="good" key={range + 'm'}>{marked}</b>)}
                  </div>
                  <div>
                    <strong>Sofreu</strong>
                    {team.goals.map(([range, , conceded]) => <b className="bad" key={range + 's'}>{conceded}</b>)}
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
                        {row.cells.map((cell) => <span key={cell.label + 'odd'}>{cell.odd.toFixed(2)}</span>)}
                        <strong>Odd Justa</strong>
                        {row.cells.map((cell) => <span key={cell.label + 'fair'}>{cell.fairOdd.toFixed(2)}</span>)}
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
                        {row.cells.map((cell) => (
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
                <div><span>Artilheiro monitorado</span><b>{selectedLineup.leaders.scorer.name}</b></div>
                <div><span>Líder em assistências</span><b>{selectedLineup.leaders.assister.name}</b></div>
                <div><span>Melhor defensor</span><b>{selectedLineup.leaders.defender.name}</b></div>
                <div><span>Goleiro provável</span><b>{selectedLineup.leaders.keeper.name}</b></div>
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
                {selectedLineup.rows.map((player) => (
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
                  {block.rows.map((row, index) => (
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
                {h2hData.rows.slice(0, 5).map((row, index) => (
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
              {h2hData.rows.map((row) => (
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
          </div>
        ) : activeMarket === 'matchOdds' && activeTab === 'classificacao' ? (
          <div className="standings-panel">
            <div className="standings-controls">
              {[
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
              <span><i className="libertadores" /> Libertadores</span>
              <span><i className="prelib" /> Eliminatórias</span>
              <span><i className="sula" /> Sul-Americana</span>
              <span><i className="rebaixamento" /> Rebaixamento</span>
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
                {standingsRows.map((row) => (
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
                  {block.rows.map(([label, marked, suffered]) => (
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
                    {goalsMarketStats.total.map((card) => (
                      <article className="goal-stat-card" key={card.title}>
                        <h4>{card.title}</h4>
                        {card.rows.map(([label, value]) => (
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
                    {goalsMarketStats.halves.map((card) => (
                      <article className="goal-stat-card" key={card.title}>
                        <h4>{card.title}</h4>
                        {card.rows.map(([label, value]) => (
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
                  {shotsMarketStats.map((card) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]) => {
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
                  {cornersMarketStats.map((card) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]) => {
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
                  {cardsMarketStats.map((card) => (
                    <article className="goal-stat-card" key={card.title}>
                      <h4>{card.title}</h4>
                      {card.rows.map(([label, value]) => {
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
              {(activeMarket === 'matchOdds' && activeTab === 'ia' ? matchOddsAi : game.insights).map((item) => (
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

        .teams .team-card img {
          align-self: end;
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
          .stats {
            grid-template-columns: 1fr;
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
