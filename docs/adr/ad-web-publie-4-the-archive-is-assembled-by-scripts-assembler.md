# AD-web-publie-4 — The archive is assembled by `scripts/assembler-web.mjs`

## Status

In force.

## Context

The pieces must come from the build the image already makes, without a Rust toolchain on the runner.

## Decision

A Dockerfile stage `web` (from `build`, after `npm run build`, so the Wasm stage and every cache are shared) copies the pieces of AD-web-publie-2 into a `FROM scratch` stage; the job exports it with `docker/build-push-action` (`outputs: type=local`), then `tar`s it. `assembler-web.mjs <dest> <version>` does the copying and is the one place that lists the pieces, so a test can call it on the repository's own `dist/` without Docker. The runtime image is unchanged, because the stage is not its ancestor.

## Consequences

No Rust toolchain is installed on the runner.
