
import { fetchFotmob, flattenMatchesByDate, fotmobDate, summarizeDetails, todaySaoPaulo } from './fotmob-shared.mjs';

const date = process.env.FOTMOB_TEST_DATE || todaySaoPaulo(0);
const formatted = fotmobDate(date);

console.log('FotMob inspect');
console.log('Data:', date, '| formato:', formatted);

const byDate = await fetchFotmob('/matches', { date: formatted });
const games = flattenMatchesByDate(byDate);

console.log('Jogos encontrados:', games.length);
console.log('Primeiros jogos:');
console.log(JSON.stringify(games.slice(0, 15), null, 2));

const selected = games.find((game) => game.provider_id) || null;
if (!selected) {
  console.log('Nenhum jogo com ID para detalhar nesta data.');
  process.exit(0);
}

console.log('');
console.log('Detalhando exemplo:', selected.provider_id, selected.home_name + ' x ' + selected.away_name);

try {
  const details = await fetchFotmob('/matchDetails', { matchId: selected.provider_id });
  console.log('Detalhes OK:');
  console.log(JSON.stringify(summarizeDetails(details), null, 2));
} catch (error) {
  console.log('Detalhes indisponiveis:');
  console.log(error.message.split('\n').slice(0, 5).join('\n'));
}
