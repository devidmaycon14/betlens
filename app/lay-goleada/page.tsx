'use client';

import { BetLensShell } from '@/components/BetLensShell';

const games = [
  {
    time: '15:00',
    league: 'Premier League',
    home: 'Arsenal',
    away: 'Chelsea',
    mercado: 'Lay 4x0 / 0x4',
    odd: '42.00',
    protecao: 'Alta',
    score: 92,
  },
  {
    time: '16:30',
    league: 'La Liga',
    home: 'Real Madrid',
    away: 'Valencia',
    mercado: 'Lay 5x0 / 0x5',
    odd: '65.00',
    protecao: 'Média',
    score: 86,
  },
  {
    time: '18:00',
    league: 'Serie A',
    home: 'Milan',
    away: 'Lazio',
    mercado: 'Lay 3x0 / 0x3',
    odd: '28.00',
    protecao: 'Alta',
    score: 83,
  },
  {
    time: '20:00',
    league: 'Brasileirão',
    home: 'Flamengo',
    away: 'Grêmio',
    mercado: 'Lay 4x1 / 1x4',
    odd: '55.00',
    protecao: 'Média',
    score: 79,
  },
];

export default function LayGoleadaPage() {
  return (
    <BetLensShell
      title="Lay Goleada"
      subtitle="Scanner premium para proteção contra placares improváveis de goleada."
    >
      <section className="hero">
        <div>
          <p>Radar de proteção</p>
          <h2>Melhores mercados para Lay Goleada</h2>
          <span>Leitura baseada em força ofensiva, equilíbrio e tendência de placar.</span>
        </div>

        <div className="hero-score">
          <span>Score Médio</span>
          <strong>85</strong>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2> Oportunidades Lay Goleada</h2>

          <div className="tabs">
            <span className="active">Todos</span>
            <span>Alta proteção</span>
            <span>Odds altas</span>
          </div>
        </div>

        <div className="table">
          {games.map((game) => (
            <div className="row" key={`${game.home}-${game.away}`}>
              <div>
                <strong>{game.time}</strong>
                <span>{game.league}</span>
              </div>

              <div>
                <h3>{game.home} x {game.away}</h3>
                <p>{game.mercado}</p>
              </div>

              <div className="metric">
                <span>Odd</span>
                <strong>{game.odd}</strong>
              </div>

              <div className="metric">
                <span>Proteção</span>
                <strong className="purple">{game.protecao}</strong>
              </div>

              <div className="score">
                {game.score}
              </div>

              <button>
                Analisar
              </button>
            </div>
          ))}
        </div>
      </section>

      <style jsx>{`
        .hero {
          margin-bottom: 22px;
          min-height: 190px;
          border-radius: 18px;
          border: 1px solid rgba(255,255,255,0.08);
          background:
            radial-gradient(circle at top, rgba(124,58,237,0.35), transparent 35%),
            linear-gradient(180deg,#121a2d,var(--bl-panel));
          padding: 28px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .hero p {
          margin: 0;
          color: var(--bl-gold);
          font-size: 14px;
          font-weight: 900;
          text-transform: uppercase;
        }

        .hero h2 {
          margin: 12px 0;
          font-size: 36px;
          font-weight: 900;
        }

        .hero span {
          color: var(--bl-muted);
        }

        .hero-score {
          width: 160px;
          height: 140px;
          border-radius: 18px;
          background: rgba(17,24,39,0.85);
          border: 1px solid rgba(255,255,255,0.06);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .hero-score span {
          font-size: 13px;
        }

        .hero-score strong {
          margin-top: 8px;
          font-size: 52px;
          color: var(--bl-green);
        }

        .panel {
          border-radius: 18px;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,0.08);
          background: var(--bl-panel);
        }

        .panel-header {
          height: 70px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }

        .panel-header h2 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
        }

        .tabs {
          display: flex;
          gap: 28px;
          color: var(--bl-muted);
          font-size: 14px;
          font-weight: 700;
        }

        .tabs .active {
          color: var(--bl-gold);
        }

        .row {
          min-height: 92px;
          display: grid;
          grid-template-columns: 140px 1fr 130px 130px 90px 120px;
          align-items: center;
          gap: 18px;
          padding: 0 24px;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          background: var(--bl-panel-2);
        }

        .row:nth-child(even) {
          background: #07131f;
        }

        .row strong {
          display: block;
          font-size: 16px;
        }

        .row span {
          display: block;
          margin-top: 6px;
          color: var(--bl-muted);
          font-size: 13px;
        }

        h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
        }

        p {
          margin: 6px 0 0;
          color: var(--bl-muted);
          font-size: 14px;
        }

        .metric {
          height: 58px;
          border-radius: 14px;
          background: var(--bl-surface);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .metric span {
          margin: 0;
          font-size: 12px;
        }

        .metric strong {
          margin-top: 5px;
          font-size: 22px;
        }

        .purple {
          color: var(--bl-gold);
        }

        .score {
          color: var(--bl-green);
          font-size: 26px;
          font-weight: 900;
          text-align: center;
        }

        button {
          height: 42px;
          border: 1px solid rgba(25,245,141,0.48);
          border-radius: 13px;
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          font-weight: 950;
          cursor: pointer;
          box-shadow: var(--bl-glow-green), inset 0 1px 0 rgba(255,255,255,0.28);
        }
      `}</style>
    </BetLensShell>
  );
}

