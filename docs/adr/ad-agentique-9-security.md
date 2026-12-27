# AD-agentique-9 — Security of the library

## Status

In force.

## Context

An element is a prompt: whoever writes the library steers every assistant it reaches.

## Decision

Only the administrator writes (AD-agentique-6); the screen is read-only; there is no route for a GM. An element never carries rights (AD-agentique-5). The library is not a secret from the audience it is active for: a member can obtain the text of a skill active for him through `lire_skill`, so the administrator writes nothing in an element active for everyone that a player must not read; what only the GMs may read is imported `mj` and never reaches a player's assistant (prompt list, `lire_skill`, `demander_a_agent`). Delivered elements are code, reviewed with the release. The token, the pasted code and the oauth file never enter an element nor a log. Errors of the nested agent are the fixed message, never the cause.
