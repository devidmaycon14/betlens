import { authPocketBase, cleanRecord, isComplete, normalizeEvent, pickEvents, providerAuthHeaders } from './shared.mjs';

function escapeFilter(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function ymdInSaoPaulo(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDays(ymd, days) {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function collectDates(value, result = new Set()) {
  if (typeof value === 'string') {
    const match = value.match(/\d{4}-\d{2}-\d{2}/);
    if (match) result.add(match[0]);
    return result;
  }

  if (Array.isArray(value)) {
    for (const item of value) collectDates(item, result);
    return result;
  }

  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectDates(item, result);
  }

  return result;
}

async function fetchJson(url) {
  const token = process.env.BETLENS_PROVIDER_API_TOKEN;
  if (!token) throw new Error('Preencha BETLENS_PROVIDER_API_TOKEN.');

  const headers = providerAuthHeaders(token);

  const response = await fetch(url, { headers });
  const raw = await response.text();

  if (!response.ok) {
    throw new Error('API respondeu ' + response.status + ' em ' + url + '\n' + raw.slice(0, 500));
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('API nao retornou JSON em ' + url + '\n' + raw.slice(0, 500));
  }
}

async function upsertFutureMatch(pb, normalized) {
  const existing = await pb.collection('future_matches').getFullList({
    filter: 'match_key = "' + escapeFilter(normalized.match_key) + '"',
    perPage: 1,
  });

  if (existing[0]) {
    await pb.collection('future_matches').update(existing[0].id, normalized);
    return 'updated';
  }

  await pb.collection('future_matches').create(normalized);
  return 'created';
}

const baseUrl = (process.env.BETLENS_PROVIDER_BASE_URL || 'https://apicomunidade.futpythontrader.com').replace(/\/$/, '');
const fonte = process.env.BETLENS_PROVIDER_SOURCE || 'bet365';
const datesUrlTemplate = process.env.BETLENS_PROVIDER_DATES_URL || (baseUrl + '/api/dados/jogos-do-dia/{source}/datas/');
const dateUrlTemplate = process.env.BETLENS_PROVIDER_DATE_URL || (baseUrl + '/api/dados/jogos-do-dia/{source}/{date}/');
const horizonDays = Number(process.env.BETLENS_PROVIDER_SYNC_DAYS || 14);
const perDateLimit = Number(process.env.BETLENS_PROVIDER_IMPORT_LIMIT || 500);
const today = ymdInSaoPaulo();
const maxDate = addDays(today, horizonDays);

function applyTemplate(template, params) {
  return template
    .replaceAll('{source}', encodeURIComponent(params.source || ''))
    .replaceAll('{fonte}', encodeURIComponent(params.source || ''))
    .replaceAll('{date}', encodeURIComponent(params.date || ''))
    .replaceAll('{data}', encodeURIComponent(params.date || ''));
}

const datesUrl = applyTemplate(datesUrlTemplate, { source: fonte });
const datesPayload = await fetchJson(datesUrl);
const apiDates = Array.from(collectDates(datesPayload)).sort();
const dates = apiDates.filter((date) => date >= today && date <= maxDate);

if (!dates.length) {
  console.log('Nenhuma data futura encontrada na API entre', today, 'e', maxDate);
  process.exit(0);
}

const pb = await authPocketBase();

let totalRead = 0;
let created = 0;
let updated = 0;
let ignored = 0;

for (const date of dates) {
  const url = applyTemplate(dateUrlTemplate, { source: fonte, date });
  const payload = await fetchJson(url);
  const events = pickEvents(payload).slice(0, perDateLimit);
  totalRead += events.length;

  let dayCreated = 0;
  let dayUpdated = 0;
  let dayIgnored = 0;

  for (const event of events) {
    const normalized = cleanRecord(normalizeEvent(event));
    if (!isComplete(normalized)) {
      ignored += 1;
      dayIgnored += 1;
      continue;
    }

    const result = await upsertFutureMatch(pb, normalized);
    if (result === 'created') {
      created += 1;
      dayCreated += 1;
    } else {
      updated += 1;
      dayUpdated += 1;
    }
  }

  console.log(date + ': lidos ' + events.length + ' | criados ' + dayCreated + ' | atualizados ' + dayUpdated + ' | ignorados ' + dayIgnored);
}

console.log('Sincronizacao automatica FutPythonTrader concluida.');
console.log('Fonte:', fonte);
console.log('Datas:', dates.join(', '));
console.log('Lidos:', totalRead);
console.log('Criados:', created);
console.log('Atualizados:', updated);
console.log('Ignorados incompletos:', ignored);
