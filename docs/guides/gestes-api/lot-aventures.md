# Screen gestures — Adventures and their follow-up

Preparation tasks and session reports. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/fiches/:fid/taches` | add a preparation task | missing | no door reaches the preparation tasks |
| `PUT /api/taches/:tid` | tick a preparation task | missing | no door reaches the preparation tasks |
| `POST /api/univers/:id/comptes-rendus` | write a session report | missing | any member creates one on the screen, a token only for a GM (`PUT /api/v1/univers/:id/fiches/:cle`, type `compte_rendu`) |
