# AD-codex-6 — Rejected options of the connection

## Status

In force.

## Context

Several shapes of the connection were considered.

## Decision

Not done: `--with-api-key` (a paid key, AD-88); reading or parsing `auth.json` to show an account or an expiry (the file holds the credentials, AD-90); polling the state alone from the browser without a session id (a second admin's session could be taken for one's own); a `script`/pty wrapper like the assistant token's (the program prints without a terminal); unifying the two connection classes (a refactor of working code for no delivery).

## Consequences

The first real connection is the instance admin's gesture. The ChatGPT account may have to allow device-code sign-in in its security settings; the screen's failure text does not claim a cause.
