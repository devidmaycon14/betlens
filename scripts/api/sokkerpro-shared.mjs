const DEFAULT_BASE_URL = 'https://m2.sokkerpro.com';

export function fixtureIdFromInput(input) {
  const text = String(input || '').trim();
  if (!text) return '';

  const match = text.match(/fixture\/(\d+)/) || text.match(/^(\d+)$/);
  return match ? match[1] : '';
}

export function fixtureDadosUrl(input, baseUrl = process.env.BETLENS_SOKKERPRO_BASE_URL || DEFAULT_BASE_URL) {
  const fixtureId = fixtureIdFromInput(input);
  if (!fixtureId) {
    throw new Error('Informe uma URL SokkerPro ou fixture_id. Exemplo: https://m2.sokkerpro.com/fixture/19698215/dados');
  }

  return baseUrl.replace(/\/$/, '') + '/fixture/' + fixtureId + '/dados';
}

export function livescoresUrl(baseUrl = process.env.BETLENS_SOKKERPRO_BASE_URL || DEFAULT_BASE_URL) {
  return baseUrl.replace(/\/$/, '') + '/livescores';
}

export async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json,text/plain,*/*',
      'User-Agent': 'BetLens/1.0',
    },
  });
  const raw = await response.text();

  if (!response.ok) {
    throw new Error('SokkerPro respondeu ' + response.status + ' em ' + url + '\n' + raw.slice(0, 500));
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('SokkerPro nao retornou JSON valido em ' + url + '\n' + raw.slice(0, 500));
  }
}

export function pickFixtureRows(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.dados)) return payload.dados;
  if (payload && typeof payload === 'object') return [payload];
  return [];
}

export function collectFixtureIds(value, ids = new Set()) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectFixtureIds(item, ids));
    return ids;
  }

  if (!value || typeof value !== 'object') return ids;

  for (const [key, item] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase();
    if (
      ['fixture_id', 'fixtureid', 'fixture', 'id', 'event_id', 'eventid', 'match_id', 'matchid'].includes(normalizedKey) &&
      String(item || '').match(/^\d{5,}$/)
    ) {
      ids.add(String(item));
    }

    collectFixtureIds(item, ids);
  }

  return ids;
}

export function pickLivescoreRows(payload) {
  if (Array.isArray(payload)) return payload;
  for (const key of ['data', 'dados', 'livescores', 'fixtures', 'matches', 'games', 'events']) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
}

function numberOrNull(value) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function valueByPrefixes(dados, side, names) {
  for (const name of names) {
    const value = dados?.[side + name];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}

export function normalizeDadosRow(row) {
  const dados = row?.dados || row || {};
  const fixtureId = row?.fixture_id || row?.fixtureId || dados.fixture_id || '';
  const minute = numberOrNull(row?.min ?? row?.minute ?? dados.min);
  const minuteExtra = numberOrNull(row?.min1 ?? dados.min1);
  const minuteDisplay = minute !== null && minute > 0
    ? String(minute) + (minuteExtra !== null && minuteExtra > 0 ? '+' + minuteExtra : '') + "'"
    : '';

  const homeName = valueByPrefixes(dados, 'local', ['TeamName', 'Name']) || row?.home_name || row?.home || '';
  const awayName = valueByPrefixes(dados, 'visitor', ['TeamName', 'Name']) || row?.away_name || row?.away || '';

  const homePossession = numberOrNull(valueByPrefixes(dados, 'local', ['BallPossession']));
  const awayPossession = numberOrNull(valueByPrefixes(dados, 'visitor', ['BallPossession']));
  const homeCorners = numberOrNull(valueByPrefixes(dados, 'local', ['Corners']));
  const awayCorners = numberOrNull(valueByPrefixes(dados, 'visitor', ['Corners']));
  const homeShots = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsTotal', 'ShotsOnGoal', 'ShotsOffGoal']));
  const awayShots = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsTotal', 'ShotsOnGoal', 'ShotsOffGoal']));
  const homeShotsOnGoal = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsOnGoal']));
  const awayShotsOnGoal = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsOnGoal']));
  const homeShotsOffGoal = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsOffGoal']));
  const awayShotsOffGoal = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsOffGoal']));
  const homeShotsBlocked = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsBlocked']));
  const awayShotsBlocked = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsBlocked']));
  const homeShotsInsideBox = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsInsideBox']));
  const awayShotsInsideBox = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsInsideBox']));
  const homeShotsOutsideBox = numberOrNull(valueByPrefixes(dados, 'local', ['ShotsOutsideBox']));
  const awayShotsOutsideBox = numberOrNull(valueByPrefixes(dados, 'visitor', ['ShotsOutsideBox']));
  const homeDangerous = numberOrNull(valueByPrefixes(dados, 'local', ['AttacksDangerousAttacks']));
  const awayDangerous = numberOrNull(valueByPrefixes(dados, 'visitor', ['AttacksDangerousAttacks']));
  const homeAttacks = numberOrNull(valueByPrefixes(dados, 'local', ['AttacksAttacks']));
  const awayAttacks = numberOrNull(valueByPrefixes(dados, 'visitor', ['AttacksAttacks']));
  const homePassAccuracy = numberOrNull(valueByPrefixes(dados, 'local', ['PassesPercentage']));
  const awayPassAccuracy = numberOrNull(valueByPrefixes(dados, 'visitor', ['PassesPercentage']));
  const homeBallSafe = numberOrNull(valueByPrefixes(dados, 'local', ['BallSafe']));
  const awayBallSafe = numberOrNull(valueByPrefixes(dados, 'visitor', ['BallSafe']));
  const homeGoalAttempts = numberOrNull(valueByPrefixes(dados, 'local', ['GoalAttempts']));
  const awayGoalAttempts = numberOrNull(valueByPrefixes(dados, 'visitor', ['GoalAttempts']));
  const homeSaves = numberOrNull(valueByPrefixes(dados, 'local', ['Saves']));
  const awaySaves = numberOrNull(valueByPrefixes(dados, 'visitor', ['Saves']));
  const homeFouls = numberOrNull(valueByPrefixes(dados, 'local', ['Fouls']));
  const awayFouls = numberOrNull(valueByPrefixes(dados, 'visitor', ['Fouls']));
  const homeYellowCards = numberOrNull(valueByPrefixes(dados, 'local', ['YellowCards']));
  const awayYellowCards = numberOrNull(valueByPrefixes(dados, 'visitor', ['YellowCards']));
  const homeRedCards = numberOrNull(valueByPrefixes(dados, 'local', ['RedCards']));
  const awayRedCards = numberOrNull(valueByPrefixes(dados, 'visitor', ['RedCards']));
  const homeThrowIns = numberOrNull(valueByPrefixes(dados, 'local', ['ThrowIn']));
  const awayThrowIns = numberOrNull(valueByPrefixes(dados, 'visitor', ['ThrowIn']));
  const homeGoalKicks = numberOrNull(valueByPrefixes(dados, 'local', ['GoalKicks', 'GoalKick']));
  const awayGoalKicks = numberOrNull(valueByPrefixes(dados, 'visitor', ['GoalKicks', 'GoalKick']));
  const homeTackles = numberOrNull(valueByPrefixes(dados, 'local', ['Tackles']));
  const awayTackles = numberOrNull(valueByPrefixes(dados, 'visitor', ['Tackles']));
  const homeXg = numberOrNull(valueByPrefixes(dados, 'local', ['Xg']));
  const awayXg = numberOrNull(valueByPrefixes(dados, 'visitor', ['Xg']));
  const liveActivity = [
    homeCorners,
    awayCorners,
    homeShots,
    awayShots,
    homeDangerous,
    awayDangerous,
    homeAttacks,
    awayAttacks,
  ].some((value) => Number(value || 0) > 0);
  const isLive = Boolean((minute !== null && minute > 0) || liveActivity);

  return {
    fixtureId,
    minute,
    minuteExtra,
    minuteDisplay,
    isLive,
    homeName: String(homeName || '').replace(/_/g, ' ').trim(),
    awayName: String(awayName || '').replace(/_/g, ' ').trim(),
    homePossession,
    awayPossession,
    homeCorners,
    awayCorners,
    totalCorners: homeCorners !== null || awayCorners !== null ? Number(homeCorners || 0) + Number(awayCorners || 0) : null,
    homeShots,
    awayShots,
    homeShotsOnGoal,
    awayShotsOnGoal,
    homeShotsOffGoal,
    awayShotsOffGoal,
    homeShotsBlocked,
    awayShotsBlocked,
    homeShotsInsideBox,
    awayShotsInsideBox,
    homeShotsOutsideBox,
    awayShotsOutsideBox,
    homeDangerous,
    awayDangerous,
    homeAttacks,
    awayAttacks,
    homePassAccuracy,
    awayPassAccuracy,
    homeBallSafe,
    awayBallSafe,
    homeGoalAttempts,
    awayGoalAttempts,
    homeSaves,
    awaySaves,
    homeFouls,
    awayFouls,
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards,
    homeThrowIns,
    awayThrowIns,
    homeGoalKicks,
    awayGoalKicks,
    homeTackles,
    awayTackles,
    homeXg,
    awayXg,
    raw: row,
  };
}

export function latestDados(rows) {
  const normalized = rows.map(normalizeDadosRow).filter((row) => row.fixtureId || row.homeName || row.awayName);
  return normalized.at(-1) || null;
}

export function sokkerSummary(row) {
  if (!row) return '';

  return [
    'SokkerPro',
    row.isLive ? 'Status: Ao vivo ' + (row.minuteDisplay || 'LIVE') : '',
    row.homeName && row.awayName ? row.homeName + ' x ' + row.awayName : '',
    'Posse: ' + nullText(row.homePossession) + ' x ' + nullText(row.awayPossession),
    'Escanteios: ' + nullText(row.homeCorners) + ' x ' + nullText(row.awayCorners),
    'Finalizacoes: ' + nullText(row.homeShots) + ' x ' + nullText(row.awayShots),
    'Chutes no gol: ' + nullText(row.homeShotsOnGoal) + ' x ' + nullText(row.awayShotsOnGoal),
    'Chutes fora: ' + nullText(row.homeShotsOffGoal) + ' x ' + nullText(row.awayShotsOffGoal),
    'Chutes bloqueados: ' + nullText(row.homeShotsBlocked) + ' x ' + nullText(row.awayShotsBlocked),
    'Chutes dentro da area: ' + nullText(row.homeShotsInsideBox) + ' x ' + nullText(row.awayShotsInsideBox),
    'Chutes fora da area: ' + nullText(row.homeShotsOutsideBox) + ' x ' + nullText(row.awayShotsOutsideBox),
    'Ataques perigosos: ' + nullText(row.homeDangerous) + ' x ' + nullText(row.awayDangerous),
    'Ataques: ' + nullText(row.homeAttacks) + ' x ' + nullText(row.awayAttacks),
    'Precisao passes: ' + nullText(row.homePassAccuracy) + ' x ' + nullText(row.awayPassAccuracy),
    'Bola segura: ' + nullText(row.homeBallSafe) + ' x ' + nullText(row.awayBallSafe),
    'Tentativas de gol: ' + nullText(row.homeGoalAttempts) + ' x ' + nullText(row.awayGoalAttempts),
    'Defesas do goleiro: ' + nullText(row.homeSaves) + ' x ' + nullText(row.awaySaves),
    'Laterais: ' + nullText(row.homeThrowIns) + ' x ' + nullText(row.awayThrowIns),
    'Tiros de meta: ' + nullText(row.homeGoalKicks) + ' x ' + nullText(row.awayGoalKicks),
    'Desarmes: ' + nullText(row.homeTackles) + ' x ' + nullText(row.awayTackles),
    'Faltas: ' + nullText(row.homeFouls) + ' x ' + nullText(row.awayFouls),
    'Cartoes amarelos: ' + nullText(row.homeYellowCards) + ' x ' + nullText(row.awayYellowCards),
    'Cartoes vermelhos: ' + nullText(row.homeRedCards) + ' x ' + nullText(row.awayRedCards),
    'xG: ' + nullText(row.homeXg) + ' x ' + nullText(row.awayXg),
  ].filter(Boolean).join('\n');
}

function nullText(value) {
  return value === null || value === undefined ? '-' : String(value);
}
