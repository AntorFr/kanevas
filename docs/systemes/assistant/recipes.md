# Assistant recipes

Hand-run checks, in stub mode ([« Stub mode »](../socle/exploitation.md#stub-mode)). Commands are run from the root of the repository. On a fresh clone, run `npm ci && npm run build:wasm` once first (`build:wasm` needs Rust, [rust.md](../socle/rust.md)). The default server is `npm run build && rm -f /tmp/k.db* && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 node dist/server.js`: fresh seeded database, `http://localhost:3055`, stopped with Ctrl-C. The ids in these recipes are those of a fresh seed.

## Assistant creation recipe

Fresh seeded database, « Lame d'Ébène ». As `antor`, open « Demander à Kanevas » and send `Crée une campagne « Les Cendres »`. The answer is « Campagne « Les Cendres » créée. » and the writing block says « Fiche « Les Cendres » créée ». « Ouvrir » leads to its sheet, « En préparation ». Then send `Crée un scénario « Le Creuset » dans « Les Cendres »`: the answer is « Scénario « Le Creuset » créé dans Les Cendres. » and « Ouvrir » leads to the child sheet; the « Aventures » tree places it under « Les Cendres ». Both have no section readable by players: `lea` sees neither. Without a browser: log in with `curl -c /tmp/j -d compte=antor http://localhost:3055/connexion-bouchon`, then `curl -b /tmp/j -X POST -H 'Content-Type: application/json' -d '{"message":"Crée une campagne « Les Cendres »"}' http://localhost:3055/api/univers/1/assistant/messages` (route `POST /api/univers/:id/assistant/messages`, body `message` and optional `historique`). In Léa's assistant the same requests answer that `creer_fiche` is absent, with no event. An unknown parent answers « Introuvable. » and creates nothing. The GM tool accepts any enabled sheet type except `compte_rendu`, with `titre`, optional `sousType` and `parentId`; it refuses a disabled type without an event. A character defaults to PNJ, as in the creation form.

## World update recipe

The seed includes « La Couronne brisée » (Campagne, En cours, « Présentation » readable by players), « Acte II — Le sceau brisé » (Scénario, Prête, under that campaign, closed to players), two preparation tasks and Léa's report « Séance 12 ». « Maître Aldric » has a « Vérité — MJ seul » section, matched by « Vérité ». In « Lame d'Ébène »:

1. As `antor`, open « La Couronne brisée » in « Aventures »; its « Présentation » is already open to players.
2. Sign out (avatar menu), then `/connexion-bouchon`: as `lea`, from the « Comptes-rendus » block of the « La Couronne brisée » sheet, « Nouveau compte-rendu », with the exact title « Séance 3 » (the stub looks for that exact title).
3. As `antor`, in the panel: « Mets à jour la section « Vérité » de « Maître Aldric » d'après le compte-rendu « Séance 3 » »; the thread shows « Mise à jour proposée » (current, proposed) and the sheet stays unchanged until « Appliquer ». « Proposé » = the current content followed by « Mise à jour d'après « Séance 3 ». »; after « Appliquer », the block says « Appliquée : la section « Vérité — MJ seul » est à jour. » and the sheet shows that content.
4. Editing the section from the sheet before applying makes the proposal stale (« Appliquer » disabled, reason displayed).
5. The same request as `lea` creates nothing: the assistant answers « Je ne peux pas le faire : l'outil « proposer_mise_a_jour » ne fait pas partie de ceux dont vous disposez. », without a block. A proposal cannot be found again after reloading the thread (AD-79).

## Library writes recipe

`kanevas-agentique-ajout`. Start the default server, then log in as the administrator and write through the session routes (E-39 only reads). An added element's id is its row number as a string (`"1"` is the stub's « Rappel du système », `"2"` « Préparer une séance »); a delivered one is `livre:<cle>` and refuses every write (`element_livre`).

```
curl -s -c /tmp/c -o /dev/null -d compte=admin http://localhost:3055/connexion-bouchon
curl -s -b /tmp/c -H 'content-type: application/json' -X POST http://localhost:3055/api/instance/agentique/elements \
  -d '{"sorte":"skill","contenu":"---\nname: Ma skill\ndescription: Quand je prépare\n---\nCorps."}'   # sorte: instruction | skill | agent; not global, so active nowhere
curl -s -b /tmp/c -H 'content-type: application/json' -X PUT http://localhost:3055/api/instance/agentique/elements/<id>/imports/univers/<uid> \
  -d '{"visibilite":"tous"}'   # or "mj"; a second PUT changes the audience (200, the first is 201)
```

An element is also importable into a game system, for every universe attached to it (the stub's « Système d'essai » exists only with the `essai` module and carries « Rappel du système » « pour tous »):

```
curl -s -b /tmp/c -H 'content-type: application/json' -X PUT http://localhost:3055/api/instance/agentique/elements/<id>/imports/systemes/<sid> \
  -d '{"visibilite":"tous"}'   # same codes; an unknown system is « introuvable »; the wider of a system and a universe import wins
curl -s -b /tmp/c http://localhost:3055/api/instance/agentique/elements   # every element id; an added one lists its `imports` (universes, with their ids) and `importsSysteme` (`systeme.id`, `nom`, `nbUnivers`, `visibilite`)
```

Where the ids are read: the element's from that list (« Rappel du système » carries its system import in `importsSysteme`, which gives the system's `id`); the universes' from `GET /api/instance/univers` (every universe; `GET /api/univers` lists only those the account is a member of); the systems' from `GET /api/instance/systemes` (the only place for a system with no import yet). The module `essai` is the stub's trial module, active whenever `KANEVAS_STUB=1`, so the seeded « Système d'essai » (attached to « Éneria d'essai » and « Univers voisin ») is there on a fresh database. No gesture of the product deletes a system: to see the cascade, detach its universes (the « Détacher cet univers » of E-14, or `rattacherSysteme` with `null`) and delete the `systemes_jeu` row directly in the database file (`DB_PATH`) with foreign keys on, e.g. `node -e "const d=require('better-sqlite3')('/tmp/k.db');d.pragma('foreign_keys=ON');d.prepare('DELETE FROM systemes_jeu WHERE id=?').run(<sid>)"` from the repository root; the import and its chip are then gone, the element stays. The wider-wins rule is read in the assistant's prompt of a player of a universe attached to the system, not in `GET /elements`, which lists each import as written.

`PATCH` takes the `version` read, `DELETE` withdraws the element and its imports. Any other account gets « Page introuvable. ».

## Agents recipe

`kanevas-agentique-agents`. « Essai Kanka » holds two agents: « Chef de faction » (tools `chercher`, `creer_fiche`, imported « MJ uniquement ») and « Veilleur » (tool `chercher`, for all). Start the stub on a fresh database (`rm -f /tmp/k.db* && npm ci && npm run build:wasm && npm run build && PORT=3055 DB_PATH=/tmp/k.db KANEVAS_STUB=1 npm start`; `build:wasm` needs the Rust toolchain, [rust.md](../socle/rust.md)), open `http://localhost:3055/`, sign in as `antor` (the GM; `lea` is the player, `curl -c /tmp/c -d compte=antor http://localhost:3055/connexion-bouchon` for a script), open « Essai Kanka » (universe 4), then ask the assistant (E-12) there, or by script `curl -b /tmp/c -H 'content-type: application/json' -d '{"message":"…"}' http://localhost:3055/api/univers/4/assistant/messages` (a successful « Veilleur » request: `demande à l'agent « Veilleur » : chercher Anse` answers « Trouvé : » and the titles of the sheets found): `demande à l'agent « Chef de faction » : crée une fiche Tour du guet` answers with the agent's reply and creates the sheet; the same request to « Veilleur » answers that the tool is not available and creates nothing; `demande à l'agent « Chef de faction » : panne` answers the fixed « L'agent n'a pas répondu. » (the stub quotes a fake token that never shows). A player of the universe (`lea`) sees « Veilleur » only: « Chef de faction » answers « Introuvable. ». The nested turn has the caller's tools filtered by the agent's `outils`, never `lire_skill` nor `demander_a_agent`, and a 120 s deadline.

## Assistant token recipe

P-15. As « Admin », on `/administration`, the « Jeton de l'assistant » panel says « Aucun jeton posé. »; « Connecter l'abonnement » shows an address (fixed in stub mode) and a « Code » field; the code `bouchon`, or a synthetic 87-character code (43 + `#` + 43, the form of a real code), gives « Jeton posé le … »; any other code, « La connexion n'a pas abouti. Recommencez. » and the previous state remains. The test of the « code then Enter apart » fix: `node --import tsx --test src/services/assistant/connexion-besoin.test.ts` (the fake program masks any chunk longer than 40 characters without validating it, Enter included, like the real CLI; only the form 43 + `#` + 43 or `bouchon` is accepted, sent then followed by Enter apart). The token value never appears; « lea » receives « Page introuvable. ». In stub mode the assistant already responds through its script: real availability is checked on the deployed URL (first real model call, an action for Monsieur). Without a browser, on the default server (`curl -c /tmp/j -d compte=admin http://localhost:3055/connexion-bouchon`), then with `-b /tmp/j`: `POST /api/instance/assistant/jeton/connexion` (returns `connexionId`, `adresse`, `expireLe`), `POST …/jeton/code` with `-H 'Content-Type: application/json' -d '{"connexionId":"…","code":"bouchon"}'` (without this header the body is not read as JSON and the response is 400) and `GET …/jeton` for the state. Outside stub mode, connecting launches `script` (`bsdutils` package, present in `node:20-trixie-slim`, the image's base): without it, `connexion_impossible`. Setting the token writes `claude/oauth-token` beside the database (`./data/claude/` in development).
