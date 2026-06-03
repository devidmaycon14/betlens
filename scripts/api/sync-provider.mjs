import { authPocketBase, cleanRecord, fetchProviderJson, isComplete, normalizeEvent, pickEvents } from './shared.mjs';

function escapeFilter(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

const limit = Number(process.env.BETLENS_PROVIDER_IMPORT_LIMIT || 500);
const payload = await fetchProviderJson();
const events = pickEvents(payload).slice(0, limit);
const pb = await authPocketBase();

let created = 0;
let updated = 0;
let ignored = 0;

for (const event of events) {
  const normalized = cleanRecord(normalizeEvent(event));

  if (!isComplete(normalized)) {
    ignored += 1;
    continue;
  }

  const existing = await pb.collection('future_matches').getFullList({
    filter: 'match_key = "' + escapeFilter(normalized.match_key) + '"',
    perPage: 1,
  });

  if (existing[0]) {
    await pb.collection('future_matches').update(existing[0].id, normalized);
    updated += 1;
  } else {
    await pb.collection('future_matches').create(normalized);
    created += 1;
  }
}

console.log('API sincronizada com PocketBase.');
console.log('Lidos:', events.length);
console.log('Criados:', created);
console.log('Atualizados:', updated);
console.log('Ignorados incompletos:', ignored);
