# AD-88 — The `GenerateurImage` port

## Status

In force.

## Context

The assistant and the battle map's « Génération » need images; the engine behind them is an instance matter.

## Decision

`src/services/images/` defines `generer(description, signal)`, which returns the bytes of **one** image and nothing else. Adapters: `bouchon` (stub: a fixed PNG; a description containing « échec » raises the generation error), `codex` (AD-90), `aucun`. `choisirAdaptateur()` picks `bouchon` with `KANEVAS_STUB=1`, otherwise `codex` if an executable `codex` is on the `PATH` and `$CODEX_HOME/auth.json` exists (existence only, never read; `CODEX_HOME` defaults to `/data/codex`), otherwise `aucun`. `CODEX_HOME` and the scratch root are read in `config/env.ts` only. The result must bear the signature of an image served inline (AD-66), otherwise it is an `ErreurGeneration` with a fixed message. One engine at a time in the process (`verrou.ts`), one instance.

## Rejected options

A paid image-generation API.

## Consequences

The choice is made at each read: connecting or disconnecting the engine changes what is offered with no restart (AD-codex-5).
