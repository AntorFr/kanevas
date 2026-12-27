# Battlemap — batch generation

Screen E-27 (asset generation), the need B-99, the image engine of the battlemap and the trial script. Maquette: `docs/maquettes/e27-generation.html`. Tables `bm_lots` and `bm_lots_lignes` are in `cadre.md`.

## Need

- **B-99** — **Optional — batch generation**: the GM lists the assets he wants (a name, a category, a footprint, an optional hint each; or asks the assistant to draft the list from a theme), starts a **batch** and the image engine makes them one after the other, each prompt built from the art direction. Each result lands in the library as a **draft** to accept, regenerate with a remark, or discard; nothing enters a map before it is accepted. The batch shows its progress, the GM can **stop** it (every line not yet accepted is discarded after a confirmation, drafts and failures included), and it survives a restart: the line that was running and the lines still waiting are marked *interrupted* and the GM resumes them with one click, never silently. Without an image engine the entry is absent and everything else works with a library filled by hand. *(P-26)*

## Rules

- **AD-157 — Batch generation is a sequential server job.** One line is one `generer()` call (AD-88: one image, 150 s, `verrou.ts` one engine at a time, so a batch also waits for the assistant's `generer_image`). The prompt is a fixed template + the art direction text + the line (name, category, footprint, hint, remark) + the top-down and background instructions of AD-158. The runner is started by the route. « Arrêter le lot » discards every line not yet accepted (the running one ends first), so the batch is `termine`; a failed line can also be discarded alone; the assistant's `bm_lancer_lot` builds a `prepare` batch and only the GM's « Lancer » starts it. Visibility is deduced from where a file is added (AD-117, never sent by the client): the origins « direction artistique » and « brouillon » give `mj`, « bibliothèque » gives `joueurs`; accepting a draft moves its file to the library's visibility through `services/fichiers.ts`. A result must pass `typeParSignature`; failures store a fixed `code_echec`, never engine text (AD-90). At most 20 lines per batch and one running batch per universe: the spending bound (the engine uses the owner's Codex plan). Drafts are assets in state `brouillon` until accepted. Rejected: parallel generation (the engine is single) and automatic acceptance (the GM judges the style).
- **AD-158 — Transparent assets.** The instructions ask for a transparent background (an object, a ship or a prop alone, top-down); floor and wall textures keep their full picture. A result that is a PNG without transparent pixels is keyed by the core as a safety net; if keying yields nothing, the asset stays opaque on a square footprint. Details: AD-battlemap-generation-4.
- Layout, routes and roles: AD-battlemap-generation-1. State machine: AD-battlemap-generation-2. The runner and its fixed failure causes: AD-battlemap-generation-3. Keying in the batch: AD-battlemap-generation-4. Trial page: AD-battlemap-generation-5. Accept and visibility: AD-battlemap-generation-6. Restart: AD-battlemap-generation-7. Prepared batches: AD-battlemap-generation-8. Stub: AD-battlemap-generation-9.
- Routes (guarded scope, C-5, `/api/univers/:id/outils/battlemap/lots`): `GET /` (`{lot, moteurOccupe, directionArtistique}`: `lot` is the batch not `termine`, else `null`; `directionArtistique` the art direction cut at 140 characters, `null` when empty), `PUT /` (replace the lines of a `prepare` batch, or create it; 1–20 lines), `POST /lancer`, `/reprendre`, `/arreter`, `POST /lignes/:lid/accepter`, `/regenerer` (`{remarque}`), `/ecarter`, `/reessayer`. No route serves a draft's picture: a draft is an asset whose GM-only file is served by the library's file route.
- State machine of a line: `attente` → `en_cours` → `brouillon` or `echec`; `brouillon` → `accepte`, `ecarte` or (« Régénérer ») `attente`; `echec` and `interrompu` → (« Réessayer » / « Reprendre ») `attente` or `ecarte`; `attente` and `en_cours` → `interrompu` at startup (`interrompreLotsEnCours`). A batch is `prepare` → `en_cours` (« Lancer ») → `termine` the moment every line is `accepte` or `ecarte`. « Régénérer » stores `remarque`, deletes the draft asset and its file and puts the line back to `attente`.
- Refusals: a non-GM `introuvable`; a GM in player mode `refuse` on a write and `introuvable` on a read; an absent engine makes every route of the tool a `callNotFound`; a line not in the needed state is `conflit` with `detail: 'etat_ligne'`; a second open batch is `conflit` (`lot_en_cours`); more than 20 lines or an empty list is `invalide` (`champ` = `lignes`); a category outside the five, a footprint outside 1–20, a footprint on a `sol` or `mur`, a name over 80 or a hint over 200 characters is `invalide` with the line index in `champ`; « Accepter » on a full library is `bibliotheque_pleine`.
- Fixed failure codes: `moteur`, `delai`, `image_invalide`, `bibliotheque_pleine`, `moteur_absent`.

## The prompt and the keying

`construirePrompt` (`src/services/battlemap-generation.ts`, pure) is a French fixed template. For `objet`, `vaisseau`, `decor` it asks for « l'objet seul, vu de dessus, sur fond transparent »; for `sol` and `mur`, a full seamless texture. The art direction text and the line (name, hint, remark, footprint as « N×M cases ») are quoted as data after the instructions, never before. The parameter `fond` is `'transparent'` (the default) or `'uni'` (a flat, unlikely-colour background, to be keyed). Reference images of the art direction are not sent: the engine takes text only.

After the engine, for `objet`, `vaisseau`, `decor`, `appliquerTransparence(octets, categorie, coeur)` returns `{octets, detoure, carre}`: a PNG that already holds transparent pixels (`alphaPng`) is kept untouched; otherwise `detourerFondUni` runs and its output replaces the bytes only when it yields transparent pixels; if it yields none, or the result is not a PNG, or the core throws, the asset stays opaque and its footprint is made square (the larger side). `sol` and `mur` are never keyed.

## The trial of the real engine

`scripts/essai-moteur-alpha.ts` is a manual trial, outside CI:

```
CODEX_HOME=<directory holding auth.json> npx tsx scripts/essai-moteur-alpha.ts
```

`<directory>` is the one the administration connection writes (`<database directory>/codex`, `/data/codex` in production, unless `CODEX_HOME` is set). The script generates two assets per category through the production prompt and prints one line per asset: the category, the name, the answer of `alphaPng` and the size. With `KANEVAS_STUB=1` it runs against the stub (it checks the script, not the engine). Without an engine it prints « non joué : pas de moteur dans ce pod ». It never reads `auth.json` and prints nothing the engine wrote.

The trial has not been run against a signed-in engine; the table of answers is empty:

| Question | Answer |
|---|---|
| Engine version | not played |
| PNG with an alpha channel and transparent pixels | not played |
| Reference images accepted | not played |

Consequences: the default of `fond` stays `'transparent'` (nothing shows that the engine misses transparent pixels); the keying path is the safety net and is proved on a fixture image whatever the trial says. To close the trial, someone with a signed-in engine runs the command and fills the table; if every `objet`, `vaisseau` and `decor` line says `alphaPng=false` while a flat background keys well, `traiterLigne` passes `fond: 'uni'` to `construirePrompt` (changing the default of `construirePrompt` alone changes nothing in production).

## E-27 — Asset generation

Third tab « Génération » of E-25 (`?onglet=generation`), GM outside player mode only and only while the tool `generation` is accessible (an engine exists, the tool is enabled and visible to the role). Otherwise the tab is absent and `?onglet=generation` shows the first tab. A player, a GM in player mode and a non-member never see it. Components are those of the charte (`Onglets`, `Pastille`, `Segments`, `Alerte`, `Banner`, `Champ`, `Menu`, `Bouton`, `Dialogue`).

**The list (left).** One line per asset: name (required, 80), category (the five, a select), footprint (two numbers 1–20, absent for a floor or wall), hint (optional, 200 characters, « une couchette double, draps froissés »). « Ajouter une ligne », a remove button on each line (« Retirer la ligne <nom> »), and « Coller des lignes » (a text area, one line per asset, `nom ; catégorie ; LxH ; indication`; the category is « objet », « vaisseau », « décor », « sol » or « mur », case and accents ignored; an unreadable line is reported « Ligne <n> illisible : <raison>. » — « catégorie inconnue » for any other category — and the others are kept). Twenty lines at most (« 20 lignes au plus. », the add buttons disabled). The list is saved while edited, as a `prepare` batch, so a reload keeps it; a failed save says « Impossible d'enregistrer la liste. » + « Réessayer ». « Lancer le lot (N) » is disabled with no line or a line without a name. The counter above the list says « N lignes ».

**The batch (right).** One row per line: name, category, footprint, the state word as a pill — never colour alone (En attente, En cours, Brouillon prêt, Échec, Interrompu, Accepté, Écarté). Once started the list on the left becomes read-only text. A draft row shows a 4:3 thumbnail on the neutral checkerboard with « Accepter », « Régénérer… » (a small field « Remarque (« plus usé ») » with « Régénérer » and « Annuler ») and « Écarter ». A failed line says « Échec : <cause fixe> » with « Réessayer » and « Écarter »; an accepted line links « Voir dans la bibliothèque » (E-25); a discarded line is greyed; a line in progress shows a `role="status"` « Génération de <nom>… ». Progress « 3 sur 12 » above the rows (`brouillon`, `accepte`, `ecarte`, `echec` count as handled). A draft picture that does not load shows « Impossible de charger l'image. » with « Écarter » still offered.

**Batch actions.**
- `prepare`: « Lancer le lot » and the badge « Préparé » (shown whatever built the batch, a header badge, not a line state); « Ce lot est préparé, il n'est pas lancé. Relisez la liste puis lancez. »; the list stays editable.
- `en_cours`: « Arrêter le lot », confirmed by « Les lignes non acceptées seront écartées, leurs brouillons supprimés. ». After the confirmation the tab shows an empty list and « Lot arrêté. ».
- With an `Interrompu` line: « Reprendre » (one button for the batch) and the banner « Le serveur a redémarré pendant le lot. Reprenez-le quand vous voulez. »; the interrupted line says « Le serveur a redémarré pendant ce lot. » and has no gesture of its own.
- `termine`: an empty list and « Le dernier lot est terminé. ».

**Banner.** Above the list: the art direction in force (its first 140 characters and « Modifier » to E-26) or, with none, « Sans direction artistique, les images seront génériques. » with « Écrire une direction » — the batch still starts.

**Fixed failure causes**: « Échec : le moteur d'image n'a pas répondu. », « Échec : le moteur d'image a dépassé le délai. », « Échec : le moteur d'image n'a pas rendu une image. », « Échec : la bibliothèque est pleine (5 000 assets). », « Échec : plus de moteur d'image. ».

**Live update.** The tab polls `GET lots` every 2 s while a line is `attente` or `en_cours`, every 15 s otherwise, replacing the rows in place without a spinner; a new draft is announced by the row's `role="status"`. A button whose request is in flight is disabled and says « … ».

**States.**
- Loading « Chargement du lot… »; error « Impossible de charger le lot. » + « Réessayer »; empty list « Aucune ligne. Ajoutez-en une ou collez-en plusieurs. »; no batch « Aucun lot. Écrivez la liste puis lancez. ».
- Engine busy (derived from `verrou.ts`, not stored): neutral `Alerte` « Le moteur d'image est occupé, votre lot attend son tour. » on the running line.
- A failed action (Lancer, Accepter, Régénérer, Écarter, Arrêter, Reprendre, Réessayer): `Alerte` « L'action n'a pas abouti. » above the batch, the state reloaded. A stale click: « Cette ligne a changé. » (line) or « Ce lot a changé. » (batch), and the batch reloads. A full library: « Accepter » says « Bibliothèque pleine (5 000 assets). ».
- Offline: the last rows stay displayed, marked « Données peut-être périmées. », the shell `Banner` « Connexion perdue » shows and the actions are disabled; the polling resumes on reconnection.
- The tool becomes inaccessible during the session (engine removed, tool disabled, role changed): the next poll answers `introuvable` and the tab shows the first tab of E-25; with the engine lost, once the `Alerte` « La génération n'est plus disponible. »; the batch stays stored, untouched.
- Extremes: a name of 80 characters or a hint of 200 is cut with « … » in a card and wraps in its field; 20 drafts scroll in the right pane, not the page.

**Phone and tablet.** The list above the batch in one column, rows as cards, 44 px targets; at 768 px the two panes stack.

**Roles.**

| | GM | GM in player mode | Player | Non-member |
|---|---|---|---|---|
| tab « Génération » and its gestures | everything above | absent (reads E-25 as a player) | absent | « Page introuvable. » |
| « Brouillon » cards and segment in E-25 | seen, with « Accepter » / « Écarter » | absent | absent | « Page introuvable. » |
| API `…/lots` | all | `refuse` for a write, `introuvable` for a read | `introuvable` | `introuvable` |

The batch of P-26 is in `assets.md`; step 3 is the drafts arriving one by one, step 4 a `prepare` batch started by « Lancer le lot ».
