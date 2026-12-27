# AD-web-publie-6 — One test, no Docker, no network in the suite

## Status

In force.

## Context

The archive must be proven without publishing.

## Decision

`src/scripts-tests/archive-web.test.ts` assembles from the repository's `dist/` (the attested suite builds it), unpacks into an empty temporary directory with no `rust/`, `src/` or `frontend/`, symlinks the repository's `node_modules` in (the launcher then skips its install, which runs only when `node_modules` is missing), starts `lancer-bouchon.mjs --port <free port>` and reads: `/healthz` 200, `/` answering the page's `index.html`, a hashed `/assets/*.wasm` served as `application/wasm`, the stub sign-in page and the version in `VERSION`. A source-scan test (`src/scripts-tests/docker-publish-web.test.ts`, with `docker-publish-limite-build.test.ts` for the timeouts) checks that the workflow's `web` job `needs: attestation`, carries no `cargo`, `wasm-bindgen` or `rustup` step and uploads the two files.

## Consequences

The tag build itself (the Dockerfile stage and the upload) is proven by the first tag, as the image build is (AD-rust-5).
