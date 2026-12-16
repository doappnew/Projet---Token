// Limite d'essais par adresse IP (la connexion se fait uniquement avec le compte Pi).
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
