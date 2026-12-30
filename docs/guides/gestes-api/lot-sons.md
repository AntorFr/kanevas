# Screen gestures — Sounds

The sound libraries of a universe, of a system and the global one, and the instance's tags and purge. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/sons` | add a sound | door | API `PUT /api/v1/univers/:id/sons/:cle` — the script chooses the key |
| `PUT /api/univers/:id/sons/:cle` | add a sound under a given key | door | API `PUT /api/v1/univers/:id/sons/:cle` |
| `POST /api/univers/:id/sons/:cle/importer` | import a sound of the global library | door | API `POST /api/v1/univers/:id/sons/:cle/importer` |
| `PATCH /api/univers/:id/sons/:cle` | edit a sound | door | API `PATCH /api/v1/univers/:id/sons/:cle` |
| `PATCH /api/univers/:id/sons/:cle/bibliotheque` | edit what the library says of a sound | door | API `PATCH /api/v1/univers/:id/sons/:cle` — part `bibliotheque` |
| `PUT /api/univers/:id/sons/:cle/fichier` | replace the file of a sound | door | API `PUT /api/v1/univers/:id/sons/:cle/fichier` |
| `DELETE /api/univers/:id/sons/:cle` | take a sound out of the library | door | API `DELETE /api/v1/univers/:id/sons/:cle` |
| `PUT /api/univers/:id/fiches/:fid/sections/:sid/sons` | set the sounds of a section | door | API `PUT /api/v1/univers/:id/fiches/:fid/sections/:scid/sons` |
| `POST /api/systemes/:sys/sons` | add a sound | door | API `PUT /api/v1/systemes/:sid/sons/:cle` — the script chooses the key |
| `PUT /api/systemes/:sys/sons/:cle` | add a sound under a given key | door | API `PUT /api/v1/systemes/:sid/sons/:cle` |
| `POST /api/systemes/:sys/sons/:cle/importer` | import a sound of the global library | door | API `POST /api/v1/systemes/:sid/sons/:cle/importer` |
| `PATCH /api/systemes/:sys/sons/:cle` | edit a sound | door | API `PATCH /api/v1/systemes/:sid/sons/:cle` |
| `PATCH /api/systemes/:sys/sons/:cle/bibliotheque` | edit what the library says of a sound | door | API `PATCH /api/v1/systemes/:sid/sons/:cle` — part `bibliotheque` |
| `PUT /api/systemes/:sys/sons/:cle/fichier` | replace the file of a sound | door | API `PUT /api/v1/systemes/:sid/sons/:cle/fichier` |
| `DELETE /api/systemes/:sys/sons/:cle` | take a sound out of the library | door | API `DELETE /api/v1/systemes/:sid/sons/:cle` |
| `PUT /api/systemes/:sys/fiches/:fid/sections/:sid/sons` | set the sounds of a section | door | API `PUT /api/v1/systemes/:sid/fiches/:fid/sections/:scid/sons` |
| `PATCH /api/sons/:cle` | edit a sound from the global library | missing | a GM edits on screen any global sound they see; `PATCH /api/v1/sons/:cle` also wants a library the token writes to hold it, else 404 or 403 |
| `PUT /api/sons/:cle/fichier` | replace a file from the global library | missing | a GM replaces on screen the file of any global sound they see; `PUT /api/v1/sons/:cle/fichier` also wants a library the token writes to hold it, else 404 or 403 |
| `POST /api/instance/sons/categories` | add a tag category | door | API `POST /api/v1/instance/sons/categories` |
| `PATCH /api/instance/sons/categories/:id` | rename a tag category | door | API `PATCH /api/v1/instance/sons/categories/:id` |
| `DELETE /api/instance/sons/categories/:id` | remove a tag category | door | API `DELETE /api/v1/instance/sons/categories/:id` |
| `POST /api/instance/sons/valeurs` | add a tag value | door | API `POST /api/v1/instance/sons/valeurs` |
| `PATCH /api/instance/sons/valeurs/:id` | rename a tag value | door | API `PATCH /api/v1/instance/sons/valeurs/:id` |
| `DELETE /api/instance/sons/valeurs/:id` | remove a tag value | door | API `DELETE /api/v1/instance/sons/valeurs/:id` |
| `POST /api/instance/sons/purge` | purge sounds | door | API `POST /api/v1/instance/sons/purge` |
