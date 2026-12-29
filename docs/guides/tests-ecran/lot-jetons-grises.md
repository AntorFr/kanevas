# Lot — the greyed tools of the token box (E-23, E-5, kanevas-outils-sans-systeme)

Same form as the other lots. The rule itself is proved without a browser in `frontend/src/ecrans/jetons/format-outils.test.ts`; the server's refusal through the routes.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > sans choix tout est grisé ; l’univers choisi décide ; la case grisée se rejoint au clavier sans changer` | affichage | — | gardé |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > des univers où l’on est joueur : la raison le dit, sur E-23 et, au compte, sur E-5` | affichage | — | gardé |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > en modification, l’outil porté devenu indisponible reste coché avec sa raison, s’enregistre, puis se décoche` | affichage | — | gardé |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > MJ d’aucun univers : « Contenu » et les outils portés seulement ; « Cochez au moins une permission. » compte ce qui part` | affichage | — | gardé |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > un refus affiche la phrase du serveur sans « Réessayer », saisie gardée, et les cases se grisent ; une panne garde « Réessayer »` | affichage | — | gardé |
| `src/e2e/jetons-outils-grises-revue.test.ts` | `fenêtre de jeton : les outils indisponibles > le rôle de MJ perdu partout pendant la saisie : après le refus, les cases cèdent la place à « Aucun outil… »` | affichage | — | gardé |
