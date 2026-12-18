# AD-122 — An adventure is a sheet

Status: in force.

## Context

A campaign, a scenario and a one-shot kept in their own tables received no incoming link, no image, no relation and no tree. The import of a real campaign showed the cost: ten documents cited by thirty sheets, fourteen table handouts.

## Decision

1. Campaigns, scenarios and one-shots are rows of `fiches` with `type = aventure`, an adjustable type (`reglable`) of the product list, icon `flag`, labels « Aventure(s) », « Nouvelle aventure », « Aucune aventure ».
2. The sub-type is free text (B-52). The product proposes « Campagne » and « Scénario »; nothing depends on the exact string except the E-3 block « Campagnes en cours », which reads `sous_type = 'Campagne'` without case.
3. A scenario belongs to its campaign by `parent_id` (AD-115); a one-shot stands at the root. The tree is the default view of the type's list.
4. No rule of the sheets is bent for the type: audience by section (every adventure's sections are born closed, campaign included; the creation form may open « Présentation »), deletion, type change, search, links, relations, files, illustration.
5. A deactivated type behaves like any deactivated type: the bar entry is gone, creation is refused (E-8, `creer_fiche`, the import warns `type_desactive`), existing adventures stay readable and writable with their blocks and their status, the E-3 blocks are unchanged.

## Rejected options

- Keeping scenarios apart and giving them links, images, relations and a tree: every sheet function would exist twice, for ever.
- Two types « Campagne » and « Scénario »: a one-shot fits neither, and the tree needs no type to say « belongs to ».
- A type the GM cannot deactivate: nothing requires it, `reglable` keeps E-14 and E-15 uniform.

## Consequences

Replaces AD-29, retires AD-30 and AD-62. Binds the type list (AD-102), E-8, E-9, E-3, E-13, the import API, the assistant and the migration (AD-127).
