# AD-seance-3 — In the app, a session is played without a connection, behind one access

## Status

In force. Amends R-7 of the characters (« no play without a connection ») **for the session of play in the app only**.

## Context

R-7 holds everywhere on the site: a write that fails says so and saves nothing, and no gesture is kept to be sent later (AD-personnages-jouer-4). It suits a sheet read alone. It does not suit an evening at the table: the tablet is on a network that comes and goes, the players' screen hangs on it, and a fight cannot wait for a router.

The app embeds the built site in a web view and serves it from the device. A trial on the simulator showed what that view gives and what it does not: the page, its modules and its WebAssembly load from a local scheme with no network; the web storage of the page survives a relaunch but is **not** granted persistence; there is no service worker; a body posted to the local scheme arrives empty when it is a `Blob`; the sound of a page does not hold when the app leaves the foreground; and an isolated frame sees the bridge of the app. One more fact is the browser's own: a device on a network without Internet still says it is online.

## Decision

**A GM takes a session away, and from then the tablet alone writes it.** Taking away downloads a package (everything the evening needs: the preparation, the state documents, the journal, the media) and takes a lease. While the lease is active the server refuses every write of play on that session; the device plays, files each gesture in its own base, and brings the journal back with an upload. The lease, the package and the upload are the server's contracts (`src/outils/table/seance/paquet.ts`).

**The screens never know who answers.** A screen of the session asks one of the accesses of `frontend/src/outils/table/seance/donnees/port.ts` — the session in play, the players' view, the preparation — and the sound output beside them. Two realisations stand behind the same interface: on the site the server answers; in the app the page itself plays, on the package and on the local base. No method exists for one realisation only, a failure is a code of the access and never an HTTP status, and a source test (`donnees/source.test.ts`) keeps every file outside `donnees/` from naming the API, the network, the frame's readers of the server or the bridge.

**Which realisation serves is chosen once, from a tag the app writes** in `index.html` (`<meta name="kanevas-app">`), never from what the browser says of the network.

**The page is served from `kanevas-local://localhost/`, and that scheme serves bytes only**: the files of the site, the media, the files of a display. Every write **and every read of the local base** goes through the bridge. The scheme cannot tell which frame asks; the bridge can, and takes a message from the main frame of the local origin only.

**The bridge is one contract read by both sides** (`donnees/contrat.ts`): a flat envelope `{ "v": 1, "type": … }`, the one the app already laid; a strict schema per message, per reply and per event; a refusal is a code. Each has a JSON example under `src/outils/table/seance/exemples/pont/`, generated from the example session and checked by the page; the app keeps a dated copy and decodes it with its own types. A change of the contract that forgets one side fails a test on the other.

**The app holds no rule and reads no entry.** An entry, its public part, a state document and a package cross the bridge as texts, filed in a native SQLite base and given back byte for byte. One gesture is one message is one transaction: its entries and the documents it touched are filed together or not at all, and the app answers after the commit is on disk. Sent twice, a gesture is written once.

**What must outlive the page is native.** The sound is played by the app, on orders of the page; the second screen is driven by the app and receives the view built for the players, and nothing else; the token of the GM stays in the keychain and never enters the page; the synchronisation with the server is done by the app.

**R-7 stays as written everywhere else.** On the site, a write of the session that fails still says so and saves nothing, and nothing is queued. A character sheet opened outside a session is still not played without a connection. The page of the app queues nothing either: its write is local, durable, and complete before the gesture is shown.

## Rejected options

- **A queue of writes in the page, replayed when the network returns.** It is what R-7 refuses, for its reason: a gesture replayed behind the person's back, against a state someone else changed. The lease removes the someone else instead.
- **The base in the web storage of the page** (IndexedDB, or SQLite compiled to WebAssembly on the private file system). Both work and are fast enough, but the storage is not granted persistence, it is tied to the origin, and the upload would need a web view awake to read it.
- **Reads of the local base by address**, on the local scheme. The handler of a scheme is not told which frame asks, and a display runs in an isolated frame of the same page.
- **A native rewrite of the screens.** The trial found nothing that requires it; the screens stay the site's.
- **Detecting the network** to choose between the server and the local base. A tablet on a network without Internet says it is online.

## Consequences

- Online and in the app, the same screens run against the same interface: a screen is written and tested once, on the example session.
- The folder `donnees/` is the only place of the page that knows the API, the bridge and the local base.
- The app can be older or newer than the page: the envelope carries its version, and a message the app does not act on is refused by a code (`non_pris_en_charge`), never ignored.
- A played game is never refused: the upload files what it receives, in the journal of the session, in a branch or as an orphan.
- The characters' rule and its tests are untouched; their pages ([personnages.md](../systemes/outils/personnages.md)) point here for the one exception.
- What the trial did not show stays to be seen on a real device: the end of the web process during a burst of writes, three hours of play, the native sound.
