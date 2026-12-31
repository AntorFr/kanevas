# Screen gestures — Session catalogues (`swn/seance`)

The gestures the tool adds to the catalogues of profiles and combat ships; the others are in the tool framework's lot. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `DELETE /api/univers/:id/outils/swn/seance/catalogue/:nature/:cle` | delete an element of the catalogue | door | API `DELETE /api/v1/univers/:id/outils/swn/seance/catalogue/:nature/:cle` |
| `PUT /api/univers/:id/outils/swn/seance/catalogue/:nature/:cle/original` | give an element back to the game system's version | door | API `PUT /api/v1/univers/:id/outils/swn/seance/catalogue/:nature/:cle/original` |
