# Pictogram and filter of the system's elements

Search (E-17) and the lists of types (E-8) of a universe with an attached system show where each sheet comes from and let the reader leave the system's elements out. No storage, no migration and no route of its own: it names what `listerFiches` already resolves (see [surcharge.md](surcharge.md)).

## The row

`listerFiches` is the one search (AD-63); every row carries `origine`: `systeme` (an element left at the original), `surcharge` (a customisation, the universe's own copy) or `univers` (a sheet of the universe), and `systeme: {id, nom}` on the rows `systeme` and `surcharge` only. The system's name is already readable by every member of an attached universe; a row of `univers` carries neither.

The row of E-17 and the card of E-8 (grid, list, tree) carry, after the type badge:

- on `origine: systeme`: a neutral `Pastille` with the icon `Dices` and the **system's name**, cut with « … » and a tooltip with the full name;
- on `origine: surcharge`: the mark `MarquePersonnalise` (`Pastille` of sense `accent`, icon `Layers`) « Personnalisé » alone, the same word as the E-9 mark; a copy counts as the universe's own sheet and does not wear the system's mark;
- on `univers`: nothing.

On a phone (390 px) the pastille wraps under the title, as an adventure's status does. Never an icon on the thumbnail (it carries the type's). The component reads only `origine` and `systeme` of the row. In the space of a system (E-15) the lists carry neither the box nor the pastille.

## The filter

A checkbox « Masquer les éléments du système » (the field kind of « sous-lieux compris », not a switch: it is a filter, not a saved setting), beside the type filter on E-17 and in the filter bar of E-8, 44 px touch height. It shows **only in a universe with an attached system**. Ticked, it sends `origine=univers` to `GET /api/univers/:id/fiches` (`tous` is the default; anything else is `invalide`, « Requête invalide. », 400) and the address carries `?sans-systeme=1`, set by history replacement. « Effacer les filtres » of E-8 clears it; on E-8 it counts as a filter, so the tree view gives way to the flat list while it is on.

The condition is part of the same query: `univers` keeps the sheets of the universe's own space, copies included, and drops the elements left at the original. It is never a filter on the page already read, which would break the page size and the cursor.

The setting lives **per screen**, in that screen's own address (E-17 and each E-8 list have their own). It survives a reload and « Précédent », it is not stored in the browser nor as an account setting and it does not travel from E-17 to E-8.

## States and texts

- **Empty result, filter on**: « Aucun résultat sans les éléments du système. » (`role="status"`) and, under it, a ghost button with the `eye` icon « Afficher les éléments du système », which removes `sans-systeme` and returns the focus to the checkbox. With the filter off the screen's own empty state stays (« Aucune fiche ne correspond. »).
- **E-17, box ticked alone**: the box counts as a filter, so the screen lists the readable sheets of the universe that are not elements left at the original (no « Cherchez un nom… » prompt); if there are none, the filtered-empty message.
- **E-17, « Lié à » and the box**: the most specific text wins: « Aucune fiche liée à « <nom> » pour ces critères. » (the button is still offered under it), then « Aucun résultat sans les éléments du système. », then « Aucune fiche ne correspond. ».
- **E-8, empty list**: box off, the list's own text (« Aucun personnage pour l'instant. », « Aucune fiche dans cet univers. ») and the GM's « Nouveau … »; box on, the filtered-empty message **and** the GM's « Nouveau … » (creating is not filtered) plus the button. E-8 « Aventures » is the same list with the same box.
- **Loading**: toggling keeps the previous rows greyed (`aria-busy`) until the new page comes; the box stays enabled. **Error or offline with the filter on**: the screens' own texts (« Impossible de charger les fiches. », the banner « Connexion perdue. »); the box and the address unchanged; « Réessayer » replays the same request with `origine=univers`.
- **No system attached**: no box, no pastille anywhere. **Player and player mode**: the same pastille and filter (the system's name is public to the universe's members); the GM-only things stay GM-only.
- **Extreme content**: a 60-character system name is cut with a tooltip; at 390 px the box goes on its own line under the type filter (E-17) or wraps in the filter bar of E-8, never a horizontal scroll.

The filter changes only what is shown to that reader, never what he may read: no counter, no « N masquées ».

## Words

One word per object: the **pastille** is what is drawn on a row or a card; « pictogram » in B-117 is that pastille (icon `Dices` plus the system's name). A copy wears the word « Personnalisé » everywhere (E-9 mark, E-17, E-8). Mark and filter do not combine: the filter hides pictogrammed elements, never a copy.

## Criteria

Given « Pistolet laser » (left at the original), « Fusil à pompe » (customised) and « Le Pistolero » (a sheet of the universe), Léa searches « pisto »: three rows, the first with the pastille « Dices · <système> », the second « Personnalisé », the third none. With the box ticked: two rows and `?sans-systeme=1` in the address. With « laser » and the box ticked: the message and the button, which brings the row back and removes the parameter; reloading with the parameter keeps the box ticked. Without an attached system: no box, no pastille. On the « Objet » list the box removes « Pistolet laser » and keeps « Fusil à pompe ».

## Proof

A service test on `listerFiches` (one element left, one customised, one ordinary: `tous` gives three rows with their `origine`, `univers` two; a player reads the same; an unattached universe gets only `univers`; the page size and the cursor hold on a list longer than a page), a route test (`origine=autre` gives 400) and a screen test of the search « pistolet » (pastille, filter, address).

## Rules

1. `origine` is read from the resolution of the customisation, never recomputed (AD-recherche-1).
2. The filter is an address, not a stored setting (AD-recherche-2).
3. The pictogram is a `Pastille` said by `origine` and drawn from the row (AD-recherche-3).
