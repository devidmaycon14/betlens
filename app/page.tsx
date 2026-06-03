'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { countryLabels, type Game } from '@/app/data/games';

const MATCH_DURATION_MS = 130 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function toNumber(value?: string | number) {
  const number = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(number) ? number.toFixed(2) : '-';
}

function getGameStartMs(game: Game, nowMs: number) {
  if (!game.time || !nowMs) return Number.MAX_SAFE_INTEGER;

  const [hourText, minuteText = '0'] = game.time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return Number.MAX_SAFE_INTEGER;
  }

  const date = new Date(nowMs);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

function getMinuteNumber(minute?: string) {
  const match = String(minute ?? '').match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function isFinished(game: Game, nowMs: number) {
  const status = String(game.status ?? '').toUpperCase();

  if (['FT', 'FINISHED', 'ENDED', 'ENCERRADO'].includes(status)) {
    return true;
  }

  if (status === 'LIVE') {
    return false;
  }

  if (!nowMs) return false;

  const startMs = getGameStartMs(game, nowMs);
  return nowMs - startMs > MATCH_DURATION_MS;
}

function getPriority(game: Game, nowMs: number) {
  const status = String(game.status ?? '').toUpperCase();
  const startMs = getGameStartMs(game, nowMs);

  if (status === 'LIVE') {
    return 0 - getMinuteNumber(game.minute) / 1000;
  }

  if (!nowMs) return startMs;

  const distance = startMs - nowMs;
  if (distance >= 0) return 1000000000 + distance;

  return 2000000000 + Math.abs(distance);
}

function getStatusLabel(game: Game) {
  const status = String(game.status ?? '').toUpperCase();

  if (status === 'LIVE') {
    return game.minute ? `AO VIVO ${game.minute}` : 'AO VIVO';
  }

  return 'PRÉ-JOGO';
}

function getCountdownText(game: Game, nowMs: number) {
  const status = String(game.status ?? '').toUpperCase();

  if (status === 'LIVE') {
    return game.minute ? `Tempo: ${game.minute}` : 'Ao vivo agora';
  }

  if (!nowMs) {
    return game.countdown ? `Começa em ${game.countdown}` : 'Atualizando horário';
  }

  const startMs = getGameStartMs(game, nowMs);
  const diff = startMs - nowMs;

  if (diff <= 0) {
    return 'Início previsto agora';
  }

  if (diff > ONE_DAY_MS) {
    return game.time ? `Hoje às ${game.time}` : 'Jogo do dia';
  }

  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  return `Começa em ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function HomePage() {
  const [nowMs, setNowMs] = useState(0);
  const [pocketGames, setPocketGames] = useState<Game[]>([]);
  const [dashboardLoaded, setDashboardLoaded] = useState(false);
  const [selectedDashboardDate, setSelectedDashboardDate] = useState('today');

  useEffect(() => {
    const updateClock = () => setNowMs(Date.now());
    updateClock();

    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const readSelectedDate = () => {
      if (typeof window === 'undefined') return 'today';

      try {
        const stored = window.localStorage.getItem('betlens:shell:selected-date');
        return stored ? JSON.parse(stored) : 'today';
      } catch {
        return 'today';
      }
    };

    setSelectedDashboardDate(readSelectedDate());

    const handleDateChange = (event: Event) => {
      const nextDate = (event as CustomEvent<string>).detail || readSelectedDate();
      setSelectedDashboardDate(nextDate);
    };

    window.addEventListener('betlens:date-change', handleDateChange);
    window.addEventListener('storage', handleDateChange);

    return () => {
      window.removeEventListener('betlens:date-change', handleDateChange);
      window.removeEventListener('storage', handleDateChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const queryDate = encodeURIComponent(selectedDashboardDate || 'today');

    fetch('/api/dashboard?date=' + queryDate, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { games?: Game[] }) => {
        if (active && Array.isArray(data.games)) {
          setPocketGames(data.games);
          setDashboardLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setPocketGames([]);
          setDashboardLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedDashboardDate]);

  const dashboardGames = pocketGames;

  const visibleGames = useMemo(() => {
    const activeGames = dashboardGames.filter((game) => !isFinished(game, nowMs));
    return activeGames;
  }, [dashboardGames, nowMs]);

  const featuredGame = useMemo(() => {
    return [...visibleGames].sort((a, b) => getPriority(a, nowMs) - getPriority(b, nowMs))[0];
  }, [nowMs, visibleGames]);

  if (!featuredGame) {
    return (
      <BetLensShell title="Dashboard" subtitle="Jogos do dia com destaque automático e leitura premium BetLens.">
        <section style={{
          marginTop: 16,
          border: '1px solid rgba(30, 232, 139, 0.25)',
          borderRadius: 18,
          padding: 24,
          background: 'linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98))'
        }}>
          <span style={{ color: '#e5d36a', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>
            Radar BetLens
          </span>
          <h2 style={{ margin: '8px 0', fontSize: 24 }}>Nenhum jogo atual nesta data</h2>
          <p style={{ margin: 0, color: '#9db6cc', fontWeight: 800 }}>
            Os jogos antigos continuam salvos no PocketBase para estatísticas, mas não entram mais como oportunidade atual.
          </p>
          {!dashboardLoaded ? (
            <p style={{ margin: '12px 0 0', color: '#e5d36a', fontWeight: 800 }}>
              Conferindo conexão com o PocketBase...
            </p>
          ) : null}
        </section>
      </BetLensShell>
    );
  }

  const liveGames = visibleGames.filter((game) => String(game.status ?? '').toUpperCase() === 'LIVE');
  const nextGames = visibleGames.filter((game) => String(game.status ?? '').toUpperCase() !== 'LIVE');
  const orderedGames = [...liveGames, ...nextGames].sort((a, b) => getPriority(a, nowMs) - getPriority(b, nowMs));

  return (
    <BetLensShell title="Dashboard" subtitle="Jogos do dia com destaque automático e leitura premium BetLens.">
      <section className="dashboard-hero">
        <div className="hero-topline">
          <span>Destaque do Dia</span>
          <strong>{getStatusLabel(featuredGame)}</strong>
        </div>

        <div className="hero-main">
          <div className="team-card">
            {featuredGame.homeLogo ? <img src={featuredGame.homeLogo} alt={featuredGame.home} /> : null}
            <h2>{featuredGame.home}</h2>
            <span className="opening-odd">{toNumber(featuredGame.oddHome)}</span>
          </div>

          <div className="match-center">
            <span className="league-pill">
              {featuredGame.league}
              {featuredGame.country ? ` · ${countryLabels[featuredGame.country] || featuredGame.country}` : ''}
            </span>
            <strong>{featuredGame.time || '--:--'}</strong>
            <small>{getCountdownText(featuredGame, nowMs)}</small>
            <div className="vs">VS</div>
            <Link className="analysis-btn dashboard-premium-btn" href={`/jogo/${featuredGame.id}`}>
              Ver Análise
            </Link>
          </div>

          <div className="team-card">
            {featuredGame.awayLogo ? <img src={featuredGame.awayLogo} alt={featuredGame.away} /> : null}
            <h2>{featuredGame.away}</h2>
            <span className="opening-odd">{toNumber(featuredGame.oddAway)}</span>
          </div>
        </div>

        <div className="hero-odds" aria-label="Odds Match Odds">
          <div>
            <span>1</span>
            <strong>{toNumber(featuredGame.oddHome)}</strong>
          </div>
          <div>
            <span>X</span>
            <strong>{toNumber(featuredGame.oddDraw)}</strong>
          </div>
          <div>
            <span>2</span>
            <strong>{toNumber(featuredGame.oddAway)}</strong>
          </div>
        </div>
      </section>

      <section className="daily-panel">
        <div className="daily-header">
          <div>
            <span>Radar BetLens</span>
            <h2>Jogos do Dia</h2>
          </div>
          <p>
            {liveGames.length} ao vivo · {orderedGames.length} no radar
          </p>
        </div>

        <div className="games-list">
          {orderedGames.map((game) => (
            <article className={`game-row ${game.status === 'LIVE' ? 'is-live' : ''}`} key={game.id}>
              <div className="game-time">
                <strong>{game.status === 'LIVE' ? game.minute || 'LIVE' : game.time}</strong>
                <span>{game.league}</span>
              </div>

              <div className="game-teams">
                <div>
                  {game.homeLogo ? <img src={game.homeLogo} alt={game.home} /> : null}
                  <strong>{game.home}</strong>
                </div>
                <span>x</span>
                <div>
                  {game.awayLogo ? <img src={game.awayLogo} alt={game.away} /> : null}
                  <strong>{game.away}</strong>
                </div>
              </div>

              <div className="mini-odds">
                <span><small>1</small>{toNumber(game.oddHome)}</span>
                <span><small>X</small>{toNumber(game.oddDraw)}</span>
                <span><small>2</small>{toNumber(game.oddAway)}</span>
              </div>

              <Link className={`row-action dashboard-premium-btn ${game.status === 'LIVE' ? 'dashboard-live-btn betlens-live-action' : ''}`} href={`/jogo/${game.id}`}>
                Analisar
              </Link>
            </article>
          ))}
        </div>
      </section>

      <style jsx>{`
        .dashboard-hero {
          margin-top: 6px;
          border-radius: 18px;
          border: 1px solid var(--bl-line);
          padding: 20px 22px 18px;
          background:
            radial-gradient(circle at 50% 0%, rgba(30, 232, 139, 0.15), transparent 32%),
            radial-gradient(circle at 50% 60%, rgba(229, 211, 106, 0.12), transparent 36%),
            linear-gradient(180deg, rgba(11, 32, 49, 0.98), rgba(5, 14, 24, 0.98));
          box-shadow: var(--bl-shadow);
        }

        .hero-topline {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          letter-spacing: 0;
        }

        .hero-topline strong {
          border: 1px solid rgba(30, 232, 139, 0.45);
          border-radius: 999px;
          padding: 5px 10px;
          color: var(--bl-green);
          background: rgba(30, 232, 139, 0.08);
        }
        .hero-main {
          margin-top: 14px;
          display: grid;
          grid-template-columns: minmax(220px, 1fr) minmax(270px, 300px) minmax(220px, 1fr);
          gap: 18px;
          align-items: stretch;
        }
        .team-card,
        .match-center {
          min-height: 190px;
          border-radius: 18px;
          border: 1px solid rgba(30, 232, 139, 0.28);
          background: linear-gradient(135deg, rgba(12, 36, 54, 0.94), rgba(4, 14, 24, 0.96));
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          box-shadow:
            0 0 0 1px rgba(229, 211, 106, 0.06) inset,
            0 18px 44px rgba(0, 0, 0, 0.18);
        }

        .team-card img {
          width: 74px;
          height: 74px;
          object-fit: contain;
          filter: drop-shadow(0 14px 20px rgba(0, 0, 0, 0.36));
        }

        .team-card h2 {
          margin: 12px 0 10px;
          font-size: 19px;
          font-weight: 950;
          line-height: 1.05;
          max-width: 92%;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .opening-odd {
          min-width: 50px;
          height: 34px;
          border: 1px solid rgba(30, 232, 139, 0.5);
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 13px;
          font-weight: 950;
          background: rgba(1, 13, 21, 0.8);
        }

        .match-center {
          display: grid;
          grid-template-rows: auto auto auto 1fr auto;
          align-items: center;
          justify-items: center;
          gap: 8px;
          min-width: 0;
          padding: 14px 16px 16px;
          justify-content: stretch;
          overflow: hidden;
        }

        .league-pill {
          width: 100%;
          max-width: 238px;
          min-height: 44px;
          height: auto;
          border: 1px solid rgba(229, 211, 106, 0.48);
          border-radius: 15px;
          padding: 7px 10px;
          color: var(--bl-gold);
          background: rgba(229, 211, 106, 0.08);
          font-size: 10px;
          line-height: 1.13;
          font-weight: 950;
          display: flex;
          align-items: center;
          justify-content: center;
          white-space: normal;
          overflow: visible;
          text-overflow: clip;
          text-align: center;
          overflow-wrap: break-word;
          word-break: normal;
          flex: 0 0 auto;
        }

        .match-center > strong {
          font-size: 24px;
          line-height: 1;
          font-weight: 950;
          flex: 0 0 auto;
        }

        .match-center small {
          color: var(--bl-muted);
          font-size: 11px;
          line-height: 1.15;
          font-weight: 900;
          max-width: 170px;
          min-height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          flex: 0 0 auto;
        }

        .vs {
          font-size: 24px;
          line-height: 1;
          font-weight: 950;
          flex: 0 0 auto;
        }

        .analysis-btn,
        .row-action {
          position: relative;
          overflow: hidden;
          border: 1px solid rgba(30, 232, 139, 0.72);
          border-radius: 15px;
          background:
            linear-gradient(135deg, rgba(30, 232, 139, 0.98), rgba(229, 211, 106, 0.96));
          color: #03100a;
          font-size: 13px;
          font-weight: 950;
          text-decoration: none;
          text-align: center;
          box-shadow:
            0 0 0 1px rgba(229, 211, 106, 0.16) inset,
            0 12px 28px rgba(30, 232, 139, 0.18),
            0 0 30px rgba(229, 211, 106, 0.12);
          transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
        }

        .analysis-btn::before,
        .row-action::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(120deg, rgba(255, 255, 255, 0.34), transparent 42%);
          opacity: 0.34;
          pointer-events: none;
        }

        .analysis-btn:hover,
        .row-action:hover {
          transform: translateY(-1px);
          filter: saturate(1.08);
          box-shadow:
            0 0 0 1px rgba(229, 211, 106, 0.24) inset,
            0 16px 34px rgba(30, 232, 139, 0.24),
            0 0 36px rgba(229, 211, 106, 0.18);
        }
        .analysis-btn {
          width: 100%;
          max-width: 238px;
          height: 44px;
          padding: 0 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          justify-self: center;
          align-self: end;
          flex: 0 0 auto;
        }
        .match-center :global(a.dashboard-premium-btn.analysis-btn) {
          width: 100% !important;
          max-width: 238px !important;
          height: 44px !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          justify-self: center !important;
          align-self: end !important;
          padding: 0 18px !important;
          color: #02130b !important;
          text-align: center !important;
        }

        .hero-odds {
          margin: 16px auto 0;
          max-width: 520px;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }

        .hero-odds div {
          min-height: 52px;
          border-radius: 14px;
          border: 1px solid var(--bl-line-soft);
          background: rgba(7, 21, 34, 0.9);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }

        .hero-odds span,
        .mini-odds small {
          color: var(--bl-muted);
          font-size: 10px;
          font-weight: 950;
        }

        .hero-odds strong {
          margin-top: 4px;
          font-size: 18px;
          font-weight: 950;
        }

        .daily-panel {
          margin-top: 16px;
          border-radius: 18px;
          overflow: hidden;
          border: 1px solid var(--bl-line);
          background: rgba(5, 15, 25, 0.94);
        }

        .daily-header {
          min-height: 58px;
          padding: 12px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--bl-line-soft);
        }

        .daily-header span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .daily-header h2 {
          margin: 3px 0 0;
          font-size: 17px;
          font-weight: 950;
        }

        .daily-header p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 900;
        }

        .games-list {
          display: grid;
          gap: 0;
        }

        .game-row {
          min-height: 76px;
          padding: 10px 14px;
          display: grid;
          grid-template-columns: 130px 1fr 260px 120px;
          gap: 14px;
          align-items: center;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          background: rgba(8, 27, 42, 0.82);
        }

        .game-row:nth-child(even) {
          background: rgba(6, 20, 32, 0.9);
        }

        .game-row.is-live {
          background: linear-gradient(90deg, rgba(30, 232, 139, 0.13), rgba(8, 27, 42, 0.85));
        }

        .game-time strong {
          display: block;
          font-size: 14px;
          font-weight: 950;
        }

        .game-time span {
          display: block;
          margin-top: 4px;
          color: var(--bl-muted);
          font-size: 11px;
          font-weight: 800;
        }

        .game-teams {
          display: grid;
          grid-template-columns: minmax(120px, 1fr) 24px minmax(120px, 1fr);
          align-items: center;
          gap: 8px;
        }

        .game-teams > span {
          color: var(--bl-gold);
          text-align: center;
          font-weight: 950;
        }

        .game-teams div {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        .game-teams div:last-child {
          justify-content: flex-end;
        }

        .game-teams img {
          width: 25px;
          height: 25px;
          object-fit: contain;
          flex: 0 0 auto;
        }

        .game-teams strong {
          min-width: 0;
          font-size: 13px;
          font-weight: 950;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .mini-odds {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }

        .mini-odds span {
          min-height: 42px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(4, 14, 24, 0.82);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 12px;
          font-weight: 950;
        }

        .row-action {
          width: 118px;
          height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          justify-self: end;
        }

        @media (max-width: 980px) {
          .hero-main,
          .game-row {
            grid-template-columns: 1fr;
          }

          .game-teams {
            grid-template-columns: 1fr 24px 1fr;
          }
        }


        a.dashboard-live-btn {
          border-color: rgba(255, 70, 88, 0.82) !important;
          background: linear-gradient(135deg, #ff3048 0%, #df263a 52%, #f0c95d 100%) !important;
          color: #fff !important;
          box-shadow:
            0 0 0 1px rgba(240, 201, 93, 0.18) inset,
            0 12px 28px rgba(255, 48, 72, 0.25),
            0 0 30px rgba(255, 48, 72, 0.16) !important;
        }

        a.dashboard-live-btn:hover {
          filter: saturate(1.12) brightness(1.04) !important;
          box-shadow:
            0 0 0 1px rgba(240, 201, 93, 0.28) inset,
            0 16px 34px rgba(255, 48, 72, 0.32),
            0 0 38px rgba(255, 48, 72, 0.2) !important;
        }
      `}</style>

      <style jsx global>{`
        a.dashboard-premium-btn {
          position: relative !important;
          isolation: isolate !important;
          overflow: hidden !important;
          min-width: 112px !important;
          min-height: 42px !important;
          border: 1px solid rgba(30, 232, 139, 0.76) !important;
          border-radius: 15px !important;
          background: linear-gradient(135deg, #24f08b 0%, #44df8f 48%, #e5d36a 100%) !important;
          color: #02130b !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          justify-self: end !important;
          padding: 0 18px !important;
          font-size: 12px !important;
          font-weight: 950 !important;
          line-height: 1 !important;
          text-decoration: none !important;
          text-shadow: none !important;
          box-shadow:
            0 0 0 1px rgba(229, 211, 106, 0.22) inset,
            0 12px 28px rgba(30, 232, 139, 0.22),
            0 0 26px rgba(229, 211, 106, 0.12) !important;
          transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease !important;
        }

        a.dashboard-premium-btn::before {
          content: '' !important;
          position: absolute !important;
          inset: 0 !important;
          z-index: -1 !important;
          background: linear-gradient(120deg, rgba(255,255,255,0.38), transparent 44%) !important;
          opacity: 0.42 !important;
        }

        a.dashboard-premium-btn:hover {
          transform: translateY(-1px) !important;
          filter: saturate(1.1) brightness(1.03) !important;
          box-shadow:
            0 0 0 1px rgba(229, 211, 106, 0.32) inset,
            0 16px 34px rgba(30, 232, 139, 0.28),
            0 0 34px rgba(229, 211, 106, 0.18) !important;
        }
      `}</style>
    </BetLensShell>
  );
}
