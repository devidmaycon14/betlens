'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { findGameById } from '@/app/data/games';

type Tab = 'ia' | 'estatisticas' | 'race' | 'confronto' | 'classificacao' | 'gols';

const tabs: { id: Tab; label: string }[] = [
  { id: 'ia', label: 'Análise I.A.' },
  { id: 'estatisticas', label: 'Estatísticas' },
  { id: 'race', label: 'Race 10' },
  { id: 'confronto', label: 'Confronto Direto' },
  { id: 'classificacao', label: 'Classificação' },
  { id: 'gols', label: 'Modo dos Gols' },
];

export default function GameDetailsPage() {
  const params = useParams<{ id: string }>();
  const game = findGameById(params.id);

  return (
    <main className="detail-page">
      <header className="topbar">
        <Link href="/pre-live" className="back">Voltar</Link>
        <div className="brand">
          <h1>I.A. MATCH ODDS - ANÁLISE PRÉ COMPLETA</h1>
          <strong>BetLens</strong>
        </div>
        <div className="actions">
          <button>Análise IA</button>
          <button>Live</button>
        </div>
      </header>

      <section className="hero">
        <div className="league">{game.league}</div>
        <div className="teams">
          <article>
            <img src={game.homeLogo} alt={game.home} />
            <h2>{game.home}</h2>
            <div><span>ODDS DE ABERTURA</span><b>{game.oddHome}</b></div>
          </article>

          <aside>
            <h3 className={game.status === 'LIVE' ? 'live-time' : ''}>{game.status === 'LIVE' ? game.minute || 'LIVE' : game.time}</h3>
            <p>Tempo: {game.countdown || '--:--:--'}</p>
            <div className="draw"><span>X</span><b>{game.oddDraw}</b></div>
            <strong>{game.tag || 'Jogo de Liga.'}</strong>
          </aside>

          <article>
            <img src={game.awayLogo} alt={game.away} />
            <h2>{game.away}</h2>
            <div><b>{game.oddAway}</b></div>
          </article>
        </div>
      </section>

      <nav className="market-buttons">
        <button className="active">Análise MatchOdds</button>
        <button>Análise Escalações</button>
        <button>Power Ranking e Valor Esperado</button>
        <button>Gols e Outros Mercados</button>
        <button>Pergunte ao Abel</button>
      </nav>

      <nav className="tabs">
        {tabs.map((tab) => (
          <button key={tab.id} className={tab.id === 'ia' ? 'active' : ''}>{tab.label}</button>
        ))}
      </nav>

      <section className="content">
        <h2>O que a Inteligência Artificial tem a dizer sobre este jogo?</h2>
        <div className="insights">
          {game.insights.map((item) => (
            <article className={item.type === 'yellow' ? 'yellow' : ''} key={item.title}>
              <strong>{item.title}</strong>
              <p>{item.text}</p>
            </article>
          ))}
        </div>

        <div className="stats">
          {game.statGroups.map((group) => (
            <article key={group.title}>
              <h3>{group.title}</h3>
              {group.rows.map(([label, value]) => (
                <div key={label}><span>{label}</span><b>{value}</b></div>
              ))}
            </article>
          ))}
        </div>
      </section>

      <style jsx>{`
        .detail-page {
          min-height: 100vh;
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.14), transparent 28%),
            radial-gradient(circle at 85% 3%, rgba(231,211,91,0.11), transparent 24%),
            #02070d;
          color: white;
          font-family: Arial, sans-serif;
        }

        .topbar {
          height: 58px;
          border-bottom: 1px solid rgba(231,211,91,0.26);
          display: grid;
          grid-template-columns: 180px 1fr 190px;
          align-items: center;
          padding: 0 16px;
          background: rgba(2,7,13,0.86);
        }

        .back,
        .actions button,
        .market-buttons button.active,
        .tabs button.active {
          border: 1px solid rgba(25,245,141,0.72);
          background: linear-gradient(135deg, #19f58d, #4ade80 48%, #e7d35b);
          color: #03100a;
          box-shadow: 0 0 24px rgba(25,245,141,0.20);
        }

        .back {
          width: max-content;
          min-width: 92px;
          height: 32px;
          border-radius: 999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          font-size: 12px;
          font-weight: 950;
        }

        .brand {
          text-align: center;
        }

        .brand h1 {
          margin: 0;
          font-size: 16px;
          line-height: 1;
          font-weight: 950;
        }

        .brand strong {
          display: block;
          margin-top: 8px;
          color: #19f58d;
          font-size: 14px;
        }

        .actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }

        .actions button {
          height: 30px;
          border-radius: 999px;
          padding: 0 14px;
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .hero {
          max-width: 1460px;
          margin: 0 auto;
          padding: 18px 16px 14px;
        }

        .league {
          width: max-content;
          margin: 0 auto 10px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.28);
          background: rgba(9,27,43,0.88);
          color: white;
          padding: 8px 18px;
          font-weight: 950;
        }

        .teams {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 230px minmax(0, 1fr);
          gap: 16px;
          align-items: stretch;
        }

        .teams article,
        .teams aside {
          min-height: 180px;
          border: 1px solid rgba(25,245,141,0.22);
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(9,27,43,0.95), rgba(7,19,31,0.92));
          display: grid;
          place-items: center;
          text-align: center;
          padding: 18px;
          box-shadow: 0 18px 50px rgba(0,0,0,0.26);
        }

        .teams img {
          width: 72px;
          height: 72px;
          object-fit: contain;
        }

        .teams h2 {
          margin: 8px 0;
          font-size: 20px;
          font-weight: 950;
        }

        .teams span {
          color: #93c5fd;
          font-size: 10px;
          font-weight: 950;
        }

        .teams b,
        .draw b {
          min-width: 42px;
          height: 42px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.42);
          background: rgba(2,7,13,0.8);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-left: 8px;
        }

        .teams aside h3 {
          margin: 0;
          font-size: 28px;
          line-height: 1;
        }

        .live-time {
          color: #ff4d5d;
          text-shadow: 0 0 14px rgba(255,77,93,0.38), 0 0 18px rgba(231,211,91,0.26);
        }

        .teams aside p {
          color: #93c5fd;
          margin: 0;
          font-size: 12px;
          font-weight: 900;
        }

        .draw {
          min-width: 80px;
          border-radius: 14px;
          background: rgba(2,7,13,0.72);
          padding: 10px;
        }

        .draw span {
          display: block;
          color: white;
          font-size: 20px;
        }

        .teams aside > strong {
          border-radius: 999px;
          background: rgba(231,211,91,0.16);
          color: #e7d35b;
          padding: 7px 14px;
          font-size: 12px;
        }

        .market-buttons,
        .tabs {
          display: flex;
          justify-content: center;
          gap: 8px;
          padding: 9px 12px;
          border-top: 1px solid rgba(255,255,255,0.06);
        }

        .market-buttons button,
        .tabs button {
          height: 34px;
          border-radius: 999px;
          border: 1px solid rgba(148,163,184,0.20);
          background: rgba(224,238,249,0.94);
          color: #07131f;
          padding: 0 16px;
          font-size: 11px;
          font-weight: 950;
        }

        .tabs button {
          background: rgba(9,27,43,0.88);
          color: #d8e4ee;
        }

        .content {
          max-width: 1460px;
          margin: 0 auto;
          padding: 16px;
        }

        .content h2 {
          text-align: center;
          font-size: 20px;
          margin: 0 0 14px;
        }

        .insights {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .insights article {
          min-height: 116px;
          border-radius: 14px;
          border: 1px solid rgba(25,245,141,0.24);
          border-left: 7px solid #19f58d;
          background: linear-gradient(135deg, rgba(25,245,141,0.13), rgba(9,27,43,0.94));
          display: grid;
          place-items: center;
          text-align: center;
          padding: 16px;
        }

        .insights article.yellow {
          border-left-color: #e7d35b;
          background: linear-gradient(135deg, rgba(231,211,91,0.14), rgba(9,27,43,0.94));
        }

        .insights p {
          margin: 8px 0 0;
          color: #19f58d;
          font-weight: 900;
        }

        .yellow p {
          color: #e7d35b;
        }

        .stats {
          margin-top: 14px;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }

        .stats article {
          border-radius: 16px;
          border: 1px solid rgba(25,245,141,0.22);
          background: rgba(9,27,43,0.92);
          padding: 16px;
        }

        .stats h3 {
          margin: 0 0 10px;
          color: #e7d35b;
        }

        .stats div {
          min-height: 34px;
          border-top: 1px solid rgba(148,163,184,0.14);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .stats b {
          color: #19f58d;
        }

        @media (max-width: 900px) {
          .topbar,
          .teams,
          .insights,
          .stats {
            grid-template-columns: 1fr;
          }

          .topbar {
            height: auto;
            gap: 10px;
            padding: 12px;
          }

          .market-buttons,
          .tabs {
            justify-content: flex-start;
            overflow-x: auto;
          }
        }
      `}</style>
    </main>
  );
}
