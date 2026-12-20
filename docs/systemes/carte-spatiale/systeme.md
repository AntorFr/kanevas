# Inside a system

The interior of a star system, its map (E-23), the reading by `lireInterieur` and the information architecture of the tool.

Part of the [spatial map](../carte-spatiale.md).

## The system screens

> Scoping proposed on  (`epic/kanevas-carte-spatiale`). Format: web, desktop and phone, pointer or touch; the map is a canvas
> (2D), the rest is the usual layout. Vocabulary: « système », « astre » (star, planet, moon, comet), « élément » (ship, city, station, base: not celestial), « zone » (ring or cloud), « orbite », « heure », « ancrer ».
> Visual bar (Monsieur: the system map and the illustrations must be **more beautiful than Éneria's today** (`carte-interactive/systeme.html`, `astres.py`); each celestial body is drawn on the map with its engine illustration, never as a plain disc. The recette judges on captures, compared with Éneria's.
> Mockups: `maquettes/e23-carte-systeme.html` (E-23), `maquettes/e24-reglages.html` (E-24, `kanevas-carte-spatiale-reglages`).

## Information architecture

Objects: a **galaxy** (E-21) holds **systems**; a system holds **bodies** (star, planet, moon, comet — `astre`), **zones** and **elements** (non-celestial: ship, city, station, base — `élément`, B-96); a body, zone or element may link to a **sheet**. A system is
**drawn** (nobody wrote it: the generator gives it) or **defined** (it has a row, its interior is stored and edited by the GM; « Ancrer ce système » is the act that defines a drawn one). Screens:

| Screen | Reached from | Serves to |
| E-21 (amended) | the tool, as today | « Ouvrir le système » on the panel of a star, drawn or defined; « Réglages du générateur… » (GM); the existing « Secret (MJ seul) » switch on a system, drawn or defined (B-97) |

**What `kanevas-carte-spatiale-etoiles` changes on E-21** (no new control, no new text): the drawn stars are those of the Rust core, at Éneria's places (one star at most per block of 5 × 5 hexagons, AD-etoiles-1), so the same dots appear on the same hexagons for the two bindings and for every visit. Around a defined system that is not promoted, the six neighbouring hexagons hold no drawn star, for the GM and for a Player alike; around a promoted system nothing moves. States, texts and roles are those of E-21 above.
| E-9 Sheet (amended) | the sheet, as today | gains the block « Sur la carte spatiale » (below) |
| E-23 System map | E-21; the « Sur la carte spatiale » block of a sheet (E-9); a shareable link | read the system, see and open the illustrations, follow links; GM: move, name (« Modifier… »), link, add a body, a zone or an element, remove, set the transition radius, anchor, hide an element |
| E-24 Generator settings | E-21 (GM) | settings and catalogue of aspects of the galaxy |

### Deep link

- Address: `/univers/:id/outils/swn/galaxie/:gid/interieur/<q>/<r>/astre/<cle>`, a second path of the E-23 screen (a file of `ecrans/` of its own, no router edited, AD-16); the screen hands the `cle` to the system page, which selects that body and opens its panel on arrival.
- The copied address carries the numeric universe id (`/univers/5/…`); the server redirects it to the readable form of the universe (`/univers/<name>/…`, AD-146), so the address bar after opening differs from the copied one: the same page.
- « Copier l'adresse » sits in the panel of a body (a small `Bouton` with the `Copy` icon, no new component) and copies the address above with the **origin of the page**, never the player mode (`?mode=joueur` is not in it); the confirmation is the toast « Adresse copiée. » (charte, Feedback), and where the browser refuses the clipboard the address is shown in the panel in a `ValeurCopiable` to copy by hand (no toast: a failure is never a toast).
- Unknown `cle` in a readable system, hidden or unknown system, no role: the same « Page introuvable. » as an unknown id, same bytes (the page of `ui/PageIntrouvable`); no body has a secret of its own, so a body is unreadable only when its system is.
- A body chosen on the map does not rewrite the address (only the copied link carries it); the back button leaves the system as before.
- Wording: the gesture is « Copier l'adresse » everywhere (the mockup `e23-rendu.html` shows it so); the English « Copy the address » elsewhere in this file names the same gesture.
- Roles: « Copier l'adresse » is offered to whoever reads the panel — Player, GM, GM in Player mode (the copied address is the same, never `?mode=joueur`); no role and a hidden system see « Page introuvable. » before any panel. A visitor with no session is sent to the sign-in page; after signing in she lands on the home page, not on the address (the sign-in keeps no return address: a limit of the app, not of this slice).
- States of the arrival:

| State | What is seen |
|---|---|
| loading | « Chargement du système… » (as E-23); the panel of the body opens as soon as the system is read, with no flash of another body |
| error | the core not loading: the list of bodies replaces the canvas; the body of the address is selected in that list, its panel is open and « Copier l'adresse » stays offered |
| unknown `cle` | « Page introuvable. » of the whole page, same bytes as an unknown system (a test compares them) |
| offline | « Connexion perdue. »; « Copier l'adresse » stays active (it copies locally, writes nothing) |
| clipboard refused | the panel shows the label « Adresse de l’astre » with the address in a `ValeurCopiable`, selected, no toast |
| empty | not applicable: an address always names a body |
| long content | a long body name wraps in the panel (the toast is the fixed « Adresse copiée. », it holds no name); a nameless body reads « Astre sans nom »; the address in `ValeurCopiable` wraps at 390 px, no horizontal scroll |

- Criteria:
  - Given the address of Clyra II copied from its panel, when it is opened in a new page, then Clyra opens with Clyra II chosen and its panel open.
  - Given Léa and the address of a body of a hidden system, when she opens it, then she reads « Page introuvable. », byte for byte as for an unknown system.
  - Given a `cle` that is no body of a readable system, when the address is opened, then the page is « Page introuvable. ».
  - Given a clipboard that refuses, when « Copier l'adresse » is pressed, then the address appears in the panel and no toast shows.
  - Given the GM in Player mode, when he copies an address, then it holds no `?mode=joueur`.
  - Given a slow read, when the address is opened, then « Chargement du système… » shows and the body's panel opens at the end with no flash of another body.
  - Given the core failing to load, when the address is opened, then the list of bodies replaces the canvas, the body of the address is selected and « Copier l'adresse » stays offered.
  - Given a lost connection, when « Copier l'adresse » is pressed, then it still copies the address and « Connexion perdue. » stays shown.
  - Given a body with a very long name, when its panel opens at 390 px, then the name wraps and the page has no horizontal scroll.
  - Given a visitor with no session, when she opens the address, then she is sent to the sign-in page, and after signing in she lands on the home page (no return address is kept).

## Roles × screens

| Screen | Player | GM | GM in Player mode | No role |
| E-23 | reads every body and zone, the elements the GM left readable, illustrations included (the panel's 3D view the same for every role); follows the links of readable sheets (text version, `-systeme`: a hidden system « Page introuvable. », no action); « Copier l'adresse » in the panel of a body | all, plus: move, name, modify, link, transition radius, add, remove, anchor; for an element: « Déplacer », « Poser sur un astre », « Modifier… », « Réservé au MJ », « Retirer »; « Illustrer la fiche » | as Player | « Page introuvable. » (hidden, not refused) |
| E-9 block « Sur la carte spatiale » | lines of readable elements, bodies and systems only; no block when none | as Player, plus the lines of « Réservé au MJ » elements with the badge « MJ seul » | as Player | « Page introuvable. » (the sheet is not readable) |
| E-24 | « Page introuvable. » (the entry is not shown) | reads and edits | the entry is shown, the screen opens read-only with « Mode joueur actif. » | « Page introuvable. » |

**Visibility (decision of Monsieur.** Everything the draw produces — stars, planets, moons, belts, comets, nebulae, anomalies — and the celestial zones are **always visible** in a system the reader sees: no body has a secret. What hides is (1) a **whole system**: for a Player its hexagon on E-21 is an empty cell (no star, no name), the routes towards it are gone, and its address answers « Page introuvable. » (B-97); (2) one **non-celestial element**, marked « Réservé au MJ »: absent for a Player — no slot, no count, no line in the list, no link from a sheet. The interior of a drawn system is readable by whoever reads its star on E-21 (confirmed by Monsieur).

## E-23 — System map

**Content**: a canvas with the star at the centre (companions at their orbit and hour), one orbit ring per body, at its own orbit, a moon's around its planet (checkbox « orbites »), the 12 hours (checkbox « heures »; 12 at the top, 3 at the right), bodies and
moons drawn as their engine illustration (a lit sphere with its surface, atmosphere and shadow, a star with its corona; the sprite is redrawn by the core at the size of the body, which is the same at every zoom: only its position follows the zoom, AD-echelle-1), ring and cloud zones, the elements (an icon of the kind on a coloured ring, a label; an element placed on a body is not drawn on the canvas: it is listed under « Lieux » in the body's panel, CS-9), the transition circle with the exits towards neighbouring systems (one per route readable by the reader as on E-21 — public, or any for the GM outside Player mode — towards a system readable by the reader, at the hour of the neighbour; a private route or a secret neighbour draws nothing, leaves no gap and no count), a side panel (below the
map on a phone) and a list of the bodies (text alternative, also the fallback when the core cannot run). Panel of a body: illustration, its name (visible to every reader of the system; only a body without a name (drawn nobody named, or defined without one) reads « Astre sans nom », for everyone), type, « Orbite 4 · 7 h » (and the
hexagon `q, r` of the system), link to the sheet or nothing, its description (plain text), « Voir l'illustration » (dialogue, high definition, zoom), and for the GM: « Déplacer », « Modifier… » (name, description, type from the catalogue, size, aspect preset and seed; for a zone, its parameters), « Lier à une fiche… »,
« Illustrer la fiche », « Retirer ». Panel of an element: name, kind, place (« Orbite 4 · 7 h » or « Sur Vael II »), description, link, and for the GM « Déplacer », « Modifier… », « Lier à une fiche… », « Réservé au MJ » (the `secret` switch: the only one on this screen), « Retirer ». The header menu of a system holds « Rayon de transition… » (GM). Two bodies may share an orbit and an hour: the map draws them side by side, nothing is refused. Header: system name or « Système sans nom (q, r) », mark « Tiré » or « Défini ». GM: « Ancrer ce système » (dialogue: « L'intérieur de ce système sera figé tel que vous le voyez ; les réglages du générateur ne le
changeront plus. »), « Ajouter un astre », « Ajouter une zone », « Ajouter un élément ». Any first edit of a drawn system asks the anchoring first.

| empty | a defined system with no element: GM « Ce système est vide. Ajoutez un astre. » ; Player « Rien à voir dans ce système pour l'instant. » (a drawn system is never empty: the generator draws 4 to 12 bodies; a system placed by hand starts empty) |
| loading | « Chargement du système… » (the core loads first; each body appears with a blurred low-resolution version of its illustration, then the sharp one: never a flat disc held on screen) |
| error | illustration not arriving: the body shows the low-resolution version, « Illustration indisponible. » + « Réessayer » ; core not loading: the list of bodies replaces the canvas, « La carte ne peut pas s'afficher ici. » |
| offline | the view stays, « Connexion perdue. » banner, writes disabled, illustrations already seen stay |
| refusal | system not readable: « Page introuvable. » ; a write by a non-GM is not offered |
| long content | 12 bodies, 4 moons each, 5 companions: labels collapse at the zoom-out; 80-character names truncated; a very high orbit extends the canvas, the view fits it |
| conflict | « Cet astre a changé depuis que vous l'avez ouvert. » + « Recharger » |

Criteria:
- Given Antor, GM, on a drawn system of the Éneria seed, when he opens it twice, he sees the same star, the same bodies at the same orbits and hours, marked « Tiré ».
- Given Antor moving a planet of a drawn system, then the anchoring dialogue appears first; once confirmed the mark reads « Défini » and the planet is at its new hour after a reload.
- Given Léa, Player, on a system where Antor set a station « Réservé au MJ », she sees all the bodies, anomaly included, and neither the station, nor a blank place, nor a count, in the map, the list or the sheet links; in Player mode, Antor sees what she sees.
- Given Antor hiding the drawn system (3, −5), Léa sees on E-21 an empty cell there, no route towards it, and its address answers « Page introuvable. »; in Player mode, Antor sees the same.
- Given Antor placing a ship on a planet, then moving the planet, the ship follows it; removing the planet asks the confirmation « Retirer Vael II ? Son élément (1) sera retiré. ».
- Given the captures of E-23 at desktop and 390 px in every theme, each body is drawn with its engine illustration and the map is judged more beautiful than Éneria's system map, side by side.
- Given the captures of E-23 at 390 px (and at desktop) on a system with 12 bodies, moons, a belt and elements, no label overlaps a body, an element or another label (labels move off, shorten or collapse at zoom-out, never overlay); « Aubépine (ville) » never covers « Vael II », nor a ship's label the belt.
- Given Antor named a planet « Vael IV », Léa reads « Vael IV » on the map, in the list and in the panel; the same planet drawn and never named reads « Astre sans nom » for both. A name is never a per-body secret.
- Given the recette, the captures of the system map and of the illustrations (every theme, desktop and 390 px) are laid side by side with Éneria's `carte-interactive/systeme.html` and its `astres.py` thumbnails; the recette fails if the new rendering is not judged more beautiful.
- Given a planet linked to a sheet Léa cannot read, she sees the planet without link; given one linked to a readable sheet, she follows the link, and the sheet shows « Sur la carte spatiale ».
- Given the body's panel at 390 px width, when Léa taps a planet, the panel opens below the map with its illustration, name, « Orbite 4 · 7 h ».
- Given the core failing to load, the list of bodies shows with the message and every panel action stays usable.
- Given Antor, « Illustrer la fiche » on a linked body adds the image to the sheet's illustration through the media library, visible as the sheet's own rules decide.

**The 3D view in the body's panel** (AD-vue3d-1 to 4). The panel of a planet or a moon of a planet's kind shows its 3D view **in place of the photograph**, in the same 4/3 frame under the sub line. *Loading*: the preview, then the photograph, exactly as before; once the 3D view's sharp maps (512) and its sky (the starfield's six faces round the body) are in, the turning body fades in over the photograph (160 ms, none under reduced motion) at the photograph's pose — for a planet with moons the camera starts farther back, just enough for its nearest moon to be in the frame, a small disc. It turns slowly by itself; a horizontal drag turns round it (a vertical swipe scrolls the panel), the arrows turn when the canvas has the focus; there is no zoom in the panel: « Voir en 3D » (kept, beside « Voir l'illustration ») opens the dialog, where the view comes closer and goes back. *Reduced motion*: one still picture, redrawn after a drag, never turning by itself. *Not seen*: when the panel is scrolled out, closed, covered or the tab hidden, the view stops (nothing drawn); it goes on where it was when seen again. *No WebGL2, failure, lost context*: the photograph stays, with no message in the panel; « Voir en 3D » still opens the dialog, which says why. *One view at a time*: one 3D context for the page — clicking another body (on the map, « Autour », « En orbite ») shows that body in the same context, its photograph first; opening « Voir en 3D » moves the view into the dialog (the panel shows its photograph under the dialog), closing it brings it back to the panel. *A moon*: the moon at the middle, its planet large behind it toward the bottom right, both lit by the same star, the planet's ring and its shadow as in the planet's view; the moon is always in front of its planet, in the panel and in the dialog, where coming closer or turning round the moon never passes its planet. A moon of a planet that has no 3D view is shown alone. *Moons to scale (both views)*: a moon is at most a tenth of its planet's radius, never less than a small visible disc, and the moons sit farther out, the gaps between them growing outward; the ring's shadow is softer (at most 80 % of the light taken, a penumbra of a few pixels) and the night side under a ring keeps a faint glow from its lit face. The numbers are those of the board `docs/maquettes/e23-vue3d-planche.html` (before / after, about ten planets), which the task that sets them delivers; the panel has no mockup of its own: its frame does not change, and what turns in it is the dialog's view. *Phone (390 px)*: the panel's frame keeps its width, the drag is horizontal only, the panel scrolls under a vertical swipe. The canvas is `role="img"`, « Vue 3D de <nom>, <type> »; the frame's « Illustration de <nom>, <type> » stays for the photograph under it. A star, a comet and an anomaly keep their photograph or picture. *The other states.* Roles: the same view for a Player, a GM and a GM in Player mode, for any body the reader reads (a hidden system stays « Page introuvable. »); nothing in it is a write. Offline: the 3D view is drawn in the browser from the core already loaded, so it keeps turning; the photograph keeps its own states (the preview, then « Illustration indisponible. » with « Réessayer » if it cannot come). Empty: a body with no 3D view (star, comet, anomaly) shows its photograph or picture as before; there is no « no 3D » message. Both failing: the photograph's states hold (the preview with « Illustration indisponible. » and « Réessayer »); while the 3D view covers the frame, that alert is not shown (the body is on screen) — it comes back if the 3D view fails. Extreme content: a long name is cut in the heading as before, the canvas's `aria-label` keeps it whole; a planet with four moons starts framing its nearest moon only (going back in the dialog shows the four); a ringed planet's first moon sits beyond its ring. No `B-n`: this is a change of an existing screen decided by Monsieur, as `carte-allure`'s amendments of E-23; its proof is the feature's exit criterion.

## P-22 — Read and tend a star system (Antor, GM, at a desk; Léa, Player, on a phone)

Antor opens the galaxy (E-21) of Lame d'Ébène on the Éneria seed, taps a star and chooses « Ouvrir le système » (E-23).
With `kanevas-carte-spatiale-carte` the map is testable as a canvas, and the lists of `-systeme` stay under it as the text alternative: the same system as lists « Corps » and « Zones » (each line: name, type, orbit and hour), read alike by Antor and by Léa, with « Page introuvable. » for a hidden system. Its strong moment: Léa, on her phone, reads the very lines Antor read, anomaly included. Steps 1 to 5 below are those of the map: `-carte` brings the taps and the illustrations (step 1 without the sheet link, and the high-definition image of step 2), `-liens` the link and « Illustrer la fiche », `-edition` the drag and the names, `-elements` the ship. Moment fort of `-carte`: Léa, on her phone, taps a planet and sees its illustration sharpen, the same planet Antor sees.
1. **E-23** shows the star at the centre, three planets, a belt, a comet, and the exits. He taps the second planet: the panel shows its illustration,
   « Orbite 4 · 7 h », its type, and the link to its sheet when one exists (B-92). The illustration turns in 3D once its maps are in (its photograph until then, or for good on a browser without WebGL2); a horizontal drag turns round the planet, « Voir en 3D » opens it full screen; tapping one of its moons under « Autour » shows the moon in front of the planet.
2. « Voir l'illustration » opens the high-definition image (cached after the first time); « Illustrer la fiche » adds it to the linked sheet (offered only on a linked body: for the planet of step 1 it is there because its sheet exists; otherwise he first links it, « Lier à une fiche… », then illustrates). « Délier » takes the link off at once.
3. He drags the planet to another hour: orbit and hour update, the change is saved (it **anchors** the system if it was only drawn, that is defines it — the dialogue
   says so first, B-93; the same dialog opens from the menu « Système › Ancrer ce système », and « Annuler » there leaves the system drawn). He may also enter the place by « Déplacer » in plane or hexagon coordinates, add a body or a zone from the menu « Système », remove a body (the dialog counts its moons) and set the transition radius. He names the planet (a drawn element has no name until he gives one) and links it to the sheet « Vael II ».
4. He places the ship « Aube-Brisée » on the second planet, orbit and hour following the planet, linked to its sheet (B-96).
5. **Moment fort:** Léa, on her phone, opens the same system: every body is there with its illustration, the new name and, from the sheet, « Sur la carte spatiale ». The ship is there
   too, unless Antor set it « Réservé au MJ »: then there is no empty slot and no count.

*Failure path:* an illustration that cannot arrive → the blurred version with « Illustration indisponible. » + « Réessayer »; the server does not answer → « Impossible de lire ce système. » + « Réessayer », or the list already read under « Connexion perdue. »;
« La carte ne peut pas s'afficher ici. » (E-23 states); a body moved by another GM meanwhile → « Cet astre a changé depuis que vous l'avez ouvert. » + « Recharger »; an orbit or hour out of bounds in « Déplacer » → « Orbite invalide. » and nothing saved. A link that fails → « Impossible d'enregistrer. » with « Réessayer »; the sheet deleted while he chose → « Cette fiche n'existe plus. »; an illustration that cannot be added to the sheet → « L'illustration n'a pas pu être ajoutée. » + « Réessayer »; Léa, before a body whose sheet she cannot read, sees the body with no link at all.

## P-24 — An external agent completes a system (agent with a token, GM watching)

The GM asks his agent (via kanevas-synchro's MCP) to flesh out a drawn system. The agent reads the system (all elements, coordinates, links), completes the aspect and the description of a body,
names it, links it to an existing sheet, then **anchors** the system. *Moment fort:* the GM reloads E-23 and sees the named body, its link and the « Défini » mark. *Failure path:*
a body asked at an orbit out of bounds is refused with its code.

## Reading the interior

Slice 2 of the epic: the interior of a system is drawn by the core (`generation`), stored by nobody yet, and read by `lireInterieur` as a **text list** on E-23
(`docs/maquettes/e23-liste-corps.html`). No canvas (`-carte`), no write (`-edition`). Identifiers: `AD-systeme-n` (they detail AD-141, AD-143, AD-148, AD-150).
It reads, from Éneria's `carte-interactive/generateur.js`, `systeme()`, `sequence()`, `effectifs()`, `compagne()`, `nuageParDefaut()`, `classeAstre()` and the tables `PLAGES`, `FREQ`, `TOTAL`, `LUNES`, `LUNE_DE`, `COMPAGNES`.

**Tests.** (1) Rust: `fixtures/generation-systemes.json` — twenty systems of the neutral seed, played by Éneria's own `systeme()` (same method as `generation-galaxie.json`, AD-etoiles-5: `R` absent, sprite fields stripped, ids as `cle`), compared on structure and exact counts, reals to 1e-9; the serde round trip of the answer; `transition_defaut` equal to `transition` on the fixtures; `orbite_heure_vers_plan` round trip. (2) Node and browser: the same file through `chargerModule('coeur')` and the Chromium page, same JSON. (3) Service: `lireInterieur` — two reads of a drawn system are identical; a row set directly in base (a defined system with an `anomalie`) is read as « defini » with its own rows and not the draw; an unknown hexagon, a hexagon with no star, a secret defined system for a Player and for the GM in Player mode → `introuvable`, the same body of answer; the GM outside Player mode reads the secret one; no `fiche_id`/`secret` key in any answer. (4) Route and screen: the states of E-23, « Astre sans nom », the E-21 link; the migration climb test on an example base at the previous schema.

## Drawing the system map

Slice 3 of the epic: E-23 stops being a list and becomes the **canvas** of `docs/maquettes/e23-carte-systeme.html` (the accepted direction), every body drawn by its engine
illustration (B-88, B-89). Identifiers: `AD-carte-n` (they detail AD-139, AD-140, AD-142, AD-149, AD-150). The list of `-systeme` stays, under the canvas, as its text alternative and
as the fallback. No write (`-edition`), no link action (`-liens`), no non-celestial element (`-elements`), no editable catalogue (`-reglages`).

**Tokens and sprites.** The sky is `--ciel`, `--ciel-trait`, `--ciel-halo` (same value in both themes, a space stays dark; created by this slice in `tokens.css`, contrasts measured by `contraste.py` for `--texte-3` and the labels over `--ciel` in both themes). Colours of bodies are the aspect's, drawn by the core, not tokens.

**Tests.** (1) Rust: `dessiner_astre` twice on the same aspect, side and version gives the same bytes; a changed palette gives other bytes; each family of the default catalogue draws a non-uniform image (more than one colour) at 64 and 256 px; an unknown type and a side of 8 give the error value, no panic; no read of a file. (2) Node: `illustrationAstre` — the route answers the image for a drawn system and for a defined one; **the same body of `introuvable`** for an unknown `cle`, an unknown hexagon, a hidden defined system (a Player and the GM in Player mode), and a non-integer `q`; `invalide` on `cote` out of range; the second call reads the cache (no render, counted by the worker stub); a third concurrent render waits (at most two workers at a time, observed with a render stub); the cache holds no `*.tmp` after a restart; a changed aspect writes another file; `lireSorties` — a public route towards a readable neighbour gives its entry, a private route, a route towards a hidden neighbour, and (for a Player, and the GM in Player mode) a secret system give none and the same `introuvable` for a hidden origin, the GM outside Player mode reads the private one. (3) Pure: `placerEtiquettes` on the fixture, both widths. (4) Browser (Chromium page of the socle): the canvas shows the 12-body fixture and the label test hook reports no overlap at 390 px and at 1280 px; with the core made unavailable the lists show with « La carte ne peut pas s'afficher ici. »; the checkboxes toggle orbits and hours; a body opens its panel by Enter. The fixture system of the browser test is **written in rows by the test** (a defined system of 12 bodies with moons, a belt, companions): no write exists yet in the product. (5) Captures for the recette, not asserted: E-23 at 1280 and 390 px in each theme, and each family's illustration, laid beside `systeme.html` and the `astres.py` thumbnails.

## Interfaces, security and stubs

**Interfaces.** Routes under the tool's scope (`/universes/:uid/…`, as the galaxy's): read a system, write an element, anchor, settings, aspects, illustration; refusal codes in `ErreurService.detail`: `orbite_invalide` (invalide), `astre_inconnu` (introuvable), `fiche_inconnue` (invalide), `reglage_invalide` (invalide, with `champ`), `systeme_inconnu` (introuvable: the system was deleted since the reader opened it, E-21 hiding), `a_change` (conflit: the element, system or settings changed since the reader opened them, E-23 and E-24 « conflict » states). The browser requests a system only when opened.

**Deployment and operations.** The Rust build stage of the `Dockerfile` is that of `kanevas-socle-rust` (this epic only adds its crate to it); no new service, port or volume; the cache is under the data volume. Image size and build time are measured at the first Rust task. A galaxy created before the change keeps its `graine` and takes `version_generateur` 1 at the migration.

**Security.** Threats: resource exhaustion by renders and by oversized JSON, a secret leaking by a picture or a link. Against: bounded aspect and settings JSON, bounded render size and concurrency (AD-142), the element's guard on every read (AD-141, AD-144), the type of an image sniffed from bytes as everywhere. The core runs sandboxed in the browser and in a worker on the server, and reads no file.

**Stubs.** None needed: generation and drawing are deterministic and use no token; the recette plays on the stub universe of `KANEVAS_STUB=1`, seeded with a drawn galaxy on the neutral seed.
