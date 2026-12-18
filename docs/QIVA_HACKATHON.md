# ORQIVANA × QIVA — Dossier de synthèse (hackathon Pi Next) et plan de reprise

Document de référence écrit le 18 décembre 2026. Il regroupe : le projet, le hackathon, la stratégie de conformité, l'économie de QIVA (décisions et débats), l'architecture, le plan de construction à la reprise et le script de la vidéo de démonstration.
Convention : **[Vérifié]** = lu dans une source officielle ou observé ; **[Hypothèse]** = choix de travail ; **[À vérifier]** = non confirmé.

---

## 1. Le projet en une page

**ORQIVANA** (« PLAY • LEARN • WIN ») est une plateforme de jeux pour le Pi Browser et le web, avec un hub de jeux :
- **Quiz** : 6 catégories, 4 niveaux, modes Solo/Chrono/Survie, défi du jour.
- **Aqua Hunt** : jeu de tir sous-marin, armes améliorables.
- **Moto Rush** (bêta, 3D) : course d'obstacles ; **course du jour** identique pour tous, vérifiée par le serveur.
- **Défis du jour** sur l'accueil, **espace administrateur**, **10 coffres d'approvisionnement** payés en Pi, **portefeuille QIVA**.
- Chaque jeu a son propre espace avec les mêmes onglets (Accueil, Missions, Jouer, Récompenses, Profil, Plus).

**QIVA** est le jeton d'essai (Pi Testnet) de la plateforme : 100 000 émis, listé dans le Pi Wallet, pool QIVA/Test-Pi créé (prix de départ visé : 1 Test-Pi ≈ 10 QIVA [Hypothèse, à vérifier dans « My LPs »]).

### Pitch (English, for the submission)
ORQIVANA is a skill-games hub for Pi Browser. Players enjoy a quiz, an underwater hunt and a 3D motorbike race, with a daily challenge that is identical for everyone and validated server-side (anti-cheat replay). Game coins are bought with Pi through server-verified payments. Daily-challenge winners earn QIVA, a utility token (Pi Testnet) funded by a fixed reserve, which they can withdraw to their own Pi Wallet and swap on the Pi DEX. QIVA holders unlock loyalty tiers. No gambling, no guaranteed returns, rewards are pre-funded.

---

## 2. Le hackathon Pi Next — faits [Vérifié, sources tierces à recouper avec la page officielle]

- Ouverture : **19 novembre 2026** ; dépôt final : **5 janvier 2027, 23 h 59 (heure du Pacifique)** = 6 janvier 2027, 07 h 59 UTC. Il reste environ **18 jours** au 18 décembre.
- Dotation : **200 000 USDT** = Judges' Pick 50 000 (25 000 / 15 000 / 10 000) + Community Engagement Awards 150 000 (jusqu'à 2 équipes : évaluation + engagement, rétention, traction) ; en plus, jusqu'à 20 millions de Pi de soutien marketing (outil d'exposition, non garanti).
- Inscription : onglet « Hackathon » du **Developer Web Console**, dans le Pi Browser. Chaque membre d'équipe doit s'inscrire ; un seul membre dépose l'app.
- **6 critères de jugement** : (1) conformité aux **Mainnet Listing Guidelines**, (2) utilité Pi et besoins de l'écosystème, (3) complétude technique et innovation, (4) UI/UX et accessibilité, (5) utilité à long terme sur le Mainnet, (6) unicité.
- **À fournir** : vidéo de démonstration **publique ≤ 3 minutes** (ce que fait l'app, parcours des fonctions et de l'interface, utilisateurs visés, problème résolu, rôle de Pi) ; nom de l'app **en anglais** ; **logo** conforme aux règles de marque Pi ; **description en anglais** ; **captures d'interface** ; intégration PiNet ; **politique de confidentialité** (déjà en ligne : `/privacy`).
- Calendrier Pi : DEX, AMM et Launchpad prévus sur le **Mainnet au 1er trimestre 2027** ; il n'y a pas de règles Mainnet publiées pour la création de jetons.
- [À vérifier] Les règles exactes de la page officielle (éligibilité KYC, apps testnet acceptées ou non, lien avec App Studio / SoloHost). Lire la page du Developer Web Console avant le dépôt.

Sources : bitrue.com/blog/pi-next-hackathon-guide ; coinranking.com (Pi Next) ; coinstats.app ; pi-apps.github.io/pi-sdk-docs/getting-started/MainnetListing.

---

## 3. Conformité : règle de Pi sur les paiements et les jetons

- [Vérifié] Les conditions de listing Mainnet disent que **toutes les transactions doivent se faire en Pi, sans prise en charge de jetons autres que Pi ni de monnaies classiques**. Des sites tiers parlent de « Pi ou jetons basés sur Pi » : le texte officiel prime.
- Ce critère pèse dans le jugement (critère 1). Une app qui dépense du QIVA comme monnaie interne risque d'être mal notée.

### Règles de conception retenues
1. **Tout paiement dans l'app est en Pi** : pièces de jeu, coffres, skins visuels.
2. **Les skins sont purement visuels** : jamais convertibles en QIVA (sinon vente de jeton déguisée).
3. **QIVA** : se gagne dans des défis à entrée gratuite, même nombre d'essais pour tous, lot financé par la réserve. Il se retire vers le Pi Wallet et s'échange dans le pool. Son utilité passe par **« détenir pour débloquer »** (paliers), pas par un paiement en QIVA.
4. **Interrupteur** `QIVA_SPEND_ENABLED` (par défaut **coupé** en conformité Mainnet) pour tester « dépenser du QIVA » sur le testnet seulement.
5. Aucun avantage au classement lié à QIVA ; aucun prix financé par les paiements d'entrée des autres joueurs.
6. Avis juridique avant tout Mainnet : jeton vendu au public, entrées payantes avec prix, garde de soldes pour des joueurs, retraits/revente.

### Recommandation pour le dépôt au hackathon [Hypothèse]
Déposer une version **conforme** : paiements en Pi uniquement, QIVA présenté comme récompense/fidélité sur testnet avec feuille de route Mainnet, explication claire des garde-fous. Le modèle « QIVA = essence du jeu acheté en Pi » (§5.3) se présente comme **évolution testnet**, pas comme fonction principale.

---

## 4. État actuel (au 18 décembre 2026)

**En ligne (dernier déploiement vérifié : commit `c143006`)** : hub, Quiz, Aqua Hunt, Moto Rush v3 3D, boutique Pi de coffres (10 coffres, 1 000 à 5 500 pièces, 0,5 à 2,3 π de test), défis du jour (Moto live), portefeuille QIVA + retrait, espace admin (stats, joueurs, achats, gagnants, retraits), espaces de jeu avec onglets.
**Poussé sur GitHub mais PAS déployé** : outil de création de pool (route `/api/dev/token/pool`, onglet admin « Outils »), défauts 500/50. Le pool a finalement été créé depuis le Pi Wallet : l'outil sert de repli et sera retiré avant le lancement public.
**Base de données** : migrations 001 à 012 appliquées ; 012 = `qiva_ledger`, `qiva_wallets`, `qiva_withdrawals`, `challenge_runs`, `challenge_results`, `qiva_settlements`, RPC `qiva_withdraw_begin/finish`, `challenge_finish`, `qiva_settle_day`.
**Tests** : 71 réussis.
**Non vérifié** : tout test réel sur téléphone du parcours course du jour → partage → retrait ; aucun partage de lot n'a encore eu lieu.

### Blocage connu à la reprise
Les connecteurs **Supabase** et **Render** de la session pointaient vers un autre compte (`daavoparfait11@gmail.com`). À reconnecter au bon compte (projet Supabase `ghypihmftdfqrvdvczkl`, service Render `srv-dcg8s1cs728c73c6v7t0`, espace `tea-dcg8ns49v7es738mai3g`) avant toute migration ou déploiement. Sinon : déploiement manuel dans Render (Manual Deploy → Deploy latest commit), **jamais « Rollback »**.

---

## 5. Économie de QIVA — décisions et débats

### 5.1 Problème posé
Si QIVA n'est que gagné puis vendu, il n'y a que des vendeurs : le prix baisse. Il faut de la demande réelle, sans promesse de hausse. L'utilité doit être concrète et ne pas reposer sur la spéculation.

### 5.2 Politique de base (déjà décidée, voir `docs/ECONOMIE.md`)
- Deux couches : **pièces de jeu** (achetées en Pi, virtuelles, non retirables) et **QIVA** (récompenses issues d'une réserve fixe).
- Lot du jour **5 000 QIVA** [Hypothèse], 100 gagnants max, parts égales avec plafond par gagnant ; répartition implémentée : 60 % défi « seuil », 40 % classement (Top 10 : 30/20/15/10/8/5/4/3/3/2 %).
- Lot décroissant chaque année (−20 %/an proposé), règle annoncée à l'avance. Offre totale de travail : 50 millions (Mainnet, à fixer au départ ; testnet : 100 000, test seulement).

### 5.3 Modèle « essence du jeu » proposé par le porteur du projet (voie B)
Parcours : le joueur **achète du QIVA dans l'app avec du Pi** (coffres, au prix du pool) → le QIVA va dans son **wallet du jeu** (solde interne) → il le consomme pour jouer, ou le reçoit en récompense → il peut **retirer** vers son Pi Wallet (adresse liée, QIVA activé une fois) → le serveur **recharge la réserve** en rachetant du QIVA dans le pool avec les Pi encaissés (seuil + plafond/jour).
- Atouts : boucle de demande réelle (chaque vente = un achat dans le pool), QIVA consommé retourne à la réserve.
- Risques [À vérifier] : (a) règle de Pi sur les jetons autres que Pi ; (b) vente de jeton au public ; (c) entrée payante + prix = risque jeu d'argent ; (d) garde de soldes ; (e) prix de vente fixe vs prix du pool (arbitrage) → le prix doit suivre le pool en continu ; (f) pool petit = rachat qui fait monter le prix.
- Contrôle clé : **somme des soldes joueurs ≤ réserve détenue**, vérifiée à chaque vente.
- Activation du trustline : impossible depuis l'app [Vérifié : `Pi.Wallet.submitTransaction` n'envoie que des transactions déjà signées]. Donc **solde interne d'abord**, activation seulement au premier retrait (assistant en 3 étapes, vérification automatique).

### 5.4 Utilité par détention (paliers) [Hypothèse, seuils à fixer]
Bronze 100 QIVA (cadre/badge), Argent 500 (skins exclusifs achetés en Pi, missions premium), Or 2 000 (accès anticipé, tournois à thème). Lecture du solde du Pi Wallet via le scope `wallet_address` + Horizon.

### 5.5 Autres leviers de demande
Sponsors qui financent des tournois en QIVA ; séries de régularité ; nouveaux jeux ; lot décroissant ; plafonds et délai de retrait ; récompenses mixtes (QIVA + objets non vendables).

### 5.6 Équilibre approximatif [Hypothèse — pas de prix de marché inventé]
Équilibre quand `joueurs actifs × dépense moyenne/jour ≥ lot du jour`. Avec 5 QIVA dépensés par joueur et par jour et un lot de 5 000 : 100 joueurs → 500 (déficit), 1 000 → 5 000 (équilibre), 10 000 → 50 000, 100 000 → 500 000. Avec peu de joueurs, baisser le lot.

### 5.7 Références étudiées
Playnance/GCOIN [Vérifié] : trois couches (PlayBlock chaîne L3, G Coin jeton, plateformes dont PlayW3) ; périmètre incluant paris et marchés de prédiction ; 70,1 % de l'offre vendue à la demande ; livre blanc non MiCA et chiffres contradictoires. À **adapter** : comptabilité des flux, règlement des récompenses, transparence. À **éviter** : vente au public par paliers, jackpots, prédictions, mises. Je n'ai pas lu leurs conditions d'utilisation ni les jeux de PlayW3 (page JavaScript).

---

## 6. Architecture technique

**Existant** : React + Vite ; Express (Node 22) ; Supabase Postgres (RLS activée, clé de service côté serveur) ; Render ; Pi SDK (login, paiements) ; Stellar SDK pour le testnet Pi (`https://api.testnet.minepi.com`, passphrase « Pi Testnet »). Jeton QIVA : actif Stellar classique (pas de contrat intelligent), émetteur `GCDE75EN7SCCZXBXUQZRSZSUSZD4BPBTNKFR4YKWHKYRIRDGBMC454XE`, domaine `quiz-pi.onrender.com`, `pi.toml` servi sur `/.well-known/pi.toml`.

**À construire — QIVA Treasury & Reward Engine (version 1)**
- Comptes séparés : **récompenses**, **liquidité**, **trésorerie** (aujourd'hui tout est dans le Distributor).
- Table des **engagements** : le lot du jour est réservé et vérifié *avant* d'être promis ; aucune distribution non financée.
- Table `qiva_purchases` (commande Pi → livraison QIVA, idempotente) ; **prix lu dans le pool** (Horizon : réserves) avec verrouillage de 2 à 5 minutes et petite marge ; rachat automatique (path payment) sous un seuil, plafond/jour.
- Page admin « Réserves » : réserve, soldes dus, engagements, retraits, rachats.
- Interrupteurs : `QIVA_SPEND_ENABLED`, `QIVA_SALE_ENABLED`.
- Paliers : lecture du solde du Wallet.

---

## 7. Plan de construction à la reprise (ordre conseillé, ~18 jours)

0. **Reconnecter Supabase et Render** au bon compte ; vérifier `list_projects` / `list_workspaces`. Redéployer le dernier commit (outil de pool inclus).
1. Vérifier sur téléphone le parcours existant : course du jour, partage après minuit UTC, solde, retrait (nécessite un second compte Pi testnet).
2. Migration 013 : `qiva_purchases`, engagements, comptes de réserve, `kind 'spend'` dans le registre ; RPC atomiques (avec `search_path`).
3. Boutique de QIVA (coffres) payée en Pi, prix du pool, livraison vers le solde interne ; garde « soldes ≤ réserve ».
4. Rechargement de la réserve (rachat dans le pool) + page admin « Réserves ».
5. Paliers de détention + 3 à 5 skins visuels de moto payés en Pi (non convertibles).
6. Assistant d'activation QIVA et retrait guidé.
7. Nettoyage avant dépôt : retirer `DEV_USERNAMES` / outils dev / page `dev-token.html` côté public, remplir `CONTACT_EMAIL` et l'éditeur dans les pages légales, textes et captures en anglais.
8. **Gel du code le 1er janvier**, vidéo et dépôt le 3 janvier au plus tard (marge avant le 5 janvier 23 h 59 PT).

**Rappels de sécurité** : jamais de clé secrète (S…), de seed ou de mot de passe dans le chat ; les secrets vont dans Render ; toute clé collée dans le chat doit être renouvelée. Ne pas toucher aux autres projets Supabase. Ne jamais confirmer un « Rollback » Render. Pas de secousse d'écran ni de vibration forte dans les jeux. Toujours `git fetch` avant de pousser (d'autres sessions poussent sur le même dépôt).

---

## 8. Script de la vidéo (≤ 3 min, en anglais)

1. **0:00–0:15 — Problème** : « Pi has millions of users but few engaging skill games. » Logo ORQIVANA.
2. **0:15–0:40 — Connexion** : ouverture dans le Pi Browser, Pi sign-in (« PiNet integration »), hub des jeux.
3. **0:40–1:10 — Jeux** : un tour de Quiz, d'Aqua Hunt, de Moto Rush 3D.
4. **1:10–1:40 — Défi du jour** : même parcours pour tous, classement, validation serveur (« replay anti-cheat »).
5. **1:40–2:10 — Pi payments** : achat d'un coffre en Pi (paiement vérifié par le serveur), solde de pièces.
6. **2:10–2:40 — QIVA** : récompense du jour, « Mon portefeuille », retrait vers le Pi Wallet, échange dans le pool (Test-Pi), paliers de détention.
7. **2:40–3:00 — Valeur et feuille de route** : rôle de Pi, utilité à long terme sur le Mainnet, garde-fous (pas de jeu d'argent, récompenses préfinancées, avis juridique avant Mainnet).

## 9. Liste de contrôle de soumission
- [ ] Nom de l'app en anglais, description en anglais, logo conforme aux règles de marque Pi
- [ ] Captures d'interface (accueil, Moto, défi du jour, boutique, portefeuille)
- [ ] Vidéo publique ≤ 3 min
- [ ] Politique de confidentialité en ligne (`/privacy`) ; conditions (`/terms`)
- [ ] Inscription de chaque membre dans l'onglet Hackathon du Developer Web Console
- [ ] Paiements dans l'app 100 % en Pi ; QIVA présenté comme récompense/fidélité testnet
- [ ] Vérification de la page officielle des règles (KYC, testnet, SoloHost)
- [ ] Dépôt avant le 5 janvier 2027, 23 h 59 PT

## 10. Points ouverts
Règle de Pi pour les jetons dans les apps ; qualification juridique (UEMOA, Bénin, MiCA) des entrées payantes avec prix, de la vente de jeton et de la garde de soldes ; seuils des paliers ; prix de départ réel du pool ; éligibilité d'une app testnet au hackathon ; rapport entre Developer Web Console, App Studio (`orqivana4529.pinet.com`) et l'URL auto-hébergée.
