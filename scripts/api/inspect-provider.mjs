import { apiListPath, fetchProviderJson, normalizeEvent, pickEvents } from './shared.mjs';

const payload = await fetchProviderJson();
const events = pickEvents(payload);
const sample = events.slice(0, 5).map((event) => ({
  original: event,
  normalizado: normalizeEvent(event),
}));

console.log('Caminho de lista usado:', apiListPath || 'automático');
console.log('Itens encontrados na API:', events.length);
console.log(JSON.stringify(sample, null, 2));
