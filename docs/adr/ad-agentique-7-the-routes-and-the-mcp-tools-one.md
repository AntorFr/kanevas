# AD-agentique-7 — The routes and the MCP tools are one set

## Status

In force.

## Context

A gesture must not exist on one door only.

## Decision

Routes: `GET /elements` (list with `actifDans`), `GET /elements/:id`, `POST /elements`, `PATCH /elements/:id` (with `version`), `DELETE /elements/:id`, `PUT /elements/:id/imports/univers/:uid`, `PUT /elements/:id/imports/systemes/:sid` and the two `DELETE`s of the same. The MCP tools mirror them one for one: `lister_elements_agentiques`, `lire_element_agentique`, `ajouter_element_agentique`, `modifier_element_agentique`, `retirer_element_agentique`, `importer_element`, `retirer_import_element`. The import carries the audience: `visibilite` = `tous` | `mj`, mandatory; a second `PUT` on the same target changes it. The targets are parameters because the library is of the instance: the one stated exception to « universe closed over » (AD-27), valid for these administrator tools only. Refusals, one code each in `ErreurService.detail`: `element_livre`, `nom_pris` (conflit), `element_global`, `imports_existants` (conflit), `element_modifie` (conflit, version moved), `contenu_invalide` (invalide), `introuvable`. The import API's batch is not involved.

## Rejected options

One tool per kind (three times the same schema).
