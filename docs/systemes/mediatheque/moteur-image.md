# The image engine and its connection

The port that generates images (`src/services/images/`), its adapters, the `generer_image` tool of the assistant, and the « Moteur d'images » panel of the administration screen (E-5) where the instance admin connects the engine. Rules: AD-45, AD-50, AD-88, AD-89, AD-90, AD-codex-1 to AD-codex-6. The image attached to a section is described in `images.md`.

## The port and its adapters

`GenerateurImage.generer(description, signal)` returns the bytes of **one** image and nothing else (AD-88). Three adapters:

- `bouchon`, under `KANEVAS_STUB=1`: a fixed PNG image; a description containing « échec » raises the generation error.
- `codex` (AD-90): `codex exec --sandbox danger-full-access` as a subprocess in a disposable directory `/data/tmp/images/<uuid>`, with `CODEX_HOME` on the volume. Codex stores its images in `$CODEX_HOME/generated_images/<session>/` and does not always print the path, so the adapter lists the directory before and after (one engine at a time, `verrou.ts`) and takes the new file; no new file is a failure. It deletes the file it read and the disposable directory. Deadline 150 seconds, outside the assistant's 120-second request deadline: a request with an image lasts at most 120 + 150 seconds and the client waits 300. The child runs with `stdio: 'ignore'`; nothing of its output is logged, because it may quote `auth.json`. The Dockerfile pins `@openai/codex` (`CODEX_VERSION`).
- `aucun`: no engine.

`choisirAdaptateur()` is the one choice, decided at each read: `bouchon` with `KANEVAS_STUB=1`; otherwise `codex` if an executable `codex` is on the `PATH` and `$CODEX_HOME/auth.json` exists (existence only, never read; `CODEX_HOME` defaults to `/data/codex`); otherwise `aucun`. There is never a silent stub fallback. `CODEX_HOME`, the scratch root and `KANEVAS_STUB_CODEX` are read in `config/env.ts` only. A result must carry the signature of an image served inline (PNG, JPEG, GIF, WebP; `typeParSignature`), otherwise it is an `ErreurGeneration` whose message is fixed. A paid image-generation API is not used.

The battle map's « Génération » and the assistant's `generer_image` both ask `choisirAdaptateur()`: connecting or disconnecting the engine changes what they offer at the next read, with no restart. Réglages › « Outils » (E-14) lists « Génération » only while an engine exists; a player does not open Réglages.

## The `generer_image` tool

In the GM catalogue only (a GM in player mode keeps it) and absent when the adapter is `aucun` (AD-89). Parameters: the section id and a description of at most 500 characters; account, universe and role are never parameters. In order: (1) refuse if the account cannot write the section, **before** generating, so the engine is not spent (AD-44); (2) refuse a description over 500 characters and a second image in the same request; (3) generate; (4) attach through `ajouterFichier`, joined to the section and named `image-<date>-<heure>.png`, its visibility deduced from the section, the function rechecking permission, the 100-file limit and the section's state at write time; (5) return the `image_attachee` event `{libelle, cible: {type: 'fiche', ficheId, sectionId, fichierId, description}}`. Any failure returns an error result, no event and no file. An abandoned request stops the engine and attaches nothing. Under the assistant stub, the rule « fais un portrait pour « S » d'« F » » is registered before the « échec » rule, so a portrait request containing « échec » fails in the engine and says so.

## E-5 — the « Moteur d'images » panel

E-5 has a second panel beside « Jeton de l'assistant », nothing else. Mockup: `docs/maquettes/e05-administration-codex.html` (every state below). It reuses `Panneau`, `Bouton`, `Alerte`, `Bandeau`, `Chargement` and `ValeurCopiable`: no new component, no new token. Common texts (loading, error, connection lost, refusal) are E-5's.

**Location.** A full-width « Moteur d'images » section **directly below** « Jeton de l'assistant » and above « Limites », visible whichever universe is selected. The engine belongs to the instance. The panel **never** shows anything of `auth.json` (not its content, not a path, not an account).

**What is seen.** A title; a status line, « Moteur connecté le 1 décembre 2026. » (the file's date) or « Moteur non connecté. »; the sentence below it: connected, « La génération d'images est disponible : « Génération » de la battle map et l'assistant. »; not connected, « Sans moteur, la génération d'images est absente. »; the « Connecter le moteur » button (« Reconnecter le moteur » once connected) and, once connected, « Déconnecter le moteur ».

Clicking « Connecter » starts a session: the section shows « 1. Ouvrez cette adresse » with the address read-only, « Ouvrir » (new tab, `rel="noopener noreferrer"`) and « Copier »; « 2. Saisissez ce code » with the code in a monospaced block and « Copier » beside it (both `ValeurCopiable` without `secret`, 13 px; the confirmation is its toast); « Annuler »; and « En attente de votre connexion… » (`role="status"`) followed by « Cette connexion expire dans 15 minutes. Reste 14 min. » (rounded up, « Reste moins d'une minute. » below one, refreshed every second, not announced). There is **no field and no « Valider »**: the screen polls the session every 3 s and, when it is `connectee`, replaces the block with « Moteur connecté le … » in a `role="status"` region. Reloading restarts from the read state (no address, no code); the server's session lives until its expiry; a second « Connecter » replaces it and the first tab reads « La connexion a expiré. Recommencez. » at its next poll. « Déconnecter le moteur » opens an inline confirmation (the pattern of « Révoquer le jeton »): « Déconnecter le moteur d'images ? La génération d'images sera indisponible jusqu'à une nouvelle connexion. » with « Déconnecter » and « Annuler »; while it runs « Déconnexion… ».

### States

| State | What is seen | Available actions |
|---|---|---|
| Loading | « Chargement de l'état du moteur… » | — |
| Not connected | « Moteur non connecté. » + « Sans moteur, la génération d'images est absente. » | « Connecter le moteur » |
| Connected | « Moteur connecté le 1 décembre 2026. » + « La génération d'images est disponible : … » | « Reconnecter le moteur », « Déconnecter le moteur » |
| Starting | « Connexion en cours… » (button disabled, `aria-busy`); up to 30 s, then the startup error; nothing can be cancelled | None |
| Waiting | Address, code, « En attente de votre connexion… », the remaining time | « Ouvrir », « Copier » ×2, « Annuler » |
| Just connected | « Moteur connecté le … » (`role="status"`), address and code gone | « Reconnecter », « Déconnecter » |
| Failure | « La connexion n'a pas abouti. Recommencez. »; the old state stays | « Connecter » (« Reconnecter » and « Déconnecter le moteur » if connected) |
| Expired | After 15 minutes, a replaced or unknown session, a restarted server: « La connexion a expiré. Recommencez. »; the old state stays | As failure |
| Startup error | « La connexion n'a pas pu démarrer. Réessayez. » (`codex` absent, nothing printed within 30 s, exit before the code); no detail | As failure |
| Cancelled | « Annuler » stops the session; address and code go, the previous state is shown again, no message | As failure |
| Poll error | A poll answering an error other than an expiry: address and code stay, « La connexion n'a pas pu être suivie. » under them; the next poll clears it | « Annuler » |
| Confirming | The confirmation text | « Déconnecter », « Annuler » |
| Disconnecting | « Déconnexion… », buttons disabled | — |
| Disconnection failed | « La déconnexion n'a pas abouti. » + the state read afterwards | « Reconnecter le moteur », « Déconnecter le moteur » if still connected, else « Connecter le moteur » |
| Read error | « Impossible de charger l'état du moteur. » with « Réessayer »; the rest of the page stays usable | « Réessayer » |
| Connection lost | Banner (the state may be stale); « Connecter/Reconnecter », « Déconnecter » and « Annuler » disabled; the loaded state stays | Read |
| Refused | Any account that is not the instance admin (a GM or player of a universe, or no role): the page is « Page introuvable. »; a panel route answers 404 | « Mes univers » |
| Long content | An address of more than 200 characters or the code wraps in a scrolling area without widening the page; the date follows the interface language | Same |

**Keyboard and screen reader.** The panel is a titled `section`; opening the connection places focus on « Ouvrir »; on expiry, failure or cancellation focus returns to « Connecter »; after confirming, to the status line; status messages are in an `aria-live="polite"` region, except the remaining time; the code block is selectable text, read letter by letter (`aria-label` « Code : B O U C … »).

**Needs.** The connection is an instance-level gesture of the same kind as the assistant's token (B-51), for the engine of AD-88; it adds no `B-n`.

## How the connection works

`codex login --device-auth` prints a fixed address and a one-time code (valid 15 minutes), waits for the user to type it on that page, and **writes `auth.json` itself**: nothing is pasted back. Kanevas relays the address and the code and reports the state.

- **One session class, `ConnexionCodex`** (`services/images/connexion-codex.ts`, AD-codex-1), beside `ConnexionClaude`, decorated `app.connexionCodex`, closed at shutdown. One session at a time; starting replaces the previous one. It spawns `codex login --device-auth` with `shell: false`, `detached` (the group is killed on expiry, cancellation, replacement, shutdown), `stdin` ignored, `stdout` and `stderr` piped only to be scanned, and an environment of exactly `PATH`, `HOME` (a disposable directory) and `CODEX_HOME` (mode 0700 before the spawn); no `OIDC_*`, no token.
- **What leaves the program** (AD-codex-2): the first `https` address whose host is `openai.com`, `chatgpt.com` or a subdomain of either, and the first token matching `[A-Z0-9]{4}-[A-Z0-9]{4,6}` printed after it. The output is cleaned of terminal escapes, bounded (64 KiB tail), never logged, never returned, never put in an error: a failure is the fixed code `connexion_impossible` / `connexion_expiree` with a fixed message, and the only diagnostic logged is the exit code or « délai dépassé ». `auth.json` is never read: connected means the file exists, its date is its `mtime`. The code is shown only to the admin who started the session.
- **Routes** (AD-codex-3), instance admin only, in the guarded scope (the `/api/instance` hook answers `callNotFound()` to anyone else): `GET /api/instance/image/codex` → `{connecte, connecteLe, moteur}` (`moteur` is the adapter's name, never a path); `POST /api/instance/image/codex/connexion` → 201 `{connexionId, adresse, code, expireLe}` (502 `connexion_impossible`: program absent, nothing printed within 30 s, exit before the code); `GET …/connexion/:connexionId` → `{etat: 'attente' | 'connectee' | 'echouee'}` (410 `connexion_expiree` for an unknown, replaced or expired id); `DELETE …/connexion` → 204 (cancel, idempotent); `DELETE /api/instance/image/codex` → 200 with the new state (disconnect, idempotent). A session is `connectee` when the program exits 0 **and** `auth.json` exists with an `mtime` not older than the session's start; exit non-zero, or exit 0 without a fresh file, is `echouee`. A session lives 15 minutes (`DUREE_SESSION_MS`); at expiry the program is killed and the id expires. The clock is injectable.
- **Disconnecting** (AD-codex-4): `codex logout` runs with the same environment and a 15 s deadline, output ignored; then `auth.json` is removed if still there; the result is the state read afterwards, so a failure of the program cannot leave the screen saying « connecté » for an absent file. Under the stub only the removal happens. An open session is cancelled first. Disconnecting an absent engine is not an error.
- **The stub** (AD-codex-5): with `KANEVAS_STUB=1` the adapter stays `bouchon`, **unless** `KANEVAS_STUB_CODEX=connexion`: then `bouchon` is chosen only when `<CODEX_HOME>/auth.json` exists, `aucun` otherwise, so the stub behaves like production for the connection. The variable is refused outside the stub. `scripts/faux-codex-login.mjs` imitates the program: it prints `https://auth.openai.com/codex/device` and the code `BOUC-HON01`, waits 4 s, writes `{"stub":true}` to `$CODEX_HOME/auth.json` and exits 0.
- **Not done** (AD-codex-6): `--with-api-key` (a paid key); reading or parsing `auth.json`; polling the state without a session id; a pty wrapper; unifying the two connection classes.

The first real connection is the admin's gesture. The ChatGPT account may have to allow device-code sign-in in its security settings; the failure text does not claim a cause.

## Acceptance criteria

(Under `KANEVAS_STUB=1` with `KANEVAS_STUB_CODEX=connexion`.)

- Given Admin and a stub without an engine, `/administration` says « Moteur non connecté. » and « Génération » is not listed in Réglages › « Outils » of a universe where `battlemap` is enabled.
- Given the panel, when Admin clicks « Connecter le moteur », he sees the address `https://auth.openai.com/codex/device`, the code, « En attente de votre connexion… » and no field; within a few seconds, with no gesture, « Moteur connecté le <date du jour>. » replaces the block.
- Given the engine connected, « Génération » is listed in Réglages › « Outils » (no restart); after « Déconnecter le moteur » and its confirmation the panel says « Moteur non connecté. » and « Génération » is gone.
- Given a program that exits 1, that prints nothing, or whose address is outside `openai.com` / `chatgpt.com`, the panel says « La connexion n'a pas abouti. Recommencez. » or « La connexion n'a pas pu démarrer. Réessayez. » and the old state stays. Given the clock moved past 15 minutes, « La connexion a expiré. Recommencez. » and the program is stopped.
- Given an open session, when Admin reloads, the panel shows the read state with no address or code; a second « Connecter » replaces the session and the first tab reads the expiry.
- Given the panel displayed, when the network is cut the buttons are disabled and the banner appears; when it returns they reactivate.
- Given Léa (a player, not the instance admin), every route of the panel answers 404 exactly like an unknown route; given a GM, a player or an account with no role, `/administration` reads « Page introuvable. ».
- Given « Connecter le moteur » just clicked, « Connexion en cours… » shows with the button disabled and no « Annuler »; given « Annuler » clicked while waiting, address and code go and the previous status line returns with no message.
- Given a poll that answers an error while waiting, the address and the code stay with « La connexion n'a pas pu être suivie. », cleared by the next good poll; given a failing disconnection, « La déconnexion n'a pas abouti. » shows with the state read afterwards; given a failing state read, « Impossible de charger l'état du moteur. » with « Réessayer » shows and the rest of the page works.
- Given an address or a code of more than 200 characters, it wraps in a scrolling area and the page does not widen.
- No response, log line or error of the routes contains anything of the program's output other than the address and the code of the start answer, nor anything of `auth.json`.

## Proof

Service tests of `ConnexionCodex` with injected programs (success, exit 1, silence, an address outside the allowed hosts, replacement, expiry on the injected clock, cancellation kills the group); a route test (admin only, 404 for others, no body, header or log line containing the code of a failed session beyond the start answer, nor the content of `auth.json`); the stub scenario in which the fake program leads the connection from E-5, `moteur` goes from `aucun` to `bouchon`, « Génération » appears in Réglages › « Outils » and disappears after the disconnection.
