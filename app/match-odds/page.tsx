'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BetLensShell } from '@/components/BetLensShell';
import { countryLabels, type Game } from '@/app/data/games';
import { useDashboardGames } from '@/components/useDashboardGames';

type Category = 'Todos' | 'Favorito pode se complicar' | 'Super favoritos' | 'Favoritos' | 'Jogo parelho' | 'Ao vivo';
type TradeSide = 'back' | 'lay';
type TradeMarket = 'home' | 'draw' | 'away';
type StakeMode = 'stake' | 'liability';

const categories: Category[] = ['Todos', 'Favorito pode se complicar', 'Super favoritos', 'Favoritos', 'Jogo parelho', 'Ao vivo'];

const categoryDescriptions: Record<Category, { title: string; text: string; rule: string }> = {
  Todos: {
    title: 'Todos os jogos',
    text: 'Visao geral dos jogos disponiveis para leitura Match Odds.',
    rule: 'Mostra todos os jogos do radar BetLens.',
  },  'Favorito pode se complicar': {
    title: 'Favorito pode se complicar',
    text: 'Favoritos que parecem bons no preço, mas carregam risco escondido.',
    rule: 'Favorito com empate/visitante vivo, EV fraco ou risco moderado.',
  },
  'Super favoritos': {
    title: 'Super favoritos',
    text: 'Jogos onde o favorito tem preco muito baixo e dominio esperado.',
    rule: 'Favorito com odd ate 1.50.',
  },
  Favoritos: {
    title: 'Favoritos',
    text: 'Jogos com favorito claro, mas ainda com preco de mercado trabalhavel.',
    rule: 'Favorito entre 1.60 e 2.00.',
  },
  'Jogo parelho': {
    title: 'Jogos parelhos',
    text: 'Partidas mais equilibradas, onde o valor pode estar em leitura fina de odds.',
    rule: 'Favorito acima de 2.00 ou odds proximas entre os times.',
  },
  'Ao vivo': {
    title: 'Ao vivo',
    text: 'Somente jogos em andamento com painel de acompanhamento da entrada.',
    rule: 'Apenas jogos com status LIVE.',
  },
};

const marketLabels: Record<TradeMarket, string> = {
  home: 'Mandante',
  draw: 'Empate',
  away: 'Visitante',
};

function toNumber(value?: string | number, fallback = 0) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function formatOdd(value?: string | number) {
  const parsed = toNumber(value);
  return parsed ? parsed.toFixed(2) : '-';
}

function readPercent(game: Game, names: string[], fallback: number) {
  const group = game.statGroups?.find((item) => item.title.toLowerCase().includes('probabilidades'));
  const row = group?.rows.find(([label]) => {
    const normalized = label.toLowerCase();
    return names.some((name) => normalized.includes(name));
  });
  const value = Number(String(row?.[1] ?? '').replace('%', '').replace(',', '.').replace('/100', ''));
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function getProbabilities(game: Game) {
  const home = readPercent(game, ['vitoria ' + game.home.toLowerCase(), 'vitória ' + game.home.toLowerCase(), game.home.toLowerCase()], 45);
  const draw = readPercent(game, ['empate'], 28);
  const away = readPercent(game, ['vitoria ' + game.away.toLowerCase(), 'vitória ' + game.away.toLowerCase(), game.away.toLowerCase()], 27);
  const total = home + draw + away;

  if (total <= 0) {
    return { home: 45, draw: 28, away: 27 };
  }

  return {
    home: Number(((home / total) * 100).toFixed(1)),
    draw: Number(((draw / total) * 100).toFixed(1)),
    away: Number(((away / total) * 100).toFixed(1)),
  };
}

function getMarketOdd(game: Game, market: TradeMarket) {
  if (market === 'home') return toNumber(game.oddHome, 2);
  if (market === 'draw') return toNumber(game.oddDraw, 3.4);
  return toNumber(game.oddAway, 2);
}

function getMarketName(game: Game, market: TradeMarket) {
  if (market === 'home') return game.home;
  if (market === 'away') return game.away;
  return 'Empate';
}

function getFavoriteOdd(game: Game) {
  return Math.min(toNumber(game.oddHome, 99), toNumber(game.oddAway, 99));
}

function getCategory(game: Game): Category {
  const favoriteOdd = getFavoriteOdd(game);
  const homeOdd = toNumber(game.oddHome, 2);
  const awayOdd = toNumber(game.oddAway, 2);
  const gap = Math.abs(homeOdd - awayOdd);

  if (favoriteOdd <= 1.5) return 'Super favoritos';
  if (favoriteOdd >= 1.6 && favoriteOdd <= 2) return 'Favoritos';
  if (favoriteOdd > 2 || gap <= 0.55) return 'Jogo parelho';
  return 'Todos';
}

function getLiveMinute(game: Game) {
  const match = String(game.minute ?? '').match(/\d+/);
  return match ? Number(match[0]) : game.status === 'LIVE' ? 23 : 0;
}

function gameTimeLabel(game: Game) {
  if (game.status === 'LIVE') return game.minute || 'LIVE';
  if (game.status === 'FT') return 'Encerrado';
  return game.time || 'Horário a confirmar';
}

function gameStatusLabel(game: Game) {
  if (game.status === 'LIVE') return 'Ao vivo';
  if (game.status === 'FT') return 'Encerrado';
  return 'Pré-jogo';
}

function getPressure(game: Game) {
  const probs = getProbabilities(game);
  const favoritePressure = Math.max(probs.home, probs.away);
  const liveBoost = game.status === 'LIVE' ? 8 : 0;
  return Math.max(35, Math.min(96, Math.round(favoritePressure + liveBoost + 12)));
}

function getFairOdd(game: Game, market: TradeMarket) {
  const probability = getProbabilities(game)[market];
  return probability > 0 ? 100 / probability : 0;
}

function getBestValue(game: Game) {
  const markets: TradeMarket[] = ['home', 'draw', 'away'];
  return markets
    .map((market) => {
      const marketOdd = getMarketOdd(game, market);
      const fairOdd = getFairOdd(game, market);
      const ev = fairOdd > 0 ? ((marketOdd / fairOdd) - 1) * 100 : -100;
      return {
        market,
        name: getMarketName(game, market),
        marketOdd,
        fairOdd,
        probability: getProbabilities(game)[market],
        ev,
      };
    })
    .sort((a, b) => b.ev - a.ev)[0];
}

function getRiskLevel(game: Game) {
  const best = getBestValue(game);
  const favoriteOdd = getFavoriteOdd(game);
  const pressure = getPressure(game);

  if (best.ev < -8 || favoriteOdd <= 1.35 || pressure < 48) return 'Alto';
  if (best.ev < 0 || favoriteOdd <= 1.5) return 'Moderado';
  return 'Controlado';
}

function getEntryAdvice(game: Game) {
  const best = getBestValue(game);
  const risk = getRiskLevel(game);

  if (best.ev >= 8 && risk === 'Controlado') return 'Entrada forte';
  if (best.ev >= 0) return 'Entrada seletiva';
  if (risk === 'Alto') return 'Aguardar ao vivo';
  return 'Sem valor agora';
}

function getLiveCurrentOdd(game: Game, market: TradeMarket) {
  const baseOdd = getMarketOdd(game, market);
  const minute = getLiveMinute(game);
  const pressure = getPressure(game);
  const timeDecay = game.status === 'LIVE' ? Math.max(0.78, 1 - minute / 260) : 1;
  const pressureMove = market === 'draw' ? 1 + minute / 420 : 1 - (pressure - 50) / 900;
  return Math.max(1.01, baseOdd * timeDecay * pressureMove);
}

function calculateTrade(game: Game, side: TradeSide, market: TradeMarket, entryOddText: string, amountText: string, mode: StakeMode) {
  const entryOdd = toNumber(entryOddText, getMarketOdd(game, market));
  const currentOdd = getLiveCurrentOdd(game, market);
  const rawAmount = toNumber(amountText, 10);
  const stake = side === 'lay' && mode === 'liability' ? rawAmount / Math.max(0.01, entryOdd - 1) : rawAmount;
  const liability = side === 'lay' ? stake * Math.max(0, entryOdd - 1) : stake;
  const potentialProfit = side === 'lay' ? stake : stake * Math.max(0, entryOdd - 1);

  const cashoutBack = side === 'back'
    ? stake * ((entryOdd / currentOdd) - 1)
    : stake * (1 - (entryOdd / currentOdd));

  const green = Number.isFinite(cashoutBack) ? cashoutBack : 0;
  const fairOdd = getFairOdd(game, market);
  const probability = getProbabilities(game)[market];
  const ev = side === 'back'
    ? ((entryOdd / Math.max(1.01, fairOdd)) - 1) * 100
    : (1 - (probability / 100) * entryOdd) * 100;

  return {
    entryOdd,
    currentOdd,
    stake,
    liability,
    potentialProfit,
    green,
    fairOdd,
    probability,
    ev,
  };
}

function getBetLensDecision(game: Game, side: TradeSide, market: TradeMarket, trade: ReturnType<typeof calculateTrade>) {
  const minute = getLiveMinute(game);
  const pressure = getPressure(game);
  const timeFavor = game.status === 'LIVE' ? Math.min(100, Math.round((minute / 90) * 100)) : 18;
  const greenPercent = trade.liability > 0 ? (trade.green / trade.liability) * 100 : 0;
  const againstPosition = side === 'lay' ? pressure > 72 && market !== 'draw' : pressure < 48;

  if (trade.green > 0 && greenPercent >= 35) {
    return {
      tone: 'safe',
      title: 'Green já pagou bem',
      text: 'A posição já entregou um bom retorno em relação ao risco. Fechar parcial ou proteger faz sentido.',
    };
  }

  if (againstPosition) {
    return {
      tone: 'danger',
      title: 'Pressão contra a posição',
      text: 'O jogo está criando perigo contra sua entrada. A BetLens recomenda reduzir exposição ou fechar.',
    };
  }

  if (trade.ev > 0 && timeFavor >= 45) {
    return {
      tone: 'safe',
      title: 'Entrada saudável',
      text: 'O preço ainda conversa com o risco, e o tempo começa a trabalhar a favor da posição.',
    };
  }

  return {
    tone: 'alert',
    title: 'Manter com atenção',
    text: 'A posição ainda é administrável, mas precisa acompanhar pressão, odds e minuto do jogo.',
  };
}

export default function MatchOddsPage() {
  const { games, loading } = useDashboardGames();
  const [activeCategory, setActiveCategory] = useState<Category>('Todos');
  const [selectedId, setSelectedId] = useState(games[0]?.id || '');
  const [side, setSide] = useState<TradeSide>('lay');
  const [market, setMarket] = useState<TradeMarket>('home');
  const [stakeMode, setStakeMode] = useState<StakeMode>('stake');
  const [entryOdd, setEntryOdd] = useState('');
  const [amount, setAmount] = useState('10');

  const rows = useMemo(() => {
    return games
      .filter((game) => {
        if (activeCategory === 'Todos') return true;
        if (activeCategory === 'Ao vivo') return game.status === 'LIVE';        if (activeCategory === 'Favorito pode se complicar') {
          const favoriteOdd = getFavoriteOdd(game);
          const probabilities = getProbabilities(game);
          const risk = getRiskLevel(game);
          const bestValue = getBestValue(game);

          return favoriteOdd <= 2 && (bestValue.ev < 3 || probabilities.draw >= 27 || risk !== 'Controlado');
        }        return getCategory(game) === activeCategory;
      })
      .sort((a, b) => {
        if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
        if (b.status === 'LIVE' && a.status !== 'LIVE') return 1;
        return getPressure(b) - getPressure(a);
      });
  }, [activeCategory, games]);

  const selectedFromRows = rows.find((game) => game.id === selectedId);
  const selectedGame = selectedFromRows || rows[0];
  const selectedCategoryInfo = categoryDescriptions[activeCategory];
  const categoryCounts = categories.reduce<Record<string, number>>((acc, category) => {
    acc[category] = category === 'Todos'
      ? games.length
      : category === 'Ao vivo'
        ? games.filter((game) => game.status === 'LIVE').length        : category === 'Favorito pode se complicar'
          ? games.filter((game) => {
              const favoriteOdd = getFavoriteOdd(game);
              const probabilities = getProbabilities(game);
              const risk = getRiskLevel(game);
              const bestValue = getBestValue(game);

              return favoriteOdd <= 2 && (bestValue.ev < 3 || probabilities.draw >= 27 || risk !== 'Controlado');
            }).length
          : games.filter((game) => getCategory(game) === category).length;
    return acc;
  }, {});

  if (loading || !selectedGame) {
    return (
      <BetLensShell title="Match Odds" subtitle="Trade 1X2 com dados reais da base interna.">
        <section style={{
          marginTop: 16,
          border: '1px solid rgba(30, 232, 139, 0.25)',
          borderRadius: 18,
          padding: 24,
          background: 'linear-gradient(135deg, rgba(7, 25, 38, 0.96), rgba(3, 10, 18, 0.98))'
        }}>
          <span style={{ color: '#e5d36a', fontSize: 11, fontWeight: 900, textTransform: 'uppercase' }}>
            BetLens Intelligence
          </span>
          <h2 style={{ margin: '8px 0', fontSize: 24 }}>{loading ? 'Carregando jogos reais...' : 'Match Odds ainda sem jogos reais'}</h2>
          <p style={{ margin: 0, color: '#9db6cc', fontWeight: 800 }}>
            {loading ? 'Buscando partidas da data selecionada.' : 'Nenhuma partida encontrada para a data selecionada.'}
          </p>
        </section>
      </BetLensShell>
    );
  }

  const selectedEntryOdd = entryOdd || String(getMarketOdd(selectedGame, market).toFixed(2));
  const isLiveTradeMode = activeCategory === 'Ao vivo' && selectedGame.status === 'LIVE';
  const trade = calculateTrade(selectedGame, side, market, selectedEntryOdd, amount, stakeMode);
  const decision = getBetLensDecision(selectedGame, side, market, trade);

  return (
    <BetLensShell
      title="Match Odds"
      subtitle="Trade 1X2 com categorias, gestão de entrada e monitor BetLens ao vivo."
    >
      <section className="category-strip">
        {categories.map((category) => (
          <button
            key={category}
            className={activeCategory === category ? 'active' : ''}
            onClick={() => setActiveCategory(category)}
          >
            <span>{category}</span>
            <strong>{categoryCounts[category]}</strong>
          </button>
        ))}
      </section>

      <section className="category-info">
        <div>
          <span>{selectedCategoryInfo.title}</span>
          <h2>{selectedCategoryInfo.text}</h2>
        </div>
        <strong>{selectedCategoryInfo.rule}</strong>
      </section>

      <section className="match-grid">
        <div className="games-panel">
          <div className="panel-title">
            <span>Radar Match Odds</span>
            <h2>Jogos disponíveis</h2>
          </div>

          <div className="games-list">
            {rows.length === 0 && (
              <div className="empty-games">
                <span>Nenhum jogo encontrado</span>
                <strong>Sem jogos para esta categoria agora.</strong>
              </div>
            )}

            {rows.map((game) => {
              const category = getCategory(game);
              const selected = selectedGame?.id === game.id;
              return (
                <button
                  key={game.id}
                  className={selected ? 'game-card selected' : 'game-card'}
                  onClick={() => {
                    setSelectedId(game.id);
                    setEntryOdd(String(getMarketOdd(game, market).toFixed(2)));
                  }}
                >
                  <div className="game-time">
                    <strong>{gameTimeLabel(game)}</strong>
                    <span>{game.status === 'FT' ? 'Encerrado' : game.status === 'LIVE' ? 'Ao vivo' : category}</span>
                  </div>

                  <div className="game-teams">
                    <TeamName src={game.homeLogo} name={game.home} />
                    <em>x</em>
                    <TeamName src={game.awayLogo} name={game.away} right />
                  </div>

                  <div className="game-odds">
                    <small>1 {formatOdd(game.oddHome)}</small>
                    <small>X {formatOdd(game.oddDraw)}</small>
                    <small>2 {formatOdd(game.oddAway)}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="trade-panel">
          <div className="spotlight">
            <div className="spot-team">
              <TeamName src={selectedGame.homeLogo} name={selectedGame.home} />
              <strong>{selectedGame.home}</strong>
              <span>{formatOdd(selectedGame.oddHome)}</span>
            </div>

            <div className="spot-center">
              <span>{selectedGame.league}{selectedGame.country ? ' · ' + (countryLabels[selectedGame.country] || selectedGame.country) : ''}</span>
              <strong>{gameTimeLabel(selectedGame)}</strong>
              <small>{selectedGame.status === 'LIVE' ? 'Monitor ao vivo ativo' : gameStatusLabel(selectedGame)}</small>
            </div>

            <div className="spot-team">
              <TeamName src={selectedGame.awayLogo} name={selectedGame.away} right />
              <strong>{selectedGame.away}</strong>
              <span>{formatOdd(selectedGame.oddAway)}</span>
            </div>
          </div>

          {isLiveTradeMode ? (
            <>
          <div className="trade-controls">
            <div className="segmented">
              <button className={side === 'back' ? 'active blue' : ''} onClick={() => setSide('back')}>Back</button>
              <button className={side === 'lay' ? 'active pink' : ''} onClick={() => setSide('lay')}>Lay</button>
            </div>

            <div className="segmented">
              {(['home', 'draw', 'away'] as TradeMarket[]).map((item) => (
                <button key={item} className={market === item ? 'active' : ''} onClick={() => {
                  setMarket(item);
                  setEntryOdd(String(getMarketOdd(selectedGame, item).toFixed(2)));
                }}>
                  {getMarketName(selectedGame, item)}
                </button>
              ))}
            </div>

            <label>
              Odd entrada
              <input value={entryOdd || selectedEntryOdd} onChange={(event) => setEntryOdd(event.target.value)} />
            </label>

            <label>
              {side === 'lay' ? 'Stake / Responsabilidade' : 'Stake'}
              <input value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>

            {side === 'lay' && (
              <div className="segmented compact">
                <button className={stakeMode === 'stake' ? 'active' : ''} onClick={() => setStakeMode('stake')}>Stake</button>
                <button className={stakeMode === 'liability' ? 'active' : ''} onClick={() => setStakeMode('liability')}>Risco</button>
              </div>
            )}
          </div>

          <div className="trade-metrics">
            <Metric title="Odd atual estimada" value={trade.currentOdd.toFixed(2)} hint="Movimento simulado até dados reais" />
            <Metric title="Prob. BetLens" value={trade.probability.toFixed(1) + '%'} hint={'Odd justa ' + trade.fairOdd.toFixed(2)} />
            <Metric title="Lucro possível" value={'R$ ' + trade.potentialProfit.toFixed(2)} hint={'Risco R$ ' + trade.liability.toFixed(2)} />
            <Metric title={trade.green >= 0 ? 'Green atual' : 'Red atual'} value={'R$ ' + trade.green.toFixed(2)} hint={trade.ev.toFixed(1) + '% EV'} tone={trade.green >= 0 ? 'green' : 'red'} />
          </div>

          <div className={'betlens-call ' + decision.tone}>
            <div>
              <span>Leitura BetLens</span>
              <h2>{decision.title}</h2>
              <p>{decision.text}</p>
            </div>
            <strong>{getPressure(selectedGame)}/100</strong>
          </div>
            </>
          ) : (
            <div className="category-summary">
              <div className="summary-head">
                <span>Resumo Match Odds</span>
                <h2>{selectedGame.home} x {selectedGame.away}</h2>
                <p>{getCategory(selectedGame)} · {gameStatusLabel(selectedGame)}</p>
              </div>

              <div className="scanner-board">
                <div className="best-entry">
                  <span>Melhor entrada</span>
                  <strong>{getBestValue(selectedGame).name}</strong>
                  <p>{getEntryAdvice(selectedGame)}</p>
                </div>

                <div className="summary-grid">
                  <Metric title="Odd mercado" value={getBestValue(selectedGame).marketOdd.toFixed(2)} hint={getBestValue(selectedGame).name} />
                  <Metric title="Odd justa" value={getBestValue(selectedGame).fairOdd.toFixed(2)} hint="Preço BetLens" />
                  <Metric title="EV estimado" value={(getBestValue(selectedGame).ev >= 0 ? '+' : '') + getBestValue(selectedGame).ev.toFixed(1) + '%'} hint="Mercado x odd justa" tone={getBestValue(selectedGame).ev >= 0 ? 'green' : 'red'} />
                  <Metric title="Risco" value={getRiskLevel(selectedGame)} hint="Controle da entrada" />
                </div>
              </div>

              <div className="market-detail-grid">
                {(['home', 'draw', 'away'] as TradeMarket[]).map((item) => (
                  <div className="market-detail" key={item}>
                    <span>{getMarketName(selectedGame, item)}</span>
                    <strong>{formatOdd(getMarketOdd(selectedGame, item))}</strong>
                    <small>Justa {getFairOdd(selectedGame, item).toFixed(2)} · {getProbabilities(selectedGame)[item].toFixed(1)}%</small>
                  </div>
                ))}
              </div>

              <Link className="analyze open-analysis-pre" href={'/jogo/' + selectedGame.id}>
                Abrir Análise
              </Link>
            </div>
          )}

          {isLiveTradeMode && (
          <div className="live-track">
            <div>
              <span>Tempo a favor</span>
              <strong>{selectedGame.status === 'LIVE' ? Math.min(100, Math.round((getLiveMinute(selectedGame) / 90) * 100)) : 18}%</strong>
            </div>
            <div>
              <span>Pressão do jogo</span>
              <strong>{getPressure(selectedGame)}%</strong>
            </div>
            <div>
              <span>Mercado escolhido</span>
              <strong>{side.toUpperCase()} {marketLabels[market]}</strong>
            </div>
            <Link className={selectedGame.status === 'LIVE' ? 'analyze open-analysis live betlens-live-action' : 'analyze open-analysis'} href={'/jogo/' + selectedGame.id}>
              Abrir Análise
            </Link>
          </div>

          )}
        </div>
      </section>

      <style jsx>{`
        .category-strip {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 10px;
          margin-bottom: 12px;
        }

        .category-strip button,
        .game-card,
        .segmented button {
          border: 1px solid var(--bl-line-soft);
          background: rgba(8, 27, 42, 0.88);
          color: #dce9f4;
          cursor: pointer;
        }

        .category-strip button {
          min-height: 58px;
          border-radius: 15px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 14px;
          font-weight: 950;
        }

        .category-strip button.active {
          border-color: rgba(25,245,141,0.62);
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
          box-shadow: var(--bl-glow-green);
        }

        .category-strip span {
          font-size: 12px;
        }

        .category-strip strong {
          min-width: 28px;
          height: 28px;
          border-radius: 999px;
          background: rgba(2,7,13,0.26);
          display: grid;
          place-items: center;
        }

        .category-info {
          margin-bottom: 12px;
          min-height: 76px;
          border: 1px solid var(--bl-line);
          border-radius: 16px;
          background:
            radial-gradient(circle at 8% 0%, rgba(25,245,141,0.12), transparent 30%),
            linear-gradient(135deg, rgba(8,27,42,0.92), rgba(5,15,25,0.96));
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 14px 16px;
        }

        .category-info span,
        .empty-games span,
        .summary-head span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .category-info h2,
        .summary-head h2 {
          margin: 4px 0 0;
          color: white;
          font-size: 18px;
          font-weight: 950;
        }

        .category-info strong {
          min-width: 230px;
          border: 1px solid rgba(25,245,141,0.30);
          border-radius: 999px;
          background: rgba(25,245,141,0.08);
          color: var(--bl-green);
          padding: 10px 14px;
          text-align: center;
          font-size: 11px;
          font-weight: 950;
        }

        .empty-games {
          min-height: 160px;
          display: grid;
          place-items: center;
          align-content: center;
          gap: 8px;
          color: var(--bl-muted);
          text-align: center;
        }

        .empty-games strong {
          color: white;
          font-size: 14px;
        }

        .category-summary {
          min-height: 245px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 16px;
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.13), transparent 34%),
            linear-gradient(135deg, rgba(8,27,42,0.82), rgba(5,15,25,0.92));
          display: grid;
          gap: 12px;
          padding: 16px;
        }

        .summary-head p {
          margin: 4px 0 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 850;
        }

        .scanner-board {
          display: grid;
          grid-template-columns: 220px 1fr;
          gap: 10px;
          align-items: stretch;
        }

        .best-entry {
          border: 1px solid rgba(25,245,141,0.26);
          border-radius: 15px;
          background:
            radial-gradient(circle at 20% 0%, rgba(25,245,141,0.18), transparent 42%),
            rgba(2,7,13,0.52);
          display: grid;
          align-content: center;
          gap: 7px;
          padding: 14px;
        }

        .best-entry span,
        .market-detail span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .best-entry strong {
          color: white;
          font-size: 20px;
          font-weight: 950;
        }

        .best-entry p {
          margin: 0;
          width: max-content;
          border-radius: 999px;
          background: rgba(25,245,141,0.16);
          color: var(--bl-green);
          padding: 7px 10px;
          font-size: 11px;
          font-weight: 950;
        }

        .summary-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }

        .market-detail-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }

        .market-detail {
          min-height: 78px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 14px;
          background: rgba(2,7,13,0.46);
          display: grid;
          align-content: center;
          justify-items: center;
          gap: 5px;
          padding: 10px;
          text-align: center;
        }

        .market-detail strong {
          color: white;
          font-size: 18px;
          font-weight: 950;
        }

        .market-detail small {
          color: var(--bl-muted);
          font-size: 11px;
          font-weight: 850;
        }

        .open-analysis-pre {
          width: 160px;
          height: 40px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
        }

        .category-summary .analyze {
          width: 150px;
          height: 40px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
        }

        .match-grid {
          display: grid;
          grid-template-columns: 430px minmax(0, 1fr);
          gap: 12px;
        }

        .games-panel,
        .trade-panel {
          border: 1px solid var(--bl-line);
          border-radius: 18px;
          background: rgba(5, 15, 25, 0.94);
          overflow: hidden;
        }

        .panel-title {
          padding: 14px 16px;
          border-bottom: 1px solid var(--bl-line-soft);
        }

        .panel-title span,
        .betlens-call span,
        .live-track span,
        label {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .panel-title h2 {
          margin: 4px 0 0;
          font-size: 18px;
          font-weight: 950;
        }

        .games-list {
          display: grid;
          max-height: 680px;
          overflow: auto;
        }

        .game-card {
          min-height: 84px;
          padding: 10px 12px;
          display: grid;
          grid-template-columns: 78px 1fr;
          gap: 10px;
          text-align: left;
          border-width: 0 0 1px;
          border-radius: 0;
        }

        .game-card.selected {
          background: linear-gradient(90deg, rgba(25,245,141,0.18), rgba(241,201,107,0.08));
          box-shadow: inset 3px 0 0 var(--bl-green);
        }

        .game-time strong {
          display: block;
          color: white;
          font-size: 13px;
        }

        .game-time span {
          display: block;
          margin-top: 5px;
          color: var(--bl-muted);
          font-size: 10px;
        }

        .game-teams {
          display: grid;
          grid-template-columns: 1fr 14px 1fr;
          align-items: center;
          gap: 6px;
        }

        .game-teams em {
          color: var(--bl-gold);
          font-style: normal;
          text-align: center;
          font-weight: 950;
        }

        .game-odds {
          grid-column: 2;
          display: flex;
          gap: 8px;
          color: white;
        }

        .game-odds small {
          border-radius: 8px;
          background: rgba(2,7,13,0.52);
          padding: 5px 8px;
          font-size: 10px;
          font-weight: 950;
        }

        .trade-panel {
          padding: 14px;
          display: grid;
          gap: 12px;
        }

        .spotlight {
          min-height: 150px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 16px;
          background:
            radial-gradient(circle at 50% 0%, rgba(25,245,141,0.16), transparent 36%),
            linear-gradient(135deg, rgba(10,31,48,0.98), rgba(5,14,24,0.98));
          display: grid;
          grid-template-columns: 1fr 220px 1fr;
          align-items: center;
          gap: 12px;
          padding: 14px;
        }

        .spot-team,
        .spot-center {
          display: grid;
          justify-items: center;
          text-align: center;
          gap: 8px;
        }

        .spot-team img {
          width: 62px;
          height: 62px;
          object-fit: contain;
        }

        .spot-team strong {
          color: white;
          font-size: 16px;
        }

        .spot-team span {
          min-width: 46px;
          height: 30px;
          border-radius: 999px;
          border: 1px solid rgba(25,245,141,0.48);
          display: grid;
          place-items: center;
          font-weight: 950;
        }

        .spot-center span {
          color: var(--bl-gold);
          font-size: 11px;
          font-weight: 950;
        }

        .spot-center strong {
          color: white;
          font-size: 30px;
          font-weight: 950;
        }

        .spot-center small {
          color: var(--bl-muted);
          font-weight: 900;
        }

        .trade-controls {
          display: grid;
          grid-template-columns: 130px 1.1fr 150px 170px 150px;
          gap: 10px;
          align-items: end;
        }

        .segmented {
          height: 40px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 13px;
          display: grid;
          grid-auto-flow: column;
          overflow: hidden;
          background: rgba(2,7,13,0.5);
        }

        .segmented button {
          border: 0;
          border-right: 1px solid var(--bl-line-soft);
          border-radius: 0;
          font-weight: 950;
        }

        .segmented button:last-child {
          border-right: 0;
        }

        .segmented button.active {
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold));
          color: #03100a;
        }

        .segmented button.active.blue {
          background: linear-gradient(135deg, #4da3ff, var(--bl-gold));
        }

        .segmented button.active.pink {
          background: linear-gradient(135deg, #ff72b6, #f0c95d);
        }

        label {
          display: grid;
          gap: 6px;
        }

        input {
          height: 40px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 12px;
          background: rgba(2,7,13,0.72);
          color: white;
          padding: 0 12px;
          font-size: 13px;
          font-weight: 950;
          outline: none;
        }

        .trade-metrics,
        .live-track {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }

        .pre-match-summary {
          min-height: 180px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(25,245,141,0.10), rgba(241,201,107,0.08), rgba(8,27,42,0.78));
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          padding: 18px;
        }

        .pre-match-summary span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        .pre-match-summary h2 {
          margin: 7px 0;
          color: white;
          font-size: 20px;
          font-weight: 950;
        }

        .pre-match-summary p {
          margin: 0;
          max-width: 640px;
          color: var(--bl-muted);
          font-size: 12px;
          line-height: 1.5;
          font-weight: 850;
        }

        .betlens-call,
        .live-track div,
        .live-track a {
          border: 1px solid var(--bl-line-soft);
          border-radius: 15px;
          background: rgba(8,27,42,0.76);
        }

        .betlens-call {
          min-height: 108px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 16px;
          border-color: rgba(25,245,141,0.28);
        }

        .betlens-call.safe {
          background: linear-gradient(135deg, rgba(25,245,141,0.15), rgba(8,27,42,0.78));
        }

        .betlens-call.alert {
          background: linear-gradient(135deg, rgba(241,201,107,0.13), rgba(8,27,42,0.78));
        }

        .betlens-call.danger {
          background: linear-gradient(135deg, rgba(255,77,93,0.16), rgba(8,27,42,0.78));
        }

        .betlens-call h2 {
          margin: 5px 0;
          font-size: 20px;
          color: white;
        }

        .betlens-call p {
          margin: 0;
          color: var(--bl-muted);
          font-size: 12px;
          font-weight: 850;
        }

        .betlens-call > strong {
          min-width: 86px;
          height: 86px;
          border-radius: 18px;
          background: rgba(2,7,13,0.55);
          display: grid;
          place-items: center;
          color: var(--bl-green);
          font-size: 22px;
        }

        .live-track div,
        .live-track a {
          min-height: 74px;
          display: grid;
          place-items: center;
          text-align: center;
          padding: 10px;
        }

        .live-track strong {
          color: white;
          font-size: 14px;
          font-weight: 950;
        }

        .open-analysis {
          min-height: 74px !important;
          width: 100% !important;
          border-radius: 15px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 0 18px !important;
          text-align: center !important;
          font-size: 13px !important;
          font-weight: 950 !important;
          line-height: 1 !important;
        }

        .open-analysis::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(120deg, rgba(255,255,255,0.25), transparent 45%);
          opacity: 0.38;
          pointer-events: none;
        }

        .analyze {
          text-decoration: none;
          border: 1px solid rgba(25,245,141,0.58) !important;
          background: linear-gradient(135deg, var(--bl-green), var(--bl-gold)) !important;
          color: #03100a !important;
          font-weight: 950;
        }

        :global(.analyze.live) {
          border-color: rgba(255,70,88,0.84) !important;
          background: linear-gradient(135deg, #ff3048 0%, #df263a 52%, #f0c95d 100%) !important;
          color: white !important;
        }

        @media (max-width: 1180px) {
          .category-strip,
          .match-grid,
          .spotlight,
          .trade-controls,
          .trade-metrics,
          .live-track,
          .scanner-board,
          .summary-grid,
          .market-detail-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <style jsx global>{`
        a.open-analysis,
        a.open-analysis.live,
        a.open-analysis.betlens-live-action {
          position: relative !important;
          width: 100% !important;
          height: 74px !important;
          min-height: 74px !important;
          padding: 0 !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          place-items: center !important;
          text-align: center !important;
          vertical-align: middle !important;
          line-height: 1 !important;
          color: #03100a !important;
          font-size: 13px !important;
          font-weight: 950 !important;
          text-decoration: none !important;
          text-shadow: none !important;
        }

        a.open-analysis * {
          color: #03100a !important;
          text-align: center !important;
        }
      `}</style>
    </BetLensShell>
  );
}

function TeamName({ src, name, right = false }: { src?: string; name: string; right?: boolean }) {
  return (
    <div className={right ? 'team right' : 'team'}>
      {src ? <img src={src} alt={name} /> : <span>{name.slice(0, 2).toUpperCase()}</span>}
      <strong>{name}</strong>

      <style jsx>{`
        .team {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }

        .team.right {
          flex-direction: row-reverse;
          text-align: right;
        }

        img,
        span {
          width: 24px;
          height: 24px;
          object-fit: contain;
          flex: 0 0 auto;
        }

        span {
          border-radius: 999px;
          background: rgba(25,245,141,0.18);
          color: #19f58d;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 9px;
          font-weight: 950;
        }

        strong {
          color: white;
          font-size: 12px;
          font-weight: 950;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      `}</style>
    </div>
  );
}

function Metric({ title, value, hint, tone }: { title: string; value: string; hint: string; tone?: 'green' | 'red' }) {
  return (
    <article className={tone || ''}>
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{hint}</small>

      <style jsx>{`
        article {
          min-height: 88px;
          border: 1px solid var(--bl-line-soft);
          border-radius: 15px;
          background: rgba(8,27,42,0.76);
          display: grid;
          align-content: center;
          gap: 5px;
          padding: 12px;
        }

        span {
          color: var(--bl-gold);
          font-size: 10px;
          font-weight: 950;
          text-transform: uppercase;
        }

        strong {
          color: white;
          font-size: 19px;
          font-weight: 950;
        }

        small {
          color: var(--bl-muted);
          font-size: 11px;
          font-weight: 850;
        }

        .green strong {
          color: var(--bl-green);
        }

        .red strong {
          color: var(--bl-red);
        }
      `}</style>
    </article>
  );
}
