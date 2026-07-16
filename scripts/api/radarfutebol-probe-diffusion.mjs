import { extractRadarPage, fetchText, radarUrl } from './radarfutebol-shared.mjs';

const input = process.argv[2] || process.env.BETLENS_RADARFUTEBOL_URL;
const url = radarUrl(input);

console.log('RadarFutebol Probe Diffusion');
console.log('URL:', url);

const html = await fetchText(url);
const page = extractRadarPage(html);
const eventId = page.williamHillId;

if (!eventId) {
  throw new Error('Nao encontrei o id do evento iframe/WilliamHill.');
}

const topic = 'scoreboards/v1/OB_EV' + eventId;
const incidentTopic = topic + '/incidents';
const sp = encodeURIComponent(JSON.stringify({ src: 'traf_sb_football', origin: 'https://radarfutebol.xyz' }));
const wsUrl = 'wss://radarfutebol.xyz:443/diffusion?ty=WB&v=18&ca=8&r=300000&sp=' + sp;

console.log('Jogo:', (page.homeName || '?') + ' x ' + (page.awayName || '?'));
console.log('Evento iframe/WilliamHill:', eventId);
console.log('Topico:', topic);
console.log('Topico incidentes:', incidentTopic);
console.log('WebSocket:', wsUrl.replace(/sp=.*/, 'sp=(...)'));

await new Promise((resolve) => {
  const ws = new WebSocket(wsUrl);
  const timer = setTimeout(() => {
    console.log('Resultado: sem resposta em 8s.');
    try {
      ws.close();
    } catch {}
    resolve();
  }, 8000);

  ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    console.log('Conexao aberta. Aguardando handshake...');
  };
  ws.onmessage = (event) => {
    const buffer = Buffer.from(event.data);
    console.log('Handshake recebido:', buffer.length, 'bytes');
    console.log('Primeiros bytes:', buffer.slice(0, 80).toString('hex'));
    clearTimeout(timer);
    ws.close();
    resolve();
  };
  ws.onerror = (event) => {
    console.log('Erro WebSocket:', event?.message || event?.type || String(event));
  };
  ws.onclose = (event) => {
    clearTimeout(timer);
    console.log('Conexao fechada:', event.code, event.reason || '');
    if (event.code === 1008) {
      console.log('Diagnostico: servidor bloqueou a conexao direta. Provavel exigencia de cliente/browser Diffusion autorizado.');
    }
    resolve();
  };
});
