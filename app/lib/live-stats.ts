type LiveStatSource = {
  status?: string;
  match_odds_signal?: string;
  corners_signal?: string;
  goals_signal?: string;
  goleada_signal?: string;
  general_diagnosis?: string;
};

type StatPair = { home: number | null; away: number | null };

export type LiveStats = {
  minute?: string;
  possession?: StatPair;
  corners?: StatPair;
  shots?: StatPair;
  shotsOnGoal?: StatPair;
  shotsOffGoal?: StatPair;
  shotsBlocked?: StatPair;
  shotsInsideBox?: StatPair;
  shotsOutsideBox?: StatPair;
  dangerousAttacks?: StatPair;
  attacks?: StatPair;
  passAccuracy?: StatPair;
  ballSafe?: StatPair;
  goalAttempts?: StatPair;
  saves?: StatPair;
  throwIns?: StatPair;
  goalKicks?: StatPair;
  tackles?: StatPair;
  fouls?: StatPair;
  yellowCards?: StatPair;
  redCards?: StatPair;
  xg?: StatPair;
};

function textFrom(source: LiveStatSource) {
  return [
    source.status,
    source.match_odds_signal,
    source.corners_signal,
    source.goals_signal,
    source.goleada_signal,
    source.general_diagnosis,
  ].map((value) => String(value || '')).join('\n');
}

function parseNumber(value: string) {
  if (value === '-' || value.toLowerCase() === 'null') return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function latestPair(text: string, labels: string[]) {
  for (const label of labels) {
    const pattern = new RegExp(label + '\\s*:?\\s*(\\d+(?:[.,]\\d+)?|-|null)\\s*x\\s*(\\d+(?:[.,]\\d+)?|-|null)', 'gi');
    const matches = Array.from(text.matchAll(pattern));
    const match = matches.at(-1);
    if (match) {
      return {
        home: parseNumber(match[1]),
        away: parseNumber(match[2]),
      };
    }
  }

  return undefined;
}

export function readLiveStats(source: LiveStatSource): LiveStats | null {
  const text = textFrom(source);
  if (!text.trim()) return null;

  const minuteMatch = Array.from(text.matchAll(/(?:AO VIVO|LIVE)\s+(\d{1,3}(?:\+\d{1,2})?)/gi)).at(-1);
  const minute = minuteMatch ? minuteMatch[1] + "'" : undefined;
  const possession = latestPair(text, ['posse']);
  const corners = latestPair(text, ['escanteios']);
  const shots = latestPair(text, ['finalizacoes', 'finalizações']);
  const shotsOnGoal = latestPair(text, ['chutes no gol']);
  const shotsOffGoal = latestPair(text, ['chutes fora']);
  const shotsBlocked = latestPair(text, ['chutes bloqueados']);
  const shotsInsideBox = latestPair(text, ['chutes dentro da area', 'chutes dentro da área']);
  const shotsOutsideBox = latestPair(text, ['chutes fora da area', 'chutes fora da área']);
  const dangerousAttacks = latestPair(text, ['ataques perigosos']);
  const attacks = latestPair(text, ['ataques']);
  const passAccuracy = latestPair(text, ['precisao passes', 'precisão passes']);
  const ballSafe = latestPair(text, ['bola segura']);
  const goalAttempts = latestPair(text, ['tentativas de gol']);
  const saves = latestPair(text, ['defesas do goleiro']);
  const throwIns = latestPair(text, ['laterais']);
  const goalKicks = latestPair(text, ['tiros de meta']);
  const tackles = latestPair(text, ['desarmes']);
  const fouls = latestPair(text, ['faltas']);
  const yellowCards = latestPair(text, ['cartoes amarelos', 'cartões amarelos']);
  const redCards = latestPair(text, ['cartoes vermelhos', 'cartões vermelhos']);
  const xg = latestPair(text, ['xg']);
  const hasStats = [
    possession,
    corners,
    shots,
    shotsOnGoal,
    shotsOffGoal,
    shotsBlocked,
    shotsInsideBox,
    shotsOutsideBox,
    dangerousAttacks,
    attacks,
    passAccuracy,
    ballSafe,
    goalAttempts,
    saves,
    throwIns,
    goalKicks,
    tackles,
    fouls,
    yellowCards,
    redCards,
    xg,
  ].some(Boolean);

  if (!minute && !hasStats) return null;

  return {
    minute,
    possession,
    corners,
    shots,
    shotsOnGoal,
    shotsOffGoal,
    shotsBlocked,
    shotsInsideBox,
    shotsOutsideBox,
    dangerousAttacks,
    attacks,
    passAccuracy,
    ballSafe,
    goalAttempts,
    saves,
    throwIns,
    goalKicks,
    tackles,
    fouls,
    yellowCards,
    redCards,
    xg,
  };
}

export function liveStatsRows(stats: LiveStats | null | undefined, home: string, away: string) {
  if (!stats) return [];

  const rows: [string, string][] = [];
  if (stats.minute) rows.push(['Minuto ao vivo', stats.minute]);
  if (stats.possession) rows.push(['Posse de bola', formatPair(stats.possession, '%')]);
  if (stats.corners) rows.push(['Escanteios', formatPair(stats.corners)]);
  if (stats.shots) rows.push(['Finalizacoes', formatPair(stats.shots)]);
  if (stats.shotsOnGoal) rows.push(['Chutes no gol', formatPair(stats.shotsOnGoal)]);
  if (stats.shotsOffGoal) rows.push(['Chutes fora', formatPair(stats.shotsOffGoal)]);
  if (stats.shotsBlocked) rows.push(['Chutes bloqueados', formatPair(stats.shotsBlocked)]);
  if (stats.shotsInsideBox) rows.push(['Chutes dentro da area', formatPair(stats.shotsInsideBox)]);
  if (stats.shotsOutsideBox) rows.push(['Chutes fora da area', formatPair(stats.shotsOutsideBox)]);
  if (stats.dangerousAttacks) rows.push(['Ataques perigosos', formatPair(stats.dangerousAttacks)]);
  if (stats.attacks) rows.push(['Ataques', formatPair(stats.attacks)]);
  if (stats.passAccuracy) rows.push(['Precisao passes', formatPair(stats.passAccuracy, '%')]);
  if (stats.ballSafe) rows.push(['Bola segura', formatPair(stats.ballSafe)]);
  if (stats.goalAttempts) rows.push(['Tentativas de gol', formatPair(stats.goalAttempts)]);
  if (stats.saves) rows.push(['Defesas do goleiro', formatPair(stats.saves)]);
  if (stats.throwIns) rows.push(['Laterais', formatPair(stats.throwIns)]);
  if (stats.goalKicks) rows.push(['Tiros de meta', formatPair(stats.goalKicks)]);
  if (stats.tackles) rows.push(['Desarmes', formatPair(stats.tackles)]);
  if (stats.fouls) rows.push(['Faltas', formatPair(stats.fouls)]);
  if (stats.yellowCards) rows.push(['Cartoes amarelos', formatPair(stats.yellowCards)]);
  if (stats.redCards) rows.push(['Cartoes vermelhos', formatPair(stats.redCards)]);
  if (stats.xg) rows.push(['xG', formatPair(stats.xg)]);

  return rows.map(([label, value]) => {
    if (label === 'Minuto ao vivo') return [label, value] as [string, string];
    return [label, `${home} ${value} ${away}`] as [string, string];
  });
}

function formatPair(pair: StatPair, suffix = '') {
  return `${formatValue(pair.home, suffix)} x ${formatValue(pair.away, suffix)}`;
}

function formatValue(value: number | null, suffix: string) {
  return value === null ? '-' : String(value) + suffix;
}
