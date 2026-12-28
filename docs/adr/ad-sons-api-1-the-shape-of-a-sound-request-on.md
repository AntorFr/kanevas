# AD-sons-api-1 — The shape of a sound request on the token door

## Status

In force.

## Context

Where it lives: `routes/import-sons.ts` (one registration of the sound routes, given a space: the universe's under `/api/v1/univers/:id` and the `/api/import/v1` alias, the system's under `/api/v1/systemes/:sid` only, never the alias; `config.portee: 'contenu'`), `routes/import-sons-globale.ts` (the global library), `routes/import.ts` (registers both), `routes/sons.ts` (the session twins; its filter parsers and `servirFichier` are the token door's too), `services/sons-api.ts` (fingerprint, deposit replay, listing), `services/sons.ts`, `services/lots.ts` (`sons` counter).

## Decision

**the body.** `PUT /sons/:cle` and `PUT /sons/:cle/fichier` take **either** the raw bytes of the file as the body (any `Content-Type` but a form; the file's format is sniffed from the bytes, AD-66, never trusted, whereas the sound's `type` — `musique`, `fond`, `bruitage` — is never deduced and goes in `commun`; the name and parts then travel in the query: `nom`, `commun` and `bibliotheque` as JSON strings), **or** `multipart/form-data` with a `fichier` part and the optional JSON parts `commun` and `bibliotheque`; a `PUT /sons/:cle` with a JSON body and no file only edits the parts of a sound that already exists (`introuvable` for an unknown key, never a deposit without bytes). The size limit is the single `fichiers_max_mo` (B-135): 413 `fichier_trop_lourd` before the file is read whole.

**replay.** The same deposit twice answers `{id, etat: inchangee}` (`creee`, `mise_a_jour`, `inchangee`, as `PUT /fichiers/:cle`), the digest of the bytes and both parts being compared; a deposit whose bytes already live in the library under another key answers 409 `son_existant` with that key (invariant 6 of `docs/systemes/sons.md`, shown only if visible to the account), **never silently the other sound**.

**the precondition.** `If-Match: "<empreinte>"` on `PATCH` and `PUT …/fichier`, the fingerprint being the one the `GET` of the sound returns for the **common part** (its `version`, AD-140's form); stale → **412** `son_modifie`, nothing written; a `PATCH` body `commun.version` and an `If-Match` that disagree are refused `invalide`; without either, a `PATCH` of the common part is refused `invalide` (`champ: version`), a script never overwrites blind.

**placing.** `PUT /fiches/:fid/sections/:scid/sons` (the section parameter is `:scid` on the token door: the guard reads `:sid` as a system id) takes the whole ordered list (`[{cle, …}]`, AD-sons-7) and answers the list as stored; a sound seen only in the global library is imported in the same transaction (AD-sons-7), an unknown or unseen key refuses the **whole** request `introuvable` with the first such key, nothing written.

**the batch.** With `?lot=` every sound write counts under `sons` in the report (`creee`, `mise_a_jour`, `inchangee`, `refusee` with key and code), through `noterDansLot`; without it a refusal leaves no trace; a closed batch answers 409 `lot_clos`.

**the reads.** `GET /sons` returns the filters of B-127 as query parameters, those of the session list (`q` or `texte`, `type`, `etiquette` (or `tag`) repeated as `Catégorie:Valeur`, `propre`, `ecoute`, `dureeMin` / `dureeMax`, `depuis`), the cursor `apres` (a key) and `suivante` (the key to pass next, `null` at the end), 50 per page, never a total of hidden sounds; `« Utilisé dans »` is paged by 50 in `GET /sons/:cle` and gives only sections the reader reads.

## Rejected options

Base64 in a JSON body for the REST door (inflates the file by a third; the MCP door alone takes base64, AD-sons-8); a path of the host; a second fingerprint for the library part (it has no concurrent writer worth a precondition: last write wins, as B-110 says for a flag).

## Consequences

Proof: replay of a deposit gives `inchangee`; a stale `If-Match` gives 412 and writes nothing; a multipart deposit and a raw-body deposit of the same bytes give the same sound.
