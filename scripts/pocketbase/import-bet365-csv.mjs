import PocketBase from 'pocketbase';
import fs from 'fs';
import path from 'path';
import os from 'os';
import readline from 'readline';

const pbUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;
const defaultCsv = path.join(os.homedir(), 'Downloads', 'Bases_de_Dados_API_FutPythonTrader_Bet365 (1).csv');
const csvPath = process.env.BETLENS_BET365_CSV_PATH || defaultCsv;
const importLimit = Number(process.env.BETLENS_BET365_IMPORT_LIMIT || 5000);

if (!email || !password) {
  throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD antes de importar.');
}

if (!fs.existsSync(csvPath)) {
  throw new Error('CSV nao encontrado: ' + csvPath);
}

const pb = new PocketBase(pbUrl);

async function authPocketBase() {
  const superusers = pb.collection('_superusers');
  if (superusers?.authWithPassword) {
    return superusers.authWithPassword(email, password);
  }

  return pb.admins.authWithPassword(email, password);
}

async function withTimeout(label, promise, ms = 15000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(label + ' demorou mais de ' + ms + 'ms. Verifique se o PocketBase esta aberto e se email/senha estao corretos.')), ms);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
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

function safeFilterValue(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function num(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function txt(row, key) {
  return String(row[key] ?? '').trim();
}

function saoPauloLocalToUtc(date, time) {
  const safeTime = String(time || '00:00').replace(/Z$/, '');
  const withSeconds = safeTime.split(':').length === 2 ? safeTime + ':00' : safeTime;
  const parsed = new Date(date + 'T' + withSeconds + '-03:00');
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function matchDate(row) {
  const date = txt(row, 'Date');
  const time = txt(row, 'Time') || '00:00';
  if (!date) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return saoPauloLocalToUtc(date, time);

  const br = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return saoPauloLocalToUtc(br[3] + '-' + br[2] + '-' + br[1], time);

  const parsed = new Date(date + ' ' + time);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function buildMatchKey(row) {
  const id = txt(row, 'ID');
  if (id) return 'bet365-' + normalizeText(id);
  return [
    'bet365',
    txt(row, 'Date'),
    txt(row, 'Time'),
    normalizeText(txt(row, 'Home')),
    normalizeText(txt(row, 'Away')),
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

async function collectionExists(name) {
  try {
    await pb.collections.getOne(name);
    return true;
  } catch {
    return false;
  }
}

let fieldCounter = 0;
function fieldId(prefix) {
  fieldCounter += 1;
  return (prefix + String(fieldCounter).padStart(9, '0')).slice(0, 15);
}

function textField(name, required = false) {
  return { id: fieldId('text'), name, type: 'text', required, system: false, hidden: false, presentable: false, unique: false, options: { min: null, max: null, pattern: '' } };
}

function numberField(name) {
  return { id: fieldId('num'), name, type: 'number', required: false, system: false, hidden: false, presentable: false, unique: false, options: { min: null, max: null, noDecimal: false } };
}

async function ensureCorrectScoreCollection() {
  if (await collectionExists('correct_score_odds')) return;
  await pb.collections.create({
    name: 'correct_score_odds',
    type: 'base',
    fields: [
      textField('match_key', true),
      textField('score', true),
      numberField('odd'),
      textField('source'),
    ],
    listRule: '',
    viewRule: '',
    createRule: null,
    updateRule: null,
    deleteRule: null,
  });
}

function result(homeGoals, awayGoals) {
  if (homeGoals > awayGoals) return 'HOME';
  if (awayGoals > homeGoals) return 'AWAY';
  return 'DRAW';
}

function firstGoal(row) {
  const homeMinutes = txt(row, 'Goals_Min_H').match(/\d+/g)?.map(Number) || [];
  const awayMinutes = txt(row, 'Goals_Min_A').match(/\d+/g)?.map(Number) || [];
  const all = [
    ...homeMinutes.map((minute) => ({ minute, team: 'home' })),
    ...awayMinutes.map((minute) => ({ minute, team: 'away' })),
  ].sort((a, b) => a.minute - b.minute);
  return all[0] || { minute: 0, team: '' };
}

function correctScoreEntries(row) {
  return Object.keys(row)
    .filter((key) => key.startsWith('Odd_CS_'))
    .map((key) => ({ score: key.replace('Odd_CS_', ''), odd: num(row[key], 0) }))
    .filter((entry) => entry.score && entry.odd > 0);
}

async function importRow(row, counters) {
  const date = matchDate(row);
  const home = txt(row, 'Home');
  const away = txt(row, 'Away');
  const homeGoals = num(row.Goals_H_FT, NaN);
  const awayGoals = num(row.Goals_A_FT, NaN);

  if (!date || !home || !away || !Number.isFinite(homeGoals) || !Number.isFinite(awayGoals)) {
    counters.skipped += 1;
    return;
  }

  const key = buildMatchKey(row);
  const escapedKey = safeFilterValue(key);
  const first = firstGoal(row);

  const matchStatus = await upsert('matches', 'match_key = "' + escapedKey + '"', {
    match_key: key,
    match_date: date,
    home_name: home,
    away_name: away,
    league_key: txt(row, 'League') || txt(row, 'Div') || txt(row, 'Country'),
    status: 'FINISHED',
    home_goals: homeGoals,
    away_goals: awayGoals,
    ht_home_goals: num(row.Goals_H_HT),
    ht_away_goals: num(row.Goals_A_HT),
    result: result(homeGoals, awayGoals),
  });
  if (matchStatus === 'created') {
    counters.createdMatches += 1;
  } else {
    counters.updatedMatches += 1;
  }

  const statsStatus = await upsert('match_stats', 'match_key = "' + escapedKey + '"', {
    match_key: key,
    home_xg: num(row.xG_H_FT),
    away_xg: num(row.xG_A_FT),
    home_possession: num(row.Possession_H_FT),
    away_possession: num(row.Possession_A_FT),
    home_corners: num(row.Corners_H_FT),
    away_corners: num(row.Corners_A_FT),
    total_corners: num(row.Corners_H_FT) + num(row.Corners_A_FT),
    btts: homeGoals > 0 && awayGoals > 0,
    first_goal_time: first.minute,
    first_goal_team: first.team,
  });
  if (statsStatus === 'created') {
    counters.createdStats += 1;
  } else {
    counters.updatedStats += 1;
  }

  const oddsStatus = await upsert('odds', 'match_key = "' + escapedKey + '" && market = "bet365_pre_match"', {
    match_key: key,
    market: 'bet365_pre_match',
    odd_home: num(row.Odd_H_FT),
    odd_draw: num(row.Odd_D_FT),
    odd_away: num(row.Odd_A_FT),
    odd_over15: num(row.Odd_Over15_FT),
    odd_over25: num(row.Odd_Over25_FT),
  });
  if (oddsStatus === 'created') {
    counters.createdOdds += 1;
  } else {
    counters.updatedOdds += 1;
  }

  for (const entry of correctScoreEntries(row)) {
    await upsert(
      'correct_score_odds',
      'match_key = "' + escapedKey + '" && score = "' + safeFilterValue(entry.score) + '" && source = "bet365"',
      { match_key: key, score: entry.score, odd: entry.odd, source: 'bet365' },
    );
    counters.correctScores += 1;
  }
}

async function main() {
  console.log('Conectando no PocketBase:', pbUrl);
  console.log('CSV configurado:', csvPath);
  console.log('Limite de importacao:', importLimit);
  await withTimeout('Login no PocketBase', authPocketBase());
  console.log('Login no PocketBase OK.');

  await ensureCorrectScoreCollection();
  console.log('Colecoes OK.');

  const counters = {
    createdMatches: 0,
    updatedMatches: 0,
    createdStats: 0,
    updatedStats: 0,
    createdOdds: 0,
    updatedOdds: 0,
    correctScores: 0,
    skipped: 0,
  };

  console.log('Lendo CSV em modo rapido...');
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
  console.log('Partidas criadas:', counters.createdMatches, '| atualizadas:', counters.updatedMatches);
  console.log('Estatisticas criadas:', counters.createdStats, '| atualizadas:', counters.updatedStats);
  console.log('Odds criadas:', counters.createdOdds, '| atualizadas:', counters.updatedOdds);
  console.log('Placares corretos processados:', counters.correctScores);
  console.log('Linhas ignoradas/incompletas:', counters.skipped);
  console.log('Importacao historica Bet365 concluida sem mexer nos jogos futuros.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
