# Moto Rush (bêta) — v2

Course sur route : on double des véhicules, on évite des obstacles et on atteint la ligne d'arrivée.

## Commandes
- ◀ ▶ : diriger (maintenus). Inclinaison du téléphone (DeviceOrientation, bouton « ACTIVER LE CAPTEUR DE MOUVEMENT », autorisation iOS gérée, point neutre pris au départ, zone morte). Si le capteur est refusé, les boutons restent actifs.
- ACCÉLÉRER / FREIN : maintenus. Clavier : flèches ou A/D, haut/bas, Échap = pause.
- Plusieurs doigts en même temps (pointer events + setPointerCapture), aucun défilement de page.

## Règles
- Aucune pièce ni récompense sur la route. Le jeton de victoire (visuel) n'apparaît qu'à l'arrivée.
- 3 vies, collision : −1 vie, vitesse ×0,45, 1,5 s d'invulnérabilité. Flaque d'huile : moins d'adhérence.
- 5 niveaux (1500 à 4000 m), décor matin / coucher de soleil / nuit.
- Étoiles selon les vies restantes. Progression sauvegardée dans `localStorage` (`orq_moto_v1`).

## Moteur (`shared/motoSim.js`)
Déterministe (graine + commandes `{t, s?, g?, b?}`), sans `Math.random`/`Date`. Chaque rangée d'obstacles garde au moins une voie libre. Rejouable côté serveur.

## Récompense
Visuelle uniquement. Aucun transfert, aucune pièce, aucun Pi. Une vraie récompense demanderait : graine fournie par le serveur, validation par rejeu, plafond journalier, crédit atomique et idempotent.

## Tests
`test/moto.test.js` : déterminisme, absence de pièces, voie libre garantie, vitesse, direction, pilote automatique qui termine les 5 niveaux (≤ 0,8 choc par course en moyenne), rejeu identique, trafic et collisions.
