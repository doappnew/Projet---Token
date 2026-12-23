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
  low_balance: 'Le Distributor n’a pas assez de Test-Pi libres. Envoie-lui quelques Test-Pi depuis ton Pi Wallet (adresse affichée dans Réserves).',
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
  not_enough_questions: 'Pas encore assez de questions dans cette catégorie. Elles arrivent bientôt !',
  already_answered: 'Cette question a déjà reçu une réponse.',
  game_finished: 'Cette partie est terminée.',
  daily_already_played: 'Tu as déjà joué le défi du jour. Reviens demain !',
  bad_request: 'Requête invalide.',
  no_attempts_left: 'Plus d’essais classés aujourd’hui. Reviens demain !',
  bad_address: 'Adresse invalide : elle commence par G et fait 56 caractères (jamais une clé secrète).',
  address_taken: 'Cette adresse est déjà liée à un autre joueur.',
  no_address: 'Lie d’abord ton adresse Pi Wallet.',
  no_trustline: 'Active QIVA dans ton Pi Wallet (More Tokens → QIVA → ajouter), puis réessaie.',
  account_not_found: 'Ton portefeuille testnet est introuvable ou pas encore activé.',
  below_min: 'Montant trop faible (minimum affiché plus bas).',
  in_progress: 'Un retrait est déjà en cours. Patiente un instant.',
  send_failed: 'Envoi impossible pour le moment. Ton solde a été remboursé.',
  testnet_error: 'Le testnet Pi ne répond pas. Réessaie plus tard.',
  not_configured: 'Le retrait n’est pas encore configuré.',
  database_error: 'Le serveur rencontre un problème. Réessaie dans un instant.',
  disabled: 'Le test de réception n’est pas ouvert pour le moment.',
  already: 'Tu as déjà ta place dans le test de réception.',
  full: 'Les 5 places du test sont prises.',
  busy: 'Un envoi est déjà en cours. Réessaie dans une minute.',
  closed: 'Le test de réception est fermé.',
  not_testnet: 'Envoi refusé : le paiement n’était pas sur Pi Testnet.',
  wallet_mismatch: 'Envoi refusé : portefeuille de l’application différent.',
  missing_scope: 'Pi n’a pas reçu ton autorisation « paiements ». Ferme puis rouvre l’app dans le Pi Browser, accepte la demande de Pi, puis réessaie.',
  uid_mismatch: 'Ton compte Pi ne correspond pas à celui enregistré dans l’app. Déconnecte-toi, reconnecte-toi avec Pi, puis réessaie.',
  no_destination: 'Pi n’a pas fourni d’adresse de réception. Réessaie plus tard.',
  a_verifier: 'Envoi en cours de vérification par l’équipe. Ne relance pas.',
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
