# ORQIVANA : politique économique (projet, à valider)

Statut : proposition de travail. Les chiffres sont des **exemples à calibrer** avec les vraies données des joueurs. Aucune valeur promise, aucun gain en argent réel.

## 0. Lignes rouges (inchangées)
- Aucun gain qui dépend de la somme payée par le joueur (ce serait une mise).
- Aucune conversion des pièces ou points en argent ou en Pi. Aucun retrait.
- Aucune promesse de prix du token, aucun conseil d'investissement.
- Avis juridique obligatoire avant toute valeur réelle liée à un jeu.

## 1. Deux couches séparées
**Couche A, aujourd'hui : les pièces du jeu (virtuelles).** On les achète en Pi (boutique), on les dépense dans les jeux (vies, armes, options). Elles n'ont aucune valeur hors de l'app.

**Couche B, plus tard et seulement si autorisé : le token QIVA (utilité).** Distribué comme récompense de classement saisonnier, depuis une réserve fixée à l'avance. Jamais en fonction de ce que le joueur a payé. Jamais vendu directement par le projet dans l'app.

## 2. Prix actuel des pièces (déjà en place)
| Pack | Pi | Pièces par Pi |
|---|---|---|
| 300 | 0,3 | 1 000 |
| 1 000 | 0,9 | 1 111 |
| 2 500 | 2 | 1 250 |
| 6 000 | 4,5 | 1 333 |

Valeur en dollars = prix en Pi x cours du Pi. Le cours n'est pas connu et n'est pas à prévoir. Formule : `valeur d'une pièce = (prix du pack en Pi / nombre de pièces) x cours du Pi`. Exemple, si 1 Pi valait 1 $ : 1 pièce du pack de 1 000 vaut 0,0009 $.

## 3. La règle qui évite la perte
Le projet ne perd pas parce que **les pièces gagnées en jouant sont plafonnées et inférieures à ce qui se dépense**.

- **Sources (pièces gagnées)** : fixes par partie, plafonnées par jour (idée déjà retenue : 300 par jour et par joueur).
- **Dépenses (pièces dépensées)** : prix fixes des vies, armes, options, boosts.
- Règle de contrôle : **gain maximal par jour < coût des objets que le joueur veut**, de sorte que l'achat reste un raccourci et non une nécessité.
- Surveiller chaque semaine : pièces créées / pièces dépensées. Si ce rapport dépasse 1, on baisse les gains ou on ajoute des dépenses.

Réponse à la question « il paie 1 000 pièces, combien gagne-t-il ? » : **le gain ne dépend pas de ce qu'il a payé.** Il dépend de sa performance, avec un plafond (exemple : une partie rapporte au plus 5 à 20 pièces ; 300 par jour). Payer 1 000 pièces sert à jouer plus (vies, options), pas à gagner plus.

## 4. Budget de récompense (couche B)
- Réserve saisonnière fixe en QIVA, décidée avant la saison (exemple : 1 % de l'offre par saison).
- Distribution : classement des meilleurs, avec des paliers, jamais proportionnelle aux achats.
- Calendrier de déblocage au moins aussi strict pour l'équipe que pour les joueurs (c'est aussi la règle de Pi).
- Le projet ne dépend pas de la vente du token : ses revenus viennent des achats de pièces en Pi dans l'app.

## 4 bis. Classement, défis du jour et récompenses
Principe : le **classement** décide des récompenses, pas le nombre de pièces possédées. Accumuler des pièces ne garantit aucun retour.
- Classement sur des **points d'adresse** (score par partie), jamais sur les pièces.
- **Parties classées par jour : le même nombre pour tous** (ex. 10). Acheter des pièces ne donne pas de partie classée en plus (sinon la récompense serait liée à la somme payée).
- On compte les meilleurs scores de chaque joueur (ex. ses 5 meilleurs de la semaine).
- **Défi du jour** : parcours ou quiz identique pour tous (graine commune, simulateur déterministe), prix annoncé le matin (1er, 2e, 3e...), course revérifiée par le serveur (rejeu des actions), anti-robot avant toute récompense de valeur.
- **Entrée identique pour tous** (gratuite ou même nombre de tentatives). Une entrée payée avec des pièces achetées en Pi contre un prix en token ressemblerait à une loterie payante : à éviter.
- **Saison** (ex. 30 jours) : récompenses par paliers (ex. top 10, puis rangs 11 à 100) prises dans la réserve fixe de la saison, jamais dans le Pi des joueurs.
- Avant l'existence réelle du token : prix en pièces de jeu et badges. Prix en QIVA seulement si Pi et l'avis juridique l'autorisent.
- Le modèle « je paie, je gagne plus que ma mise, je vends » est **écarté** (gain lié à la mise, financé par les autres joueurs, risque de jeu d'argent) sauf décision prise après un avis juridique.

## 4 ter. Part de l'équipe
Si un token existe un jour : part écrite à l'avance, publique, bloquée longtemps avec déblocage progressif, jamais vendue pendant une saison de récompenses, et à ne jamais compter comme revenu. Les revenus viennent des achats de pièces en Pi.

## 4 quater. Défis à seuil, lot du jour et nombre de gagnants
- Chaque jeu peut avoir plusieurs défis par jour : **à seuil** (tous ceux qui atteignent l'objectif) et **de classement** (les meilleurs).
- **Lot du jour fixe** (ex. 10 000 unités) et **nombre de gagnants retenus fixe** (ex. 100). Part de chacun = lot / gagnants. Ex. 10 000 / 100 = 100 chacun. Le coût est toujours connu et plafonné.
- Moins de gagnants que prévu : **plafond par gagnant** (ex. lot / 50) pour qu'un seul joueur ne ramasse pas tout ; le reste retourne à la réserve ou est reporté.
- Plus de qualifiés que de places : on retient les **meilleurs scores** (égalité : le plus ancien). Pas de tirage au sort.
- Récompenses en pièces, points et badges : peuvent être données à tous les qualifiés (pas de partage).
- Accueil : un espace **Défis du jour** (cartes animées, prix, objectifs, temps restant) pour chaque jeu.

## 4 quinquies. Offre totale de tokens
- Le QIVA de test (100 000) n'a aucune valeur : sur le testnet on peut en créer autant qu'on veut.
- Pour un vrai token : **fixer l'offre totale dès le départ, la publier, puis verrouiller le compte émetteur** (plus de création possible). Augmenter l'offre plus tard dilue tous les détenteurs et détruit la confiance. Pi demande aussi un plan d'offre et de distribution raisonnable.
- Calcul du bon ordre de grandeur : `offre = lot du jour x jours du programme / part réservée aux récompenses`. Exemple : lot de 10 000 par jour, 5 ans (1 825 jours), 40 % de l'offre réservée aux récompenses : 10 000 x 1 825 / 0,4 = 45,6 millions. Une offre d'environ 50 millions couvrirait ce rythme.
- Alternative : lot du jour qui diminue avec le temps (ex. -20 % par an) pour durer sans augmenter l'offre.

## 5. Questions ouvertes à vérifier auprès de Pi
- Un token peut-il servir de moyen de paiement dans l'app ? Les règles Mainnet actuelles imposent des transactions en Pi seulement.
- Frais éventuels de Pi sur les paiements (à confirmer).
- Conditions du Launchpad (non publiées).

## 6. Prochaines étapes
1. Relever les vrais chiffres : pièces gagnées et dépensées par joueur et par jour (via la base).
2. Calibrer les gains et les prix pour viser un rapport créées/dépensées inférieur à 1.
3. Faire relire par un juriste avant toute valeur réelle.
