
export const FOTMOB_BASE_URL = (process.env.FOTMOB_BASE_URL || 'https://www.fotmob.com/api').replace(/\/+$/, '');

export function todaySaoPaulo(offsetDays = 0) {
  const now = new Date();
  const sp = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  sp.setDate(sp.getDate() + offsetDays);
  return sp.toISOString().slice(0, 10);
}

export function fotmobDate(dateText) {
  return String(dateText || '').replace(/-/g, '');
}

export async function fetchFotmob(pathname, params = {}) {
  const url = new URL(FOTMOB_BASE_URL + pathname);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url, {
    headers: {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'cache-control': 'no-cache',
      'pragma': 'no-cache',
      'referer': 'https://www.fotmob.com/',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'x-mas': process.env.FOTMOB_X_MAS || '',
    },
  });

  const raw = await response.text();
  let json = null;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error('FotMob nao retornou JSON. Status ' + response.status + '\n' + raw.slice(0, 500));
  }

  if (!response.ok) {
    throw new Error('FotMob respondeu ' + response.status + '\n' + JSON.stringify(json, null, 2).slice(0, 1000));
  }

  return json;
}

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function scoreText(match) {
  const home = match?.home?.score ?? match?.status?.scoreStr?.split('-')?.[0];
  const away = match?.away?.score ?? match?.status?.scoreStr?.split('-')?.[1];
  return {
    home_score: number(home, 0),
    away_score: number(away, 0),
  };
}

export function normalizeMatch(match, league = {}) {
  const status = match?.status || {};
  const time = match?.time || status?.utcTime || '';
  const score = scoreText(match);

  return {
    provider: 'fotmob',
    provider_id: String(match.id || match.matchId || ''),
    match_key: match.id || match.matchId ? 'fotmob-' + (match.id || match.matchId) : '',
    match_date: time ? new Date(time).toISOString() : '',
    home_name: match?.home?.name || '',
    away_name: match?.away?.name || '',
    home_id: match?.home?.id || null,
    away_id: match?.away?.id || null,
    league_name: league.name || league.localizedName || '',
    league_id: league.primaryId || league.id || null,
    country: league.ccode || '',
    status: status.reason?.short || status.reason?.long || status.finished ? 'FINISHED' : status.started ? 'LIVE' : 'SCHEDULED',
    home_score: score.home_score,
    away_score: score.away_score,
    has_odds: Boolean(match.hasOdds),
  };
}

export function flattenMatchesByDate(json) {
  const leagues = Array.isArray(json.leagues) ? json.leagues : [];
  const rows = [];
  for (const league of leagues) {
    const matches = Array.isArray(league.matches) ? league.matches : [];
    for (const match of matches) rows.push(normalizeMatch(match, league));
  }
  return rows;
}

export function summarizeDetails(details) {
  const general = details.general || {};
  const content = details.content || {};
  const statsGroups = content.stats?.stats || [];
  const shots = content.shotmap?.shots || [];
  const lineups = content.lineup?.lineup || content.lineup || {};
  const h2h = content.h2h || content.headToHead || {};

  return {
    match_id: general.matchId || '',
    league: general.leagueName || '',
    round: general.leagueRoundName || general.matchRound || '',
    home: general.homeTeam?.name || '',
    away: general.awayTeam?.name || '',
    match_time_utc: general.matchTimeUTC || '',
    stats_groups: Array.isArray(statsGroups) ? statsGroups.length : 0,
    shots: Array.isArray(shots) ? shots.length : 0,
    has_lineups: Boolean(lineups && Object.keys(lineups).length),
    has_h2h: Boolean(h2h && Object.keys(h2h).length),
    sample_stats: Array.isArray(statsGroups) ? statsGroups.slice(0, 3) : [],
    sample_shots: Array.isArray(shots) ? shots.slice(0, 5) : [],
  };
}
