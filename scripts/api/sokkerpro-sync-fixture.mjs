import { authPocketBase } from './shared.mjs';
import { fetchJson, fixtureDadosUrl, latestDados, pickFixtureRows, sokkerSummary } from './sokkerpro-shared.mjs';

const input = process.argv[2] || process.env.BETLENS_SOKKERPRO_FIXTURE_URL || process.env.BETLENS_SOKKERPRO_FIXTURE_ID;
const url = fixtureDadosUrl(input);

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bathletico\b/g, 'atletico')
    .replace(/\batletico pr\b/g, 'atletico paranaense')
    .replace(/\bamerica de cali\b/g, 'america cali')
    .replace(/\bfc\b|\bsc\b|\bec\b|\bac\b|\bclub\b|\bde\b|\bdo\b|\bda\b/g, ' ')
    .replace(/\bwomen\b|\bfeminino\b/g, ' w ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokens(value) {
  return normalizeText(value).split(' ').filter(Boolean);
}

function teamScore(source, target) {
  const sourceText = normalizeText(source);
  const targetText = normalizeText(target);
  if (!sourceText || !targetText) return 0;
  if (sourceText === targetText) return 1;
  if (sourceText.includes(targetText) || targetText.includes(sourceText)) return 0.92;

  const sourceTokens = new Set(tokens(sourceText));
  const targetTokens = new Set(tokens(targetText));
  const intersection = Array.from(sourceTokens).filter((token) => targetTokens.has(token)).length;
  const union = new Set([...sourceTokens, ...targetTokens]).size || 1;
  const jaccard = intersection / union;
  const coverage = intersection / Math.max(1, Math.min(sourceTokens.size, targetTokens.size));

  return Math.max(jaccard, coverage * 0.86);
}

function matchScore(record, home, away) {
  const direct = (teamScore(record.home_name, home) + teamScore(record.away_name, away)) / 2;
  const swapped = (teamScore(record.home_name, away) + teamScore(record.away_name, home)) / 2;
  return Math.max(direct, swapped);
}

async function findFutureMatch(pb, home, away) {
  const homeKey = normalizeText(home);
  const awayKey = normalizeText(away);

  const records = await pb.collection('future_matches').getFullList({
    sort: '-match_date',
    perPage: 500,
  });

  return records.find((record) => (
    normalizeText(record.home_name) === homeKey &&
    normalizeText(record.away_name) === awayKey
  )) || records
    .map((record) => ({ record, score: matchScore(record, home, away) }))
    .sort((a, b) => b.score - a.score)
    .find((item) => item.score >= Number(process.env.BETLENS_SOKKERPRO_MATCH_THRESHOLD || 0.72))
    ?.record || null;
}

console.log('SokkerPro Sync Fixture');
console.log('URL:', url);

const payload = await fetchJson(url);
const rows = pickFixtureRows(payload);
const latest = latestDados(rows);

if (!latest) {
  throw new Error('Nenhuma leitura SokkerPro encontrada.');
}

console.log('Leituras:', rows.length);
console.log('Jogo:', latest.homeName, 'x', latest.awayName);

const pb = await authPocketBase();
const match = await findFutureMatch(pb, latest.homeName, latest.awayName);

if (!match) {
  console.log('Nao encontrei esse jogo em future_matches. Nada foi salvo.');
  console.log('Dica: confira se os nomes no BetLens batem com SokkerPro.');
  process.exit(0);
}

const existingDiagnosis = String(match.general_diagnosis || '').trim();
const summary = sokkerSummary(latest);
const nextDiagnosis = [existingDiagnosis, summary].filter(Boolean).join('\n\n');

await pb.collection('future_matches').update(match.id, {
  status: latest.isLive ? 'LIVE' : (match.status || 'PRE'),
  general_diagnosis: nextDiagnosis,
  corners_signal: 'SokkerPro escanteios ' + latest.homeCorners + ' x ' + latest.awayCorners,
  goals_signal: 'SokkerPro finalizacoes ' + latest.homeShots + ' x ' + latest.awayShots,
  match_odds_signal: 'SokkerPro posse ' + latest.homePossession + ' x ' + latest.awayPossession,
  goleada_signal: 'SokkerPro ataques perigosos ' + latest.homeDangerous + ' x ' + latest.awayDangerous,
});

console.log('Atualizado no PocketBase:', match.id, '|', match.home_name, 'x', match.away_name);
console.log('Status:', latest.isLive ? 'LIVE ' + latest.minuteDisplay : (match.status || 'PRE'));
console.log('Resumo salvo:');
console.log(summary);
