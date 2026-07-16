
export const FLASHSCORE_BASE_URL = (process.env.FLASHSCORE_BASE_URL || 'https://www.flashscore.com.br').replace(/\/+$/, '');

export function todaySaoPaulo() {
  const now = new Date();
  const sp = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  return sp.toISOString().slice(0, 10);
}

export async function fetchFlashscore(pathname, extraHeaders = {}) {
  const url = FLASHSCORE_BASE_URL + pathname;
  const response = await fetch(url, {
    headers: {
      'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,text/plain,*/*;q=0.8',
      'accept-language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'cache-control': 'no-cache',
      'pragma': 'no-cache',
      'referer': FLASHSCORE_BASE_URL + '/',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      ...extraHeaders,
    },
  });

  const text = await response.text();
  return {
    ok: response.ok,
    status: response.status,
    contentType: response.headers.get('content-type') || '',
    text,
    url,
  };
}

export function summarizeHtml(html) {
  const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map((match) => match[1]);
  const links = [...html.matchAll(/<link[^>]+href=["']([^"']+)["']/gi)].map((match) => match[1]);
  const possibleFeedMentions = [...html.matchAll(/(?:\/x\/feed\/|api|event|match|odds|standings|fixtures)[^"'<>\\s]*/gi)]
    .map((match) => match[0])
    .slice(0, 80);

  const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1].trim())
    .filter(Boolean)
    .slice(0, 5);

  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '';

  return {
    title,
    length: html.length,
    scripts: scripts.slice(0, 30),
    links: links.slice(0, 20),
    jsonLd,
    possibleFeedMentions,
    hasRenderedMatchesText: /ao vivo|placar|classifica/i.test(html),
  };
}
