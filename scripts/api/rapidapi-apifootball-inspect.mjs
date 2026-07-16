
import { fetchApiFootball, normalizeEvent, summarizeArray, todaySaoPaulo } from './rapidapi-apifootball-shared.mjs';

const from = process.env.APIFOOTBALL_FROM || todaySaoPaulo(0);
const to = process.env.APIFOOTBALL_TO || todaySaoPaulo(2);
const timezone = process.env.APIFOOTBALL_TIMEZONE || 'America/Sao_Paulo';
const leagueId = process.env.APIFOOTBALL_LEAGUE_ID || '';
const countryId = process.env.APIFOOTBALL_COUNTRY_ID || '';
const deep = process.env.APIFOOTBALL_DEEP === '1';

console.log('RapidAPI API-Football inspect');
console.log('Periodo:', from, 'ate', to);
console.log('Modo:', deep ? 'profundo' : 'economico');

async function tryAction(label, params) {
  try {
    const json = await fetchApiFootball(params);
    console.log('');
    console.log('=== ' + label + ' OK ===');
    console.log('Tipo:', Array.isArray(json) ? 'array' : typeof json);
    if (Array.isArray(json)) {
      console.log('Itens:', json.length);
      console.log(JSON.stringify(json.slice(0, 2), null, 2).slice(0, 5000));
      return json;
    }
    console.log(JSON.stringify(json, null, 2).slice(0, 5000));
    return json;
  } catch (error) {
    console.log('');
    console.log('=== ' + label + ' falhou ===');
    console.log(error.message.split('\n').slice(0, 8).join('\n'));
    return null;
  }
}

const eventParams = { action: 'get_events', from, to, timezone };
if (leagueId) eventParams.league_id = leagueId;
if (countryId) eventParams.country_id = countryId;

const events = await tryAction('get_events jogos do periodo', eventParams);

const eventList = Array.isArray(events) ? events : [];
const normalized = eventList.slice(0, 10).map(normalizeEvent);
console.log('');
console.log('Jogos normalizados:');
console.log(JSON.stringify(normalized, null, 2).slice(0, 7000));

const firstEvent = eventList.find((item) => item.match_id || item.event_key || item.id);
if (firstEvent?.match_id) {
  const matchId = firstEvent.match_id;
  await tryAction('get_events por match_id', { action: 'get_events', match_id: matchId, timezone, withPlayerStats: '1' });
  if (deep) {
    await tryAction('get_statistics por match_id', { action: 'get_statistics', match_id: matchId });
    await tryAction('get_lineups por match_id', { action: 'get_lineups', match_id: matchId });
    await tryAction('get_odds por match_id', { action: 'get_odds', match_id: matchId });
  }
}

const firstLeague = leagueId || eventList.find((item) => item.league_id)?.league_id || '';

if (firstLeague && deep) {
  await tryAction('get_standings primeira liga', { action: 'get_standings', league_id: firstLeague });
  await tryAction('get_teams primeira liga', { action: 'get_teams', league_id: firstLeague });
}

await tryAction('livescore agora', { action: 'get_events', from, to: from, match_live: '1', timezone });

console.log('');
console.log('Resumo rapido:');
console.log(JSON.stringify({
  events: summarizeArray(eventList, 1),
  normalizedSample: normalized[0] || null,
}, null, 2).slice(0, 7000));
