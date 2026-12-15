import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

// Mots de passe : scrypt avec sel aléatoire (intégré à Node, aucune dépendance).
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [algo, saltHex, keyHex] = String(stored || '').split('$');
  if (algo !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const key = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(key, expected);
}

// Faux hachage utilisé quand l'email n'existe pas, pour que le temps de réponse ne révèle rien.
let dummyHash;
export async function burnTime(password) {
  dummyHash ??= await hashPassword('mot-de-passe-factice');
  await verifyPassword(password, dummyHash);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
export const validEmail = (e) => typeof e === 'string' && e.length <= 254 && EMAIL_RE.test(e);
export const validPassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 128;
export const validUsername = (u) => typeof u === 'string' && /^[A-Za-z0-9_.-]{3,24}$/.test(u);

// Limite d'essais ratés : 8 par quart d'heure pour une même adresse IP et un même email.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const failures = new Map();

export function isBlocked(key, max = MAX_FAILURES) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > WINDOW_MS) {
    failures.delete(key);
    return false;
  }
  return entry.count >= max;
}

export function recordFailure(key) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || now - entry.first > WINDOW_MS) failures.set(key, { count: 1, first: now });
  else entry.count += 1;
}

export const clearFailures = (key) => failures.delete(key);

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of failures) if (now - entry.first > WINDOW_MS) failures.delete(key);
}, WINDOW_MS).unref();
