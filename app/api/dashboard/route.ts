import { NextResponse } from 'next/server';
import PocketBase from 'pocketbase';
import { getTeamLogo } from '@/app/lib/team-logos';
import { liveStatsRows, readLiveStats } from '@/app/lib/live-stats';
import { formatSaoPauloMatchTime, saoPauloDateKey } from '@/app/lib/match-time';

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || 'http://127.0.0.1:8090';

type PocketRecord = {
  id: string;
  match_date?: string;
  league?: string;
  league_key?: string;
  country?: string;
  home_name?: string;
  away_name?: string;
  home_odd?: number;
  opening_home?: number;
  draw_odd?: number;
  opening_draw?: number;
  away_odd?: number;
  opening_away?: number;
  status?: string;
  match_odds_signal?: string;
  corners_signal?: string;
  ht_signal?: string;
  goals_signal?: string;
  goleada_signal?: string;
  general_diagnosis?: string;
  opening_over15?: number;
  opening_over25?: number;
  opening_btts?: number;
};

function brazilTodayKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function dateKey(value?: string) {
  if (!value) return '';
  return saoPauloDateKey(value);
}

function requestedDateKey(value: string | null) {
  if (!value || value === 'today') return brazilTodayKey();
  return value.slice(0, 10);
}

function isPastDateKey(value: string) {
  return Boolean(value) && value < brazilTodayKey();
}

function brazilCurrentMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  return hour * 60 + minute;
}

function matchMinutes(value?: string) {
  const time = formatMatchTime(value);
  const match = time.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isPastMatchDateTime(value?: string) {
  const key = dateKey(value);
  if (!key) return false;
  if (key < brazilTodayKey()) return true;
  if (key > brazilTodayKey()) return false;

  const startMinutes = matchMinutes(value);
  if (startMinutes === null) return false;
  return brazilCurrentMinutes() >= startMinutes + 130;
}

function currentWindowStartKey() {
  const today = new Date(brazilTodayKey() + 'T00:00:00');
  today.setDate(today.getDate() - 1);
  return today.toISOString().slice(0, 10);
}

function isInsideCurrentWindow(value: string) {
  return Boolean(value) && value >= currentWindowStartKey();
}

function dayOffsetFromToday(value: string | null) {
  if (!value || value === 'today') return 0;

  const today = new Date(brazilTodayKey() + 'T00:00:00');
  const selected = new Date(value.slice(0, 10) + 'T00:00:00');
  const diff = selected.getTime() - today.getTime();

  if (!Number.isFinite(diff)) return 0;
  return Math.round(diff / 86400000);
}

function normalizeStatus(record: PocketRecord) {
  const raw = [
    record.status,
    record.general_diagnosis,
    record.match_odds_signal,
    record.corners_signal,
    record.goals_signal,
    record.goleada_signal,
  ].map((value) => String(value || '')).join(' ').toUpperCase();
  if (raw.includes('LIVE') || raw.includes('AO VIVO')) return 'LIVE';
  if (raw.includes('FIN')) return 'FT';
  return 'PRE';
}

function liveMinute(record: PocketRecord) {
  const raw = [
    record.status,
    record.general_diagnosis,
    record.match_odds_signal,
    record.corners_signal,
    record.goals_signal,
    record.goleada_signal,
  ].map((value) => String(value || '')).join(' ');
  const match = raw.match(/(?:AO VIVO|LIVE)\s+(\d{1,3}(?:\+\d{1,2})?)/i);
  return match ? match[1] + "'" : 'LIVE';
}

function normalizeOptionalOdd(value: unknown) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 1 ? parsed.toFixed(2) : '';
}

function cleanSignal(value: unknown) {
  return String(value ?? '').replace(/_/g, ' ').trim();
}

function normalizeOdd(value: unknown) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 1 ? parsed.toFixed(2) : '-';
}

function formatMatchTime(value?: string) {
  return formatSaoPauloMatchTime(value);
}

function makeInsights(homeName: string, awayName: string) {
  return [
    {
      type: 'green',
      title: 'Leitura BetLens ativa!',
      text: `${homeName} x ${awayName} carregado na base interna.`,
    },
    {
      type: 'green',
      title: 'Mercado pronto para analise!',
      text: 'Odds e dados do jogo foram atualizados para leitura do dia.',
    },
    {
      type: 'yellow',
      title: 'Base real conectada!',
      text: 'A leitura usa apenas registros consolidados. Campos ausentes ficam vazios, sem inventar numeros.',
    },
  ];
}

function makeStatGroups(homeName: string, awayName: string, homeOdd: string, drawOdd: string, awayOdd: string, liveStats: ReturnType<typeof readLiveStats>) {
  const liveRows = liveStatsRows(liveStats, homeName, awayName);

  return [
    liveRows.length
      ? {
          title: 'Estatisticas Ao Vivo',
          rows: liveRows,
        }
      : null,
    {
      title: 'Probabilidades Match Odds',
      rows: [
        [`Vitoria ${homeName}`, homeOdd],
        ['Empate', drawOdd],
        [`Vitoria ${awayName}`, awayOdd],
        ['Status', 'Dados consolidados'],
      ],
    },
  ].filter(Boolean);
}

export async function GET(request: Request) {
  const pb = new PocketBase(PB_URL);
  const url = new URL(request.url);
  const selectedParam = url.searchParams.get('date');
  const selectedKey = requestedDateKey(selectedParam);

  try {
    const records = (await pb.collection('future_matches').getFullList({
      sort: 'match_date',
      perPage: 120,
    })) as unknown as PocketRecord[];

    const validRecords = records.filter(
      (record) => String(record.home_name || '').trim() && String(record.away_name || '').trim()
    );

    const currentRecords = validRecords.filter((record) => isInsideCurrentWindow(dateKey(record.match_date)));

    const availableDates = Array.from(new Set(currentRecords.map((record) => dateKey(record.match_date)).filter(Boolean))).sort();

    const selectedRecords = currentRecords.filter((record) => dateKey(record.match_date) === selectedKey);

    const source = [...selectedRecords].sort((a, b) => {
      const statusA = normalizeStatus(a) === 'LIVE' ? 'LIVE' : isPastMatchDateTime(a.match_date) ? 'FT' : normalizeStatus(a);
      const statusB = normalizeStatus(b) === 'LIVE' ? 'LIVE' : isPastMatchDateTime(b.match_date) ? 'FT' : normalizeStatus(b);
      const priority = { LIVE: 0, PRE: 1, FT: 2 } as const;
      const priorityA = priority[statusA as keyof typeof priority] ?? 1;
      const priorityB = priority[statusB as keyof typeof priority] ?? 1;

      if (priorityA !== priorityB) return priorityA - priorityB;
      return String(a.match_date || '').localeCompare(String(b.match_date || ''));
    });

    const games = source.map((record, index) => {
      const homeName = String(record.home_name || '').trim();
      const awayName = String(record.away_name || '').trim();
      const homeOdd = normalizeOdd(record.opening_home ?? record.home_odd);
      const drawOdd = normalizeOdd(record.opening_draw ?? record.draw_odd);
      const awayOdd = normalizeOdd(record.opening_away ?? record.away_odd);
      const normalizedStatus = normalizeStatus(record);
      const status = normalizedStatus === 'LIVE' ? 'LIVE' : isPastMatchDateTime(record.match_date) ? 'FT' : normalizedStatus;
      const minute = status === 'LIVE' ? liveMinute(record) : undefined;
      const matchDate = String(record.match_date || '');
      const liveStats = readLiveStats(record);

      return {
        id: record.id,
        league: String(record.league_key || record.league || 'Liga').replace(/_/g, ' ').trim(),
        country: String(record.country || '').trim(),
        home: homeName,
        away: awayName,
        homeLogo: getTeamLogo(homeName),
        awayLogo: getTeamLogo(awayName),
        time: status === 'LIVE' ? minute : formatMatchTime(matchDate),
        countdown: formatMatchTime(matchDate) === 'HorÃ¡rio a confirmar' ? 'Aguardando horÃ¡rio' : 'Sincronizado',
        oddHome: homeOdd,
        oddDraw: drawOdd,
        oddAway: awayOdd,
        status,
        minute,
        tag: status === 'LIVE' ? 'Jogo ao Vivo.' : status === 'FT' ? 'Encerrado.' : 'Pre-jogo.',
        matchOddsSignal: cleanSignal(record.match_odds_signal),
        cornersSignal: cleanSignal(record.corners_signal),
        htSignal: cleanSignal(record.ht_signal),
        goalsSignal: cleanSignal(record.goals_signal),
        goleadaSignal: cleanSignal(record.goleada_signal),
        generalDiagnosis: cleanSignal(record.general_diagnosis),
        over15Odd: normalizeOptionalOdd(record.opening_over15),
        over25Odd: normalizeOptionalOdd(record.opening_over25),
        bttsOdd: normalizeOptionalOdd(record.opening_btts),
        liveStats,
        insights: makeInsights(homeName, awayName),
        statGroups: makeStatGroups(homeName, awayName, homeOdd, drawOdd, awayOdd, liveStats),
      };
    });

    return NextResponse.json({ games, selectedDate: selectedKey, availableDates });
  } catch (error) {
    console.error('Erro ao buscar dashboard no PocketBase', error);
    return NextResponse.json({ games: [], selectedDate: selectedKey, availableDates: [] }, { status: 200 });
  }
}
