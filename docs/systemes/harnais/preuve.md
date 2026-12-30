# Harnais — the screen-test harness

`src/e2e/harnais.test.ts` is the harness of the screen tests (`src/e2e/`). It waits for the proof that an action succeeded, never for network silence or a fixed delay. The rule for writing a screen test, and what stays on screen, is the guide [`docs/guides/tests-ecran/`](../../guides/tests-ecran/README.md).

## `attendre(page)`

`attendre` resolves when the page is settled ([AD-harnais-1](../../adr/ad-harnais-1-attendre.md)):

1. no same-origin `fetch` or `XHR` of the application is in flight, counted by a small script that every context of the harness receives at creation (`addInitScript`; `launch()` wraps `browser.newContext`, so a context created by a test carries it too, with or without `connecte`);
2. no loading sign is visible: no `[aria-busy="true"]`, no `role="status"` element whose text starts with « Chargement » (the `Chargement`, `ChargementListe` and `SqueletteFiche` states of `ui/`);
3. the DOM has seen no mutation for two animation frames.

It never calls `waitForLoadState('networkidle')` and never sleeps. A page opened in a context of the harness has `waitForLoadState` wrapped so that `'networkidle'` runs `attendre` and any other state passes through; a test may keep calling `page.waitForLoadState('networkidle')`. A page that never settles fails with the unsettled sign in the message (counter, busy element), inside the page's default timeout. `src/e2e/harnais-attendre.test.ts` proves that `attendre` waits for a delayed response and a delayed render and fails when a request never ends.

## Signing in

`connecte` and `connecteEdition` wait, after the click on « Se connecter », until the page has left `/connexion-bouchon` (`waitForURL`, state `commit`), and only then call `attendre`. The form's navigation may not have started when the click returns: `attendre` would settle on the sign-in page, and the test's next `goto` would abort the POST, leaving no cookie.

## Waiting for a visible result

Where an action has its own visible result, the test waits for it: `expect(locator)` or `locator.waitFor()` on the new heading, row, message or the vanished control ([AD-harnais-2](../../adr/ad-harnais-2-where-an-action-has-its-own-visible.md)). When two files need the same wait the harness offers `attendreVisible`, `attendreAbsent` and `attendreTexte`. A delay is never swapped for a longer delay or a polling loop of the test's own, and a debounced input (search, 300 ms) is waited through its result, not its debounce.

## No delay

No `waitForTimeout` exists in `src/` and `frontend/src/`, and no statement-level sleep (`await new Promise((r) => setTimeout(r, N));` alone on its line) in an e2e file ([AD-harnais-3](../../adr/ad-harnais-3-no-waitfortimeout-remains-in-src-and-frontend.md)). Three kinds of delay are not waits and stay: a delay inside a `route` handler that simulates a slow server, a pause in a loop that polls a server process, and a delay that proves a lock holds a process back (`healthz.test.ts`, `oidc-login.test.ts`, `harnais-concurrence.test.ts`, one reason each in the guard). A test that proves « nothing happens » asserts the absence on the settled page. `src/e2e/harnais-sans-delai.test.ts` fails if `waitForTimeout` or a statement-level sleep appears in `src/e2e` (its own file and `harnais-attendre.test.ts` excluded).

## Playwright and the build

- Without Playwright or Chromium the suite fails: `harnais.test.ts` throws a clear error at import, every screen test file fails and the suite exits non-zero ([AD-harnais-4](../../adr/ad-harnais-4-without-playwright-the-suite-fails.md)). `skipBrowser` is exported and is always `false`; the `skip: skipBrowser` guards of the test files stay inert. `scripts/tests-attestes.mjs` installs Playwright when it is absent. The Node-only route therefore covers typecheck and the non-e2e tests only.
- `ensureBuilt()` compares the newest mtime of `src/`, `frontend/src/`, `frontend/index.html` and the build configurations with `dist/server.js` and `dist/public/index.html`, and runs `npm run build` (its output kept in the failure message) when the sources are newer or `dist/` is missing ([AD-harnais-5](../../adr/ad-harnais-5-dist-is-rebuilt-before-the-screen-tests.md)). Under `tests:attestes`, which builds first, nothing is rebuilt.
- `ensureBuilt()` lets one build at a time run per clone: it takes a SQLite lock (`node_modules/.kanevas-build.lock`, a wait of up to 300 s), then decides under it whether to build. Two builds side by side would empty `dist/public` under each other's server. A killed process or a failed build releases the lock. A test file that runs `npm run build` itself is outside it.

## Page tests of `frontend/src`

The `timeout` of a `describe` bounds the whole file, server and browser start included: it is 600000 in the page tests of `frontend/src`. Each wait keeps its own shorter bound.

## Proof

The attested suite passes several runs in a row without a red in a loaded pod; the harness's own tests (`harnais-attendre.test.ts`, `harnais-sans-delai.test.ts`) keep the rules from coming back unnoticed.

A test of `frontend/src` that serves a page to a browser through a Vite dev server gives it its own `cacheDir`, a temporary directory removed afterwards: the default one is shared, and another Vite server of the suite can empty or rewrite it while the page loads. `src/scripts-tests/serveurs-vite-cache.test.ts` fails on a `frontend/src` test that listens without one.

## Rejected

A fixed grace delay after `networkidle`; waiting on every request including third-party ones; rewriting every call site to per-action waits in one go.
