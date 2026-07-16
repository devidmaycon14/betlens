'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { useDashboardGames, type DashboardGame } from '@/components/useDashboardGames';

function oddNumber(value?: string | number, fallback = 99) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function formatOdd(value?: string | number) {
  const parsed = oddNumber(value, 0);
  return parsed ? parsed.toFixed(2) : '-';
}

function goleadaRisk(game: DashboardGame) {
  const homeOdd = oddNumber(game.oddHome);
  const awayOdd = oddNumber(game.oddAway);
  const favoriteOdd = Math.min(homeOdd, awayOdd);
  const gap = Math.abs(homeOdd - awayOdd);
  const over25 = oddNumber(game.over25Odd, 2.2);

  const raw = 100 - favoriteOdd * 18 + gap * 5 + (over25 <= 1.7 ? 12 : over25 <= 2 ? 6 : 0);
  return Math.max(18, Math.min(94, Math.round(raw)));
}

function riskLabel(score: number) {
  if (score >= 76) return 'Risco alto';
  if (score >= 56) return 'Atenção';
  return 'Mais protegido';
}

function favorite(game: DashboardGame) {
  return oddNumber(game.oddHome) <= oddNumber(game.oddAway) ? game.home : game.away;
}

function timeLabel(game: DashboardGame) {
  if (game.status === 'LIVE') return game.minute || 'AO VIVO';
  if (game.status === 'FT') return 'Encerrado';
  return game.time || 'Horário a confirmar';
}

export default function LayGoleadaPage() {
  const { games, loading } = useDashboardGames();
  const rows = useMemo(() => {
    return games
      .map((game) => ({ ...game, risk: goleadaRisk(game), favorite: favorite(game) }))
      .sort((a, b) => b.risk - a.risk);
  }, [games]);

  return (
    <BetLensShell
      title="Lay Goleada"
      subtitle="Scanner premium para proteção contra placares improváveis de goleada."
    >
      <section className="goleada-page">
        <div className="goleada-head">
          <div>
            <span>Radar Lay Goleada</span>
            <h1>Jogos da Data</h1>
          </div>
          <strong>{loading ? 'Carregando' : rows.length + ' jogos'}</strong>
        </div>

        {loading ? (
          <section className="empty-panel">
            <span>BetLens Intelligence</span>
            <h2>Carregando jogos reais...</h2>
            <p>Buscando partidas da data selecionada.</p>
          </section>
        ) : rows.length === 0 ? (
          <section className="empty-panel">
            <span>BetLens Intelligence</span>
            <h2>Lay Goleada ainda sem jogos reais</h2>
            <p>Nenhuma partida encontrada para a data selecionada.</p>
          </section>
        ) : (
          <div className="goleada-list">
            {rows.map((game) => (
              <article className="goleada-card" key={game.id}>
                <div className="match-main">
                  <span>{timeLabel(game)}</span>
                  <strong>{game.home} <b>x</b> {game.away}</strong>
                  <small>{game.league}</small>
                </div>

                <div className="odds-row">
                  <span>1 <b>{formatOdd(game.oddHome)}</b></span>
                  <span>X <b>{formatOdd(game.oddDraw)}</b></span>
                  <span>2 <b>{formatOdd(game.oddAway)}</b></span>
                </div>

                <div className="risk-box">
                  <span>{riskLabel(game.risk)}</span>
                  <strong>{game.risk}/100</strong>
                  <small>Favorito: {game.favorite}</small>
                </div>

                <Link className={game.status === 'LIVE' ? 'analyze live' : 'analyze'} href={'/jogo/' + game.id}>
                  Analisar
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <style jsx>{`
        .goleada-page {
          display: grid;
          gap: 16px;
        }

        .goleada-head {
          border: 1px solid rgba(30, 232, 139, 0.24);
          border-radius: 18px;
          padding: 18px;
          background: linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98));
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
        }

        .goleada-head span,
        .empty-panel span {
          color: #e5d36a;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .goleada-head h1,
        .empty-panel h2 {
          margin: 6px 0 0;
          color: white;
        }

        .goleada-head strong {
          color: #19f58d;
          font-weight: 950;
        }

        .empty-panel {
          border: 1px solid rgba(30, 232, 139, 0.25);
          border-radius: 18px;
          padding: 24px;
          background: linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98));
        }

        .empty-panel p {
          margin: 8px 0 0;
          color: #9db6cc;
          font-weight: 800;
        }

        .goleada-list {
          display: grid;
          gap: 10px;
        }

        .goleada-card {
          border: 1px solid rgba(148, 163, 184, 0.18);
          border-radius: 14px;
          background: rgba(9, 27, 43, 0.86);
          padding: 14px;
          display: grid;
          grid-template-columns: 1.3fr 0.8fr 0.7fr auto;
          gap: 14px;
          align-items: center;
        }

        .match-main {
          display: grid;
          gap: 4px;
        }

        .match-main span,
        .match-main small,
        .risk-box span,
        .risk-box small {
          color: #9db6cc;
          font-size: 12px;
          font-weight: 850;
        }

        .match-main strong {
          color: white;
          font-size: 15px;
          font-weight: 950;
        }

        .match-main b {
          color: #e5d36a;
        }

        .odds-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 6px;
        }

        .odds-row span {
          min-height: 42px;
          border-radius: 10px;
          background: rgba(4, 12, 24, 0.72);
          display: grid;
          place-items: center;
          color: #9db6cc;
          font-size: 11px;
          font-weight: 900;
        }

        .odds-row b {
          color: #19f58d;
          font-size: 14px;
        }

        .risk-box {
          display: grid;
          gap: 3px;
        }

        .risk-box strong {
          color: #e5d36a;
          font-size: 18px;
          font-weight: 950;
        }

        .analyze {
          height: 40px;
          border-radius: 10px;
          background: #19f58d;
          color: #03100a;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0 16px;
          font-size: 12px;
          font-weight: 950;
          text-decoration: none;
        }

        .analyze.live {
          background: #e5d36a;
        }

        @media (max-width: 900px) {
          .goleada-card {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </BetLensShell>
  );
}
