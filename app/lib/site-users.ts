import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(scryptCallback);
const USERS_FILE = path.join(process.cwd(), 'storage', 'site-users.json');

type StoredUser = {
  username: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
};

function defaultUser() {
  return (process.env.BETLENS_LOGIN_USER || 'admin').trim().toLowerCase();
}

function defaultPassword() {
  return process.env.BETLENS_LOGIN_PASSWORD || 'betlens2026';
}

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

async function readUsers(): Promise<StoredUser[]> {
  try {
    const raw = await fs.readFile(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.users) ? parsed.users : [];
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return [];
    throw error;
  }
}

async function writeUsers(users: StoredUser[]) {
  await fs.mkdir(path.dirname(USERS_FILE), { recursive: true });
  await fs.writeFile(USERS_FILE, JSON.stringify({ users }, null, 2) + '\n', 'utf8');
}

async function hashPassword(password: string, salt: string) {
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return derivedKey.toString('hex');
}

async function verifyPassword(password: string, user: StoredUser) {
  const hash = Buffer.from(await hashPassword(password, user.salt), 'hex');
  const savedHash = Buffer.from(user.passwordHash, 'hex');

  if (hash.length !== savedHash.length) return false;
  return timingSafeEqual(hash, savedHash);
}

export async function authenticateSiteUser(username: string, password: string) {
  const normalized = normalizeUsername(username);
  const users = await readUsers();
  const user = users.find((item) => item.username === normalized);

  if (user && await verifyPassword(password, user)) {
    return { username: user.username };
  }

  if (normalized === defaultUser() && password === defaultPassword()) {
    return { username: normalized };
  }

  return null;
}

export async function createSiteUser(username: string, password: string, confirmPassword: string) {
  const normalized = normalizeUsername(username);

  if (!/^[a-z0-9._-]{3,32}$/.test(normalized)) {
    return { ok: false, message: 'Use de 3 a 32 caracteres: letras, números, ponto, traço ou underline.' };
  }

  if (password.length < 6) {
    return { ok: false, message: 'A senha precisa ter pelo menos 6 caracteres.' };
  }

  if (password !== confirmPassword) {
    return { ok: false, message: 'As senhas não conferem.' };
  }

  const users = await readUsers();
  const alreadyExists = users.some((item) => item.username === normalized) || normalized === defaultUser();

  if (alreadyExists) {
    return { ok: false, message: 'Esse usuário já existe.' };
  }

  const salt = randomBytes(16).toString('hex');
  const passwordHash = await hashPassword(password, salt);

  users.push({
    username: normalized,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  });

  await writeUsers(users);

  return { ok: true, username: normalized };
}
