export type Game = {
  id: string;
  league: string;
  country?: string;
  home: string;
  away: string;
  homeLogo?: string;
  awayLogo?: string;
  time?: string;
  countdown?: string;
  oddHome?: string | number;
  oddDraw?: string | number;
  oddAway?: string | number;
  status?: 'PRE' | 'LIVE';
  minute?: string;
  tag?: string;
  leg?: 'first' | 'second' | string;
  competitionType?: string;
  phase?: string;
  round?: string;
  aggregateScore?: string;
  previousLegScore?: string;
  isTwoLeggedCup?: boolean;
  firstLegScore?: string;
  insights: {
    type: 'green' | 'yellow';
    title: string;
    text: string;
  }[];
  statGroups: {
    title: string;
    rows: [string, string][];
  }[];
};

export const countryLabels: Record<string, string> = {
  England: 'Inglaterra',
  Spain: 'Espanha',
  Italy: 'Italia',
  Germany: 'Alemanha',
  Brazil: 'Brasil',
  Argentina: 'Argentina',
  France: 'Franca',
  Portugal: 'Portugal',
  Netherlands: 'Holanda',
  Belgium: 'Belgica',
  'South America': 'America do Sul',
};

export const games: Game[] = [
  {
    id: 'arsenal-chelsea',
    league: 'Premier League',
    country: 'England',
    home: 'Arsenal',
    away: 'Chelsea',
    homeLogo: 'https://crests.football-data.org/57.png',
    awayLogo: 'https://crests.football-data.org/61.png',
    time: '15:00',
    countdown: '02:15:42',
    oddHome: '1.78',
    oddDraw: '3.60',
    oddAway: '4.20',
    status: 'PRE',
    tag: 'Jogo de Liga.',
    insights: [
      { type: 'green', title: 'Mandante com volume ofensivo forte!', text: 'O Arsenal costuma comecar pressionando quando joga em casa.' },
      { type: 'green', title: 'Classico com camisa pesada dos dois lados!', text: 'O mercado tende a respeitar a forca das duas equipes.' },
      { type: 'yellow', title: 'Empate exige cuidado antes da entrada!', text: 'Chelsea pode equilibrar o jogo se sobreviver aos primeiros minutos.' },
      { type: 'green', title: 'Boa tendencia para pressao no segundo tempo!', text: 'O favorito aumenta ritmo quando o placar segue aberto.' },
      { type: 'green', title: 'Casa forte dentro dos seus dominios!', text: 'O mandante sustenta boa performance recente como local.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitoria Arsenal', '56%'], ['Empate', '25%'], ['Vitoria Chelsea', '19%'], ['Confianca da leitura', '84/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '79%'], ['Over 2.5 gols', '57%'], ['Ambas marcam', '52%'], ['Gol no 2 tempo', '71%']] },
      { title: 'Forca Recente', rows: [['Mandante em casa', 'Alta'], ['Visitante fora', 'Media'], ['Pressao ofensiva', 'Forte'], ['Risco de zebra', 'Medio']] },
    ],
  },
  {
    id: 'barcelona-valencia',
    league: 'La Liga',
    country: 'Spain',
    home: 'Barcelona',
    away: 'Valencia',
    homeLogo: 'https://crests.football-data.org/81.png',
    awayLogo: 'https://crests.football-data.org/95.png',
    time: '16:30',
    countdown: '00:23:00',
    oddHome: '1.52',
    oddDraw: '4.10',
    oddAway: '6.20',
    status: 'LIVE',
    minute: "23'",
    tag: 'Jogo ao Vivo.',
    insights: [
      { type: 'green', title: 'Favorito com controle tecnico!', text: 'Barcelona tende a manter posse e empurrar o adversario para tras.' },
      { type: 'green', title: 'Valencia precisa resistir sem ceder espaco!', text: 'O mercado pesa a camisa e o mando do favorito.' },
      { type: 'yellow', title: 'Odd baixa pede entrada mais seletiva!', text: 'Valor pode aparecer melhor apos pressao sem gol.' },
      { type: 'green', title: 'Cenario bom para gol do favorito!', text: 'O favorito costuma acelerar quando encontra bloco baixo.' },
      { type: 'green', title: 'Mandante superior no recorte recente!', text: 'O desempenho em casa sustenta favoritismo claro.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitoria Barcelona', '64%'], ['Empate', '22%'], ['Vitoria Valencia', '14%'], ['Confianca da leitura', '88/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '84%'], ['Over 2.5 gols', '62%'], ['Ambas marcam', '49%'], ['Gol no 2 tempo', '76%']] },
      { title: 'Forca Recente', rows: [['Mandante em casa', 'Muito alta'], ['Visitante fora', 'Baixa'], ['Pressao ofensiva', 'Forte'], ['Risco de zebra', 'Baixo']] },
    ],
  },
  {
    id: 'milan-lazio',
    league: 'Serie A',
    country: 'Italy',
    home: 'Milan',
    away: 'Lazio',
    homeLogo: 'https://crests.football-data.org/98.png',
    awayLogo: 'https://crests.football-data.org/110.png',
    time: '18:00',
    countdown: '04:02:11',
    oddHome: '2.05',
    oddDraw: '3.20',
    oddAway: '3.80',
    status: 'PRE',
    tag: 'Jogo equilibrado.',
    insights: [
      { type: 'green', title: 'Jogo com equilibrio e boa leitura de mercado!', text: 'As odds indicam favoritismo leve, sem dominio absoluto.' },
      { type: 'yellow', title: 'Cuidado com entrada seca no favorito!', text: 'Lazio tem perfil para competir e alongar o empate.' },
      { type: 'green', title: 'Mercado de gols pode ser mais seguro!', text: 'Ambas as equipes tem forca para criar chances.' },
      { type: 'green', title: 'Pressao pode crescer no fim!', text: 'Milan tende a empurrar o jogo se precisar buscar resultado.' },
      { type: 'yellow', title: 'Empate tem peso real neste confronto!', text: 'O cenario pede leitura ao vivo antes de exposicao alta.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitoria Milan', '45%'], ['Empate', '29%'], ['Vitoria Lazio', '26%'], ['Confianca da leitura', '77/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '73%'], ['Over 2.5 gols', '48%'], ['Ambas marcam', '55%'], ['Gol no 2 tempo', '66%']] },
      { title: 'Forca Recente', rows: [['Mandante em casa', 'Media alta'], ['Visitante fora', 'Media'], ['Pressao ofensiva', 'Moderada'], ['Risco de zebra', 'Medio']] },
    ],
  },
  {
    id: 'bayern-dortmund',
    league: 'Bundesliga',
    country: 'Germany',
    home: 'Bayern',
    away: 'Dortmund',
    homeLogo: 'https://crests.football-data.org/5.png',
    awayLogo: 'https://crests.football-data.org/4.png',
    time: '21:00',
    countdown: '07:18:20',
    oddHome: '1.66',
    oddDraw: '4.00',
    oddAway: '5.10',
    status: 'PRE',
    tag: 'Classico nacional.',
    insights: [
      { type: 'green', title: 'Favorito forte, mas classico e jogo de respeito!', text: 'Bayern tem vantagem de mercado, porem Dortmund nao pode ser ignorado.' },
      { type: 'green', title: 'Tendencia de jogo aberto!', text: 'O historico recente favorece leitura de gols.' },
      { type: 'yellow', title: 'Odd do visitante alta pode distorcer risco!', text: 'Em classico, o preco nem sempre reflete todo o perigo.' },
      { type: 'green', title: 'Pressao do mandante deve aparecer cedo!', text: 'Bayern costuma impor ritmo nos primeiros blocos do jogo.' },
      { type: 'green', title: 'Boa partida para observar mercado de over!', text: 'As duas equipes tem capacidade de criar chances claras.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitoria Bayern', '59%'], ['Empate', '24%'], ['Vitoria Dortmund', '17%'], ['Confianca da leitura', '82/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '86%'], ['Over 2.5 gols', '68%'], ['Ambas marcam', '61%'], ['Gol no 2 tempo', '78%']] },
      { title: 'Forca Recente', rows: [['Mandante em casa', 'Alta'], ['Visitante fora', 'Media'], ['Pressao ofensiva', 'Muito forte'], ['Risco de zebra', 'Medio']] },
    ],
  },,
  {
    id: 'psg-lyon',
    league: 'Ligue 1',
    country: 'France',
    home: 'PSG',
    away: 'Lyon',
    homeLogo: 'https://crests.football-data.org/524.png',
    awayLogo: 'https://crests.football-data.org/523.png',
    time: '17:45',
    countdown: '05:45:00',
    oddHome: '1.43',
    oddDraw: '4.70',
    oddAway: '6.10',
    status: 'PRE',
    tag: 'Jogo de Liga.',
    insights: [
      {
        type: 'green',
        title: 'Mandante forte tecnicamente!',
        text: 'PSG tem volume ofensivo alto e costuma controlar jogos em casa.'
      },
      {
        type: 'green',
        title: 'Favorito com mercado respeitado!',
        text: 'As odds indicam superioridade clara do mandante.'
      },
      {
        type: 'yellow',
        title: 'Visitante exige leitura ao vivo!',
        text: 'Lyon pode oferecer risco se encontrar transicao ofensiva.'
      },
      {
        type: 'green',
        title: 'Tendencia de pressao constante!',
        text: 'O favorito tende a acelerar quando o jogo fica aberto.'
      },
      {
        type: 'green',
        title: 'Boa leitura para mercados de gols!',
        text: 'O perfil ofensivo favorece observacao de over e gol no segundo tempo.'
      }
    ],
    statGroups: [
      {
        title: 'Probabilidades Match Odds',
        rows: [
          [
            'Vitoria PSG',
            '67%'
          ],
          [
            'Empate',
            '21%'
          ],
          [
            'Vitoria Lyon',
            '12%'
          ],
          [
            'Confianca da leitura',
            '86/100'
          ]
        ]
      },
      {
        title: 'Mercados de Gols',
        rows: [
          [
            'Over 1.5 gols',
            '85%'
          ],
          [
            'Over 2.5 gols',
            '64%'
          ],
          [
            'Ambas marcam',
            '48%'
          ],
          [
            'Gol no 2 tempo',
            '74%'
          ]
        ]
      },
      {
        title: 'Forca Recente',
        rows: [
          [
            'Mandante em casa',
            'Muito alta'
          ],
          [
            'Visitante fora',
            'Media baixa'
          ],
          [
            'Pressao ofensiva',
            'Forte'
          ],
          [
            'Risco de zebra',
            'Baixo'
          ]
        ]
      }
    ]
  },
  {
    id: 'porto-braga',
    league: 'Primeira Liga',
    country: 'Portugal',
    home: 'Porto',
    away: 'Braga',
    homeLogo: 'https://crests.football-data.org/503.png',
    awayLogo: 'https://crests.football-data.org/5613.png',
    time: '20:15',
    countdown: '08:15:00',
    oddHome: '1.72',
    oddDraw: '3.75',
    oddAway: '4.80',
    status: 'PRE',
    tag: 'Jogo de Liga.',
    insights: [
      {
        type: 'green',
        title: 'Mandante com boa forca local!',
        text: 'Porto costuma sustentar intensidade quando joga em seus dominios.'
      },
      {
        type: 'yellow',
        title: 'Braga tem qualidade para competir!',
        text: 'O visitante pode equilibrar fases do jogo se tiver espaco.'
      },
      {
        type: 'green',
        title: 'Favorito com boa margem de controle!',
        text: 'O preco de mercado ainda aponta superioridade do mandante.'
      },
      {
        type: 'green',
        title: 'Jogo com potencial de gols!',
        text: 'As duas equipes possuem capacidade ofensiva para criar chances.'
      },
      {
        type: 'yellow',
        title: 'Entrada pede confirmacao do ritmo!',
        text: 'A leitura melhora muito apos os primeiros minutos de pressao.'
      }
    ],
    statGroups: [
      {
        title: 'Probabilidades Match Odds',
        rows: [
          [
            'Vitoria Porto',
            '58%'
          ],
          [
            'Empate',
            '25%'
          ],
          [
            'Vitoria Braga',
            '17%'
          ],
          [
            'Confianca da leitura',
            '81/100'
          ]
        ]
      },
      {
        title: 'Mercados de Gols',
        rows: [
          [
            'Over 1.5 gols',
            '80%'
          ],
          [
            'Over 2.5 gols',
            '56%'
          ],
          [
            'Ambas marcam',
            '54%'
          ],
          [
            'Gol no 2 tempo',
            '70%'
          ]
        ]
      },
      {
        title: 'Forca Recente',
        rows: [
          [
            'Mandante em casa',
            'Alta'
          ],
          [
            'Visitante fora',
            'Media'
          ],
          [
            'Pressao ofensiva',
            'Forte'
          ],
          [
            'Risco de zebra',
            'Medio'
          ]
        ]
      }
    ]
  },
  {
    id: 'benfica-sporting',
    league: 'Primeira Liga',
    country: 'Portugal',
    home: 'Benfica',
    away: 'Sporting',
    homeLogo: 'https://crests.football-data.org/1903.png',
    awayLogo: 'https://crests.football-data.org/498.png',
    time: '22:00',
    countdown: '10:00:00',
    oddHome: '2.12',
    oddDraw: '3.40',
    oddAway: '3.35',
    status: 'PRE',
    tag: 'Classico nacional.',
    insights: [
      { type: 'green', title: 'Classico com mercado equilibrado!', text: 'Benfica e Sporting chegam com forca suficiente para alternar dominio.' },
      { type: 'yellow', title: 'Empate tem peso relevante!', text: 'A odd do empate ganha importancia pelo equilibrio tecnico.' },
      { type: 'green', title: 'Boa partida para leitura ao vivo!', text: 'O ritmo inicial deve mostrar rapidamente quem esta controlando o jogo.' },
      { type: 'green', title: 'Tendencia de chances para os dois lados!', text: 'O perfil ofensivo dos times favorece mercados de gols e ambas marcam.' },
      { type: 'yellow', title: 'Entrada seca pede cautela!', text: 'Classicos costumam distorcer precos antes da bola rolar.' },
    ],
    statGroups: [
      { title: 'Probabilidades Match Odds', rows: [['Vitoria Benfica', '43%'], ['Empate', '29%'], ['Vitoria Sporting', '28%'], ['Confianca da leitura', '78/100']] },
      { title: 'Mercados de Gols', rows: [['Over 1.5 gols', '76%'], ['Over 2.5 gols', '51%'], ['Ambas marcam', '57%'], ['Gol no 2 tempo', '69%']] },
      { title: 'Forca Recente', rows: [['Mandante em casa', 'Alta'], ['Visitante fora', 'Alta'], ['Pressao ofensiva', 'Forte'], ['Risco de zebra', 'Medio']] },
    ],
  }
];

export function findGameById(id?: string) {
  return games.find((game) => game.id === id) || games[0];
}
