# The MCP door (`/mcp`)

An external agent reads and writes a universe through a [Model Context Protocol](https://modelcontextprotocol.io)
server, with an API token (E-23). Decisions: AD-145 and `AD-mcp-1` to `AD-mcp-6` in `ARCHITECTURE.md`; stories B-96 to B-98 and B-107 to B-111.

## Address, transport, guard

- `POST /mcp` and `POST /mcp/:univers` (`:univers` is the universe **key**; its numeric id is accepted too, as everywhere). Streamable HTTP, stateless, JSON
  answers; `GET` and `DELETE` answer 405 (after the guard: 401 without a valid token). A client sends `Accept: application/json, text/event-stream`, else the SDK answers « Not Acceptable ». A request with an `Origin` header is refused 403; the body is capped at 1 MiB.
- `Authorization: Bearer kvs_…`. Unknown, revoked or expired token (or a tool-only token, one without the `contenu` permission, AD-jeton-unique-1): 401 `jeton_invalide`.
  A universe the token does not reach, or where the account has no role: 404, like an unknown one. The session cookie
  is ignored.
- Bare `/mcp` offers `lister_univers` only (plus the seven library tools below, for an administrator token): the universes the token reaches, with the address to configure
  (`/mcp/<key>`), 20 per page and a `curseur`. `/mcp/:univers` offers that universe's tools.
- The effective right is the lesser of the token's level and the account's current role: a player's `ecriture` token
  writes only what a player writes. The account, universe, role, level and token are never tool parameters.

## Tools

A sheet is cited by `fiche`: its key (`lieu:ormevane`, a former key too) or its numeric id. Lists and searches take
an optional `curseur` and return `curseur` (`null` on the last page); the list sits under the tool's own key: `univers` (`lister_univers`), `fiches` (`chercher`), `passages` (`chercher_texte`), `lignes` (`lire_historique`).

| Level | Tools |
|---|---|
| `lecture` and `ecriture` | `chercher`, `chercher_texte`, `lire_fiche`, `lire_section`, `mentions`; `lire_historique` for a GM account |
| `ecriture` only | `creer_fiche`, `modifier_entete`, `ecrire_section`, `supprimer_section`, `relier`, `modifier_relation`, `retirer_relation` |
| sounds (see the paragraph below) | `chercher_sons`, `lire_son`, `lister_tags_sons` at `lecture`; the six writers at `ecriture` (a GM); the six `systeme_*_son` with a system row; `modifier_tags_sons`, `lister_sons_a_purger`, `purger_sons` at `administrateur` |

Read parameters (`tools/list` gives them all): `chercher` and `chercher_texte` take `mots` and optionally `type`, `curseur`; `lire_fiche` and `mentions` take `fiche` (`mentions` also `curseur`); `lire_section` takes `fiche`, `sectionId`; `lire_historique` takes `fiche` (optional) and `curseur`.

A `lecture` token does not list the write tools; calling one by name answers `lecture_seule`.
The tools of a game-system module ride the same door (AD-outils-5): where the module is active and the universe's
system has it, `swn_lire_systeme` (read) and, with an `ecriture` token of a GM, the nine write tools of the system map
(`swn_placer_astre`, `swn_deplacer_astre`, `swn_completer_astre`, `swn_tracer_formation`, `swn_ancrer_systeme`,
`swn_placer_element`, `swn_completer_element`, `swn_masquer_systeme`, `swn_retirer`) — the same objects as the assistant's,
fed by `catalogueDe`; a player's token reads only (`swn_lire_systeme`). `swn_galaxie_trajet` stays the assistant's. The
module is active in every deployment (AD-modules-production-1).

The elements of the universe's game system (AD-159 of the `kanevas-systemes-jeu` table of `ARCHITECTURE.md`, « MCP door and assistant »: not the battle map's live stream): when the universe has an attached system and the token has a
level on it, `systeme_chercher`, `systeme_lire_fiche`, `systeme_lire_section` (any level of token, provided it has a row for the system: a token made with `systemes:[{id, niveau}]`, AD-155), and with an `ecriture` token of a GM of the system
`systeme_creer_fiche`, `systeme_modifier_entete`, `systeme_ecrire_section`, `systeme_supprimer_section`, `systeme_supprimer_fiche`; a GM of the
universe also gets `personnaliser_fiche` and `revenir_au_systeme` (customise an element for this universe, go back). The system is never a parameter: it is the universe's own.

The sounds (`kanevas-sons`, AD-sons-mcp-1; the same actions as the screens, B-140): `chercher_sons`, `lire_son`, `lister_tags_sons`
for any token; with an `ecriture` token of a GM `deposer_son`, `remplacer_fichier_son`, `importer_son`, `modifier_son`, `retirer_son`
and `placer_son` (the section's whole ordered list, so a replay changes nothing), and, for a GM of the attached system whose token has a
row in `jetons_systemes`, `systeme_deposer_son`, `systeme_remplacer_fichier_son`, `systeme_importer_son`, `systeme_modifier_son`,
`systeme_retirer_son`, `systeme_placer_son`. `portee` (`univers` or `globale`) belongs to the two read tools only; a sound is cited by its
key; the file is an `adresse` (http/https, fetched by the server, public addresses only) or `base64`, never a path of the host. A token of
level `administrateur` (the instance admin's account) also gets `modifier_tags_sons` (`compter` first), `lister_sons_a_purger` and
`purger_sons` (identifiers named, never « all »); the assistant has none of the three. The door reads the level at each request: an
`administrateur` token whose account is no longer the admin falls back to `ecriture` and loses the three at the next call. Called by name,
they answer `lecture_seule` to a `lecture` token and `niveau_insuffisant` to an `ecriture` one, before any service.

Parameters of the sound tools (every object is strict: an extra field such as `chemin` or `path` is `Paramètres invalides.`, nothing is read).
The system is never one, nor a library id. A sound is cited by `son`, its key.
- `chercher_sons` `mots?`, `type?` (`musique`, `fond`, `bruitage`), `tags?` (`{catégorie: [valeurs]}`), `ecoute?` (GM), `portee?` (`univers` by default, `globale`: the global library, GM), `curseur?`; 20 per page, `curseur: null` at the last.
- `lire_son` `son`, `portee?`, `curseur?` (page of « Used in »): both parts, measures and `empreinte`, the fingerprint of the common part.
- `lister_tags_sons`: the categories and their values with the count of sounds the caller reads.
- `modifier_tags_sons` (`administrateur`) `action`: `compter` (`categorieId` or `valeurId`; answers `sons`, and `valeurs` for a category), `ajouter` (`nom`; with `categorieId` a value, without a category), `renommer` (`categorieId` or `valeurId`, `nom`), `retirer` (`categorieId` or `valeurId`, `compte`: the count `compter` gave, else `compte_change`). A removal erases the tag, never a sound.
- `lister_sons_a_purger` (`administrateur`) `curseur?`: orphan sounds then unused files, 100 per page; each line has an `id` (`son:N`, `octets:N`).
- `purger_sons` (`administrateur`) `ids`: 1 to 100 identifiers from the list; an empty list, `tout`, `*` or any other key is `invalide` and erases nothing. Answers `effaces`, `absents`, `echecs`.
- `deposer_son` `nom`, `type`, one of `adresse` (http/https, fetched by the server: public addresses only, 3 redirects at most, 30 s, cut at the instance's file limit) or `base64` (refused before decoding when too long: `fichier_trop_lourd`), `cle?`, `commun?`, `bibliotheque?`.
- `remplacer_fichier_son` `son`, `adresse` or `base64`, `empreinte`, `globale?` (a sound of the global library that no library the GM sees holds).
- `importer_son` `son`, `visibilite?` (a sound seen in the global library; held already: `inchangee: true`).
- `modifier_son` `son`, `empreinte`, `commun?`, `bibliotheque?`, `cle?`. A stale `empreinte` answers `son_modifie` and writes nothing; a `bibliotheque` part for a sound of the system is refused `bibliotheque_systeme`, whole.
- `retirer_son` `son`, `sections_montrees?` (ids of the sections `son_utilise` named).
- `placer_son` `fiche`, `sectionId`, `sons` (the section's whole ordered list; replaying it answers `inchangee: true`), `empreinte?` (the section's).

An `administrateur` token also lists every `ecriture` tool. It is created from the instance admin's own session (`POST /connexion-bouchon` with `compte=admin` in the stub, then `POST /api/compte/jetons`), for « all my universes » and with no system row (`tous` and `niveauTous: "administrateur"`); in the stub the account is `admin`, and the token reaches `/mcp/les-cendres-de-vaelis`, not « Essai Kanka ». The admin status is a stamp set at each sign-in: once a session length has passed without one, the token falls back to `ecriture`. On the wire a refusal is a tool error (`isError`) with the code in brackets and in `structuredContent` (see Refusals): `{ok:false, erreur, code, champ?}` is the tool's own form before that.

A success returns an event `son_ecrit` naming the sound by its title; a refusal returns `{ok:false, erreur, code, champ?}` and no event. A `lecture` token lists none of the six writers and gets `lecture_seule` by name.

Parameters of the system tools (the system is never one, AD-mcp-sj-2): `systeme_chercher` `mots`, `type?`, `curseur?`; `systeme_lire_fiche` `fiche`;
`systeme_lire_section` `fiche`, `sectionId`; `systeme_creer_fiche` `type`, `titre`, `sousType?`; `systeme_modifier_entete` `fiche`, `empreinte` and any of `titre`, `sousType`, `alias`, `etiquettes`;
`systeme_ecrire_section` `fiche`, `sectionId`, `contenu`, `empreinte`; `systeme_supprimer_section` `fiche`, `sectionId`, `empreinte`; `systeme_supprimer_fiche` `fiche`, `empreinte`;
`personnaliser_fiche` and `revenir_au_systeme` `fiche`. A token with no row for the universe's system lists none of the eight `systeme_*` tools and, called by name, answers `introuvable`; a `lecture`
token lists the three readers and answers `lecture_seule` to a `systeme_*` writer called by name; so does a token with a row on the system, even `ecriture`, whose account is not a GM of the system (the message is the same: « Ce jeton est en lecture seule. »). `personnaliser_fiche` and `revenir_au_systeme` belong to the universe's own list (GM of the universe, `ecriture` universe token): they need no row in `jetons_systemes`. Rights are read again at each request: a token whose account stopped being a GM of the system lists the readers only.

### The agentic library (administrator token)

On bare `/mcp` only — never on `/mcp/:univers`, never in the assistant — a token of level `administrateur` whose account is
still an administrator (AD-portes-1) lists seven more tools; any other token (an `ecriture` one included, or one whose account
stopped being an administrator) lists none, and called by name they answer « Introuvable. » like an unregistered tool.

| Tool | Parameters |
|---|---|
| `lister_elements_agentiques` | `sorte?` (`instruction`, `skill`, `agent`), `curseur?` |
| `lire_element_agentique` | `id` |
| `ajouter_element_agentique` | `sorte`, `nom?`, `description?`, `contenu`, `outils?` (agent only), `global?` |
| `modifier_element_agentique` | `id`, `version`, any of `nom`, `description`, `contenu`, `outils`, `global` |
| `retirer_element_agentique` | `id` |
| `importer_element` | `id`, `cible` (`{univers}` or `{systeme}`), `visibilite` (`tous` or `mj`) |
| `retirer_import_element` | `id`, `cible` |

A delivered element answers `element_livre` to a change or a withdrawal; the other refusals are `nom_pris`, `element_global`,
`imports_existants`, `element_modifie` (read the element again), `contenu_invalide` and `introuvable`. The same actions are
on `/api/v1/instance/agentique/elements…` for the same token (403 `niveau_insuffisant` for any other level).
`nom` is required for an instruction or an agent; a skill whose `contenu` starts with a `SKILL.md` front matter (`---`, `name:`,
`description:`, `---`) takes its name and description from it.

In stub mode (`KANEVAS_STUB=1`), `JETON_BOUCHON_ADMIN` (`kvs_bouchon_admin_Tn5Wq8RcZ2mLx7Vb4HsJd9KpYf3Ga6Ue`, account `admin`)
opens both: `curl -H "Authorization: Bearer <token>" http://localhost:3055/api/v1/instance/agentique/elements`, and the tools on
bare `/mcp` (not `/mcp/:univers`). Its account's administrator stamp ages out like a session (`SESSION_MAX_AGE_S`): on a stub
left running for long, sign in as `admin` at `/connexion-bouchon` to renew it, or the token lists no tool.

Not offered on this door: `generer_image`, `proposer_mise_a_jour`, `modifier_section`, `ajouter_a_section`.

## Fingerprints (precondition of a write)

A write is made **under the precondition of what the agent read** (AD-140). The reads return the fingerprints:

- `lire_fiche`: `empreinteEnTete` (the header), `empreinte` (the whole sheet), `empreinte` on each section and on each
  relation it lists (`relations[].id` is the id to pass to the relation tools).
- `lire_section`: `empreinte` of the section.

| Tool | `empreinte` required | Parameters besides `fiche` |
|---|---|---|
| `creer_fiche` | none | `type`, `titre`, `sousType?`, `parent?`; answers the readable key `fiche` and both fingerprints |
| `modifier_entete` | the header's | any of `titre`, `sousType`, `parent` (key or `null`), `alias`, `etiquettes` (whole lists), `statut`, `disparu`, `pj` |
| `ecrire_section` | the section's | `sectionId`, `contenu` |
| `supprimer_section` | the section's | `sectionId` |
| `relier` | none (idempotent) | `sectionId`, `cible`, `nature?`, `qualificatif?`; repeated as is, it answers the existing relation (`inchangee: true`) |
| `modifier_relation` | the relation's | `relation` (id), `nature?`, `qualificatif?` |
| `retirer_relation` | the relation's | `relation` (id) |

The header fingerprint does not move when a section changes, and conversely: `modifier_entete` succeeds with the
header's fingerprint even if a section moved. A write answers the new fingerprints so the agent can chain writes.

## Refusals

A refusal is a tool error (`isError`) whose text carries the interface's words and, in brackets, the code
(and the field): `… [section_modifiee]`, `… [invalide, champ : empreinte]`; the same code and field ride in
`structuredContent`.

| Code | When |
|---|---|
| `section_modifiee` | the fingerprint read is no longer the current one (section, header or relation): nothing is written; the text says « Relisez » — read again, then retry |
| `invalide`, `champ: empreinte` | the fingerprint is missing or not a fingerprint (all five tools that require one) |
| `section_geree` | the section is managed by a tool; only that tool writes it |
| `lecture_seule` | a write tool called with a `lecture` token |
| `niveau_insuffisant` | an administrator's sound tool called by name with an `ecriture` token |
| `introuvable` | unknown or unreadable object, same words for both |
| refusal of a service | « Vous ne pouvez pas modifier cette section. », GM-only tools for a player, `relation_existante`, `nature_incompatible`, `limite_relations`… |

A successful write also returns an `evenement` (`type`, `libelle`, `cible`), as the assistant's tools do (AD-76).

## History

Every write of the door is recorded in the history (E-24) with origin `mcp`, the account, and the **token** (its id and
name), set by the door around the call — a tool never sets it. `lire_historique` (GM account, any level) reads it.

## Try it in stub mode

On a fresh database (`npm ci && npm run build:wasm && npm run build`, then `KANEVAS_STUB=1 npm start`; the Docker block of the README serves no `/mcp` without that build), the stub token `kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue`
(`JETON_BOUCHON`) reaches « Essai Kanka »; `PORT` is the one you started on (3001 by default):

```bash
curl -s -X POST http://localhost:3001/mcp \
  -H 'Authorization: Bearer kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue' \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"lister_univers","arguments":{}}}'
```

It answers each universe with its `adresse` (`/mcp/<key>`); post `tools/list` there for the tools and their parameters.

### The map tools, by hand (stub server)

`JETON_BOUCHON` reaches « Essai Kanka » only, which has no game system: its `/mcp/essai-kanka` lists no `swn_*` tool. The universe
that has them is « Éneria d'essai » (`/mcp/eneria-d-essai`), so mint a token for it with the stub session (account `antor`, GM):

```bash
curl -s -c jar -o /dev/null -X POST http://localhost:3001/connexion-bouchon -d compte=antor
TOKEN=$(curl -s -b jar -X POST http://localhost:3001/api/compte/jetons -H 'Content-Type: application/json' \
  -d '{"nom":"Agent","dureeJours":30,"acces":{"tous":true,"niveauTous":"ecriture"}}' | jq -r .valeur)
mcp() { curl -s -X POST http://localhost:3001/mcp/eneria-d-essai -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d "$1"; }
mcp '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
mcp '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"swn_lire_systeme","arguments":{"q":0,"r":0}}}'
```

The first lists the ten `swn_*` tools. Read a drawn system (`etat: "tire"`) with `swn_lire_systeme`, then complete a body with
`swn_completer_astre` (`cle`, `version_lue`, `version_systeme` as read, `nom`, `aspect`, `lien`): the first write anchors the system;
reload E-23 as the GM to see the body named, linked and « Défini ». The automated proof is `src/routes/mcp-swn.test.ts`.

### The system's elements, by hand (stub server)

The map-tools token above has no row for the system, so it lists none of the `systeme_*` tools (only `personnaliser_fiche` and
`revenir_au_systeme`). Give the token a row when creating it: add `"systemes":[{"id":3,"niveau":"lecture"}]` next to `acces` in the body
(3 is « Système d'essai », the one attached to « Éneria d'essai »; an id the account does not read answers `invalide`). The same
`tools/list` then adds `systeme_chercher`, `systeme_lire_fiche` and `systeme_lire_section`. In the stub seed `antor` is a GM of the universes
but **not** of the system, so the five `systeme_*` writers do not appear whatever the level: they are proved by
`src/routes/mcp-systeme-ecritures-revue.test.ts`, with an account that is a GM of the system.
