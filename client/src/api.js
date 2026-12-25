import { getLang } from './i18n.js';

export const ERRORS = {
  invalid_username: 'Pseudo invalide : 3 à 24 caractères (lettres, chiffres, _ . -).',
  too_many_attempts: 'Trop d’essais. Réessayez dans quelques minutes.',
  not_enough_coins: 'Pas assez de QIVA pour jouer. Achète du QIVA avec du π dans la boutique.',
  refill_wait: 'Recharge déjà utilisée récemment : réessaie un peu plus tard.',
  refill_not_needed: 'Tu as encore assez de pièces pour jouer.',
  level_locked: 'Ce niveau n’est pas encore débloqué.',
  pi_not_configured: 'Les paiements Pi ne sont pas encore activés sur ce serveur.',
  pi_account_required: 'Connecte-toi avec ton compte Pi pour acheter des pièces.',
  payment_mismatch: 'Ce paiement ne correspond pas à ta commande.',
  payment_not_ready: 'Paiement pas encore confirmé par Pi. Réessaie dans un instant.',
  already_paid: 'Cette commande est déjà payée.',
  low_balance: 'Réserve insuffisante pour le moment. Réessaie plus tard.',
  sold_out: 'Ce coffre est épuisé pour le moment. Réessaie plus tard.',
  sale_disabled: 'La boutique de QIVA n’est pas ouverte.',
  spend_disabled: 'L’échange en pièces n’est pas ouvert.',
  insufficient: 'Solde QIVA insuffisant.',
  bad_amount: 'Montant invalide.',
  daily_cap: 'Plafond de rachat du jour atteint.',
  pool_unavailable: 'Le pool est introuvable pour le moment.',
  too_many_requests: 'Doucement : réessayez dans une minute.',
  server_not_configured: 'Le serveur n’est pas encore configuré.',
  pi_verification_failed: 'Pi n’a pas pu confirmer votre compte.',
  pi_unreachable: 'Pi est injoignable pour le moment.',
  pi_already_used: 'Ce compte Pi est déjà lié à un autre joueur.',
  unauthorized: 'Session expirée. Reconnectez-vous.',
  not_enough_questions: 'Tu as vu toutes les questions disponibles dans cette catégorie. De nouvelles arrivent bientôt !',
  already_answered: 'Cette question a déjà reçu une réponse.',
  game_finished: 'Cette partie est terminée.',
  daily_already_played: 'Le jeu gratuit se joue une seule fois par jour et se renouvelle chaque jour. Pour continuer maintenant, recharge du QIVA avec Pi.',
  bad_request: 'Requête invalide.',
  no_attempts_left: 'Plus d’essais classés aujourd’hui. Reviens demain !',
  bad_address: 'Adresse invalide : elle commence par G et fait 56 caractères (jamais une clé secrète).',
  address_taken: 'Cette adresse est déjà liée à un autre joueur.',
  no_address: 'Lie d’abord ton adresse Pi Wallet.',
  no_trustline: 'Active QIVA dans ton Pi Wallet (More Tokens → QIVA → ajouter), puis réessaie.',
  account_not_found: 'Ton portefeuille est introuvable ou pas encore activé.',
  below_min: 'Montant trop faible (minimum affiché plus bas).',
  in_progress: 'Un retrait est déjà en cours. Patiente un instant.',
  send_failed: 'Envoi impossible pour le moment. Ton solde a été remboursé.',
  not_configured: 'Le retrait n’est pas encore configuré.',
  database_error: 'Le serveur rencontre un problème. Réessaie dans un instant.',
  busy: 'Un envoi est déjà en cours. Réessaie dans une minute.',
  wallet_mismatch: 'Envoi refusé : portefeuille de l’application différent.',
  missing_scope: 'Autorise l’accès à ton portefeuille Pi (wallet) puis réessaie.',
  uid_mismatch: 'Reconnecte-toi avec le même compte Pi.',
  no_destination: 'Pi n’a pas fourni d’adresse de réception. Réessaie plus tard.',
  a_verifier: 'Envoi en cours de vérification par l’équipe. Ne relance pas.',
};

export const ERRORS_EN = {
  invalid_username: 'Invalid username: 3 to 24 characters (letters, digits, _ . -).',
  too_many_attempts: 'Too many attempts. Try again in a few minutes.',
  not_enough_coins: 'Not enough QIVA to play. Buy QIVA with π in the shop.',
  level_locked: 'This level is not unlocked yet.',
  pi_not_configured: 'Pi payments are not enabled on this server yet.',
  pi_account_required: 'Sign in with your Pi account to buy QIVA.',
  payment_mismatch: 'This payment does not match your order.',
  payment_not_ready: 'Payment not confirmed by Pi yet. Try again in a moment.',
  already_paid: 'This order is already paid.',
  sold_out: 'This chest is sold out for now. Try again later.',
  sale_disabled: 'The QIVA shop is not open.',
  insufficient: 'Not enough QIVA.',
  bad_amount: 'Invalid amount.',
  too_many_requests: 'Slow down: try again in a minute.',
  server_not_configured: 'The server is not configured yet.',
  pi_verification_failed: 'Pi could not confirm your account.',
  pi_unreachable: 'Pi cannot be reached right now.',
  pi_already_used: 'This Pi account is already linked to another player.',
  unauthorized: 'Session expired. Please sign in again.',
  not_enough_questions: 'You have seen every available question in this category. New ones are coming soon!',
  already_answered: 'This question has already been answered.',
  game_finished: 'This game is over.',
  daily_already_played: 'The free game can be played once a day and renews every day. To keep playing now, top up QIVA with Pi.',
  bad_request: 'Invalid request.',
  no_attempts_left: 'No ranked attempts left today. Come back tomorrow!',
  database_error: 'The server has a problem. Try again in a moment.',
  wallet_mismatch: 'Refused: different app wallet.',
  missing_scope: 'Allow access to your Pi wallet, then try again.',
  uid_mismatch: 'Sign in again with the same Pi account.',
};
export const errText = (code) => (getLang() === 'en' ? ERRORS_EN[code] : null) || ERRORS[code] || (getLang() === 'en' ? 'Something went wrong. Please try again.' : 'Une erreur est survenue. Réessayez.');

export const STORAGE_KEY = 'orqivana_session';
export const readToken = () => { try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; } };
export const saveToken = (t) => { try { t ? localStorage.setItem(STORAGE_KEY, t) : localStorage.removeItem(STORAGE_KEY); } catch { /* ignoré */ } };

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      'x-lang': getLang(),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(errText(data.error));
    err.code = data.error;
    err.status = res.status;
    throw err;
  }
  return data;
}
