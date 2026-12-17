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

## 5. Questions ouvertes à vérifier auprès de Pi
- Un token peut-il servir de moyen de paiement dans l'app ? Les règles Mainnet actuelles imposent des transactions en Pi seulement.
- Frais éventuels de Pi sur les paiements (à confirmer).
- Conditions du Launchpad (non publiées).

## 6. Prochaines étapes
1. Relever les vrais chiffres : pièces gagnées et dépensées par joueur et par jour (via la base).
2. Calibrer les gains et les prix pour viser un rapport créées/dépensées inférieur à 1.
3. Faire relire par un juriste avant toute valeur réelle.
