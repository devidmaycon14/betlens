export const AUTH_COOKIE = 'betlens_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

type SessionPayload = {
  u: string;
  exp: number;
};

function authSecret() {
  return process.env.BETLENS_LOGIN_SESSION || process.env.BETLENS_AUTH_SECRET || 'betlens-local-session-v2';
}

function toBase64Url(value: string) {
  return btoa(value).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(value: string) {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((value.length + 3) % 4);
  return atob(padded);
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function signature(payload: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(authSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toHex(signed);
}

export async function createSessionToken(username: string) {
  const payload: SessionPayload = {
    u: username,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  return `${encodedPayload}.${await signature(encodedPayload)}`;
}

export async function verifySessionToken(token?: string) {
  if (!token) return false;

  const [encodedPayload, tokenSignature] = token.split('.');
  if (!encodedPayload || !tokenSignature) return false;

  if ((await signature(encodedPayload)) !== tokenSignature) return false;

  try {
    const payload = JSON.parse(fromBase64Url(encodedPayload)) as SessionPayload;
    return Boolean(payload.u && payload.exp > Date.now());
  } catch {
    return false;
  }
}
