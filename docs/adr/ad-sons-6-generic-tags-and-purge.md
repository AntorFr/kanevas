# AD-sons-6 — Generic tags and purge: the admin's, by session or by a token of level `administrateur`

## Status

In force.

## Context

Concerns B-125, B-134; E-37, E-38; refines AD-86.

Where it lives: `routes/instance-sons.ts` (`/api/instance/sons/...`, the `parents` group, and its `/api/v1/instance/sons/...` twin, AD-sons-8), `services/sons.ts`.

## Decision

Categories and values are rows of `sons_categories` / `sons_valeurs`, seeded by the migration (*Genre*, *Émotion*), changed only by the admin; removing a value or a category first returns its count (`GET`), then deletes the `sons_tags` rows it carried and nothing else. The purge lists **two kinds of lines**, each with its own id: orphan sounds with the size their bytes would free (bytes shared by a non-orphan sound free nothing and say so), and **unused files** (a `sons_octets` row no sound refers to any more, left by a replacement, AD-sons-2, or a purge of the sound alone) with their size; it erases **only the ids it is given** (a box each on the screen, a named list on the API and the MCP; no id, an unknown id or any « all » parameter is `invalide`, so no route erases « every orphan » at once). For a sound: `sons` rows, their `sections_sons` entries become missing sounds under the name (`son_id` null), the `sons_octets` row and the file go when nothing refers to them; one transaction per sound, file erased after commit. The same service answers the screen and the API; the admin routes accept a session of the instance admin or a token of level `administrateur` and no other (AD-sons-8).

## Rejected options

Purge by age or automatic, or a route that erases all the orphans (erasure is decided sound by sound, through the API too); deleting shared bytes.

## Consequences

Proof: the recette's purge (one kept among several).
