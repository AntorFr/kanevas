# Screen tests: the surface frame, ensemble (gestures, refusals, rotation, sounds, touch)

Same form as [lot-cartes.md](lot-cartes.md): the lines of `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` and
`src/e2e/surfaces-partout-ensemble-besoin.test.ts`. An effect read at its door (a route of the battle map) is kept in the screen test: what is proved
there is that the control moved into the surface frame still reaches it.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > P-46 · la carte a changé ailleurs : « Jouer » reste sur « Préparer » avec « Cette carte a changé » ; après « Recharger », le même appui arrive` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > P-46 · une écriture refusée : « Jouer » reste sur « Préparer » avec l’alerte du geste ; un nouvel appui, la porte acceptant, arrive` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > E-28 · « Visible des joueurs », passé dans « Commandes », ouvre toujours la carte à la joueuse (vérifié par la porte)` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > E-28 · le titre se renomme dans « Propriétés » : la pastille dit le nouveau titre, la porte le garde` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > B-163 · un titre de 80 caractères est coupé à 220 px dans la pastille, avec son infobulle, sans recevoir le focus` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > B-163 · pendant le chargement des univers, la pastille d’une surface montre « … » et aucun nom d’univers` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > P-47 · ${nom} : tourner l’appareil et revenir garde la page, la carte et son zoom` | affichage | — | gardé |
| `src/e2e/surfaces-gestes-ensemble-besoin.test.ts` | `Surfaces : ce que la battle map garde en plein écran (gestes, refus, rotation) > P-46 · E-29, ${qui} perd le serveur : un seul signe de connexion perdue, sous la pastille, la carte reste` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > P-46 · Léa ouvre une de ses conceptions : surface, « Résultats » à droite, assistant en dernier ; « Conceptions » ramène à la liste, un document` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > B-163 · exclusion : sur ${ecran}, rien d’autre que les couches du cadre n’est dessiné` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > un compte sans rôle : les quatre adresses de surface répondent « Page introuvable. » en document, sans pastille` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > B-174 · un son en lecture reste en pied des surfaces, le même son continue de « Préparer » à « Jouer » et retour` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > B-172 · pointeur tactile, 834 px, ${ecran}, ${qui} : pastille et commandes font au moins 44 px` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > B-172 · 390 px au doigt, ${ecran} : chaque ligne du menu « Commandes » fait au moins 44 px` | affichage | — | gardé |
| `src/e2e/surfaces-partout-ensemble-besoin.test.ts` | `Surfaces : conception de vaisseau, refus, barre des sons et cibles tactiles > l’outil désactivé : E-28 et E-29 répondent « Page introuvable. » en document, sans pastille` | affichage | — | gardé |
