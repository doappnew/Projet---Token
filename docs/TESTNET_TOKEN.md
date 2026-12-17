# Token d'essai sur Pi Testnet (aucune valeur)

But : apprendre. Ce token ne vaut rien et ne va pas sur le Mainnet.

## Avant de lancer le script
1. Dans le Pi Wallet, passer en mode Testnet, créer **deux portefeuilles** et les activer (Issuer et Distributor).
2. Les clés secrètes (S...) restent chez toi. Jamais dans le chat, jamais dans GitHub.
3. Lancer `scripts/testnet-token.mjs` (voir l'en-tête du fichier).

## Fichier pi.toml (pour que le token apparaisse dans le Pi Wallet)
À servir sur `https://<domaine>/.well-known/pi.toml` (champs demandés par Pi : code, issuer, name, desc, image) :

```toml
[[CURRENCIES]]
code = "ORQTEST"
issuer = "G...ADRESSE_PUBLIQUE_DE_L_ISSUER"
name = "ORQIVANA Test"
desc = "Token d'essai ORQIVANA sur Pi Testnet, sans valeur."
image = "https://quiz-pi.onrender.com/assets/orqtest.png"
```

Puis dans le Pi Wallet (testnet) : ajouter le token. Pour échanger, créer un pool de liquidité avec du Test-Pi.

Statut : script écrit, **non testé** (le réseau testnet n'est pas joignable depuis mon espace de travail).
