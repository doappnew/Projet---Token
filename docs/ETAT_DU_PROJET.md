# ORQIVANA — état exact du projet (mis à jour le 23 décembre 2026, 14h, heure du Bénin)

Document de référence pour ne pas se perdre. **Aucun secret ici** (ni clé, ni phrase secrète, ni mot de passe). Les secrets se mettent uniquement dans Render, jamais dans le chat ni dans le code.

## 1. Les deux environnements (strictement séparés)

| | TESTNET | MAINNET |
|---|---|---|
| Dépôt GitHub | `doappnew/Projet---Token` (branche main) | `doappnew/Token--M` (branche main) |
| Compte Render | biostaz12@gmail.com (workspace `tea-dcg8ns49v7es738mai3g`) | hackath01@outlook.com (workspace `tea-dclrv8nlk1mc73bu1lgg`) |
| Service Render | `quiz-pi` (`srv-dcg8s1cs728c73c6v7t0`) | `orqivana-mainnet` (`srv-dcls1b29lscs73ct46h0`) |
| Adresse | https://quiz-pi.onrender.com (et `orqivana4529.pinet.com` dans le Pi Browser) | https://orqivana-mainnet.onrender.com |
| Projet Supabase | `ghypihmftdfqrvdvczkl` (compte biostaz12) | `bxxjrtqvukmkwsnlscsu` « orqivana-mainnet » (même compte Supabase) |
| Mode QIVA | Token testnet réel (pool, réserve, retrait) | `QIVA_MODE=internal` : paiement en Pi, essence interne, pas de blockchain, pas de retrait |

Le connecteur Render bascule parfois d'un compte à l'autre : **toujours vérifier `list_workspaces` avant toute action**. Ne jamais confirmer un « Rollback » Render (il restaure d'anciennes variables).

## 2. Token QIVA (testnet uniquement pour l'instant)
- Émetteur : `GCDE75EN7SCCZXBXUQZRSZSUSZD4BPBTNKFR4YKWHKYRIRDGBMC454XE`, domaine d'accueil `quiz-pi.onrender.com`.
- Pool QIVA / Test-Pi (frais 30 bps) : id `2b158af470474fb61ac291780ddb1dcef02470c8daaf65e69d97f1610f17382a`. Vérifié sur la blockchain le 23/12 : environ 1 610 Test-Pi pour 15 999 QIVA (prix ≈ 0,1).
- Le Wallet de Pi affiche encore « N/A », « réserves 0 » et ne liste pas le pool dans « More LPs » : défaut d'affichage côté Pi (cause non vérifiée). Message de signalement rédigé en anglais, **à envoyer** par le portail de support Pi (non confirmé envoyé).
- Le prix affiché par le Wallet semble être celui du dernier échange (hypothèse), pas celui du pool.
- Outils admin testnet (Admin → Réserves) : rééquilibrer, ajouter de la liquidité, recharger. Le dépôt mainnet ne contient PAS l'outil d'ajout de liquidité (ajouté après la copie).

## 3. Ce qui est vérifié
- Achat de QIVA avec π sur testnet : commande payée, 5 QIVA crédités dans la base (22–23/12).
- Rééquilibrage (873 QIVA vendus) et ajout de liquidité (1 500 Test-Pi + 15 052 QIVA) : confirmés par les journaux et la blockchain.
- Tests automatiques : 93 réussis, 0 échec (dépôt testnet).
- Base mainnet : migrations 001 à 015 appliquées. **Non appliquée volontairement : 016 (test de réception).** Reste une ancienne version de `award_xp` à 4 paramètres (inoffensive : le code appelle la version à 5 paramètres).

## 4. Ce qui n'est PAS vérifié
- Retrait de QIVA de bout en bout, règlement de la course quotidienne, recharge de réserve sur testnet.
- Test de réception contre le vrai serveur Pi (seulement testé en simulation).
- Règles officielles du concours Pi Next (testnet accepté ou mainnet exigé ?), règles Pi sur le token mainnet, avis juridique.
- Le démarrage du service mainnet avec ses clés (elles ne sont pas encore ajoutées).

## 5. Test de réception (testnet uniquement)
- L'application envoie 0,1 Test-Pi (plafond 1) à 5 pionniers au maximum (A2U). Bouton « Recevoir mes Test-Pi » : jeu → **Profil**, tout en haut.
- Variables Render testnet : `TEST_RECEIVE_ENABLED=1` (**déjà réglée**), `PI_API_KEY` (déjà là), `WALLET_PRIVATE_SEED` (**à ajouter par le propriétaire**, secret), `TEST_RECEIVE_AMOUNT` (optionnel).
- Le bouton n'apparaît que si les trois premières sont valides. Détails : `docs/TEST_RECEPTION.md`. **Ne jamais mettre cette fonction en mainnet.**

## 6. À faire, dans l'ordre
1. Propriétaire : ajouter `WALLET_PRIVATE_SEED` sur le Render testnet, vérifier que le portefeuille a des Test-Pi, tester le bouton avec un pionnier KYC.
2. Propriétaire : ajouter sur le Render mainnet `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (du projet mainnet), `JWT_SECRET` (différent du testnet), `PI_API_KEY`, `PI_VALIDATION_KEY` (de l'app **mainnet**), `ADMIN_USERNAMES`. Ne pas mettre `DEV_USERNAMES` ni `PI_TESTNET_*`.
3. Propriétaire : dans le portail Pi, app mainnet avec l'adresse `https://orqivana-mainnet.onrender.com` ; **vérifier que « Terms of Service URL » et « Privacy » pointent vers ce domaine** (une capture montrait une adresse `learning-local-test-vpll.onrender.com`, qui n'est pas la nôtre).
4. Assistant : logo (`client/public/assets/orqtest.png`, 512×512, bleu et or), image d'intro (≥ 400×400) et captures (≥ 750×1500, PNG/JPG ≤ 1 Mo) à générer.
5. Envoyer le signalement au support Pi (pool non affiché).
6. Avant le mainnet : retirer outils de dev (`/dev-token.html`, `DEV_USERNAMES`, rééquilibrage), textes « Test-Pi/testnet », renseigner éditeur et e-mail de contact dans les pages légales, avis juridique avant tout token mainnet.
7. Vérifier les règles officielles du concours (capture de l'onglet Hackathon). Date limite annoncée par des sources tierces : 5 janvier 2027, 23h59 (heure du Pacifique).
8. Décisions en attente : couper le mode développeur pour tester une plongée payante ; Moto Rush et Quiz restent gratuits ou consomment du QIVA.

## 7. Règles à respecter
- Jamais de clé secrète, phrase de récupération ou mot de passe dans le chat. Tout secret collé dans le chat doit être remplacé.
- Ne jamais toucher à un autre projet Supabase ni à un autre compte Render sans accord.
- Tout paiement dans l'app se fait en Pi. Pas de jeu d'argent, pas de hasard payant, pas de promesse de gain ni de prix.
- Le QIVA ne se gagne pas en tirant : points et XP seulement ; QIVA via achat et défis quotidiens (financés par la réserve).
- Côté mainnet : défis sans gain retirable tant que le token n'existe pas.
- Déployer sur Render seulement sur demande du propriétaire.
