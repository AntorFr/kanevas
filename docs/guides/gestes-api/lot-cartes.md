# Screen gestures — Maps

The core maps (illustrated and graph). Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/cartes` | create a map | missing | only an illustrated map, under a key, is created by `PUT /api/v1/univers/:id/cartes/:cle`; a graph map cannot be |
| `PATCH /api/univers/:id/cartes/:cid` | rename a map or show it to the players | missing | `PUT /api/v1/univers/:id/cartes/:cle` reaches only an illustrated map by the key its import gave it: a map made on a screen has none |
| `PUT /api/univers/:id/cartes/:cid/fond` | replace the background | missing | `PUT /api/v1/univers/:id/cartes/:cle` reaches only an illustrated map by the key its import gave it: a map made on a screen has none |
| `PUT /api/univers/:id/cartes/:cid/fiche` | attach a map to a sheet | missing | `PUT /api/v1/univers/:id/cartes/:cle` reaches only an illustrated map by the key its import gave it: a map made on a screen has none |
| `DELETE /api/univers/:id/cartes/:cid/fiche` | detach a map from its sheet | missing | `PUT /api/v1/univers/:id/cartes/:cle` reaches only an illustrated map by the key its import gave it: a map made on a screen has none |
| `PUT /api/univers/:id/cartes/:cid/texte` | write the text of a map | missing | `PUT /api/v1/univers/:id/cartes/:cle` reaches only an illustrated map by the key its import gave it: a map made on a screen has none |
| `POST /api/univers/:id/cartes/:cid/elements` | place a sheet on a map | missing | no door reaches the elements of a map |
| `PATCH /api/univers/:id/cartes/:cid/elements/:eid` | move an element of a map | missing | no door reaches the elements of a map |
| `DELETE /api/univers/:id/cartes/:cid/elements/:eid` | take an element off a map | missing | no door reaches the elements of a map |
