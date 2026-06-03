import PocketBase from 'pocketbase';
import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import os from 'os';

const pbUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;

function findWorkbook() {
  const envPath = process.env.BETLENS_XLSX_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;

  const downloads = path.join(os.homedir(), 'Downloads');
  const file = fs
    .readdirSync(downloads)
    .find((name) => name.includes('Base de Dados nova 3.1_NOVAS LIGAS') && name.endsWith('.xlsx'));

  if (!file) throw new Error('Planilha nao encontrada na pasta Downloads.');
  return path.join(downloads, file);
}

if (!email || !password) {
  throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD antes de importar.');
}

const xlsxPath = findWorkbook();
const pb = new PocketBase(pbUrl);

let fieldCounter = 0;

function fieldId(prefix) {
  fieldCounter += 1;
  return (prefix + String(fieldCounter).padStart(9, '0')).slice(0, 15);
}

function textField(name, required = false) {
  return {
    id: fieldId('text'),
    name,
    type: 'text',
    required,
    system: false,
    hidden: false,
    presentable: false,
    unique: false,
    options: { min: null, max: null, pattern: '' },
  };
}

function numberField(name) {
  return {
    id: fieldId('num'),
    name,
    type: 'number',
    required: false,
    system: false,
    hidden: false,
    presentable: false,
    unique: false,
    options: { min: null, max: null, noDecimal: false },
  };
}

function dateField(name) {
  return {
    id: fieldId('date'),
    name,
    type: 'date',
    required: false,
    system: false,
    hidden: false,
    presentable: false,
    unique: false,
    options: { min: '', max: '' },
  };
}

function boolField(name) {
  return {
    id: fieldId('bool'),
    name,
    type: 'bool',
    required: false,
    system: false,
    hidden: false,
    presentable: false,
    unique: false,
    options: {},
  };
}

function selectField(name, values) {
  return {
    id: fieldId('sel'),
    name,
    type: 'select',
    required: false,
    system: false,
    hidden: false,
    presentable: false,
    unique: false,
    options: { maxSelect: 1, values },
  };
}

function value(row, name, fallback = '') {
  return row[name] ?? fallback;
}

function numberValue(row, name, fallback = 0) {
  const parsed = Number(String(row[name] ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function excelDateToIso(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') {
    const date = XLSX.SSF.parse_date_code(value);
    if (!date) return '';
    return new Date(Date.UTC(date.y, date.m - 1, date.d, date.H || 0, date.M || 0, Math.floor(date.S || 0))).toISOString();
  }

  const text = String(value);
  const parts = text.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (!parts) return '';

  return new Date(Date.UTC(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]), Number(parts[4] || 0), Number(parts[5] || 0))).toISOString();
}

function matchKey(date, home, away) {
  return [date, home, away]
    .join('|')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');
}

function futureDateToIso(row) {
  const dateValue = value(row, 'Date');
  const gameText = String(value(row, 'Jogos')).trim();
  const baseIso = excelDateToIso(dateValue);
  if (!baseIso) return '';

  const timeMatch = gameText.match(/\b\d{1,2}\/\d{1,2}\s+(\d{1,2}):(\d{2})\b/);
  if (!timeMatch) return baseIso;

  const date = new Date(baseIso);
  date.setUTCHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
  return date.toISOString();
}

async function getCollection(name) {
  const list = await pb.collections.getFullList({ filter: `name = "${name}"` }).catch(() => []);
  return list[0];
}

async function recreateCollection(name, fields) {
  const existing = await getCollection(name);
  if (existing) {
    await pb.collections.delete(existing.id);
  }

  try {
    return await pb.collections.create({
      name,
      type: 'base',
      fields,
      listRule: '',
      viewRule: '',
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
  } catch (error) {
    console.error('Falha criando colecao:', name);
    console.error(JSON.stringify(error?.response || error, null, 2));
    throw error;
  }
}

async function createRecord(collection, data) {
  return pb.collection(collection).create(data);
}

async function main() {
  await pb.admins.authWithPassword(email, password);

  console.log('Recriando colecoes com campos corretos...');

  await recreateCollection('matches', [
    textField('match_key', true),
    dateField('match_date'),
    textField('home_name', true),
    textField('away_name', true),
    textField('league_key'),
    textField('status'),
    numberField('home_goals'),
    numberField('away_goals'),
    numberField('ht_home_goals'),
    numberField('ht_away_goals'),
    textField('result'),
  ]);

  await recreateCollection('match_stats', [
    textField('match_key', true),
    numberField('home_xg'),
    numberField('away_xg'),
    numberField('home_possession'),
    numberField('away_possession'),
    numberField('home_corners'),
    numberField('away_corners'),
    numberField('total_corners'),
    boolField('btts'),
    numberField('first_goal_time'),
    textField('first_goal_team'),
  ]);

  await recreateCollection('odds', [
    textField('match_key', true),
    textField('market'),
    numberField('odd_home'),
    numberField('odd_draw'),
    numberField('odd_away'),
    numberField('odd_over15'),
    numberField('odd_over25'),
  ]);

  await recreateCollection('future_matches', [
    textField('match_key', true),
    dateField('match_date'),
    textField('home_name', true),
    textField('away_name', true),
    textField('league_key'),
    textField('match_odds_signal'),
    textField('corners_signal'),
    textField('ht_signal'),
    textField('goals_signal'),
    textField('goleada_signal'),
    textField('general_diagnosis'),
    numberField('opening_home'),
    numberField('opening_draw'),
    numberField('opening_away'),
    numberField('opening_over15'),
    numberField('opening_over25'),
    numberField('opening_btts'),
  ]);

  const workbook = XLSX.readFile(xlsxPath, { cellDates: true });
  const historical = XLSX.utils.sheet_to_json(workbook.Sheets['Historico_Base'] || {}, { defval: '' });
  const future = XLSX.utils.sheet_to_json(workbook.Sheets['Jogos Futuros do PAINEL'] || {}, { defval: '' });

  const historyLimit = Number(process.env.BETLENS_IMPORT_LIMIT || 500);
  const futureLimit = Number(process.env.BETLENS_IMPORT_FUTURE_LIMIT || 5000);

  console.log('Planilha:', xlsxPath);
  console.log('Historico_Base linhas:', historical.length, '| importando:', Math.min(historyLimit, historical.length));
  console.log('Jogos Futuros linhas:', future.length, '| importando:', Math.min(futureLimit, future.length));

  let importedHistory = 0;

  for (const row of historical.slice(0, historyLimit)) {
    const date = excelDateToIso(value(row, 'Data_Hora_Jogo'));
    const home = String(value(row, 'home_name')).trim();
    const away = String(value(row, 'away_name')).trim();
    if (!home || !away) continue;

    const key = matchKey(date, home, away);

    await createRecord('matches', {
      match_key: key,
      match_date: date,
      home_name: home,
      away_name: away,
      league_key: String(value(row, 'Campeonato')).trim(),
      status: 'FINISHED',
      home_goals: numberValue(row, 'homeGoalCount'),
      away_goals: numberValue(row, 'awayGoalCount'),
      ht_home_goals: numberValue(row, 'ht_goals_team_a'),
      ht_away_goals: numberValue(row, 'ht_goals_team_b'),
      result: String(value(row, 'Resultado_FT') || value(row, 'resultado')).trim(),
    });

    await createRecord('match_stats', {
      match_key: key,
      home_xg: numberValue(row, 'team_a_xg'),
      away_xg: numberValue(row, 'team_b_xg'),
      home_possession: numberValue(row, 'team_a_possession'),
      away_possession: numberValue(row, 'team_b_possession'),
      home_corners: numberValue(row, 'team_a_corners'),
      away_corners: numberValue(row, 'team_b_corners'),
      total_corners: numberValue(row, 'total_corners'),
      btts: String(value(row, 'BTTS')).toLowerCase().includes('sim'),
      first_goal_time: numberValue(row, 'first_goal_time'),
      first_goal_team: String(value(row, 'first_goal_team')).trim(),
    });

    await createRecord('odds', {
      match_key: key,
      market: '1X2',
      odd_home: numberValue(row, 'odds_ft_1'),
      odd_draw: numberValue(row, 'odds_ft_x'),
      odd_away: numberValue(row, 'odds_ft_2'),
      odd_over15: numberValue(row, 'odds_ft_over15'),
      odd_over25: numberValue(row, 'odds_ft_over25'),
    });

    importedHistory++;
  }

  let importedFuture = 0;

  for (const row of future.slice(0, futureLimit)) {
    const date = futureDateToIso(row);
    const home = String(value(row, 'Nome Casa')).trim();
    const away = String(value(row, 'Nome Fora')).trim();
    if (!home || !away) continue;

    const key = matchKey(date, home, away);

    await createRecord('future_matches', {
      match_key: key,
      match_date: date,
      home_name: home,
      away_name: away,
      league_key: String(value(row, 'Liga')).trim(),
      match_odds_signal: String(value(row, 'Match Odds')).trim(),
      corners_signal: String(value(row, 'Escanteios')).trim(),
      ht_signal: String(value(row, 'HT')).trim(),
      goals_signal: String(value(row, 'Gols')).trim(),
      goleada_signal: String(value(row, 'Goleada_recom')).trim(),
      general_diagnosis: String(value(row, 'Diagnóstico Geral')).trim(),
      opening_home: numberValue(row, 'Odd Abertura Casa'),
      opening_draw: numberValue(row, 'Odd Abertura Empate'),
      opening_away: numberValue(row, 'Odd Abertura Visitante'),
      opening_over15: numberValue(row, 'Odd Abertura Over 1.5 FT'),
      opening_over25: numberValue(row, 'Odd Abertura Over 2.5 FT'),
      opening_btts: numberValue(row, 'Odd Abertura BTTS'),
    });

    importedFuture++;
  }

  console.log('Historico importado:', importedHistory);
  console.log('Jogos futuros importados:', importedFuture);
  console.log('Importacao corrigida concluida.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
