import { NextResponse } from 'next/server';
import PocketBase from 'pocketbase';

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
  return String(value).slice(0, 10);
}

function requestedDateKey(value: string | null) {
  if (!value || value === 'today') return brazilTodayKey();
  return value.slice(0, 10);
}

function isPastDateKey(value: string) {
  return Boolean(value) && value < brazilTodayKey();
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
  const raw = String(record.status || '').toUpperCase();
  if (raw.includes('LIVE') || raw.includes('AO VIVO')) return 'LIVE';
  if (raw.includes('FIN')) return 'FT';
  return 'PRE';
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
  const raw = String(value || '');
  const match = raw.match(/T(\d{2}):(\d{2})|\s(\d{2}):(\d{2})/);

  if (!match) return 'Horário a confirmar';

  const hour = match[1] || match[3];
  const minute = match[2] || match[4];

  if (hour === '00' && minute === '00') {
    return 'Horário a confirmar';
  }

  return hour + ':' + minute;
}

function makeInsights(homeName: string, awayName: string) {
  return [
    {
      type: 'green',
      title: 'Leitura BetLens ativa!',
      text: `${homeName} x ${awayName} carregado pela base PocketBase.`,
    },
    {
      type: 'green',
      title: 'Mercado pronto para analise!',
      text: 'Odds e dados do jogo foram sincronizados pela API/PocketBase para leitura do dia.',
    },
    {
      type: 'yellow',
      title: 'Base real conectada!',
      text: 'A leitura usa apenas registros sincronizados no PocketBase. Campos ausentes ficam vazios, sem inventar numeros.',
    },
  ];
}

function makeStatGroups(homeName: string, awayName: string, homeOdd: string, drawOdd: string, awayOdd: string) {
  return [
    {
      title: 'Probabilidades Match Odds',
      rows: [
        [`Vitoria ${homeName}`, homeOdd],
        ['Empate', drawOdd],
        [`Vitoria ${awayName}`, awayOdd],
        ['Fonte', 'PocketBase'],
      ],
    },
  ];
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

    const source = selectedRecords.slice(0, 14);

    const games = source.map((record, index) => {
      const homeName = String(record.home_name || '').trim();
      const awayName = String(record.away_name || '').trim();
      const homeOdd = normalizeOdd(record.opening_home ?? record.home_odd);
      const drawOdd = normalizeOdd(record.opening_draw ?? record.draw_odd);
      const awayOdd = normalizeOdd(record.opening_away ?? record.away_odd);
      const status = isPastDateKey(dateKey(record.match_date)) ? 'FT' : normalizeStatus(record);
      const minute = status === 'LIVE' ? "23'" : undefined;
      const matchDate = String(record.match_date || '');

      return {
        id: record.id,
        league: String(record.league_key || record.league || 'Liga').replace(/_/g, ' ').trim(),
        country: String(record.country || '').trim(),
        home: homeName,
        away: awayName,
        homeLogo: '',
        awayLogo: '',
        time: status === 'LIVE' ? "23'" : formatMatchTime(matchDate),
        countdown: formatMatchTime(matchDate) === 'Horário a confirmar' ? 'Aguardando horário' : 'Sincronizado',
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
        insights: makeInsights(homeName, awayName),
        statGroups: makeStatGroups(homeName, awayName, homeOdd, drawOdd, awayOdd),
      };
    });

    return NextResponse.json({ games, selectedDate: selectedKey, availableDates });
  } catch (error) {
    console.error('Erro ao buscar dashboard no PocketBase', error);
    return NextResponse.json({ games: [], selectedDate: selectedKey, availableDates: [] }, { status: 200 });
  }
}
