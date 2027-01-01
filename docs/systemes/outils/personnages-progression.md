# Characters: the level progression

The experience table, the costs and the levels that give a talent, loaded as an entry of the catalogue (B-217, AD-personnages-17, P-56 step 1). What the entry holds: [personnages.md](personnages.md) « The level progression »; how a script sends it: [personnages-import.md](personnages-import.md). Every figure of this repository is invented; the rulebook's are never quoted here, in a test nor in a comment.

## Decisions

- **AD-personnages-progression-1 — The nature `progression` has a schema of its own, and `verifier` judges what a schema cannot.** Binds: AD-personnages-17, K-6, the import's report. Prevents: a table with a gap that computes wrong levels in silence, a second entry nobody reads, a refusal that names no field. Rule: `NATURES` gains `progression` **last**; its schema has the texts of the other natures and a **required** strict object `donnees`; `cataloguePersonnages.verifier` first refuses a key other than `progression` (`champ: 'cle'`, « la clé attendue est « progression » »), then checks the five fields in the order of the table below and refuses with the first one that fails. `ContexteVerification` gains `cle`, the key of the element being checked; the ship designer's `verifier` does not read it. The reasons built from a schema gain « liste attendue » and « objet attendu » (`issueReason`: a missing or misshapen list said « texte attendu »).

  | Field (`champ`) | Holds when | Reason otherwise |
  |---|---|---|
  | `donnees.table_xp` | 1 to 20 rows `{niveau, xp}`, `niveau` 1, 2, 3… in order, `xp` 0 then strictly rising | « les niveaux se suivent à partir de 1, sans trou », « l'expérience part de 0 et monte à chaque niveau » |
  | `donnees.xp_par_niveau_suivant` | an integer ≥ 1 | the schema's |
  | `donnees.cout_competence` | 1 to 20 rows `{vers_niveau, cout, niveau_perso_min}`, `vers_niveau` 0, 1, 2… in order | « les niveaux de compétence se suivent à partir de 0, sans trou » |
  | `donnees.cout_attribut_table` | 1 to 20 rows `{amelioration, cout, niveau_perso_min}`, `amelioration` 1, 2, 3… in order | « les améliorations se suivent à partir de 1, sans trou » |
  | `donnees.niveaux_talents` | 0 to 19 distinct integers from 2 to 20, rising | « des niveaux de 2 à 20, dans l'ordre, sans doublon » |

  `cout` is an integer ≥ 1, `niveau_perso_min` an integer from 1 to 20. A fault inside a row is the schema's, its path in full (`donnees.table_xp.2.xp`); an unknown field is « champ inconnu » under its own name; an absent field is refused under its path.
- **AD-personnages-progression-2 — One table read in one place, and one word for its absence.** Binds: AD-personnages-1, 6, 17, AD-personnages-monter-1 to 3. Prevents: a default left in one function, a screen and a server on two tables, an exception where a sentence is due. Rule: `indexer(catalogue)` carries `progression` (the `donnees` of the entry `progression`, or `null`); every function of the module that needs a figure takes it from the index, `niveauPourXp(xp, progression)` and `xpPourNiveau(niveau, progression)` receive it; `PROGRESSION_PAR_DEFAUT` and `Reglages.progression` do not exist; `progressionDe(ix)` hands over the index's table and throws without one: the entry points below test for it before calling. The sentence « La progression n'est pas au catalogue. » is one constant of the module. Without a progression, the entry points answer before any replay: `calculer` gives `fiche: {}`, `options: null`, `problemes: null`, `erreurs: [the sentence]` and `manque: 'progression'` (absent otherwise); `problemesDe` gives `null`; `appliquerAction` refuses with `action_refusee` and the sentence; `marcheurAleatoire`, a tool of proof, throws. *Rejected:* a comparison of the sentence by the screen (a word reworded breaks the page).
- **AD-personnages-progression-3 — Without a progression a character is read as such, and no write recomputes it.** Binds: AD-personnages-3, 11, R-14, B-217. Prevents: a cached level and class wiped by an empty computation, a state of play clamped to nothing, an error 500. Rule: `GET /:pid` answers 200 with `manque: 'progression'`, `fiche: {}` and `non_apprises: []`; `manque` is absent from any other view. Every write that recalculates — play, a level action, experience, « Modification libre », the identity — is refused after its present checks (reading, right, form, version): 400 `invalide`, code `progression_absente`, the module's sentence, nothing written. Linking a player or a sheet and deleting do not compute: unchanged. The import refuses the item with `champ: 'histoire'` and the sentence. `GET /` keeps the last level and class computed (its `perime` follows the stored versions as today; the list shows no mark for it).
- **AD-personnages-progression-4 — The progression is always served to the browser, its row in E-20 is an ordinary one.** Binds: AD-personnages-socle-2, K-4, E-20. Prevents: a player whose browser lacks the table the server used, a special case in the list of elements. Rule: `catalogueDe` keeps the entry even when the GM has hidden it from the players; « Masquer aux joueurs », « Retirer de cet univers » and « Rétablir » stay as for any element (a withdrawn progression is absent for this universe, and the sheet says so). The tab reads « Progression »; the row's summary is computed from its data: « niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9 », « talent au niveau 3 » for a single one, « aucun talent » for none, « niveau 1 » for a table of one row.
- **AD-personnages-progression-5 — The migration adds a table and recreates one; it carries no figure.** Binds: AD-personnages-14, 17, AD-51, V-10. Prevents: withdrawals lost at the upgrade, a progression invented by a migration on a real instance. Rule: one migration, numbered at its merge: `swn_catalogue_progression` with the columns, checks and two partial unique indexes of `swn_catalogue_especes`; `swn_personnages_retraits` recreated with `progression` admitted in its `CHECK`, each row kept with its `version`. No row is inserted: an existing instance receives its progression through the import, before that its sheets say what is missing.

## In a session

A session reads the character's sheet too ([seance.md](seance.md)); without a progression it cannot, and `progression_absente` is not what says so:

- The start of a character from its sheet (`src/services/swn/table-personnages.ts`) is refused with `histoire_invalide`, naming the character and carrying the sentence. Opening a session that expects it, and refreshing its sheet, answer 409 `fiche_illisible`: one such character keeps the whole session from opening.
- The report: writing it back is refused; reading it answers, the participant marked `illisible`.
- The reserve (preparation, « Ajouter quelqu'un », play offline) leaves the character out without a word; the preparation of a session that already expects it names it among what is missing (`src/services/table/manques.ts`).
- One already in the session keeps the maxima and the state it entered with (`pv`, `tension`, `effort` still work), but nothing is computed (`src/outils/swn/seance/pj.ts`): a roll without a total is refused (`fiche_non_calculee`), and even with a total an attribute, a save or an attack is refused as unknown. Ground combat reads its armour class and initiative bonus as 0 (`src/outils/swn/seance/sol.ts`).

## The sheet without a progression (E-45)

The whole page is the error state, never a partial sheet: `ErreurChargement` in its full-page form, its new `detail` (`docs/charte.md`) carrying the cause.

| Reader | What shows |
|---|---|
| linked player, GM in Player mode | « Impossible de calculer ce personnage. », under it « La progression n'est pas au catalogue. », « Réessayer » |
| GM outside Player mode | the same, the cause followed by « Importez-la (Outils). », « Outils » alone being the link, to `/univers/:id/parametres?onglet=outils` (without `onglet` the page opens on « Général ») |

- The page decides on `manque`, never on the sentence, for **every** view it receives: the first read, « Réessayer », « Recharger », the answer of a gesture.
- « Réessayer » reads the character again; once the progression is imported, the sheet shows.
- **Any** gesture refused with `progression_absente` while the sheet is open — play, a level action, « Donner de l'XP », « Modification libre », « Modifier l'identité… » — reads the character again at once: an open dialog closes and the page turns to this state, its alert saying why; never « Connexion perdue » nor « Impossible d'enregistrer. », and what was typed is lost.
- The page in this state has no header, so neither « ⋯ » nor the GM's menu: linking and deleting wait for the progression at the screen, though their routes accept (AD-personnages-progression-3).
- The breadcrumb still names the character, as on a computed sheet, on the first read as after a refused gesture.
- When the system's progression was **withdrawn** from the universe, the sentence and the link are the same: under « Outils », « Voir les éléments » shows it « Retiré de l'univers » with « Rétablir », and an import at the universe's level also gives one; an import at the system's level alone changes nothing (K-2).
- E-24 (the universe's history), a deleted character read while no progression is loaded: as for any sheet that cannot be computed today, its name, experience and credits, without a level nor a sheet.
- A read that fails for another reason (network, server) keeps today's text, without a cause.

Mockup: `docs/maquettes/e45-fiche-personnage.html?etat=erreur&cause=progression`, with `&qui=mj` for the GM.

*Criteria* (invented characters and tables only):
- Given a universe whose catalogue has no progression, when Léa opens her character, then the title, the cause and « Réessayer » show, no tab and no link; Mira sees « Importez-la (Outils). » too, and the link opens the tab « Outils » of the universe's settings.
- Given that state, when Mira imports the catalogue with its progression through E-20, then « Voir les éléments » has a « Progression » tab with one row and its summary, and « Réessayer » shows the sheet with its figures.
- Given the sheet open and the progression withdrawn meanwhile, when Léa changes her hit points, then the page turns to the cause and nothing is written; the same when Mira validates « Donner de l'XP » in its dialog, which closes.

## Proof

Two invented progressions: the trial's, in `src/outils/swn/exemples/catalogue-essai-personnages.json`, its figures invented for the trial; another one written by the tests, whose talent levels, thresholds and costs differ. A test that lays its catalogue in memory receives the trial's progression from that file, through one test helper no product code imports, `src/outils/swn/exemples/progression-essai.ts`: no expected figure changes.

Tests: `src/services/swn/catalogue-progression.test.ts` (the schema and its refusals), `src/db/migration-swn-personnages-progression.test.ts`, `src/outils/swn/routes-personnages-progression-import.test.ts` (the import by its routes), `src/routes/personnages-progression-calcul.test.ts` and `personnages-progression-review.test.ts` (the sheet and the gestures), `personnages-progression-levels-besoin.test.ts` (system and universe levels, withdrawal), `src/e2e/personnages-progression-ecran.test.ts` (the screen).

## Where it lives

The schema and `verifier`: `src/services/swn/catalogue-personnages.ts`. The one read of the table: `progressionDe` in `src/outils/swn/personnages/indexation.ts`. The refusal `progression_absente`: `src/services/swn/personnages.ts`. The sheet's error state: `frontend/src/outils/swn/personnages/Page.tsx`. The migration: `src/db/migrations/0071-swn-personnages-progression.sql`.

## Seeing the sheet without a progression in stub mode

The stub seeds the progression at the universes' level, which no gesture of the product withdraws. With the server started on `DB_PATH=/tmp/k.db` (README, stub mode), delete the row of « Éneria d'essai » alone:

```sh
DB_PATH=/tmp/k.db node -e "new (require('better-sqlite3'))(process.env.DB_PATH).exec(\"DELETE FROM swn_catalogue_progression WHERE univers_id = (SELECT id FROM univers WHERE nom = 'Éneria d''essai')\")"
```

The sheets of that universe then show the cause. As `mira`, in that universe's settings, tab « Outils », card « Personnages » ▸ « Importer un catalogue… » with `src/outils/swn/exemples/catalogue-essai-personnages.json`, then « Appliquer » under the preview, brings the sheets back.
