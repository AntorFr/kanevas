# Screen gestures — Session of play (`table/seance`)

Preparing, taking away and reporting a session. The token door registers the routes of the screens themselves, except playing. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `PUT /api/univers/:id/outils/table/seance/seances/:cle` | create or edit a session | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle` |
| `DELETE /api/univers/:id/outils/table/seance/seances/:cle` | delete a session | door | API `DELETE /api/v1/univers/:id/outils/table/seance/seances/:cle` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/scenarios` | set the scenarios of a session | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/scenarios` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/scenes` | set the scenes | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/scenes` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/participants` | set the expected participants | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/participants` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/participants/:participant/confie` | hand a participant to a member | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/participants/:participant/confie` |
| `PUT /api/univers/:id/outils/table/seance/scenarios/:fiche/elements` | write the elements of a scenario | door | API `PUT /api/v1/univers/:id/outils/table/seance/scenarios/:fiche/elements` |
| `DELETE /api/univers/:id/outils/table/seance/scenarios/:fiche/elements/:element` | remove an element of a scenario | door | API `DELETE /api/v1/univers/:id/outils/table/seance/scenarios/:fiche/elements/:element` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/elements` | write the elements of a session | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/elements` |
| `DELETE /api/univers/:id/outils/table/seance/seances/:cle/elements/:element` | remove an element of a session | door | API `DELETE /api/v1/univers/:id/outils/table/seance/seances/:cle/elements/:element` |
| `DELETE /api/univers/:id/outils/table/seance/artefacts/:cle` | remove an animated display | door | API `DELETE /api/v1/univers/:id/outils/table/seance/artefacts/:cle` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/journaux/:journal/regle` | mark what was played apart as settled | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/journaux/:journal/regle` |
| `PUT /api/univers/:id/outils/table/seance/artefacts/:cle` | lay an animated display | door | API `PUT /api/v1/univers/:id/outils/table/seance/artefacts/:cle` |
| `POST /api/univers/:id/outils/table/seance/seances/:cle/bail` | take a session away on a device | door | API `POST /api/v1/univers/:id/outils/table/seance/seances/:cle/bail` |
| `DELETE /api/univers/:id/outils/table/seance/seances/:cle/bail` | give a session back, or break its lease | exception | decision: a token gives back a lease it holds, and breaking one is a gesture of the site, docs/systemes/outils/seance.md |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/remontee` | upload what was played without the server | door | API `PUT /api/v1/univers/:id/outils/table/seance/seances/:cle/remontee` |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/report` | report a session to the sheets | exception | decision: by token a closed session only is reported, docs/systemes/outils/seance.md |
| `POST /api/univers/:id/outils/table/seance/seances/:cle/commandes` | play the session | exception | decision: a token prepares and reads back, it never plays, docs/systemes/outils/seance.md |
| `PUT /api/univers/:id/outils/table/seance/seances/:cle/direct` | send a live stroke to the players' screen | exception | decision: a token prepares and reads back, it never plays, docs/systemes/outils/seance.md |
