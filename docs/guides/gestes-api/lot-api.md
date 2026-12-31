# Screen gestures — Tokens and history

The tokens of an account, those of the instance, and the history of a universe. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/compte/jetons` | create a token | missing | no door manages tokens |
| `PATCH /api/compte/jetons/:jid` | change the accesses of one's token | missing | no door manages tokens |
| `DELETE /api/compte/jetons/:jid` | revoke one's token | missing | no door manages tokens |
| `PATCH /api/instance/jetons/:jid` | change the accesses of any token (administrator) | missing | no door manages tokens |
| `DELETE /api/instance/jetons/:jid` | revoke any token (administrator) | missing | no door manages tokens |
| `POST /api/univers/:id/historique/:hid/restaurer` | restore from the history | missing | no door restores; `GET /api/v1/univers/:id/historique` reads the history |
