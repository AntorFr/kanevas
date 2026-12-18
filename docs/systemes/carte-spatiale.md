# Carte spatiale

The Stars Without Number galaxy tool (`src/outils/swn/`, `services/swn/`): galaxies, hexes, systems, bodies and formations (`ecriture-systeme.ts`), elements (`ecriture-elements.ts`), visibility (`lisibilite.ts`), settings and aspects (`reglages.ts`, `catalogue-aspects.ts`), the sky, comets, zones, routes and jump points, the atlas import, the rendering modes, and the screens E-21, E-23 and E-24.

## Pages

| Page | Covers |
|---|---|
| [Galaxy map](carte-spatiale/galaxie.md) | Reading the galaxy map (E-21): the hexagonal grid, the stars the Rust core draws, the panel, the tool's read side. |
| [Tending the galaxy](carte-spatiale/galaxie-ecriture.md) | Placing, promoting, tracing and hiding: the write side of the galaxy tool. |
| [Inside a system](carte-spatiale/systeme.md) | The interior of a star system, its map (E-23), the reading by `lireInterieur` and the information architecture of the tool. |
| [Elements of the map](carte-spatiale/elements.md) | Non-celestial elements (ship, city, station, base) of a system map: placement, visibility, the screen and the tools. |
| [Editing by the GM](carte-spatiale/edition.md) | Anchoring, moving, naming and completing, by the screens and by the tools of the catalogue. |
| [Generator settings](carte-spatiale/reglages.md) | The settings of the generator (E-24), their version and the catalogue of aspects. |
| [Links to sheets](carte-spatiale/liens.md) | A body or a zone linked to its sheet, and the sheet that shows it. |
| [Atlas import](carte-spatiale/atlas.md) | Importing and correcting the atlas of a system from a script. |
| [Rendering](carte-spatiale/rendu.md) | The two maps drawn at the level of the reference: geometry, Rust core, colours, background and the atlas format. |
| [Modes](carte-spatiale/rendu-modes.md) | Consult, travel and create; the address; the trip simulation. |
| [Zones, routes and jump points](carte-spatiale/rendu-formations.md) | Zones, routes, jump points, previews, the illustration of a formation and full screen. |
| [The sky of a system](carte-spatiale/rendu-ciel.md) | Star field, belts, gas clouds, hour marks, comets and the night side on E-23. |

## Needs

- **B-71** — The galaxy map is a map in the Maps section (E-10 lists it with illustrated maps and graphs, then E-21; it has its own « Visible des joueurs » visibility; a GM creates, renames and deletes it, deletion being a separate action with confirmation): an infinite hexagonal grid, with defined systems, routes, zones and territories. Undefined systems are not stored: they are generated in 5×5 hexagon blocks from coordinates and the galaxy seed, **on the server**, always identical at the same location. The view receives only what it requests and permissions allow. *(P-18)*
- **B-72** — An account measures distance on hover and calculates a **route** (shortest path using all routes or public routes only) with its duration according to the **engine it chooses** in the tool and the configured jump range (a leg is usable up to `portée × (moteur + 1)` cases, and lasts length ÷ engine + 1 day of transit); a route is exact on the grid. *(P-18)*
- **B-73** — The GM **places** a system, **promotes** an anonymous system (name, notes, size, colour: it keeps its location and becomes universe data with its permissions), **draws** a route, **draws** a zone; a ghost system, private route or secret territory is absent for a player and for the GM in Player mode, including from search, routing and generated system density. *(P-18)*
- **B-74** — The **GM document** derived from the map (the system and route list to read during preparation) is a tool-managed section on a sheet the GM chooses (or the tool creates, of type Knowledge) from E-21, GM-only. *(P-18)*
- **B-81** — A **route** of the galaxy map may carry a **type of link**: a short free label (« Pirate », « Privée »…, 40 characters at most), set by the GM and imported with the route. It is shown beside the route on the map and in the route's panel, to whoever can read the route (a private route is absent for a player, label included). A route without label is as before. *(P-18, P-20)*
- **B-84** — A **zone** of the galaxy map may cover any set of hexagons, however large (hundreds to thousands), not only what a simple outline of 64 vertices says exactly. It is drawn, imported, listed and read like any zone; a player sees it only if it is public (B-73). Zones already stored are unchanged. *(P-18, P-20)*
- **B-96** — A system's map carries **non-celestial elements**: ship, city, station, base, or another kind from a short list. An element is placed by orbit and hour, or **on a body** (then it follows the body), links to its sheet when one exists (B-92), and the GM may set it **« Réservé au MJ »**, one by one: a hidden element is absent for a Player — no slot, no count, no line, no link from a sheet. The GM places, moves, names, completes and removes elements; the catalogue tools (B-94) read and write them under the same guards. Placing an element on a drawn system anchors it first (B-93). *Done when:* a Player reads the elements the GM left readable and none of the others, on the map, in the list and from the sheets.
- **B-97** — A GM can **hide a whole system**. For a Player the hexagon of a hidden system is **an empty cell on the galaxy map** (E-21): neither star nor name, no panel content, and the routes towards it are hidden too (a route is readable only if both ends are, no gap and no count); the system's own address answers « Page introuvable. ». A drawn system can be hidden: hiding anchors it (B-93) and the row written is promoted (`promu` true), so the neighbouring drawn systems stay exactly as they were and the hidden state is stored with its row. The GM sees and marks hidden systems (« MJ seul »). Inside a system a Player reads, **nothing celestial is hidden** (B-88).
- **B-113** — *Scale.* A body of a system map is drawn at a size proportional to the orbit spacing (the reference scale: a body is about half an orbit at most, a star far less than today), with a minimum that stays readable and **no growth with the zoom**; a star's corona does not swallow its neighbours. *(P-27)*
- **B-114** — *Each body its own look.* A body is drawn from **its own settings**: the core accepts the vocabulary of the GM's catalogue of settings through a **correspondence table** (same name and another meaning are converted, never copied: sea, clouds, caps, relief), named palettes, a seed per body (no two clones), rings only when set, the lit side turned toward the star and the picture tinted by its light. A setting the core cannot render is reported by the import, never silently dropped. *(P-27, P-30)*
- **B-115** — *Dressing of a system.* The map shows the name of every body and of every jump point (a name is never hidden by a corona), each jump point with an arrow toward the neighbour, its distance and the colour of its route by type, the transition zone as a legended halo, hour marks, belts as grains of rock along the ring, clouds as soft gas of their own colour with rocks drawn as asteroids, a starfield background. Companions: the planets of a companion star turn around **it**. The orbit of **each** body is traced at its own distance (a ring per body, not regular rings; a moon's distance follows its rank around the planet; amends AD-carte-3's regular rings); a station or any body round a planet sits at its **hour** around it (B-122), as a small mark, never a fixed angle. Sites in orbit are not a drawing of their own (the atlas sends them as bodies). *(P-27)*
- **B-116** — *Comets.* A comet is drawn with its tail turned away from the star (longer near it) and its **trajectory** (a very long ellipse from its perihelion, the star at a focus, in the sense of its settings), the chosen one highlighted. *(P-27)*
- **B-117** — *The galaxy drawn.* A drawn star shows its class and size. A **defined system** carries a **star class** (those of the drawn stars and of the reference) and a **continuous size**, and is drawn like a drawn star of that class; with no class given, it is drawn from its key and its size, never one default for all (the variety of the systems is the point). An optional **free colour**, as data (the GM's sheet or the atlas), takes precedence over the class: « if the lore says a star is violet, it can be drawn ». Vortexis is its class and its colour, not a class of its own. The opening view shows the whole known galaxy, with names; grid limited to the known zone; readable in both themes. **The background aggregates with the zoom**: dust tiles of 700 px; detail veils (three per tile, then two, then one as the zoom goes out); large tinted regions in tiles of 3200 px fading in under the middle zoom (eight tints); the ambience of a zone from its colour, never from a hidden system. *(P-28)*
- **B-118** — *Zones and routes.* Each zone of the galaxy (the polygonal areas; the rings and clouds of a system are called *formations*) has a colour and a switch **« Affichée à l'ouverture de la carte »** (`affichage_defaut`, the GM's, with the reference's values for the atlas: the asteroid belt and the pirates shown, Vael'Korr and the Ancients hidden); the map offers « Par défaut / Toutes / Aucune » (a screen state). A route is drawn in the colour and stroke of its type (public, private, pirate…); the labels of the types keep « Privée » (a type) and « MJ seul » (a visibility) apart (the reference confuses them). Touching the **void** of a zone selects nothing (it opens no form); on a system map, a click on a formation (ring, cloud) opens its panel, with its illustration (B-119). *(P-28)*
- **B-119** — *Navigate by previews.* From the galaxy panel, the portrait of a system opens it (« Enter the system »), as does a double click; from a system, a jump point shows the neighbour's portrait and enters it; « Galaxy » and « Another system » leave it; a body shows its illustration and its text. A body or a system has an address that can be shared (deep link, P-29 « Share a place »). The **portrait** of a system is the reference's painted thumbnail (the star's edge on the left, the bodies in a row), composed from the guarded read so that no hidden body leaks. The panel of a **formation** of a system (a ring: belt; a cloud: nebula; a cloud with a lens: anomaly) shows the **illustration** of its family, drawn by the browser from the formation's own settings (its veil, the lens of an anomaly: optional keys of the formation's `parametres`, B-122). The distance shown is from the system that is open (not from a fixed one). A player reads the public text of what she reads (the reference withholds it: a defect, not kept). *(P-28, P-29 « Share a place »)*
- **B-120** — *Full screen.* Both maps open in the whole window; controls and panel float over the map. The zoom is not capped at 0.5×–4×: it goes from the fit of the known zone to the detail of a body. *(P-27, P-28, P-29 « Share a place »)*
- **B-121** — *Modes.* The controls sit **inside the map** and the list shown depends on the **mode**: consult (default: search, names, routes, zones, recentre), travel simulation (the reach of a jump is Kanevas's: 5 + 5 × engine), and create / edit (GM outside Player mode: place, route, zone, move bodies). The mode « factions » stays with `kanevas-factions`. The display choices (names, orbits, hours, the mode) are remembered **by browser**, never in a datum of the game. *(P-28, P-30)*
- **B-122** — *The atlas format says what the atlas knows.* Moon types beyond rocky/ice/lava, the star a formation or a point turns around, an hour around a planet, the veil of a system, the class, size and free colour of a defined system, a star's state « vanished » (a star gone, as Arkhan, drawn as such, not as an ordinary star: a key of its `aspect`), the veil and the lens of a formation (an atlas `zones[]` entry) are fields of the format. *(P-30)*
- **B-123** — *The atlas looks like the reference side by side.* The recipe plays at the same framing both maps (Lybrata, Clyra, Éneria, Gamma, Sol, Ophyra, plus Alpha Centauri; the illustrations of Clyra II, Clyra IV, Éneria Prime, Jupiter) and Monsieur judges. The recipe adds three sets at the same framing: 50 systems drawn on the trial galaxy (seed `eneria-1`, taken at a regular step, four per sheet), the default galaxy, and the galaxy with its zones, in GM mode and in Player mode (the trial galaxy is made visible to players for the comparison). *(P-27, P-28, P-30)*
- **B-124** — *The night side.* A body that sets them shows its **cities** (lights on the night side) and its **glow** (the bioluminescence of a living world: Clyra II, Méridia-7, Ithara-8, Zeltrux III in the reference) with a strength setting (`force_lueur`); both are drawn by the core from the body's settings, on the side turned away from the star, in the illustration and on the map. *(P-27, P-30)*

## Journeys

- **P-18** — Explore the galaxy, then maintain it (Léa, Player; Antor, GM): [Galaxy map](carte-spatiale/galaxie.md).
- **P-22** — Read and tend a star system: [Inside a system](carte-spatiale/systeme.md).
- **P-23** — Tune the generator (Antor, GM): [Generator settings](carte-spatiale/reglages.md).
- **P-24** — An external agent completes a system: [Inside a system](carte-spatiale/systeme.md).
- **P-25** — Take over a map from an atlas: [Atlas import](carte-spatiale/atlas.md).
- **P-26** — Hide a system and its elements: [Tending the galaxy](carte-spatiale/galaxie-ecriture.md).
- **P-27** — Read a system as a map: [Rendering](carte-spatiale/rendu.md).
- **P-28** — Cross the galaxy: [Rendering](carte-spatiale/rendu.md).
- **P-29** — Share a place: [Rendering](carte-spatiale/rendu.md).
- **P-30** — Prepare and correct the map: [Atlas import](carte-spatiale/atlas.md).

## Screens

- **E-21 — Galaxy map**: the hexagonal grid, the drawn stars, zones, routes, the panel of a system, hiding, modes. See [Galaxy map](carte-spatiale/galaxie.md), [Tending the galaxy](carte-spatiale/galaxie-ecriture.md), [Modes](carte-spatiale/rendu-modes.md).
- **E-23 — System map**: the interior of a system, drawn as a map with its sky, formations and elements. See [Inside a system](carte-spatiale/systeme.md), [Elements of the map](carte-spatiale/elements.md), [The sky of a system](carte-spatiale/rendu-ciel.md).
- **E-24 — Generator settings**: the GM tunes the generator and the catalogue of aspects. See [Generator settings](carte-spatiale/reglages.md).
- **E-9** (sheet) carries a block « Sur la carte spatiale » for a body or zone linked to its sheet. See [Links to sheets](carte-spatiale/liens.md).

A GM sees every screen and every write control; a Player sees what is not hidden, with no count of what is; an account with no role in the universe gets « Page introuvable. ».

## Data

Tables of the tool: `swn_galaxies`, `swn_zones`, `swn_systemes`, `swn_astres`, `swn_formations`, `swn_elements`, `swn_reglages`, `swn_aspects` (in `src/db/migrations/`). The model of the rendering (columns of zones and systems) is in [Rendering](carte-spatiale/rendu.md); the rule of reading by role is in the invariants below.

## Invariants

- A system of the galaxy is drawn (nobody wrote it) or defined (it has a row); « Ancrer ce système » defines a drawn one. Hiding is for a whole system or a non-celestial element, never for a celestial body (AD-150).
- `services/swn/ecriture-systeme.ts` is the only writer of `swn_astres` and `swn_formations`, one transaction per call, anchoring included (AD-edition-1); a source-scan test fails on any other write.
- `services/swn/reglages.ts` is the only reader and writer of `swn_reglages` and `swn_aspects`; `catalogue-aspects.ts` (`aspectEffectif`) is the only merge of aspects; the defaults live in the core, never in a table (AD-reglages-1).
- `services/swn/ecriture-elements.ts` is the only writer of `swn_elements`; a reader's access to `swn_elements.secret` goes through `lisibilite.ts` (AD-elements-1).
- `services/swn/lisibilite.ts` (`systemeLisible`, `lisibleAuNiveau`, `sqlSystemeLisible`, `hexagonesMasques`) is the only place that decides whether a reader may see a system; a hidden system answers `introuvable`, like an unknown id (AD-masquer-1).
- The stars of the galaxy are drawn by the Rust core (`coeur`) from the seed, the densities and the exclusions the service gives it; every reader gets the same exclusions (AD-etoiles-1, AD-etoiles-2).
- The geometry of the drawing is pure functions of the browser; no size depends on the zoom (AD-rendu-1).

## Decisions

| Id | Decision | ADR | Status |
|---|---|---|---|
| AD-150 | **Hiding is for a whole system or a non-celestial element, never for a celestial body** | `adr/ad-150-hiding-is-for-a-whole-system-or.md` | in force |
| AD-apercus-1 | **The portrait is a pure layout over the guarded read, drawn by the core's sprites; the card, the panel and the return are screen state** | `adr/ad-apercus-1-the-portrait-is-a-pure-layout-over.md` | in force |
| AD-aspects-reliefs-1 | **A key is drawn on the kinds the table names, refused on the others, and a body without any new key draws as before** | `adr/ad-aspects-reliefs-1-a-key-is-drawn-on-the-kinds.md` | in force |
| AD-aspects-reliefs-2 | **The meaning of each key is the one of the table, tested by a measured value on the image; the ring amends AD-carte-3 by colour only** | `adr/ad-aspects-reliefs-2-the-meaning-of-each-key-is-the.md` | in force |
| AD-aspects-reliefs-3 | **The slice proves the screen on a neutral fixture, and the producer's conversion stays outside** | `adr/ad-aspects-reliefs-3-the-slice-proves-the-screen-on-a.md` | in force |
| AD-aspects-socle-1 | **The lit side and the light are two optional parameters of the call, in the cache key; `dessiner_astre` stays the one entry** | `adr/ad-aspects-socle-1-the-lit-side-and-the-light-are.md` | in force |
| AD-aspects-socle-2 | **The core sorts an aspect into what it draws and what it does not know; the import keeps the first, reports the second** | `adr/ad-aspects-socle-2-the-core-sorts-an-aspect-into-what.md` | in force |
| AD-atlas-1 | **One route, the galaxy tool's, one request per system** | `adr/ad-atlas-1-one-route-the-galaxy-tool-s-one.md` | in force |
| AD-atlas-2 | **The format (JSON; YAML is read by the script, never here)** | `adr/ad-atlas-2-the-format.md` | in force |
| AD-atlas-3 | **All or nothing, the report names every path; idempotent, never overwriting** | `adr/ad-atlas-3-all-or-nothing-the-report-names-every.md` | in force |
| AD-atlas-4 | **The test atlas is invented (AD-131), and proves the browser's reading through the service** | `adr/ad-atlas-4-the-test-atlas-is-invented.md` | in force |
| AD-atlas-format-1 | **The core owns the keys, the format only carries them** | `adr/ad-atlas-format-1-the-core-owns-the-keys-the-format.md` | in force |
| AD-carte-1 | **`rendu` is a module of the one crate; its one entry is `dessiner_astre(aspect_json, cote, version_rendu)` (amended by AD-aspects-socle-1: two optional parameters `angle` and `lumiere` follow)** | `adr/ad-carte-1-rendu-is-a-module-of-the-one.md` | in force |
| AD-carte-2 | **The illustration route is one read under the system's guard; the render is off the request thread** | `adr/ad-carte-2-the-illustration-route-is-one-read-under.md` | in force |
| AD-carte-3 | **The map is the core's: the browser draws from the answer of `lireInterieur`, filters nothing** | `adr/ad-carte-3-the-map-is-the-core-s.md` | in force |
| AD-carte-4 | **Labels never overlap: one placement pass, in the browser, tested on a fixture** | `adr/ad-carte-4-labels-never-overlap.md` | in force |
| AD-carte-5 | **The panel, the dialog and the states** | `adr/ad-carte-5-the-panel-the-dialog-and-the-states.md` | in force |
| AD-ciel-1 | **The starfield of a system is a pure function of the system's key and a tile; the `voile` only tints it** | `adr/ad-ciel-1-the-starfield-of-a-system-is-a.md` | in force |
| AD-ciel-2 | **A belt is thousands of grains along its ring, a cloud is soft gas with asteroids; both are pure functions of the formation, and their colours are the formation's data or the gardien's tokens** | `adr/ad-ciel-2-a-belt-is-thousands-of-grains-along.md` | in force |
| AD-ciel-3 | **The hours are marks on the rim of the system, not twelve rays across it** | `adr/ad-ciel-3-the-hours-are-marks-on-the-rim.md` | in force |
| AD-ciel-4 | **The `voile` rides with `lireInterieur`, under the guard of the system, and with nothing else** | `adr/ad-ciel-4-the-voile-rides-with-lireinterieur-under-the.md` | in force |
| AD-cometes-1 | **The tail is the core's picture turned by the browser; its length is a pure function of the distance to the star** | `adr/ad-cometes-1-the-tail-is-the-core-s-picture.md` | in force |
| AD-cometes-2 | **The trajectory is a conic with a fixed eccentricity through the comet's own place** | `adr/ad-cometes-2-the-trajectory-is-a-conic-with-a.md` | in force |
| AD-cometes-3 | **Trajectories are drawn on the map's canvas, the chosen one in the gold the gardien names, the others discreet, and a comet stays readable at every scale** | `adr/ad-cometes-3-trajectories-are-drawn-on-the-map-s.md` | in force |
| AD-echelle-1 | **Detail built by `kanevas-carte-rendu-echelle`: the scale of a system map, in fitted-view pixels** | `adr/ad-echelle-1-detail-built-by-kanevas-carte-rendu-echelle.md` | in force |
| AD-edition-1 | **One writer, one transaction, anchoring included** | `adr/ad-edition-1-one-writer-one-transaction-anchoring-included.md` | in force |
| AD-edition-2 | **The token of what the reader saw: `version` everywhere, a drawn body is version 1** | `adr/ad-edition-2-the-token-of-what-the-reader-saw.md` | in force |
| AD-edition-3 | **What a body is, and what is refused** | `adr/ad-edition-3-what-a-body-is-and-what-is.md` | in force |
| AD-edition-4 | **Two coordinate systems, accepted as input, stored as one** | `adr/ad-edition-4-two-coordinate-systems-accepted-as-input-stored.md` | in force |
| AD-edition-5 | **Routes and refusal codes** | `adr/ad-edition-5-routes-and-refusal-codes.md` | in force |
| AD-elements-1 | **An element is read and written through the same guards as a body, plus its own `secret`; the body's removal, the anchoring and the import go through one writer** | `adr/ad-elements-1-an-element-is-read-and-written-through.md` | in force |
| AD-etoiles-1 | **The draw is one star at most per block, at a drawn place, not one test per hexagon** | `adr/ad-etoiles-1-the-draw-is-one-star-at-most.md` | in force |
| AD-etoiles-2 | **The inputs are given to the core as plain data; the core owns the decision; every reader gets the same exclusions** | `adr/ad-etoiles-2-the-inputs-are-given-to-the-core.md` | in force |
| AD-etoiles-3 | **One crate, `coeur`; modules inside it; the default density lives there** | `adr/ad-etoiles-3-one-crate-coeur.md` | in force |
| AD-etoiles-4 | **Coordinates: Kanevas's axes are Éneria's (settled by reading, proven by the fixtures)** | `adr/ad-etoiles-4-coordinates.md` | in force |
| AD-etoiles-5 | **The fixtures are drawn by Éneria's own generator on a neutral seed; no Éneria data enters** | `adr/ad-etoiles-5-the-fixtures-are-drawn-by-eneria-s.md` | in force |
| AD-etoiles-6 | **The service reads the draw through the core; the cache key gains the exclusions; the shape of the answer is unchanged** | `adr/ad-etoiles-6-the-service-reads-the-draw-through-the.md` | in force |
| AD-etoiles-7 | **The density keeps its field and changes its meaning; existing galaxies are converted once** | `adr/ad-etoiles-7-the-density-keeps-its-field-and-changes.md` | in force |
| AD-fond-1 | **The galaxy's background is a canvas layer under the drawing, from one pure file, with named constants** | `adr/ad-fond-1-the-galaxy-s-background-is-a-canvas.md` | in force |
| AD-galaxie-systemes-1 | **The core owns the classes, their colours and the draw from a key; the browser and the services keep no list** | `adr/ad-galaxie-systemes-1-the-core-owns-the-classes-their-colours.md` | in force |
| AD-galaxie-systemes-2 | **`GET …/blocs` carries the drawn star as a tuple of four; the cache keeps the same key** | `adr/ad-galaxie-systemes-2-get-blocs-carries-the-drawn-star-as.md` | in force |
| AD-galaxie-systemes-3 | **The opening view fits the known zone as the reader reads it; the grid and the empty state follow it** | `adr/ad-galaxie-systemes-3-the-opening-view-fits-the-known-zone.md` | in force |
| AD-galaxie-systemes-4 | **Names collapse by priority in one pure function** | `adr/ad-galaxie-systemes-4-names-collapse-by-priority-in-one-pure.md` | in force |
| AD-liens-1 | **The link is written by the one writer of the system, in the same transaction and with the same tokens** | `adr/ad-liens-1-the-link-is-written-by-the-one.md` | in force |
| AD-liens-2 | **The reading returns the link only under both guards, as `{id, titre}`; the raw `fiche_id` never leaves** | `adr/ad-liens-2-the-reading-returns-the-link-only-under.md` | in force |
| AD-liens-3 | **« Sur la carte spatiale » is a block a tool adds to the sheet through its declaration, computed under the reader's guards** | `adr/ad-liens-3-sur-la-carte-spatiale-is-a-block.md` | in force |
| AD-liens-4 | **« Illustrer la fiche » renders on the server and adds the file through the media library** | `adr/ad-liens-4-illustrer-la-fiche-renders-on-the-server.md` | in force |
| AD-masquer-1 | **One predicate decides if a system is readable, and every read uses it** | `adr/ad-masquer-1-one-predicate-decides-if-a-system-is.md` | in force |
| AD-modes-1 | **One pure module decides the modes; the address wins over the memory, the role wins over both** | `adr/ad-modes-1-one-pure-module-decides-the-modes.md` | in force |
| AD-modes-2 | **Consult is the controls of the page moved into the map; hover and « choose a system » are view state** | `adr/ad-modes-2-consult-is-the-controls-of-the-page.md` | in force |
| AD-modes-3 | **Travel composes the trip calculation; it adds no rule and no field** | `adr/ad-modes-3-travel-composes-the-trip-calculation.md` | in force |
| AD-modes-4 | **Create / edit gates the writes by mode as well as by role, and every write keeps its own door** | `adr/ad-modes-4-create-edit-gates-the-writes-by-mode.md` | in force |
| AD-nuit-1 | **The night side is drawn from three keys of the table, by the pass that already shades the body, and no body without them changes** | `adr/ad-nuit-1-the-night-side-is-drawn-from-three.md` | in force |
| AD-outils-1 | **Two files of tools, the tools only compose the writers, and the GM is the only role that has them** | `adr/ad-outils-1-two-files-of-tools-the-tools-only.md` | in force |
| AD-outils-2 | **Names and coordinates in, data out; the version of what was read comes back as the precondition** | `adr/ad-outils-2-names-and-coordinates-in-data-out.md` | in force |
| AD-outils-3 | **The agent sees what a GM sees, and nothing else; a hidden thing is the same silence as an absent one** | `adr/ad-outils-3-the-agent-sees-what-a-gm-sees.md` | in force |
| AD-outils-4 | **The anchoring is a gesture of its own, and every write on a drawn system is the same anchoring** | `adr/ad-outils-4-the-anchoring-is-a-gesture-of-its.md` | in force |
| AD-outils-5 | **The MCP exposure is that of `kanevas-synchro`, and the proof is made through it** | `adr/ad-outils-5-the-mcp-exposure-is-that-of-kanevas.md` | in force |
| AD-pleinecran-1 | **Detail built by `kanevas-carte-rendu-plein-ecran`: full screen is one pure state and one hook; the zoom range is two pure functions per map** | `adr/ad-pleinecran-1-detail-built-by-kanevas-carte-rendu-plein.md` | in force |
| AD-pleinecran-2 | **`CommandesCarte` is a frame of floating places, filled by whoever owns the control; the panel floats** | `adr/ad-pleinecran-2-commandescarte-is-a-frame-of-floating-places.md` | in force |
| AD-reglages-1 | **The settings object is the core's; the service stores an override and never completes it** | `adr/ad-reglages-1-the-settings-object-is-the-core-s.md` | in force |
| AD-reglages-2 | **The generator version: the row, a legacy constant, a core list** | `adr/ad-reglages-2-the-generator-version.md` | in force |
| AD-reglages-3 | **What can move a star, and what cannot, by construction** | `adr/ad-reglages-3-what-can-move-a-star-and-what.md` | in force |
| AD-reglages-4 | **The count before « Appliquer » is one core call per drawn system, over a bounded extent** | `adr/ad-reglages-4-the-count-before-appliquer-is-one-core.md` | in force |
| AD-reglages-5 | **Writes: one token, one transaction, the confirmation carried by the request** | `adr/ad-reglages-5-writes.md` | in force |
| AD-reglages-6 | **The catalogue of aspects: overrides per type, merged in one function, picture only** | `adr/ad-reglages-6-the-catalogue-of-aspects.md` | in force |
| AD-reglages-7 | **The sample systems: three fixed inputs, redrawn by the core in the browser** | `adr/ad-reglages-7-the-sample-systems.md` | in force |
| AD-reglages-8 | **Routes, codes, migration, the entry** | `adr/ad-reglages-8-routes-codes-migration-the-entry.md` | in force |
| AD-rendu-1 | **Geometry of the drawing is pure functions of the browser; no size depends on the zoom** | `adr/ad-rendu-1-geometry-of-the-drawing-is-pure-functions.md` | in force |
| AD-rendu-2 | **One migration, and nothing else is stored** | `adr/ad-rendu-2-one-migration-and-nothing-else-is-stored.md` | in force |
| AD-rendu-3 | **The core draws the vocabulary of the correspondence table; the core accepts core keys only, and says what it does not know** | `adr/ad-rendu-3-the-core-draws-the-vocabulary-of-the.md` | in force |
| AD-rendu-4 | **A portrait is the reference's painted thumbnail of the system (the star's edge on the left, the bodies in a row, the scene « system » of the renderer's decision, AD-149 of the renderer, adopted, composed from the guarded read; no image route, no stored picture. Amended by: it replaces « the map drawn small »** | `adr/ad-rendu-4-a-portrait-is-the-reference-s-painted.md` | in force |
| AD-rendu-5 | **The background is deterministic and derived, drawn in tiles; it carries no data** | `adr/ad-rendu-5-the-background-is-deterministic-and-derived-drawn.md` | in force |
| AD-rendu-6 | **Colours of the drawing: tokens for the interface and the types, data for what the GM sets** | `adr/ad-rendu-6-colours-of-the-drawing.md` | in force |
| AD-rendu-7 | **Modes, address and full screen are one small state, read from the address** | `adr/ad-rendu-7-modes-address-and-full-screen-are-one.md` | in force |
| AD-rendu-8 | **The format of the atlas grows by optional fields only; the report grows with it** | `adr/ad-rendu-8-the-format-of-the-atlas-grows-by.md` | in force |
| AD-rendu-9 | **The galaxy draws stars by their class, defined systems by their record** | `adr/ad-rendu-9-the-galaxy-draws-stars-by-their-class.md` | in force |
| AD-sorties-1 | **`lireSorties` gains `distance` and `type_lien`, taken from the route it already reads** | `adr/ad-sorties-1-liresorties-gains-distance-and-type-lien-taken.md` | in force |
| AD-sorties-2 | **The arrow and the type are pure functions of the browser** | `adr/ad-sorties-2-the-arrow-and-the-type-are-pure.md` | in force |
| AD-sorties-3 | **The route colours are four tokens read by CSS class; the halo is an SVG gradient** | `adr/ad-sorties-3-the-route-colours-are-four-tokens-read.md` | in force |
| AD-systeme-1 | **The port reproduces the *structure*, not the pictures** | `adr/ad-systeme-1-the-port-reproduces-the-structure-not-the.md` | in force |
| AD-systeme-2 | **One flat answer from the core, mapped one to one onto the rows** | `adr/ad-systeme-2-one-flat-answer-from-the-core-mapped.md` | in force |
| AD-systeme-3 | **`lireInterieur` is the one read of an interior; the hexagon is the address** | `adr/ad-systeme-3-lireinterieur-is-the-one-read-of-an.md` | in force |
| AD-systeme-4 | **The route, the address, the migration** | `adr/ad-systeme-4-the-route-the-address-the-migration.md` | in force |
| AD-systeme-5 | **E-23 is a list until `-carte`** | `adr/ad-systeme-5-e-23-is-a-list-until-carte.md` | in force |
| AD-zones-illustrations-1 | **The illustration of a formation is a pure list of drawn primitives, composed in the browser from the formation, and painted as SVG by a thin component** | `adr/ad-zones-illustrations-1-the-illustration-of-a-formation-is-a.md` | in force |
| AD-zonesroutes-1 | **`affichage_defaut` is one more field of the existing zone doors, and nothing else** | `adr/ad-zonesroutes-1-affichage-defaut-is-one-more-field-of.md` | in force |
| AD-zonesroutes-2 | **« Zones » is a state of the screen, kept by the browser, applied to the drawing only** | `adr/ad-zonesroutes-2-zones-is-a-state-of-the-screen.md` | in force |
| AD-zonesroutes-3 | **One table for the tint of a zone and one for the stroke of a route, both pure, both in tokens** | `adr/ad-zonesroutes-3-one-table-for-the-tint-of-a.md` | in force |
| AD-zonesroutes-4 | **The name of a zone is placed inside its polygon by the labels' pass** | `adr/ad-zonesroutes-4-the-name-of-a-zone-is-placed.md` | in force |
