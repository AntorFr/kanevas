# The sky of a system

Star field, belts, gas clouds, hour marks, comets and the night side on E-23.

Part of the [spatial map](../carte-spatiale.md).

## The sky of a system

Mockup: `docs/maquettes/e23-ciel.html` (direction only; this text wins). Invented data (AD-131). **No new control, no new screen**: the canvas of E-23 gains what it draws behind and around the bodies; the `heures` checkbox and the `orbites` one keep their place and meaning.

Vocabulary: a **belt** is the drawing of a ring formation (list label « Anneau ») and a **nebula** that of a cloud formation (list label « Nuage »); this section and the older description of E-23 above say the same two things, the lists keep their words.

- *Starfield.* Behind everything, a field of small stars (0,6 to 1,8 px, never a disc that grows with the zoom): the sky **does not scale with the zoom** and follows the pan at 15 % of its speed, so the bodies glide over it (AD-ciel-1). It is one fixed tile of 900 stars repeated, **the same for every system** and at every reload; 12 % of the stars are larger and tinted by star class, the others pale. When the system has a `voile` (a colour the atlas carries), a faint wash of it lies over the dark sky, from the centre of the map outwards; with none, the sky is the neutral one. The sky stays dark in both themes (the ground `FOND`, charte).

- *Belt.* A ring formation is drawn as **the rocks of its band** (`rochersDeCeinture`), clumped and gapped along it, its width and middle line waving, one belt in three with two strands, only over its `arc` when it has one, in the colours of its materials; their count follows the band's width and length and `rochers` (default 1). Small rocks are grains of at least 0,8 px, larger ones the core's stones lit from the star; zooming grows a rock slower than the zoom, never a grain by the zoom.
- *Gas cloud.* A cloud formation is drawn as **soft gas of its own colour** (its `brume`) without any edge, with its dust and its rocks (as many as its `rochers` says) over it, coloured by material, the larger ones the core's stones. A cloud is never a stack of concentric discs; a cloud with no `brume` has no gas, a cloud with no `rochers` shows its gas only. The same stones are drawn for the field of asteroids element (`amas`, 30 rocks round its place).
- *Hours.* The twelve hours are **marks past the transition circle**: a short tick pointing outward and the hour's number, the same tick for every hour; a mark within 0,45 h of a jump point is not drawn, and a name never lands on an hour mark. The `heures` checkbox shows and hides them (checked by default, as today).
- *States.* No belt and no cloud: the sky and the hours only. A belt or cloud whose `rochers` is 0: no rock (a belt then draws nothing). A cloud with no `brume`: no gas. A `voile` that is not a colour: neutral sky. Loading: « Chargement du système… » of E-23, with no sky of its own; the sky appears with the bodies. Offline: « Connexion perdue. » of E-23, the sky stays. Error (the core not loading): the lists replace the canvas and **there is no sky**; no text of its own. Extremes: several belts and clouds on overlapping orbits are drawn one over the other in the order of the lists, none hides a name; the wash of a `voile` is fixed at 0,14 at its centre (the sky stays dark, text keeps its contrast). At the zoom-out the bodies' picture falls to its floor (B-113). *Reduced motion*: nothing here moves (the parallax follows the user's own pan).
- *Roles.* Everyone who reads the system sees the same sky, the same belts and clouds and the same `voile`; the GM outside Player mode, in addition, writes nothing here (the `voile` has no control: it comes from the atlas, AD-rendu-2). A system the reader does not read: « Page introuvable. », and no tint of it anywhere.
- *Accessibility.* The stars, grains, gas and rocks are decorative (not targets, not in the tab order, no text of their own); the map's text alternative and the lists under the canvas are unchanged.

Criteria (this slice):
- Given a system with a ring and a cloud on a neutral fixture, the ring is drawn as several hundred rocks all between its two radii and the cloud as gas with rocks of at least two materials, in both themes, desktop and 390 px; reloading draws the same rocks and the same stars (B-115).
- Given a system with a `voile`, the sky is tinted by it and the neutral sky of a system with none is not; for Léa (Player) it is the same as for Antor (GM); given a system Léa may not read, nothing of it answers (the same « Page introuvable. »).
- Given a zoom from the fit to its maximum, the stars keep their pixel size (the canvas carries the attributes `data-ciel-fond` and `data-etoiles-rayon` — the count of stars and their mean radius in pixels — and `data-ceinture`, `data-ceinture-grains` and `data-ceinture-rayon` — the rocks of the densest belt and their mean drawn size, one number each, not shown on screen — read by the test) and the hour marks stay past the transition circle, never across a body.
- Given a belt with `rochers` 0 and a cloud with none, no rock is drawn and there is no error.
- Given the twelve hour marks, no body name overlaps one of them (the labels move off, as for the jump arrows).

## The sky: design

Slice of the epic: B-115 (the sky), P-27. **No table, no migration of its own, no new route**: it reads `swn_systemes.voile` (the column of the epic's one migration, `-galaxie-systemes`) and adds one field to the existing `lireInterieur`. Identifiers: `AD-ciel-n` (they detail AD-rendu-1, AD-rendu-5, AD-rendu-6, AD-rendu-9).

**Proof.** (1) Pure, on literal values (`ciel-systeme.test.ts`, `ciel-fonctions-revue.test.ts`): `etoilesDuFond()` twice gives the same 900 stars; `decalageFond` of a pan is 15 % of it modulo the tile; `rochersDeCeinture` of a ring is the same for the same `cle` and not for another, keeps its rocks near the ring and has none for a ring with no width; `nuageDe` has neither rock nor dust with `rochers` 0 and takes its materials from the cloud's list only; `reperesReference` gives the 12 marks of the hours, past the transition circle. (2) By the door (`inject`, `src/routes/`): `GET …/interieur/:q/:r` of a defined system with a `voile` carries it for the player who reads the system and for the GM; a system with none gives `null`; a hidden system gives the same `introuvable` as an unknown one for the player, with no `voile` in it; a drawn system gives `null`. (3) On screen (a neutral fixture, no data of Éneria, AD-131): a system with a belt, a nebula (`brume`, `rochers`) and a `voile`, in both themes — the belt is drawn as rocks (several hundreds, read on the test hook), the nebula as gas with rocks, the hour marks past the transition circle, and the sky tinted by the `voile` (the hook gives the colour used).

## Comets: design

Slice of the epic: B-116. **No migration, no route, no new data, no change of the core**: a comet already carries `perihelie` and `sens` in its aspect (`rust/modules/coeur/src/generation.rs`, `aspect.rs`), and its place `(orbite, heure)`. Identifiers: `AD-cometes-n` (they detail AD-rendu-1).

**Proof.** (1) Pure, on literal values (`carte-geometrie.test.ts`, `carte-queue.test.ts`): `traceComete` of a comet gives a dust tail bent toward the side `traine` and a straight gas tail 1,25 times longer; `echelleComete` is 1,35 near the star and 0,55 from the transition circle on; `trajectoireDeComete`: the point of anomaly 0 at `q`, the foci property, `sens` −1 the mirror, the comet's place on the line, `perihelie` absent, over `orbite`, or at 0. (2) On screen (a neutral fixture, no data of Éneria, AD-131): choosing a comet of a system draws its trajectory in the gold token, in both themes, and choosing another planet removes it.
