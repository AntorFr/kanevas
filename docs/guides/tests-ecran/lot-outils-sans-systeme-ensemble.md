# Lot — tools without a game system, end to end (kanevas-outils-sans-systeme, verification)

Same form as the other lots. The effects are proved through the routes, in `src/routes/outils-sans-systeme-ensemble-besoin.test.ts`.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-16 : « Créer un système » ; la carte « Dés & Dragons » est là, « 0 univers », « Lecture seule », et s’ouvre` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-20 : un univers sans système propose ses outils sans parler d’un système ; Génération attend Bibliothèque ; « Cartes » sert` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-23 : « Galaxie » grisée avec sa raison ; le jeton limité à « Brume » porte Génération et Cartes et s’en sert` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-14 : un système rattaché, l’onglet « Outils » reprend sa forme à trois choix` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > une joueuse n’a pas « Créer un système »` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-16 : un nom déjà pris ou vide est dit sous le champ, la saisie gardée` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-23 : le choix suit les univers cochés ; la case grisée se rejoint au clavier et Espace ne la coche pas` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > E-23 : un refus du serveur montre sa raison sans « Réessayer », saisie gardée ; une panne garde « Impossible d’enregistrer. »` | affichage | — | gardé |
| `src/e2e/outils-sans-systeme-ensemble-besoin-ecran.test.ts` | `outils sans système, de bout en bout > « Modifier les accès » : un outil porté devenu indisponible reste coché avec sa raison et se décoche` | affichage | — | gardé |
