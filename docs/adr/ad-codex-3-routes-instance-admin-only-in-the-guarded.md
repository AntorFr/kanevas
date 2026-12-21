# AD-codex-3 — Routes, instance admin only, in the guarded scope

## Status

In force.

## Context

Only the instance admin owns the engine.

## Decision

The `/api/instance` hook answers `callNotFound()` to anyone else. Routes: `GET /api/instance/image/codex` → `{connecte, connecteLe, moteur}` (`moteur` is the adapter's name, never a path); `POST /api/instance/image/codex/connexion` → 201 `{connexionId, adresse, code, expireLe}` (502 `connexion_impossible`: program absent, nothing printed in 30 s, exit before the code); `GET …/connexion/:connexionId` → `{etat: 'attente' | 'connectee' | 'echouee'}` (410 `connexion_expiree` for an unknown, replaced or expired id); `DELETE …/connexion` → 204 (cancel, idempotent); `DELETE /api/instance/image/codex` → 200 with the new state (disconnect, idempotent). The screen polls every 3 s while open. A session is `connectee` when the program exits 0 **and** `auth.json` exists with an `mtime` not older than the session's start; otherwise `echouee`. A session lives 15 minutes (`DUREE_SESSION_MS`): at expiry the program is killed and the id expires. The clock is injectable.

## Consequences

A second admin's session cannot be taken for one's own: the poll carries the session id.
