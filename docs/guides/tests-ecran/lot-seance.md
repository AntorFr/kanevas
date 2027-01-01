# Screen tests: the game session

Same form as [lot-outils.md](lot-outils.md): the lines of `src/e2e/seance-*.test.ts`, the evening played on two real screens (the
GM's tablet and the television of the players) on the demonstration session of the stub.

Few on purpose. What a gesture of the session writes, refuses, undoes, shows or reports is proved at its door
(`src/outils/table/`, `src/outils/swn/seance/`, `src/services/table/`, `src/routes/`), and each screen on its own, without a server, beside its
code (`frontend/src/outils/table/seance/**`, `frontend/src/outils/swn/seance/**`). Only what needs both screens and a real server is here.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/seance-soiree.test.ts` | `une soirée de jeu, sur la tablette et sur la télévision > la soirée s’ouvre, une scène se lance, et la télévision suit : image, tout masquer, remettre` | affichage | — | gardé |
| `src/e2e/seance-soiree.test.ts` | `une soirée de jeu, sur la tablette et sur la télévision > un combat au sol : la télévision donne l’ordre et le tour, sans un chiffre du MJ, et le perd à la fin` | affichage | — | gardé |
| `src/e2e/seance-soiree.test.ts` | `une soirée de jeu, sur la tablette et sur la télévision > la tablette tournée vers les joueurs : l’aperçu tient dans la colonne, rien du MJ ne reste` | affichage | — | gardé |
| `src/e2e/seance-soiree.test.ts` | `une soirée de jeu, sur la tablette et sur la télévision > clore demande d’abord, rouvrir rend la soirée où elle était` | affichage | — | gardé |
| `src/e2e/seance-soiree.test.ts` | `une soirée de jeu, sur la tablette et sur la télévision > de toute la soirée, la télévision n’a rien dit de ce qui est au MJ` | affichage | — | gardé |
