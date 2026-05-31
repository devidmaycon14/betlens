'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { countryLabels, games } from '@/app/data/games';
import { usePersistentState } from '@/components/usePersistentState';

export default function PreLivePage() {
  const [selectedLeague, setSelectedLeague] = usePersistentState('betlens:pre-live:selected-league', 'Todas as Competições');
  const [selectedCountry, setSelectedCountry] = usePersistentState('betlens:pre-live:selected-country', 'Todos');
  const [search, setSearch] = usePersistentState('betlens:pre-live:search', '');
  const [openDropdown, setOpenDropdown] = useState(false);
  const [openLeagues, setOpenLeagues] = usePersistentState<Record<string, boolean>>('betlens:pre-live:open-leagues', {});

  const leagues = useMemo(() => {
    return ['Todas as Competições', ...Array.from(new Set(games.map((game) => game.league)))];
  }, []);

  const countries = useMemo(() => {
    return ['Todos', ...Array.from(new Set(games.map((game) => game.country).filter(Boolean))) as string[]];
  }, []);

  const filteredGames = useMemo(() => {
    return games.filter((game) => {
      const matchLeague = selectedLeague === 'Todas as Competições' || game.league === selectedLeague;
      const matchCountry = selectedCountry === 'Todos' || game.country === selectedCountry;
      const term = search.trim().toLowerCase();

      return (
        matchLeague &&
        matchCountry &&
        (term === '' ||
          game.home.toLowerCase().includes(term) ||
          game.away.toLowerCase().includes(term) ||
          game.league.toLowerCase().includes(term) ||
          String(game.country || '').toLowerCase().includes(term))
      );
    });
  }, [selectedLeague, selectedCountry, search]);

  const groupedGames = useMemo(() => {
    return filteredGames.reduce((acc: Record<string, typeof games>, game) => {
      if (!acc[game.league]) acc[game.league] = [];
      acc[game.league].push(game);
      return acc;
    }, {});
  }, [filteredGames]);

  const liveCount = games.filter((game) => game.status === 'LIVE').length;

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
    <BetLensShell title="Pré Live" subtitle="Scanner inteligente com jogos, ligas e análises pré-jogo.">
      <div className="prelive-page">
        <section className="hero-panel">
          <div>
            <span className="eyebrow">Radar pre-live</span>
            <h1>Partidas de Hoje</h1>
            <p>Análises completas com inteligência artificial para o pré live.</p>
          </div>

          <div className="summary-grid">
            <InfoCard label="Jogos Hoje" value={games.length} icon="J" />
            <InfoCard label="Ligas Disponíveis" value={leagues.length - 1} icon="L" />
            <InfoCard label="Jogos Ao Vivo" value={liveCount} icon="V" />
          </div>
        </section>

        <section className="country-strip">
          {countries.map((country) => {
            const active = selectedCountry === country;
            return (
              <button key={country} className={active ? 'country active' : 'country'} onClick={() => setSelectedCountry(country)}>
                {country === 'Todos' ? 'Todos' : countryLabels[country] || country}
              </button>
            );
          })}
        </section>

        <div className="filters-row">
          <div className="league-filter">
            <button className="select-button" onClick={() => setOpenDropdown(!openDropdown)}>
              {selectedLeague}
              <span>v</span>
            </button>

            {openDropdown && (
              <div className="dropdown">
                <input placeholder="Buscar competição..." />
                {leagues.map((league) => {
                  const active = selectedLeague === league;
                  return (
                    <button
                      key={league}
                      className={active ? 'league-option active' : 'league-option'}
                      onClick={() => {
                        setSelectedLeague(league);
                        setOpenDropdown(false);
                      }}
                    >
                      <span>{active ? 'ok' : ''}</span>
                      {league}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <input
            className="search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Procurar partida por time, país ou liga..."
          />
        </div>

        <div className="league-list">
          {Object.entries(groupedGames).map(([league, leagueGames]) => {
            const country = leagueGames[0]?.country || 'Competicao';
            const open = isLeagueOpen(league);

            return (
              <section className="league-card" key={league}>
                <button className="league-header" onClick={() => toggleLeague(league)}>
                  <div>
                    <strong>{league}</strong>
                    <p>{countryLabels[country] || country}</p>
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
                      <div className={isLive ? 'match-row live' : 'match-row'} key={game.id}>
                        <TeamLogo src={game.homeLogo} name={game.home} />
                        <div className={isLive ? 'match-time live live-time-global' : 'match-time'}>
                          {isLive ? game.minute || 'LIVE' : game.time || '--:--'}
                        </div>
                        <TeamLogo src={game.awayLogo} name={game.away} align="right" />
                        <div className="odds-box">
                          <Odd label="1" value={game.oddHome} />
                          <Odd label="X" value={game.oddDraw} />
                          <Odd label="2" value={game.oddAway} />
                        </div>
                        <Link className={isLive ? 'analyze live betlens-live-action' : 'analyze'} href={`/jogo/${game.id}`}>
                          Analisar
                        </Link>
                      </div>
                    );
                  })}
              </section>
            );
          })}
        </div>
      </div>

      <style jsx>{`
        .prelive-page {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .hero-panel,
        .country-strip,
        .league-card {
          border: 1px solid var(--bl-line);
          background: linear-gradient(180deg, rgba(16,34,53,0.92), rgba(7,19,31,0.96));
        }

        .hero-panel {
          border-radius: var(--bl-radius);
          padding: 13px 16px;
          background:
            linear-gradient(135deg, rgba(37,209,127,0.13), rgba(214,178,94,0.08)),
            var(--bl-panel-2);
          display: grid;
          grid-template-columns: 1fr 1.2fr;
          gap: 18px;
          align-items: center;
          min-height: 0;
        }

        .eyebrow {
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 900;
          text-transform: uppercase;
        }

        .hero-panel h1 {
          margin: 8px 0 0;
          color: white;
          font-size: 24px;
          line-height: 1;
          font-weight: 900;
        }

        .hero-panel p {
          margin: 8px 0 0;
          color: var(--bl-muted);
          font-size: 13px;
        }

        .summary-grid {
          grid-template-columns: repeat(5, 1fr);
          border-radius: 16px;
          padding: 8px;
        }

                .country.active {
          border-color: rgba(25,245,141,0.56);
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.28);
        }

        .country-strip {
          border-radius: 16px;
          padding: 8px;
          display: flex;
          gap: 8px;
          overflow: hidden;
          align-items: center;
        }

        .country {
          min-width: 112px;
          height: 36px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 11px;
          padding: 0 12px;
          background: rgba(255,255,255,0.035);
          color: white;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
        }

        .filters-row {
          display: grid;
          grid-template-columns: 235px 1fr;
          gap: 10px;
          position: relative;
        }

        .league-filter {
          position: relative;
        }

        .select-button,
        .search-input {
          width: 100%;
          height: 38px;
          border-radius: 11px;
          background: linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.018));
          color: white;
          border: 1px solid var(--bl-line);
          padding: 0 13px;
          font-size: 12px;
          font-weight: 800;
          outline: none;
        }

        .select-button {
          cursor: pointer;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .dropdown {
          position: absolute;
          top: 50px;
          left: 0;
          width: 320px;
          z-index: 20;
          border-radius: 14px;
          background: #07131f;
          border: 1px solid var(--bl-line);
          padding: 10px;
          box-shadow: var(--bl-shadow);
        }

        .dropdown input {
          width: 100%;
          height: 36px;
          border-radius: 13px;
          background: #0d1d2a;
          border: 1px solid var(--bl-line-soft);
          color: white;
          padding: 0 12px;
          font-size: 12px;
          outline: none;
          margin-bottom: 8px;
        }

        .league-option {
          width: 100%;
          min-height: 40px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: #d1d5db;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 10px;
          text-align: left;
        }

        .league-option.active {
          background: var(--bl-green-soft);
          color: var(--bl-green);
        }

        .league-option span {
          width: 18px;
          color: var(--bl-green);
          font-size: 10px;
        }

        .league-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .league-card {
          min-height: 0;
          border-radius: 16px;
          overflow: hidden;
        }

        .league-header {
          width: 100%;
          height: 42px;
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
          font-weight: 900;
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
          min-width: 23px;
          height: 23px;
          border-radius: 8px;
          background: var(--bl-green-soft);
          color: var(--bl-green);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 900;
        }

        .chevron {
          color: var(--bl-gold);
          font-size: 12px;
          font-weight: 900;
          transition: transform 0.16s ease;
        }

        .chevron.open {
          transform: rotate(180deg);
        }

        .match-row {
          min-height: 42px;
          padding: 6px 14px;
          display: grid;
          grid-template-columns: 1.1fr 86px 1.1fr 154px 100px;
          align-items: center;
          gap: 10px;
          background: #07131f;
          border-top: 1px solid var(--bl-line-soft);
        }

        .match-row.live {
          background: rgba(37,209,127,0.10);
        }

        .match-time {
          text-align: center;
          color: #cbd5e1;
          font-size: 12px;
          font-weight: 900;
        }

        .match-time.live {
          font-weight: 950;
        }

        .odds-box {
          height: 34px;
          border-radius: 12px;
          background: #0d1d2a;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          text-align: center;
          align-items: center;
        }

        :global(.analyze) {
          height: 34px;
          min-width: 92px;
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

        @media (max-width: 900px) {
          .prelive-page {
            height: auto;
            display: flex;
            flex-direction: column;
            overflow: visible;
          }

          .hero-panel,
          .summary-grid,
          .filters-row,
          .match-row {
            grid-template-columns: 1fr;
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
          border-radius: 13px;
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
          font-weight: 900;
        }

        strong {
          display: block;
          color: white;
          font-size: 18px;
        }

        p {
          margin: 2px 0 0;
          color: var(--bl-muted);
          font-size: 11px;
        }
      `}</style>
    </div>
  );
}

function TeamLogo({
  src,
  name,
  align = 'left',
}: {
  src?: string;
  name: string;
  align?: 'left' | 'right';
}) {
  return (
    <div className="team">
      {src ? <img src={src} alt={name} /> : <div className="placeholder" />}
      <span>{name}</span>

      <style jsx>{`
        .team {
          display: flex;
          flex-direction: ${align === 'right' ? 'row-reverse' : 'row'};
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        img,
        .placeholder {
          width: 27px;
          height: 27px;
          object-fit: contain;
          flex-shrink: 0;
        }

        .placeholder {
          border-radius: 999px;
          background: var(--bl-elevated);
        }

        span {
          color: white;
          font-weight: 850;
          font-size: 12px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 150px;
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
          font-weight: 800;
        }

        strong {
          display: block;
          color: white;
          font-size: 12px;
        }
      `}</style>
    </div>
  );
}



