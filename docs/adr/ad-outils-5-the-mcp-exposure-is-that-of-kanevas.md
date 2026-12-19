# AD-outils-5 — The MCP exposure is that of `kanevas-synchro`, and the proof is made through it

## Status

In force.

## Context

Binds: AD-146, AD-144, B-94, P-24.

Prevents: a second transport, a tool visible to the assistant and not to the agent.

## Decision

this slice registers nothing in the MCP server: `catalogueDe` feeds both doors (« two doors, one code », `-mcp`). A module's tools were the assistant's alone (`Outil.portes` absent); `catalogueDe` now passes `porte` and `niveau` in the `ContexteOutil`, and `outilsAssistant` of `swn` declares `portes: ['assistant', 'mcp']` on its ten tools: on the MCP door `swn_lire_systeme` for every token, the nine write tools only for an `ecriture` token (the role is lu from `membres`: a creator demoted since keeps a token that lists `swn_lire_systeme` only and whose `swn_*` writes answer « Introuvable. », AD-144: the token follows the account's current role; `jeton_invalide` is a revoked or expired token). `swn_galaxie_trajet` stays the assistant's. The proof is a test that connects a real MCP client to the real server (as `-mcp`'s own test does), with a token of a GM, then with a token whose creator was demoted (it lists `swn_lire_systeme` only), a revoked one (`jeton_invalide`), and the command run by hand against the real server is written in the task. The module is active only under `KANEVAS_STUB=1` or `NODE_ENV=test` (`modulesActifs()`; its activation for production belongs to the outils epic, not to this slice): the automated test runs in that mode, and the hand command names it too (server started with `KANEVAS_STUB=1`, token `JETON_BOUCHON` of `bouchon/depart.ts`; `JETON_BOUCHON` reaches « Essai Kanka », which has no galaxy: for the hand command mint an `ecriture` token on « Éneria d'essai », see `docs/systemes/assistant.md`).

## Rejected options

a dedicated `/mcp/swn` endpoint; tools that take `universId`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
