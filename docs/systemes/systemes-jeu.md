# Game systems

Game systems: the catalogue, attaching a system to a universe (`services/systemes.ts`), the system's elements as sheets of a system space, their pictogram and filter, the customisation of an element in a universe (`services/surcharge.ts`, `copiesDeUnivers`), the doors of a system for scripts and agents, the system space walked like a universe, and the screens E-14 (its « Système de jeu » panel), E-15, E-16, E-40 and E-41.

## Pages

| Page | Covers |
|---|---|
| [systemes.md](systemes-jeu/systemes.md) | The model of a system and its space, the rights, the routes, E-16 (the list), E-15 (the system and its elements), the block of E-3, P-8 |
| [recherche.md](systemes-jeu/recherche.md) | The pastille and the filter « Masquer les éléments du système » on E-17 and E-8 (`origine`) |
| [surcharge.md](systemes-jeu/surcharge.md) | Customising an element, going back, the confirmations when the original goes, `services/surcharge.ts`, P-27 |
| [api.md](systemes-jeu/api.md) | The token door `/api/v1/systemes/<id>`, `jetons_systemes`, the « Systèmes de jeu » block of E-23 and E-5, the ten MCP and assistant tools, P-28 |
| [espace-systeme.md](systemes-jeu/espace-systeme.md) | The system's sidebar and addresses, the landing rule, E-41, E-40, the matrix role × entry, P-40, P-41 |
| [recipes.md](systemes-jeu/recipes.md) | hand-run recipes in stub mode: script activity, systems by key, elements, customising, search origin |

## Needs

- **B-13** — A GM attaches their universe to a shared game system, or creates one, from universe settings (E-14). *(P-8)*
- **B-14** — GMs of universes sharing a system enrich its common reference material from the system page (E-15); members of those universes read it, others do not see it. The system's elements are sheets written by the system's own GMs (B-113, B-114). *(P-8)*
- **B-31** — An account finds, **outside any universe**, the game systems attached to its universes (E-16), each with those of its universes using it and never others, and opens a system page (E-15) at its own address; it reads it if it is a member of an attached universe, and the address of a system it cannot see answers like an unknown address. *(P-8)*
- **B-sans-systeme-3** — A GM creates a game system from « Systèmes de jeu » (E-16), attached to no universe, and finds it there afterwards; creating from a universe's settings stays (B-13). *(P-8)*

*Elements as sheets*

- **B-113** — An element of a game system is a **sheet** with sections, a type, links and a title, like a universe's sheet; it exists **once**, in the system, and an attached universe reads it without a copy. *(P-27)*
- **B-114** — A game system has **its own GMs**: the instance admin adds or removes them, one account at a time. Being a GM or a player of an attached universe gives the **read** right only, never the right to edit; a system with no GM can be edited by nobody. *(P-27)*
- **B-115** — In a universe, a GM can **customise** a system element: the universe then holds its own copy of the sheet (same type, with the sections the players of the universe read), which he edits or completes; the system and the other universes keep the original. He can **go back** to the system's element, which deletes only the copy. *(P-27)*
- **B-116** — Within a universe, an element and its customisation are **one** entry: lists, search, links and the sheet show the customised one, marked as such; the system's element is never listed twice. *(P-27)*
- **B-117** — Search (E-17) and lists carry a **pictogram** on every element that comes from a system, and a filter « Masquer les éléments du système » (off by default); a customised element counts as the universe's own. *(P-27)*
- **B-118** — The import API, the MCP door and the internal assistant **read and write a system's elements**, within the account's right on the system (B-114) and, for a token, its level on that system; a player's or a foreign GM's token or assistant reads, never writes. The API addresses the system on its own (`/systemes/<id>`); the MCP door and the assistant act from a universe and see the elements of **its** attached system, with the same gestures as the API: search, read, create, edit, write a section, delete, customise a copy and go back to the original. *(P-28)*
- **B-119** — An element's sections follow the universe rules (AD-18, AD-19): the system's GMs read all of them; a reader of an attached universe reads only those the system marks readable by players. *(P-27)*
- **B-120** — Deleting a system's element, detaching a universe from its system or moving it to another one, **keeps every customisation**: the copy becomes an ordinary sheet of its universe (not marked « Personnalisé », no pictogram, listed on its own); nothing is deleted in a universe by a gesture on a system. *(P-27)*

*The system space*

- **B-149** — On a system, the sidebar lists the **sheet types activated for the system** (one entry per type, like the Lore of a universe), then a section **« Système de jeu »** holding, in this order, « Membres », « Paramètres » and « Accès par API »; there are no tabs. A reader sees every entry it may use and **none it may not**. *(P-40)*
- **B-150** — The sheet of an element of the system (`/systemes/:sid/fiches/:fid`) keeps the same sidebar, its type entry marked current, and carries **no chip** of universes. *(P-40)*
- **B-151** — « **Vos univers** » (fixed top group) opens a page with **one card per universe attached to the system in which the account has a role** (GM or player), each leading to the universe. A universe in which the account has no role is never named, on this page or in any response (AD-84, AD-94). The entry is absent for an account with no role in an attached universe. *(P-40)*
- **B-152** — « **Membres** » (« MJ du système ») lets the instance admin add or remove the system's GMs; the form suggests existing accounts (B-156). *(P-40)*
- **B-153** — « **Paramètres** » carries the type switches, the « Outils » block and « Transférer la responsabilité » beside the « Responsable » line. It shows **only to a GM of the system and to a GM of an attached universe who is not on `?mode=joueur`**; a player has no such entry. The type switches are written by the GM of the system and read-only for a GM of an attached universe; a GM of the system with no such role has the type switches only. *(P-40)*
- **B-154** — « **Accès par API** » shows the system's **script activity**: the address of the system's import API and the writes scripts made on its elements (when, which account, which token, which element, what), newest first. It does not set tokens (they stay in « Mes jetons d'API », E-23) and opens no batch. For the GM of the system only. *(P-41)*
- **B-155** — The address of a system stays readable from the old ones: `/systemes/:sid?type=…` and `/univers/:id/systeme` land on the matching entry. *(P-40)*

## Journeys

- **P-8** — Build a universe on a shared system: [systemes.md](systemes-jeu/systemes.md).
- **P-27** — One pistol, four universes (customising, going back, the original deleted): [surcharge.md](systemes-jeu/surcharge.md).
- **P-28** — A key reads and writes a system: [api.md](systemes-jeu/api.md).
- **P-40** — Walk a game system (GM of the system, reader, admin) and **P-41** — Follow what scripts wrote on a system: [espace-systeme.md](systemes-jeu/espace-systeme.md).

Out of scope: importing a rules reference; typed relations between a universe's sheet and a system element (plain `[[…]]` links are resolved); propagating a later change of the system's element into its customisations (the copy is independent and outlives its original); deleting a system; several systems per universe; opening batches for system writes; a landing page of a system; setting tokens from a system.

## Screens

| Screen | Address | Page |
|---|---|---|
| E-14 — universe settings, « Système de jeu » panel (attach, detach, create and attach) | `/univers/:id/parametres` | [systemes.md](systemes-jeu/systemes.md), [surcharge.md](systemes-jeu/surcharge.md) (the confirmation) |
| E-15 — a game system: types list, element sheet, « Paramètres », « Membres » | `/systemes/:sid…` | [systemes.md](systemes-jeu/systemes.md), [espace-systeme.md](systemes-jeu/espace-systeme.md) |
| E-16 — game systems (card grid) | `/systemes` | [systemes.md](systemes-jeu/systemes.md) |
| E-40 — « Accès par API » of a system | `/systemes/:sid/acces-api` | [espace-systeme.md](systemes-jeu/espace-systeme.md) |
| E-41 — « Vos univers » of a system | `/systemes/:sid/univers` | [espace-systeme.md](systemes-jeu/espace-systeme.md) |

The screens that other subsystems own and that this one extends: the block of E-3 and the sheet of an element in E-9 ([systemes.md](systemes-jeu/systemes.md), [surcharge.md](systemes-jeu/surcharge.md)), the pastille and the filter of E-17 and E-8 ([recherche.md](systemes-jeu/recherche.md)), the « Systèmes de jeu » block of E-23 and E-5 ([api.md](systemes-jeu/api.md)).

## Data

| Table or column | Role |
|---|---|
| `systemes_jeu` | the systems (`nom`, unique case-insensitively, no key); `responsable_id` is the owner of E-20 |
| `univers.systeme_id` | the optional attachment, written by `changerSysteme` only |
| `univers.espace_systeme_id` | marks the hidden space row that holds a system's elements; unique, `NULL` for a real universe |
| `membres` of a space | the GMs of the system, written by the admin only |
| `fiches.surcharge_de` | the link of a copy to its original, written by `services/surcharge.ts` only |
| `jetons_systemes` | the level of a token on a system, `services/jetons.ts` only |

There is no `gabarits` table: the elements are sheets. The details are in [systemes.md](systemes-jeu/systemes.md), [surcharge.md](systemes-jeu/surcharge.md) and [api.md](systemes-jeu/api.md).

## Invariants

1. **A system is a dimension of its own** (AD-11, AD-23, AD-94): it has no universe, its own address `/systemes/:sid` by id only (no key), and an account that cannot read it gets the 404 of an unknown id.
2. **A system reveals nothing about neighbouring universes** (AD-84): a count of universes, and only the account's own universes, named with its role.
3. **The elements are sheets of a system space** (AD-151): a hidden `univers` row owned by the system, so sections, search, links, history, keys and import come for free.
4. **Rights of a space** (AD-152): the system's GMs are the `membres` of its space, granted by the instance admin only; a member of an attached universe reads through `lectureSysteme` (`services/droits.ts`, player-level sections), and so does the owner while no universe is attached (AD-sans-systeme-3); no read of a space by universe role anywhere else. The system's **GMs** write elements and enable types; the **owner** keeps the tools, the catalogue import and the transfer.
5. **Customising is copy-on-write** (AD-153): a universe's own sheet with `surcharge_de`, edited through that universe's ordinary services; no write path crosses spaces except AD-158's detaching. Resolved once in `listerFiches`, `lireFiche` and `resolveurLiens`, never in the browser.
6. **One search** (AD-154): `listerFiches` takes `origine` (`tous`, `univers`) and every row carries it; the system's elements are indexed once, in the space.
7. **API** (AD-155): a system is addressed at `/api/v1/systemes/<id>` by id, with a token level in `jetons_systemes`; the effective access is the lesser of it and the account's right; the universe's own door returns the system's elements at player level.
8. **No `gabarits`** (AD-156): the sheet types of a system come from its type settings; `GET|POST /api/systemes/:sid/gabarits` and `PUT …/gabarits/:gabaritId` are answered 404.
9. **Routes** (AD-157), in the guarded scope and mirrored under `/api/v1` unless noted: the elements and the customising routes of [systemes.md](systemes-jeu/systemes.md) and [surcharge.md](systemes-jeu/surcharge.md); `GET /api/univers/:id/fiches` takes `?origine=tous|univers`. The view of a sheet carries `origine`, `systeme` and `surchargeDe`.
10. **Disappearance of an original** (AD-158): the copies are detached in the same transaction and stay as ordinary sheets; nothing of a universe is deleted by a gesture on a system.
11. **MCP door and assistant** (AD-159): `catalogueDe` adds the ten tools for a universe with an attached system; the system is closed over, never a parameter.
12. **Absent, never disabled**: an entry a role does not carry does not exist and its address is « Page introuvable. ».

The identifiers AD-151 to AD-159 above are the decisions of the system epic in this subsystem; other subsystems use the same numbers for other decisions and have their own pages.

## Decisions

Each decision is stated in the invariants above and in the page of its topic, with what it rejects.

| Decision | Title | ADR | Status |
|---|---|---|---|
| AD-11 | **Game system: an entity shared across universes** | `adr/ad-11-game-system.md` | in force |
| AD-23 | **`systeme_jeu` without a universe; a universe references it** | `adr/ad-23-systeme-jeu-without-a-universe.md` | in force |
| AD-24 | **Templates: a generic typed table** — retired → AD-151, AD-156 | `adr/ad-24-templates.md` | retired |
| AD-25 | **Reference data: read by members of an attached universe, written by its GMs** — replaced → AD-152 for the content | `adr/ad-25-reference-data.md` | replaced |
| AD-83 | **Game system and attachment** | `adr/ad-83-game-system-and-attachment.md` | in force |
| AD-84 | **A system reveals nothing about neighbouring universes** | `adr/ad-84-a-system-reveals-nothing-about-neighbouring-universes.md` | in force |
| AD-85 | **Templates: Markdown, versioned, written through the services** — retired → AD-156 | `adr/ad-85-templates.md` | retired |
| AD-94 | **The game system, a separate dimension** | `adr/ad-94-the-game-system-a-separate-dimension.md` | in force |
| AD-espace-systeme-1 | **The sidebar knows two spaces** | `adr/ad-espace-systeme-1-the-sidebar-knows-two-spaces.md` | in force |
| AD-espace-systeme-2 | **One screen file per address in `frontend/src/ecrans/`** | `adr/ad-espace-systeme-2-one-screen-file-per-address-in-frontend.md` | in force |
| AD-espace-systeme-3 | **The script activity of a system is a read of `historique`** | `adr/ad-espace-systeme-3-the-script-activity-of-a-system-is.md` | in force |
| AD-espace-systeme-4 | **What a role does not carry is absent, never disabled** | `adr/ad-espace-systeme-4-what-a-role-does-not-carry-is.md` | in force |
| AD-espace-systeme-5 | **One read of the system for the bar and the screens** | `adr/ad-espace-systeme-5-one-read-of-the-system-for-the.md` | in force |
| AD-mcp-sj-1 | **One option, `systeme`, and the catalogue decides** | `adr/ad-mcp-sj-1-one-option-systeme-and-the-catalogue-decides.md` | in force |
| AD-mcp-sj-2 | **The ten tools, their words** | `adr/ad-mcp-sj-2-the-ten-tools-their-words.md` | in force |
| AD-mcp-sj-3 | **Origin, events, one source of truth for the names** | `adr/ad-mcp-sj-3-origin-events-one-source-of-truth-for.md` | in force |
| AD-mcp-sj-4 | **Proof of the system tools** | `adr/ad-mcp-sj-4-proof.md` | in force |
| AD-recherche-1 | **`origine` is read from the resolution of the customisation, never recomputed** | `adr/ad-recherche-1-origine-is-read-from-the-resolution-of.md` | in force |
| AD-recherche-2 | **The filter is an address, not a stored setting** | `adr/ad-recherche-2-the-filter-is-an-address-not-a.md` | in force |
| AD-recherche-3 | **The pictogram is a `Pastille`, said by `origine`, drawn from the row** | `adr/ad-recherche-3-the-pictogram-is-a-pastille-said-by.md` | in force |
| AD-sans-systeme-3 | **The owner reads his system while no universe is attached** | `adr/ad-sans-systeme-3-the-owner-reads-his-unattached-system.md` | in force |
| AD-surcharge-1 | **One service writes `surcharge_de`: `services/surcharge.ts`** | `adr/ad-surcharge-1-one-service-writes-surcharge-de.md` | in force |
| AD-surcharge-2 | **The entry is resolved once, by the original's id, in `services/droits.ts`** | `adr/ad-surcharge-2-the-entry-is-resolved-once-by-the.md` | in force |
| AD-surcharge-3 | **Detaching goes through the callers of the disappearance, in their transaction** | `adr/ad-surcharge-3-detaching-goes-through-the-callers-of-the.md` | in force |
| AD-surcharge-4 | **The counts of the confirmations are GM-only reads** | `adr/ad-surcharge-4-the-counts-of-the-confirmations-are-gm.md` | in force |
| AD-surcharge-5 | **Refusals of customising and going back** | `adr/ad-surcharge-5-refusals.md` | in force |
| AD-systemes-api-1 | **The system door: the routes, the hook, the guard** | `adr/ad-systemes-api-1-the-system-door.md` | in force |
| AD-systemes-api-2 | **The access of a key on a system** | `adr/ad-systemes-api-2-the-access-of-a-key-on-a.md` | in force |
| AD-systemes-api-3 | **Token creation, change and list** | `adr/ad-systemes-api-3-token-creation-change-and-list.md` | in force |
| AD-systemes-api-4 | **The migration and its proof** | `adr/ad-systemes-api-4-the-migration-and-its-proof.md` | in force |
