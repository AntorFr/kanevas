# Atlas import

Importing and correcting the atlas of a system from a script.

Part of the [spatial map](../carte-spatiale.md).

## P-25 — Take over Éneria's map (Monsieur, Saturday, Mac and private repository)

From the private Éneria repository, a script reads `atlas/systemes/*.yaml`, `systemes.yaml` and `astres.yaml` (the ships, cities and stations of a system's file travel as its `elements` list), and sends them to the import API of the target galaxy
(the galaxy already created on Éneria's seed by the conversion of P-20); the batch report counts created, unchanged and refused elements (bodies and map elements alike, each by its key). *Moment fort:* the GM opens the galaxy and a system of
the lore and finds Éneria's bodies at their places with their illustrations. *Failure path:* a refused element is reported with its path in the file and nothing is half written (as P-20).

## P-30 — Prepare and correct the map (Antor, GM; his script)

In « Créer / modifier » mode Antor places a system, draws a route, moves a body by hand (B-121): Escape during the drag abandons it, a written move can be undone by « Annuler le déplacement », and switching to Player mode takes the writing modes away without a reload. On a defined system he sets its **star** — class, continuous size, optional free colour — in the system's dialogue (B-117), and on each zone of the galaxy the switch « Affichée à l'ouverture de la carte » (B-118). His atlas script pushes the new
format (B-122) and the bodies' settings; the report names the settings that stay unrendered. On his system map he then sees what the format said: the planets of a companion round it, a moon at its hour round its planet, a star gone as a dim remnant (« Étoile disparue · <class> » in the list), and under « Lieux » in a body's dialog the elements put on it; Léa, a Player, reads the same except the elements reserved to the GM. *Failure path (the dialogue):* a colour typed « violet » is refused under its field (« Couleur invalide : #rrggbb attendu. »), nothing is saved and the other values stay typed. *Moment fort:* the recipe: both maps side by side at the same framing, and Monsieur judges (B-123).

## The import of the atlas

Detail of the slice's part of AD-145, B-93 and B-95; nothing here adds a screen, a table or a column (`version_importee` of `swn_astres` and `swn_formations` is in `docs/systemes/carte-spatiale.md` already; `transition` is the map's). Decisions marked **AD-atlas-n**. It builds on `-edition` (the write functions of `services/swn/` for a body, a ring or cloud, a system's transition) and `-liens` (the write of `fiche_id` under the sheet's guard); it composes them and writes no row of its own (AD-2).

```
{ "transition": 12.5,                                  // real >= 0, the system's transition radius (null: the core's default)
  "etoiles": [ { "cle", "type", "nom"?, "aspect"?, "fiche"?, "rang"? } ],   // rang: 0 main (default by list order), 1+ companions; orbite/heure/taille as for a body (taille required; orbite and heure default 0 for the main star)
  "corps":   [ { "cle", "type", "nom"?, "orbite", "heure", "taille", "etoile"?, "aspect"?, "fiche"?, "description"?,
                 "lunes": [ { "cle", "type", "nom"?, "orbite", "heure", "taille", "aspect"?, "fiche"?, "description"? } ] } ],
  "zones":   [ { "cle", "forme": "anneau"|"nuage", "nom"?, "parametres", "fiche"?, "description"? } ],
  "points":  [ { "cle", "type", "nom"?, "orbite", "heure", "taille", "aspect"?, "fiche"?, "description"? } ] }   // the comets
```

`etoile` (a star's `cle`) gives `etoile_rang`; absent, the main star (the star of `rang` 0); an unknown `cle` is refused (field `etoile`). `rang` defaults to the list order, must be unique among the stars, and the main star must exist when bodies are listed. `taille` is required everywhere; `orbite` and `heure` are required except for the main star (default 0 and 0). `type` is checked against the types the core's `generation` emits (star classes and body types, `anomalie` included, AD-systeme-2): an unknown one is refused (field `type`). `forme` is `anneau` or `nuage`, and `parametres` is validated by the core's formation validator (a ring: `de` < `a` and its arc; a cloud: its centres, haze, rocks, materials) — this slice copies none of its bounds. A moon's `parent_id` is its planet. `aspect` is the object the script built from the body's own `aspect` or from its entry of `astres.yaml` (it sends the result, never the catalogue, B-93); the core validates it (`valider aspect`, AD-147) and the refusal quotes its bound. `fiche` is the `cle` of a sheet already imported (`cle_origine`, as the relations of the fil): unknown or unreadable by the token's account → refused (field `fiche`, « Fiche inconnue. »), never a waiting link (the script sends the sheets first, P-25). Bounds (each a refusal at its path, like every other, AD-atlas-3; only a body over 8 MiB is refused whole, 413, by the scope): 8 stars, 80 bodies, 24 moons per body, 40 zones, 40 points, 8 MiB (the scope's), `cle` as the galaxy import's (`^[a-z0-9][a-z0-9-]{0,63}$`) and unique across `etoiles`, `corps`, `lunes`, `points` of the request (one namespace per system, `UNIQUE (systeme_id, cle)`). The mapping to rows: `etoiles` → `swn_astres` genre `etoile`; `corps` → `planete`; `lunes` → `lune`; `points` → `comete`; `zones` → `swn_formations`. `description`: plain text, 2 000 characters at most. *Rejected:* a flat list with `parent` keys — Éneria's file nests the moons and the script would have to flatten it; importing the aspects catalogue (B-93: not imported).
