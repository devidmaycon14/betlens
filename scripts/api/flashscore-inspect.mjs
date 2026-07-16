
import { fetchFlashscore, summarizeHtml, todaySaoPaulo } from './flashscore-shared.mjs';

console.log('Flashscore inspect');
console.log('Data:', process.env.FLASHSCORE_TEST_DATE || todaySaoPaulo());

const home = await fetchFlashscore('/');
console.log('');
console.log('=== home ===');
console.log('Status:', home.status);
console.log('Content-Type:', home.contentType);
console.log('URL:', home.url);

const summary = summarizeHtml(home.text);
console.log(JSON.stringify(summary, null, 2).slice(0, 7000));

const candidates = [
  '/futebol/brasil/',
  '/futebol/brasil/serie-b/',
  '/futebol/colombia/',
];

for (const path of candidates) {
  const page = await fetchFlashscore(path);
  console.log('');
  console.log('=== pagina ' + path + ' ===');
  console.log('Status:', page.status);
  console.log('Content-Type:', page.contentType);
  console.log('URL:', page.url);
  const pageSummary = summarizeHtml(page.text);
  console.log(JSON.stringify({
    title: pageSummary.title,
    length: pageSummary.length,
    possibleFeedMentions: pageSummary.possibleFeedMentions.slice(0, 25),
    hasRenderedMatchesText: pageSummary.hasRenderedMatchesText,
  }, null, 2));
}

console.log('');
console.log('Conclusao pratica: se vier apenas HTML sem dados de partidas em JSON, o Flashscore serve como referencia visual, nao como fonte estavel para PocketBase.');
