# Screen tests: the galaxy and the system map in the surface frame, ensemble

Same form as [lot-cartes.md](lot-cartes.md): the lines of `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts`.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > E-21, MJ à 1280 px : tout l’écran, la pastille en haut à gauche, les commandes en haut à droite dans l’ordre` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > E-21 : « Éditer » bascule sur place, sans saut de vue ni entrée d’historique ; « Voyage » s’enfonce et se relâche` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > la joueuse a un seul mode : pas de contrôle, « ?mode=edition » donne Explorer, « Voyage » reste à elle` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > le MJ : « ?mode=voyage » ouvre Voyage enfoncé, « ?mode=joueur » se lit Explorer, le mode Joueur retire le contrôle` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > un clic sur un système ouvre son panneau sans « Fiche », sans quitter la carte` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > E-21 en « Éditer » : « / » ouvre la fiche à côté, « Retour à la galaxie » rend la vue et le mode, le retour du navigateur aussi` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > la joueuse revient de la fiche sur la galaxie avec « Voyage » enfoncé et la même vue` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > E-23, MJ : en surface, « Contenu » et « Plein écran » à leur place, « Éditer » sur place, la fiche à côté puis « Retour à la carte du système »` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > « Plein écran » prend le cadre entier, pastille, commandes et panneau compris, puis rend le focus au bouton` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > sans plein écran dans le navigateur la commande est absente ; une demande refusée se quitte comme un plein écran` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > à 390 px les commandes tiennent dans « Commandes », l’assistant à part` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > captures sombre et clair à 1280, 834 et 390 px, sans défilement horizontal ni pastille sous les commandes` | affichage | — | gardé |
| `src/e2e/carte-cartes-rendu-ensemble-ecran.test.ts` | `E-21 et E-23 en surface : critère de la tranche cartes-rendu > sur la carte d’un système, un clic sur un corps ouvre son panneau sans « Fiche », sans quitter la carte` | affichage | — | gardé |
