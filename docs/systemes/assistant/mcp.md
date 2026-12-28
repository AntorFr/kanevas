# Assistant — the MCP door (`/mcp`)

An external agent reads and writes a universe through a [Model Context Protocol](https://modelcontextprotocol.io) server, with an API token (E-23). The catalogue is the assistant's, served by a second door (AD-145, AD-mcp-2). Parent page: [assistant](../assistant.md).

## Needs

- **B-97** — An agent reaches Kanevas through an MCP server (`/mcp`) with an API token: it lists the universes of the token, searches, reads a sheet or a section, lists the sheets that mention one, reads the history where its account is GM, and — with « lecture + écriture » — creates a sheet and writes through the targeted writes, each with its precondition, directly. The tools are the assistant's (one catalogue); image generation is not offered. (P-24)
- **B-98** — A text search returns passages: for each match, the sheet, the section and an excerpt around the words, paginated; a reader never matches a word that sits only in a GM block they cannot read. (P-24)

## Journey P-24 — Work the lore with an agent (Monsieur, with his agent, a session on the Mac)

1. At the start the agent exports the universe into its local copy, then downloads the images whose fingerprint changed; during the session it checks the list « changed since » the export.
2. Monsieur asks for a coherence review of Sevrak: the agent searches the passages through the MCP, reads the sheets that mention `personnage:sevrak`, and shows the contradictions.
3. They decide together; once Monsieur says go, the agent writes each change through the MCP with the fingerprints it read. A write refused because the sheet moved: the agent reads it again and asks Monsieur.
4. The agent creates « Les Veilleurs », a faction: Kanevas gives it `faction:les-veilleurs`, which the agent writes into its data; Monsieur opens `/univers/eneria/lieu/ormevane` to read what it wrote.

## Address, transport, guard

- `POST /mcp` and `POST /mcp/:univers` (the universe key, its numeric id accepted too). Streamable HTTP, stateless, JSON answers; `GET` and `DELETE` answer 405 after the guard (401 without a valid token). A client sends `Accept: application/json, text/event-stream`. A request with an `Origin` header is refused 403; the body is capped at 1 MiB (AD-mcp-1).
- `Authorization: Bearer kvs_…`. An unknown, revoked or expired token, or one without the `contenu` permission: 401 `jeton_invalide`. A universe the token does not reach, or where the account has no role: 404, like an unknown one. The session cookie is ignored.
- Bare `/mcp` offers `lister_univers` (the universes the token reaches, with the address to configure `/mcp/<key>`, 20 per page and a `curseur`) and, for an administrator token, the seven library tools below. `/mcp/:univers` offers that universe's tools.
- The effective right is the lesser of the token's level and the account's current role: a player's `ecriture` token writes only what a player writes. Account, universe, role, level and token are never tool parameters.

## Tools

A sheet is cited by `fiche`: its key (`lieu:ormevane`, a former key too) or its numeric id. Lists and searches take an optional `curseur` and return `curseur` (`null` on the last page) with the list under the tool's own key: `univers`, `fiches`, `passages`, `lignes` (AD-mcp-3).

| Level | Tools |
|---|---|
| `lecture` and `ecriture` | `chercher`, `chercher_texte`, `lire_fiche`, `lire_section`, `mentions`; `lire_historique` for a GM account |
| `ecriture` only | `creer_fiche`, `modifier_entete`, `ecrire_section`, `supprimer_section`, `relier`, `modifier_relation`, `retirer_relation` |
| sounds | `chercher_sons`, `lire_son`, `lister_tags_sons` at `lecture`; six writers at `ecriture` (a GM); six `systeme_*_son` with a system row; `modifier_tags_sons`, `lister_sons_a_purger`, `purger_sons` at `administrateur` |

Read parameters: `chercher` and `chercher_texte` take `mots` and optionally `type`, `curseur`; `lire_fiche` and `mentions` take `fiche` (`mentions` also `curseur`); `lire_section` takes `fiche`, `sectionId`; `lire_historique` takes `fiche` (optional) and `curseur`. A `lecture` token does not list the write tools; calling one by name answers `lecture_seule`. Search excerpts are cut from the text the account already reads and never leave a section it cannot read (AD-mcp-4).

The tools of a game-system module ride the same door where the module is active and the universe's system has it: `swn_lire_systeme` (read) and, with an `ecriture` token of a GM, the nine write tools of the system map (`swn_placer_astre`, `swn_deplacer_astre`, `swn_completer_astre`, `swn_tracer_formation`, `swn_ancrer_systeme`, `swn_placer_element`, `swn_completer_element`, `swn_masquer_systeme`, `swn_retirer`); a player's token reads only. `swn_galaxie_trajet` stays the assistant's.

Where `swn/seance` is active, a GM also has `swn_profil_*` and `swn_vaisseau_combat_*`: `lister`, `lire` (and `swn_profil_forme`, the JSON schema of a profile) for any token; `poser`, `masquer`, `retirer` with an `ecriture` one. A player has none. Where `table/seance` is active, a GM has the ten `seance_*` tools of the preparation ([seance](../outils/seance.md)): five reads for any token, the writes with an `ecriture` one; none plays.

**The universe's game-system elements.** When the universe has an attached system and the token has a level on it: `systeme_chercher`, `systeme_lire_fiche`, `systeme_lire_section` for any token with a row for the system (a token made with `systemes:[{id, niveau}]`); with an `ecriture` token of a GM of the system `systeme_creer_fiche`, `systeme_modifier_entete`, `systeme_ecrire_section`, `systeme_supprimer_section`, `systeme_supprimer_fiche`; a GM of the universe also gets `personnaliser_fiche` and `revenir_au_systeme`, which need no row in `jetons_systemes`. The system is never a parameter. A token with no row lists none of the `systeme_*` tools and by name gets `introuvable`; a `lecture` token, or an account that is not a GM of the system, gets `lecture_seule` on a writer. Parameters: `systeme_chercher` `mots`, `type?`, `curseur?`; `systeme_lire_fiche` `fiche`; `systeme_lire_section` `fiche`, `sectionId`; `systeme_creer_fiche` `type`, `titre`, `sousType?`; `systeme_modifier_entete` `fiche`, `empreinte` and any of `titre`, `sousType`, `alias`, `etiquettes`; `systeme_ecrire_section` `fiche`, `sectionId`, `contenu`, `empreinte`; `systeme_supprimer_section` `fiche`, `sectionId`, `empreinte`; `systeme_supprimer_fiche` `fiche`, `empreinte`; `personnaliser_fiche` and `revenir_au_systeme` `fiche`. Rights are read at each request.

**The sounds.** `chercher_sons`, `lire_son`, `lister_tags_sons` for any token; with an `ecriture` token of a GM `deposer_son`, `remplacer_fichier_son`, `importer_son`, `modifier_son`, `retirer_son` and `placer_son`; for a GM of the attached system whose token has a row in `jetons_systemes`, the six `systeme_*_son`. A token of level `administrateur` also gets `modifier_tags_sons` (`compter` first), `lister_sons_a_purger` and `purger_sons` (identifiers named, never « all »); the assistant has none of the three. The level is read at each request: an `administrateur` token whose account has stopped being the admin falls back to `ecriture`. Called by name they answer `lecture_seule` to a `lecture` token and `niveau_insuffisant` to an `ecriture` one. Every object is strict: an extra field such as `chemin` is `Paramètres invalides.`. A sound is cited by `son`, its key. Parameters:

- `chercher_sons` `mots?`, `type?` (`musique`, `fond`, `bruitage`), `tags?` (`{catégorie: [valeurs]}`), `ecoute?` (GM), `portee?` (`univers` by default, `globale` for a GM), `curseur?`; 20 per page.
- `lire_son` `son`, `portee?`, `curseur?`: both parts, measures and `empreinte`.
- `lister_tags_sons`: the categories and values with the count of sounds the caller reads.
- `modifier_tags_sons` (`administrateur`) `action`: `compter` (`categorieId` or `valeurId`), `ajouter` (`nom`, with `categorieId` a value), `renommer`, `retirer` (with `compte`, the count `compter` gave, else `compte_change`). A removal erases the tag, never a sound.
- `lister_sons_a_purger` (`administrateur`) `curseur?`: orphan sounds then unused files, 100 per page, each with an `id` (`son:N`, `octets:N`).
- `purger_sons` (`administrateur`) `ids`: 1 to 100 identifiers from the list; an empty list, `tout`, `*` or any other key is `invalide` and erases nothing. Answers `effaces`, `absents`, `echecs`.
- `deposer_son` `nom`, `type`, one of `adresse` (http or https, fetched by the server, public addresses only, 3 redirects at most, 30 seconds, cut at the instance's file limit) or `base64` (refused before decoding when too long: `fichier_trop_lourd`), `cle?`, `commun?`, `bibliotheque?`.
- `remplacer_fichier_son` `son`, `adresse` or `base64`, `empreinte`, `globale?`.
- `importer_son` `son`, `visibilite?`; a sound already held answers `inchangee: true`.
- `modifier_son` `son`, `empreinte`, `commun?`, `bibliotheque?`, `cle?`; a stale `empreinte` answers `son_modifie` and writes nothing; a `bibliotheque` part for a sound of the system is `bibliotheque_systeme`, whole.
- `retirer_son` `son`, `sections_montrees?`.
- `placer_son` `fiche`, `sectionId`, `sons` (the section's whole ordered list; replaying it answers `inchangee: true`), `empreinte?`.

A success returns an event `son_ecrit` naming the sound; a refusal returns `{ok:false, erreur, code, champ?}` and no event.

An `administrateur` token also lists every `ecriture` tool. It is created from the instance admin's own session for « all my universes » with no system row (`niveauTous: "administrateur"`). The admin status is a stamp set at each sign-in; once a session length has passed without one, the token falls back to `ecriture`.

Not offered on this door: `generer_image`, `proposer_mise_a_jour`, `modifier_section`, `ajouter_a_section` (AD-mcp-2).

### The agentic library (administrator token)

On bare `/mcp` only — never on `/mcp/:univers`, never in the assistant — a token of level `administrateur` whose account is still an administrator lists seven more tools (AD-portes-1); any other token lists none, and by name they answer « Introuvable. » like an unregistered tool. They are specified on the [agentique](agentique.md) page.

## Fingerprints (precondition of a write)

A write is made under the precondition of what the agent read (AD-140, AD-mcp-5). The reads return the fingerprints:

- `lire_fiche`: `empreinteEnTete` (the header), `empreinte` (the whole sheet), and `empreinte` on each section and each relation it lists (`relations[].id` is the id to pass to the relation tools).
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

The header fingerprint does not move when a section changes, and conversely. A write answers the new fingerprints so the agent can chain writes.

## Refusals

A refusal is a tool error (`isError`) whose text carries the interface's words and, in brackets, the code and field (`… [section_modifiee]`, `… [invalide, champ : empreinte]`); the same ride in `structuredContent`.

| Code | When |
|---|---|
| `section_modifiee` | the fingerprint read is not the current one: nothing is written; the text says « Relisez » |
| `invalide`, `champ: empreinte` | the fingerprint is missing or malformed |
| `section_geree` | the section is managed by a tool; only that tool writes it |
| `lecture_seule` | a write tool called with a `lecture` token |
| `niveau_insuffisant` | an administrator's sound tool called by name with an `ecriture` token |
| `introuvable` | unknown or unreadable object, same words for both |
| a service refusal | « Vous ne pouvez pas modifier cette section. », GM-only tools for a player, `relation_existante`, `nature_incompatible`, `limite_relations`… |

A successful write also returns an `evenement` (`type`, `libelle`, `cible`) as the assistant's tools do (AD-76).

## History

Every write of the door is recorded in the history (E-24) with origin `mcp`, the account and the token (id and name), set by the door around the call, never by a tool. `lire_historique` (a GM account, any level) reads it (AD-mcp-6).

## Try it in stub mode

After `npm ci && npm run build:wasm && npm run build`, start `KANEVAS_STUB=1 npm start`. The stub token `kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue` (`JETON_BOUCHON`) reaches « Essai Kanka »:

```bash
curl -s -X POST http://localhost:3001/mcp \
  -H 'Authorization: Bearer kvs_bouchon_essai_Hq7Zr2LmX9cVt4Wd8KpNb3YsJf6Ga0Ue' \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"lister_univers","arguments":{}}}'
```

It answers each universe with its `adresse` (`/mcp/<key>`); post `tools/list` there for the tools.

**The map tools.** « Essai Kanka » has no game system, so `/mcp/essai-kanka` lists no `swn_*` tool. « Éneria d'essai » (`/mcp/eneria-d-essai`) has them; mint a token for it with the stub session (account `antor`, GM):

```bash
curl -s -c jar -o /dev/null -X POST http://localhost:3001/connexion-bouchon -d compte=antor
TOKEN=$(curl -s -b jar -X POST http://localhost:3001/api/compte/jetons -H 'Content-Type: application/json' \
  -d '{"nom":"Agent","dureeJours":30,"acces":{"tous":true,"niveauTous":"ecriture"}}' | jq -r .valeur)
mcp() { curl -s -X POST http://localhost:3001/mcp/eneria-d-essai -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' -d "$1"; }
mcp '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
mcp '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"swn_lire_systeme","arguments":{"q":0,"r":0}}}'
```

The first lists the ten `swn_*` tools. Read a drawn system (`etat: "tire"`) with `swn_lire_systeme`, then complete a body with `swn_completer_astre` (`cle`, `version_lue`, `version_systeme` as read, `nom`, `aspect`, `lien`): the first write anchors the system. The automated proof is `src/routes/mcp-swn.test.ts`.

**The system's elements.** The token above has no row for the system. Add `"systemes":[{"id":3,"niveau":"lecture"}]` next to `acces` when creating it (3 is « Système d'essai », attached to « Éneria d'essai »); `tools/list` then adds `systeme_chercher`, `systeme_lire_fiche` and `systeme_lire_section`. In the stub seed `antor` is a GM of the universes but not of the system, so the `systeme_*` writers do not appear whatever the level; they are proved by `src/routes/mcp-systeme-ecritures-revue.test.ts`.

## Invariants

- The door adds no right: a call runs the same services under the same guards as a session. A leaked token reads as its account (AD-144).
- The catalogue is one (`catalogueDe`); each tool declares its doors, and a door picks its own definition when both offer a name.
- One search function serves `chercher`, `chercher_texte` and the sheet lists: `listerFiches({recherche, extraits})`.
- Stateless: nothing is kept between requests; the answers never carry the token.
- Not built: OAuth and claude.ai connectors, proposal batches, grouped writes.
