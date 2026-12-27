# AD-109 — The assistant token is set through administration

## Status

In force.

## Context

Setting or renewing the token through the deployment secret requires the owner to reach the vault and restart the pod.

## Decision

The instance administrator connects the Claude subscription from E-5: the server starts `claude setup-token` (the binary bundled by the Agent SDK) under `script` (a pseudo-terminal, no `node-pty`), shows the authorisation address, writes the code the administrator pastes, and retrieves the token. One session at a time, at most 10 minutes. The token goes into a 0600 file on the volume and takes precedence over `CLAUDE_CODE_OAUTH_TOKEN`; it is never returned: the screen says only whether a token is set and since when. Routes sit under `/api/instance/` behind the `parents` guard (AD-86). In stub mode a fake `setup-token` returns a fixed address and accepts the code `bouchon`. `script` comes from `bsdutils`, an essential Debian package present in the runtime image.

## Rejected options

Keeping the deployment secret alone.

## Consequences

See AD-112 for the file, the session and the routes.
