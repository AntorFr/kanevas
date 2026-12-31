# Screen gestures — Tool framework

What every tool shares (`/outils/:module/…`) and the trial tool. The routes of the `swn`, `battlemap` and `table` tools have their own lots. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/outils/:module/:outil/catalogue/apercu` | preview a catalogue file | door | API `POST /api/v1/univers/:id/outils/:module/:outil/catalogue/apercu` |
| `POST /api/univers/:id/outils/:module/:outil/catalogue/application` | apply a catalogue file | door | API `PUT /api/v1/univers/:id/outils/:module/:outil/catalogue` |
| `PUT /api/univers/:id/outils/:module/:outil/catalogue/:nature/:cle/masque` | hide or show a catalogue element | missing | no door but that of the SWN session catalogue (`PUT /api/v1/univers/:id/outils/swn/seance/catalogue/:nature/:cle/masque`) |
| `PUT /api/univers/:id/outils/:module/:outil/catalogue/:nature/:cle/retrait` | withdraw or restore a catalogue element | missing | no door but that of the SWN session catalogue (`PUT /api/v1/univers/:id/outils/swn/seance/catalogue/:nature/:cle/retrait`) |
| `POST /api/systemes/:id/outils/:module/:outil/catalogue/apercu` | preview a catalogue file for a system | exception | no-write: answers what applying the file would change |
| `POST /api/systemes/:id/outils/:module/:outil/catalogue/application` | apply a catalogue file to a system | missing | `PUT /api/v1/univers/:id/outils/:module/:outil/catalogue?niveau=systeme` reaches a system only through a universe attached to it |
| `POST /api/univers/:id/outils/:module/:outil/suppression` | delete the data of a tool in a universe | exception | decision: no token route deletes tool data, docs/systemes/outils/retrait.md |
| `PUT /api/univers/:id/outils/:module/reglages` | set the common settings of a module for a universe | missing | no door writes the settings of a tool |
| `PUT /api/univers/:id/outils/:module/:outil/activation` | enable or disable a tool in a universe | missing | no door enables a tool |
| `PUT /api/univers/:id/outils/:module/:outil/visibilite` | show a tool of a universe to a role | missing | no door sets the visibility of a tool |
| `PUT /api/univers/:id/outils/:module/:outil/reglages` | set the settings of a tool for a universe | missing | no door writes the settings of a tool |
| `POST /api/systemes/:id/outils/:module/:outil/suppression` | delete the data of a tool in a system | exception | decision: no token route deletes tool data, docs/systemes/outils/retrait.md |
| `PUT /api/systemes/:id/outils/:module/reglages` | set the common settings of a module for a system | missing | no door writes the settings of a tool |
| `PUT /api/systemes/:id/outils/:module/:outil/activation` | enable or disable a tool in a system | missing | no door enables a tool |
| `PUT /api/systemes/:id/outils/:module/:outil/visibilite` | show a tool of a system to a role | missing | no door sets the visibility of a tool |
| `PUT /api/systemes/:id/outils/:module/:outil/reglages` | set the settings of a tool for a system | missing | no door writes the settings of a tool |
| `POST /api/univers/:id/outils/:module/:outil/cartes` | create a map of a tool | missing | only a composed map is created by token (`POST /api/v1/univers/:id/outils/battlemap/cartes`), not a galaxy |
| `PATCH /api/univers/:id/outils/:module/:outil/cartes/:cid` | show a map of a tool to the players | missing | only a composed map is shown by token (`PATCH /api/v1/univers/:id/outils/battlemap/cartes/:cid`), not a galaxy |
| `DELETE /api/univers/:id/outils/:module/:outil/cartes/:cid` | delete a map of a tool | door | API `DELETE /api/v1/univers/:id/outils/battlemap/cartes/:cid` — only a composed map can be deleted, on the screen too |
| `POST /api/systemes/:id/responsable` | hand a system's responsibility to another account | missing | no door names the responsible of a system |
| `POST /api/univers/:id/outils/essai/g/sections` | write the trial generator's section | exception | stub: the trial module exists only under the stub and the tests |
