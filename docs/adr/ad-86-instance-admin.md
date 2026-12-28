# AD-86 — Instance admin

## Status

In force; the `parents` group counts only in a session of the main provider (AD-connexion-5).

## Context

When a universe has no reachable GM, someone must repair its membership without reading its content.

## Decision

The instance admin is the session's `parents` group (AD-56); the route derives an `ActeurInstance` (`compteId`, `admin`) from it, never an id read from the body. The guard of the `/api/instance` routes judges the route the router retained, never the raw address. The functions of `services/instance.ts` (list universes, list members, add, change role, remove) about universes are the only ones that accept this flag on a universe's members (the same file also lists the game systems and manages their GMs. Outside it, creating a universe, AD-connexion-6, and the admin's suggestion of accounts, AD-suggestion-comptes-1, read the flag too); they touch only `membres` (a removal or a promotion also resets the section author rights, as when the GM does it) and, for the universe list, each universe's id, name and member count. Sheet, section and file services do not know it: an admin without a role is an account without a role there (404). The guards of B-3 and B-5 are the GM guards.

## Rejected options

Rereading the group at every request (Authelia cannot be queried outside sign-in).

## Consequences

Accepted risk: the group is read at sign-in, so an account removed from the group keeps administration until its session expires (7 days).
