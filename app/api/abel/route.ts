import { NextResponse } from 'next/server';

function readStatPercent(game: any, labels: string[], fallback: number) {
  for (const group of game.statGroups || []) {
    for (const [label, value] of group.rows || []) {
      const normalized = String(label).toLowerCase();
      if (labels.some((item) => normalized.includes(item))) {
        const parsed = Number(String(value).replace(/[^0-9.,-]/g, '').replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return 0;
}

function buildLocalAnswer(game: any, question: string) {
  const homeOdd = Number(game.oddHome || 0);
  const drawOdd = Number(game.oddDraw || 0);
  const awayOdd = Number(game.oddAway || 0);
  const homeWin = readStatPercent(game, ['vitoria ' + String(game.home).toLowerCase(), 'vitória ' + String(game.home).toLowerCase()], 0);
  const draw = readStatPercent(game, ['empate'], 0);
  const awayWin = readStatPercent(game, ['vitoria ' + String(game.away).toLowerCase(), 'vitória ' + String(game.away).toLowerCase()], 0);
  const over15 = readStatPercent(game, ['over 1.5'], 0);
  const over25 = readStatPercent(game, ['over 2.5'], 0);
  const btts = readStatPercent(game, ['ambas', 'btts'], 0);
  const confidence = readStatPercent(game, ['confianca', 'confiança'], 0);
  const favorite = homeWin >= awayWin ? game.home : game.away;
  const favoriteOdd = favorite === game.home ? homeOdd : awayOdd;
  const favoriteChance = favorite === game.home ? homeWin : awayWin;
  const impliedChance = favoriteOdd ? 100 / favoriteOdd : 0;
  const gap = favoriteChance - impliedChance;
  const valueRead = gap >= 4 ? 'tem indício matemático de valor' : 'ainda precisa de preço melhor ou confirmação por volume';

  return [
    `Pergunta: "${question}"`,
    `Leitura BetLens: ${favorite} aparece como lado mais forte. Probabilidades internas: ${game.home} ${homeWin}%, empate ${draw}% e ${game.away} ${awayWin}%.`,
    `Odds atuais: ${homeOdd || '--'} / ${drawOdd || '--'} / ${awayOdd || '--'}. Pela comparação entre probabilidade estimada e odd, o favorito ${valueRead}.`,
    `Mercados de gols: Over 1.5 em ${over15}%, Over 2.5 em ${over25}% e BTTS em ${btts}%.`,
    `Confiança da leitura: ${confidence}/100. Para uma resposta ainda mais completa com notícias, escalações e contexto recente da web, configure OPENAI_API_KEY no ambiente do projeto.`,
  ].join('\n\n');
}


function extractResponseText(data: any) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) return data.output_text;
  const chunks: string[] = [];
  for (const item of data?.output || []) {
    if (item?.type === 'message') {
      for (const content of item.content || []) {
        if (typeof content?.text === 'string') chunks.push(content.text);
      }
    }
  }
  return chunks.join('\n').trim();
}

function extractSources(data: any) {
  const sources = new Map<string, string>();
  for (const item of data?.output || []) {
    if (item?.type === 'web_search_call') {
      for (const source of item?.action?.sources || []) {
        if (source?.url) sources.set(source.url, source.title || source.url);
      }
    }
    if (item?.type === 'message') {
      for (const content of item.content || []) {
        for (const annotation of content?.annotations || []) {
          if (annotation?.type === 'url_citation' && annotation?.url) {
            sources.set(annotation.url, annotation.title || annotation.url);
          }
        }
      }
    }
  }
  return Array.from(sources, ([url, title]) => ({ url, title })).slice(0, 6);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = String(body?.question || '').trim() || 'Faça uma análise geral deste jogo.';
    const gameId = String(body?.gameId || '').trim();
    const localContext = String(body?.localContext || '').slice(0, 8000);
    const game = body?.game || null;

    if (!game || !game.home || !game.away) {
      return NextResponse.json({
        answer: 'Ainda nao tenho dados reais suficientes desta partida para responder sem usar informacao simulada.',
        mode: 'no-data',
        sources: [],
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({
        answer: buildLocalAnswer(game, question),
        mode: 'local',
        sources: [],
      });
    }

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-5-mini',
        tools: [{ type: 'web_search' }],
        tool_choice: 'auto',
        input: [
          {
            role: 'system',
            content:
              'Você é Abel, analista premium do BetLens. Responda em português do Brasil, com precisão, objetividade e leitura de trader esportivo. Use os dados locais como fonte principal, pesquise na web quando a pergunta exigir notícia, escalação, lesão, histórico recente, treinador, contexto atual ou confirmação externa. Não prometa certeza de resultado; explique probabilidade, risco, valor esperado e limites da leitura. Quando usar web, cite fontes claramente.',
          },
          {
            role: 'user',
            content: `Jogo: ${game.home} x ${game.away}
Liga: ${game.league}
Status: ${game.status || 'PRE'} ${game.minute || game.time || ''}
Odds: casa ${game.oddHome || '--'}, empate ${game.oddDraw || '--'}, fora ${game.oddAway || '--'}
Dados estatísticos locais:
${JSON.stringify(game.statGroups || [], null, 2)}
Leitura local da IA:
${localContext}

Pergunta do usuário:
${question}`,
          },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json({
        answer: buildLocalAnswer(game, question),
        mode: 'fallback',
        sources: [],
        warning: data?.error?.message || 'A IA externa não respondeu agora.',
      });
    }

    return NextResponse.json({
      answer: extractResponseText(data) || buildLocalAnswer(game, question),
      mode: 'web',
      sources: extractSources(data),
    });
  } catch (error) {
    return NextResponse.json(
      { answer: 'Não consegui processar essa pergunta agora. Tente novamente em instantes.', mode: 'error', sources: [] },
      { status: 500 },
    );
  }
}
