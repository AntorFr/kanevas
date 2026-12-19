# AD-sons-mcp-1 — The sound tools: one file, tool by tool, the door's parameters

## Status

In force.

## Context

Concerns B-140, P-32 (3), P-36; refines AD-sons-8, AD-26, AD-27, AD-159.

Where it lives: `services/assistant/outils-sons.ts` (`outilsSons(db, compteId, universId, {porte, niveau, role})`, called by `catalogueDe` beside `outilsEcritureMcp`, never by name from a module), `services/assistant/types.ts` (`niveau` gains `'administrateur'`, one new event type `son_ecrit`, target `{type:'son'}`), `routes/mcp.ts` (the token's level read by `niveauEffectif`, `OUTILS_ECRITURE_MCP` and the admin list), `frontend/src/ecrans/assistant/blocs/registre.ts` (one line for `son_ecrit`, no new component: the text of `ecriture.tsx`), `docs/systemes/assistant.md`.

## Decision

**closing.** Account, universe and role are closed over; **the system is never a parameter** (the one attached to the universe of the door, as AD-159) and no tool takes a library id: `portee` is `univers` (default) or `globale` and only the read tools (`chercher_sons`, `lire_son`) take it. A sound is named by its **key**; a tool never takes a path of the host.

**catalogue by caller.** A player gets `chercher_sons`, `lire_son`, `lister_tags_sons` (invariant 1 of `docs/systemes/sons.md`: only what he reads, `Utilisé dans` for the sections he reads); a GM gets besides `deposer_son`, `remplacer_fichier_son`, `importer_son`, `modifier_son`, `retirer_son`, `placer_son` on the door and with a token of level `ecriture` or `administrateur` (a `lecture` token lists none, and calling one answers `lecture_seule`, AD-mcp-5); the six `systeme_*` twins only for a GM of the attached system whose token has a row in `jetons_systemes` of level `ecriture` (the assistant: the account alone), and they act on the system's library (`bibliotheque` part included); the three administration tools `modifier_tags_sons`, `lister_sons_a_purger`, `purger_sons` only on the MCP door, only when `niveauEffectif` is `administrateur` (so an account that stopped being the instance admin loses them at the next `tools/list` and at each call), never for the assistant. The assistant gets the non-admin tools (same objects, `portes: ['assistant','mcp']`).

**parameters.** `chercher_sons` takes the filters of B-127 (`mots`, `type`, `tags` as `{categorie: [valeurs]}`, `ecoute`, `curseur`; 20 per page, no total); `lire_son` `son`, `portee?`, `curseur?` (the « used in » page) and returns both parts, the measures, and `empreinte` (the common part's version); `deposer_son` `cle?`, `nom`, `type`, one of `adresse` or `base64`, `commun`, `bibliotheque`; `remplacer_fichier_son` `son`, one of `adresse` or `base64`, `globale?`, `empreinte`; `importer_son` `son` (the key seen in the global library or in the system's); `modifier_son` `son`, `empreinte`, `commun?`, `bibliotheque?`, `cle?`; `retirer_son` `son`, `sections_montrees?` (`son_utilise` otherwise); `placer_son` `fiche`, `sectionId`, `sons` (the section's **whole ordered list** of keys, as the API's route, so a replay changes nothing and answers `inchangee: true`; a key of the global library is imported on the way, an unknown key refuses all, nothing written) with the section's `empreinte` as every section write (AD-140); `lister_tags_sons` none; `modifier_tags_sons` `action` (`compter` | `ajouter` | `renommer` | `retirer`), `categorieId` or `valeurId` and, to change, `nom` (`ajouter`, `renommer`) or `compte` (`retirer`: the count `compter` gave, else `compte_change`); `lister_sons_a_purger` `curseur?`; `purger_sons` `ids` (1 to 100 identifiers named; an empty list, `tout`, `*` or a key is `invalide`). Every strict object refuses an extra field: `chemin`, `path`, `fichier` and `url_locale` are unknown fields, so a path of the host is `Paramètres invalides.` before any service.

**the file.** `base64` up to `fichiers_max_mo` once decoded (the schema refuses a longer string before decoding), `adresse` is an `https`/`http` address **fetched by the server**, which is the one outbound call of the tranche: resolved to public addresses only (loopback, private, link-local and metadata ranges refused, checked again at each of 3 redirects at most), 30 s, streamed and cut at `fichiers_max_mo` (`fichier_trop_lourd`), nothing of the response kept but the bytes; both go to the same service function as the screen's deposit, which sniffs the type (AD-66 style) and writes through `stockage.ts`.

**answers.** A write success returns `{ok:true, donnees:{son, …}, evenement}` (the `libelle` names the sound by its title, only what the caller reads); a refusal returns `{ok:false, erreur, code, champ?}` with the interface's words and **no event** (`son_existant` with the key, `son_modifie`, `son_utilise`, `cle_prise`, `fichier_trop_lourd`, `format_inconnu`, `type_invalide`, `section_systeme`, `bibliotheque_systeme`, `niveau_insuffisant`, `introuvable` byte for byte for an unknown or hidden sound); the history origin is `mcp` or `assistant` (AD-147).

## Rejected options

A path parameter (reads the disk of the host); a tool that plays a sound (the browser's); `purger_sons` with « all » or a filter (the list is read first, the ids are named); a separate `lire_son_systeme` (the system's sounds are read through `portee` and marked); one tool per part of a sound (`modifier_son` takes both, as the screen saves both); the admin tools in the assistant (a later choice, cheap to add).

## Consequences

Proof: the catalogue matrix by role and token level (a player, a `lecture`, an `ecriture`, an `administrateur`, one without a `jetons_systemes` row); the agent of a GM searches the global library, imports, places the sounds of each scene of a scenario and replays the placement with no duplicate; `purger_sons` erases the two named orphans and not the third; a call with a path, with « tout » or with no id is refused; the refused address of a private range.
