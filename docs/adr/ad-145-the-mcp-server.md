# AD-145 — The MCP server

## Status

In force.

## Context

An outside agent works the lore with the account's rights. A second catalogue would drift from the assistant's.

## Decision

MCP over Streamable HTTP at `/mcp`, with `Authorization: Bearer kvs_…`. The catalogue is the assistant's (`catalogueDe`), served by a second door. Read tools: `lister_univers`, `chercher` (with an excerpt), `chercher_texte` (passages), `lire_fiche`, `lire_section`, `mentions`. Write tools, each taking the fingerprint read and offered only where the token writes: `creer_fiche`, `modifier_entete`, `ecrire_section`, `supprimer_section`, `relier`, `modifier_relation`, `retirer_relation`. `lire_historique` reads the history for a GM account. The universe is not a tool parameter: the door reads its key from the address, checks the token reaches it, then builds the catalogue for (account, universe) exactly as the assistant's door does. `chercher` and `chercher_texte` both call `listerFiches({recherche, extraits})`: there is still one search function (AD-63). Not offered outside the assistant: `generer_image`, `proposer_mise_a_jour`.

## Rejected options

A separate MCP catalogue (it would drift); writes through a batch of proposals (the tool reviews with the person first).

## Consequences

Details: AD-mcp-1 to AD-mcp-6.
