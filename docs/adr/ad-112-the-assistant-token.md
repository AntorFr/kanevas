# AD-112 — The assistant token: file, connection session, routes

## Status

In force.

## Context

AD-109 sets the principle; the file, the session and the routes need exact rules so that the token never leaks.

## Decision

(1) The file is `<data root>/claude/oauth-token` (the database directory, `CLAUDE_DIR` to override), mode 0600 in a 0700 directory, written through a temporary file then `rename`; its date is its `mtime`. (2) A single resolver: `jetonEffectif()` reads the file on each call, then `CLAUDE_CODE_OAUTH_TOKEN`; `disponibilite()` and `repondre()` use it and nobody else reads either; the token leaves the module only for the call's `env` (AD-73). (3) One connection session at a time (an in-process lock): starting stops the previous one; it lives at most 10 minutes on an injectable clock and its process is killed on expiry, cancellation, refused code, token set and shutdown. The process is launched without a shell (`script -qec` with the SDK's `claude` binary), with an environment reduced to `PATH`, `HOME` (a temporary directory of the session) and `TERM`. The output is read to extract the address (`https://` on `claude.com`, `claude.ai` or `anthropic.com` or a subdomain, otherwise refused) and the token (`sk-ant-oat…`), never logged or relayed. (4) Routes under `/api/instance/assistant/jeton`: `GET` returns `{pose, poseLe, source, assistant}` (`source`: `instance`, `deploiement` or `null`; `assistant`: `bouchon`, `claude-agent` or `aucune`); `POST …/connexion` answers 201 `{connexionId, adresse, expireLe}` or 502 `connexion_impossible`; `POST …/code` takes `{connexionId, code}` (at most 500 characters) and answers 200, 400 `connexion_echouee` (refused code) or 400 invalid input, 410 `connexion_expiree`; `DELETE …/connexion` answers 204. `connexionId` is opaque and drawn at random at each opening: a code sent without a session, or for another `connexionId`, is 410 `connexion_expiree` and touches neither the current session nor the token. None of these answers, logs or errors includes the token or the code. (5) The code and the Enter key go out in two writes, 500 ms apart: written together, a pasted 87-character code is taken for a paste that swallows the carriage return. (6) Stub: the program is `scripts/faux-setup-token.mjs` (fixed address, accepts the code `bouchon` or a synthetic 87-character code, answers `sk-ant-oat01-bouchon`); the assistant stays on the `bouchon` transport (AD-55, AD-77).

## Rejected options

A field where the administrator pastes a token (a secret in a web field); storing the token in the database (a backup must not carry a secret); `node-pty` (a native dependency); rereading the variable without the file (the file is what can be set without redeployment).
