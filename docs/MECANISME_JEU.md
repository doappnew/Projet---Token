# ORQIVANA : mécanisme du jeu et du futur token

## Ce qui est en place (pièces de jeu, sans valeur monétaire)
- Au lancement d'une partie, **toutes les pièces du joueur sont mises de côté** (budget). Une partie jamais terminée les brûle.
- **Chaque balle brûle des pièces** selon le pistolet (1, 2, 5 ou 10), qu'elle touche ou non. Chaque poisson capturé en rapporte.
- À la fin, le serveur rejoue la partie et **rend le budget restant** (budget − balles + captures). Aucun double crédit.
- **Les poissons partent** après quelques secondes à l'écran : les balles perdues sont perdues.
- **Solde sous 40 pièces : impossible de jouer**, il faut recharger. Recharge **gratuite temporaire** : +150 pièces, une fois par heure.
- Tout est décidé par le serveur (rejeu, règlement atomique). Boutique des pistolets : prix fixés par le serveur.

## Ce qui n'est PAS fait (volontairement)
- Aucun token créé, aucune conversion pièces ↔ Pi/token, aucun retrait, aucune vente de pièces.
- Aucune promesse de gain. Les pièces ne sont pas présentées comme une cryptomonnaie.

## Conditions avant de relier un token (à décider par le propriétaire)
1. Application validée par Pi (URL vérifiée, `PI_API_KEY` et `PI_VALIDATION_KEY` posées sur le serveur).
2. Recharge payée en Pi : montant décidé par le serveur, paiement approuvé et complété côté serveur, crédit idempotent.
3. Avis juridique : jeu d'adresse avec mise payante = risque de qualification de jeu d'argent selon le pays.
4. Pas de retrait de gains tant que 1 à 3 ne sont pas réglés. Plafonds quotidiens et contrôle anti-bot avant toute valeur réelle.
5. Un token éventuel vient après, avec de vrais joueurs, et seulement si les règles de Pi le permettent.
