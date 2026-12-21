# AD-blindage-1 — The reinforced armour's cost is the effect's, not the catalogue's

## Status

In force.

## Context

The book's reinforced armour adds the installing engineer's repair skill to the armour and makes the ship lose one point of Power and one point of Mass. Every other rule of the book lives in the calculation; leaving this one half to the catalogue let a conversion that followed the register to the letter write `puissance` 0 and `masse` 0 and make the modification free, with nothing in the import able to refuse it.

## Decision

1. **Calculation.** `blindage_renforce` takes 1 from the free power and 1 from the free mass, once per design, as it adds its armour; a second line of it changes nothing. The cost depends on neither the hull class, `valeur`, the repair skill, nor `x_puissance` / `x_masse`. The point of mass is a mass term like the others, taken before the optimised holds' last step, so the result does not depend on the order of the lines. The line's `ajuste` is `{ armure, puissance: 1, masse: 1 }`.
2. **Import.** The row of a `blindage_renforce` modification carries `puissance` 0 and `masse` 0 (absent reads 0), at system and universe level. Any other value is refused with its `champ` and « paramètre réservé à son effet »; the other rows pass.
3. **Stored data.** A migration sets `puissance` and `masse` to 0 on every `blindage_renforce` row of `swn_catalogue_modifications`, so stored catalogues do not pay twice; the catalogue version does not move and no design is rewritten.
4. **Screen.** The consequence line of the modification reads the three terms of `ajuste` (« masse +1, puissance +1, armure +5 ») and the row legend says what the effect does.

## Rejected options

- Keeping the cost on the row and fixing the register: it leaves the one rule of the book to the data, lets a conversion error make a modification free, and the import could not refuse it.
- Letting the row carry a cost: a row at 1 / 1 would pay twice.

## Consequences

Binds the catalogue format ([format-catalogue](../systemes/vaisseaux/format-catalogue.md)) and the calculation ([concepteur](../systemes/vaisseaux/concepteur.md)); tests cover hulls of class 1 and 3, `valeur` 0, both orders with the optimised holds, the import refusals and the migration.
