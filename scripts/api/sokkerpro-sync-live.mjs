import { authPocketBase } from './shared.mjs';
import {
  collectFixtureIds,
  fetchJson,
  fixtureDadosUrl,
  latestDados,
  livescoresUrl,
  pickFixtureRows,
  sokkerSummary,
} from './sokkerpro-shared.mjs';

const url = process.argv[2] || process.env.BETLENS_SOKKERPRO_LIVESCORES_URL || livescoresUrl();
const limit = Number(process.env.BETLENS_SOKKERPRO_LIVE_LIMIT || 50);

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
  return { score: Math.max(direct, swapped), swapped: swapped > direct };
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
  )) || bestFuzzyMatch(records, home, away);
}

function bestFuzzyMatch(records, home, away) {
  const ranked = records
    .map((record) => ({ record, ...matchScore(record, home, away) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best || best.score < Number(process.env.BETLENS_SOKKERPRO_MATCH_THRESHOLD || 0.72)) return null;
  return best.record;
}

function todaySaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function currentIsoSaoPaulo() {
  return new Date().toISOString();
}

function matchKey(fixtureId, home, away) {
  return ['sokkerpro', fixtureId || todaySaoPaulo(), normalizeText(home), normalizeText(away)]
    .filter(Boolean)
    .join('|')
    .replace(/\s+/g, '-');
}

async function createFutureMatch(pb, latest) {
  const key = matchKey(latest.fixtureId, latest.homeName, latest.awayName);
  const existingByKey = await pb.collection('future_matches').getFullList({
    filter: 'match_key = "' + key.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"',
    perPage: 1,
  });

  if (existingByKey[0]) return existingByKey[0];

  return pb.collection('future_matches').create({
    match_key: key,
    match_date: currentIsoSaoPaulo(),
    home_name: latest.homeName,
    away_name: latest.awayName,
    league_key: 'SokkerPro Ao Vivo',
    status: latest.isLive ? 'LIVE' : 'PRE',
    general_diagnosis: sokkerSummary(latest),
    corners_signal: 'SokkerPro escanteios ' + latest.homeCorners + ' x ' + latest.awayCorners,
    goals_signal: 'SokkerPro finalizacoes ' + latest.homeShots + ' x ' + latest.awayShots,
    match_odds_signal: 'SokkerPro posse ' + latest.homePossession + ' x ' + latest.awayPossession,
    goleada_signal: 'SokkerPro ataques perigosos ' + latest.homeDangerous + ' x ' + latest.awayDangerous,
  });
}

async function syncFixture(pb, fixtureId) {
  const dadosUrl = fixtureDadosUrl(fixtureId);
  const payload = await fetchJson(dadosUrl);
  const rows = pickFixtureRows(payload);
  const latest = latestDados(rows);

  if (!latest) return { status: 'ignored', fixtureId, reason: 'sem dados' };

  let match = await findFutureMatch(pb, latest.homeName, latest.awayName);
  let created = false;
  if (!match && process.env.BETLENS_SOKKERPRO_CREATE_MISSING !== '0') {
    match = await createFutureMatch(pb, latest);
    created = true;
  }
  if (!match) return { status: 'not-found', fixtureId, home: latest.homeName, away: latest.awayName };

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

  return {
    status: created ? 'created' : 'updated',
    fixtureId,
    matchId: match.id,
    home: match.home_name,
    away: match.away_name,
    live: latest.isLive,
    minute: latest.minuteDisplay || 'LIVE',
  };
}

console.log('SokkerPro Sync Live');
console.log('URL:', url);

const livesPayload = await fetchJson(url);
const fixtureIds = Array.from(collectFixtureIds(livesPayload)).slice(0, limit);

console.log('Fixture IDs:', fixtureIds.length ? fixtureIds.join(', ') : '(nenhum)');

if (!fixtureIds.length) {
  console.log('Nenhum fixture_id encontrado no livescores.');
  process.exit(0);
}

const pb = await authPocketBase();
const counters = { updated: 0, created: 0, notFound: 0, ignored: 0, failed: 0 };

for (const fixtureId of fixtureIds) {
  try {
    const result = await syncFixture(pb, fixtureId);
    if (result.status === 'updated') {
      counters.updated += 1;
      console.log('OK', fixtureId, '|', result.home, 'x', result.away, '|', result.live ? 'LIVE ' + result.minute : 'PRE');
    } else if (result.status === 'created') {
      counters.created += 1;
      console.log('CRIADO', fixtureId, '|', result.home, 'x', result.away, '|', result.live ? 'LIVE ' + result.minute : 'PRE');
    } else if (result.status === 'not-found') {
      counters.notFound += 1;
      console.log('NAO ENCONTRADO', fixtureId, '|', result.home, 'x', result.away);
    } else {
      counters.ignored += 1;
      console.log('IGNORADO', fixtureId, '|', result.reason);
    }
  } catch (error) {
    counters.failed += 1;
    console.log('ERRO', fixtureId, '|', String(error?.message || error).split('\n')[0]);
  }
}

console.log('Resumo:', counters);
