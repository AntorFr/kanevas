# Assistant — the Claude token

The instance administrator connects the Claude subscription from administration (E-5), without redeploying. Parent page: [assistant](../assistant.md).

## Needs

- **B-51** — When the instance admin opens « Jeton de l'assistant » in administration (E-5), they start the Claude subscription connection (`claude setup-token`), open the address Kanevas shows, paste the returned code, and the assistant becomes available without redeployment; the screen says whether a token is set and since when, never its value.

## Journey P-15 — Set the assistant's token (admin)

*The admin has just deployed Kanevas: the assistant has no token and they do not want to redeploy.*

1. **Administration** (E-5), block « Jeton de l'assistant »: « Aucun jeton posé »; « Connecter l'abonnement ».
2. Kanevas shows an address; they open it, authenticate with Anthropic and copy the code.
3. They paste the code and press « Valider »: « Jeton posé le 11 octobre 2026. » The assistant is available in every universe. The token value is shown nowhere.

*Failure*: a wrong code — « La connexion n'a pas abouti. Recommencez. »; the window expired (10 minutes) or the server restarted — « La connexion a expiré. Recommencez. »; the program does not start — « La connexion n'a pas pu démarrer. Réessayez. ». In every case the previous state remains. If the token comes from the deployment, the panel says « Jeton fourni par le déploiement. » and reconnects the same way.

## Screen — the « Jeton de l'assistant » panel of E-5

Mockup: `docs/maquettes/e05-administration.html`.

A full-width panel below the universe list and the members area, visible whatever the universe selected (`/administration`, `/administration/univers/:id`): the token belongs to the instance. A connection in progress survives a universe change. The panel never shows the token value, in a response, the DOM or an error.

A status line, in priority order: « Jeton posé le 11 octobre 2026. » (token from the volume file), « Jeton fourni par le déploiement. » (no file, non-empty `CLAUDE_CODE_OAUTH_TOKEN`), « Aucun jeton posé. ». The button reads « Connecter l'abonnement », « Reconnecter l'abonnement » once a token is set. Clicking starts the connection: the authorisation address, read only, with « Ouvrir » (new tab, `rel="noopener noreferrer"`) and « Copier » (« Copiée. » for 2 seconds); a « Code » field and « Valider » (disabled while empty); « Annuler »; the notice « Cette connexion expire dans 10 minutes. » with « Reste 9 min. » (whole minutes rounded up, « Reste moins d'une minute. » below one minute). Reloading does not reopen the connection; a new « Connecter » replaces the previous one server-side and the old one's « Valider » answers « La connexion a expiré. Recommencez. ». The pasted code is not kept: the field is cleared after each validation. A set token is replaced through a new connection, never through an input.

| State | What is seen | Actions |
|---|---|---|
| Empty | « Aucun jeton posé. »; « L'assistant est indisponible tant qu'aucun jeton n'est posé. » (only if the assistant truly cannot answer) | connect |
| Set | « Jeton posé le … » or « Jeton fourni par le déploiement. »; « L'assistant est disponible sur tous les univers. » | reconnect |
| Loading | « Chargement de l'état du jeton… »; « Connexion en cours… » during startup (button disabled, `aria-busy`) | — |
| Connecting | address, « Ouvrir », « Copier », « Code », « Valider », « Annuler », remaining time | paste, validate, cancel |
| Validating | « Validation… », field and buttons disabled | — |
| Just set | « Jeton posé le … » (`role="status"`), field gone | reconnect |
| Failure | « La connexion n'a pas abouti. Recommencez. »; old state shown, field cleared | connect |
| Other validation failure | « L'action n'a pas abouti. Réessayez. »; the connection stays open until expiry | paste again; cancel |
| Expired | « La connexion a expiré. Recommencez. » | connect |
| Read error | « Impossible de charger l'état du jeton. » with « Réessayer » | retry |
| Startup error | « La connexion n'a pas pu démarrer. Réessayez. » (program absent, or no address in 30 seconds) | connect |
| Connection lost | banner; connect, « Valider » and « Annuler » disabled | read |
| Refusal | an account outside the group: the whole page is « Page introuvable. » | « Mes univers » |
| Long content | an address over 200 characters wraps in a scrolling area; « Code » accepts at most 500 characters | — |

Keyboard and screen reader: the panel is a titled `section`; opening the connection focuses « Code »; on expiry or failure focus returns to the connect button; status messages are in an `aria-live="polite"` region, except the remaining time.

*Criteria.* A stub without a token shows « Aucun jeton posé. » and, after « Connecter l'abonnement », an address, « Code » and a disabled « Valider ». Pasting `bouchon` shows « Jeton posé le <today>. » and the assistant's availability, read without `KANEVAS_STUB`, is `claude-agent`; no panel response contains the token value. Another code shows the failure text and leaves the state unchanged; the clock moved beyond 10 minutes shows the expiry. A file token wins over a different `CLAUDE_CODE_OAUTH_TOKEN`; once the file is deleted the variable takes over.

## Data and routes

The token is a file, not a row: `<data root>/claude/oauth-token` (the database directory; `CLAUDE_DIR` overrides), mode 0600 in a 0700 directory, written through a temporary file then `rename`; its date is its `mtime` (AD-112).

Routes under `/api/instance/assistant/jeton`, behind the `parents` guard (404 outside the group, AD-86):

| Route | Answer |
|---|---|
| `GET` | `{pose, poseLe, source, assistant}`; `source` is `instance`, `deploiement` or `null`; `assistant` is `bouchon`, `claude-agent` or `aucune` |
| `POST …/connexion` | 201 `{connexionId, adresse, expireLe}`; 502 `connexion_impossible` |
| `POST …/code` | body `{connexionId, code}`; 200 the state; 400 `connexion_echouee` (refused code) or invalid input; 410 `connexion_expiree` |
| `DELETE …/connexion` | 204, cancels |

## Invariants

- The token is read only through `services/assistant/jeton.ts` (`jetonEffectif()`: the file first, then `CLAUDE_CODE_OAUTH_TOKEN`); it leaves the module only for the call's `env` — never returned, logged or relayed (AD-112).
- One connection session at a time, at most 10 minutes, its process killed on expiry, cancellation, refused code, token set and shutdown. The process runs without a shell (`script -qec` with the SDK's `claude` binary) and an environment of `PATH`, `HOME` and `TERM`. The code and the Enter key go out in two writes 500 ms apart.
- Under `KANEVAS_STUB=1` the program is `scripts/faux-setup-token.mjs`, which accepts the code `bouchon` and answers a fake token.
