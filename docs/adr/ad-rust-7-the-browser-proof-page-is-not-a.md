# AD-rust-7 — The browser proof page is not a product screen

## Status

In force.

## Context

The browser layer needs a page that loads a module, without shipping a screen.

## Decision

The proof page is `frontend/src/wasm/essai/index.html` + `essai.ts`, served only by a Vite dev server that the screen test starts programmatically (random port). The production `vite build` has the single entry `index.html`, so the page is neither built, nor routed, nor in the sidebar, nor registered in `registre.ts`. A second configuration, `frontend/vite.essai.config.ts`, builds only that page into a temporary directory (never `dist/public`) for the test of AD-rust-9.

## Consequences

The production configuration and `npm run build` are unaffected by the proof.
