
import { fetchSofascore, normalizeEvent, summarizeGraph, summarizeIncidents, todaySaoPaulo } from './sofascore-shared.mjs';

const date = process.env.SOFASCORE_TEST_DATE || todaySaoPaulo(0);

console.log('Sofascore inspect');
console.log('Data:', date);

const scheduled = await fetchSofascore('/sport/football/scheduled-events/' + date);
const events = Array.isArray(scheduled.events) ? scheduled.events : [];

console.log('Jogos encontrados:', events.length);

const normalized = events.slice(0, 10).map(normalizeEvent);
console.log('Primeiros jogos normalizados:');
console.log(JSON.stringify(normalized, null, 2));

const selected = events.find((event) => event.id) || null;

if (!selected) {
  console.log('Nenhum jogo com ID para detalhar nesta data.');
  process.exit(0);
}

const eventId = selected.id;
console.log('');
console.log('Detalhando jogo exemplo:', eventId, selected.name || (selected.homeTeam?.name + ' x ' + selected.awayTeam?.name));

async function optional(label, path) {
  try {
    const json = await fetchSofascore(path);
    console.log('');
    console.log('=== ' + label + ' OK ===');
    if (label === 'graph') {
      console.log(JSON.stringify(summarizeGraph(json), null, 2));
      return;
    }
    if (label === 'incidents') {
      console.log(JSON.stringify(summarizeIncidents(json), null, 2));
      return;
    }
    console.log(JSON.stringify(json, null, 2).slice(0, 2500));
  } catch (error) {
    console.log('');
    console.log('=== ' + label + ' indisponivel ===');
    console.log(error.message.split('\n').slice(0, 4).join('\n'));
  }
}

await optional('event', '/event/' + eventId);
await optional('incidents', '/event/' + eventId + '/incidents');
await optional('graph', '/event/' + eventId + '/graph');

const uniqueTournamentId = selected.tournament?.uniqueTournament?.id;
if (uniqueTournamentId) {
  await optional('seasons', '/unique-tournament/' + uniqueTournamentId + '/seasons');
}

const seasonId = selected.season?.id;
if (uniqueTournamentId && seasonId) {
  await optional('standings total', '/unique-tournament/' + uniqueTournamentId + '/season/' + seasonId + '/standings/total');
  await optional('standings home', '/unique-tournament/' + uniqueTournamentId + '/season/' + seasonId + '/standings/home');
  await optional('standings away', '/unique-tournament/' + uniqueTournamentId + '/season/' + seasonId + '/standings/away');
}
