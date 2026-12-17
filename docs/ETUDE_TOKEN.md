# ORQIVANA — Étude préliminaire sur un éventuel token

Document de travail, **éducatif**. Ce n'est ni un conseil juridique, ni un conseil financier, ni une promesse de gain. Aucun token n'est créé dans cette phase.

## 1. Ce que dit la documentation officielle PiRC1 (lue en entier, dépôt PiNetwork/PiRC)
Statut : brouillon soumis à commentaires, deux variantes (Design 1 et Design 2), susceptible de changer. Sections lues : vision, conception de base, participation, allocation (D1 et D2), état au lancement (D1). Non lue : l'état au lancement du Design 2. Les conditions précises pour qu'un projet soit accepté (candidature, sélection) **ne figurent pas** dans les pages lues.

**Vision.** Un « Pi Launchpad » pour des projets qui ont déjà un produit qui fonctionne. Objectifs : accès équitable, transparence, moins de spéculation et de risque d'arnaque (« rug pull »), liquidité ancrée en Pi.

**Mécanique.**
- Quatre phases : fenêtre de participation, période d'allocation, lancement du marché (TGE), après-lancement.
- Les détenteurs de Pi bloquent (stake) du Pi pour obtenir de la « PiPower », qui plafonne le nombre de tokens qu'ils peuvent acheter. Durée fixe identique pour tous (exemple : un mois).
- L'engagement dans l'application du projet est mesuré ; le classement peut donner une remise.
- **Le Pi payé par les participants va dans un pool de liquidité, pas au projet.** Le projet fournit ses propres tokens au pool et **renonce définitivement** à retirer sa contribution initiale.
- Après lancement, les tokens se négocient librement contre du Pi (AMM, produit constant). Aucun plafond de prix n'est prévu ; le document donne un prix plancher théorique (environ 0,25 fois le prix de lancement dans le cas de base).
- Les calendriers de déblocage du projet ne doivent pas être plus favorables que ceux de la communauté.
- Design 1 : prix unique, remise d'engagement jusqu'à environ 10 %. Design 2 : 80 % des tokens au pool, 20 % vendus au prix de lancement, puis échanges classés par engagement avec des remises pouvant aller jusqu'à 60 % (tokens à remise bloqués plus longtemps).

**Ce que cela implique pour ORQIVANA.**
- Ce n'est pas une façon de financer le projet : le projet ne reçoit pas le Pi de la vente.
- Les tokens deviennent **négociables sur un marché ouvert**, avec un prix libre, donc susceptibles de perdre de la valeur. Ce n'est plus le cadre de « pièces virtuelles sans valeur » : l'analyse juridique (jeu d'argent, actif financier) devient indispensable.
- Il faut un produit réel et des joueurs engagés avant de se présenter.
- Notre propre cadre actuel (pièces non convertibles) resterait séparé du token.

## 1 bis. Autres informations (sites d'actualité, moins fiables)
- Pi a ouvert son réseau le 20 février 2025. Un lanceur de tokens existe en test (testnet) depuis le 20 mars 2026. À confirmer à la source.

## 2. Ce que serait un token pour ORQIVANA
Un jeton d'utilité utilisable **dans nos jeux** (accès, récompenses de défis). Il faut distinguer :
| Élément | Aujourd'hui |
|---|---|
| Pièces du jeu | Virtuelles, sans valeur, non retirables, non convertibles |
| Pi (paiement) | Sert à acheter des pièces ; le serveur crédite après confirmation de Pi |
| Token ORQIVANA | N'existe pas ; étude seulement |

## 3. Préconditions avant de seulement le décider
1. **Utilisateurs réels** : un jeu qui fonctionne, des joueurs qui reviennent (le cadre de Pi insiste sur des applications réelles avant un token).
2. **Cadre Pi** : lire PiRC1 en entier, vérifier s'il est final, ses conditions et ses coûts.
3. **Avis juridique** (pays de l'éditeur, Bénin, et pays des joueurs) : un jeton lié à un jeu d'adresse, surtout s'il peut s'acheter ou se revendre, peut être qualifié de jeu d'argent ou d'actif financier selon les lois. À faire valider par un juriste avant tout lancement.
4. **Anti-triche et anti-bot** : récompenses validées côté serveur (rejeu des parties), plafonds journaliers, un compte Pi vérifié par joueur.
5. **Conception économique** : source des récompenses, plafond d'émission, ce qui retire des jetons de la circulation, pas de promesse de prix.
6. **Conditions d'utilisation et politique de confidentialité** mises à jour.

## 4. Lignes rouges (inchangées)
- Aucune promesse de gain ni de valeur ; aucune prédiction de prix.
- Pas de loterie ni de hasard payant.
- Pas de retrait ni de conversion des pièces actuelles.
- Pas de copie d'un projet, d'un personnage ou d'un logo existant.

## 5. Prochaines étapes concrètes (sans créer de token)
1. Lire PiRC1 en entier et noter les conditions réelles.
2. Enregistrer l'application dans le Pi Developer Portal et faire un test d'achat en testnet.
3. Mesurer l'usage réel (joueurs actifs, durée, retours).
4. Prévoir la récompense serveur de Moto Rush (graine serveur, rejeu, plafond journalier), toujours en pièces virtuelles.
5. Consulter un juriste, puis décider.
