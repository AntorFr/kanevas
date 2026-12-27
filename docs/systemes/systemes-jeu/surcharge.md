# Customising an element

In a universe, a GM can customise an element of the attached system: the universe then holds its own sheet, which it edits and completes, while the system and the other universes keep the original. This page holds the journey P-27, the service `services/surcharge.ts`, the screens of customising, going back and the confirmations of a disappearing original.

## P-27 — One pistol, four universes (Antor, GM of four universes on a system; the admin once)

1. The admin opens « Administration » (E-5), the system in its list, then « Membres » of E-15 and adds Antor as a GM of the system (B-114).
2. Antor opens « Systèmes de jeu » (the system is listed since he is its GM, even with no universe), opens a type, presses « Nouvel élément » (name, type), then writes the sections of « Laser pistol ».
3. In universe 1 he searches « pistol »: one hit with the system pastille ([recherche.md](recherche.md)); he opens it read-only under « Élément de <système> — lecture seule ».
4. He presses « Personnaliser pour cet univers », changes the damage and saves: universe 1 lists his version marked « Personnalisé »; universes 2 to 4 still show the original.
5. In universe 2 he ticks « Masquer les éléments du système »: the pistol disappears from the search, his own sheets stay. *Failure path*: searching « laser » with the box ticked finds nothing but the element: « Aucun résultat sans les éléments du système. » and the button « Afficher les éléments du système » brings it back.
6. Back in universe 1 he presses « Revenir à l'élément du système »: the copy goes after a confirmation.
7. Later he deletes « Laser pistol » from the system (a window giving the number of universes that customised it and naming his own): universe 1's copy stays, now an ordinary sheet (B-120).
8. He detaches universe 4 from the system in its settings (confirmation: the customised sheets stay), or moves it to another system: its copies stay as ordinary sheets.
9. The admin removes Antor from the GMs of the system (« Retirer »): nobody can edit the system any more, even if he was the last.

Léa, a player of universe 3, reads the same original, only its player-readable sections, with no button to edit. *Failure paths*: the admin types an unknown identifier or an account already a GM — the message below the field, nothing added; an element another GM deleted meanwhile — « Page introuvable. » when reading, « Cet élément n'existe plus. » when editing, back to the list; the GM right removed while editing — « Vous ne pouvez plus modifier ce système. » on the next write, the text kept.

## What the model keeps

- `fiches.surcharge_de INTEGER NULL REFERENCES fiches(id)` and a unique partial index on `(univers_id, surcharge_de) WHERE surcharge_de IS NOT NULL`: at most one copy per (universe, element). The foreign key has no `ON DELETE` action: a service that deletes an original detaches its copies first, in the same transaction, so a forgotten path fails loudly instead of orphaning a copy. The service checks what SQL cannot: the original lives in the space of the system attached to the copy's universe, the copy's `type` is the original's, a copy is never an original (no chain), and the copy's universe is a real one.
- `personnaliser` copies the title, the `type`, the payload (`charge`) of the type, the aliases and **every section the universe's players read**, with the same `joueurs_lisent` and order. It never copies GM-only sections, labels, relations, attachments, the header illustration (the files belong to the space), `parent_id` (the copy is a root sheet of the universe), the keys (the copy draws its own, AD-146) nor `source_version`. Sections are written through `insererSection`, so links are extracted and `contenu_public` is computed (AD-114, AD-116); the copy is created by `creerFiche`, with the origin of the gesture (`ecran`, `mcp`, `assistant`). The customised sheet is therefore a player-level one.
- **History** (AD-147): `historique.action` accepts `'detachee'`, and the `fiches` trigger writes a line `objet = 'fiche'`, `action = 'detachee'` when `surcharge_de` goes from a value to `NULL`, shown as « Devenue fiche ordinaire » in the sheet's history, in the universe of the copy, authored by the account that deleted the element or detached the universe (no reason stored). The same update moves no `modifie_le`. Creation of the copy is an ordinary creation line; `revenir` is an ordinary deletion.

## The service

`services/surcharge.ts` holds `personnaliser(db, acteur, universId, ficheId)`, `revenir(db, acteur, universId, ficheId)`, `detacherCopiesDe(db, ficheId)` and `detacherCopiesDeUnivers(db, universId)`. They are the only code that sets or clears `surcharge_de`; a source-scan test fails on any other write in `src/services/`. `personnaliser` and `revenir` take the GM guard of the **universe** (`exigerMJ`, outside player mode), compose `creerFiche`, `insererSection` and `supprimerFiche` and run in `ecrire(...)`. A foreign GM or an account reading nothing gets `introuvable`, a player who reads gets `refuse`, player mode gets `refuse` with `detail: 'mode_joueur'`. A route never does the copy and no trigger does it: the copy is a creation that goes through key drawing, link extraction and public content (AD-surcharge-1).

### One entry per element

`copiesDeUnivers(db, universId, originalIds)` (`services/droits.ts`) returns the map `{original → copy}`; it is the only join. `listerFiches` drops an original whose copy the universe holds and lists the copy with `origine: 'surcharge'` (the original's FTS candidate is dropped, not rewritten); `lireFiche` called with the original's id returns the **copy's** view (a stale link or bookmark opens the entry), and with the copy's id returns it with `surchargeDe` for who reads the system; `resolveurLiens` substitutes the copy for the original in one query. The browser substitutes nothing. A link keeps the id it was written with: nothing is rewritten when a copy appears or goes, so a link to a reverted copy reads as a link to a deleted sheet (AD-surcharge-2).

### Disappearance of the original

`supprimerFiche` on an element of a space, the detaching of a universe from its system (`systeme_id` to `NULL`), and its move to another system (`PUT …/systeme` with another `systemeId`, `systeme-nouveau` on an attached universe) set `surcharge_de` to `NULL` on the copies of the universes concerned, in the same transaction (as the lifting of children, AD-99, AD-119). The copies stay as ordinary sheets. `supprimerUnivers` deletes the copies with the universe's other sheets. An element deleted with no copy writes nothing more. The bilan of a deletion counts the copies detached as « fiches devenues ordinaires », never as deleted (AD-surcharge-3, AD-158).

### Counts and refusals

- `GET /api/systemes/:sid/fiches/:fid/copies` (GM of the system) answers `{nbUnivers, mesUnivers: [{id, nom}]}`: the number of universes that customised the element and the names only of those where the account has a role. `GET /api/univers/:id` gives a GM `systeme.personnalisees` (the copies of his universe; absent for a player). Both are read when a dialog opens; the deletion itself never refuses for a copy. They are screen reads, not mirrored under `/api/v1` (AD-surcharge-4).
- `POST /api/univers/:id/fiches/:fid/personnaliser` answers 201 with the copy, or 200 with the existing copy; `DELETE …/fiches/:fid/personnalisation` answers 204 (GM outside player mode); `:fid` is the element or its copy. An unknown sheet, a sheet that is not an element of the universe's system, or a universe without a system is `introuvable`; a player of the universe gets 403, an account that reads nothing there (a foreign GM included) 404; `revenir` with no copy is `introuvable` (404, « Cette fiche n'est plus personnalisée. » on screen), else 204 (AD-surcharge-5).

## Screens

Components under `frontend/src/ecrans/fiche/`: `MarquePersonnalise`, `BoutonPersonnaliser`, `FenetreRevenir`, `FenetreCopies` (`actions-surcharge.tsx`), on existing `Pastille`, `Bouton`, `BoiteDialogue` (danger variant, 36 px icon pastille, body scrolling under 760 px), `Menu`, `Toast`, `Champ`, `Chargement`, `ErreurChargement`; no token created. Errors are inline with `role="alert"`; the read-only reminder is a muted line, not a full-width `Bandeau`. Mockup: `docs/maquettes/e09-personnalisation.html`.

**E-9, an element opened from a universe (GM outside player mode).** Under « Élément de <système> — lecture seule », the primary button « Personnaliser pour cet univers » in the title's row (`actionsElement` of `EnteteFiche`), beside the link « Voir l'élément du système ». Pressing it: the button says « Création… », then the screen shows **the copy** at the universe's own address (`/univers/:u/<type>/<cle>`), the reminder is gone and the toast « Fiche personnalisée pour cet univers » appears. Failure: « L'action n'a pas abouti. Réessayez. » inline, nothing created. Element deleted meanwhile: « Cet élément n'existe plus. », then back to the list. A reader who is not a GM of the universe, or a GM in player mode, has **no** button.

**E-9, a customisation.** The ordinary sheet and its editors, plus the mark « Personnalisé » next to the title (accessible name « Fiche personnalisée à partir de l'élément du système »), the link « Voir l'élément du système » on the line under the title (`ligne-surcharge`; to `/systemes/<id>/fiches/<surchargeDe>`, shown only to who reads the system, so for a GM of the universe it opens the original's player sections and for a GM of the system all of them), and, in the sheet's menu with « Renommer » and « Historique », the danger entry « Revenir à l'élément du système » (GM outside player mode). Its dialog: title « Revenir à l'élément du système ? », body « La version de cet univers, « <titre> », sera supprimée. L'élément du système la remplace ; les liens écrits vers cette version ne mèneront plus nulle part. », buttons « Revenir à l'élément » (danger, « Retour… ») and « Annuler ». After it, the system's element is shown and the toast says « Retour à l'élément du système ». If another GM already went back: « Cette fiche n'est plus personnalisée. » and the element is shown. A copy whose original is deleted is an ordinary sheet: no mark, no link, no button.

**E-8 lists, E-17, links.** A customised entry is listed once, with its own title, **without** the system's pastille and **with** the mark. A link `[[…]]` to the element reads as the copy's title like any link, no mark inside the text; a link to a copy that went back reads as a deleted sheet (the written title as plain text).

**E-15, deleting an element.** The window title « Supprimer « <titre> » ? », buttons « Supprimer l'élément » (danger, « Suppression… ») and « Annuler ». With copies the body adds « N univers l'ont personnalisé. » and, per universe the account has a role in, « Votre univers « <nom> » garde sa version, qui devient une fiche ordinaire. » (five names at most, then « … et N autres de vos univers »); « Leurs copies restent, comme fiches ordinaires. » stays; other universes are never named. On a phone the body shortens to the counts and the buttons stack, « Annuler » last. While the counts load the button is inactive; if they fail: « Impossible de vérifier les copies. Réessayez. » and the button stays inactive (a deletion is never done blind). `SuppressionElement` in `systeme-fiche.tsx` reads `…/copies` at each opening.

**E-14, « Système de jeu » panel.** « Rattacher » with « Aucun système » or another system, on a universe holding N ≥ 1 copies, opens a danger dialog: title « Détacher cet univers de « <système> » ? » (« Changer de système ? » for another), body « N fiches personnalisées restent dans l'univers, comme fiches ordinaires. Elles ne seront plus liées à l'élément du système. », buttons « Détacher » / « Changer de système » (« Envoi… ») and « Annuler ». With no copy, an unattached universe or the same system chosen again, there is no window. « Créer un système » on an attached universe is the same move and asks the same. `verifierCopies` in `parametres.tsx` rereads `systeme.personnalisees` before sending; if the read fails, « Impossible de vérifier les copies. Rien n'a été envoyé. » shows under the field and « Rattacher » stays active.

**Common states.** Loading: the sheet's skeleton, no button or mark yet; read failure: « Impossible de charger la fiche. » with « Réessayer »; offline: the banner and every button of this page inactive; a failed send keeps the window open with « L'action n'a pas abouti. Réessayez. » above the buttons; the right lost meanwhile: « Vous ne pouvez plus modifier cet univers. » and the window closes. Two GMs: if one saves the copy while another goes back, the save answers « Cette fiche n'est plus personnalisée. », the typed text stays in the editor and the element is shown beside it. Counts are pluralised (« 1 univers l'a personnalisé » / « N univers l'ont personnalisé », « 1 fiche personnalisée reste » / « N fiches personnalisées restent »); the sentence naming universes is left out when the account has a role in none of them. A long title wraps and the mark stays on its last line; at 360 px the buttons stack.

### Who has which control

« — » means the control does not exist (hidden, never greyed).

| Control | GM of the universe | GM in player mode | Player | GM of the system, no role in the universe | Admin, none of these |
|---|---|---|---|---|---|
| Personnaliser (E-9 element) | yes | — | — | — | — |
| Revenir à l'élément (menu of the copy) | yes | — | — | — | — |
| Mark « Personnalisé » | yes | yes | yes | — | — |
| « Voir l'élément du système » on a copy | yes | yes | yes | — | — |
| E-14 confirmation | yes | — | — | — | — |
| E-15 confirmation | yes if also GM of the system | — | — | yes | — |

In the system's own space there is no « Personnaliser »: customising is a gesture of a universe. The sheet's history shows « Devenue fiche ordinaire » on a detached copy, the only trace of a detachment.

## Rules

1. One service writes `surcharge_de` (AD-surcharge-1, AD-153).
2. The entry is resolved once, by the original's id, in `services/droits.ts` (AD-surcharge-2).
3. Detaching goes through the callers of the disappearance, in their transaction (AD-surcharge-3, AD-158).
4. The counts of the confirmations are GM-only reads (AD-surcharge-4).
5. Refusals follow the table above (AD-surcharge-5).
