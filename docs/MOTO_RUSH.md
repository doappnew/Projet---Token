# ORQIVANA Moto Rush — conception

## Principe
Course d'obstacles en vue arrière, 3 voies, sur téléphone en portrait. Le pilote doit atteindre l'arrivée
sans perdre ses 3 vies. Les parties sont courtes (30 s à 2 min) et le niveau monte en vitesse et en densité.

## Commandes
- Glisser à gauche / à droite : changer de voie.
- Glisser vers le haut : sauter. Un toucher agit selon le tiers de l'écran (gauche, centre = saut, droite).
- Clavier (test sur ordinateur) : flèches, A/D, espace.

## Obstacles
| Obstacle | Effet | Que faire |
|---|---|---|
| Cône, barrière | Perd 1 vie | Éviter ou sauter |
| Camion | Perd 1 vie | Changer de voie (impossible à sauter) |
| Flaque d'huile | Ralentit 1 s | Éviter ou sauter |
| Pièce | +1 pièce de course | Ramasser |

Après un choc : 1,5 s d'invulnérabilité (la moto clignote). Aucune secousse d'écran ni vibration forte.

## Niveaux (version bêta)
| N° | Nom | Distance | Vitesse |
|---|---|---|---|
| 1 | Corniche du matin | 1200 m | 80 → 115 km/h |
| 2 | Route des palmiers | 1800 m | 86 → 130 km/h |
| 3 | Tunnel de la côte | 2500 m | 94 → 144 km/h |
| 4 | Autoroute du soir | 3300 m | 100 → 158 km/h |
| 5 | Défi de la nuit | 4200 m | 108 → 173 km/h |
Un niveau se débloque en terminant le précédent. Étoiles : 3 = aucune vie perdue, 2 = une, 1 = deux.

## Garanties d'équité (testées)
- La route est générée à partir d'une graine : une voie « sûre » existe toujours dans chaque rangée et ne change
  que d'une voie à la fois.
- Jamais deux obstacles à sauter dans deux rangées voisines (un saut dure plus que l'écart entre rangées).
- Test automatique : un joueur idéal termine 300 parcours (5 niveaux × 60 graines) sans perdre de vie.

## Architecture
- `shared/motoSim.js` : moteur déterministe, partagé navigateur / serveur (même principe qu'Aqua Hunt).
- `client/src/components/MotoRush.jsx` : affichage (canvas, pseudo-3D), gestes, menus, sauvegarde locale.
- `test/moto.test.js` : déterminisme, équité, rejeu.

## Prochaine étape : récompenses (non faite)
Ce n'est pas encore branché sur les pièces. Pour le faire proprement :
1. Le serveur donne la graine et le niveau (`POST /api/moto/sessions`).
2. Le navigateur envoie la liste de ses actions à la fin (`/finish`) ; le serveur REJOUE la partie avec
   `replay()` et calcule lui-même distance, pièces et étoiles. Un score envoyé ne compte jamais.
3. Récompense plafonnée par jour et par niveau, via une fonction atomique et idempotente comme `aqua_settle`.
4. Pièces virtuelles uniquement : pas de retrait, pas de conversion (règle du projet).

## À améliorer plus tard
Son (moteur, pièces, choc), vrai dessin du pilote et des véhicules (art peint), courbes de route, nitro,
classement de distance, défis du jour.
