# AD-90 — The `codex` adapter

## Status

In force.

## Context

Codex stores the images it generates under `$CODEX_HOME` and does not always print their path.

## Decision

The adapter runs `codex exec --sandbox danger-full-access` in a disposable directory `/data/tmp/images/<uuid>`, with `CODEX_HOME` on the volume; the instruction requests an image and only its generation. It **lists `$CODEX_HOME/generated_images/` before and after** (one engine at a time, AD-88) and takes the new file; no new file is a failure. It deletes the file it read and the disposable directory. The child runs with `stdio: 'ignore'` and nothing of it is logged, since engine output may quote `auth.json`. Deadline: **150 seconds** for the engine, not counted in the assistant's 120-second request deadline, so a request with an image lasts at most 120 + 150 seconds and the client waits 300 seconds. The Docker image bundles the `codex` executable at a pinned version (`CODEX_VERSION`). The pod neither logs nor returns the credentials.

## Rejected options

Reading the path from Codex output (not guaranteed); a disposable `CODEX_HOME` per request (the credentials would be copied each time).

## Consequences

If the engine cannot generate under the subscription, the stub stays intact and real acceptance goes to arbitration.
