# Screen gestures — Ships (`swn/vaisseaux`)

The ship designer and the rule sheets it makes. Rules and form of a line: [gestes-ecran.md](../../systemes/api/gestes-ecran.md).

| Route | Gesture | Verdict | Door or reason |
|---|---|---|---|
| `POST /api/univers/:id/outils/swn/vaisseaux/fiches-regles` | generate the rule sheets of the ship catalogue | missing | no door generates them |
| `POST /api/univers/:id/outils/swn/vaisseaux/calcul` | compute a design | exception | no-write: answers the figures and alerts of the design |
| `POST /api/univers/:id/outils/swn/vaisseaux/conceptions` | create the design of a ship sheet, for an author | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/conceptions`) creates a design but cannot name the member who writes it |
| `PUT /api/univers/:id/outils/swn/vaisseaux/conceptions/:fid` | save a design | missing | the import (`PUT /api/v1/univers/:id/outils/:module/:outil/conceptions`) refuses the field `vise`: it cannot say which element doubled holds apply to |
