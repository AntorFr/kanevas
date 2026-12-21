# AD-89 — The `generer_image` tool

## Status

In force.

## Context

A GM asks the assistant for a portrait of a section; the image must be generated and attached in one action.

## Decision

The tool is in the **GM** catalogue only (a GM in player mode keeps it) and absent if the adapter is `aucun`. Parameters: the section id and a description of at most 500 characters; account, universe and role are never parameters. The executor, in order: (1) refuses if the account cannot write the section, **before** generation; (2) refuses a description over 500 characters (« La description est limitée à 500 caractères. ») and a second image in the same request (« Une seule image par demande. »); (3) generates; (4) attaches through `ajouterFichier`, joined to the section and named `image-<date>-<heure>.png`, its visibility deduced from the section; the function rechecks permission, the 100-file limit and the section's state at write time; (5) returns the `image_attachee` event `{libelle, cible: {type: 'fiche', ficheId, sectionId, fichierId, description}}`. Any failure returns an error result, **no event** and no file. If the request is abandoned, the engine is stopped and nothing is attached. Under the assistant stub, the rule « fais un portrait pour « S » d'« F » » is registered before the « échec » rule, so a portrait request containing « échec » fails in the engine and says so.

## Consequences

A player never has the tool. The request lasts at most the engine's deadline on top of the assistant's (AD-90).
