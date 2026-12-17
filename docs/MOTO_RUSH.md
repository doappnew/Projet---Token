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
- **La moto et le pilote sont une vraie image** (`client/public/assets/moto/rider.webp`), découpée dans le visuel de référence fourni par l'utilisateur, posée face à la caméra. Elle penche dans les virages ; ce n'est pas un modèle 3D : on ne peut pas la voir de côté. Le logo de marque visible sur la combinaison et la flamme incrustée ont été retirés de l'image.
- **Le fond (ciel, collines, tribunes) est une vraie image** (`backdrop.webp`), extraite du même visuel, fondue dans le ciel et le brouillard.
- Le reste du circuit est procédural : route texturée, bordures rouges et blanches, grillage, glissières, panneaux LED, tribunes, portiques, lampadaires, arbres. Les véhicules et obstacles sont des formes 3D simples (moins réalistes que la moto).
- Les droits des images de référence relèvent de l'utilisateur. Pour une version publique, vérifier leur licence ou les remplacer.
- **Moto GLB facultative** : déposer `client/public/assets/moto/bike.glb` (licence claire, vue de dos) pour remplacer l'image. Aucun GLB n'est fourni.

## Sons
Synthétisés en direct (Web Audio) : moteur (boîte 5 rapports, régime selon vitesse/gaz/boost), vent, crissement de frein, souffle du boost, choc, huile, victoire, défaite. **Ce ne sont pas des enregistrements.** Bouton muet persistant. Aucun fichier audio, donc aucune licence à joindre.

## Performance
Pas d'ombres temps réel (ombres dessinées), géométries fusionnées/instanciées, relief recyclé, résolution adaptative (baisse automatique si l'appareil peine). Aucun tremblement d'écran, aucune vibration.

## Récompense
Visuelle uniquement. Aucun transfert, aucune pièce, aucun Pi. Une vraie récompense demanderait : graine fournie par le serveur, validation par rejeu, plafond journalier, crédit atomique et idempotent.

## Tests
`test/moto.test.js` : déterminisme, absence de pièces, voie libre garantie, vitesse, direction, boost, pilote automatique qui termine les 5 niveaux, rejeu identique, trafic et collisions. Les écrans et la 3D ont été vérifiés dans un navigateur automatisé (rendu logiciel), pas sur un vrai téléphone.
