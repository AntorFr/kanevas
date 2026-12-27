# AD-135 — The brand files are public static files of the server

## Status

In force.

## Context

A browser fetches the favicon and the manifest without the session cookie, the manifest even without credentials. Behind the guard they would answer a redirect to sign-in.

## Decision

Seven files live in `frontend/public/` (Vite serves them in development and copies them to the root of `dist/public`): `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `site.webmanifest`. `routes/session.ts` serves exactly these names with `@fastify/static` before the guard scope, with no session, `cache-control: public, max-age=86400` and `site.webmanifest` as `application/manifest+json`. Any other root address keeps the guard. The images are byte copies of `assets/brand/kanevas-marge/web/` (a test compares them). The manifest sets `start_url`, `scope`, `display: standalone`, `lang`, and `background_color` and `theme_color` `#121317`. `index.html` declares the four links of the pack's web integration example and `theme-color`. There is no service worker and no offline cache.

## Rejected options

Icons behind the guard like `/assets/` (the sign-in redirect would answer the browser); a generic allowance for every file of `frontend/public` (a file dropped there would silently become public); a route reading `assets/brand/` at run time (the image does not carry `assets/`).

## Consequences

A test lists the seven names; adding a public file is an explicit change of that list.
