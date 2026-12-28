# AD-seance-5 — An animated display is an archive served in an isolated frame, at an open address that carries a ticket

## Status

In force. Amends AD-66, AD-37 and AD-111 (a third nature of file: neither an image shown inline nor a file taken away), AD-15 (one route outside the session guard) and AD-seance-4 (one case where the page asks for the rules while it is online).

## Context

A GM shows the players a small page of their own: a race board, a countdown, a map that moves. It is HTML and scripts written elsewhere, which AD-66 forbids to run, and rightly: nothing the media library holds may act as the reader. It is made of several files, and it must run on the site, on the screen of the players, and in the app without a connection.

An `iframe` with `sandbox="allow-scripts"` and nothing else gives it scripts and no origin: it reads neither the page, nor its storage, nor its cookies. The open question was whether the files **beside** its page still load. Checked on 2026-12-28, with a page, a style sheet, a script, a module, pictures (one for a canvas), and WebGL:

| Where | Files behind the session guard | Files at an open address |
|---|---|---|
| Chromium, over http | none loads: the session cookie is `SameSite=Lax` and an opaque origin is another site, so each file is asked for without it and gets 401 | all load; modules and canvas pictures need `Access-Control-Allow-Origin: *` (they send `Origin: null`) |
| WebKit of macOS (`WKWebView`), over http | scripts and styles load, modules and canvas pictures do not | all load |
| WebKit of macOS, the app's scheme `kanevas-local://` | not applicable | with `'self'` in the policy, no file is even asked for; with the scheme named (`kanevas-local:`), all load |

In both engines a frame whose address is redirected resolves the files beside it on the address it arrived at. `cadre-dom.test.ts` plays the Chromium half against the real routes. Not checked: a real iPad, Safari on the site, a proxy in front of the server.

## Decision

**A display is a ZIP archive of the media library with `manifeste.json` at its root, judged when it is laid.** `PUT …/artefacts/:cle` reads the archive, its paths, its sizes, the nature of its files and its manifest, and refuses in words what does not hold. What is refused there could not be mended in the middle of a session. The archive stays in the media library as any other file, downloaded as before: the route of its bytes does not change.

**An archive is never unpacked.** A file is read out of it when it is asked for, so a path leads nowhere. Declared sizes are judged first (500 files, 16 MiB each, 64 MiB in all) and inflating stops at them. No ZIP64, password, link, path that leaves the archive, or two names that differ by case.

**A display carries what a page draws with, and no sound.** HTML, CSS, scripts, JSON, text, images, fonts, glTF. The sounds of a session are played by the table; a display shown in two copies would play its own twice.

**The frame is sent to an open address that carries a ticket.** The addresses of the contract stay behind the session: they check who asks, then redirect to `/api/affichages/<ticket>/<path>`, a route outside the session guard. The ticket names an account, a universe, a display, the session whose view shows it, and an end 6 to 12 hours away; it is signed with the key of the session cookie, and neither can pass for the other.

**A ticket gives no right.** At each file the rights of its account are read again: the tool is open to it, it may prepare, or the view of that session shows this display *now*. Another picture on the screen, a member gone, and the same address is an address nobody laid.

**Every file has the same headers**, whatever it is and however it is opened: a policy that starts with `sandbox allow-scripts`, takes scripts, styles, images and fonts from the archive alone, and forbids any connection, form or base; `nosniff`; `Access-Control-Allow-Origin: *`, since no cookie counts there; no referrer; an `ETag` that is the print of the bytes. `allow-same-origin` is never given.

**What is served is what was judged.** The deposit writes the print of each file; bytes that no longer have it are not served. An archive replaced in the media library shows nothing until it is laid again, and `manques` says so before the evening.

**The players never get the manifest.** It names the fields kept for the GM and may hold where they start. Everything else in an archive is readable by whoever sees the display: a secret belongs in a reserved field of the state, never in a file.

**An address that ends at the display opens the page the manifest names.** The view of the players carries the key of a display and not its page.

**An order that counts travels as a list.** The deposit writes the order of the fields beside them (`ordre`), because an object loses its own when it crosses the bridge of the app; a published ranking is a list for the same reason.

**A field follows what a module publishes.** The names and shapes of the published data are in the rules of the tools. The page asks for those rules, online too, when the GM opens the settings of a display that has a field to plug, and at no other moment. It reads names in them and decides nothing.

**A display laid again during a session never blocks it.** The part of the written state that still fits the new manifest is kept, the rest starts again.

## Rejected options

- **`allow-same-origin`.** With scripts, it hands the display the session of whoever looks.
- **A second host for the displays.** It isolates as well, and asks every installation for a name and a certificate.
- **Loosening the session cookie to `SameSite=None`.** Every other site could then send it, for the sake of a race board.
- **One page with everything inside.** Authors would have to pack their images and modules in one file, and the copy sent to a frame would weigh as much each time.
- **Unpacking archives on the volume.** Paths to police, files to clean when the archive goes, for a reading that costs a few milliseconds.
- **A ticket that is a right.** Hiding a display would not hide it from whoever kept the address.

## Consequences

- The application registers `registerAffichagesRoutes` among its open routes. Without it every display is an empty frame.
- The ticket is in an address, thus in the logs of a proxy. It opens one display, for an account that may see it, for half a day at most.
- The app serves the same files from its own scheme, with that scheme in the place of `'self'` (`politiqueArtefact`).
- A display that fetches data, embeds another site or plays a sound does not work, by decision.
