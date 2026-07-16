const configuredBaseUrl = (process.env.BETLENS_PROVIDER_BASE_URL || 'https://apicomunidade.futpythontrader.com').replace(/\/$/, '');
const fonte = process.env.BETLENS_PROVIDER_SOURCE || 'bet365';
const sampleDate = process.env.BETLENS_PROVIDER_SAMPLE_DATE || new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());
const sampleLeague = process.env.BETLENS_PROVIDER_SAMPLE_LEAGUE || 'BRAZIL 1';
const sampleSeason = process.env.BETLENS_PROVIDER_SAMPLE_SEASON || String(new Date().getFullYear());

function authHeaders(mode) {
  const token = process.env.BETLENS_PROVIDER_API_TOKEN;
  if (!token) throw new Error('Preencha BETLENS_PROVIDER_API_TOKEN.');

  const headers = { Accept: 'application/json,text/plain,*/*' };
  if (mode === 'bearer') {
    headers.Authorization = token.startsWith('Bearer ') ? token : 'Bearer ' + token;
  } else if (mode === 'raw') {
    headers.Authorization = token;
  } else if (mode === 'x-api-key') {
    headers['X-API-Key'] = token;
  } else {
    headers.Authorization = token.startsWith('Token ') ? token : 'Token ' + token;
  }

  return headers;
}

function baseUrls() {
  return Array.from(new Set([
    configuredBaseUrl,
    'https://apicomunidade.futpythontrader.com',
    'https://futpythontrader.com',
    'https://www.futpythontrader.com',
    'https://api.futpythontrader.com',
  ]));
}

function candidateUrls(baseUrl) {
  return [
    baseUrl + '/api/dados/',
    baseUrl + '/api/dados/' + fonte + '/',
    baseUrl + '/api/dados/jogos-do-dia/' + fonte + '/datas/',
    baseUrl + '/api/dados/jogos-do-dia/' + fonte + '/' + sampleDate + '/',
    baseUrl + '/api/dados/' + fonte + '/?league=' + encodeURIComponent(sampleLeague) + '&season=' + encodeURIComponent(sampleSeason),
    baseUrl + '/api/dados/' + fonte + '?league=' + encodeURIComponent(sampleLeague) + '&season=' + encodeURIComponent(sampleSeason),
    baseUrl + '/api/jogos-do-dia/' + fonte + '/datas/',
    baseUrl + '/api/jogos-do-dia/' + fonte + '/' + sampleDate + '/',
    baseUrl + '/api/jogos/' + fonte + '/' + sampleDate + '/',
    baseUrl + '/api/' + fonte + '/jogos-do-dia/' + sampleDate + '/',
    baseUrl + '/api/' + fonte + '/dados/?league=' + encodeURIComponent(sampleLeague) + '&season=' + encodeURIComponent(sampleSeason),
  ];
}

async function inspectUrl(url, mode) {
  const response = await fetch(url, { headers: authHeaders(mode) });
  const raw = await response.text();
  let detail = raw.slice(0, 220).replace(/\s+/g, ' ').trim();
  const looksLikeLogin = /<title>Entrar|login|csrfmiddlewaretoken|type="password"/i.test(raw);

  try {
    const json = JSON.parse(raw);
    const type = Array.isArray(json) ? 'array' : typeof json;
    const keys = json && !Array.isArray(json) && typeof json === 'object' ? Object.keys(json).slice(0, 8).join(', ') : '';
    detail = type + (keys ? ' | chaves: ' + keys : '') + ' | inicio: ' + JSON.stringify(json).slice(0, 180);
  } catch {
    // Mantem o trecho textual para HTML/erro.
  }

  return {
    status: response.status,
    ok: response.ok && !looksLikeLogin,
    login: looksLikeLogin,
    detail,
  };
}

console.log('Diagnostico FutPythonTrader');
console.log('Base configurada:', configuredBaseUrl);
console.log('Fonte:', fonte);
console.log('Data amostra:', sampleDate);
console.log('');

for (const baseUrl of baseUrls()) {
  console.log('=== Testando base: ' + baseUrl + ' ===');
  for (const url of candidateUrls(baseUrl)) {
    for (const mode of ['token', 'bearer', 'raw', 'x-api-key']) {
      try {
        const result = await inspectUrl(url, mode);
        const label = result.ok ? 'OK ' : result.login ? 'LOGIN ' : 'ERRO ';
        console.log(label + result.status + ' [' + mode + '] - ' + url);
        console.log('  ' + result.detail);
      } catch (error) {
        console.log('FALHA [' + mode + '] - ' + url);
        console.log('  ' + String(error.message || error));
      }
    }
  }
  console.log('');
}
