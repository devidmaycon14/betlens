import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = 'C:\\betlens';
const logsDir = path.join(root, 'logs');
fs.mkdirSync(logsDir, { recursive: true });

function nowStamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

const logPath = path.join(logsDir, 'sync-' + nowStamp() + '.log');

function write(message) {
  const line = String(message);
  console.log(line);
  fs.appendFileSync(logPath, line + '\n');
}

function run(label, command, args) {
  write('');
  write('=== ' + label + ' ===');
  const result = spawnSync(command, args, {
    cwd: root,
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      BETLENS_PROVIDER_SOURCE: process.env.BETLENS_PROVIDER_SOURCE || 'bet365',
      BETLENS_PROVIDER_BASE_URL: process.env.BETLENS_PROVIDER_BASE_URL || 'https://apicomunidade.futpythontrader.com',
      BETLENS_PROVIDER_SYNC_DAYS: process.env.BETLENS_PROVIDER_SYNC_DAYS || '14',
      BETLENS_PROVIDER_HISTORY_SEASONS: process.env.BETLENS_PROVIDER_HISTORY_SEASONS || String(new Date().getFullYear()),
      BETLENS_PROVIDER_HISTORY_LIMIT: process.env.BETLENS_PROVIDER_HISTORY_LIMIT || '2000',
    },
    encoding: 'utf8',
  });

  if (result.stdout) write(result.stdout.trimEnd());
  if (result.stderr) write(result.stderr.trimEnd());

  if (result.status !== 0) {
    throw new Error(label + ' falhou com codigo ' + result.status);
  }
}

write('BetLens Sync iniciado em ' + new Date().toLocaleString('pt-BR'));
write('Log: ' + logPath);

run('1. Atualizar jogos futuros e odds da API', 'node', ['scripts/api/sync-upcoming-provider.mjs']);
run('2. Atualizar historico estatistico das ligas dos jogos futuros', 'node', ['scripts/api/sync-history-for-upcoming.mjs']);

write('');
write('BetLens Sync concluido com sucesso em ' + new Date().toLocaleString('pt-BR'));
write('PocketBase atualizado. A BetLens ja pode consumir esses dados nas abas.');
