# Game systems: catalogue, attachment, elements as sheets

A game system is a dimension of its own, outside any universe: a name, a space of element sheets, its own GMs and an optional attachment to universes (`services/systemes.ts`). This page holds the screens E-15 (the system), E-16 (the list), the system block of E-3, the journey P-8 and the data and routes of the system and of its elements. The other pages of the subsystem: [recherche.md](recherche.md), [surcharge.md](surcharge.md), [api.md](api.md), [espace-systeme.md](espace-systeme.md).

## P-8 — Build a universe on a shared system (GM)

Antor, GM of « Lame d'Ébène », and Mira, GM of « Landes grises », play the same system.

1. **Universe settings** (E-14): he chooses a system from the catalogue or creates one (« Créer et rattacher »); he can detach the universe (« Aucun système »). He may also create the system first, on its own, from « Systèmes de jeu » (E-16, « Créer un système »), and attach it later here.
2. **Game system** (E-15), opened from « Systèmes de jeu » (E-16) or from « Ouvrir le système » (E-14, E-3): he reads the system's elements, which every attached universe sees without a copy. Mira reads the same elements. The system's own GMs (granted by the instance admin, B-114) write them.
3. *Player variant*: Léa, a player in « Lame d'Ébène », opens the « Système de jeu » block of E-3 and reads the same elements, with no way to edit.

*Failure paths*: system name already taken — « Un système porte déjà ce nom. »; universe detached while a player reads the system — the next load answers « Page introuvable. »; the right to write lost during an edit — « Vous ne pouvez plus modifier ce système. » and the typed text stays.

## The model

- `systemes_jeu (id, nom, cree_le, …)`: `nom` 1 to 80 characters after trimming, unique case-insensitively (`COLLATE NOCASE`). A system has **no key**: it is addressed by its `id` only.
- `univers.systeme_id` (optional, → `systemes_jeu`): a universe has **at most one** system, a system serves several universes. `univers.systeme_id` is written only by `changerSysteme` in `services/systemes.ts` (the attachment of an existing system, `creerEtRattacherSysteme`, the detaching and the move all go through it; a source-scan test fails on any other `UPDATE univers SET systeme_id`).
- **The system space**: `univers.espace_systeme_id` (→ `systemes_jeu`, unique, `NULL` for a real universe) marks a technical `univers` row that holds the system's element sheets. It is never listed (selector, E-1, administration counts), has no key in an address and cannot be entered as a universe. It reuses `fiches`, `sections`, FTS5, links, history, keys and the import: there is no second sheet table (AD-151). Its `membres` rows (role `mj`) are **the GMs of the system**, written only by the instance admin (B-114).
- `fiches.surcharge_de` and `jetons_systemes` belong to [surcharge.md](surcharge.md) and [api.md](api.md).
- Nothing is seeded outside stub mode; in stub mode the demo seed creates « CoF Mini » and « Chroniques Oubliées Fantasy » (`src/bouchon/depart.ts`).
- The sheet types a system enables come from its type settings (`reglerTypeSysteme`, AD-102); `regle`, `creature` and `objet` are ordinary members of `TYPES_FICHE` (AD-120).

### Rights (rule 14 of the data model)

| Right | Who |
|---|---|
| Read an element | a GM of the system (all sections) or a member of an attached universe, any role (the sections read by players only); while **no** universe is attached, also the system's owner (« Responsable »: its creator), at the same player level (AD-sans-systeme-3) |
| Both | an account that is both reads **all** sections, whichever address it enters by: the right is the account's, not the address's (`lectureSysteme`, `services/droits.ts`) |
| Write an element, enable or disable a type | a GM of the system (a `membres` row of the space), never deduced from a role in a universe |
| Grant or remove a GM | the instance admin only, one account at a time; the last GM can be removed (a system with no GM is edited by nobody) |
| Own responsibility, tools, catalogue import, transfer | the system's **owner** (« Responsable », E-20), unrelated to the list of GMs; with no owner, any GM of an attached universe |
| Create a system | any GM of a universe, from E-14 (created and attached) or from E-16 (attached to none); the creator is its owner and gets **no** GM right by creating it |

An element with no section the account may read is « Page introuvable. » (AD-22). The instance admin, as such, reads no element of a system: he has the rights above like any account. A system reveals **nothing about neighbouring universes**: it returns the number of universes that use it and, per account, only that account's own universes with its role there, never another name or member (AD-84).

## Routes of the system and its elements

All routes are in the guarded scope; `:sid` is a strict integer (`idDeChemin`), anything else is a 404; a static `catalogue` path takes priority over `:sid`.

| Route | Answers |
|---|---|
| `GET /api/systemes` | the systems the account reads: `[{id, nom, nbUnivers, mesUnivers: [{id, nom, role}], peutEcrire}]`, by name, no per-type counts |
| `GET /api/systemes/catalogue` | `(id, nom)` pairs, for a GM of at least one universe (E-14) |
| `POST /api/systemes` | creates a system attached to no universe, for a GM of at least one universe (403 `refuse` otherwise); `invalide` for a name empty or over 80 characters, 409 `nom_pris` « Un système porte déjà ce nom. » |
| `GET /api/systemes/:sid` | the system with `nbUnivers`, `mesUnivers`, `peutEcrire`, its type words (`mots[]`: `singulier`, `pluriel`, `nouveau`, `icone`), and `fiches` for who reads the elements; 404 with the body of an unknown id for an account with no right (the admin with no link gets the types and the GMs, no `fiches`) |
| `PUT /api/systemes/:sid/types/:type` | enables or disables a type; GM of the system only |
| `GET\|POST /api/systemes/:sid/fiches`, `GET\|PATCH\|DELETE …/fiches/:fid`, and the section routes of a sheet | the elements, with the handlers of a universe's sheets on the space; reads for the GMs of the system, the members of an attached universe and, while none is attached, the owner (AD-sans-systeme-3), writes for the GMs of the system (404 for who reads nothing, 403 for a reader who may not write) |
| `PUT /api/univers/:id/systeme`, `POST …/systeme-nouveau` | attach, detach, move; create and attach (one transaction); they detach customisations (see [surcharge.md](surcharge.md)) |
| `GET\|POST /api/instance/systemes/:sid/membres`, `DELETE …/:compteId` | the admin's GMs of a system, same gate and shape as the universe's, **without** the floor of one GM |
| `GET /api/instance/systemes` | every system `{id, nom, nbUnivers, nbMJ}`, how the admin reaches a system with no GM or no universe |
| `GET /api/univers/:id` | carries `systeme: {id, nom}` or `null` (E-3, E-14) |

The sheet read of a universe (`GET /api/univers/:id/fiches/:fid`) accepts the id of an element of its attached system and returns the sections of the **account's right** (all for a GM of the system, the players' sections for anyone else). The view of a sheet carries `origine`, `systeme: {id, nom}` for an element or a customisation (absent for a universe's own sheet) and `surchargeDe` (the original's id, only for a copy and only for who reads the system). The address `/systemes/:sid/fiches/:fid` is the one the link « Voir l'élément du système » opens. A universe's own address `/univers/:id/systeme` redirects to `/systemes/:sid` when the universe is attached and the account a member, else « Page introuvable. ».

## E-16 — Game systems

Title « Systèmes de jeu », subtitle « Les référentiels de vos univers. ». Reached from the outside links of the sidebar (« Mes univers », « Systèmes de jeu », then « Administration » for the admin) and from the universe selector menu. No « Demander à Kanevas » button: it exists only inside a universe. Breadcrumb « Systèmes de jeu » (E-16), « Systèmes de jeu › CoF Mini » (E-15; on phones the `dices` icon and the name).

A **card grid** (column at most 1 120 px, `repeat(auto-fill, minmax(288px, 1fr))`, 24 px gaps, one column on phones), by name, without pagination. The whole card leads to E-15. Each card (« Carte de système » of `docs/charte.md`):

- a drawn header at 2:1 (5:2 on phones), computed by the frontend from the name alone (triangular lattice, an ink-tinted die with a halo, a small neutral die, the monogram in Fraunces); never an image, never an empty rectangle;
- the « Lecture seule » badge (`eye`) at the top right of the header when the account is GM of none of its universes of this system and of the system itself;
- the name (Fraunces 18 px, two lines at most, « … », tooltip) and, in `--texte-3`, « Utilisé par 2 univers »;
- **the account's own universes** using it, as chips (seal, name, role badge); inside the card the chips are not separate links.

**« Créer un système »** (B-sans-systeme-3): a primary button (`plus`) at the right of the title, under the subtitle on phones, for a GM of at least one universe only (absent otherwise). It opens a `Fenetre` « Créer un système de jeu »: the field « Nom du système », focused, the note « Il ne sera rattaché à aucun univers : rattachez-le ensuite depuis les paramètres d'un univers. Ses MJ, qui en écrivent les éléments, sont nommés par l'administrateur. », « Annuler » / « Créer le système » (« Création… », disabled while it runs). Created: the window closes, focus returns to the button, the list reloads with the new card (« Utilisé par 0 univers », « Lecture seule ») and the toast says « « <nom> » créé ». The card stays for its creator while no universe is attached. Attaching stays on E-14, whose « Créer et rattacher » is unchanged.

Empty: for a GM of at least one universe « Aucun système de jeu pour l'instant. » and « Créez-en un, puis rattachez-le depuis les paramètres d'un univers que vous menez. » with a « Mes univers » link; for others « Aucun système de jeu pour l'instant. » and « Les systèmes de vos univers apparaîtront ici quand leur MJ en rattachera un. ».

| State | What is shown | Available actions |
|---|---|---|
| empty | the texts above | « Créer un système » and « Mes univers », for a GM of at least one universe; none for others |
| creation refused | under the field (`Champ` puts « Erreur : » before it), the name kept: « Le nom est obligatoire. », « 80 caractères au plus. », « Un système porte déjà ce nom. »; in the window's alert: « Vous n'êtes plus MJ d'aucun univers : vous ne pouvez pas créer de système. » (403), « L'action n'a pas abouti. Réessayez. » (network, 5xx) | correct, « Créer le système », « Annuler » |
| loading | three skeleton cards and « Chargement des systèmes… » (`role="status"`) | — |
| error | « Impossible de charger les systèmes de jeu. » | « Réessayer » |
| connection lost | the banner; the loaded grid stays; « Créer un système » and the window's submit disabled, the name kept | open a system |
| refusal | not applicable: the list shows only what the account sees; a system detached from all its universes disappears at the next load, except for its GMs and its owner | — |
| long content | an 80-character name wraps on two lines with « … » and a tooltip; twelve chips wrap and the card grows; a universe name in a chip is cut at 24 characters with a tooltip | same |

## E-15 — Game system

E-15 is a set of addresses behind the system's own sidebar, described in [espace-systeme.md](espace-systeme.md). This page states what the elements and the page header do.

- **Header** of every system page: the `dices` icon and the name, « Référentiel commun · utilisé par N univers » (a system attached to no universe says « utilisé par 0 univers »), the « Lecture seule » pill for an account that cannot write.
- **List of a type** (`/systemes/:sid/types/:type`): the type's plural as heading, the elements of that type with the E-8 list; « Nouvel élément » for a GM of the system. Empty: « Aucun élément de ce type. » for everyone. It paginates as E-8 does.
- **Element sheet** (`/systemes/:sid/fiches/:fid`, `frontend/src/ecrans/systeme-fiche.tsx`, an E-9 of the space): for a GM of the system « Renommer », « Supprimer l'élément » (confirmation, with the counts of customisations, see [surcharge.md](surcharge.md)), « Ajouter une section », and per section « Modifier » (Markdown editor), « Retirer » and the switch « Lue par les joueurs »; relations, attachments, illustration and tree are not offered in a space. A reader sees the sheet read-only with no editing control at all; a section reserved to the GMs of the system is absent for him, never disabled. The breadcrumb reads « <système> › <élément> ». The sheet of an element whose type has been deactivated stays readable.
- **Element opened from a universe** (E-9 of the universe): the muted line « Élément de <système> — lecture seule » (`BandeauElement`, slot `actions`); a GM outside player mode also has « Personnaliser pour cet univers » (see [surcharge.md](surcharge.md)). The universe's sheet page draws everything as a player would, whatever the role.
- **Refusal**: an unknown system, or one the account cannot read, is « Page introuvable. » with a « Systèmes de jeu » link; a permission lost during a write is « Vous ne pouvez plus modifier ce système. » and the page reloads read-only or « Page introuvable. ». A stale write (two tabs on the same section) shows the section's own « modifiée depuis » refusal and keeps the typed text.
- **Roles**: the table below.

| Matrix row | GM of the system | GM of an attached universe, not of the system | Player of an attached universe | Account with no attached universe (instance admin with no role) | Owner of a system attached to no universe, not its GM |
|---|---|---|---|---|---|
| « Systèmes de jeu » in the sidebar and the selector menu | yes | yes | yes | yes (empty E-16) | yes |
| the system in E-16 | yes (« MJ du système » even with no universe of the account) | yes, with its universes and role | yes, « Lecture seule » | absent | yes, « Lecture seule », « Utilisé par 0 univers » |
| « Créer un système » on E-16 | if GM of a universe | yes | if GM of another universe | if GM of a universe | if GM of a universe |
| E-15 read | yes, all sections | yes, player sections | yes, player sections | « Page introuvable. » | yes, player sections |
| « Nouvel élément », edit, « Supprimer l'élément » | yes | **absent** | **absent** | absent | **absent** |
| `GET /api/systemes/:sid` | 200 | 200 | 200 | 404, the body of an unknown id | 200 |
| `POST`/`PATCH`/`DELETE` on `/api/systemes/:sid/fiches` | 201 / 200 / 204 | 403 | 403 | 404 | 403 |
| names of other accounts' universes | never | never | never | never | never |

*Criteria.* Mira, GM of « Landes grises » attached to « CoF Mini », shared with Antor's « Lame d'Ébène », opens « Systèmes de jeu »: she sees « CoF Mini », « Utilisé par 2 univers » and only the chip « Les Landes grises · MJ »; « Lame d'Ébène » appears nowhere. Antor, from E-16, reaches « Systèmes de jeu › CoF Mini » with the system's sidebar. Léa reads an element without « Nouvel élément » or « Modifier », and a write sent on her behalf is refused.

Antor, GM of « Brume », clicks « Créer un système », types « CoF Mini » and reads « Un système porte déjà ce nom. », types « Dés & Dragons » and creates it: its card shows « Utilisé par 0 univers », no universe changed its system, and « Paramètres » of « Brume » offers it. Léa, a player everywhere, has no button, and her request is refused.

## E-3 — the « Système de jeu » block

An overview block (`frontend/src/ecrans/vue-ensemble/blocs/`, low rank, visible to GMs and players): the system's name and an « Ouvrir le système » link to E-15. **Without a system the block does not exist**: no message, no dead link. Loading and error: the block is absent (the overview does not fail because of it); connection lost: it stays as loaded; the name (80 characters) is cut with a tooltip. The link adds `?mode=joueur` when the overview is in player mode. If the system has become unreadable meanwhile, the link leads to « Page introuvable. » and the block has disappeared on return.

## E-14 — the « Système de jeu » panel (a pointer)

E-14 (universe settings, in [../socle.md](../socle.md)) holds the panel: the catalogue (`GET /api/systemes/catalogue`), « Rattacher » with « Aucun système » or another system, « Créer et rattacher », « Ouvrir le système ». With no system it says « Cet univers n'est rattaché à aucun système de jeu. ». Detaching or moving a universe that holds customisations asks the confirmation of [surcharge.md](surcharge.md).

## Need and invariant references

B-13 and B-14 (attach a system, read and enrich the common material) are served by this page and the elements it describes; B-31 (find a system outside any universe, with only one's own universes named) is E-16 and the rights above.
