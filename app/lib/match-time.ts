const SAO_PAULO_TZ = 'America/Sao_Paulo';

function rawTimeIsUnknown(value?: string) {
  const raw = String(value || '');
  const match = raw.match(/T(\d{2}):(\d{2})|\s(\d{2}):(\d{2})/);
  if (!match) return false;

  const hour = match[1] || match[3];
  const minute = match[2] || match[4];
  return hour === '00' && minute === '00';
}

function parseDate(value?: string) {
  const raw = String(value || '').trim();
  if (!raw) return null;

  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function saoPauloDateKey(value?: string) {
  const date = parseDate(value);
  if (!date) return String(value || '').slice(0, 10);

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatSaoPauloMatchTime(value?: string) {
  if (!value) return 'Horário a confirmar';
  if (rawTimeIsUnknown(value)) return 'Horário a confirmar';

  const date = parseDate(value);
  if (!date) return 'Horário a confirmar';

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
