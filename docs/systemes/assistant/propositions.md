# Assistant — update proposals

From a session report, a GM asks the assistant to update the world. The assistant proposes new section content and writes nothing; the GM sees the current and the proposed content and applies or abandons the proposal in one action (B-21, AD-48). Parent page: [assistant](../assistant.md).

## Needs

- **B-21** — When a GM asks their assistant (E-12) to update the world from a report, the assistant proposes new section content without writing anything; the GM sees the current and proposed content, then applies or abandons it in one action. Nothing applies itself.

## Journey P-5 — Update the world after the game (GM)

1. The GM reads reports (E-13 → E-9).
2. From a report, they ask the assistant (E-12), naming that report because the assistant does not know which screen is open: « mets à jour la section Vérité d'Aldric d'après le compte-rendu de la séance 3 ».
3. The panel shows the current and the proposed content; they apply or abandon with one click.
4. Otherwise they edit the sheet themselves (E-9).

*Failure*: the section changed since the proposal — applying is refused with the reason.

## Screen — « Mise à jour proposée » block (in E-12)

Mockup: `docs/maquettes/e12-propositions.html`. The assistant reads the report and the section, then calls `proposer_mise_a_jour` (AD-80); the `proposition_creee` event renders the block below the answer in place of an « Écrit par l'assistant » block.

From top to bottom:

- the header: « Mise à jour proposée », the target (« Section « Vérité » de « Maître Aldric » ») and the source (« d'après « Séance 3 » »; for a recalculation proposal, « Recalcul proposé après un changement de réglage — <libellé de l'outil> »);
- two areas side by side, « Actuel » (the current content at display time; « (section vide) » when empty) and « Proposé », rendered as Markdown with a « Rendu / Source » toggle (AD-82); under 760 px they stack, « Actuel » first;
- the actions: « Appliquer » (primary), « Abandonner », and an « Ouvrir » link to the sheet at the section.

The block is read from the server on each display and after each action: an old block states the truth of the database. « Appliquer » writes the proposed content in the section; « Abandonner » deletes the proposal; neither goes through the assistant. Applying a recalculation proposal on a disabled tool answers « Introuvable. » and the proposal stays.

**Roles.** The GM who requested it sees the whole block. A player has no tool, so never the block. Another GM of the universe never sees a colleague's proposal: its address answers like an unknown one. The instance admin without a role has no E-12. A GM in a sheet's player mode keeps the GM catalogue and can propose and apply.

| State | What is shown | Actions |
|---|---|---|
| Loading | « Chargement de la proposition… » (`role="status"`), no areas | keep writing; close |
| Pending | header, « Actuel », « Proposé », actions | apply; abandon; open |
| Rereading | old content readable, actions disabled (`aria-disabled`) | read; open |
| Applying or abandoning | the clicked button shows « … », both disabled | wait |
| Applied | « Appliquée : la section « Vérité » est à jour. » (`role="status"`), « Actuel » shows the applied content, « Proposé » gone | open |
| Abandoned | « Proposition abandonnée. » (`role="status"`), no areas | keep writing |
| Stale (the section changed, seen on display or on clicking « Appliquer », which answers `section_modifiee`) | banner « La section a changé depuis la proposition. Demandez-en une nouvelle. » (`role="alert"`), « Actuel » current, « Appliquer » disabled. An applied proposal never becomes stale | abandon; open; ask for a new one |
| Error | on read: « Je n'ai pas pu afficher la proposition — réessayer » with « Réessayer »; on an action: « L'action n'a pas abouti. Réessayez. », the proposal stays pending | retry |
| Connection lost | the common banner, areas readable, both actions disabled; on return the proposal is reread, never an assumed state | read; open |
| Unknown address (abandoned elsewhere, deleted with its section, other account, GM removed) | « Cette proposition n'existe plus. » | keep writing |
| Applied elsewhere | rendered as applied; a racing action answers 409 `proposition_appliquee` and the block is reread | open |
| Long content | 100,000 characters: each area has a maximum height of 15 lines and scrolls (`tabindex="0"`); paragraphs preserved; long titles wrap | scroll |

The proposal lives in the database but the thread does not: after a reload, a universe change or « Nouvelle conversation » the block disappears from the thread and the proposal is unreachable until a new one for the same section replaces it. One pending proposal per section and per GM.

*Criterion.* Léa wrote the « Séance 3 » report and « Maître Aldric » says in « Vérité » « Il sert la Couronne ». Antor asks his assistant to update « Vérité » from the report: the thread shows « Mise à jour proposée » with « Actuel » and « Proposé » and the section has not changed; « Appliquer » writes it and the block says « Appliquée »; after another proposal and an edit by someone, « Appliquer » is disabled and the banner explains why; Léa, asking the same, receives no proposal.

## Data

One table, `propositions`:

| Column | Type | Constraint |
|---|---|---|
| `id` | integer | key |
| `univers_id` | → `univers` | non-null; refuses a proposal read under another universe |
| `demandeur_id` | → `comptes` | non-null; the only account that reads, applies or abandons it (AD-79) |
| `section_id` | → `sections` | non-null; cascade with the section |
| `cr_id` | → `fiches` | the `compte_rendu` sheet the proposal starts from; cascade (a report is deleted as a sheet, AD-119) |
| `contenu_propose` | text | non-empty, at most 100,000 characters (AD-106) |
| `version_origine` | integer | the `version` the section had when read (AD-59, AD-80) |
| `creee_le` | date | non-null |
| `appliquee_le` | date | null while pending |

Rules: one pending proposal per (requester, section) — a partial unique index on `appliquee_le IS NULL`; the new proposal replaces the old one in the same transaction. An applied proposal cannot be applied again or abandoned; abandoning deletes the row. It is read only by its requester, still a GM of the universe. `sections` gets no attribute: its `version` (AD-59) suffices. `etat` is computed at each read, never stored: `appliquee` first, then `perimee` if the section's `version` differs from `version_origine`, else `en_attente`.

## Invariants

- A proposal is read, applied and abandoned only by its requester, still a GM of the universe; anyone else gets `introuvable` (AD-79).
- `appliquerProposition` writes through `ecrireContenu` with `version_origine` in the same transaction as the mark; refusals `section_modifiee` and `proposition_appliquee` are `conflit` (AD-81). No other path writes a section from here (AD-48).
- Routes: `GET /api/univers/:id/propositions/:pid`, `POST …/appliquer`, `POST …/abandonner`.
