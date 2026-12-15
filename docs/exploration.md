# Exploration of forms

## `kanevas-factions` — the faction room (2026-12-15)

Reopened by Monsieur at his review of the first framing (2026-12-15): « au moins trois approches en
esquisse, la forme d'Éneria à égalité avec les autres. Ce que Monsieur veut voir : l'image du chef de
la faction, qui lui dit ce qu'il propose ; des choix déjà faits, qu'il n'a plus qu'à valider ou
refuser. » Those two wishes are demands, not starting assumptions: every approach below carries them.
The sketches are drawn in the navigation of `kanevas-navigation-univers` (its « documents » and
« surface » frames, AD-navigation-univers-1 and -7, read on its branch) and the charter's tokens.

Sketches (structure only, invented data; dark by default, `?theme=clair` for light; each with its
390 px phone view): `docs/maquettes/esquisses/factions-a-conseil.html`,
`factions-b-table.html`, `factions-c-salle.html`. *Not captured*: the pod that wrote them has no
browser (no Playwright, no Chromium); the finished mockup of the retained approach is captured in
dark, light and at 390 px by the slice that draws it, before its review.

**Finished mockups of B and A (2026-12-15, after Monsieur's 2nd review).** Monsieur, tempted by B,
asked to see it finished before choosing — every kind of a leader's proposal drawn on the map, its
leader panel (portrait, sentence, choices already made, Valider / Modifier / Refuser) and the phone —
with A beside it to compare. Painted in the charter and in the frames of `kanevas-navigation-univers`
(`nav-commun.css` and `nav-icones.js`, copied unchanged from its branch; `e47-factions.css` and
`e47-icones.js` add the room's pieces, no new token; faction colours and portraits are invented data,
their palette is the guardian's, AD-factions-12). Captured at 1280, 834 and 390 px in dark and light
in `docs/maquettes/captures-factions/` (the map stays nocturnal in both themes, as in
`kanevas-carte-rendu`):

- `docs/maquettes/e47-factions-b-table.html` — B: the room is the galaxy (« surface » frame), the
  « Factions » layer on the turn's draft (rings = bases, solid for a homeworld; squares = assets), the
  turn's order under the pill, « État », « Journal », « Registre », « Calques » at the top right. The
  leader whose turn it is speaks in a panel at the right; the map is laid out in the free space at
  its left, so the target is never under it. Then the **ten kinds** of proposal, each on the map
  framed on what it touches: attack (dashed arrow from the attacking asset to the target base, the
  target ringed, label « Attaque · 62 % »), purchase (dashed ghost asset and its price), expansion
  (dashed ghost base, odds), move (arrow between systems, ghost asset at the destination), repair
  (the base's hit points with the gain), sale (the asset faded, the money gained), refit (the asset
  and its ghost successor), described ability (its reach as a dotted circle, the effect as an
  arrow), other action (a flag on the world, « Saisir la planète · tour 1 sur 3 »), nothing (no
  drawing: the other factions dim, « Aucune action sur la carte », the panel alone carries it). On
  the phone the map is framed on the proposal and the leader speaks in a bottom sheet: folded
  (portrait, first line, the action and its odds, the three gestures) and drawn up (the whole panel).
  On an iPad (834 px) the panel stays at the right and the map is framed on the action.
- `docs/maquettes/e47-factions-a-conseil.html` — A: « documents » frame without tree, the room's
  pages under the bar (Tour, Factions, Renseignement, Chronologie, Chefs et conseillers); the leader
  speaks large (132 px portrait, its sentence), its choices with their odds, the checks (« Permis par
  le moteur », « Aucune fuite », refusals left), the three gestures and « Jouer autre chose (menu) »;
  « Avant Obscura, ce tour » with the order die. Then A with « Carte » open in the annex panel (the
  same drawing as B, smaller), then three other kinds (purchase, expansion, nothing).

What the mockups show, for the choice: **B carries both of Monsieur's wishes as well as A** (portrait,
voice, choices made, three gestures) and adds where things happen, at every width; its « Against »
above shrinks — a placeless proposal (« Rien », an asset bought at home) still reads, the phone sheet
folds to leave the map visible, and waiting for `kanevas-carte-rendu` costs little (Monsieur, 2nd
review). What B still costs: the leader's justification gets a 400 px panel (A gives it the page);
the room's other pages (state, journal, register, chronology, leaders) become panels or pages
opened from the map's commands, which the screens of `docs/ecrans.md` — written in A — would have to
be rewritten for; and the whole room, not only the layer, waits for `kanevas-carte-rendu`.

### Starting assumptions (what Éneria's room takes for granted)

| Assumption of Éneria's room | Confronted with the journeys |
|---|---|
| The **state of every faction** is on screen while playing (the « Factions » tab beside « Tour ») | P-58 needs it to judge a proposal, but only at moments: the leader's choices already carry their odds and targets. Visible all the time it competes with the proposal for the place. |
| The GM **builds the action in a form**; a leader's plan only pre-fills it (`chargerPlan`, Éneria's `factions_ui.js`) | Monsieur wants « des choix déjà faits » to validate or refuse: the proposal should be the object, the form the exception (« Modifier »). |
| **No leader on screen**: the plan is a block of fields; the justification is not shown at all (`justification`, `envisage` absent from Éneria's UI) | Monsieur wants « l'image du chef qui lui dit ce qu'il propose »: the leader, its voice, its reasons. |
| The **order is a queue** at the side, every faction's status at a glance | Kept by every approach (a strip or a list): the GM must see who is next and that the turn is « au fil ». |
| The **map is elsewhere** (a separate page); a location is a name | P-58 judges an attack or an expansion by where it is; B-210 already draws the factions on the galaxy. |
| The **journal is a tab** read at the end | P-58 step 9 reads it whole at the end; during play only « ce tour, avant nous » matters. |

### Competitors, by their screens

None looked at: no image of a competitor's faction-turn screen was reachable from this pod (no
browser). Known by name only, not described from memory: Foundry VTT's « SWN » system faction
sheets, Roll20 character sheets for SWN factions, Kanka's organisation entities. Éneria's own room
(`factions/salle-des-factions.html`, read in its source) is the reference form, approach C.

### Approaches — they differ on where the proposal lives and whether the state is always shown

**A — « Le conseil »** (`factions-a-conseil.html`, frame « documents » without tree). *Datum changed*:
the proposal is the whole screen; the state and the map are **called** (« État des factions »,
« Carte », in the navigation's annex panel E-43), not shown. The leader whose turn it is speaks: its
portrait, its name (« Le Conseil d'Obscura », or « La direction de … » when the lore names none), its
justification in its voice; under it « Ce que je propose »: the choices already made — action,
asset, target, defence, intention — each a row with its odds; three gestures « Valider et jouer »,
« Modifier » (opens the engine's menu pre-filled), « Refuser… » (a reason; the leader is asked again,
at most twice); « Jouer autre chose (menu) » for the GM's own action. The order is a strip of
portraits above; « Avant Obscura, ce tour » shows the factions already played with their dice. *For*:
exactly Monsieur's two wishes, nothing between him and the decision; one column that reads the same
at 390 px; no dependency on the galaxy rendering. *Against*: judging a location needs a gesture (the
map in the annex); a GM who likes to see all the factions at once must open « État des factions ».

**B — « La table de commandement »** (`factions-b-table.html`, frame « surface »: the galaxy map full
screen). *Datum changed*: the state is **always visible, on the map** (every faction's bases and
assets as the B-210 layer), and the proposal is **spatial** (its moves drawn as arrows with their
odds); the leader's portrait and voice in a floating panel with the same choices and the three
gestures. *For*: the most striking; where things happen is never a gesture away; the layer B-210 and
the room become one screen. *Against*: depends on `kanevas-carte-rendu` (not in `main`, AD-factions-12)
for the whole room, not only for the layer; the justification and the choices get a narrow panel; on
a phone the leader's sheet covers the map; a proposal with no place (a « rien », an asset bought at
home) draws nothing.

**C — « La salle d'Éneria »** (`factions-c-salle.html`, frame « documents »): Éneria's form as it is,
plus Monsieur's wishes where they fit. *Datum kept*: tabs Factions / Tour / Renseignement /
Chronologie, the order as a queue at the left, **the action built in a form**, the leader's plan a
block above it with its portrait and voice, « Charger dans le formulaire », « Appliquer ». *For*: the
GM knows it; every rule's field in view; the smallest step from Éneria. *Against*: the proposal is an
input to a form, not a decision to take (Monsieur's « choix déjà faits » become a pre-fill); the
leader's voice is a block among others; three panels at 390 px stack into a long page.

### Recommendation — *[À TRANCHER — the form is Monsieur's]*

*Updated after the finished mockups (2026-12-15)*: **B, « La table de commandement »**, now that its
mockup shows the leader's panel holds Monsieur's two wishes at every width and Monsieur accepts waiting
for `kanevas-carte-rendu`; A becomes the fallback. *Renversed if* Monsieur wants the leader's
justification to have the whole page (A), or the room playable before `kanevas-carte-rendu` ends (A).
If B is retained, `docs/ecrans.md` (section `kanevas-factions`) is rewritten in B before the split
into slices: E-47 becomes a surface, its other pages open from the map's commands. The text below is
the recommendation of the sketches, kept for the record.

*Before the mockups:* 
**A, « Le conseil »**, with the state and the map one gesture away (annex panel), and C's tabs kept
for what is not the turn: « Factions » (the state, the set-up of P-62, the publication switches),
« Renseignement » (E-48), « Chronologie », « Chefs et conseillers » (E-50) — as entries of the room's
own menu, the turn being its landing page. *Why*: it is the only approach where the proposal *is*
the screen, which is what Monsieur asked for; it holds on a phone; it waits for nothing but the
navigation. *Renversed if* Monsieur wants the map to be the room (then B, and the room waits for
`kanevas-carte-rendu`), or wants to keep building the action himself (then C with A's leader block).
The screens of `docs/ecrans.md` (section `kanevas-factions`) are written in A; the finished mockup
`docs/maquettes/e47-salle-factions.html` of the first framing (C's form) is withdrawn as reference
until Monsieur chooses, and is redrawn in the retained approach by the room's slice.
