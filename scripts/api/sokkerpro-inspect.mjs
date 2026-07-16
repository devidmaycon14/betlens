import { fetchJson, fixtureDadosUrl, latestDados, normalizeDadosRow, pickFixtureRows } from './sokkerpro-shared.mjs';

const input = process.argv[2] || process.env.BETLENS_SOKKERPRO_FIXTURE_URL || process.env.BETLENS_SOKKERPRO_FIXTURE_ID;
const url = fixtureDadosUrl(input);

console.log('SokkerPro Inspect');
console.log('URL:', url);

const payload = await fetchJson(url);
const rows = pickFixtureRows(payload);

console.log('Registros:', rows.length);

rows.slice(0, 5).forEach((row, index) => {
  const normalized = normalizeDadosRow(row);
  console.log('\n#' + (index + 1));
  console.log('fixtureId:', normalized.fixtureId);
  console.log('status:', normalized.isLive ? 'AO VIVO ' + normalized.minuteDisplay : 'pre-live/sem minuto');
  console.log('jogo:', normalized.homeName || '(mandante?)', 'x', normalized.awayName || '(visitante?)');
  console.log('posse:', normalized.homePossession, 'x', normalized.awayPossession);
  console.log('escanteios:', normalized.homeCorners, 'x', normalized.awayCorners, '| total:', normalized.totalCorners);
  console.log('finalizacoes:', normalized.homeShots, 'x', normalized.awayShots);
  console.log('ataques perigosos:', normalized.homeDangerous, 'x', normalized.awayDangerous);
  console.log('ataques:', normalized.homeAttacks, 'x', normalized.awayAttacks);
});

if (rows[0]) {
  const dados = rows[0]?.dados || rows[0];
  console.log('\nCampos disponiveis em dados:');
  console.log(Object.keys(dados).sort().join(', '));
}

const latest = latestDados(rows);
if (latest) {
  console.log('\nUltima leitura:');
  console.log(JSON.stringify({
    fixtureId: latest.fixtureId,
    isLive: latest.isLive,
    minute: latest.minute,
    minuteDisplay: latest.minuteDisplay,
    homeName: latest.homeName,
    awayName: latest.awayName,
    homePossession: latest.homePossession,
    awayPossession: latest.awayPossession,
    homeCorners: latest.homeCorners,
    awayCorners: latest.awayCorners,
    homeShots: latest.homeShots,
    awayShots: latest.awayShots,
    homeDangerous: latest.homeDangerous,
    awayDangerous: latest.awayDangerous,
    homeAttacks: latest.homeAttacks,
    awayAttacks: latest.awayAttacks,
  }, null, 2));
}
