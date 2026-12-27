# AD-suggestion-comptes-4 — One component, `ChampCompte`

## Status

In force.

## Context

Three screens need the same field.

## Decision

`ChampCompte` in `frontend/src/` is used by `ListeMembres` (E-4 and E-5) and by the form of the GMs of a system (`ecrans/systeme/onglet-mj.tsx`, mounted by `ecrans/systeme-membres.tsx`). It is an ARIA combobox (`role="combobox"`, `aria-expanded`, `aria-activedescendant`, a listbox of options) with a debounced call; the last answer wins (a stale answer is dropped) and a failed call shows nothing. It takes the URL of its route as a property; the field stays a free text field: the add call sends the `compteId` of a picked suggestion together with its displayed name, else the typed text (AD-connexion-7). It takes the ARIA pattern, keys and list style of the sub-type field of E-9 but asks the server instead of filtering a local list. Colours and the field come from the existing tokens and `Champ`.

## Rejected options

Loading every account once into the browser (it ships the whole list to a GM); a native `<datalist>` (no control on the exclusion, the keyboard behaviour or the look, and no test door); suggesting on sheets, links or relations (out of scope).

## Consequences

The listbox's accessible name is « Comptes proposés ».
