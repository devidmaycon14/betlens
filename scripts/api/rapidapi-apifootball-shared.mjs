
export const RAPIDAPI_APIFOOTBALL_HOST = process.env.RAPIDAPI_APIFOOTBALL_HOST || 'apifootball3.p.rapidapi.com';
export const RAPIDAPI_APIFOOTBALL_BASE_URL = (process.env.RAPIDAPI_APIFOOTBALL_BASE_URL || ('https://' + RAPIDAPI_APIFOOTBALL_HOST)).replace(/\/+$/, '');

export function requireRapidApiKey() {
  const key = process.env.RAPIDAPI_KEY || process.env.X_RAPIDAPI_KEY || process.env.BETLENS_RAPIDAPI_KEY || '';
  if (!key) throw new Error('Preencha RAPIDAPI_KEY com sua chave do RapidAPI.');
  return key;
}

export function todaySaoPaulo(offsetDays = 0) {
  const now = new Date();
  const sp = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  sp.setDate(sp.getDate() + offsetDays);
  return sp.toISOString().slice(0, 10);
}

export async function fetchApiFootball(params = {}) {
  const key = requireRapidApiKey();
  const url = new URL(RAPIDAPI_APIFOOTBALL_BASE_URL + '/');
  for (const [paramKey, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(paramKey, String(value));
    }
  }

  const response = await fetch(url, {
    headers: {
      'x-rapidapi-key': key,
      'x-rapidapi-host': RAPIDAPI_APIFOOTBALL_HOST,
      'accept': 'application/json,text/plain,*/*',
    },
  });

  const raw = await response.text();
  let json = null;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error('API-Football/RapidAPI nao retornou JSON. Status ' + response.status + '\n' + raw.slice(0, 700));
  }

  if (!response.ok) {
    throw new Error('API-Football/RapidAPI respondeu ' + response.status + '\n' + JSON.stringify(json, null, 2).slice(0, 1200));
  }

  return json;
}

export function normalizeEvent(item) {
  const homeGoals = Number(item.match_hometeam_score ?? item.match_home_score ?? item.home_score ?? 0);
  const awayGoals = Number(item.match_awayteam_score ?? item.match_away_score ?? item.away_score ?? 0);
  const date = item.match_date || item.date || '';
  const time = item.match_time || item.time || '00:00';

  return {
    provider: 'rapidapi-apifootball',
    provider_id: String(item.match_id || item.event_key || item.id || ''),
    match_key: item.match_id ? 'apifootball-' + item.match_id : '',
    match_date: date ? (date + 'T' + time + ':00.000Z') : '',
    country: item.country_name || item.country || '',
    league_id: item.league_id || '',
    league_name: item.league_name || item.league || '',
    season: item.league_season || item.season || '',
    round: item.league_round || item.match_round || '',
    status: item.match_status || item.status || '',
    minute: item.match_status || '',
    home_name: item.match_hometeam_name || item.home_name || item.homeTeam || '',
    away_name: item.match_awayteam_name || item.away_name || item.awayTeam || '',
    home_score: Number.isFinite(homeGoals) ? homeGoals : 0,
    away_score: Number.isFinite(awayGoals) ? awayGoals : 0,
    ht_home_score: Number(item.match_hometeam_halftime_score ?? 0),
    ht_away_score: Number(item.match_awayteam_halftime_score ?? 0),
    home_logo: item.team_home_badge || item.match_hometeam_logo || '',
    away_logo: item.team_away_badge || item.match_awayteam_logo || '',
    raw_keys: Object.keys(item),
  };
}

export function summarizeArray(value, limit = 3) {
  const arr = Array.isArray(value) ? value : [];
  return {
    count: arr.length,
    sample: arr.slice(0, limit),
  };
}
