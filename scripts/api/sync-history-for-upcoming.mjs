import { authPocketBase, pickEvents, providerAuthHeaders } from './shared.mjs';

function escapeFilter(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return '';
}

function num(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function txt(row, keys) {
  return String(getValue(row, Array.isArray(keys) ? keys : [keys]) ?? '').trim();
}

function saoPauloLocalToUtc(date, time) {
  const safeTime = String(time || '00:00').replace(/Z$/, '');
  const withSeconds = safeTime.split(':').length === 2 ? safeTime + ':00' : safeTime;
  const parsed = new Date(date + 'T' + withSeconds + '-03:00');
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function parseDateTime(row) {
  const date = txt(row, ['Date', 'date', 'Data', 'match_date']);
  const time = txt(row, ['Time', 'time', 'Hora']) || '00:00';
  if (!date) return '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return saoPauloLocalToUtc(date, time);

  const br = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return saoPauloLocalToUtc(br[3] + '-' + br[2] + '-' + br[1], time);

  const parsed = new Date(date + ' ' + time);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function buildMatchKey(row) {
  const id = txt(row, ['ID', 'Id', 'id']);
  if (id) return 'bet365-' + normalizeText(id);

  return [
    'bet365',
    txt(row, ['Date', 'date', 'Data']),
    txt(row, ['Time', 'time', 'Hora']),
    normalizeText(txt(row, ['Home', 'home_name', 'Mandante'])),
    normalizeText(txt(row, ['Away', 'away_name', 'Visitante'])),
  ].join('|');
}

function result(homeGoals, awayGoals) {
  if (homeGoals > awayGoals) return 'HOME';
  if (awayGoals > homeGoals) return 'AWAY';
  return 'DRAW';
}

function firstGoal(row) {
  const homeMinutes = txt(row, ['Goals_Min_H', 'Goals_Min_Home']).match(/\d+/g)?.map(Number) || [];
  const awayMinutes = txt(row, ['Goals_Min_A', 'Goals_Min_Away']).match(/\d+/g)?.map(Number) || [];
  const all = [
    ...homeMinutes.map((minute) => ({ minute, team: 'home' })),
    ...awayMinutes.map((minute) => ({ minute, team: 'away' })),
  ].sort((a, b) => a.minute - b.minute);

  return all[0] || { minute: 0, team: '' };
}

function correctScoreEntries(row) {
  return Object.keys(row)
    .filter((key) => key.startsWith('Odd_CS_'))
    .map((key) => ({ score: key.replace('Odd_CS_', ''), odd: num(row[key], 0) }))
    .filter((entry) => entry.score && entry.odd > 0);
}

async function firstByFilter(pb, collection, filter) {
  try {
    return await pb.collection(collection).getFirstListItem(filter);
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
}

async function upsert(pb, collection, filter, data) {
  const existing = await firstByFilter(pb, collection, filter);
  if (existing) {
    await pb.collection(collection).update(existing.id, data);
    return 'updated';
  }

  await pb.collection(collection).create(data);
  return 'created';
}

async function fetchJson(url) {
  const token = process.env.BETLENS_PROVIDER_API_TOKEN;
  if (!token) throw new Error('Preencha BETLENS_PROVIDER_API_TOKEN.');

  const response = await fetch(url, { headers: providerAuthHeaders(token) });
  const raw = await response.text();

  if (!response.ok) {
    throw new Error('API respondeu ' + response.status + ' em ' + url + '\n' + raw.slice(0, 500));
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('API nao retornou JSON em ' + url + '\n' + raw.slice(0, 500));
  }
}

async function importHistoricalRow(pb, row, counters) {
  const date = parseDateTime(row);
  const home = txt(row, ['Home', 'home_name', 'Mandante']);
  const away = txt(row, ['Away', 'away_name', 'Visitante']);
  const homeGoals = num(getValue(row, ['Goals_H_FT', 'home_goals', 'Home_Goals_FT']), NaN);
  const awayGoals = num(getValue(row, ['Goals_A_FT', 'away_goals', 'Away_Goals_FT']), NaN);

  if (!date || !home || !away || !Number.isFinite(homeGoals) || !Number.isFinite(awayGoals)) {
    counters.ignored += 1;
    return;
  }

  const key = buildMatchKey(row);
  const escapedKey = escapeFilter(key);
  const first = firstGoal(row);

  const matchStatus = await upsert(pb, 'matches', 'match_key = "' + escapedKey + '"', {
    match_key: key,
    match_date: date,
    home_name: home,
    away_name: away,
    league_key: txt(row, ['League', 'league', 'Div', 'Country']),
    status: 'FINISHED',
    home_goals: homeGoals,
    away_goals: awayGoals,
    ht_home_goals: num(getValue(row, ['Goals_H_HT', 'HT_Goals_H']), 0),
    ht_away_goals: num(getValue(row, ['Goals_A_HT', 'HT_Goals_A']), 0),
    result: result(homeGoals, awayGoals),
  });

  if (matchStatus === 'created') {
    counters.matchesCreated += 1;
  } else {
    counters.matchesUpdated += 1;
  }

  const statsStatus = await upsert(pb, 'match_stats', 'match_key = "' + escapedKey + '"', {
    match_key: key,
    home_xg: num(getValue(row, ['xG_H_FT', 'home_xg']), 0),
    away_xg: num(getValue(row, ['xG_A_FT', 'away_xg']), 0),
    home_possession: num(getValue(row, ['Possession_H_FT', 'home_possession']), 0),
    away_possession: num(getValue(row, ['Possession_A_FT', 'away_possession']), 0),
    home_corners: num(getValue(row, ['Corners_H_FT', 'home_corners']), 0),
    away_corners: num(getValue(row, ['Corners_A_FT', 'away_corners']), 0),
    total_corners: num(getValue(row, ['Corners_H_FT', 'home_corners']), 0) + num(getValue(row, ['Corners_A_FT', 'away_corners']), 0),
    btts: homeGoals > 0 && awayGoals > 0,
    first_goal_time: first.minute,
    first_goal_team: first.team,
  });

  if (statsStatus === 'created') {
    counters.statsCreated += 1;
  } else {
    counters.statsUpdated += 1;
  }

  const oddsStatus = await upsert(pb, 'odds', 'match_key = "' + escapedKey + '" && market = "bet365_pre_match"', {
    match_key: key,
    market: 'bet365_pre_match',
    odd_home: num(getValue(row, ['Odd_H_FT']), 0),
    odd_draw: num(getValue(row, ['Odd_D_FT']), 0),
    odd_away: num(getValue(row, ['Odd_A_FT']), 0),
    odd_over15: num(getValue(row, ['Odd_Over15_FT']), 0),
    odd_over25: num(getValue(row, ['Odd_Over25_FT']), 0),
  });

  if (oddsStatus === 'created') {
    counters.oddsCreated += 1;
  } else {
    counters.oddsUpdated += 1;
  }

  for (const entry of correctScoreEntries(row)) {
    await upsert(
      pb,
      'correct_score_odds',
      'match_key = "' + escapedKey + '" && score = "' + escapeFilter(entry.score) + '" && source = "bet365"',
      { match_key: key, score: entry.score, odd: entry.odd, source: 'bet365' },
    );
    counters.correctScores += 1;
  }
}

function yearNowSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date());
}

const baseUrl = (process.env.BETLENS_PROVIDER_BASE_URL || 'https://apicomunidade.futpythontrader.com').replace(/\/$/, '');
const fonte = process.env.BETLENS_PROVIDER_SOURCE || 'bet365';
const historyUrlTemplate = process.env.BETLENS_PROVIDER_HISTORY_URL || (baseUrl + '/api/dados/{source}/?league={league}&season={season}');
const seasons = String(process.env.BETLENS_PROVIDER_HISTORY_SEASONS || yearNowSaoPaulo())
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);
const importLimit = Number(process.env.BETLENS_PROVIDER_HISTORY_LIMIT || 2000);

const leagueAliases = new Map([
  ['ARGENTINA PRIMERA DIVISION', 'ARGENTINA 1'],
  ['ARGENTINA PRIMERA DIVISI N', 'ARGENTINA 1'],
  ['ARGENTINA 1', 'ARGENTINA 1'],
  ['COLOMBIA CATEGORIA PRIMERA A', 'COLOMBIA 1'],
  ['COLOMBIA 1', 'COLOMBIA 1'],
  ['ITALY 3', 'ITALY 3'],
  ['ITALIA 3', 'ITALY 3'],
  ['BRAZIL SERIE A', 'BRAZIL 1'],
  ['BRAZIL 1', 'BRAZIL 1'],
  ['BRASIL SERIE A', 'BRAZIL 1'],
  ['BRAZIL SERIE B', 'BRAZIL 2'],
  ['BRAZIL 2', 'BRAZIL 2'],
  ['BRASIL SERIE B', 'BRAZIL 2'],
  ['ENGLAND PREMIER LEAGUE', 'ENGLAND 1'],
  ['PREMIER LEAGUE', 'ENGLAND 1'],
  ['ENGLAND 1', 'ENGLAND 1'],
  ['SPAIN LA LIGA', 'SPAIN 1'],
  ['LA LIGA', 'SPAIN 1'],
  ['SPAIN 1', 'SPAIN 1'],
  ['GERMANY BUNDESLIGA', 'GERMANY 1'],
  ['BUNDESLIGA', 'GERMANY 1'],
  ['GERMANY 1', 'GERMANY 1'],
  ['FRANCE LIGUE 1', 'FRANCE 1'],
  ['LIGUE 1', 'FRANCE 1'],
  ['FRANCE 1', 'FRANCE 1'],
  ['PORTUGAL PRIMEIRA LIGA', 'PORTUGAL 1'],
  ['PRIMEIRA LIGA', 'PORTUGAL 1'],
  ['PORTUGAL 1', 'PORTUGAL 1'],
]);

function normalizeLeagueForApi(value) {
  const raw = String(value || '').trim();
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-zA-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  return leagueAliases.get(normalized) || normalized;
}

function applyTemplate(template, params) {
  return template
    .replaceAll('{source}', encodeURIComponent(params.source || ''))
    .replaceAll('{fonte}', encodeURIComponent(params.source || ''))
    .replaceAll('{league}', encodeURIComponent(params.league || ''))
    .replaceAll('{liga}', encodeURIComponent(params.league || ''))
    .replaceAll('{season}', encodeURIComponent(params.season || ''))
    .replaceAll('{temporada}', encodeURIComponent(params.season || ''));
}

const pb = await authPocketBase();
const futureMatches = await pb.collection('future_matches').getFullList({ sort: 'match_date', perPage: 500 });
const leagues = Array.from(new Set(
  futureMatches
    .map((match) => normalizeLeagueForApi(match.league_key || match.league))
    .filter(Boolean)
)).sort();

if (!leagues.length) {
  console.log('Nenhuma liga encontrada em future_matches para buscar historico.');
  process.exit(0);
}

const counters = {
  matchesCreated: 0,
  matchesUpdated: 0,
  statsCreated: 0,
  statsUpdated: 0,
  oddsCreated: 0,
  oddsUpdated: 0,
  correctScores: 0,
  ignored: 0,
  read: 0,
};

for (const league of leagues) {
  for (const season of seasons) {
    const url = applyTemplate(historyUrlTemplate, { source: fonte, league, season });

    let payload;
    try {
      payload = await fetchJson(url);
    } catch (error) {
      console.log(league + ' / ' + season + ': pulado - ' + String(error.message || error).split('\n')[0]);
      continue;
    }

    const rows = pickEvents(payload).slice(0, importLimit);
    counters.read += rows.length;

    let imported = 0;
    for (const row of rows) {
      await importHistoricalRow(pb, row, counters);
      imported += 1;
    }

    console.log(league + ' / ' + season + ': lidos ' + rows.length + ' | processados ' + imported);
  }
}

console.log('Historico da API sincronizado para estatisticas.');
console.log('Ligas:', leagues.join(', '));
console.log('Temporadas:', seasons.join(', '));
console.log('Lidos:', counters.read);
console.log('Matches criados/atualizados:', counters.matchesCreated + '/' + counters.matchesUpdated);
console.log('Stats criadas/atualizadas:', counters.statsCreated + '/' + counters.statsUpdated);
console.log('Odds criadas/atualizadas:', counters.oddsCreated + '/' + counters.oddsUpdated);
console.log('Placares corretos:', counters.correctScores);
console.log('Ignorados/incompletos:', counters.ignored);
