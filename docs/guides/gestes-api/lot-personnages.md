# Screen gestures — Characters (`swn/personnages`)

The gestures on a character. The character import writes whole characters, not these gestures; their MCP tools come with a planned feature. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `PUT /api/univers/:id/outils/swn/personnages/:pid/jeu` | save the play state of a character | exception | awaited: kanevas-personnages-assistant, its MCP tool that plays a character |
| `POST /api/univers/:id/outils/swn/personnages/:pid/actions` | level a character up, make a level choice, or change its objects and credits | exception | awaited: kanevas-personnages-assistant, its MCP tools that level and equip a character |
| `POST /api/univers/:id/outils/swn/personnages/:pid/xp` | give experience | exception | awaited: kanevas-personnages-assistant, its MCP tool that gives experience |
| `PUT /api/univers/:id/outils/swn/personnages/:pid/joueur` | link a character to its player | exception | awaited: kanevas-personnages-assistant, its MCP tool that links a player |
| `PUT /api/univers/:id/outils/swn/personnages/:pid/fiche` | link a character to a sheet | exception | awaited: kanevas-personnages-assistant, its MCP tool that links a sheet |
| `PUT /api/univers/:id/outils/swn/personnages/:pid/libre` | set a character free of the rules, or not | exception | awaited: kanevas-personnages-assistant, its MCP tool that sets the free mode |
| `PATCH /api/univers/:id/outils/swn/personnages/:pid/identite` | rename a character, edit its notes or portrait | exception | awaited: kanevas-personnages-assistant, its MCP tool that changes the identity |
| `DELETE /api/univers/:id/outils/swn/personnages/:pid` | delete a character | exception | awaited: kanevas-personnages-assistant, its MCP tool that deletes a character |
