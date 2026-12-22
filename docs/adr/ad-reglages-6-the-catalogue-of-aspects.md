# AD-reglages-6 — The catalogue of aspects: overrides per type, merged in one function, picture only

## Status

In force.

## Context

Binds: AD-149, AD-carte-1, AD-carte-2.

Prevents: two merges (service and browser) that disagree, a picture cache that survives a change of palette, a setting that moves a body.

## Decision

the types are the core's (`types_astre()`, `-edition`: 21 in all: tellurique, gazeuse, glace, rocheux, lave, verrouillée, ceinture, astéroïdes, comète, nébuleuse, anomalie and the star classes under « étoile », `jaune_orange` among them; the list is `GET …/reglages`, `aspects`); a GM **cannot add or remove a type** (a new type is a new family of the renderer, AD-149; hors périmètre). `swn_aspects.parametres` holds, per type, only the parameters the GM moved (palette, relief, light, atmosphere, corona — the keys of the default catalogue); the core validates it (`valider_aspect_type(type, json)` — `-edition` already has `valider_aspect`; this is the same validator applied to a partial object: unknown key, out-of-range value, colour not `#rrggbb`, JSON over 4 KiB) and `types_catalogue()` returns the default parameters of every type (the screen lists them from there; nothing is copied). `services/swn/catalogue-aspects.ts` has `aspectEffectif(db, galaxieId, type, aspectDuCorps)`: **the only merge**, the layers `core default < galaxy override < the body's own aspect` (what `tirer_systeme` returned for a drawn body — whose keys name its nature, never a palette — or what the row stores). `lireInterieur` returns each body with this effective aspect (the browser's sprites and `illustrationAstre` both consume it; the hash of the cache of illustrations is that of the merged aspect, so a changed palette gives another file and the old one is never served). A change of the catalogue **moves no position and no row**: it changes the picture of every body of the type, drawn or defined, unless the body's own `aspect` sets that parameter (a body of a defined system keeps what was frozen in its own row). It therefore counts nothing in the preview (`tires_changent: 0`): the Aspects tab says « Les illustrations de tous les astres de ce type changent. Aucun astre ne bouge. » and has its own save, per type, with its own `version` (`conflit` `a_change` on a stale one); « Revenir au défaut » deletes the row of the type. The thumbnail of the tab is `dessiner` called in the browser with the **unsaved** merge (the same function, AD-carte-1), so the preview and the saved picture are the same bytes at the same side.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
