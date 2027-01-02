# Fiches

Sheets and their sections: creation, types (`services/types-fiche.ts`), titles, hierarchy (`deplacerFiche`), sections and their visibility (`joueurs_lisent`, `:::mj` blocks, `contenu_public`), the Markdown renderer (`services/markdown.ts`), links `[[…]]` (`services/liens.ts`, `resolveurLiens`), mentions, relations and their natures, search (`listerFiches`, FTS5), aliases and labels (`services/etiquettes.ts`), keys (`services/cles.ts`), the write history (`services/historique.ts`), deletion (`supprimerFiche`), the sheet screens (E-8 list, E-9 sheet, the editor) and the overview E-3.

## Pages

| Page | Covers |
|---|---|
| [fiche.md](fiches/fiche.md) | The sheet and its screens: E-3, E-8, E-9, sections and their audience, concurrent writes, title, creation, deletion of a sheet and of a universe; P-6, P-7, P-12 |
| [contenu.md](fiches/contenu.md) | Markdown rendered on the server, the editor, the GM block and the public copy, `[[…]]` links and their resolution, « Mentionnée dans », the view per reader, the 100,000-character ceiling |
| [hierarchie.md](fiches/hierarchie.md) | `parent_id`, `deplacerFiche`, the tree of E-8, the breadcrumb and « Contient », the dialog « Déplacer sous… »; P-14 |
| [recherche.md](fiches/recherche.md) | `listerFiches`, FTS5, the search of a type (E-8) and of all types (E-17), aliases and labels |
| [relations.md](fiches/relations.md) | Relations and natures, the block « Relations » and its form, « Fiches liées », the advanced search, the « gone » mark, the graph labels; P-17 |
| [types.md](fiches/types.md) | The list of sheet types, its activation by system and universe (E-14, E-15), sub-types, « Changer le type… »; P-13 |
| [cles-historique.md](fiches/cles-historique.md) | Readable keys and addresses, the date of last change, the write history and its restoration (E-24), the write contract of the import API; P-26 |
| [recipes.md](fiches/recipes.md) | Hand-run recipes in stub mode: GM block, sub-types, relations, Markdown, keys, history, types, links, linked sheets, gone mark, search, tree, GM-only sheets, deletion |

## Needs

- **B-7**, **B-8**, **B-9**, **B-11**, **B-12**, **B-39**, **B-40**, **B-41**, **B-57** — the sheet, its sections and its deletion: [fiche.md](fiches/fiche.md).
- **B-32**, **B-33**, **B-34**, **B-36**, **B-43** — the text of a section: [contenu.md](fiches/contenu.md).
- **B-35** — the hierarchy: [hierarchie.md](fiches/hierarchie.md).
- **B-37**, **B-38** — search, aliases, labels: [recherche.md](fiches/recherche.md).
- **B-10**, **B-63** to **B-69** — relations, linked sheets, the gone mark: [relations.md](fiches/relations.md).
- **B-42**, **B-52**, **B-66** — types and sub-types: [types.md](fiches/types.md).
- **B-93**, **B-99** to **B-104** — keys, addresses, history: [cles-historique.md](fiches/cles-historique.md).

## Journeys

- **P-6**, **P-7**, **P-12** — read the sheets as a player, maintain a character's story, read the imported collection: [fiche.md](fiches/fiche.md).
- **P-13** — choose the types: [types.md](fiches/types.md). **P-14** — maintain the collection: [hierarchie.md](fiches/hierarchie.md). **P-17** — prepare a scene in a district: [relations.md](fiches/relations.md). **P-26** — see who changed what and undo it: [cles-historique.md](fiches/cles-historique.md).

## Screens

- **E-3** (overview), **E-8** (list of a type), **E-9** (sheet): [fiche.md](fiches/fiche.md); their parts are in the other pages — the tree, the breadcrumb and the move dialog in [hierarchie.md](fiches/hierarchie.md), the sub-type, type change and the panels **E-14** / **E-15** « Types de fiche » in [types.md](fiches/types.md), the relation blocks in [relations.md](fiches/relations.md), the key block in [cles-historique.md](fiches/cles-historique.md).
- **E-17** (search): [recherche.md](fiches/recherche.md); its advanced mode is in [relations.md](fiches/relations.md).
- **E-24** (history of a universe): [cles-historique.md](fiches/cles-historique.md). **E-12** shows the rendered or raw text of a proposal ([contenu.md](fiches/contenu.md)); **E-11** labels graph links by nature ([relations.md](fiches/relations.md)).

## Data

| Table | What it holds | Page |
|---|---|---|
| `fiches`, `sections` | sheets and their sections (audience, version, text, public copy, keys) | [fiche.md](fiches/fiche.md), [contenu.md](fiches/contenu.md) |
| `liens` | the `[[…]]` links of each section | [contenu.md](fiches/contenu.md) |
| `relations` | relations carried by a section, with their nature and qualifier | [relations.md](fiches/relations.md) |
| `fiche_alias`, `etiquettes`, `fiche_etiquettes`, `recherche_fiches`, `recherche_sections` | aliases, labels and the FTS5 indexes | [recherche.md](fiches/recherche.md) |
| `types_systeme`, `types_univers` | the activation of a type by system and universe | [types.md](fiches/types.md) |
| `cles_anciennes`, `univers_cles_anciennes`, `contexte_ecriture`, `historique` | former keys, the write context and the history | [cles-historique.md](fiches/cles-historique.md) |

The accounts, universes and members are the socle's; a sheet belongs to one universe and a section to one sheet.

## Invariants

- **Reading rights.** A sheet has no visibility of its own: it is readable when one of its sections is (a GM outside Player mode reads every sheet), and a reader never learns that something is hidden — no count, no placeholder, no marker (relations, ancestors, children, mentions, labels, search).
- **Writes of the text.** Only `insererSection` and `poserContenu` in `services/sections.ts` write a section's `contenu`; `contenu_public` is computed in the same write ([contenu.md](fiches/contenu.md)).
- **One search function.** `listerFiches` is the only search of sheets; FTS5 yields candidate ids only and is written by triggers only ([recherche.md](fiches/recherche.md)).
- **One writer per concern.** `deplacerFiche` writes `parent_id`; `liens.ts` writes `liens` (the data migration 0072 writes it too, AD-tableau-liens-2); `etiquettes.ts` writes aliases and labels; `cles.ts` writes keys; `renommerFiche` writes a title; `supprimerFiche` and `supprimerUnivers` delete; `types-fiche.ts` is the one list of types.
- **History.** Every write service runs inside `ecrire(db, compteId, fn)`; triggers date the sheet and write the history line ([cles-historique.md](fiches/cles-historique.md)).
- **Roles come from `membres`** at each request, never from the identity provider nor the session.

## Decisions

Each decision is stated in the page of its topic, with what it rejects.

| Decision | Page |
|---|---|
| **AD-6**, **AD-17**, **AD-52**, **AD-102**, **AD-110**, **AD-120**, **AD-133** — types, payload, sub-type | [types.md](fiches/types.md) |
| **AD-8**, **AD-21**, **AD-63**, **AD-101**, **AD-118** — search, index, aliases and labels | [recherche.md](fiches/recherche.md) |
| **AD-12**, **AD-18**, **AD-19**, **AD-22**, **AD-32**, **AD-58**, **AD-59**, **AD-105**, **AD-119**, **AD-128** — sections, audience, concurrent writes, creation, deletion | [fiche.md](fiches/fiche.md) |
| **AD-91**, **AD-95**, **AD-96**, **AD-97**, **AD-98**, **AD-100**, **AD-106**, **AD-113**, **AD-114**, **AD-116**, **AD-tableau-liens-1**, **AD-tableau-liens-2** — content, Markdown, GM block, links, mentions | [contenu.md](fiches/contenu.md) |
| **AD-99**, **AD-115**, **AD-129** — hierarchy | [hierarchie.md](fiches/hierarchie.md) |
| **AD-20**, **AD-64**, **AD-130**, **AD-131**, **AD-132**, **AD-134**, **AD-136** — relations, linked sheets, the gone mark, import of natures | [relations.md](fiches/relations.md) |
| **AD-146**, **AD-147**, **AD-ecriture-1** — keys, history, the write contract | [cles-historique.md](fiches/cles-historique.md) |

The decisions of this subsystem are stated in the pages above; those that also have an ADR file are in `docs/adr/`.
