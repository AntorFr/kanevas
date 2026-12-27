# AD-rust-9 — No global browser policy to extend

## Status

In force.

## Context

A site-wide content security policy would block WebAssembly compilation unless it allows it.

## Decision

The application sets no site-wide `Content-Security-Policy`; only `routes/fichiers.ts` and `routes/cartes.ts` set one, on served user files. If one is ever added, it must allow `'wasm-unsafe-eval'` for the application's own scripts. `.wasm` is served as `application/wasm` by `@fastify/static`; a test serves the proof page built by `vite.essai.config.ts` through the application's static handler (`FRONTEND_DIR` set to that directory) and checks the hashed asset's content type and magic bytes.

## Consequences

The screen test of the proof page fails the day a policy forgets the directive.
