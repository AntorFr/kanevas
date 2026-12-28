# AD-etoiles-4 — Coordinates: Kanevas's axes are Éneria's (settled by reading, proven by the fixtures)

## Status

In force.

## Context

Binds: AD-143. The `toPx` of Éneria's `index.html` is `x = S·√3·(q + r/2)`, `y = S·1.5·r` — exactly `hexVersPlan` of `regles/hex.ts` (unit size). The core carries `hex_vers_plan(q, r)` and `plan_vers_hex(x, y)` (cube rounding, as `planVersHex`); each fixture star carries its plane position computed by Éneria's formula, compared to 1e-9, and `plan_vers_hex(hex_vers_plan(h)) = h` on every fixture hexagon. The orbit-and-hour conversions of the interior are `-systeme`'s. If a fixture disagrees, the fixtures prevail and the first task says so in its commit.

## Decision

See the context.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
