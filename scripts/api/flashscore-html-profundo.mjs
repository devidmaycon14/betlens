
import { fetchFlashscore } from './flashscore-shared.mjs';

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function decodeBasic(text) {
  return String(text || '')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\\u002F/g, '/')
    .replace(/\\u003D/g, '=')
    .replace(/\\u0026/g, '&');
}

function extractPatterns(html) {
  const decoded = decodeBasic(html);

  const eventIds = unique([
    ...decoded.matchAll(/\b(?:event|match|fixture)[_-]?(?:id)?["':=\s]+([A-Za-z0-9]{6,14})/gi),
    ...decoded.matchAll(/\b([A-Za-z0-9]{8})\b/g),
  ].map((match) => match[1])).slice(0, 120);

  const feedLike = unique([
    ...decoded.matchAll(/\/x\/feed\/[^"'<>\\\s]+/gi),
    ...decoded.matchAll(/https?:\/\/[^"'<>\\\s]*(?:feed|api|graphql|event|match|standing|odds)[^"'<>\\\s]*/gi),
    ...decoded.matchAll(/(?:feed|api|event|match|standing|odds)[A-Za-z0-9_./?=&:%-]{8,}/gi),
  ].map((match) => match[0])).slice(0, 160);

  const teamLike = unique([
    ...decoded.matchAll(/"participantName":"([^"]+)"/gi),
    ...decoded.matchAll(/"homeName":"([^"]+)"/gi),
    ...decoded.matchAll(/"awayName":"([^"]+)"/gi),
    ...decoded.matchAll(/"name":"([^"]{3,60})"/gi),
  ].map((match) => match[1])).slice(0, 120);

  const dataKeys = unique([
    ...decoded.matchAll(/"([A-Za-z0-9_]{3,40})":/g),
  ].map((match) => match[1])).slice(0, 200);

  const relevantSnippets = [];
  for (const needle of ['event__match', 'participantName', 'homeName', 'awayName', '/x/feed/', 'standings', 'odds', 'Liga', 'Série B']) {
    const index = decoded.toLowerCase().indexOf(needle.toLowerCase());
    if (index >= 0) {
      relevantSnippets.push({
        needle,
        snippet: decoded.slice(Math.max(0, index - 350), index + 900),
      });
    }
  }

  return {
    length: decoded.length,
    eventIds,
    feedLike,
    teamLike,
    dataKeys,
    relevantSnippets,
  };
}

async function inspectPage(label, pathname) {
  const page = await fetchFlashscore(pathname);
  console.log('');
  console.log('=== ' + label + ' ===');
  console.log('Status:', page.status);
  console.log('Content-Type:', page.contentType);
  console.log('URL:', page.url);

  const result = extractPatterns(page.text);
  console.log(JSON.stringify(result, null, 2).slice(0, 14000));
}

console.log('Flashscore HTML profundo');

await inspectPage('home', '/');
await inspectPage('serie b', '/futebol/brasil/serie-b/');
await inspectPage('colombia', '/futebol/colombia/');

console.log('');
console.log('Leitura final: se nao aparecerem eventIds/feedLike confiaveis e nomes de times em bloco limpo, nao vale usar como fonte para PocketBase.');
