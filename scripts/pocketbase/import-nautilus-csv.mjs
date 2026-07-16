import PocketBase from 'pocketbase';
import fs from 'fs';
import path from 'path';
import os from 'os';
import readline from 'readline';

const pbUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;
const defaultCsv = path.join(os.homedir(), 'Downloads', 'jogos_do_dia_' + todaySaoPaulo() + '.csv');
const csvPath = process.env.BETLENS_NAUTILUS_CSV_PATH || defaultCsv;
const importLimit = Number(process.env.BETLENS_NAUTILUS_IMPORT_LIMIT || 1000);

if (!email || !password) {
  throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD antes de importar.');
}

if (!fs.existsSync(csvPath)) {
  throw new Error('CSV Nautilus nao encontrado: ' + csvPath);
}

const pb = new PocketBase(pbUrl);

function todaySaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function authPocketBase() {
  const superusers = pb.collection('_superusers');
  if (superusers?.authWithPassword) {
    return superusers.authWithPassword(email, password);
  }

  return pb.admins.authWithPassword(email, password);
}

function parseCsvLine(line) {
  const values = [];
  let current = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === ',' && !quoted) {
      values.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  values.push(current);
  return values;
}

function rowFromLine(headers, line) {
  const values = parseCsvLine(line);
  const row = {};
  for (let index = 0; index < headers.length; index += 1) {
    row[headers[index]] = values[index] ?? '';
  }
  return row;
}

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeFilter(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function txt(row, key) {
  return String(row[key] ?? '').trim();
}

function num(value, fallback = undefined) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boolSignal(value) {
  return num(value, 0) > 0 ? 'Sim' : '';
}

function saoPauloLocalToUtc(date, time) {
  const safeTime = String(time || '00:00:00').replace(/Z$/, '');
  const withSeconds = safeTime.split(':').length === 2 ? safeTime + ':00' : safeTime;
  const parsed = new Date(date + 'T' + withSeconds + '-03:00');
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function matchDate(row) {
  const date = txt(row, 'date');
  const time = txt(row, 'time') || '00:00:00';
  if (!date) return '';
  return saoPauloLocalToUtc(date, time);
}

function buildMatchKey(row) {
  const id = txt(row, 'id') || txt(row, 'original_id');
  if (id) return 'nautilus-' + normalizeText(id);

  return [
    'nautilus',
    txt(row, 'date'),
    txt(row, 'time'),
    normalizeText(txt(row, 'home')),
    normalizeText(txt(row, 'away')),
  ].join('|');
}

async function firstByFilter(collection, filter) {
  try {
    return await pb.collection(collection).getFirstListItem(filter);
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
}

async function upsert(collection, filter, data) {
  const existing = await firstByFilter(collection, filter);
  if (existing) {
    await pb.collection(collection).update(existing.id, data);
    return 'updated';
  }

  await pb.collection(collection).create(data);
  return 'created';
}

async function findFutureMatchByTeams(date, home, away) {
  const day = String(date || '').slice(0, 10);
  const homeKey = normalizeText(home);
  const awayKey = normalizeText(away);
  if (!day || !homeKey || !awayKey) return null;

  const records = await pb.collection('future_matches').getFullList({
    filter: 'match_date >= "' + day + ' 00:00:00" && match_date <= "' + day + ' 23:59:59"',
    perPage: 300,
  });

  return records.find((record) => (
    normalizeText(record.home_name) === homeKey &&
    normalizeText(record.away_name) === awayKey
  )) || null;
}

async function upsertFutureMatch(date, home, away, key, data) {
  const existingByKey = await firstByFilter('future_matches', 'match_key = "' + escapeFilter(key) + '"');
  const existing = existingByKey || await findFutureMatchByTeams(date, home, away);

  if (existing) {
    await pb.collection('future_matches').update(existing.id, {
      ...data,
      match_key: existing.match_key || key,
    });
    return { status: 'updated', matchKey: existing.match_key || key };
  }

  await pb.collection('future_matches').create({ ...data, match_key: key });
  return { status: 'created', matchKey: key };
}

function correctScoreEntries(row) {
  return Object.keys(row)
    .filter((key) => key.startsWith('odd_') && key.match(/^odd_\d+x\d+$/))
    .map((key) => ({ score: key.replace('odd_', ''), odd: num(row[key], 0) }))
    .filter((entry) => entry.odd > 0);
}

async function importRow(row, counters) {
  const date = matchDate(row);
  const home = txt(row, 'home');
  const away = txt(row, 'away');

  if (!date || !home || !away) {
    counters.skipped += 1;
    return;
  }

  const key = buildMatchKey(row);
  const matchOddsSignal = boolSignal(row.home_win) || boolSignal(row.away_win) || boolSignal(row.draw);
  const goalsSignal = [
    boolSignal(row.over15_ft) ? 'Over 1.5 FT' : '',
    boolSignal(row.over25_ft) ? 'Over 2.5 FT' : '',
    boolSignal(row.over05_ht) ? 'Over 0.5 HT' : '',
    boolSignal(row.over15_ht) ? 'Over 1.5 HT' : '',
  ].filter(Boolean).join(' | ');

  const result = await upsertFutureMatch(date, home, away, key, {
    match_date: date,
    home_name: home,
    away_name: away,
    league_key: txt(row, 'league'),
    match_odds_signal: matchOddsSignal,
    goals_signal: goalsSignal,
    ht_signal: boolSignal(row.over05_ht) || boolSignal(row.over15_ht) ? 'Tendencia HT' : '',
    general_diagnosis: goalsSignal || matchOddsSignal ? [matchOddsSignal, goalsSignal].filter(Boolean).join('\n') : '',
    opening_home: num(row.odd_h_ft),
    opening_draw: num(row.odd_d_ft),
    opening_away: num(row.odd_a_ft),
    opening_over25: num(row.odd_over25_ft),
    opening_btts: num(row.odd_btts_yes),
  });
  const escapedKey = escapeFilter(result.matchKey);

  if (result.status === 'created') counters.created += 1;
  else counters.updated += 1;

  for (const entry of correctScoreEntries(row)) {
    await upsert(
      'correct_score_odds',
      'match_key = "' + escapedKey + '" && score = "' + escapeFilter(entry.score) + '" && source = "nautilus"',
      { match_key: key, score: entry.score, odd: entry.odd, source: 'nautilus' },
    );
    counters.correctScores += 1;
  }
}

async function main() {
  console.log('Conectando no PocketBase:', pbUrl);
  console.log('CSV Nautilus:', csvPath);
  console.log('Limite:', importLimit);
  await authPocketBase();
  console.log('Login no PocketBase OK.');

  const counters = { created: 0, updated: 0, correctScores: 0, skipped: 0 };
  const stream = fs.createReadStream(csvPath, { encoding: 'utf8' });
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let headers = null;
  let processed = 0;

  for await (const line of lines) {
    if (!headers) {
      headers = parseCsvLine(line);
      console.log('Colunas encontradas:', headers.length);
      continue;
    }

    if (!line.trim()) continue;
    await importRow(rowFromLine(headers, line), counters);
    processed += 1;

    if (processed % 25 === 0) console.log('Linhas processadas:', processed);
    if (processed >= importLimit) break;
  }

  lines.close();

  console.log('Linhas processadas:', processed);
  console.log('Jogos futuros criados:', counters.created, '| atualizados:', counters.updated);
  console.log('Placares corretos Nautilus:', counters.correctScores);
  console.log('Linhas ignoradas:', counters.skipped);
  console.log('Importacao Nautilus concluida.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
