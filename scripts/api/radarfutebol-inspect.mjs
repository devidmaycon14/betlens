import {
  extractIframeStatsTemplate,
  extractInterestingTokens,
  extractRadarPage,
  extractScriptUrls,
  fetchText,
  radarUrl,
} from './radarfutebol-shared.mjs';

const input = process.argv[2] || process.env.BETLENS_RADARFUTEBOL_URL;
const url = radarUrl(input);

console.log('RadarFutebol Inspect');
console.log('URL:', url);

const html = await fetchText(url);
const page = extractRadarPage(html);

console.log('\nPagina Radar');
console.log('Evento Radar:', page.eventId || '(nao encontrado)');
console.log('Evento iframe/WilliamHill:', page.williamHillId || '(nao encontrado)');
console.log('Jogo:', (page.homeName || '?') + ' x ' + (page.awayName || '?'));
console.log('Placar detectado:', [page.homeGoals, page.awayGoals].every((item) => item !== null) ? page.homeGoals + ' x ' + page.awayGoals : '(nao encontrado)');
console.log('Iframe:', page.iframeUrl || '(nao encontrado)');
if (page.williamHillId) {
  console.log('Topico Diffusion:', 'scoreboards/v1/OB_EV' + page.williamHillId);
  console.log('Topico incidentes:', 'scoreboards/v1/OB_EV' + page.williamHillId + '/incidents');
}

if (!page.iframeUrl) {
  console.log('\nSem iframe para inspecionar.');
  process.exit(0);
}

const iframeHtml = await fetchText(page.iframeUrl);
const statsTemplate = extractIframeStatsTemplate(iframeHtml);
const scriptUrls = extractScriptUrls(iframeHtml, page.iframeUrl);

console.log('\nTemplate de estatisticas no iframe:', statsTemplate.length);
statsTemplate.slice(0, 30).forEach((item) => {
  console.log('-', item.key, '|', item.label, '|', item.home + ' x ' + item.away);
});

console.log('\nScripts do iframe:');
scriptUrls.forEach((scriptUrl) => console.log('-', scriptUrl));

for (const scriptUrl of scriptUrls.filter((item) => item.includes('scoreboard'))) {
  const js = await fetchText(scriptUrl);
  const tokens = extractInterestingTokens(js);
  console.log('\nPossiveis endpoints em', scriptUrl);
  tokens.slice(0, 80).forEach((token) => console.log('-', token));
  const diffusionHost = js.match(/diffusion6xDomain:\s*"([^"]+)"/)?.[1];
  if (diffusionHost) {
    console.log('\nPush/WebSocket detectado:');
    console.log('Host:', diffusionHost);
    console.log('Observacao: estatisticas em tempo real parecem vir por Diffusion/WebSocket, nao por rota HTTP simples.');
  }
}
