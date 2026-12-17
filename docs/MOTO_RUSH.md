# Moto Rush (bêta) — v3 (3D)

Course en 3D, vue de dos : on double des véhicules, on évite des obstacles et on atteint la ligne d'arrivée.

## Commandes
- ◀ ▶ (maintenus) ou inclinaison du téléphone (DeviceOrientation, autorisation iOS gérée, point neutre pris au départ, zone morte, sensibilité réglable 0,6 à 1,8, « Recalibrer » dans la pause). Si le capteur est refusé : boutons.
- ACCÉLÉRER, FREIN, BOOST (maintenus, multi-doigts). Clavier : flèches ou A/D, haut/bas, Maj ou B = boost, Échap = pause.
- Boost : plus 40 km/h au-dessus de la vitesse max tant que la réserve dure ; elle se vide en 3,3 s et se recharge en ~14 s.

## Règles
- Aucune pièce ni récompense sur la route. Le jeton de victoire (visuel) n'apparaît qu'à l'arrivée.
- 3 vies ; collision : −1 vie, vitesse ×0,45, 1,5 s d'invulnérabilité. Flaque d'huile : moins d'adhérence.
- 5 niveaux : matin ☀️ (1–2), crépuscule 🌇 (3–4), nuit 🌙 (5). Destinations : 1500, 2000, 3000, 3200, 4000 m.
- Progression, préférences (sensibilité, son coupé) dans `localStorage`.

## Architecture
- `shared/motoSim.js` : simulation déterministe (graine + commandes `{t, s?, g?, b?, k?}`), identique au rendu. Rejouable côté serveur.
- `client/src/components/MotoRush.jsx` : interface, boutons, capteur, boucle de jeu.
- `client/src/components/moto3d/` : `scene.js` (monde Three.js, chargé à la demande), `models.js` (moto, pilote, véhicules, obstacles, portique), `util.js` (textures dessinées au canvas), `audio.js` (sons), `mood.js`.
- Three.js est installé via npm et chargé dans un morceau à part : l'accueil n'est pas alourdi.

## Réalisme : ce qui est vrai
- Tout est **procédural** (formes 3D + textures dessinées par le code). Ce n'est pas photoréaliste.
- **Moto GLB facultative** : déposer un fichier `client/public/assets/moto/bike.glb` (moto + pilote, vue de dos, axe z vers l'arrière, licence commerciale claire). S'il existe et est valide, il remplace la moto procédurale ; sinon le jeu ne change pas. **Aucun modèle GLB n'est fourni.**
- Textures PBR et modèles de voitures/maisons : non fournis. Les remplacer demande des fichiers sous licence claire.

## Sons
Synthétisés en direct (Web Audio) : moteur (boîte 5 rapports, régime selon vitesse/gaz/boost), vent, crissement de frein, souffle du boost, choc, huile, victoire, défaite. **Ce ne sont pas des enregistrements.** Bouton muet persistant. Aucun fichier audio, donc aucune licence à joindre.

## Performance
Pas d'ombres temps réel (ombres dessinées), géométries fusionnées/instanciées, relief recyclé, résolution adaptative (baisse automatique si l'appareil peine). Aucun tremblement d'écran, aucune vibration.

## Récompense
Visuelle uniquement. Aucun transfert, aucune pièce, aucun Pi. Une vraie récompense demanderait : graine fournie par le serveur, validation par rejeu, plafond journalier, crédit atomique et idempotent.

## Tests
`test/moto.test.js` : déterminisme, absence de pièces, voie libre garantie, vitesse, direction, boost, pilote automatique qui termine les 5 niveaux, rejeu identique, trafic et collisions. Les écrans et la 3D ont été vérifiés dans un navigateur automatisé (rendu logiciel), pas sur un vrai téléphone.
