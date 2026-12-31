# Screen gestures — Battle map (`battlemap`)

Library, art direction, generation batches, maps and tables. The token door registers the routes of the screens themselves (AD-battlemap-api-1). Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/outils/battlemap/assets` | add an asset | door | API `POST /api/v1/univers/:id/outils/battlemap/assets` |
| `POST /api/univers/:id/outils/battlemap/assets/depuis-fichier` | add an asset from a file of the media library | door | API `POST /api/v1/univers/:id/outils/battlemap/assets/depuis-fichier` |
| `PATCH /api/univers/:id/outils/battlemap/assets` | edit assets | door | API `PATCH /api/v1/univers/:id/outils/battlemap/assets` |
| `DELETE /api/univers/:id/outils/battlemap/assets` | remove assets | door | API `DELETE /api/v1/univers/:id/outils/battlemap/assets` |
| `PUT /api/univers/:id/outils/battlemap/direction` | write the art direction | door | API `PUT /api/v1/univers/:id/outils/battlemap/direction` |
| `POST /api/univers/:id/outils/battlemap/direction/annuler` | undo the last change of the art direction | door | API `POST /api/v1/univers/:id/outils/battlemap/direction/annuler` |
| `POST /api/univers/:id/outils/battlemap/direction/images` | add a reference picture | door | API `POST /api/v1/univers/:id/outils/battlemap/direction/images` |
| `POST /api/univers/:id/outils/battlemap/direction/images/depuis-fichier` | add a reference picture from a file | door | API `POST /api/v1/univers/:id/outils/battlemap/direction/images/depuis-fichier` |
| `DELETE /api/univers/:id/outils/battlemap/direction/images` | remove a reference picture named in the body | door | API `DELETE /api/v1/univers/:id/outils/battlemap/direction/images` |
| `DELETE /api/univers/:id/outils/battlemap/direction/images/:fid` | remove a reference picture | door | API `DELETE /api/v1/univers/:id/outils/battlemap/direction/images/:fid` |
| `PATCH /api/univers/:id/outils/battlemap/direction/images/:fid` | caption a reference picture | door | API `PATCH /api/v1/univers/:id/outils/battlemap/direction/images/:fid` |
| `PUT /api/univers/:id/outils/battlemap/lots` | save the generation batch | door | API `PUT /api/v1/univers/:id/outils/battlemap/lots` |
| `POST /api/univers/:id/outils/battlemap/lots/lancer` | start the batch | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/lancer` |
| `POST /api/univers/:id/outils/battlemap/lots/reprendre` | resume the batch | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/reprendre` |
| `POST /api/univers/:id/outils/battlemap/lots/arreter` | stop the batch | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/arreter` |
| `POST /api/univers/:id/outils/battlemap/lots/lignes/:lid/accepter` | accept a draft | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/lignes/:lid/accepter` |
| `POST /api/univers/:id/outils/battlemap/lots/lignes/:lid/regenerer` | generate a draft again | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/lignes/:lid/regenerer` |
| `POST /api/univers/:id/outils/battlemap/lots/lignes/:lid/ecarter` | discard a draft | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/lignes/:lid/ecarter` |
| `POST /api/univers/:id/outils/battlemap/lots/lignes/:lid/reessayer` | retry a failed line | door | API `POST /api/v1/univers/:id/outils/battlemap/lots/lignes/:lid/reessayer` |
| `POST /api/univers/:id/outils/battlemap/cartes` | create a map | door | API `POST /api/v1/univers/:id/outils/battlemap/cartes` |
| `POST /api/univers/:id/outils/battlemap/cartes/:cid/commandes` | edit a map | door | API `POST /api/v1/univers/:id/outils/battlemap/cartes/:cid/commandes` |
| `PATCH /api/univers/:id/outils/battlemap/cartes/:cid` | set a map: title, visibility, size | door | API `PATCH /api/v1/univers/:id/outils/battlemap/cartes/:cid` |
| `DELETE /api/univers/:id/outils/battlemap/cartes/:cid` | delete a map | door | API `DELETE /api/v1/univers/:id/outils/battlemap/cartes/:cid` |
| `POST /api/univers/:id/outils/battlemap/cartes/:cid/table` | open the game table of a map | door | API `POST /api/v1/univers/:id/outils/battlemap/cartes/:cid/table` |
| `POST /api/univers/:id/outils/battlemap/cartes/:cid/table/commandes` | play on the table | door | API `POST /api/v1/univers/:id/outils/battlemap/cartes/:cid/table/commandes` |
| `PUT /api/univers/:id/outils/battlemap/cartes/:cid/table/pions/:pid/proprietaire` | give a token of the table to a member | door | API `PUT /api/v1/univers/:id/outils/battlemap/cartes/:cid/table/pions/:pid/proprietaire` |
