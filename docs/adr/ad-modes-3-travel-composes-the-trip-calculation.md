# AD-modes-3 — Travel composes the trip calculation; it adds no rule and no field

## Status

In force.

## Context

Binds: B-121, G-5 (« Journey »), AD-rendu-7 (« it adds no rule »), `kanevas-carte-spatiale`.

Prevents: a second reach rule, a duration computed in the browser, a refusal worded in two places.

## Decision

in `voyage`, the bottom place of `CommandesCarte` holds the travel bar: « Départ » and « Arrivée » (each by a click on a system of the map, the existing `ChampSysteme` search being the keyboard way), « Moteur » 1 to 6 (the existing field, default 2), « Routes » « Toutes » / « Publiques » for a GM (as `Trajet` today), « Calculer » and « Effacer ». The calculation is the existing `GET …/trajet` (`services/swn/trajet.ts`, `regles/chemin.ts`); the bar and the existing `Trajet` block of the panel are **one component** (the block is that component, mounted in the bar in `voyage` and nowhere else: a second form would be a second place for the refusal). The line « Portée d'un saut : <n> cases » is shown with the engine: `porteeSaut × (moteur + 1)` with `porteeSaut` of the galaxy read (`VueGalaxie.porteeSaut`, the module's `portee_saut`, default 5 — the book's `5 + 5 × moteur`), written once in the browser as the twin of `portee` of `regles/chemin.ts` (a test plays both on the same values, like `texteMasse`). The answer is the server's, word for word: `libelle` of the result (« 7 cases · 4,5 jours ») or « Aucun trajet avec ce moteur. » when no route chain fits the reach; « Choisissez deux systèmes différents. » and the existing 404 / failure wordings are unchanged. The path is drawn (`gx-chemin`) and the departure and arrival are marked; leaving `voyage` clears them. Engine 1 is the lowest the existing route accepts (`Choisissez un moteur de 1 à 6.`): that is the lowest reach, `portee(1) = 10`.

## Rejected options

allowing engine 0 (it divides by zero for the duration and changes a refusal the route has today); a reach computed on the screen to grey out routes (the server decides what is usable).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
