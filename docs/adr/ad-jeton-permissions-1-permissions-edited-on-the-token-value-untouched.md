# AD-jeton-permissions-1 — Permissions edited on the token, value untouched

Status: in force; refines AD-jeton-unique-1.

## Context

A script's need grows or shrinks; changing a permission must not mean a new secret.

## Decision

- `PATCH /api/compte/jetons/:jid` and `PATCH /api/instance/jetons/:jid` take `acces?` and, **together**, `contenu: boolean` and `outils: string[]` (the full set wanted, never a delta). `acces` absent keeps the accesses, the permissions absent keep the permissions, neither is `invalide`; one of `contenu` / `outils` without the other is `invalide`, `champ: permissions`.
- The rule is the creation's, one function: at least one permission, else `invalide`, `champ: permissions`; each tool offerable to the **owner** in a universe the token reaches after the edit, else `invalide`, `champ: outils`, except a tool the token already carries (kept even if no longer offerable, uncheckable).
- One transaction with the accesses. The value, name and expiry are never parameters of an edit; a body carrying them is ignored.
- A revoked or expired token is `conflit` / `jeton_revoque`; a foreign token is 404; the admin's edit sets « Modifié par l'admin », the owner's clears it.
- The guard reads `contenu` and `jetons_outils` at each request: a change applies from the next request; a batch already open keeps working until it closes.

## Rejected options

- A delta (`ajouter` / `retirer`): a replayed or concurrent request would give another result.
- A dedicated `…/permissions` route: two transactions for what the screen saves with one button.
- Blocking the edit of a token with an open batch.

## Consequences

See `docs/systemes/api/jetons.md`.
