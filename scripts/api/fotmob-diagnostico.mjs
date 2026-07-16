
const base = (process.env.FOTMOB_BASE_URL || 'https://www.fotmob.com/api').replace(/\/+$/, '');

function yyyymmdd(dateText) {
  return String(dateText).replace(/-/g, '');
}

function addDays(dateText, days) {
  const date = new Date(dateText + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function hit(label, url) {
  try {
    const response = await fetch(url, {
      headers: {
        'accept': 'application/json, text/plain, */*',
        'accept-language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        'cache-control': 'no-cache',
        'pragma': 'no-cache',
        'referer': 'https://www.fotmob.com/',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      },
    });

    const raw = await response.text();
    let json = null;
    try { json = JSON.parse(raw); } catch {}

    const leagues = Array.isArray(json?.leagues) ? json.leagues : [];
    console.log('');
    console.log('=== ' + label + ' ===');
    console.log('Status:', response.status);
    console.log('Content-Type:', response.headers.get('content-type'));
    console.log('URL:', url);
    console.log('Leagues:', leagues.length);

    if (json) {
      console.log('Chaves JSON:', Object.keys(json).join(', '));
      console.log(JSON.stringify(json, null, 2).slice(0, 1800));
    } else {
      console.log('HTML/texto:', raw.slice(0, 500));
    }
  } catch (error) {
    console.log('');
    console.log('=== ' + label + ' ===');
    console.log('ERRO:', error.message);
  }
}

const today = process.env.FOTMOB_TEST_DATE || new Date().toISOString().slice(0, 10);
const dates = [
  today,
  addDays(today, -1),
  addDays(today, -7),
  '2024-06-03',
  '2023-09-26',
];

console.log('Diagnostico FotMob');
console.log('Base:', base);

for (const date of dates) {
  const compact = yyyymmdd(date);
  await hit('matches date ' + compact, base + '/matches?date=' + compact);
  await hit('matches date ' + compact + ' com timezone', base + '/matches?date=' + compact + '&timezone=America%2FSao_Paulo');
}

await hit('allLeagues', base + '/allLeagues');
await hit('leagues', base + '/leagues');
