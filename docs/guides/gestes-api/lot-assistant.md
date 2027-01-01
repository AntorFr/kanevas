# Screen gestures — Assistant, proposals and engines

The assistant, its proposals, the agentic library and the connections of the engines. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/assistant/messages` | ask the assistant | missing | no door talks to the assistant; the MCP door gives an outside agent its own tools |
| `POST /api/univers/:id/propositions/:pid/appliquer` | apply a proposed update | missing | no door reaches the proposals |
| `POST /api/univers/:id/propositions/:pid/abandonner` | drop a proposed update | missing | no door reaches the proposals |
| `POST /api/instance/assistant/jeton/connexion` | start connecting the assistant's subscription | missing | no door connects an engine |
| `POST /api/instance/assistant/jeton/code` | give the authorisation code of the assistant's connection | missing | no door connects an engine |
| `DELETE /api/instance/assistant/jeton/connexion` | cancel the assistant's connection | missing | no door connects an engine |
| `POST /api/instance/image/codex/connexion` | start connecting the image engine | missing | no door connects an engine |
| `DELETE /api/instance/image/codex/connexion` | cancel the image engine's connection | missing | no door connects an engine |
| `DELETE /api/instance/image/codex` | disconnect the image engine | missing | no door connects an engine |
| `POST /api/instance/agentique/elements` | add an element to the agentic library | door | API `POST /api/v1/instance/agentique/elements` |
| `PATCH /api/instance/agentique/elements/:id` | edit an element | door | API `PATCH /api/v1/instance/agentique/elements/:id` |
| `DELETE /api/instance/agentique/elements/:id` | remove an element | door | API `DELETE /api/v1/instance/agentique/elements/:id` |
| `PUT /api/instance/agentique/elements/:id/imports/univers/:uid` | activate an element in a universe | door | API `PUT /api/v1/instance/agentique/elements/:id/imports/univers/:uid` |
| `DELETE /api/instance/agentique/elements/:id/imports/univers/:uid` | take an element out of a universe | door | API `DELETE /api/v1/instance/agentique/elements/:id/imports/univers/:uid` |
| `PUT /api/instance/agentique/elements/:id/imports/systemes/:sid` | activate an element in a system | door | API `PUT /api/v1/instance/agentique/elements/:id/imports/systemes/:sid` |
| `DELETE /api/instance/agentique/elements/:id/imports/systemes/:sid` | take an element out of a system | door | API `DELETE /api/v1/instance/agentique/elements/:id/imports/systemes/:sid` |
