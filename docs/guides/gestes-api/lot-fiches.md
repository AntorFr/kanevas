# Screen gestures — Sheets, sections and relations

The sheets of a universe. A script addresses a sheet and a section by their key. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/fiches` | create a sheet | missing | the screen refuses a disabled type (`type_desactive`), which `PUT /api/v1/univers/:id/fiches/:cle` creates with a warning; MCP `creer_fiche` refuses it but takes neither sections nor payload |
| `PATCH /api/univers/:id/fiches/:fid` | edit the header of a sheet (title, sub-type, parent, status, gone mark, identifier, adventure of a report) | missing | the identifier (`cle`) of a sheet cannot be changed by token; the other fields are written by `PATCH /api/v1/univers/:id/fiches/:cle` |
| `DELETE /api/univers/:id/fiches/:fid` | delete a sheet | door | API `DELETE /api/v1/univers/:id/fiches/:cle` |
| `POST /api/univers/:id/fiches/:fid/type` | change the type of a sheet | door | API `PATCH /api/v1/univers/:id/fiches/:cle` — fields `type`, `pj`, `sousType` |
| `PUT /api/univers/:id/fiches/:fid/etiquetage` | set the aliases and labels of a sheet | door | API `PATCH /api/v1/univers/:id/fiches/:cle` — fields `alias`, `etiquettes` |
| `POST /api/univers/:id/fiches/:fid/sections` | add a section | door | API `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle` — a new key creates the section |
| `PUT /api/univers/:id/fiches/:fid/ordre` | reorder the sections | missing | `position` of `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle` moves one section, and a section managed by a tool is refused: two managed sections cannot be swapped |
| `PATCH /api/univers/:id/fiches/:fid/sections/:sid` | rename a section, set its audience and its author | missing | the author and the author's rights (`auteurId`, `auteurLit`, `auteurEcrit`) cannot be set, nor a managed section renamed or opened; title and player switches are written by `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle` |
| `DELETE /api/univers/:id/fiches/:fid/sections/:sid` | delete a section | missing | a section managed by a tool is refused (`section_geree`); any other one is deleted by `DELETE /api/v1/univers/:id/fiches/:cle/sections/:scle` |
| `PUT /api/univers/:id/fiches/:fid/sections/:sid/contenu` | write the text of a section | door | API `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle` — field `contenu` |
| `POST /api/univers/:id/fiches/:fid/sections/:sid/recalcul` | recalculate a managed section | missing | no door recalculates a section |
| `POST /api/univers/:id/fiches/:fid/sections/:sid/recalcul/proposition` | propose a recalculation of a managed section | missing | no door proposes a recalculation |
| `POST /api/univers/:id/fiches/:fid/sections/:sid/relations` | link a section to a sheet | door | API `POST /api/v1/univers/:id/fiches/:cle/relations` |
| `DELETE /api/univers/:id/fiches/relations/:rid` | remove a relation | door | API `DELETE /api/v1/univers/:id/relations/:rid` |
| `POST /api/univers/:id/fiches/:fid/personnaliser` | customise an element of the universe's system | door | MCP `personnaliser_fiche` |
| `DELETE /api/univers/:id/fiches/:fid/personnalisation` | go back to the element of the system | door | MCP `revenir_au_systeme` |
