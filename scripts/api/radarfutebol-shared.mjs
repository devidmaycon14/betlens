const DEFAULT_BASE_URL = 'https://www.radarfutebol.com';

export async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent': 'BetLens/1.0',
    },
  });
  const raw = await response.text();

  if (!response.ok) {
    throw new Error('Radar Futebol respondeu ' + response.status + ' em ' + url + '\n' + raw.slice(0, 500));
  }

  return raw;
}

export function radarUrl(input, baseUrl = process.env.BETLENS_RADARFUTEBOL_BASE_URL || DEFAULT_BASE_URL) {
  const text = String(input || '').trim();
  if (text.startsWith('http')) return text;
  if (!text) {
    throw new Error('Informe uma URL Radar Futebol. Exemplo: https://www.radarfutebol.com/radar/real-salt-lake-burnley/16289302');
  }
  return baseUrl.replace(/\/$/, '') + text;
}

export function decodeHtml(value) {
  return String(value || '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function extractLivewireSnapshots(html) {
  const snapshots = [];
  const pattern = /wire:snapshot="([^"]+)"/g;
  for (const match of html.matchAll(pattern)) {
    const decoded = decodeHtml(match[1]);
    try {
      snapshots.push(JSON.parse(decoded));
    } catch {
      snapshots.push({ raw: decoded });
    }
  }
  return snapshots;
}

export function extractRadarPage(html) {
  const snapshots = extractLivewireSnapshots(html);
  const radarSnapshot = snapshots.find((item) => item?.memo?.name === 'radar') || snapshots[0] || null;
  const data = radarSnapshot?.data || {};
  const iframeUrls = Array.from(html.matchAll(/<iframe[^>]+src="([^"]+)"/gi)).map((match) => decodeHtml(match[1]));
  const iframeUrl =
    iframeUrls.find((item) => item.includes('/scoreboards/app/football/')) ||
    data.linkWilliamhill ||
    iframeUrls[0] ||
    '';

  return {
    eventId: data.idEvento || extractLastPathNumber(html),
    williamHillId: data.idWilliamhill || idFromIframe(iframeUrl),
    homeName: data.timeCasa || '',
    awayName: data.timeFora || '',
    homeGoals: numberOrNull(data.golTimeCasaFt),
    awayGoals: numberOrNull(data.golTimeForaFt),
    title: data.title || '',
    iframeUrl,
    snapshots,
  };
}

export function extractIframeStatsTemplate(html) {
  const stats = [];
  const pattern = /<div[^>]+data-stat=([^ >]+)[\s\S]*?<span class=home>(.*?)<\/span>[\s\S]*?<span class=away>(.*?)<\/span>[\s\S]*?<span[^>]+data-translate=([^ >]+)>?([^<]*)/g;
  for (const match of html.matchAll(pattern)) {
    stats.push({
      key: stripQuotes(match[1]),
      home: cleanHtml(match[2]),
      away: cleanHtml(match[3]),
      labelKey: stripQuotes(match[4]),
      label: cleanHtml(match[5]) || stripQuotes(match[4]),
    });
  }
  return stats;
}

export function extractScriptUrls(html, pageUrl) {
  const base = new URL(pageUrl);
  const urls = [];
  for (const match of html.matchAll(/<script[^>]+src=([^ >]+)[^>]*>/g)) {
    const raw = stripQuotes(match[1]);
    if (raw.startsWith('//')) urls.push(base.protocol + raw);
    else urls.push(new URL(raw, base).toString());
  }
  return urls;
}

export function extractInterestingTokens(text) {
  const patterns = [
    /https?:\/\/[^"'\\\s)]+/g,
    /wss?:\/\/[^"'\\\s)]+/g,
    /["']\/?[A-Za-z0-9_./-]*(?:events|event|score|stat|api|feed|push|socket)[A-Za-z0-9_./-]*["']/g,
  ];
  const tokens = new Set();
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) tokens.add(stripQuotes(match[0]));
  }
  return Array.from(tokens).sort();
}

function idFromIframe(url) {
  try {
    return new URL(url).searchParams.get('eventId') || '';
  } catch {
    return '';
  }
}

function extractLastPathNumber(html) {
  const match = html.match(/\/(\d{5,})(?:["/?#]|$)/);
  return match ? match[1] : '';
}

function stripQuotes(value) {
  return String(value || '').replace(/^["']|["']$/g, '');
}

function cleanHtml(value) {
  return decodeHtml(String(value || '').replace(/<[^>]+>/g, '').trim());
}

function numberOrNull(value) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}
