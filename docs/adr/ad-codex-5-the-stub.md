# AD-codex-5 — The stub and « Génération appears once connected »

## Status

In force.

## Context

The criterion « Génération appears once connected, disappears once disconnected » must be playable under the stub.

## Decision

`choisirAdaptateur` (AD-88) stays the one choice, decided at each read, so the availability of the battle map's « Génération » follows `auth.json` with no restart or cache. Under `KANEVAS_STUB=1` the adapter stays `bouchon` **unless** `KANEVAS_STUB_CODEX=connexion` is set: then `bouchon` is chosen only when `<CODEX_HOME>/auth.json` exists, `aucun` otherwise. The variable is read in `config/env.ts` only, refused outside the stub, and set by the tests of this feature only. `scripts/faux-codex-login.mjs` imitates the program: it prints `https://auth.openai.com/codex/device` and a fixed code (`BOUC-HON01`), waits 4 s, writes `{"stub":true}` to `$CODEX_HOME/auth.json` and exits 0; a service test passes its own program to cover failure (exit 1), silence (no address) and expiry.

## Consequences

Every other stub test and screen keeps its engine.
