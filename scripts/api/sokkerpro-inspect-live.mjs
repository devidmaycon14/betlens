import { collectFixtureIds, fetchJson, livescoresUrl, pickLivescoreRows } from './sokkerpro-shared.mjs';

const url = process.argv[2] || process.env.BETLENS_SOKKERPRO_LIVESCORES_URL || livescoresUrl();

console.log('SokkerPro Inspect Live');
console.log('URL:', url);

const payload = await fetchJson(url);
const rows = pickLivescoreRows(payload);
const fixtureIds = Array.from(collectFixtureIds(payload));

console.log('Linhas detectadas:', rows.length);
console.log('Fixture IDs:', fixtureIds.length ? fixtureIds.join(', ') : '(nenhum)');

if (rows[0]) {
  console.log('\nPrimeira linha:');
  console.log(JSON.stringify(rows[0], null, 2).slice(0, 3000));
}

console.log('\nCampos raiz:');
console.log(Array.isArray(payload) ? '(array)' : Object.keys(payload || {}).sort().join(', '));
