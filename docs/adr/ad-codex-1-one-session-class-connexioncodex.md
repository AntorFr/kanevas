# AD-codex-1 — One session class, `ConnexionCodex`

## Status

In force.

## Context

The instance admin connects the image engine from E-5, beside the assistant token. `codex login --device-auth` prints a fixed address and a one-time code (valid 15 minutes), waits for the user to type it on that page and **writes `auth.json` itself**: nothing is pasted back.

## Decision

`ConnexionCodex` (`src/services/images/connexion-codex.ts`) sits beside `ConnexionClaude`, decorated `app.connexionCodex` and closed at server shutdown. It is a second class, not a shared base: the flows differ (no code typed back, the process ends by itself, the program writes the credentials). One session at a time: starting replaces the previous one. It spawns `codex login --device-auth` with `shell: false`, `detached` (the group is killed on expiry, cancellation, replacement, shutdown), `stdin` ignored, `stdout` and `stderr` piped **only to be scanned**, and an environment of exactly `PATH`, `HOME` (a disposable directory) and `CODEX_HOME`: no `OIDC_*`, no token. `CODEX_HOME` exists with mode 0700 before the spawn. The program is `codex` from the `PATH`; with `KANEVAS_STUB=1` it is `scripts/faux-codex-login.mjs` (AD-codex-5).

## Consequences

The two connection classes are not unified.
