# Screen gestures — Session, universes and members

Sign-in, sign-out, the preview, universes, their members and the instance settings. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/auth/logout` | sign out | exception | session: closes the browser's session, a token has none |
| `PATCH /api/moi` | change one's own pseudo, login or mail | exception | decision: AD-connexion-4 withholds from a token what signs a person in |
| `POST /connexion-bouchon` | sign in as a stub account | exception | stub: registered only under `KANEVAS_STUB=1`, in place of Authelia |
| `POST /api/apercu` | preview a Markdown text | exception | no-write: answers the HTML the reading would render |
| `POST /api/univers` | create a universe | missing | no door creates a universe |
| `PATCH /api/univers/:id` | rename a universe, edit its description or its identifier | missing | no door writes a universe; `GET /api/v1/univers/:id` reads it |
| `DELETE /api/univers/:id` | delete a universe | missing | no door deletes a universe |
| `POST /api/univers/:id/membres` | add a member | missing | no door reaches the members of a universe |
| `PATCH /api/univers/:id/membres/:compteId` | change the role of a member | missing | no door reaches the members of a universe |
| `DELETE /api/univers/:id/membres/:compteId` | remove a member | missing | no door reaches the members of a universe |
| `POST /api/instance/univers/:id/membres` | add a member to any universe (administrator) | missing | no instance door reaches the members of a universe |
| `PATCH /api/instance/univers/:id/membres/:compteId` | change a member's role in any universe (administrator) | missing | no instance door reaches the members of a universe |
| `DELETE /api/instance/univers/:id/membres/:compteId` | remove a member from any universe (administrator) | missing | no instance door reaches the members of a universe |
| `PUT /api/instance/reglages` | set the instance's upload size limit (administrator) | missing | no instance door writes the settings |
| `DELETE /api/instance/cles-connexion/:id` | release a former login or mail still reserved (administrator) | exception | decision: AD-connexion-10 keeps from any token the release of a value: it decides whose account a person signs in to |
