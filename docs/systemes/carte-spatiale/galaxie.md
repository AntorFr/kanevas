# Galaxy map

Reading the galaxy map (E-21): the hexagonal grid, the stars the Rust core draws, the panel, the tool's read side.

Part of the [spatial map](../carte-spatiale.md).

## Scope and decisions of the galaxy map

The SWN galaxy of the tool (`swn/galaxie`, B-68 to B-85) gets its interior: every star system, drawn or defined, opens on a
map of its own, with illustrated bodies. Éneria's generator and atlas are the reference (decision 1 of the triage); Kanevas
becomes the source of the map and Éneria keeps none (decision 3). Nothing in this public repository carries Éneria data (AD-131).

- **B-86** — The generator of Éneria is the generator of Kanevas, ported to Rust (AD-138). For a seed and a hexagon it draws the
  same nameless star at the same place and the same system interior as Éneria's does: planets, moons, belts, comet,
  nebula, companion stars. It replaces the SHA-256 draw of `regles/generation.ts` for the stars of the galaxy. *Done when:* the
  golden fixtures drawn by Éneria's own generator on a neutral seed are read back by the Rust core, hexagon by hexagon (positions,
  classes, counts exactly; real numbers to 1e-9), and a galaxy created on the seed of Éneria's current galaxy shows its stars at their places.
- **B-87** — One Rust core, compiled to WebAssembly, is loaded by the browser (map, live thumbnails, zoom) and by the Node
  server (high-definition illustrations, cached); there is no service of its own (AD-139). *Done when:* the same fixtures pass
  through the browser binding and the Node binding with identical results, and the image build carries the compiled core (the Cargo/Wasm/Docker foundation is carried by the feature `kanevas-socle-rust`, on which this need depends).
- **B-88** — A system opens on **its map** (E-23): the star at the centre, each body at its **orbit and hour**, belts and
  nebulae as ring and cloud zones, the transition zone and the exits towards neighbouring systems. **Every celestial body is
  always visible** in a system the reader sees (stars, planets, moons, belts, comets, nebulae, anomalies, zones): no body has a secret of its own. Anyone who reads
  the system reads its map; the GM edits it. *Done when:* the map and its illustrations are judged on captures, in the themes and widths of the charter, **against the system map
  of Éneria today** (`carte-interactive/systeme.html`): more beautiful, each body drawn with its engine illustration and never as a plain disc.
- **B-89** — Every body, star and comet has an **illustration** drawn by the core from its aspect (type, palette, relief), **more beautiful than the thumbnails of Éneria's `astres.py`**
  (same families of bodies, richer surfaces, light and atmosphere; the engine redraws every body, AD-149): the illustration is the body on the map, live
  thumbnails at the size of the zoom, a high-definition image on demand, cached on the server. The GM may set it as the illustration of the linked sheet (existing
  media library path, AD-117). *Done when:* two renderings of one aspect are the same image, and an aspect changed in the catalogue changes it. The recette compares captures of the system map and of the illustrations (every theme, desktop and 390 px) with Éneria's `systeme.html` and `astres.py` thumbnails, and judges them more beautiful; no label overlaps a body, an element or another label at 390 px (E-23).
- **B-90** — **Configuration**, per galaxy (so per universe): the generator settings (seed, density, frequencies of comets and
  zones, ranges of planets, moons and belts per star class) and the **catalogue of aspects** (the palettes and parameters of each body type)
  (E-24). A change to the generator settings says how many drawn systems it moves before it is applied (like « Graine… », E-21); a change to the aspects moves no row and counts nothing, it only changes the pictures of the bodies of its type.
- **B-91** — Two **coordinate systems** are shown and accepted wherever an element is placed: the galactic one (hexagon `q`, `r`,
  as E-21) and the system's own (orbit, a real ≥ 0, and hour, a real in [0, 12), 12 at the top). Conversions are the core's.
- **B-92** — A star, body, zone or non-celestial element (B-96) **links to a sheet** when one exists: the map links to the sheet and the sheet shows « Sur la carte spatiale »
  towards the element — each side only when the other is readable by the reader, without any count or placeholder for hidden ones (AD-64).
- **B-93** — The **atlas format** of Éneria (bodies with moons, zones, points, `transition`, aspects) is the import format of a system
  (JSON body of the import API, new natures). A system is either *drawn* (nobody wrote it: the generator gives it) or *defined* (it has a row and its elements are stored). To **anchor** a drawn system is to define it: the GM freezes its interior as drawn (the promotion of E-21), and the elements are then edited; what is stored wins over what would be drawn. In the atlas, `points` are the comets, and the per-body `aspect` and the entries of Éneria's `astres.yaml` become the body's aspect; the catalogue of aspects per type is not imported.
- **B-94** — The elements of the map are read, edited, completed and defined (anchored) by **gestures of the tools catalogue** (read a
  system, place or move a body or an element, complete their aspect and link, trace a zone, anchor a system, hide an element or a system), hence by the internal assistant
  and, through kanevas-synchro's MCP, by an external agent holding a token — under the guards of the GM role (AD-26, AD-103).
- **B-95** — The map of Éneria is **taken over once**: its defined systems, atlas bodies and aspects enter Kanevas by the import API, from a
  script of the private Éneria repository (AD-131); Éneria keeps no map afterwards. *Done when:* the exit criterion of the epic holds on the taken-over galaxy.

## P-18 — Explore the galaxy, then maintain it (Léa, Player, on a phone; Antor, GM, at a desk)
*Wednesday evening, Léa prepares her ship's next jump; on Sunday, Antor adds a system before the
session.*
1. Léa: **Maps** (**E-10**), « Galaxie d'Éneria » (« Galaxie d'essai » in the stub seed) ▸ **E-21**; a shared link to a system opens the same map centred on it, or « Page introuvable. » if she cannot read it. The map opens on systems she
   may read (all non-secret ones); she drags, pinches, hovers over (on touch: presses) a system: name and distance from the departure system she
   set, else from the galaxy's default reference (the first system the GM defined).
2. She chooses departure and arrival: « Port-Sel » → « Vael », and engine (2). The path along public
   routes appears with its duration (« 7 cases · 4,5 jours »).
3. She copies the « Vael » link (stable address); the assistant, on request, calculates the same path.
4. Antor (E-21, GM mode; the galaxy was created from E-10 « Nouvelle carte » ▸ « Carte de la galaxie », not visible until he makes it so): he **places** a system in an anonymous hex (promotes it: name, notes, size,
   colour), **draws** a route to « Vael » (exact length) and types it « Pirate » (the type is optional), **draws** a territory marked secret, then
   switches to **Player mode**:
   From the « Galaxie ▾ » menu he also renames the galaxy, makes it visible (« Rendre visible »; he can hide it again),
   changes its **seed** (« Graine… »: the undefined systems move, those he placed or promoted stay) and, apart,
   « Supprimer la galaxie… » (the dialog counts what will be erased).
   Léa, reloading the map at the next step, reads « Pirate » on the route while it is public; once Antor makes it private, she reads nothing of it.
5. « Document MJ… »: he chooses the « Galaxie — notes MJ » sheet (or creates one); the tool writes the managed « Document MJ » section there, GM-only. When he later places a system, the tool files an update **proposal** (« Proposition en attente »); the section changes only when he applies it, never on its own.
*Highlight*: the same journey, seen by Léa then Antor, does not follow the same route: the smuggling
route does not exist for her.
*Failure*: a type of 41 characters — « Le type de lien fait 1 à 40 caractères. » under the field, nothing sent; Léa searches for « Station fantôme » — no result, never « masqué »; a write refused while Antor's form is open (role lost, tool disabled) — the form keeps his input and says « Action refusée. »; he abandons the document proposal — « Proposer la mise à jour » comes back; Antor saves a system from a
stale version (modified meanwhile by the other GM) — « Ce système a changé depuis que vous l'avez ouvert. »
and « Recharger »; connection lost — the map keeps the displayed view, writing actions are disabled;
the density of generated systems never changes based on a territory she cannot see.

## E-21 — Galaxy map

**Content**: a hexagonal canvas (pan, zoom, pinch), selected-system panel
(name, size, readable notes, routes, shareable link), measurement on hover (touch: tap), the
« Trajet » tool (departure, arrival, routes: all / public, drive → distance and duration), system search
(among readable systems). GM: « Placer un système », « Promouvoir », « Tracer une route », « Dessiner une zone »,
« Renommer », « Supprimer la galaxie… » (confirmation: « Les 214 systèmes, 52 routes et 6 zones de cette galaxie seront effacés. »), « Graine… », « Document MJ… » (choose the sheet, or create one of type Savoir; the tool writes the GM-only « Document MJ » managed section there), Player mode. The view requests only the blocks it shows.

| State | Text |
|---|---|
| empty | GM: « Aucun système défini. Placez-en un ou promouvez un système généré. »; Player: « Rien à voir sur cette carte pour l'instant. » |
| loading | « Chargement de la carte… » (blocks arrive progressively) |
| error | block not arriving: block stays empty, « Impossible de charger une partie de la carte. » + « Réessayer » |
| offline | displayed view stays, « Connexion perdue. » banner, writes disabled |
| refusal | map not visible to role, or tool invisible: « Page introuvable. » (GM in Player mode on hidden map: E-11 notice) |
| long content | 500 defined systems, 52 routes: every defined system keeps its name at every zoom while « Noms » is ticked; a name is cut at 24 characters on the map |
| conflict | « Ce système a changé depuis que vous l'avez ouvert. » + « Recharger » |

Criteria:
- Given Léa, Player, when she searches « Station fantôme » (a GM ghost system), search finds
  nothing, with no trace of hiding, and no route or zone leads there on her map.
- Given Léa at 390 px width, when she taps « Vael », the panel opens below the map with
  name, distance and « Trajet depuis ici ».
- Given the « Port-Sel » → « Vael » journey of 7 hexes with drive 2, when Léa calculates it, she reads « 4,5 jours ».
- Given Antor, GM, switching to Player mode, the private route and secret territory disappear from the
  map, journey and search.
- Given two visits to the same anonymous hex, the same system is generated; changing the seed asks for
  confirmation stating that all undefined systems change position.

**What `kanevas-outils-galaxie-lire` builds of E-21 and E-10** (the read side; the GM's writing gestures — « Placer un système », « Promouvoir », « Tracer une route », « Dessiner une zone », « Renommer », « Supprimer la galaxie… », « Graine… », « Document MJ… », the Player-mode toggle of the screen, the conflict state — are `kanevas-outils-galaxie-tenir`: the screen leaves no empty slot for them). Mockup: `docs/maquettes/e21-carte-galaxie.html` (the document wins). Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-galaxie-lire` » (G-1 to G-9). Format: web, desktop and phone/tablet (390 px is the proof width). This section stays the read slice as it was built, its « arrives with `galaxie-tenir` » included; the write controls are those of « What `kanevas-outils-galaxie-tenir` builds » below, which wins.

*Entry.* **E-10** lists the galaxies of the universe among the maps, after the illustrated maps, with a « Galaxie » badge; a GM also sees the « MJ seul » badge (amber, as on the other maps) on one that is not visible; a player sees only visible ones; none when the tool is disabled or invisible to the role. The thumbnail is a neutral hex-grid tile (no image); with no galaxy readable the list says nothing more than for any universe without maps. The address is `/univers/:id/outils/swn/galaxie/:galaxieId` (`?systeme=<cle>` for a system link). The galaxy is reached through « Cartes » only, as the epic's framing says (the « Outils » sidebar section lists the tools that have no map); creating a galaxy (« Nouvelle carte ») is `kanevas-outils-galaxie-tenir` (B-71), this slice's galaxy comes from the stub seed.

*Layout.* From 760 px: the map on the left, a 320 px column on the right holding, from top to bottom, the search field, the selected system's panel and the « Trajet » tool. Below 760 px: the map under the title (60 % of the viewport height), then the same three blocks stacked below it, in the same order; selecting a system scrolls its panel into view and leaves the map in place. The map has « + », « − » and « Recentrer » buttons (44 px) besides pinch and wheel; the map opens as wide as the block cap allows and stays hidden until its opening view is set, then frames the zones shown at the opening (never a secret one), or, when there is none, everything loaded (the systems and every zone the reader reads, those hidden at the opening and, for the GM, the secret ones included), with a margin of 400 world px, at a zoom of at most 1.2 and never under the floor of 0.08, and keeps framing them while blocks still arrive, until the reader moves the view or a system link has centred it; « Recentrer » frames the same again and « Vue large » the zones shown at the opening with the territories shown; the map has no legend, a route is read from its colour and its title.

*Gestures.* Drag pans; wheel/pinch zooms; tapping a system selects it (panel + distance in hexagons from the reference system, written « 7 cases »); on a mouse, hovering shows the same name and distance in a tag. The reference system is the **departure** set by « Trajet depuis ici » in the panel, else by default the galaxy's first readable defined system (lowest identifier: the one the GM seeded first, « Port-Sel » in the trial galaxy), and the distance is written « 7 cases depuis Port-Sel » (the reference comes with the galaxy's answer, `reference`, so it is known even when its block is not loaded); selecting the reference itself shows no distance. Tapping an empty hexagon selects nothing; tapping a generated (undefined) system opens a panel « Système non défini » with its coordinates and its distance, and no journey button (a journey joins defined systems). The « Trajet » block has « Départ » and « Arrivée » (each a search field over readable systems, or « Trajet depuis ici » / « Trajet vers ici »), « Moteur » (1 to 6, default 2), « Routes » (« Toutes » / « Publiques », shown to a GM only) and « Calculer » (disabled until both ends are chosen, « Calcul… » while it runs). The result: « 7 cases · 4,5 jours », the list of stops, the highlighted path on the map; « Effacer » clears it. « Copier le lien » in the panel copies the address of the system and says « Lien copié » for two seconds (if the clipboard is refused: the address selected in a field).

| Who | Sees and can do |
|---|---|
| Léa (Player, galaxy visible) | the map without secret systems, non-public routes or secret zones; search, measure, journey on public routes, copy a link; **no** writing control, no visibility badge, and no « Routes » choice (the control is absent, not disabled) |
| Roxane (Player) | same as Léa |
| Antor, Mira (GM) | what a player sees plus secret systems, non-public routes and secret zones, none of them marked on the map (« MJ seul » is read in a secret system's panel and in the « Zones ▾ » menu, « Privée » in the panel of a non-public route, « Secret » in that of a secret zone), « Routes: Toutes »; their writing controls are those of the writing section below |
| A GM in Player mode | exactly what a player sees, with no « Routes » choice. In this slice the mode is the product's existing toggle (the one of E-9 and E-11, read as `?mode=joueur`); the screen only reads it, its own toggle in the header is described in the writing section below. On a hidden galaxy: the E-11 notice for Player mode, « Cette carte n'est pas visible des joueurs. » |
| Teo (no role), a player on a hidden galaxy, an invisible tool | « Page introuvable. » (hidden, no distinction between *absent* and *forbidden*) |

States (the shared ones are those of the E-21 table above; this slice adds):

| State | What the user sees | Text |
|---|---|---|
| journey, no path | the result block, no highlighted path | « Aucun trajet avec ce moteur. » |
| journey, same system | nothing computed | « Choisissez deux systèmes différents. » |
| journey, an end missing | « Calculer » disabled, no text | — |
| journey, computing | « Calcul… » on the button, the previous result stays | — |
| journey or search, server error | under the field or the block, a « Réessayer » | « Le calcul a échoué. » / « La recherche a échoué. » |
| connection lost | the view stays; « Calculer » and the search are disabled; « Copier le lien » still works | « Connexion perdue. » |
| right removed while the map is open (galaxy hidden, tool disabled) | the next request answers 404: the whole page | « Page introuvable. » |
| long content | notes wrap and the panel scrolls beyond 40 % of the viewport; the list of stops scrolls beyond 8 lines; long route and zone names wrap | — |
| journey, system unreadable (address kept after a change of rights) | the field cleared | « Ce système n'existe plus ou n'est plus visible. » (one text for both) |
| search, no match | under the field | « Aucun système ne correspond. » (never « masqué ») |
| search, too short | nothing | — (from 2 characters) |
| system link, unreadable | whole page | « Page introuvable. » |
| link, readable | map centred on the system, panel open | — |
| blocks loading | the grid and what is already loaded stay; missing blocks hatched | « Chargement de la carte… » once, at first load only |
| zoomed out to the limit | « − » disabled | — |
| 80-character name | truncated to 24 on the map, in full (wrapped) in the panel | — |

Criteria:
- Given Léa at 390 px on « Galaxie d'essai », when she taps « Vael », then the panel opens below the map with « Vael », « 7 cases depuis Port-Sel » (the default reference, no departure chosen) and « Trajet depuis ici ».
- Given the trial galaxy, when Léa calculates Port-Sel → Vael, engine 2, public routes, then she reads « 7 cases · 4,5 jours » and the path is highlighted.
- Given Léa and Antor asking Port-Sel → Hesper, engine 2, when each calculates (Antor with « Toutes »), then Antor reads « 6 cases · 4 jours » through the private route and Léa « 13 cases · 8,5 jours » through Vael, with no segment of the private route.
- Given Léa, when she types « fant » in the search, then nothing is listed and the text is « Aucun système ne correspond. »; the map shows no route, zone or hexagon marked as hidden.
- Given Antor in Player mode, when the map reloads, then the secret system, the private route and the secret zone are gone from map, search and journey, and block (−2,0), which overlaps the secret zone, is the one Léa sees.
- Given a mouse, when the pointer rests on « Hesper » with « Vael » as departure, then a tag reads « Hesper · 6 cases ».
- Given Teo (no role in the universe) or Léa on a hidden galaxy, when they open the address, then « Page introuvable. » and the tool's code is not requested (no request for the tool's code in the browser's log, for either).
- Given Antor on the list of maps, then « Galaxie d'essai » carries the « Galaxie » badge; made invisible, it carries « MJ seul » for him and is absent for Léa.
- Given Léa opening a galaxy by address while the tool is disabled, then « Page introuvable. ».
- Given Léa pasting `…/galaxie/1?systeme=station-fantome`, then « Page introuvable. »; with `?systeme=vael`, the map is centred on « Vael » with its panel open.
- Given the connection lost after the first view, then the displayed view stays, « Connexion perdue. » shows, « Calculer » and the search are disabled, and panning to unloaded blocks leaves them hatched with « Impossible de charger une partie de la carte. » and « Réessayer ».
- Given the assistant asked « Combien de temps de Port-Sel à Vael avec un moteur 2 ? » by Léa, then, through the tool `swn_galaxie_trajet`, it answers with the screen's result « 7 cases · 4,5 jours » (proved on the tool in `src/outils/swn/routes.test.ts`; the stub's keyword assistant has no rule for it, so it is not playable in stub mode).

**What `kanevas-outils-galaxie-tenir` builds of E-21 and E-10** (the write side, on the screen `galaxie-lire` built). Mockup: `docs/maquettes/e21-ecriture.html` (the document wins); the frames of `e21-carte-galaxie.html` for the GM, Player mode and the seed stay valid. Architecture: `ARCHITECTURE.md`, « Detail of `kanevas-outils-galaxie-tenir` » (T-1 to T-10). Format: web, desktop and phone/tablet (390 px is the proof width).

*Creating the galaxy (E-10).* For a GM, « Nouvelle carte » offers, in « Forme », « Carte illustrée », « Graphe » and **« Carte de la galaxie »** when the tool is enabled and visible to him. Choosing it hides « Image de fond » and keeps « Titre » (1 to 80 characters, same errors as the other maps). « Créer » leads to E-21 of the new galaxy, **not visible** (« MJ seul »), empty, with a seed drawn by the server. A galaxy of the list carries « Rendre visible » / « Cacher aux joueurs » like the other maps; a hidden one is absent for players on their next load and its address answers « Page introuvable. ».

*The header of E-21 (GM).* The title, the shell's « Mode MJ » / « Mode Joueur » toggle (the product's own, mounted here; in Player mode the page becomes exactly the read-only page of `galaxie-lire`: every control below is **absent**, not disabled), then the write controls: « Placer un système » (primary), « Tracer une route », « Dessiner une zone », and a menu « Galaxie ▾ » with « Renommer », « Rendre visible » / « Cacher aux joueurs » (same words as the list of E-10), « Document MJ… », « Graine… » and, apart and in the danger colour, « Supprimer la galaxie… ». Below 760 px the controls fold into one « Modifier la carte ▾ » (44 px, same items). Léa and Roxane see none of it, and the toggle is absent for them.

*Gestures.* Each is a mode of the map with one instruction line above it and « Annuler » (or `Échap`) to leave:

| Gesture | Instruction | Then |
|---|---|---|
| Placer un système | « Touchez un hexagone. » | an empty hexagon opens the form « Nouveau système »; a **generated** one (« Système non défini » in the panel) opens « Promouvoir ce système » (same form, title only differs: it keeps the hexagon); an hexagon already holding a system selects it instead |
| « Tracer une route » | « Touchez le système de départ, puis celui d'arrivée. » | the form « Nouvelle route »: « De Port Noir à Vael », « Longueur : 6 cases » (shown, calculated, not an input), « Type de lien (facultatif) » (the `Champ` text field, the word « facultatif » written in its label — the component's own « facultative » tag is not used, it agrees in the feminine; 40 characters at most, empty by default; the helper « 40 caractères au plus » in its `compteur` slot), « Route publique » switch (on by default), « Tracer » |
| « Dessiner une zone » | « Touchez les sommets du contour, puis « Terminer ». » | the outline is drawn as the vertices are tapped; « Annuler le dernier point », « Terminer » (enabled from 3); then the form « Nouvelle zone »: « Nom », « Couleur », « Densité de systèmes » (a percentage, empty: the zone does not change the density), « Secrète » switch (off by default) |

*The system form* (also « Modifier » in the panel of a defined system): « Nom » (1 to 80), « Taille » (three segmented buttons « Petite », « Moyenne », « Grande »; « Moyenne » by default), « Couleur » (six swatches, each named in text for assistive technology), « Notes » (plain text, 2 000 characters), « Secret (MJ seul) » switch, « Hexagone (4, −2) » read-only with « Déplacer » (the map then asks « Touchez le nouvel hexagone. »; the routes of the system are recomputed and the form says so: « Ses 2 routes seront recalculées. »). The panel of a defined system gains, for the GM, « Modifier » and « Retirer » (confirmation: « Retirer « Vael » ? Ses 2 routes seront effacées. »); a route and a zone, selected on the map, open a panel with « Modifier » (visibility and type of link for a route, every field for a zone) and « Retirer ». The route's panel and form carry the **type of link** (B-81): the panel adds the line « Type : Pirate » under the length when there is one (no line otherwise); « Modifier » shows the same field as the creation form, and emptying it removes the label. The map draws nothing that sets secret systems, non-public routes or secret zones apart, for the GM either: the panel of a secret system and the « Zones ▾ » menu read « MJ seul », the panel of a non-public route « Privée » (« Publique » otherwise), that of a secret zone « Secret ».

*Type of link on the map (`kanevas-outils-format-evolue`, B-81).* A route writes no text on the map, whatever its type: the type shows there only through the drawing of its family (`typeDeRoute`: colour, dashes, width). The full type word is the `<title>` of the route's element, and the line « Type : Pirate » of the route panel, which is the GM's only. A player reads the type of a route in the « Routes » table of a system's panel, written after the neighbour's name when its family is not public. The route's type and the « Type : … » line both read the `type_lien` carried by the route in the block reading of G-6 (`galaxies/:gid/blocs`, the same filtered rows for each level; a private route is absent from the player's response as a whole). The « Trajet » tool does not show it. Refusals: a type of 41 characters or more stops at the field, « Le type de lien fait 1 à 40 caractères. », nothing is sent; the form sends an empty or blank field as « none » (nothing is written), while the service, the route and the import refuse a blank string. The GM document (T-7) says the type after the length (`Port-Sel — Vael · 7 cases · Pirate`, before « privée » when both apply).

*States added by the type of link (E-21).* Long content: a 40-character type is the longest; the map writes none of it, and the panel line wraps. Error: saving a route whose type is refused keeps the form open with its input and the sentence under the field; a version conflict on the route reads « Cette route a changé depuis que vous l'avez ouverte. » with « Recharger »; a refused write (role lost, tool disabled) reads « Action refusée. » and keeps the input — the lines every write form of E-21 already has. Empty, loading, connection lost: unchanged (a route without a type has no title and no panel line).

- Given Antor, GM, tracing a route Port-Sel → Vael with the type « Pirate », when he saves, then the route is drawn as a pirate one (red, thicker) and the route panel reads « Type : Pirate ».
- Given that public route, when Léa opens the panel of Port-Sel, then she reads « pirate » in its « Routes » table; when Antor makes it private, then Léa's `galaxies/:gid/blocs` response holds neither the route nor its type, Antor's holds `type_lien` in both states, and Antor in Player mode does not see it either.
- Given Antor typing 41 characters in « Type de lien (facultatif) », then « Le type de lien fait 1 à 40 caractères. » shows under the field and nothing is sent; given routes drawn before this slice, then they have no title and no « Type : » line.
- Given a route typed with 40 characters, when its panel is shown at 390 px, then the « Type : » line wraps.

*API import.* Pushing a galaxy by the import API has no screen of its own in this slice: its batch report (« 0 refusé, n créés », each refusal with its field) is read in the batches of E-18, which `kanevas-outils-catalogue` extends to tool batches; the galaxy reached by E-21 shows the imported elements.

*Dialogs.*
- **« Renommer »**: « Titre », « Enregistrer ».
- **« Graine… »** (protected setting, B-64): shows the current seed, « Nouvelle graine » (1 to 64 characters, « Tirer au hasard »), then « Changer la graine » opens the confirmation « Tous les systèmes non définis changent de place. Les 5 systèmes que vous avez placés ou promus gardent la leur. » with « Changer la graine » and « Annuler » (focus on « Annuler »). 
- **« Supprimer la galaxie… »**: « Les 5 systèmes, 4 routes et 2 zones de cette galaxie seront effacés. » (the counts are read when the dialog opens; if they changed meanwhile: « Cette galaxie a changé : relisez le décompte. » with the new counts), and, when a document exists, « Sa section « Document MJ » de la fiche « Notes MJ » sera retirée. » ; « Effacer la galaxie » / « Annuler ». Singular and plural follow the count (« 1 système », « 1 route », « 1 zone »; « 0 route »).
- **« Document MJ… »**: with no document, two choices — « Choisir une fiche » (a search field over the universe's sheets) or « Créer une fiche de type Savoir » (« Titre », « Galaxie — notes MJ » by default) — and « Écrire le document » (the section is GM only; the dialog says « Seul le MJ lit ce document. »). With a document: « Document dans « Notes MJ » », « Ouvrir la fiche », and its state — « À jour. », or « Le document n'est plus à jour. » — the write that made it stale has already filed the GM's proposal (S-5), so the dialog says « Proposition en attente — à appliquer dans les propositions » with a link to it, and offers « Proposer la mise à jour » only when the state is out of date and he has **no** pending proposal (he abandoned it) — the section changes only when the GM applies the proposal.

| State (adds to the table of E-21) | Text |
|---|---|
| conflict, system | « Ce système a changé depuis que vous l'avez ouvert.|
| conflict, route / zone / galaxy | « Cette route a changé depuis que vous l'avez ouverte. » / « Cette zone a changé… » / « Cette galaxie a changé depuis que vous l'avez ouverte. » + « Recharger » |
| hexagon taken | « Cet hexagone porte déjà un système. » (under « Hexagone ») |
| outside the map | « Cet hexagone est hors de la carte. » |
| name | « Erreur : le nom est obligatoire. » / « Erreur : 80 caractères au plus. » |
| route, same system | « Choisissez deux systèmes différents. » |
| route, already there | « Ces deux systèmes sont déjà reliés. » |
| zone, too short / crossing | « Un contour compte au moins 3 points. » / « Ce contour se croise. Corrigez-le. » |
| loading | a write in flight: the button shows « Enregistrement… » and the form is frozen; a dialog reading at opening (counts of « Supprimer la galaxie… », current seed of « Graine… », state of « Document MJ… », search of « Choisir une fiche »): « Chargement… » in its body, its confirm button disabled; if the reading fails: « Impossible de lire. Réessayez. » + « Réessayer » |
| error, texts | « Renommer » empty or over 80: the « name » texts below; « Graine… » empty or over 64: « Erreur : la graine fait 1 à 64 caractères. », stale: the conflict text; notes over 2 000: « Erreur : 2 000 caractères au plus. »; density outside 0–100: « Erreur : entre 0 et 100. »; zone, 65th vertex: « Un contour compte 64 points au plus. »; « Document MJ… » with a chosen sheet deleted or unreadable meanwhile: « Cette fiche n'est plus disponible. », and a document already put there by the other GM: « Cette fiche porte déjà un document. »; the sheet search with no result: « Aucune fiche. »; E-10 « Créer » failing: « L'enregistrement a échoué. Réessayez. », the tool disabled meanwhile: « Cet outil est désactivé. »; « Rendre visible » in version conflict: « Cette galaxie a changé depuis que vous l'avez ouverte. » + « Recharger » |
| refused while the screen is open | a write refused for the role (GM demoted, tool disabled, galaxy hidden meanwhile): the form stays with its input and says « Action refusée. » for a role lost, or the screen turns to « Page introuvable. switching to « Mode Joueur » with a gesture or form in progress cancels it and discards the input (the player view is exactly the read page) |
| write failed | « L'enregistrement a échoué. Réessayez. » (the form keeps its input) |
| connection lost | every write control disabled, « Connexion perdue. » (already shown); an open form keeps its input; a gesture in progress (vertices already tapped) keeps its points; the confirm buttons of an open dialog (« Effacer la galaxie », « Changer la graine ») are disabled until the connection returns |
| nothing defined (GM) | the empty text of E-21 stays, with « Placer un système » highlighted |
| long content | a zone of 64 vertices, 80-character names (panel wraps), a document listing 500 systems (the sheet scrolls; the list is cut under the section ceiling with « … n systèmes de plus non listés. ») |

**A zone that is a set of hexagons** *(`kanevas-outils-format-zones`, B-84, Z-6).* A zone the import wrote as a set of hexagons (up to 5 000; drawing one by hand is not offered) is drawn as one block: the fill follows the hexagons exactly, with no line between two hexagons of the zone, and the outline runs only along the outer edge (around an island or a notch too). Its tint is that of a polygon zone, and nothing on the map sets a secret zone apart; a zone is named on the map only when it is not shown at the opening (`affichage_defaut` false), by its name at its anchor (`ancreDeZone`). Selecting it (a click on its outline or its name; a click in its void selects nothing) opens the panel « Zone sélectionnée » whose line reads « Hexagones » and the count (« 800 ») instead of « Sommets ». « Modifier » opens the same form (name, colour, density, secret); it has no outline to correct. The shape is computed once per zone version and kept: panning or zooming the map moves it without recomputing. In Player mode, and for Léa, a secret zone leaves no shape and no name. A zone of 64 vertices drawn before looks and selects as before.

Criteria:
- Given Antor on « Galaxie d'essai » (4 systems, 3 routes, 1 zone), when he places « Port Noir » on an empty hexagon, traces a private route from it to « Vael » and draws a second secret zone, then Léa's map, search and journeys show none of the three, and the route's length is the grid distance (never typed).
- Given Antor switching to Player mode, then « Port Noir », the route, the zone and every write control are gone, and the toggle still offers « Mode MJ ».
- Given Antor and Mira both on « Vael », when Antor moves it one hexagon and Mira then saves her form with the version she read, then Mira reads « Ce système a changé depuis que vous l'avez ouvert. » and « Recharger » shows the moved system.
- Given a generated system tapped in « Placer un système », when Antor names it « Relais » and saves, then it is at the tapped hexagon, defined; and when he changes the seed after the confirmation, « Relais » stays and an undefined system elsewhere has moved.
- Given Antor opening « Document MJ… » and creating a sheet, then the sheet holds the section « Document MJ », Léa cannot read it, and a system placed afterwards makes the dialog say « Le document n'est plus à jour. » with « Proposition en attente » (no « Proposer » button, the proposal exists) while the text is unchanged; accepting the proposal updates it; abandoning it brings « Proposer la mise à jour » back.
- Given Antor on E-10 creating « Galaxie neuve » by « Carte de la galaxie », then it is « MJ seul », Léa does not list it; renamed « Galaxie du bord » and made visible she lists it; hidden again she reads « Page introuvable. » on its address.
- Given 5 systems, 4 routes and 2 zones, « Supprimer la galaxie… » says the sentence above and deletes them after « Effacer la galaxie ».
- Given Léa at 390 px, no write control is rendered; given Antor at 390 px, « Modifier la carte ▾ » holds the gestures and the form opens under the map.

## What the drawn stars and the tool change on E-21

The stars of undefined hexagons come from the Rust core (B-86); the panel of any star gains « Ouvrir le système », and « Réglages du générateur… » joins the GM actions. The existing switch « Secret (MJ seul) » of a system now also works on a drawn one (it anchors it first, the dialogue says so); for a Player a hidden system is an empty cell and the routes towards it are absent. The drawn-system rules
of E-21 do not change: same visibility, same promotion — « Promouvoir » and « Ancrer ce système » are one act on a drawn system (promotion + frozen interior).

## Reading the galaxy

Decisions of this slice, taken inside AD-122, AD-123, AD-126, AD-132, AD-133, AD-134 and AD-136 (they amend none). Marked **G-n**. It builds on the framework of `kanevas-outils-cadre` (declaration, `garde`, `accessible`, `resoudreOutil`, the `carte` contract); where it needs one more field of that contract it says so (G-8).

**G-1 — Files and layers.** SQL and guards live in `src/services/swn/` (AD-2: only `services/` reads or writes tables): `galaxies.ts` (galaxies, reading level, the row filters of G-2, listing for E-10), `lecture-carte.ts` (view by blocks, system, search), `trajet.ts` (journey), `cache-blocs.ts`. The rules are **pure functions without SQL or clock** in `src/outils/swn/regles/`: `hex.ts` (axial coordinates, distance, hexagon to pixel and back, polygon test), `generation.ts` (blocks), `chemin.ts` (shortest path and duration), `format.ts` (« 4,5 jours »). `src/outils/swn/index.ts` is the module declaration (`nom: 'swn'`, `portee: 'tous'`: `systemes_jeu` has no key, so the module applies to every game system and, in stub mode, to « Système d'essai »; one tool `swn/galaxie`, type `carte`, `visibiliteParDefaut {mj: true, joueur: true}`), `src/outils/swn/routes.ts` the module routes, `src/outils/swn/assistant.ts` the assistant tool. Frontend: `frontend/src/outils/swn/galaxie/` behind the registry of `frontend/src/outils/registre.ts` (dynamic import, AD-133). The migration takes its number at merge (AD-51) and creates the four tables of `docs/systemes/carte-spatiale.md` **complete** (including the columns `kanevas-outils-galaxie-tenir` writes: `fiche_id`, `section_id`, `version`), so that slice adds no migration for them.

**G-2 — Reading levels.** `niveauLecture(db, acteur, universId)` is the one place a role becomes a level: `'mj'` (a GM outside Player mode), `'joueur'` (a player, and a GM in Player mode, `?mode=joueur` read by the common pre-handler), `null` (no role, tool not `accessible`: everything answers `introuvable`). A galaxy that is not `visible` is `introuvable` at level `'joueur'` for a player; for a GM in Player mode it is `refuse` with `detail: 'mode_joueur'` (same convention as `lireCarte`). Row filters (the system part now lives in `lisibilite.ts`, AD-masquer-1; `galaxies.ts` re-exports it), used by **every** read (view, system, search, journey, assistant, cache): level `'joueur'` sees systems `secret = 0`, zones `secret = 0`, routes `publique = 1` **whose two ends are visible systems**; level `'mj'` sees all. No function returns a count of what is filtered out.

**G-3 — Generation of a block (AD-132).** *Superseded for the draw by `kanevas-carte-spatiale-etoiles` (AD-etoiles-1 to 2: one star per block, drawn by the Rust core; `bloc(graine, bx, by, champDensite) → {q, r}[]`. Block `(bx, by)` holds the hexagons `5·bx ≤ q ≤ 5·bx+4`, `5·by ≤ r ≤ 5·by+4` (`bx = floor(q / 5)`, so negative coordinates work). For each hexagon, `u = first 6 bytes of SHA-256("<graine>:<q>:<r>") / 2^48` and a system exists when `u < densite(q, r)`; the same `u` for the same triple, on every machine and every restart (tested with literal expected positions for a fixed seed on the trial data). **Density** of a hexagon: among the zones *readable at the caller's level* that contain its centre (polygon test), the **lowest** `densite` (a zone with `densite` null is ignored for this purpose); none: the galaxy's `densite_defaut`. The *defined* systems are **not** consulted: a defined system replaces the generated one on its hexagon **at read time**, only if the caller can read it. So a secret system's hexagon shows, for a player, exactly what it would show without that system. An anonymous system has no name, no link and no stored identity until promoted (`kanevas-outils-galaxie-tenir`); the panel shows « Système non défini » and its coordinates. *Cheapest to undo*: the density rule (lowest wins) is one function.

**G-4 — The block cache key (resolves the [TO VERIFY] of AD-132).** *Gains the exclusions and the generator version: AD-etoiles-6.* The cache holds only the *generated* positions of a block, never defined data (read fresh at each request under G-2). Key: `(galaxie_id, graine, bx, by, niveau, empreinte)` where `niveau ∈ {'mj','joueur'}` is the reading level of G-2 and `empreinte` is the SHA-256 of the sorted `(cle, version)` of the zones readable at that level — computed at each request (a galaxy has dozens of zones), so editing, adding or removing a zone, or changing the seed, changes the key and a stale entry is simply never asked again. Player mode and ordinary players share `'joueur'`: there is **no per-player knowledge** (mandate decision), so the key cannot be finer without being useless, and cannot be coarser without leaking. Memory only, least-recently-used, 4 000 entries. `cache-blocs.ts` exports `viderCacheBlocs()` and a `compteurs()` (hits, generations) for tests. *Tests*: Antor warms a block, Léa reads it with zero extra generation of a `'mj'` entry and equal to her cold read; a block under a secret zone is identical for Léa with and without the zone (the zone added then removed in the test).

**G-5 — Journey (B-72).** Pure `chemin.ts`. Lengths come from the stored `longueur` of readable routes (undirected). With engine `n` (integer 1–6, chosen on the screen, default 2), the **range** of a leg is `p × (n + 1)` cases where `p` is the module's common setting `portee_saut` (cases per engine level, integer 1–20, default 5, `systeme+univers`: the book's `5 + 5n`). A route longer than the range **is not usable** (it is not cut in two). Shortest path: Dijkstra on total length over usable routes; ties by fewer legs, then by the lexicographic list of system `cle`s (deterministic). **Duration** = Σ over legs of `longueur / n + 1` days (one day of transit per leg: the rule of Monsieur's current tool, « Theryn → Éneria, 7 cases, engine 2 = 3,5 + 1 = 4,5 jours »). Shown rounded to the nearest tenth, half up, comma as separator, trailing « ,0 » dropped, « 1 jour » singular below 2: `« 7 cases · 4,5 jours »`. *Hexagon distance* (measurement, E-21) is `(|Δq| + |Δr| + |Δq+Δr|) / 2`. `routes` = `toutes` is honoured at level `'mj'` only; at `'joueur'` it behaves as `publiques` (no error, no signal). A departure or arrival that is not a readable system is `introuvable`; no usable path is `{ trouve: false }` with one fixed text « Aucun trajet avec ce moteur. », never saying whether a hidden route, or a stronger engine, would give one. *Rejected*: minimising duration instead of length (the book's tool minimises length; both agree on the reference cases, length is the decided behaviour).

**G-6 — Routes (AD-124, AD-126).** Module routes behind `garde('swn/galaxie')`, under `/api/univers/:id/outils/swn/galaxie/`, all `GET`, thin over the services:

| Route | Gives |
|---|---|
| `galaxies/:gid` | `{ id, titre, visible, version, niveau, porteeSaut, reference }` (`niveau` lets the screen show GM controls later; `visible` only for `'mj'`; `reference` is `{ cle, nom, q, r }` or null — the galaxy's first *readable* defined system by identifier, computed at the caller's level, so the screen can write « 7 cases depuis Port-Sel » whatever blocks are loaded; a secret system is never the reference of a player) |
| `galaxies/:gid/blocs?de=bx,by&a=bx,by` | the rectangle of blocks, at most 12 × 12 (`invalide` above): `{ blocs: [{bx, by, generes: [[q, r]…]}], systemes: [{id, cle, nom, q, r, taille, couleur, classe}], routes: [{id, depuis: {cle, q, r}, vers: {cle, q, r}, longueur, publique?, type_lien?}], zones: [{id, nom, contour, couleur, affichage_defaut, secret?}] }`: systems inside the rectangle, routes with at least one end inside, zones whose bounding box meets it; `publique` and `secret` only at level `'mj'` |
| `galaxies/:gid/systemes/:cle` | the panel: `{ nom, q, r, taille, couleur, classe, notes, routes: [{ « avec »: {cle, nom}, longueur }], lien }` (`lien` = the stable address, G-7); notes as plain text |
| `galaxies/:gid/recherche?q=` | among readable systems, name containing the text after folding case and accents, 20 at most, ordered by name; `q` under 2 characters: empty list; the answer is a bare array `[{cle, nom, q, r}]`, not an object |
| `galaxies/:gid/trajet?depart=<cle>&arrivee=<cle>&moteur=<n>&routes=toutes\|publiques` | `{ trouve, etapes: [{cle, nom, q, r}], troncons: [{depuis, vers, longueur, jours}], cases, jours, libelle }`; `routes` absent means `toutes` (a player never sees the private routes anyway), any other value is `invalide` |

Every unknown, hidden or foreign identifier is the same 404 as an unregistered path (compared byte for byte in the tests, as `cadre` does). The view carries no more than the requested rectangle; there is no « whole galaxy » route.

**G-7 — The address of a system (AD-134, B-68).** `/univers/:id/outils/swn/galaxie/:gid?systeme=<cle>`: the stored identifier is the system's `cle` (stable across a re-import: the import keys every element by `cle`). Opening it loads the galaxy, centres on the system and opens its panel; a `cle` the caller cannot read gives the same « Page introuvable. » as a missing one. The screen keeps `?systeme=` in sync with the selection (history `replace`), so the address bar always holds a link to read. Nothing but the two identifiers is in the address (no coordinates, no name).

**G-8 — E-10 lists the galaxies; the `carte` contract gains an `id`.** `cadre` declares `cartes?(db, acteur, universId) → { titre, visible }[]`; this slice makes it `{ id, titre, visible }[]` (and amends `cadre`'s contract test) so that the entry has an address. The core function `listerCartesOutils(db, acteur, universId)` (in `services/outils.ts`) walks the active modules, keeps those whose tool is `accessible` for the actor and returns `{ module, outil, id, titre, visible }`; a player gets only visible ones. The route that lists maps for E-10 appends them with `type: 'outil'` and the address `/univers/:id/outils/:module/:outil/:id`; the core knows no module by name (AD-121 (module declaration)). The tool's screen is `OutilEcran` of `cadre`, which resolves the path segment after the tool to the module's component props `{ galaxieId }`.

**G-9 — Assistant tool (B-69, AD-136).** `swn_galaxie_trajet({ galaxie?, depart, arrivee, moteur?, routes? })`: names, not identifiers; `galaxie` optional when the actor reads exactly one (none readable: `'Introuvable.'`; several: `{ ok: false, erreur }` with the message « Précisez la galaxie. », which lists nothing); a system name is matched after folding case and accents among **readable** systems; none or several: `{ ok: false, erreur: 'Introuvable.' }` / `'Plusieurs systèmes portent ce nom.'` (the second says nothing about hidden ones: ambiguity is computed on readable systems only). The result is the object of the route above, so that screen and assistant agree. Actor `{compteId}`, no Player mode (as every assistant tool); never an `evenement`. Declared by `outilsAssistant` and present in `catalogueDe` only when the tool is `accessible`.

**Data additions (see `docs/systemes/carte-spatiale.md`).** Two columns beyond the framing's table, both needed by G-3: `swn_galaxies.densite_defaut` (real, 0–1; default 0.2 when this was written, now the core's `DENSITE_DEFAUT` = 0.68, AD-etoiles-7) and `swn_zones.densite` (real 0–1, null = no effect on density). Coordinates are integers with `CHECK (abs(q) <= 100000 AND abs(r) <= 100000)`. A zone's `contour` is a JSON array of `[q, r]` vertices of a simple polygon in axial coordinates (closed implicitly). The test is made **in axial coordinates**, the centre of a hexagon being its `(q, r)` itself: the axial-to-plane map is linear, so containment is the same in either frame and no conversion is needed; a centre exactly on an edge or a vertex counts as **inside** (tested: the secret system of the trial galaxy, on the edge of « Marches interdites »). *Cheapest to undo*: columns with defaults, no stored data derived from them.

**The trial galaxy and the stub seed.** « Galaxie d'essai » in « Éneria d'essai » (`visible`, seed `essai-1`, `densite_defaut` = the core's default, 0.68): systems « Port-Sel » (0, 0), « Vael » (7, 0), « Hesper » (1, 5) and « Station fantôme » (−4, 2, `secret`); routes Port-Sel–Vael (7 cases, public), Vael–Hesper (6, public), Port-Sel–Hesper (6, **private**); zone « Marches interdites » (secret, `densite` 0, contour `[[-12,2],[-4,2],[-4,8],[-12,8]]`). All invented. Expected by hand, written in the tests: Port-Sel → Vael, engine 2, public: `7 cases · 4,5 jours`; Port-Sel → Hesper, engine 2: Antor (all routes) 6 cases, `4 jours`; Léa (public) via Vael 13 cases, `8,5 jours`; with engine 1 (range 10) Léa's path is still 13 cases and `15 jours` (7 and 6 are within range); the « no path » case is tested by adding in the test a 12-case route as the only link and engine 1 (12 > 10).

**Interface (AD-133).** A `<canvas>` paints the sky, the pointy-top hexagons in axial coordinates, the zones, the routes and the stars (`CielGalaxie`); an SVG over it holds the names, the targets and the marks. Pan by pointer drag, zoom by wheel and pinch (Pointer Events, two pointers) from 0.08 to 3 times the reference scale. The view computes the blocks it shows, asks the missing ones and a margin around them (at most every 100 ms, at most 6 requests in flight), keeps them in memory keyed by `(bx, by)` and drops those far from the view; a change of Player mode empties the store. Names are written at every zoom while « Noms » is ticked and are truncated at 24 characters on the map (the panel shows the full name, 80 at most). Hover (mouse) or a tap (touch) on a system shows its name and distance in hexagons from the reference system (the one chosen as departure, else the `reference` of the galaxy's answer, G-6 — chosen because the exit criterion asks for a distance before any departure is chosen). Touch targets are at least 44 px (the maquette's `.t`); below 760 px the panels are under the map. Colours come from `frontend/src/ui/tokens.css` only; a system's `couleur` is one of the palette's named colours, never a free value (the column holds the name; the write is `galaxie-tenir`).

**Tests.** Pure: hexagon distance and conversion (round trip), generation (literal positions for a fixed seed, same call twice, negative coordinates, density 0 and 1), density by lowest zone, journey (the by-hand cases above, tie-break, range, no path), duration formatting (4,5 / 4 / 8,5 / 1 jour). Services on a temporary database with the stub seed: G-2 matrix (Antor, Mira, Léa, Roxane, a foreigner, Antor in Player mode on a visible and on a hidden galaxy), search never finds « Station fantôme » for Léa, a route to a secret system added in the test is absent from her view, journey and panel, the generated block over the secret hexagon equal with and without it, the cache (G-4). Routes: the table of G-6, the 404 compared byte for byte, a tool disabled or invisible. Assistant: same result as the route, absent when the tool is invisible, `{ok:false}` without event. Screen: Chromium at 390 px (see `docs/systemes/carte-spatiale.md`).

## The drawn stars

Slice 1 of the epic: the `generation` module of the core replaces the SHA-256 draw for the stars of the galaxy. No new screen, no new table. It
reads, from Éneria's `carte-interactive/generateur.js` (`hash32`, `rng` = mulberry32, `tirage`, `galaxie`/`blocSys`/`tropProche`, `tailleGen`,
`lettreDe`), what the port must reproduce. Identifiers: `AD-etoiles-n` (the epic's numbers are AD-138 to AD-150; these only detail them).

**Security and failure.** The core reads no file and no clock; the loader fails with a fixed message without a host path (socle). If the Wasm cannot be loaded on the server, a block request answers the existing generic server error (no silent fallback to the old draw: two draws would disagree). The exclusions never leave the server: a Player's response carries `generes` only, never the reason a cell is empty.

**Tests (layers of the socle).** (1) Rust: the fixtures; `hash32` and `rng` on literal values taken from the generator; a block with `densites` all 0 → none, all 1 → the candidate unless excluded; the neighbours of an excluded hexagon; `plan_vers_hex ∘ hex_vers_plan`. (2) Node: the same fixture file through `chargerModule('coeur')`, JSON identical to `generation-sortie-coeur.json`. (3) Browser: Chromium on the test page of the socle extended with this module, same JSON. (4) Service and E-21: a galaxy created on the neutral seed (stub universe) — the `generes` of the fixture blocks are the fixtures' stars; around a defined non-promoted system the six neighbours hold no star while around a promoted one the neighbouring drawn star keeps its place; an exclusion computed from a secret system is the same for the Player and the GM; a cache hit after an exclusion changes is never served stale.

## Cross-check of the scope

| Check | Result |
|---|---|
| Each need has a journey | B-86 P-22, P-25 · B-87 P-22 · B-88 P-22 · B-89 P-22, P-23 · B-90 P-23 · B-91 P-22, P-24 · B-92 P-22, P-24 · B-93 P-22, P-24, P-25, P-26 · B-94 P-24 · B-95 P-25 · B-96 P-22, P-26 · B-97 P-26 — **holds**. |
| Each human gesture has a screen | open, move, name, link, illustrate, anchor, place an element: E-23 · hide a system: E-21 · tune: E-24 · take over: no screen, the import script and its batch report (E-18 reports, P-20) · agent gestures: no screen, the catalogue — chosen. |
| Each screen has its data | E-23: `swn_astres`, `swn_formations`, `swn_elements`, `swn_systemes`, `swn_routes` (the exits) · E-24: `swn_reglages`, `swn_aspects`, `swn_galaxies` (seed, default density), `swn_zones` (density per zone, read) · E-9: the block of the sheet reads `swn_astres`, `swn_formations`, `swn_elements` — **holds**. |
| Each entity serves a journey | `swn_astres` P-22, P-24, P-25 · `swn_formations` P-22, P-24, P-25 · `swn_elements` P-22, P-26 · `swn_reglages`, `swn_aspects` P-23 — **holds**. |
