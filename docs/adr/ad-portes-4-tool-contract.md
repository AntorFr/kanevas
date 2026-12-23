# AD-portes-4 — Tool contract

## Status

In force.

## Context

The seven tools need one parameter and refusal shape.

## Decision

Names and meaning are those of AD-agentique-7. Each tool takes `id` where the route does, `version` for `modifier_element_agentique`, and for `importer_element` and `retirer_import_element` a `cible` = `{univers: <id or key>}` or `{systeme: <id>}` (exactly one) and, for the import, `visibilite` `tous` | `mj`. `ajouter_element_agentique` takes `sorte`, `nom`, `description`, `contenu` (a skill's body may carry a `SKILL.md` front matter), `outils` (agent) and `global`. Schemas are `z.strictObject`. A refusal returns `{ok:false, erreur, code}` with the interface's words and the `ErreurService.detail` as `code`; a success returns the element as `GET /elements/:id` does, with `actifDans`. No tool lists a token, a secret or a file path of the host.
