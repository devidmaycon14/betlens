'use client';

import { BetLensShell } from '@/components/BetLensShell';

const games = [
  {
    time: '16:00',
    league: 'UEFA Champions League',
    home: 'Real Madrid',
    away: 'Manchester City',
    oddHome: '2.15',
    oddDraw: '3.60',
    oddAway: '2.85',
    value: 'Mandante',
    score: '+128',
  },
  {
    time: '13:30',
    league: 'Premier League',
    home: 'Arsenal',
    away: 'Tottenham',
    oddHome: '1.75',
    oddDraw: '3.80',
    oddAway: '4.20',
    value: 'Mandante',
    score: '+96',
  },
  {
    time: '15:00',
    league: 'Serie A',
    home: 'Juventus',
    away: 'Inter',
    oddHome: '2.40',
    oddDraw: '3.30',
    oddAway: '2.90',
    value: 'Empate',
    score: '+84',
  },
  {
    time: '17:15',
    league: 'La Liga',
    home: 'Barcelona',
    away: 'Sevilla',
    oddHome: '1.40',
    oddDraw: '4.75',
    oddAway: '6.80',
    value: 'Mandante',
    score: '+88',
  },
];

export default function MatchOddsPage() {
  return (
    <BetLensShell
      title="Match Odds"
      subtitle="ComparaÃ§Ã£o premium de odds 1X2 com leitura de valor da IA."
    >
      <section className="hero">
        <div>
          <p>Melhor valor encontrado</p>
          <h2>Real Madrid x Manchester City</h2>
          <span>UEFA Champions League - 16:00</span>
        </div>

        <div className="hero-odds">
          <div>
            <span>1</span>
            <strong>2.15</strong>
          </div>

          <div>
            <span>X</span>
            <strong>3.60</strong>
          </div>

          <div>
            <span>2</span>
            <strong>2.85</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2> Mercado Match Odds</h2>

          <div className="tabs">
            <span className="active">1X2</span>
            <span>Favoritos</span>
            <span>Underdogs</span>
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
                <h3>{game.home}</h3>
                <p>{game.away}</p>
              </div>

              <div className="odds">
                <div>
                  <span>1</span>
                  <strong>{game.oddHome}</strong>
                </div>

                <div>
                  <span>X</span>
                  <strong>{game.oddDraw}</strong>
                </div>

                <div>
                  <span>2</span>
                  <strong>{game.oddAway}</strong>
                </div>
              </div>

              <div className="value">
                {game.value}
              </div>

              <div className="score">
                {game.score}
              </div>

              <button>
                Ver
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

        .hero-odds {
          display: grid;
          grid-template-columns: repeat(3, 130px);
          gap: 14px;
        }

        .hero-odds div {
          height: 84px;
          border-radius: 16px;
          background: rgba(17,24,39,0.85);
          border: 1px solid rgba(255,255,255,0.06);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .hero-odds span {
          color: var(--bl-muted);
          font-size: 13px;
        }

        .hero-odds strong {
          margin-top: 6px;
          font-size: 28px;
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
          grid-template-columns: 140px 1fr 320px 120px 80px 90px;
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

        .odds {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }

        .odds div {
          height: 58px;
          border-radius: 14px;
          background: var(--bl-surface);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .odds span {
          margin: 0;
          font-size: 12px;
        }

        .odds strong {
          margin-top: 5px;
          font-size: 22px;
        }

        .value {
          border-radius: 999px;
          background: rgba(124,58,237,0.16);
          color: var(--bl-gold);
          padding: 10px 12px;
          font-size: 13px;
          font-weight: 900;
          text-align: center;
        }

        .score {
          color: var(--bl-green);
          font-size: 18px;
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

