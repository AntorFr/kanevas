# Screen gestures — Game systems

The systems, their attachment to a universe, their sheet types, their elements and their GMs. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/systemes` | create a system | missing | no door creates a system |
| `PUT /api/univers/:id/systeme` | attach or detach the system of a universe | missing | no door attaches a system |
| `POST /api/univers/:id/systeme-nouveau` | create a system and attach it | missing | no door creates or attaches a system |
| `PUT /api/univers/:id/types/:type` | enable or disable a sheet type in a universe | missing | no door writes the types; `GET /api/v1/univers/:id` reads them |
| `PUT /api/systemes/:sid/types/:type` | enable or disable a sheet type in a system | missing | no door writes the types of a system |
| `POST /api/instance/systemes/:sid/membres` | name a GM of a system (administrator) | missing | no instance door reaches the GMs of a system |
| `DELETE /api/instance/systemes/:sid/membres/:compteId` | remove a GM of a system (administrator) | missing | no instance door reaches the GMs of a system |
| `POST /api/systemes/:sys/fiches` | create a element | missing | the screen refuses a type the system disables (`type_desactive`), which `POST /api/v1/systemes/:sid/fiches` creates with a warning; MCP `systeme_creer_fiche` is the nearest door that refuses it |
| `PATCH /api/systemes/:sys/fiches/:fid` | edit the header of a element (title, sub-type, parent, status, gone mark, identifier) | missing | the identifier (`cle`) of a element cannot be changed by token; the other fields are written by `PATCH /api/v1/systemes/:sid/fiches/:fid` |
| `DELETE /api/systemes/:sys/fiches/:fid` | delete a element | door | API `DELETE /api/v1/systemes/:sid/fiches/:fid` |
| `POST /api/systemes/:sys/fiches/:fid/type` | change the type of a element | door | API `PATCH /api/v1/systemes/:sid/fiches/:fid` — fields `type`, `pj`, `sousType` |
| `PUT /api/systemes/:sys/fiches/:fid/etiquetage` | set the aliases and labels of a element | door | API `PATCH /api/v1/systemes/:sid/fiches/:fid` — fields `alias`, `etiquettes` |
| `POST /api/systemes/:sys/fiches/:fid/sections` | add a section | door | API `PUT /api/v1/systemes/:sid/fiches/:fid/sections/:scle` — a new key creates the section |
| `PUT /api/systemes/:sys/fiches/:fid/ordre` | reorder the sections | door | API `PUT /api/v1/systemes/:sid/fiches/:fid/sections/:scle` — field `position`, one section at a time; an element of a system holds no managed section |
| `PATCH /api/systemes/:sys/fiches/:fid/sections/:sid` | rename a section or set its audience | door | API `PUT /api/v1/systemes/:sid/fiches/:fid/sections/:scle` — fields `titre`, `joueursLisent`, `joueursEcrivent`; a system space has no player to name as author |
| `DELETE /api/systemes/:sys/fiches/:fid/sections/:sid` | delete a section | door | API `DELETE /api/v1/systemes/:sid/fiches/:fid/sections/:scle` |
| `PUT /api/systemes/:sys/fiches/:fid/sections/:sid/contenu` | write the text of a section | door | API `PUT /api/v1/systemes/:sid/fiches/:fid/sections/:scle` — field `contenu` |
| `POST /api/systemes/:sys/fiches/:fid/sections/:sid/recalcul` | recalculate a managed section | missing | no door recalculates a section |
| `POST /api/systemes/:sys/fiches/:fid/sections/:sid/recalcul/proposition` | propose a recalculation of a managed section | missing | no door proposes a recalculation |
| `POST /api/systemes/:sys/fiches/:fid/sections/:sid/relations` | link a section to an element | missing | the system door has no relation route |
| `DELETE /api/systemes/:sys/fiches/relations/:rid` | remove a relation | missing | the system door has no relation route |
