# Test de réception (Pi Testnet uniquement)

L'application **envoie** quelques Test-Pi à des pionniers (paiement App → Utilisateur, A2U). Ce n'est pas un paiement fait par l'utilisateur. 5 places au maximum, une par compte, un seul envoi à la fois.

## Prérequis côté Pi
- URL de l'application validée dans le Developer Portal.
- Portefeuille de l'application créé sur **Testnet** et approvisionné en Test-Pi.
- `PI_API_KEY` de **cette** application.

- Le pionnier doit accepter les permissions `payments` et `wallet_address` au moment du test (fenêtre de Pi).

## Variables Render (testnet seulement)
- `TEST_RECEIVE_ENABLED=1`
- `WALLET_PRIVATE_SEED` : phrase secrète du portefeuille de l'application (**secret**, jamais dans le chat ni dans le code).
- `TEST_RECEIVE_AMOUNT` (optionnel) : 0,1 par défaut, plafond en dur à 1.

Éteint par défaut. Si la phrase secrète est invalide, la fonction reste éteinte.

## Statuts
`reserve` → `envoi` → `envoye` → `complete`. Échec sûr : `echoue` (place libérée). Résultat incertain : `a_verifier` (aucun renvoi automatique ; vérification manuelle : `GET /api/admin/test-receive`, puis explorateur Testnet).

## Retrait avant le Mainnet
Supprimer `server/game/testReceive.js`, `server/game/testReceiveRoutes.js`, `client/src/components/TestReceive.jsx`, `test/testreceive.test.js`, l'import et l'appel dans `server/index.js`, le bloc dans `client/src/pages/Profile.jsx`, et ne pas appliquer la migration `016_test_receive.sql` sur la base Mainnet.
