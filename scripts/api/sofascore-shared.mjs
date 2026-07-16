
export const SOFASCORE_BASE_URL = (process.env.SOFASCORE_BASE_URL || 'https://www.sofascore.com/api/v1').replace(/\/+$/, '');

export function todaySaoPaulo(offsetDays = 0) {
  const now = new Date();
  const sp = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  sp.setDate(sp.getDate() + offsetDays);
  return sp.toISOString().slice(0, 10);
}

export async function fetchSofascore(pathname) {
  const url = SOFASCORE_BASE_URL + pathname;
  const response = await fetch(url, {
    headers: {
      'accept': 'application/json, text/plain, */*',
      'accept-language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'cache-control': 'no-cache',
      'pragma': 'no-cache',
      'referer': 'https://www.sofascore.com/pt/',
      'origin': 'https://www.sofascore.com',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
  });

  const raw = await response.text();
  let json = null;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error('Sofascore nao retornou JSON. Status ' + response.status + '\n' + raw.slice(0, 500));
  }

  if (!response.ok) {
    throw new Error('Sofascore respondeu ' + response.status + '\n' + JSON.stringify(json, null, 2).slice(0, 1000));
  }

  return json;
}

function scoreValue(score) {
  return Number(score?.current ?? score?.display ?? score?.normaltime ?? 0);
}

export function normalizeEvent(event) {
  const uniqueTournament = event.tournament?.uniqueTournament || {};
  const category = event.tournament?.category || uniqueTournament.category || {};
  const start = event.startTimestamp ? new Date(Number(event.startTimestamp) * 1000).toISOString() : '';

  return {
    provider: 'sofascore',
    provider_id: String(event.id || ''),
    match_key: event.id ? 'sofascore-' + event.id : '',
    match_date: start,
    home_name: event.homeTeam?.name || event.homeTeam?.shortName || '',
    away_name: event.awayTeam?.name || event.awayTeam?.shortName || '',
    home_id: event.homeTeam?.id || null,
    away_id: event.awayTeam?.id || null,
    league_name: uniqueTournament.name || event.tournament?.name || '',
    league_id: uniqueTournament.id || event.tournament?.id || null,
    season_id: event.season?.id || null,
    round: event.roundInfo?.name || event.roundInfo?.round || '',
    country: category.name || '',
    status: event.status?.type || event.status?.description || '',
    home_score: scoreValue(event.homeScore),
    away_score: scoreValue(event.awayScore),
    ht_home_score: Number(event.homeScore?.period1 ?? 0),
    ht_away_score: Number(event.awayScore?.period1 ?? 0),
    has_stats: Boolean(event.hasEventPlayerStatistics || event.hasPositionGraph || event.coverage),
  };
}

export function summarizeGraph(graph) {
  const points = Array.isArray(graph?.graphPoints) ? graph.graphPoints : [];
  if (!points.length) return null;

  const homePressure = points.filter((item) => Number(item.value) > 0).reduce((sum, item) => sum + Math.abs(Number(item.value) || 0), 0);
  const awayPressure = points.filter((item) => Number(item.value) < 0).reduce((sum, item) => sum + Math.abs(Number(item.value) || 0), 0);

  return {
    points: points.length,
    home_pressure: Math.round(homePressure),
    away_pressure: Math.round(awayPressure),
    pressure_leader: homePressure > awayPressure ? 'home' : awayPressure > homePressure ? 'away' : 'balanced',
    sample: points.slice(0, 8),
  };
}

export function summarizeIncidents(incidentsJson) {
  const incidents = Array.isArray(incidentsJson?.incidents) ? incidentsJson.incidents : [];
  return {
    total: incidents.length,
    goals: incidents.filter((item) => String(item.incidentType).includes('goal')).length,
    cards: incidents.filter((item) => String(item.incidentType).includes('card')).length,
    substitutions: incidents.filter((item) => String(item.incidentType).includes('substitution')).length,
    sample: incidents.slice(0, 8).map((item) => ({
      minute: item.time,
      type: item.incidentType,
      class: item.incidentClass,
      home: item.isHome,
      player: item.playerName || item.player?.name || '',
      score: item.homeScore !== undefined || item.awayScore !== undefined ? (item.homeScore + 'x' + item.awayScore) : '',
    })),
  };
}
