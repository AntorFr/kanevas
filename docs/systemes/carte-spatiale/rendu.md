# Rendering

The two maps drawn at the level of the reference: geometry, Rust core, colours, background and the atlas format.

Part of the [spatial map](../carte-spatiale.md).

## Scope of the rendering

After the atlas of Éneria entered Kanevas 0.44, the drawing of the map is « very far » from the reference map of Éneria
(« Clyra does not look like our Clyra »). The bar is Monsieur's: **the same allure, and more beautiful**, judged side by side
(the reference document's own bar, kept outside this repository). First **parity** with the reference map, then « more beautiful ». The data are right
(same bodies, orbits, hours, same drawn stars for the seed): what is wrong is the **drawing**, the **use** and a few **formats**.
Nothing of Éneria enters this repository (AD-131): captures, atlas and comparison tables stay in its private repository; fixtures stay neutral.

- **B-113** — *Scale.* A body of a system map is drawn at a size proportional to the orbit spacing (the reference scale: a body is about half
  an orbit at most, a star far less than today), with a minimum that stays readable and **no growth with the zoom**; a star's corona
  does not swallow its neighbours. *(P-27)*
- **B-114** — *Each body its own look.* A body is drawn from **its own settings**: the core accepts the vocabulary of the GM's catalogue of
  settings through a **correspondence table** (same name and another meaning are converted, never copied: sea, clouds, caps, relief),
  named palettes, a seed per body (no two clones), rings only when set, the lit side turned toward the star and the picture tinted by its light.
  A setting the core cannot render is reported by the import, never silently dropped. *(P-27, P-30)*
- **B-115** — *Dressing of a system.* The map shows the name of every body and of every jump point (a name is never hidden by a corona),
  each jump point with an arrow toward the neighbour, its distance and the colour of its route by type, the transition zone as a dashed circle with a glow and a legend, hour marks, belts as grains of rock along the ring, clouds as soft gas of their own colour with rocks drawn as asteroids,
  a starfield background. Companions: the planets of a companion star turn around **it**. The orbit of **each** body is traced at its own
  distance (a ring per body, not regular rings; a moon's distance follows its rank around the planet; amends AD-carte-3's regular rings); a
  station or any body round a planet sits at its **hour** around it (B-122), as a small mark, never a fixed angle. Sites in orbit are not
  a drawing of their own (the atlas sends them as bodies). *(P-27)*
- **B-116** — *Comets.* A comet is drawn with its tail turned away from the star (longer near it) and its **trajectory** (a very long ellipse from its
  perihelion, the star at a focus, in the sense of its settings), the chosen one highlighted. *(P-27)*
- **B-124** — *The night side.* A body that sets them shows its **cities** (lights on the night side) and its **glow** (the bioluminescence of
  a living world: Clyra II, Méridia-7, Ithara-8, Zeltrux III in the reference) with a strength setting (`force_lueur`); both are drawn by the core
  from the body's settings, on the side turned away from the star, in the illustration and on the map. *(P-27, P-30)*
- **B-117** — *The galaxy drawn.* A drawn star shows its class and size. A **defined system** carries a **star class** (those of the drawn
  stars and of the reference) and a **continuous size**, and is drawn like a drawn star of that class; with no class given, it is drawn from
  its key and its size, never one default for all (the variety of the systems is the point). An optional **free colour**, as data (the GM's
  sheet or the atlas), takes precedence over the class: « if the lore says a star is violet, it can be drawn ». Vortexis is its class and
  its colour, not a class of its own. The opening view shows the whole known galaxy, with names; grid limited to the known zone; readable
  in both themes. **The background aggregates with the zoom**: dust tiles of 700 px; detail veils (three per tile, then two, then one as the
  zoom goes out); large tinted regions in tiles of 3200 px fading in under the middle zoom (eight hues); the ambience of a zone from its
  colour, never from a hidden system. *(P-28)*
- **B-118** — *Zones and routes.* Each zone of the galaxy (the polygonal areas; the rings and clouds of a system are called *formations*) has a colour and a switch **« Affichée à l'ouverture de la carte »** (`affichage_defaut`, the GM's, with the
  reference's values for the atlas: the asteroid belt and the pirates shown, Vael'Korr and the Ancients hidden); the map offers « Par défaut / Toutes / Aucune » (a screen state). A route is drawn in the colour and stroke of its type (public, private, pirate…); the labels of the types
  keep « Privée » (a type) and « MJ seul » (a visibility) apart (the reference confuses them). Touching the **void** of a zone selects nothing (it opens no form);
  on a system map, a click on a formation (ring, cloud) opens its panel, with its illustration (B-119). *(P-28)*
- **B-119** — *Navigate by previews.* From the galaxy panel, the portrait of a system opens it (« Enter the system »), as does a double click; from
  a system, a jump point shows the neighbour's portrait and enters it; « Galaxy » and « Another system » leave it; a body shows its illustration
  and its text. A body or a system has an address that can be shared (deep link, P-29 « Share a place »). The **portrait** of a system is the reference's painted
  thumbnail (the star's edge on the left, the bodies in a row), composed from the guarded read so that no hidden body leaks. The panel of a
  **formation** of a system (a ring: belt; a cloud: nebula; a cloud with a lens: anomaly) shows the **illustration** of its family, drawn by the
  browser from the formation's own settings (its veil, the lens of an anomaly: optional keys of the formation's `parametres`, B-122). The distance shown is from the system that is open (not from a fixed one). A player reads the public text
  of what she reads (the reference withholds it: a defect, not kept). *(P-28, P-29 « Share a place »)*
- **B-120** — *Full screen.* Both maps open in the whole window; controls and panel float over the map. The zoom is not capped at 0.5×–4×: it
  goes from the fit of the known zone to the detail of a body. *(P-27, P-28, P-29 « Share a place »)*
- **B-121** — *Modes.* The controls sit **inside the map** and the list shown depends on the **mode**: consult (default: search, names, routes, zones,
  recentre), travel simulation (the reach of a jump is Kanevas's: 5 + 5 × engine), and create / edit (GM outside Player mode: place, route, zone,
  move bodies). The mode « factions » stays with `kanevas-factions`. The display choices (names, orbits, hours, the mode) are remembered **by
  browser**, never in a datum of the game. *(P-28, P-30)*
- **B-122** — *The atlas format says what the atlas knows.* Moon types beyond rocky/ice/lava, the star a formation or a point turns around, an hour around
  a planet, the veil of a system, the class, size and free colour of a defined system, a star's state « vanished » (a star gone, as Arkhan,
  drawn as such, not as an ordinary star: a key of its `aspect`), the veil and the lens of a formation (an atlas `zones[]` entry) are fields of the format. *(P-30)*
- **B-123** — *The atlas looks like the reference side by side.* The recipe plays at the same framing both maps (Lybrata, Clyra, Éneria, Gamma, Sol,
  Ophyra, plus Alpha Centauri; the illustrations of Clyra II, Clyra IV, Éneria Prime, Jupiter) and Monsieur judges. The recipe adds three
  sets at the same framing: 50 systems drawn on the trial galaxy (seed `eneria-1`, taken at a regular step, four per sheet), the default galaxy,
  and the galaxy with its zones, in GM mode and in Player mode (the trial galaxy is made visible to players for the comparison). *(P-27, P-28, P-30)*

## P-27 — Read a system as a map (Antor, GM; Léa, Player — this part)

Antor opens Clyra from the galaxy: the map takes the whole window below the header over a starfield (B-120); he presses « Plein écran » to have the header and the sidebar covered too, zooms to a body with « + » or the wheel, and leaves with Escape, back at his scroll position (on a phone that refuses the API, the map takes the window by layout). The star is a modest disc with its halo; the
bodies are at the scale of the orbits (B-113), each with its allure: a violet world with turquoise glow, a giant with its rings turned toward the
sun, a belt as grains of rock, a nebula as a soft orange gas with asteroids; the sky behind is tinted by the system's veil and the twelve hours are marks on its rim. The names are there, never hidden by the corona. *Moment fort:* the
comet of the system crosses the transition zone on a long ellipse, tail away from the star; he chooses it, its trajectory turns gold, its illustration
and text open in the panel. A jump point shows an arrow, « 3 cases » and the colour of its route; he clicks it: the neighbour's portrait, « Enter the system ». Léa, on her
phone, sees the same map with what she may read. *Failure path:* a setting the core does not render is named in the import report; a comet whose perihelion is missing or too large is drawn with a bounded perihelion, one on its star has its tail straight up, and none is ever hidden (no body has a secret); a hidden system is
absent for Léa, and so are its name and its route; an invalid veil or a belt without rocks changes nothing but the tint and the grain count, with no error; a map that does not load shows « La carte ne peut pas s'afficher ici. » and « Réessayer », and a lost connection shows « Connexion perdue. » on the map and disables the writes, as in P-28.

## P-28 — Cross the galaxy (Antor, GM; Léa, Player — this part)

The galaxy opens on the whole known zone, centred, with the names of the defined systems, differing in size and colour; the drawn stars show their class.
In the map, Antor chooses « Zones » (all, none, default) and sees the Pirates zone in red, routes in the colour of their type; he types « Lyb » in the
search and the map goes there. *Moment fort:* he double-clicks a system: it opens on its map; « Galaxy » brings him back to where he was. In « Voyage » mode he
picks two systems and reads the duration by engine; Léa has « Consulter » and « Voyage », and a link he copied in `?mode=voyage` opens there. On a system map the same mode offers a jump point's card as arrival. *Failure path of the travel:* a lost connection or a server failure says so and keeps the choices; a jump beyond the reach says so, two identical systems or no path say it too, and the choices stay. Léa sees only what the GM lets her see (B-97). *Failure path:* a hidden zone does not hide the routes that cross it from the list; no system → the empty sky says so. *Plein écran* works as in P-27 of this feature (`kanevas-carte-rendu`, not the battlemap's), and « + » stops at 3 times the reference scale. She opens a system's panel and reads its star, « Étoile de classe G — jaune », with no field to change. She too has « Zones », opens the map on the zones the GM marked to open with it, reads the type of a route from its colour and its title (the map has no legend), and a click in the void of a zone selects nothing. *Other failures:* a zone block that does not arrive → « Impossible de charger une partie de la carte. »; a map that does not load shows « La carte ne peut pas s'afficher ici. » and « Réessayer », with no full-screen button; a lost connection shows « Connexion perdue. » on the map and disables the writes.

## P-29 — Share a place (Léa, Player; Antor, GM — this part)

*(This id is shared with « Play remotely » of `kanevas-battlemap`, further down: the two are cited by their title where it matters.)*

1. On the system map (E-23), Antor selects Clyra II: its panel opens.
2. In the panel he presses « Copier l'adresse » (E-23): the toast « Adresse copiée. » confirms; the address carries the body's `cle` and never the player mode.
3. He sends it to Léa, who opens it (signed in, with a role in the universe): the system of Clyra opens with Clyra II chosen and its panel open, floating over the map (a bottom sheet on her phone); Escape closes it, the map stays where it is, and she can go to full screen and zoom on the body from there. *Moment fort:* the link lands on the body, not on the galaxy.

*Failure paths:* the browser refuses the clipboard → the address is shown in the panel to copy by hand, no toast; the system is hidden from Léa, unknown, or she has no role in the universe → « Page introuvable. », byte for byte like an unknown one (no body has a secret of its own: a body is unreadable only when its system is); a `cle` that is no body of a readable system → the same « Page introuvable. »; Léa not signed in → she is sent to the sign-in page and, once signed in, lands on the home page: no return address is kept, she opens the link again.

## The rendering screens

> Scoping proposed on  (`epic/kanevas-carte-rendu`), from Monsieur's request: the two maps at the level of the reference map, then above it
> (B-113 to B-123, P-27 to P-30). **No new screen**: E-21 (galaxy) and E-23 (system) are amended; E-24 (settings) and E-9 are unchanged. The visual bar is the
> reference map drawn side by side (B-123); the reference captures stay in the private repository, never here (AD-131).

## Information architecture of the rendering

| Screen | Reached from | What changes |
|---|---|---|
| E-21 Galaxy | the tool, a shared link | whole window; opening view on the known zone; drawn stars by class and size, defined systems by their class, continuous size and free colour (B-117); starfield and tints; modes; zone control; previews; double click opens a system |
| E-23 System | E-21 (panel « Enter the system », double click, a jump point's preview), a shared link, a sheet's block | whole window over a starfield; bodies at the scale of the orbits, each with its own orbit traced, cities and glow on the night side (B-124); a click on a zone opens its panel with its illustration; names, jump points with arrow, distance, route colour; belts, clouds; comets with tail and trajectory; modes; the body and jump-point previews; deep link to a body |

## Roles × screens of the rendering

| Screen | Player | GM | GM in Player mode | No role |
|---|---|---|---|---|
| E-21 | consult and travel modes; zones control; never the zone switch; previews of the systems she reads | all modes; zone switch | as Player (no switch) | « Page introuvable. » |
| E-21, group « Étoile » of the system dialogue | — (absent, no field) | all fields | absent, as Player | « Page introuvable. » |
| E-21, star of a system's panel | the star of the systems she reads | the same | as Player | « Page introuvable. » |
| E-23 | consult and travel; preview of readable neighbours only (a secret neighbour draws no jump point, as today); select a formation and read its panel with its illustration; « Copier l'adresse » in the panel of a body | all modes; « Copier l'adresse » | as Player; « Copier l'adresse » without the mode | « Page introuvable. » |

## States (E-21 and E-23)

| State | Text |
|---|---|
| empty | E-21 with no readable system and no drawn star in the blocks read: « Le ciel est vide ici. » (the map centres on the origin; for the GM outside Player mode « Placer un système » stays in reach, no second text); E-23 unchanged |
| loading | « Chargement du système… » as E-23; then the sky and the bodies with their low-resolution illustration are drawn **together** (the sky is never drawn alone, never after) |
| error | » and « Réessayer » (the list of bodies / systems stays under the container in the page, as the text alternative); a portrait not arriving: the card shows the name and the distance only |
| offline | unchanged (« Connexion perdue. », writes disabled) |
| refusal | not readable: « Page introuvable. »; the mode « Create / edit » is simply absent for a non-GM |
| full screen refused | the browser refuses (iPhone): the map takes the whole viewport by layout, same controls |
| long content | a galaxy of hundreds of systems: every name is written while « Noms » is on, clouds aggregate; 12 bodies with 4 moons: every star and planet is named even with no free place, the other names move, shorten or hide |

## Criteria

- Given the same system as the reference, the captures of E-23 at the framings of B-123, in light and dark theme, desktop and 390 px, are laid side by side with the reference's and Monsieur judges the allure the same or better.
- Given Clyra, a body is at most about half an orbit wide, a star is far smaller than before, and stars, planets and moons grow with the zoom, as on the reference and contrary to B-113.
- Given a planet set with a sea level, clouds, caps and relief, the core receives the converted values of the correspondence table; a setting it cannot render appears in the import report (B-114).
- Given a comet, its tail turns away from the star and is longer near it; choosing it draws its whole trajectory in gold (B-116).
- Given a jump point towards a neighbour 3 hexagons away by a pirate route, the map shows the arrow, « 3 cases » and the pirate colour (B-115).
- Given the galaxy opened, the zones shown at the opening are in view with the names of the defined systems; « Zones » set to « Rien » hides every tint and keeps the routes in the list (B-117, B-118).
- Given a double click on a system, it opens on its map, and « Galaxy » returns to the same view (B-119).
- Given the galaxy of a neutral fixture opened, a starfield (dust and veils) is drawn under the systems and the routes, the same at every reload; zooming out under 0,4 fades large tinted regions in, and under 0,15 one detail veil per tile remains with the dust (B-117, AD-fond-1).
- Given a zone the reader cannot read, no veil takes its tint; two readers of the same zones see the same sky (AD-fond-1).
- Given Léa on a phone, the map takes the whole window, the controls float and stay reachable by thumb (44 px targets), no horizontal scroll (B-120).
- Given Léa (Player), the mode switch offers « Consulter » and « Voyage » only, and a link in `?mode=edition` opens « Consulter » (B-121).
- Given a neutral galaxy of two zones, one with `affichage_defaut` false and a pirate zone true, the map opens without the first; « Tout » shows it, « Rien » hides both, keeps every route and system in their lists and in the search, and a selected zone stays drawn (B-118, AD-zonesroutes-2).
- Given the pirate zone, it is tinted and outlined red (each of the six colours sets one tint, filled and stroked); a pirate route is red and thicker, a public one gold and solid, a private one violet and dashed, any other type grey; the map has no legend (B-118, AD-zonesroutes-3).
- Given a click in the void of a zone, nothing is selected and no form opens (in create / edit mode the action of the mode still runs); a click on its outline or its name selects it (B-118).
- Given a zone not shown at the opening that the reader turns on, its name is written at its anchor at every zoom; a zone shown at the opening has no name on the map (B-118).
- Given the GM in the zone form, « Affichée à l’ouverture de la carte » is on by default and reopening the map applies it; a Player reads the default through « Zones » and never sees the switch (B-118).
- Given a defined system with a class and a free colour, the galaxy draws it as a star of that class tinted by the colour; with no class, two systems of different keys differ (B-117).
- Given a world with cities or glow, the night side shows them and `force_lueur` changes the strength (B-124).
- Given a click on a belt of a system, its panel shows the illustration of its family (B-119).
- Given a secret system, neither its portrait, nor its jump point, nor its name is reachable by a Player through any preview or address.

Cross-check: B-113 to B-116 → E-23; B-117, B-118 → E-21; B-119 → E-21, E-23 and their routes (the portrait is the existing read `lireInterieur` of a readable system only; the distance and colour come from `lireSorties`, which gains two fields); B-120, B-121 → both; B-122 → the import API (no screen, P-30); B-123 → the recette (P-30).

## What the atlas format adds to E-23

No new control. The format's fields (`docs/systemes/carte-spatiale.md`, « Atlas format ») reach the existing canvas; the only **new texts** are two: the list line « Étoile disparue · <class> » and the section title « Lieux » in a body's dialog (« dialog » is the panel opened by a click on a body; the « Voir l'illustration » dialog is another object and is named so). « Lieux » is the title of this section only: the things listed are the **elements** of the map, and the sidebar entry « Lieux » of the sheets of type Lieu is unrelated. Both are French like every label of E-23; « Lieux » is absent when a body has none (its empty state is no section), and the line has no empty state.

| Case | Drawing (pure functions of `carte-geometrie.ts`, AD-rendu-1; no size depends on the zoom) |
|---|---|
| planets of a companion (`etoile_rang` > 0) | the planet's orbit is traced round **its** star, at the planet's own distance and hour from it, and the planet is drawn there; the orbits of the companion's planets never cross the main star's by construction of the centre; a planet and its moons stay a tight couple (the moons keep their small circle round the planet) |
| a moon, a station or any body round a planet | a **small mark** on a circle round its planet, at the body's `heure` (12 at the top, 3 at the right, as the hours of the map), the circle's radius following the rank around the planet; never a fixed angle; at most the body's own drawn size, never larger than a quarter of its planet's; its label follows the placement pass of AD-carte-4 |
| a star gone (`aspect.disparue`) | a **dim remnant**: the star's disc at a fifth of its usual brightness as the eye reads it (the core multiplies the encoded colour by 0.04), no corona and no light cast on the bodies (the bodies of that star are drawn on the unlit face as with no star), its name kept; the line of the list of bodies (the text alternative of the map, « Corps (n) ») reads « Étoile disparue · <class> » and **replaces** the type text of that line, whatever the star was (« Étoile jaune » or « Compagne · … »: a companion gone loses « Compagne »); in the illustration dialog the picture is the remnant, never the ordinary star |
| a formation's veil / lens | drawn by `-zones-illustrations` from the keys; this tranche only writes and validates them |
| the places of a body (CS-9) | the elements put **on** a body (`sur` = its `cle`) that do not orbit it are not drawn on the map (one that orbits, a station, a ship or an asteroid field, or with `autour`, is drawn round it): they are listed under « Lieux » in the body's dialogue, in the order of their name, each a link to its sheet when the reader reads it; the section is absent when the body has none; a reader sees only the elements she reads (`sqlElementLisible`), never a count of hidden ones |

States and roles are those of E-23 (nothing is written by the screen; the GM in Player mode reads what a Player reads). What the tranche adds:

| Case | Reads |
|---|---|
| « Lieux », while the system loads | the section is not shown: it appears with the dialog's content, read in the same answer as the body (no spinner of its own); an error is the dialog's own |
| « Lieux », many or long | one line per element, in the order of the name, the name truncated at 80 characters as everywhere; the section scrolls with the dialog, no cap and no « n more » |
| « Lieux », an element « Réservé au MJ » | a Player (Léa) never sees the line, and a body whose only elements are reserved shows no section for her; the GM outside Player mode sees the line with the badge « MJ seul » |
| « Étoile disparue · <class> » | no empty state: the line always exists for a star that is gone, and its class is the key's, or the usual « Drawn from the key » |

Criteria by role: given Léa (Player) and a body with one public and one reserved element, her dialog lists the public one only; given Antor (GM), both, the reserved one badged; given Léa, a star gone reads « Étoile disparue · <class> » like for Antor. The criteria hold in both themes and at 390 px (the moons' circle and the dim remnant are the same drawing).

The mock-ups `e23-carte-systeme.html` (a moon at a fixed offset) and `e23-liste-corps.html` (no « Étoile disparue » line) predate this tranche and show neither the hour nor the remnant nor « Lieux »: the text above is what is tested.

Criteria (this tranche):
- Given a fixture system of two stars, the planets of the second turn around it, the orbit traced round it.
- Given a moon with `heure: 3`, it sits at the right of its planet on the small circle; with `heure: 9`, at the left; two moons of ranks 0 and 1 are on two circles.
- Given an `etoiles[]` entry with `etat: "disparue"` (stored as `aspect.disparue`), the star is drawn dim, with no corona, and its list line says so; an ordinary star of the same class is not.
- Given a body with two elements put on it that do not orbit it, its dialogue lists them under « Lieux » and the canvas has no mark for them.

## Drawing the two maps

Epic of its own after `kanevas-carte-spatiale` (v0.44): **one migration (three columns added, two changed, AD-rendu-2), no table, no new screen** (E-21 and E-23 amended, `docs/systemes/carte-spatiale.md`). It details B-113 to B-123 and amends, by name, the rules the parity contradicts (table at the end).
**Numbering note:** two decisions bear the number AD-149 (the token API of `kanevas-synchro`, and the renderer's of `kanevas-carte-spatiale`); both are headed with their subject, and every citation of the renderer's in this epic says « AD-149 (renderer) » (the code comments and the tests keep the bare number, which names the renderer in `rust/` and the token API in `src/routes/`). Identifiers: `AD-rendu-n` (they detail AD-139, AD-140, AD-142, AD-carte-1 to 5, AD-etoiles-6, AD-131). « T-4 » (routes) and « T-10 » (the galaxy tool's interface) are **this repository's** rules, amended by name in the table at the end; any other number found in the reference document (Éneria's) is **its own**, never this repository's.

**Proof (AD-131 respected).** (1) Rust: the table's measured-value tests, `dessiner_astre` determinism, each new key bounded. (2) Node: `lireSorties` (distance, type, same silence for a hidden neighbour), the import report (`non_rendu`, byte-identical replay of the old format), the migration and the writers' scans. (3) Browser, pure functions: scale, belt grains, comet trajectory, tiles of the background at the three levels, mode by role and address. (4) Screens: lots in `docs/guides/tests-ecran/` as the repository's rule wants, **one proof per effect through its door first**, the screen keeping only what is seen (the previews, the full screen, the mode switch). (5) **The recette** plays the side-by-side comparison at the framings of B-123, the 50 drawn systems included, Éneria rendered in Chromium from its own clone and Kanevas from the branch, and Monsieur judges; a comparison not played is **not** a pass (« not played for lack of a private repository » is not an accepted outcome: the repository is readable from the pods). Captures of the reference never enter this repository.

**Rules amended by name (the parity contradicts them).**

| Rule | Where | Amendment | Slice |
|---|---|---|---|
| Sky colours are tokens only | E-23 | + data colours (zone tint, `voile`, aspect); route colours as constants of the drawing (AD-rendu-6) | dressing of a system |
| Rings regularly spaced; engine's random ring | AD-carte-3, AD-carte-1 | spacing from the scale of AD-rendu-1; ring only when set (AD-rendu-3) | scale / aspects |
| Regular rings of orbits | AD-carte-3 | the orbit of each body at its own distance (B-115) | dressing of a system |
| Lights of the night side stay out | the portage of the epic | lifted: cities and glow with `force_lueur` (B-124, AD-rendu-3's keys) | aspects |
| Zoom 0.5×–4× | AD-carte-3, E-21 | widens to the fit of the known zone (AD-rendu-9) | galaxy |
| Class and size of a drawn star not shown | AD-etoiles-6 | shown (AD-rendu-9) | galaxy |
| No colour per route type | T-4 | by type through tokens (AD-rendu-6) | dressing / galaxy |
| Controls outside the map | T-10, E-21, E-23 | inside the map, by mode (AD-rendu-7); the rule « write controls only with `niveau: 'mj'`, absent in Player mode » is **kept** | modes |

**A comet's pose.** The illustration (`ciel::comete`) and the photograph (`ciel::comete_photo`) of a comet take one pose drawn from its seed, as the reference's `scene_comete` does: the side of the tails (+1 under 2/3 of the draws), their angle (−5° to 65°) and the view (0 to 0.9), read by the one function `ciel::pose` from a stream of its own, `hache(graine ^ SEL_POSE)`, and shown to Rust alone by `rendu::pose_comete` and the example `poses_cometes`. A `vue` of the aspect overrides the view (`"profil"` gives 0, `"face"` 1). The pose no longer follows `sens`, which the system map still draws as the trajectory; `comete_dessus` and the map keep their bytes (AD-comete-pose-1 to 3). `VERSION_RENDU` is 6; the before / after sheet is `scripts/planche-cometes.mjs`, `docs/maquettes/comete-pose.md`.

## Data of the rendering

The drawing of the spatial map is read from existing rows: **one migration, no table: three columns added (`swn_zones.affichage_defaut`, `swn_systemes.voile`, `swn_systemes.classe`) and two changed (`swn_systemes.taille`, `couleur`, which rebuilds the table)**; everything else is a
vocabulary (what the core accepts in `aspect`) and a format (what the atlas import carries). Nothing of Éneria enters this repository (AD-131): the
table below is written with neutral names; the script that converts Éneria's `astres.yaml` stays in its private repository.

**Columns (migration of the slice, number assigned at merge, AD-51).**
- `swn_systemes` — **a defined system carries its star** (B-117, Monsieur ): `classe` (text, nullable: a star class of the core, the ones the drawn stars
  and the reference use; null = drawn from the key and the size, never one default), `taille` (real in [0, 1], continuous; replaces `petite`/`moyenne`/`grande`)
  and `couleur` (text, nullable, `#rrggbb`: a free colour, which takes precedence over the class; replaces the six palette names). Vortexis is a class and a colour.
  The migration rebuilds the table (`-- migrate: sans-cles-etrangeres`): each old size and each of the six names maps to a value fixed and tested in the slice,
  a replay of an old atlas gives the same drawing as the migrated row. Written by the existing writers (`ecriture-systeme.ts`, the atlas import) and the
  system's existing dialogue (three fields), never by a screen of its own.

  **Conversion table (`kanevas-carte-rendu-galaxie-systemes`, tested line by line).** Size: `1` → 0.15, `2` → 0.45, `3` → 0.75, `4` → 0.9, `5` → 1
  (the aliases `petite`, `moyenne`, `grande` of the writers and of the old atlas give 0.15, 0.45 and 0.75). **The whole number `1` is read as the old size (0.15), never as the maximum**: a writer that wants the largest star sends a number below 1 (the dialogue sends at most 0.9999); `0` and every other number in (0, 1) are read as given. Colour: `accent` → `#8b9bf0`, `table` → `#3fc79a`,
  `ambre` → `#f2a33c`, `danger` → `#ec7b6f`, `clair` → `#ebecf0`, and `neutre` (the old default, « no colour chosen ») → null; the six names stay accepted as aliases
  by the writers and give the same values. `classe` of a migrated row is null (drawn from its key and its size). The three other columns of the slice are written by
  other slices: `voile` (`#rrggbb`, nullable, by the atlas import) and `swn_zones.affichage_defaut` (by the zone routes).
  **Classes** (the core lists them, `classes_etoile()`): `M`, `K`, `G`, `F`, `A`, `B` (the drawn stars') and `V` (the reference's yellow-green); a class carries a label and
  a colour of the core (`M` `#ff8f70`, `K` `#ffb870`, `G` `#ffe08a`, `F` `#fff4d6`, `A` `#dfe9ff`, `B` `#a9c4ff`, `V` `#d6f08a`). **Size of a drawn star on the scale of a
  defined one:** `taille = (t − 0.65) / 1.45` for the core's drawn size `t` in [0.65, 2.1]; anchoring a drawn system (`ancrerTire`) writes that value and its letter as
  `classe`, so anchoring never changes how the star looks. **Class drawn from the key:** `classe_de_cle(cle, taille)` of the core is `lettre_de(Rng(hash32("couleur:" + cle)), 0.65 + 1.45 × taille)`
  and never gives `V`.
- `swn_zones.affichage_defaut` (boolean, default true): the zone is drawn when the map opens (B-118); the zone routes (T-5) and the import of zones (T-9) carry it; the atlas (a system's interior) has no such field. The reference's values
  (the asteroid belt and the pirates `true`, Vael'Korr and the Ancients `false`) are set by the GM, or by the script that replays the galaxy's zones. It is the GM's choice for everyone; the choice « Par défaut / Tout / Rien »
  of the map is a state of the screen, never stored. A hidden zone hides no route from the lists and no system from the search.
- `swn_systemes.voile` (text, nullable, `#rrggbb`): the tint of the starfield of the system's map (B-115); null = the core's neutral sky.
- **Old values of `taille` and `couleur`.** The migration maps `petite`/`moyenne`/`grande` and the six palette names to fixed values (tested in the slice). The writers (`ecriture-systeme.ts`, the atlas import, T-9) keep **accepting the former names and sizes as aliases** of those values, so that a script of the former format replays byte for byte (AD-rendu-8); a new write may give a number in [0, 1] and `#rrggbb` instead. Refusals: `classe` unknown to the core, `couleur` not `#rrggbb`, `taille` outside [0, 1] are `invalide` with their `champ`.
- **No column for a zone's illustration or a star's state.** A formation's family comes from what it is: a ring is a belt, a cloud a nebula, a cloud whose `parametres` carry a `lentille` an anomaly; `parametres` (JSON, already bounded) gains the optional keys `voile` (`{couleur, force}`) and `lentille` (`{force, couleur}`) of a cloud, exactly as the « Atlas format » table below says. A star gone (« `disparue` », Arkhan) is the boolean key `disparue` of the star's `aspect`, in the core's vocabulary: drawn as a dim remnant, never as an ordinary star.
- `swn_zones` and `swn_routes` gain no colour column: a zone has its `couleur`, a route's colour and stroke come from its `type_lien` through a table of the core
  (`public`, `private`, `pirate`… and one neutral for any other text), never stored (T-4 is amended by name, in the slice that draws it).
- **Zones and routes of the galaxy** (`kanevas-carte-rendu-zones-routes`, AD-zonesroutes-1 to 4; no column). *Read*: every zone the reader reads carries `affichage_defaut` (boolean) in the blocks read and in `lireZone`; a zone the reader does not read is absent, switch included. *Written*: `affichage_defaut` by `dessinerZone` (default `true`) and `modifierZone` (T-5, GM guard, `version` bumped), and by the import of zones (T-9, optional key; absent = `true` on creation, unchanged on an existing zone); anything but a boolean is `invalide` with `champ: 'affichage_defaut'`. *Constants of the drawing* (data of the files, not of the database, in `ciel-galaxie.ts`): a zone's tint is one of the six names of `COULEURS` (`accent`, `table`, `ambre`, `danger`, `neutre`, `clair`; `TEINTES_ZONE`), any other text → `neutre`; a route takes the colour of its family (`COULEUR_ROUTE`): `public` gold and solid, `private` violet in dashes of 8 and 5.6 screen px, `pirate` red, solid and wider (3.2 against 2.2), `autre` grey and thin; a route with `publique: false` has no drawing of its own and no word on the map. The choice « Zones » `toutes` / `aucune` / `defaut` (kept by the browser under `kanevas.carte`, default `defaut`) and the zones turned on or off by hand (`kanevas.carte.zones.<galaxie>`) are never stored in a datum of the game.
- `swn_astres.aspect` keeps its bound (4,000 characters) and `swn_formations.etoile_rang` and `swn_astres.etoile_rang` already exist (migration 0043): B-122's « the star a formation or a point turns round » is
  a field of the **format**, not a column. A moon already carries an hour around its planet.

**Count of `kanevas-carte-rendu-aspects-socle`: 15 rows of this table** (`mer`, `nuages`, `calottes`, `relief`, palettes, `crateres`, atmosphere, `turbulence`, `tache`, colours of the bands, `poussiere`, `brume`, `graine`, `anneaux`, `disparue`), each with a measured-value test of the core; the keys of the last row of reliefs (`couleur_nuages`… `vue`) and `villes`/`lueur` belong to `-aspects-reliefs` and `-nuit`; `voile` is the system's. The call parameters `angle` and `lumiere` (AD-aspects-socle-1) are not keys of an aspect and not rows.

**Vocabulary of `aspect` (the core, `valider_aspect`).** The GM's catalogue of settings keeps its names; the conversion of an entry of the
reference vocabulary into core keys follows the table below and is **the contract of the atlas's producer** (the core receives core keys only); **a key the core does not know is reported by name in the import report**
(`non_rendu`, never silently dropped, B-114). Rules: each formula is tested by the core on measured values; the same name does not mean the same thing
(sea, clouds, caps, relief).

| Reference setting | Core key | Conversion |
|---|---|---|
| sea level `mer` | `mer` | table by measurement (a measured correspondence, never below the core's 5 % floor); « no sea » = a `mer` of 0 plus palette without water |
| cloud cover `nuages` | `nuages` | table by measurement (0.9 of the reference is a covered sky; the core's curve reaches 57 %); the core's curve is widened to a full veil (at `nuages` 1 the veil covers at least 90 % of the disc, measured) |
| `calottes` (latitude where ice begins; 1.2 = none) | `calottes` (a quantity) | `calottes = clamp((1 − latitude) / 0.28, 0, 1)` |
| `relief` | `relief` | ≈ 0.6 × reference, bound of the validator aligned on the engine's [0, 2] |
| named palettes (`terre`, `ocean`, `glace`, `roche`, `couleurs`, `croute`, `jour`/`nuit`/`crepuscule`) | `palette` | sampled to 1–16 colours in the order the core reads (ice is read upside down) |
| `crateres` (a count) | `cratere` (a depth) and `crateres_nombre` (new, integer [0, 2000]) | `cratere = clamp(count / 220, 0, 1)`; `crateres_nombre` is the number of named craters the core draws (absent: its density follows `cratere`); one size law, the core's — since render version 5 (`kanevas-moteur-crateres`, AD-crateres-1 to -3) the largest crater follows the body's `taille` (`swn_astres.taille`: 0.07 of the diameter for a body like the Moon, up to 0.30 on a small moon), a cellular layer of small craters below the named ones follows the same density, and craters shape the relief only (no darker floor) |
| `atmosphere`, `force_atmo` | `halo_couleur`, `halo` | direct, the type's default sent when absent |
| `turbulence` | `turbulence` (new, [0, 2], default 1) | direct: amplitude of the distortion of the bands of a gas giant and of the streaks of a telluric surface (the engine's factor `(tur − 0.5) × 1.6`, multiplied by it); 0 gives straight bands |
| `tache` (a storm, a spot) | `tache` (new, object) | `{latitude [−1, 1], taille [0.02, 0.4], couleur}`, every key optional (defaults: `tempete` decides whether one is drawn, mid-latitude, 0.12, the palette's third colour); `tempete` stays the intensity of the engine's own spot, `tache` places and colours it; unknown keys inside it are reported (`non_rendu`) |
| colours of the bands `couleurs` of a gas giant | `bandes_couleurs` (new, list of 1 to 16 `#rrggbb`) | sampled in the order the core reads; when present the bands of a gas giant read it in place of `palette`; `palette` stays the body's (the reference's `couleurs` of a giant is a palette: the producer may send either, the core draws the same) |
| `poussiere` | `poussiere` (existing, colour `#rrggbb`, `null` clears) | direct: the dust tail of a comet and the dust of a nebula take this colour; the reference's dust quantity is the existing `force_poussiere` [0, 2] |
| `brume` | `brume` (existing, colour `#rrggbb`, `null` clears) | direct: the haze of a nebula and the atmosphere veil of a world take this colour |
| `graine` | `graine` | **always sent**, one per body (`graine_de(id)`): two bodies never share a picture |
| `anneaux`, `couleur_anneaux`, `opacite_anneaux` | `anneau` (object, or `false`) | accepted key (the engine reads it, `valider_aspect` did not): object `{interieur [1.1, 2.5], exterieur, inclinaison [0.12, 1.2], angle, opacite [0, 1], couleur, couleur2}` each optional and bounded as the engine's own clamps; absent means **no ring** (the engine's random ring at 28 % goes) |
| `villes` (cities of the night side, B-124), `lueur`, `force_lueur` (glow, B-124) | new keys of the same names | `kanevas-carte-rendu-nuit`: drawn by the core, with a bound and a test of the picture (« The night side » below) |
| `couleur_nuages`, `opacite_nuages` | `couleur_nuages` (colour, `null` clears), `opacite_nuages` ([0, 1], default 1) | direct: the tint of the cloud layer (default: the white of today) and the factor of its opacity; drawn on `tellurique`, and on `verrouillee` when `nuages` is above 0 (a locked world draws no cloud layer without one of these keys or `etirement`) |
| `terre_seche` | `terre_seche` ([0, 1], default 0) | share of the land drawn dry (the palette's arid tone mixed in, the sea untouched); `tellurique`, `verrouillee` |
| `etirement` | `etirement` ([0.25, 4], default 1) | stretch of the clouds along the parallels (1 = today's shape, 4 = long streaks); `tellurique`, `verrouillee`, `gazeuse` |
| `eclairs` | `eclairs` ([0, 1], default 0) | flashes in the clouds on the night side, as many as the value and `nuages` allow; `tellurique`, `gazeuse` |
| `inclinaison` | `inclinaison` ([−90, 90] degrees, default 0) | tilt of the body's axis: the caps and the bands turn by it (not the ring's `anneau.inclinaison`, a key of its own object); every planet kind |
| `mers` (several seas) | `mers` (integer [1, 8], default 1) | number of separate basins sharing the `mer` level (the total sea share holds within a few points); `tellurique` only (a locked world has no sea level) |
| `canyons` | `canyons` ([0, 1], default 0) | dark cuts in the relief; `rocheux`, `tellurique` |
| `lave` (on a rocky body) | `lave` ([0, 1], default 0) | glowing veins in the lowest relief; `rocheux` (the type `lave` already is lava) |
| `cristaux` | `cristaux` ([0, 1], default 0) | bright facets scattered on the surface; `glace`, `rocheux` |
| `geysers` | `geysers` ([0, 1], default 0) | plumes rising off the limb, drawn only at the edge of the disc (beyond it); `glace`, `rocheux` |
| `couleur_fissures` | `couleur_fissures` (colour, `null` clears) | the colour of the cracks of `fissures` (default: today's); `glace`, `rocheux`, `lave` |
| craters on ice (the reference's own setting for an icy body) | `cratere_glace` (new, [0, 1], default 0) | depth of the craters of an icy body; their number is `crateres_nombre` (`-aspects-socle`) read on `glace` too; since render version 5 their scale and their small craters are those of `cratere` and their floors keep the ice's colour (relief only, AD-crateres-3); `glace` |
| atmosphere thickness | `atmosphere_epaisseur` (new, [0, 1], default 0.5 = today's) | width of the limb halo, `halo` stays its strength; the six planet kinds accept it (none is refused; with `halo` 0 it has nothing to widen) |
| `activite` | `activite` ([0, 1], default 0) | flares and prominences at the limb of a star; `etoile` kinds |
| `intensite` | `intensite` ([0, 2], default 1) | brightness of the disc and of the corona of a star (1 = today's); `etoile` kinds |
| `vue` | `vue` (absent, `"profil"` or `"face"`) | a comet seen from the side (tail drawn along its curve) or head-on (the tail foreshortened into a halo round the nucleus); absent, the view is drawn from the comet's seed between the side view and nearly head-on (0 to 0.9 of the reference), with its side and its angle (AD-comete-pose-1); `comete` |
| signed curvature | `courbure` (existing; bound widened from [0, 1] to [−1, 1]) | a negative value bends the tail to the other side; [0, 1] draws exactly as before; `comete` |
| `couleur_anneaux`, `opacite_anneaux` | `anneau.couleur`, `anneau.couleur2`, `anneau.opacite` (accepted since `-aspects-socle`) | no new key: this slice proves by a measured test that the ring takes its colours and its opacity (the tint of its pixels, the visibility of the body behind it) |
| `disparue` (a star gone, B-122) | `disparue` (new, boolean, on a star only: refused on any other type) | direct; true draws a dim remnant (the star's disc at a fifth of its brightness, no corona, no rays), never an ordinary star; the atlas writes it from `corps[].etat: "disparue"` |
| `voile` | `swn_systemes.voile` | the system's only; the veil of a nebula is `parametres.voile` of its zone (below) |

**Applicability (AD-aspects-reliefs-1).** A key is accepted on the kinds the row names; on another kind it is refused (`invalide`, with the path and the kinds), as `disparue` is on a non-star. In an atlas this is the all-or-nothing refusal of AD-atlas-3 (the whole atlas is refused, one line per refusal with its path); only a key the core does not know at all is reported under `non_rendu`, the body still imported (B-114). The kinds are the core's: planets `tellurique`, `verrouillee`, `glace`, `rocheux`, `lave`, `gazeuse`; stars (every class); `comete`.

**Count of `kanevas-carte-rendu-aspects-reliefs`: 18 rows of this table** (`couleur_nuages` and `opacite_nuages` share one; the ring is the last, with no new key; the slice's `livre` lists the settings, this table the rows). New keys of the core: `terre_seche`, `etirement`, `eclairs`, `inclinaison`, `mers`, `canyons`, `lave`, `cristaux`, `geysers`, `couleur_fissures`, `couleur_nuages`, `opacite_nuages`, `cratere_glace`, `atmosphere_epaisseur`, `activite`, `intensite`, `vue` (17); `courbure` widens. `villes`, `lueur`, `force_lueur` stay with `-nuit`.

**Atlas format (AD-atlas-2, extended by `kanevas-carte-rendu-atlas-format`, AD-rendu-8).** Every addition is optional and an atlas of the former format stays valid, **byte for byte** (same report, same rows: the first test written, `src/routes/import-atlas-format-besoin.test.ts`, replays one). Unknown keys keep being refused with their path; refusals keep AD-atlas-3 (all or nothing, the path of each refusal, nothing written). The list below is the whole of it; the later feature `kanevas-carte-rendu-zones-illustrations` (« `-zones-illustrations` ») reads it and never reopens it.

| Where | Key | Value, bound, default | Written to | Refusal (`invalide`, `champ`) |
|---|---|---|---|---|
| `lunes[]` | `type` | every type a planet takes in the core (`tellurique`, `verrouillee`, `glace`, `rocheux`, `lave`, `gazeuse`; the three of the former format stay) — the core's `types_astre("lune")` becomes the planet's list | `swn_astres.type` | `type` unknown to the core |
| `lunes[]` | `heure` | unchanged key (required, [0, 12)); **its meaning is written here**: the hour around the moon's planet, never around the star; the drawing places the moon at that hour on a small circle round its planet, the distance following the moon's rank around the planet (list order); the key `orbite` stays required and stored as before (in [0, ORBITE_MAX], the same bound as a planet's), but the drawing of a moon around its planet does not read it | `swn_astres.heure` | as before |
| `zones[]` | `etoile` | a `cle` of `etoiles[]`; absent or `null`: a new zone gets the main star (rank 0), an existing zone keeps the star its row holds | `swn_formations.etoile_rang` (rank of that star) | `etoile` (« Étoile inconnue dans cet atlas. », path `zones[i].etoile`), as `corps[].etoile` |
| `points[]` | `etoile` | as above | `swn_astres.etoile_rang` | `etoile`, path `points[i].etoile` |
| `etoiles[]` | `etat` | the only value is `"disparue"`; absent = an ordinary star. **On a star only** (`etoiles[]`: the format's stars; a planet, a moon or a point carrying `etat` is an unknown key, refused with its path) | `aspect.disparue = true` (core key, boolean, star only) | `etat` other than `"disparue"`; `aspect.disparue` given `false` with `etat: "disparue"` (contradiction) |
| the system | `voile` | `#rrggbb` (upper case accepted, stored in lower case, so a rerun of the same text stays « inchangée ») or `null`; absent leaves the system's as it is | `swn_systemes.voile` | `voile` not `#rrggbb` |
| `zones[]` of form `nuage` | `voile` | object `{couleur, force}`: `couleur` `#rrggbb` (required in the object), `force` real in [0, 1], default 0.5 | `swn_formations.parametres.voile`. The key is said on the zone (`zones[i].voile`); `zones[i].parametres.voile` is accepted too, with the same result written; both given with two different values is refused | `zones[i].voile` (or `zones[i].parametres.voile`) out of its bounds or not an object, refused by the core with the path; two different values, `zones[i].voile` |
| `zones[]` of form `nuage` | `lentille` | object `{force, couleur}`: `force` real in [0, 2], default 1; `couleur` `#rrggbb`, default `#ffffff`. A cloud with a `lentille` is an **anomaly** (family of the illustration) | `swn_formations.parametres.lentille`, said on the zone (`zones[i].lentille`) or in `parametres`, as `voile` above | as `voile`, with the path `zones[i].lentille` |
| `zones[]` of form `anneau` | `voile`, `lentille` | not accepted (a ring has neither), on the zone or in `parametres` | — | `zones[i].voile` / `zones[i].lentille`, or `parametres` |

`classe`, `taille` (continuous) and `couleur` (free) of a defined system are accepted since `-galaxie-systemes` (the former names and sizes as aliases) and are **not** taken up again here. `etat` and `etoile` are spelled in the format only; the core's key for the state is `disparue`, and an `aspect` may carry `disparue` directly (same validation, same column). The `voile` and `lentille` keys live in the core's formation validator (`valider_formation`: known keys and their bounds, no bound copied in TypeScript; the former validation of a ring or cloud is unchanged, so every former `parametres` stays valid). The report of the import gains no counter: `etoile`, `etat`, `voile` and `lentille` are carried by the existing natures (`etoiles`, `points`, `formations`, `systemes`); an unchanged row stays « inchangée ».

**Background of the galaxy (`kanevas-carte-rendu-galaxie-fond`, AD-fond-1; no column, nothing stored).** The sky is the class `Ciel` of `ciel-galaxie.ts` (pure but for the canvas it is handed), built with the seed `hash32('galaxie-' + id)` and a function `voilesDe(q, r)` that gives the hues allowed at a hexagon. `k` is the zoom of the map (`zoomDe(s)` = the view's scale ÷ `S`; 1 = a hexagon at its drawn size), the lengths are world pixels (a hexagon is `HEX` = 64 px across at k = 1, `S` = `HEX` ÷ √3 its radius):

| Constant (`ciel-galaxie.ts`) | Value |
|---|---|
| `TUILE` | 700: the grid of the dust and of the detail veils |
| dust grains | 80 per tile, always drawn, a square of side `max(1,6, 1,1 ÷ k)`; a grain is warm (`rgba(255,170,110,.38)`) when its draw is above 0,7, else pale (`rgba(235,235,255,.30)`) |
| detail veils | 3 per tile, radius 160 to 490, drawn 3 from `k ≥ 0,3`, 2 from `k ≥ 0,15`, 1 under; own opacity `(0,04 to 0,12) × (0,25 + 0,9 × i)` with `i` the strength of the region field at the veil, times 1,2 and `0,35 + 0,65 × borner((k − 0,1) / 0,4, 0, 1)` |
| `GT` | 3 200: the grid of the large regions |
| large regions | 3 per tile, radius 900 to 2 000, opacity 0,10 to 0,18 (times 1,3 for `rouge`, `orange` and `or`), faded by `borner((0,4 − k) / 0,25, 0, 1)`: gone from `k ≥ 0,4`, full from `k ≤ 0,15` |
| hues (`VOILES`) | eight: `bleu`, `cyan`, `violet`, `magenta`, `rouge`, `orange`, `or`, `indigo` |
| cache | the tiles drawn are kept, at most 600 |

Draw order: large regions, detail veils, then grains, under the hexagons, zones, routes and stars of the same canvas (`dessinerGalaxie`). A detail veil takes the hue and the strength of the large regions around it (a Gaussian blend of the nine large tiles around), so what shows zoomed in is what showed zoomed out, with a jitter of at most 12,5 % on each channel. Zone ambience. A veil is always drawn; only its **hue** is conditioned by the zones. The hue of a large region is drawn among the hues allowed at its centre, 8 times in 10, else among the eight; `voilesDe` gives, for the hexagon of the centre, the four hues of the first **readable** zone of the view that holds it, by the table `TEINTES_ZONE` of the file: `accent` → `bleu`, `cyan`, `indigo`, `violet`; `danger` → `rouge`, `orange`, `or`, `magenta`; `ambre` → `or`, `orange`, `rouge`, `magenta`; `table` → `cyan`, `bleu`, `indigo`, `or`; `neutre` → `magenta`, `violet`, `rouge`, `indigo`; `clair` → `indigo`, `cyan`, `or`, `bleu` (an unknown `couleur` is `neutre`; the former colour names are taken to the six by `ANCIENNES` first). A centre in no readable zone (or in a zone the reader cannot read, which colours nothing) is open to the eight. `zonesLues` is the list of the zones the view holds; a hexagon is tested against a zone by `contientHexagone` (the contour as a polygon, or the `plages` ranges). Same seed, same tile, same grains and veils for every reader holding the same readable zones.

**The night side (`kanevas-carte-rendu-nuit`, B-124, AD-nuit-1).** Three keys of `aspect`, drawn by the core on the side turned away from the star, accepted on `tellurique` and `verrouillee` (a living world; any other kind refuses them with the path and the kinds, AD-aspects-reliefs-1):

| Key | Bound, default | Drawing |
|---|---|---|
| `villes` (cities, B-124) | [0, 1], default 0 | points of warm light on the **land** of the night side (never on the sea, never on the day side; a locked world has no sea, so all of its surface is land), as many and as bright as the value; their places come from the seed, so a body keeps its cities from one drawing to the next |
| `lueur` (glow, B-124) | [0, 1], default 0 | a cold, soft glow (bioluminescence) over the night side, land and shallows alike (all of a locked world), in veins that follow the relief; the value is its coverage and its brightness |
| `force_lueur` | [0, 2], default 1 | the strength of the two lights above (cities and glow) together: 0 draws neither, 1 the values as given, 2 twice as bright (clamped to white); alone, with neither `villes` nor `lueur`, it draws nothing |

The colours are the core's (a warm yellow for the cities, a blue-green for the glow), not keys: no colour setting is added (out of the slice). The night side is the part of the disc the star does not light; the lights fade in over the terminator's band and the ring's shadow, and never touch a fully lit pixel, whose bytes are those of a body without the keys. A neutral value (`villes` 0 and `lueur` 0, whatever `force_lueur`; or absent keys) gives the bytes of a body without the keys. The three keys are listed in `NOUVELLES` (`-aspects-reliefs`, AD-aspects-reliefs-1) and so never land under `non_rendu`; `VERSION_RENDU` does not move (AD-nuit-1).

**Rules kept.** A body has no secret of its own (the system's hides it); `lisibilite.ts` stays the only reader of `secret`; the import never overwrites what the GM changed (AD-atlas-3).
