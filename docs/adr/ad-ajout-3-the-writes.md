# AD-ajout-3 — The writes

## Status

In force.

## Context

The administrator's writes need optimistic concurrency and clear refusals.

## Decision

`POST` creates (`global` false by default; `global: true` only at creation or by `PATCH`). `PATCH` takes a mandatory `version` and any of `nom`, `description`, `contenu`, `outils`, `global`; it bumps `version`, `modifie_le` and `modifie_par` only if a field changes (a call that changes nothing answers 200 with the unchanged version); `sorte` never changes. `PATCH {global: true}` on an element with imports is `imports_existants`; `{global: false}` is allowed (the element is then active nowhere until imported). `DELETE` removes the element and its imports in one statement. Every id is the row id as a string; `livre:<cle>` answers `element_livre` before any other check; a name equal to a delivered one of the same kind is `nom_pris`. Codes: `introuvable` 404, `element_livre` 403, `nom_pris` / `imports_existants` / `element_modifie` / `element_global` 409, `contenu_invalide` and a bad `visibilite` 400; the code is in the body's `code`.
