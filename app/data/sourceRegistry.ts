export type BetLensSourceKind = 'official' | 'primary_stats' | 'support' | 'exchange' | 'reference';

export type BetLensSourceMethod = 'api' | 'csv' | 'public-page' | 'manual-review' | 'pending';

export type BetLensSource = {
  key: string;
  name: string;
  url: string;
  kind: BetLensSourceKind;
  method: BetLensSourceMethod;
  priority: number;
  enabled: boolean;
  feeds: string[];
  notes: string;
};

export const betlensSources: BetLensSource[] = [
  {
    key: 'futpythontrader',
    name: 'FutPythonTrader',
    url: 'https://api.futpythontrader.com',
    kind: 'official',
    method: 'api',
    priority: 100,
    enabled: true,
    feeds: ['jogos-do-dia', 'odds', 'historico-bet365', 'placares-corretos'],
    notes: 'Fonte oficial para jogos e odds. Usa Authorization: Token.',
  },
  {
    key: 'footystats',
    name: 'FootyStats',
    url: 'https://footystats.org',
    kind: 'primary_stats',
    method: 'api',
    priority: 95,
    enabled: false,
    feeds: ['classificacao', 'race10', 'gols', 'btts', 'escanteios', 'cartoes', 'forma', 'times', 'ligas'],
    notes: 'Fonte principal planejada para estatisticas quando a chave/API estiver configurada.',
  },
  {
    key: 'betfair_exchange',
    name: 'Betfair / Bolsa de Aposta',
    url: 'https://bolsadeaposta.bet.br/b/exchange',
    kind: 'exchange',
    method: 'pending',
    priority: 90,
    enabled: false,
    feeds: ['exchange', 'back-lay', 'liquidez', 'odds-ao-vivo'],
    notes: 'Usar apenas com API/exportacao permitida. Importante para EV e trade ao vivo.',
  },
  {
    key: 'sofascore',
    name: 'Sofascore',
    url: 'https://www.sofascore.com/pt',
    kind: 'support',
    method: 'pending',
    priority: 70,
    enabled: false,
    feeds: ['ao-vivo', 'estatisticas-da-partida', 'lineups', 'eventos'],
    notes: 'Fonte complementar. Usar somente rota permitida/publica ou integracao autorizada.',
  },
  {
    key: 'fotmob',
    name: 'FotMob',
    url: 'https://www.fotmob.com/pt-BR',
    kind: 'reference',
    method: 'manual-review',
    priority: 55,
    enabled: false,
    feeds: ['lineups', 'lesoes', 'noticias', 'estatisticas'],
    notes: 'Referencia visual/manual ate haver fonte permitida para automacao.',
  },
  {
    key: 'scoretabs',
    name: 'ScoreTabs',
    url: 'https://www.scoretabs.com.br/football/radar-esportivo',
    kind: 'support',
    method: 'pending',
    priority: 65,
    enabled: false,
    feeds: ['radar', 'mercados', 'sinais'],
    notes: 'Avaliar exportacao/API ou pagina publica cacheada.',
  },
  {
    key: 'radarfutebol',
    name: 'Radar Futebol',
    url: 'https://www.radarfutebol.com/',
    kind: 'support',
    method: 'pending',
    priority: 65,
    enabled: false,
    feeds: ['jogos', 'estatisticas', 'mercados'],
    notes: 'Fonte complementar apos validacao tecnica e permissao de acesso.',
  },
  {
    key: 'sokkerpro',
    name: 'SokkerPro',
    url: 'https://www.sokkerpro.com/',
    kind: 'support',
    method: 'pending',
    priority: 60,
    enabled: false,
    feeds: ['estatisticas', 'projecoes'],
    notes: 'Avaliar disponibilidade de dados estruturados.',
  },
  {
    key: 'betmines',
    name: 'BetMines',
    url: 'https://betmines.com/pt',
    kind: 'support',
    method: 'pending',
    priority: 62,
    enabled: false,
    feeds: ['prognosticos', 'probabilidades', 'historico'],
    notes: 'Usar como comparacao, nao como fonte oficial de estatistica.',
  },
  {
    key: 'nerdytips',
    name: 'NerdyTips',
    url: 'https://nerdytips.com/all-matches',
    kind: 'support',
    method: 'pending',
    priority: 58,
    enabled: false,
    feeds: ['tips', 'probabilidades'],
    notes: 'Comparador de leitura, sem substituir estatistica oficial.',
  },
  {
    key: 'windrawwin',
    name: 'WinDrawWin',
    url: 'https://www.windrawwin.com/br/estatisticas/',
    kind: 'support',
    method: 'pending',
    priority: 58,
    enabled: false,
    feeds: ['estatisticas', 'forma', 'prognosticos'],
    notes: 'Apoio para comparacao de forma e tendencias.',
  },
  {
    key: 'academia_apostas',
    name: 'Academia das Apostas Brasil',
    url: 'https://www.academiadasapostasbrasil.com/',
    kind: 'support',
    method: 'pending',
    priority: 55,
    enabled: false,
    feeds: ['previews', 'estatisticas', 'contexto'],
    notes: 'Bom para contexto, usar somente dados estruturados permitidos.',
  },
  {
    key: 'ogol',
    name: 'oGol',
    url: 'https://www.ogol.com.br/',
    kind: 'reference',
    method: 'pending',
    priority: 60,
    enabled: false,
    feeds: ['historico', 'elencos', 'confronto-direto'],
    notes: 'Referencia forte de historico/elenco. Validar metodo antes de automatizar.',
  },
  {
    key: 'srgoool',
    name: 'SrGoool',
    url: 'https://www.srgoool.com.br/',
    kind: 'support',
    method: 'pending',
    priority: 52,
    enabled: false,
    feeds: ['historico', 'jogos'],
    notes: 'Fonte auxiliar apos validacao.',
  },
  {
    key: '365scores',
    name: '365Scores',
    url: 'https://www.365scores.com/pt-br',
    kind: 'support',
    method: 'pending',
    priority: 68,
    enabled: false,
    feeds: ['ao-vivo', 'classificacao', 'lineups', 'eventos'],
    notes: 'Fonte complementar; preferir API/rota autorizada.',
  },
];

export const officialSourceKeys = ['futpythontrader', 'footystats'];

export function enabledSources() {
  return betlensSources.filter((source) => source.enabled).sort((a, b) => b.priority - a.priority);
}
