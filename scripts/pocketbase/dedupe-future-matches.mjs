import PocketBase from 'pocketbase';

const pbUrl = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';
const email = process.env.POCKETBASE_ADMIN_EMAIL;
const password = process.env.POCKETBASE_ADMIN_PASSWORD;

if (!email || !password) {
  throw new Error('Preencha POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD antes de limpar duplicados.');
}

const pb = new PocketBase(pbUrl);

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function dateKey(value) {
  return String(value || '').slice(0, 10);
}

function completeness(record) {
  const fields = [
    'opening_home',
    'opening_draw',
    'opening_away',
    'opening_over15',
    'opening_over25',
    'opening_btts',
    'match_odds_signal',
    'goals_signal',
    'ht_signal',
    'general_diagnosis',
  ];

  return fields.filter((field) => record[field] !== undefined && record[field] !== null && String(record[field]).trim() !== '').length;
}

async function authPocketBase() {
  const superusers = pb.collection('_superusers');
  if (superusers?.authWithPassword) {
    return superusers.authWithPassword(email, password);
  }

  return pb.admins.authWithPassword(email, password);
}

function mergeRecord(keeper, duplicate) {
  const merged = { ...keeper };
  for (const [key, value] of Object.entries(duplicate)) {
    if (key === 'id' || key === 'collectionId' || key === 'collectionName' || key === 'created' || key === 'updated') continue;
    if ((merged[key] === undefined || merged[key] === null || String(merged[key]).trim() === '') && value !== undefined && value !== null && String(value).trim() !== '') {
      merged[key] = value;
    }
  }
  return merged;
}

await authPocketBase();

const records = await pb.collection('future_matches').getFullList({
  sort: 'match_date',
  perPage: 1000,
});

const groups = new Map();
for (const record of records) {
  const key = [
    dateKey(record.match_date),
    normalizeText(record.home_name),
    normalizeText(record.away_name),
  ].join('|');
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(record);
}

let removed = 0;
let updated = 0;

for (const group of groups.values()) {
  if (group.length < 2) continue;

  const sorted = [...group].sort((a, b) => completeness(b) - completeness(a));
  let keeper = sorted[0];

  for (const duplicate of sorted.slice(1)) {
    const merged = mergeRecord(keeper, duplicate);
    await pb.collection('future_matches').update(keeper.id, merged);
    keeper = { ...keeper, ...merged };
    await pb.collection('future_matches').delete(duplicate.id);
    removed += 1;
    updated += 1;
  }
}

console.log('Duplicados removidos:', removed);
console.log('Registros mesclados:', updated);
