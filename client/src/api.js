export const ERRORS = {
  invalid_username: 'Pseudo invalide : 3 à 24 caractères (lettres, chiffres, _ . -).',
  too_many_attempts: 'Trop d’essais. Réessayez dans quelques minutes.',
  not_enough_coins: 'Pas assez de pièces pour jouer. Recharge d’abord.',
  refill_wait: 'Recharge déjà utilisée récemment : réessaie un peu plus tard.',
  refill_not_needed: 'Tu as encore assez de pièces pour jouer.',
  level_locked: 'Ce niveau n’est pas encore débloqué.',
  pi_not_configured: 'Les paiements Pi ne sont pas encore activés sur ce serveur.',
  pi_account_required: 'Connecte-toi avec ton compte Pi pour acheter des pièces.',
  payment_mismatch: 'Ce paiement ne correspond pas à ta commande.',
  payment_not_ready: 'Paiement pas encore confirmé par Pi. Réessaie dans un instant.',
  already_paid: 'Cette commande est déjà payée.',
  too_many_requests: 'Doucement : réessayez dans une minute.',
  server_not_configured: 'Le serveur n’est pas encore configuré.',
  pi_verification_failed: 'Pi n’a pas pu confirmer votre compte.',
  pi_unreachable: 'Pi est injoignable pour le moment.',
  pi_already_used: 'Ce compte Pi est déjà lié à un autre joueur.',
  unauthorized: 'Session expirée. Reconnectez-vous.',
  not_enough_questions: 'Pas encore assez de questions dans cette catégorie. Elles arrivent bientôt !',
  already_answered: 'Cette question a déjà reçu une réponse.',
  game_finished: 'Cette partie est terminée.',
  daily_already_played: 'Tu as déjà joué le défi du jour. Reviens demain !',
  bad_request: 'Requête invalide.',
  database_error: 'Le serveur rencontre un problème. Réessaie dans un instant.',
};

export const STORAGE_KEY = 'orqivana_session';
export const readToken = () => { try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; } };
export const saveToken = (t) => { try { t ? localStorage.setItem(STORAGE_KEY, t) : localStorage.removeItem(STORAGE_KEY); } catch { /* ignoré */ } };

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(ERRORS[data.error] || 'Une erreur est survenue. Réessayez.');
    err.code = data.error;
    err.status = res.status;
    throw err;
  }
  return data;
}
