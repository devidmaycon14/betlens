'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { usePersistentState } from '@/components/usePersistentState';

type PreLiveGame = {
  id: string;
  league: string;
  country?: string;
  home: string;
  away: string;
  homeLogo?: string;
  awayLogo?: string;
  time?: string;
  oddHome?: string | number;
  oddDraw?: string | number;
  oddAway?: string | number;
  status?: 'PRE' | 'LIVE' | 'FT' | string;
  minute?: string;
  tag?: string;
  matchOddsSignal?: string;
  cornersSignal?: string;
  htSignal?: string;
  goalsSignal?: string;
  goleadaSignal?: string;
  generalDiagnosis?: string;
  over15Odd?: string;
  over25Odd?: string;
  bttsOdd?: string;
};

type DashboardResponse = {
  games?: PreLiveGame[];
  selectedDate?: string;
  availableDates?: string[];
};

const leagueDefault = 'Todas as Competições';

const countryLabels: Record<string, string> = {
  argentina: 'Argentina',
  brazil: 'Brasil',
  brasil: 'Brasil',
  chile: 'Chile',
  colombia: 'Colômbia',
  england: 'Inglaterra',
  inglaterra: 'Inglaterra',
  germany: 'Alemanha',
  alemanha: 'Alemanha',
  italy: 'Itália',
  italia: 'Itália',
  portugal: 'Portugal',
  spain: 'Espanha',
  espanha: 'Espanha',
  uruguay: 'Uruguai',
};

function storedDate() {
  if (typeof window === 'undefined') return 'today';
  return window.localStorage.getItem('betlens:shell:selected-date') || 'today';
}

function cleanLabel(value?: string) {
  const text = String(value || '').trim();
  return text || 'Sem informação';
}

function countryName(value?: string) {
  const key = String(value || '').toLowerCase().trim();
  return countryLabels[key] || cleanLabel(value || 'Competição');
}

function statusLabel(game: PreLiveGame) {
  if (game.status === 'LIVE') return game.minute || game.time || 'AO VIVO';
  if (game.status === 'FT') return 'Encerrado';
  return game.time || 'Horário a confirmar';
}

function signalTone(value?: string) {
  const text = String(value || '').toLowerCase();
  if (!text) return 'neutral';
  if (text.includes('forte') || text.includes('alta') || text.includes('bom') || text.includes('sim')) return 'green';
  if (text.includes('risco') || text.includes('cuidado') || text.includes('baixa') || text.includes('não') || text.includes('nao')) return 'red';
  if (text.includes('médio') || text.includes('medio') || text.includes('aguardar') || text.includes('moderado')) return 'gold';
  return 'green';
}

export default function PreLivePage() {
  const [selectedLeague, setSelectedLeague] = usePersistentState('betlens:pre-live:selected-league', leagueDefault);
  const [selectedCountry, setSelectedCountry] = usePersistentState('betlens:pre-live:selected-country', 'Todos');
  const [search, setSearch] = usePersistentState('betlens:pre-live:search', '');
  const [openLeagues, setOpenLeagues] = usePersistentState<Record<string, boolean>>('betlens:pre-live:open-leagues', {});
  const [selectedDate, setSelectedDate] = useState('today');
  const [games, setGames] = useState<PreLiveGame[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedDate(storedDate());

    const onDateChange = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setSelectedDate(detail || storedDate());
    };

    window.addEventListener('betlens:date-change', onDateChange);
    window.addEventListener('storage', onDateChange);

    return () => {
      window.removeEventListener('betlens:date-change', onDateChange);
      window.removeEventListener('storage', onDateChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetch('/api/dashboard?date=' + encodeURIComponent(selectedDate), { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: DashboardResponse) => {
        if (active) setGames(Array.isArray(data.games) ? data.games : []);
      })
      .catch(() => {
        if (active) setGames([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate]);

  const leagues = useMemo(() => {
    return [leagueDefault, ...Array.from(new Set(games.map((game) => cleanLabel(game.league))))];
  }, [games]);

  const countries = useMemo(() => {
    const list = games.map((game) => countryName(game.country)).filter(Boolean);
    return ['Todos', ...Array.from(new Set(list))];
  }, [games]);

  const filteredGames = useMemo(() => {
    const term = search.trim().toLowerCase();

    return games.filter((game) => {
      const country = countryName(game.country);
      const matchLeague = selectedLeague === leagueDefault || cleanLabel(game.league) === selectedLeague;
      const matchCountry = selectedCountry === 'Todos' || country === selectedCountry;
      const matchTerm =
        term === '' ||
        game.home.toLowerCase().includes(term) ||
        game.away.toLowerCase().includes(term) ||
        cleanLabel(game.league).toLowerCase().includes(term) ||
        country.toLowerCase().includes(term);

      return matchLeague && matchCountry && matchTerm;
    });
  }, [games, search, selectedCountry, selectedLeague]);

  const groupedGames = useMemo(() => {
    return filteredGames.reduce((acc: Record<string, PreLiveGame[]>, game) => {
      const league = cleanLabel(game.league);
      if (!acc[league]) acc[league] = [];
      acc[league].push(game);
      return acc;
    }, {});
  }, [filteredGames]);

  const liveCount = games.filter((game) => game.status === 'LIVE').length;
  const leagueCount = new Set(games.map((game) => cleanLabel(game.league))).size;

  function toggleLeague(league: string) {
    setOpenLeagues((current) => ({
      ...current,
      [league]: !(current[league] ?? true),
    }));
  }

  function isLeagueOpen(league: string) {
    return openLeagues[league] ?? true;
  }

  return (
    <BetLensShell title="Pré Live" subtitle="Scanner inteligente com jogos reais, ligas e estatísticas pré-jogo.">
      <div className="prelive-page">
        <section className="hero-panel">
          <div>
            <span className="eyebrow">Radar Pré-Live</span>
            <h1>Partidas da Data</h1>
            <p>Jogos sincronizados pelo PocketBase com odds e acesso à análise individual.</p>
          </div>

          <div className="summary-grid">
            <InfoCard label="Jogos na data" value={games.length} icon="J" />
            <InfoCard label="Ligas disponíveis" value={leagueCount} icon="L" />            <InfoCard label="Ao vivo" value={liveCount} icon="V" />
          </div>
        </section>

        <section className="country-strip">
          {countries.map((country) => (
            <button
              key={country}
              className={selectedCountry === country ? 'country active' : 'country'}
              onClick={() => setSelectedCountry(country)}
              type="button"
            >
              {country}
            </button>
          ))}
        </section>

        <div className="filters-row">
          <select className="select-button" value={selectedLeague} onChange={(event) => setSelectedLeague(event.target.value)}>
            {leagues.map((league) => (
              <option key={league} value={league}>
                {league}
              </option>
            ))}
          </select>

          <input
            className="search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Procurar partida por time, país ou liga..."
          />
        </div>

        {loading ? (
          <section className="empty-panel">
            <span>BetLens Intelligence</span>
            <h2>Carregando jogos e estatísticas...</h2>
            <p>Buscando os dados reais no PocketBase.</p>
          </section>
        ) : Object.entries(groupedGames).length === 0 ? (
          <section className="empty-panel">
            <span>BetLens Intelligence</span>
            <h2>Nenhum jogo encontrado nesta data</h2>
            <p>Troque a data no topo ou aguarde a próxima sincronização da base.</p>
          </section>
        ) : (
          <div className="league-list">
            {Object.entries(groupedGames).map(([league, leagueGames]) => {
              const country = countryName(leagueGames[0]?.country);
              const open = isLeagueOpen(league);

              return (
                <section className="league-card" key={league}>
                  <button className="league-header" onClick={() => toggleLeague(league)} type="button">
                    <div>
                      <strong>{league}</strong>
                      <p>{country}</p>
                    </div>
                    <div className="league-actions">
                      <span className="count">{leagueGames.length}</span>
                      <span className={open ? 'chevron open' : 'chevron'}>v</span>
                    </div>
                  </button>

                  {open &&
                    leagueGames.map((game) => {
                      const isLive = game.status === 'LIVE';
                      return (
                        <article className={isLive ? 'match-row live' : 'match-row'} key={game.id}>
                          <div className="time-block">
                            <strong className={isLive ? 'live-time' : ''}>{statusLabel(game)}</strong>
                            <span>{game.status === 'FT' ? 'Encerrado' : isLive ? 'Ao vivo' : 'Pré-jogo'}</span>
                          </div>

                          <TeamName name={game.home} logo={game.homeLogo} />
                          <span className="versus">x</span>
                          <TeamName name={game.away} logo={game.awayLogo} align="right" />

                          <div className="odds-box">
                            <Odd label="1" value={game.oddHome} />
                            <Odd label="X" value={game.oddDraw} />
                            <Odd label="2" value={game.oddAway} />
                          </div>
<Link className={isLive ? 'analyze live' : 'analyze'} href={'/jogo/' + game.id}>
                            Analisar
                          </Link>
                        </article>
                      );
                    })}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <style jsx>{`
        .prelive-page {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .hero-panel,
        .country-strip,
        .league-card,
        .empty-panel {
          border: 1px solid var(--bl-line);
          background: linear-gradient(180deg, rgba(16,34,53,0.92), rgba(7,19,31,0.96));
        }

        .hero-panel {
          border-radius: var(--bl-radius);
          padding: 14px 16px;
          background:
            linear-gradient(135deg, rgba(37,209,127,0.14), rgba(214,178,94,0.08)),
            var(--bl-panel-2);
          display: grid;
          grid-template-columns: 0.95fr 1.55fr;
          gap: 18px;
          align-items: center;
        }

        .eyebrow,
        .empty-panel span {
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .hero-panel h1,
        .empty-panel h2 {
          margin: 7px 0 0;
          color: white;
          font-size: 25px;
          line-height: 1;
          font-weight: 950;
        }

        .hero-panel p,
        .empty-panel p {
          margin: 8px 0 0;
          color: var(--bl-muted);
          font-size: 13px;
          font-weight: 750;
        }

        .summary-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }

        .country-strip {
          border-radius: 16px;
          padding: 8px;
          display: flex;
          gap: 8px;
          overflow-x: auto;
        }

        .country {
          min-width: 112px;
          height: 36px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          padding: 0 12px;
          background: rgba(255,255,255,0.035);
          color: white;
          font-size: 12px;
          font-weight: 950;
          cursor: pointer;
        }

        .country.active {
          border-color: rgba(25,245,141,0.56);
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.28);
        }

        .filters-row {
          display: grid;
          grid-template-columns: 245px 1fr;
          gap: 10px;
        }

        .select-button,
        .search-input {
          width: 100%;
          height: 38px;
          border-radius: 12px;
          background: linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.018));
          color: white;
          border: 1px solid var(--bl-line);
          padding: 0 13px;
          font-size: 12px;
          font-weight: 850;
          outline: none;
        }

        .select-button option {
          color: #07131f;
        }

        .empty-panel {
          border-radius: 18px;
          padding: 24px;
        }

        .league-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .league-card {
          border-radius: 16px;
          overflow: hidden;
        }

        .league-header {
          width: 100%;
          height: 44px;
          padding: 0 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(255,255,255,0.025);
          border: 0;
          cursor: pointer;
          text-align: left;
        }

        .league-header strong {
          color: white;
          font-size: 15px;
          font-weight: 950;
        }

        .league-header p {
          margin: 3px 0 0;
          color: var(--bl-muted);
          font-size: 11px;
        }

        .league-actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .count {
          min-width: 24px;
          height: 24px;
          border-radius: 9px;
          background: var(--bl-green-soft);
          color: var(--bl-green);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 950;
        }

        .chevron {
          color: var(--bl-gold);
          font-size: 12px;
          font-weight: 950;
          transition: transform 0.16s ease;
        }

        .chevron.open {
          transform: rotate(180deg);
        }

        .match-row {
          min-height: 76px;
          padding: 9px 14px;
          display: grid;
          grid-template-columns: 82px 1fr 18px 1fr 160px 102px;
          align-items: center;
          gap: 10px;
          background: #07131f;
          border-top: 1px solid var(--bl-line-soft);
        }

        .match-row.live {
          background: rgba(37,209,127,0.10);
        }

        .time-block {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .time-block strong {
          color: white;
          font-size: 13px;
          font-weight: 950;
        }

        .time-block span {
          color: var(--bl-muted);
          font-size: 11px;
          font-weight: 800;
        }

        .live-time {
          color: #ff3b4f !important;
          text-shadow: 0 0 18px rgba(255,59,79,0.45);
        }

        .versus {
          color: var(--bl-gold);
          font-size: 12px;
          font-weight: 950;
          text-align: center;
        }

        .odds-box {
          height: 38px;
          border-radius: 13px;
          background: #0d1d2a;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          text-align: center;
          align-items: center;
          border: 1px solid var(--bl-line-soft);
        }
:global(.analyze) {
          height: 36px;
          min-width: 96px;
          border-radius: 13px;
          border: 1px solid rgba(25,245,141,0.58);
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          font-size: 12px;
          line-height: 1;
          font-weight: 950;
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.30);
        }

        :global(.analyze.live) {
          border-color: rgba(255,77,93,0.48);
          background: linear-gradient(135deg, var(--bl-red), #b91c1c);
          color: white;
          box-shadow: 0 0 0 1px rgba(255,77,93,0.18), 0 0 24px rgba(255,77,93,0.15);
        }

        @media (max-width: 1100px) {
          .hero-panel,
          .filters-row,
          .match-row {
            grid-template-columns: 1fr;
          }

          .summary-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>
    </BetLensShell>
  );
}

function InfoCard({ label, value, icon }: { label: string; value: number; icon: string }) {
  return (
    <div className="info-card">
      <span>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>

      <style jsx>{`
        .info-card {
          border-radius: 14px;
          padding: 12px;
          background: rgba(255,255,255,0.045);
          display: flex;
          align-items: center;
          gap: 10px;
          border: 1px solid var(--bl-line-soft);
        }

        span {
          width: 24px;
          height: 24px;
          border-radius: 8px;
          background: var(--bl-gold-soft);
          color: var(--bl-gold);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 950;
        }

        strong {
          display: block;
          color: white;
          font-size: 18px;
          line-height: 1;
        }

        p {
          margin: 4px 0 0;
          color: var(--bl-muted);
          font-size: 11px;
        }
      `}</style>
    </div>
  );
}

function TeamName({ name, logo, align = 'left' }: { name: string; logo?: string; align?: 'left' | 'right' }) {
  return (
    <div className="team">
      {logo ? <img src={logo} alt={name} /> : <span className="mark">{name.slice(0, 2).toUpperCase()}</span>}
      <strong>{name}</strong>

      <style jsx>{`
        .team {
          display: flex;
          flex-direction: ${align === 'right' ? 'row-reverse' : 'row'};
          align-items: center;
          gap: 9px;
          min-width: 0;
          text-align: ${align};
        }

        img,
        .mark {
          width: 32px;
          height: 32px;
          object-fit: contain;
          flex-shrink: 0;
        }

        .mark {
          border-radius: 999px;
          background: linear-gradient(135deg, rgba(25,245,141,0.18), rgba(241,201,107,0.15));
          color: var(--bl-gold);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          font-weight: 950;
          border: 1px solid var(--bl-line-soft);
        }

        strong {
          color: white;
          font-weight: 950;
          font-size: 13px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  );
}

function Odd({ label, value }: { label: string; value?: string | number }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value || '-'}</strong>

      <style jsx>{`
        span {
          color: var(--bl-muted);
          font-size: 9px;
          font-weight: 850;
        }

        strong {
          display: block;
          color: white;
          font-size: 12px;
          font-weight: 950;
        }
      `}</style>
    </div>
  );
}

function Signal({ label, value }: { label: string; value?: string }) {
  const visible = cleanLabel(value || 'Aguardando dado');
  const tone = signalTone(value);

  return (
    <div className={'signal ' + tone}>
      <span>{label}</span>
      <strong>{visible}</strong>

      <style jsx>{`
        .signal {
          min-height: 34px;
          border-radius: 11px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(255,255,255,0.025);
          padding: 6px 9px;
          overflow: hidden;
        }

        .signal.green {
          border-color: rgba(25,245,141,0.24);
          background: rgba(25,245,141,0.08);
        }

        .signal.gold {
          border-color: rgba(241,201,107,0.28);
          background: rgba(241,201,107,0.08);
        }

        .signal.red {
          border-color: rgba(255,77,93,0.28);
          background: rgba(255,77,93,0.08);
        }

        span {
          display: block;
          color: var(--bl-gold);
          font-size: 9px;
          font-weight: 950;
          text-transform: uppercase;
        }

        strong {
          display: block;
          margin-top: 3px;
          color: white;
          font-size: 10px;
          line-height: 1.15;
          font-weight: 900;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  );
}
