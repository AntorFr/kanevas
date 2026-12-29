# Lot — « Créer un système » (E-16, kanevas-outils-sans-systeme)

Same form as the other lots. The rights and refusals are proved through the routes, in `src/routes/systemes-responsable-revue.test.ts`.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > E-16 : la fenêtre s’ouvre champ actif, avec sa note ; nom vide, trop long ou pris est dit sous le champ, saisie gardée` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > E-16 : panne et perte du droit sont dites dans la fenêtre, saisie gardée ; « Création… » pendant la requête` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > E-16 : connexion perdue, « Créer le système » est désactivé et la saisie reste` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > créer « Dés & Dragons » : fenêtre fermée, message, carte « 0 univers » et « Lecture seule » ; aucun univers ne change ; la carte s’ouvre` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > E-14 : le panneau « Système de jeu » propose le système créé, sans l’avoir rattaché` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > E-16 vide : le MJ lit « Créez-en un… », avec le bouton et « Mes univers »` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > à 390 px, le bouton, la fenêtre et la carte d’un nom de 80 caractères tiennent sans défilement horizontal` | affichage | — | gardé |
| `src/e2e/systemes-creer-revue-ecran.test.ts` | `créer un système depuis « Systèmes de jeu » > une joueuse n’a pas « Créer un système »` | affichage | — | gardé |
