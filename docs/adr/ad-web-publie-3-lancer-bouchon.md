# AD-web-publie-3 — `lancer-bouchon.mjs` starts the stub with Node alone

## Status

In force.

## Context

The consumer must start the stub with no repository.

## Decision

`node lancer-bouchon.mjs [--port N] [--data DIR]`, from any directory, runs `npm ci --omit=dev --ignore-scripts=false` beside itself when `node_modules/` is missing (the prebuilt `better-sqlite3` binary is downloaded: the only network use), then starts `dist/server.js` with `KANEVAS_STUB=1`, `APP_VERSION` read from `VERSION`, `PORT` (default 3001; `0` is refused because a consumer must know the address), `DB_PATH` under `--data` (default: a fresh temporary directory removed at exit) and no `OIDC_*` (an inherited one is dropped, because the stub refuses to start with one, AD-55). It prints `http://127.0.0.1:<port>/` once `/healthz` answers, forwards `SIGINT` and `SIGTERM` and exits with the server's code. « Node alone » is Node >= 20 and npm: no Rust, `wasm-bindgen`, Docker or Playwright.

## Consequences

The launcher reads nothing of the repository; it lives in `scripts/` there and is copied to the archive's root.
