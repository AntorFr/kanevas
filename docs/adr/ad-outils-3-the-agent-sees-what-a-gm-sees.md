# AD-outils-3 — The agent sees what a GM sees, and nothing else; a hidden thing is the same silence as an absent one

## Status

In force.

## Context

Binds: AD-150, AD-masquer-1, AD-elements-1, AD-103.

Prevents: an agent leaking a secret into a model's context.

## Decision

the token of the MCP carries an account that is still a GM of the universe (a creator no longer GM keeps a token that falls to what his account can do, AD-144 and AD-jetons-1: `swn_lire_systeme` alone, a write answers « Introuvable. »; `jeton_invalide` stays that of an unknown, revoked or expired token); the tools read through `lireInterieur` / `systemeLisible` / `elementLisible`, never state the condition again; a GM reads hidden elements and hidden systems (it is his map) and the tool says so (`secret: true` on the element, `masque: true` on the system, GM keys only), so the agent of the MCP, whose token always carries a GM, **receives them marked** and no MCP case can prove the Player's silence; that guard is proved through `catalogueDe` of a Player (`-lecture`); a Player's catalogue, which has `swn_lire_systeme` alone, receives neither (the read function drops them). `swn_masquer_systeme` and the `secret` of `swn_completer_element` go through `reserverElement` and the anchoring write of `-masquer`; there is no tool to hide a body (AD-150: everything the draw produces is visible) and a schema that names one is refused by `strictObject`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
