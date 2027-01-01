# Screen gestures — Galaxy (`swn/galaxie`)

The galaxy, its systems, routes and territories, and the inside of a system. A token writes it through the MCP tools `swn_*` or through the galaxy and atlas imports. The MCP tools pick a galaxy by its title: two galaxies of one universe with the same title cannot be told apart by them. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/outils/swn/galaxie/galaxies` | create a galaxy | missing | no door creates a galaxy; the import writes into one that exists |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid` | rename a galaxy, or show it to the players | missing | no door writes the galaxy itself |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/graine` | change the seed of a galaxy | missing | no door writes the seed |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid` | delete a galaxy | missing | no door deletes a galaxy |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes` | place a system | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`) creates a system, but never marks one placed on a drawn hexagon as promoted: the draw of its neighbours moves, where the screen leaves it unchanged |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes/:cle` | edit or move a system | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`) refuses a system changed or created on screen since the last import |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes/:cle` | remove a system | missing | no door removes a system |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes` | trace a route | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`) creates a route, but lacks the refusal of a route that already exists: it rewrites one it had imported |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes/:rid` | edit a route | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`) refuses a route changed or created on screen since the last import |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes/:rid` | remove a route | missing | no door removes a route |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones` | draw a territory | door | API `PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid` — one item of `zones`, under a key the script chooses |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones/:cle` | edit a territory | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`) refuses a territory changed or created on screen since the last import |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones/:cle` | remove a territory | missing | no door removes a territory |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/ancrage` | anchor a drawn system | door | MCP `swn_ancrer_systeme` |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres` | place a body | door | MCP `swn_placer_astre` |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle` | edit or move a body | door | MCP `swn_completer_astre` ; MCP `swn_deplacer_astre` |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle` | remove a body | door | MCP `swn_retirer` |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/illustrer-fiche` | make a body's picture the illustration of its sheet | missing | no door ties an illustration to a body |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones` | trace a ring or a cloud | door | MCP `swn_tracer_formation` |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle` | edit a ring or a cloud | door | MCP `swn_tracer_formation` — with `cle` and `version_lue` |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle` | remove a ring or a cloud | door | MCP `swn_retirer` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/fiche` | link a body to a sheet | door | MCP `swn_completer_astre` |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/fiche` | unlink a body from its sheet | door | MCP `swn_completer_astre` — `lien: null` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle/fiche` | link a ring or a cloud to a sheet | missing | no tool links a formation; the atlas import writes a whole system and refuses what was changed on screen |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle/fiche` | unlink a ring or a cloud from its sheet | missing | no tool unlinks a formation |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements` | place an element | door | MCP `swn_placer_element` |
| `PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle` | edit an element | door | MCP `swn_completer_element` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle/place` | move an element | door | MCP `swn_completer_element` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle/secret` | reserve an element to the GM, or show it | door | MCP `swn_completer_element` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle/fiche` | link an element to a sheet | door | MCP `swn_completer_element` |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle/fiche` | unlink an element from its sheet | door | MCP `swn_completer_element` — `lien: null` |
| `DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/elements/:cle` | remove an element | door | MCP `swn_retirer` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/secret` | hide a system from the players, or show it | door | MCP `swn_masquer_systeme` |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/transition` | set the transition radius of a system | missing | only the atlas import writes it (`PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid/systemes/:cle/atlas`), with the whole system, and it refuses what was changed on screen |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/reglages/apercu` | preview the settings of a galaxy | exception | no-write: answers what the proposed settings would change |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/reglages` | set the settings of a galaxy | missing | no door writes the settings of a galaxy |
| `PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/aspects/:type` | set the aspect of a kind of body in a galaxy | missing | no door writes a galaxy's aspects |
| `POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/document` | make the source document of a galaxy | missing | no door makes it |
