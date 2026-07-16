import PocketBase from 'pocketbase';

export const pbUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
export const pbEmail = process.env.POCKETBASE_ADMIN_EMAIL;
export const pbPassword = process.env.POCKETBASE_ADMIN_PASSWORD;
export const apiUrl = process.env.BETLENS_PROVIDER_API_URL;
export const apiToken = process.env.BETLENS_PROVIDER_API_TOKEN;
export const apiListPath = process.env.BETLENS_PROVIDER_LIST_PATH || '';

export function providerAuthHeaders(token = apiToken, mode = process.env.BETLENS_PROVIDER_AUTH_MODE || 'token') {
  const headers = {};
  const normalizedMode = String(mode || 'token').toLowerCase();

  if (!token) return headers;

  if (normalizedMode === 'raw') {
    headers.Authorization = token;
  } else if (normalizedMode === 'bearer') {
    headers.Authorization = token.startsWith('Bearer ') ? token : 'Bearer ' + token;
  } else if (normalizedMode === 'x-api-key') {
    headers['X-API-Key'] = token;
  } else if (normalizedMode === 'token') {
    headers.Authorization = token.startsWith('Token ') ? token : 'Token ' + token;
  } else {
    headers.Authorization = token;
  }

  return headers;
}

export function requiredEnv() {
  if (!pbEmail || !pbPassword) {
    throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD.');
  }

  if (!apiUrl) {
    throw new Error('Preencha BETLENS_PROVIDER_API_URL com a URL da sua API.');
  }
}

export async function fetchProviderJson() {
  requiredEnv();

  const headers = providerAuthHeaders();

  const response = await fetch(apiUrl, { headers });
  const contentType = response.headers.get('content-type') || '';
  const raw = await response.text();

  if (!response.ok) {
    throw new Error('API respondeu ' + response.status + ' ' + response.statusText + '\nConteudo: ' + raw.slice(0, 300));
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      'A URL configurada nao retornou JSON. Ela retornou: ' +
      (contentType || 'content-type vazio') +
      '\nInicio da resposta:\n' +
      raw.slice(0, 500)
    );
  }
}

export async function authPocketBase() {
  if (!pbEmail || !pbPassword) {
    throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD para salvar no PocketBase.');
  }

  const pb = new PocketBase(pbUrl);
  const superusers = pb.collection('_superusers');

  try {
    if (superusers?.authWithPassword) {
      await superusers.authWithPassword(pbEmail, pbPassword);
    } else {
      await pb.admins.authWithPassword(pbEmail, pbPassword);
    }
  } catch (error) {
    throw new Error(
      'Falha no login do PocketBase em ' + pbUrl + '. Confira POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD.\n' +
      String(error?.message || error)
    );
  }

  return pb;
}

export function byPath(source, path) {
  if (!path) return source;
  return path.split('.').filter(Boolean).reduce((current, key) => {
    if (current == null) return undefined;
    return current[key];
  }, source);
}

function arraysInside(value, result = []) {
  if (Array.isArray(value)) {
    result.push(value);
    value.forEach((item) => arraysInside(item, result));
    return result;
  }

  if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => arraysInside(item, result));
  }

  return result;
}

export function pickEvents(payload) {
  const explicit = byPath(payload, apiListPath);
  if (Array.isArray(explicit)) return explicit;
  if (Array.isArray(payload)) return payload;

  for (const key of ['dados', 'events', 'matches', 'fixtures', 'games', 'data', 'results', 'items']) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }

  const arrays = arraysInside(payload).sort((a, b) => b.length - a.length);
  return arrays[0] || [];
}

function firstValue(source, paths) {
  for (const path of paths) {
    const value = byPath(source, path);
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }

  return '';
}

export function parseNumber(value) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseDate(value) {
  if (!value) return '';
  if (typeof value === 'number') {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    return new Date(excelEpoch.getTime() + value * 86400000).toISOString();
  }

  const text = String(value).trim();
  const br = text.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (br) {
    return localDateTimeToUtc(br[3] + '-' + br[2] + '-' + br[1], (br[4] || '00') + ':' + (br[5] || '00'));
  }

  const iso = new Date(text);
  if (!Number.isNaN(iso.getTime())) return iso.toISOString();

  return '';
}

function localDateTimeToUtc(date, time) {
  const sourceTz = process.env.BETLENS_PROVIDER_TIMEZONE || 'America/Sao_Paulo';
  const offset = sourceTz === 'America/Sao_Paulo' ? '-03:00' : 'Z';
  const safeTime = String(time || '00:00').replace(/Z$/, '');
  const withSeconds = safeTime.split(':').length === 2 ? safeTime + ':00' : safeTime;
  const parsed = new Date(date + 'T' + withSeconds + offset);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

export function matchKey(date, home, away) {
  return [date.slice(0, 10), home, away]
    .join('|')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');
}

export function normalizeEvent(event) {
  const home = String(firstValue(event, [
    'home_name', 'homeName', 'Home', 'home.name', 'home_team', 'HomeTeam', 'homeTeam.name', 'teams.home.name', 'mandante', 'casa'
  ])).trim();
  const away = String(firstValue(event, [
    'away_name', 'awayName', 'Away', 'away.name', 'away_team', 'AwayTeam', 'awayTeam.name', 'teams.away.name', 'visitante', 'fora'
  ])).trim();
  const rawDate = firstValue(event, [
    'match_date', 'date', 'Date', 'datetime', 'startTime', 'start_time', 'kickoff', 'fixture.date', 'eventDate', 'data'
  ]);
  const rawTime = firstValue(event, ['time', 'Time', 'hora', 'Hour']);
  const matchDate = parseDate([rawDate, rawTime].filter(Boolean).join(' '));
  const league = String(firstValue(event, [
    'league_key', 'league', 'League', 'competition', 'competition.name', 'tournament.name', 'liga', 'campeonato'
  ])).trim();
  const status = String(firstValue(event, ['status', 'state', 'fixture.status.short', 'situacao'])).trim();

  return {
    match_key: matchKey(matchDate, home, away),
    match_date: matchDate,
    home_name: home,
    away_name: away,
    league_key: league,
    status,
    match_odds_signal: String(firstValue(event, ['match_odds_signal', 'matchOddsSignal', 'signals.matchOdds', 'sinal_match_odds'])).trim(),
    corners_signal: String(firstValue(event, ['corners_signal', 'cornersSignal', 'signals.corners', 'sinal_escanteios'])).trim(),
    ht_signal: String(firstValue(event, ['ht_signal', 'htSignal', 'signals.ht', 'sinal_ht'])).trim(),
    goals_signal: String(firstValue(event, ['goals_signal', 'goalsSignal', 'signals.goals', 'sinal_gols'])).trim(),
    goleada_signal: String(firstValue(event, ['goleada_signal', 'goleadaSignal', 'signals.goleada', 'sinal_goleada'])).trim(),
    general_diagnosis: String(firstValue(event, ['general_diagnosis', 'diagnosis', 'diagnostico', 'analysis', 'analise'])).trim(),
    opening_home: parseNumber(firstValue(event, ['opening_home', 'oddHome', 'Odd_H_FT', 'Odd_H', 'OddHome', 'Home_Odd', 'odds.home', 'odds.1', 'homeOdd'])),
    opening_draw: parseNumber(firstValue(event, ['opening_draw', 'oddDraw', 'Odd_D_FT', 'Odd_D', 'OddDraw', 'Draw_Odd', 'odds.draw', 'odds.x', 'drawOdd'])),
    opening_away: parseNumber(firstValue(event, ['opening_away', 'oddAway', 'Odd_A_FT', 'Odd_A', 'OddAway', 'Away_Odd', 'odds.away', 'odds.2', 'awayOdd'])),
    opening_over15: parseNumber(firstValue(event, ['opening_over15', 'Odd_Over15_FT', 'odds.over15', 'over15Odd'])),
    opening_over25: parseNumber(firstValue(event, ['opening_over25', 'Odd_Over25_FT', 'odds.over25', 'over25Odd'])),
    opening_btts: parseNumber(firstValue(event, ['opening_btts', 'Odd_BTTS_Yes', 'odds.btts', 'bttsOdd'])),
  };
}

export function cleanRecord(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== ''));
}

export function isComplete(record) {
  return Boolean(record.match_date && record.home_name && record.away_name && record.match_key);
}
