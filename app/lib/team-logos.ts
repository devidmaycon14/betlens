const LOGOS: Record<string, string> = {
  arsenal: 'https://crests.football-data.org/57.png',
  chelsea: 'https://crests.football-data.org/61.png',
  barcelona: 'https://crests.football-data.org/81.png',
  valencia: 'https://crests.football-data.org/95.png',
  milan: 'https://crests.football-data.org/98.png',
  'ac milan': 'https://crests.football-data.org/98.png',
  lazio: 'https://crests.football-data.org/110.png',
  bayern: 'https://crests.football-data.org/5.png',
  'bayern munich': 'https://crests.football-data.org/5.png',
  dortmund: 'https://crests.football-data.org/4.png',
  'borussia dortmund': 'https://crests.football-data.org/4.png',
  psg: 'https://crests.football-data.org/524.png',
  lyon: 'https://crests.football-data.org/523.png',
  juventus: 'https://crests.football-data.org/109.png',
  inter: 'https://crests.football-data.org/108.png',
  'inter milan': 'https://crests.football-data.org/108.png',
  'real madrid': 'https://crests.football-data.org/86.png',
  'manchester city': 'https://crests.football-data.org/65.png',
  'man city': 'https://crests.football-data.org/65.png',
  liverpool: 'https://crests.football-data.org/64.png',
  'manchester united': 'https://crests.football-data.org/66.png',
  'man united': 'https://crests.football-data.org/66.png',
  tottenham: 'https://crests.football-data.org/73.png',
  'atletico madrid': 'https://crests.football-data.org/78.png',
  sevilla: 'https://crests.football-data.org/559.png',
  napoli: 'https://crests.football-data.org/113.png',
  roma: 'https://crests.football-data.org/100.png',
};

function normalizeTeamName(name: string) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(fc|cf|sc|ac|afc|ec|fk|club|de|do|da)\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getTeamLogo(name: string) {
  const normalized = normalizeTeamName(name);
  return LOGOS[normalized] || LOGOS[String(name || '').toLowerCase()] || '';
}
