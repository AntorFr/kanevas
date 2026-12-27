# Assistant — the member's assistant (E-12)

Every member of a universe has an assistant opened from a floating button on each screen of the universe. It searches, summarises and edits what the person may read and write, no more and no less (B-26). A GM's assistant also creates sheets, proposes a world update and generates an image (B-27); a player's cannot. Parent page: [assistant](../assistant.md).

## Needs

- **B-26** — Each member has an assistant opened from a button present on every screen of a universe (E-12): it searches, summarises and edits what the person may read and write, no more and no less; a refusal is the same as through the interface. Journeys: P-3, P-6, P-7.
- **B-27** — A GM's assistant may also create sheets (campaigns and scenarios are `aventure` sheets, created through `creer_fiche`, AD-126), propose a world update (see [propositions](propositions.md)) and generate an image; a player's cannot.
- **B-25** — When a GM asks the assistant for a section image, the image is generated and attached in one action; a failure attaches nothing.

## Screen E-12 — Assistant

Mockup: `docs/maquettes/e12-assistant.html` (content and states).

**The button.** « Demander à Kanevas », bottom right, on every screen of a universe for a member (GM or player). It exists neither outside a universe nor for an account without a role in that universe (the instance admin without a role): the screen has no button, the address `/univers/:id/assistant` answers « Page introuvable. », and the API route answers 404 (AD-75). The button is mounted by `frontend/src/ecrans/assistant.tsx` in its own React root beside the router; no shell component is edited. The screen reads the address and navigates through `ecrans/assistant/adresse.ts` (history entry and `popstate`). A sheet's player-mode toggle has no effect on the assistant, which keeps the real role's catalogue (AD-74); the panel says so through its badge.

**The panel.** 380 px on the right on desktop; the whole screen under 760 px. It opens through the button and closes through « Fermer » or Escape, and focus returns to the button. Top to bottom:

- the header: « Kanevas — assistant », the catalogue badge (« MJ » or « Joueur »), « Nouvelle conversation », « Fermer »;
- the thread: the person's messages and the assistant's answers in plain text, oldest first, aligned on the latest message;
- below an answer, one block per event (AD-76): « Écrit par l'assistant » with the label (« Section « Notes de la table » complétée ») and an « Ouvrir » link to what was written (E-9 for a sheet, E-45 or E-46 for a character: [personnages-assistant.md](../outils/personnages-assistant.md)); the proposal block (see [propositions](propositions.md)); the « Image attachée » block (below). `assistant/blocs/registre.ts` has one row per event `type`;
- the input: a field labelled « Demander à Kanevas » (hint « Votre question ») and « Envoyer » (Enter sends, Shift+Enter inserts a line break).

**The thread.** It lives in the browser, in `assistant/fil.ts`, outside the router and browser storage (AD-28): it survives screen changes and closing the panel, and disappears on reload, universe change and sign-out; « Nouvelle conversation » clears it. The client sends the message and the last 20 messages (AD-75).

**What each role sees.** Where the tool « Personnages » is on, every member also has the character tools ([personnages-assistant.md](../outils/personnages-assistant.md)). Player: search, read a sheet, read a section, edit a section, append a paragraph. GM: the same plus `creer_fiche`, proposals and image generation. A player who asks for an image or a sheet lacks the tool: the assistant says it cannot, with no event. Whatever the role, the assistant reads and writes only what the person can: a closed section is « Introuvable. », a readable section without write access is « Vous ne pouvez pas modifier cette section. » (AD-74).

| State | What is shown | Actions |
|---|---|---|
| Empty | « Demandez-moi de chercher, de résumer ou d'écrire dans ce que vous pouvez lire et écrire. Exemple : « Que sait-on d'Aldric ? » » | write; close; new conversation |
| Loading (availability) | « Chargement… » replaces the field and « Envoyer » | close; new conversation |
| Availability failure | « Je n'ai pas pu répondre — réessayer » with « Réessayer »; field and « Envoyer » disabled (`aria-disabled`) | retry; close |
| Answer in progress | the sent message; « Kanevas réfléchit… » (`role="status"`); « Envoyer » shows « … » and is disabled; for a GM only, after 20 seconds, « Kanevas travaille toujours… Une image peut prendre jusqu'à trois minutes. » | close; new conversation disabled until the answer arrives |
| Error | « Je n'ai pas pu répondre — réessayer » (`role="alert"`), no event, for every cause; a request already running (429): « Une demande est déjà en cours. Patientez. »; the question stays in the thread once, « Réessayer » resends it unchanged | retry; type something else |
| Unavailable (no token, AD-77) | « L'assistant n'est pas disponible pour le moment. »; field and « Envoyer » disabled | read the thread; close |
| Offline | the common banner; the thread stays readable; field and « Envoyer » disabled; an answer lost mid-wait becomes the error state with « Réessayer » disabled until back online | read; open links |
| Refused | a tool refusal is an answer, not an error screen — « Introuvable. », « Vous ne pouvez pas modifier cette section. », « La section a changé depuis que vous l'avez lue. Relisez-la. » — with no event; an expired session takes the person to sign-in and the thread is lost | type again |
| Long content | a message over 2,000 characters: « Erreur : 2 000 caractères au plus. » below the field and « Envoyer » disabled; a thread over 20 messages: « Seuls les 20 derniers messages sont transmis à l'assistant. » | shorten the message |

*Criterion.* Léa, a player, asks « Que sait-on d'Aldric ? »: the thread gives « Apparence » and nothing from « Vérité »; asked to read « Vérité », it says « Introuvable. »; Antor, GM, gets both sections.

### « Image attachée » block

For a GM, `generer_image` (AD-89) describes the image, has it generated, attaches it to the section as if the GM had used « Joindre un fichier » on E-9, and says so. A request attaches one image; it is a media-library file (E-19) whose visibility follows the section (« Visible des joueurs » if players read it, « Réservé au MJ » otherwise, AD-111). Without an available image engine the tool is absent from the GM catalogue too.

The `image_attachee` event renders a block below the answer: « Image attachée à la section « Apparence » de « Maître Aldric » », the thumbnail (at most 240 px wide and 320 px tall, alternative text the requested description, read through the authenticated file route, AD-67) and « Ouvrir la section ».

| State | What is shown |
|---|---|
| Loading | a grey frame « Chargement de l'image… » (`role="status"`); label and link present |
| Error | « Image indisponible. » with « Recharger l'image »; label and link remain |
| Offline | the banner; a loaded thumbnail stays, otherwise « Image indisponible. » |
| Refused | the thumbnail and the link answer « Page introuvable. »; the frame says « Image indisponible. » |
| Long content | 120-character sheet titles and 80-character section titles wrap |

The assistant answers only at the end (AD-75): during an image generation « Kanevas réfléchit… » stays, then the 20-second text above. The client does not abandon before 300 seconds; closing the panel does not stop the request; reloading abandons it and nothing is attached.

## Tool catalogue

`catalogueDe(db, compteId, universId, {porte, niveau, images})` is the only door of the tools, for the assistant (`porte: 'assistant'`) and the MCP door ([mcp](mcp.md)). The server picks the catalogue from the role read in `membres` (AD-26); a tool is `{nom, description, schema (zod strictObject), executer}`, neutral of any transport.

- Player: `chercher`, `lire_fiche`, `lire_section`, `modifier_section`, `ajouter_a_section`.
- GM: those plus `creer_fiche`, `proposer_mise_a_jour`, and `generer_image` when an image engine is available (`choisirAdaptateur()`).
- Library tools `lire_skill` and `demander_a_agent`, when the audience sees a skill or an agent ([agentique](agentique.md)).
- The tools of each active game-system module, appended without the registry naming any.

Account, universe and role are closed over, never a parameter; the actor is `{compteId}` with no player mode. A refusal returns `{ok:false, erreur}` with the interface's words and no event; only a successful write returns an `evenement` (AD-76). Tools compose service functions only (AD-27).

## Transport and availability

`repondre(db, compteId, universId, message, historique, deps?)` is the single entry point (`services/assistant/`).

1. Availability is checked first (`disponibilite.ts`, AD-77): `KANEVAS_STUB=1` gives `bouchon`; a token (`jetonEffectif()`, see [jeton](jeton.md)) gives `claude-agent`; otherwise `assistant_indisponible` and no adapter is built.
2. `AgentTransport` (`transport.ts`) is the port (AD-73). `bouchon.ts` is an ordered keyword script that calls the real catalogue tools (AD-78); `claude-agent.ts` drives the Agent SDK with an in-process MCP server `kanevas`, `tools: []`, `settingSources: []`, and the token only in the call's `env`.
3. Events are collected by the orchestration around the tools, not by the adapters. Errors are `ErreurAssistant` with a fixed message, never the cause.

One request, one response (AD-75): 2,000 characters per message, 20 history messages, 12 agent turns, 120 seconds, one request at a time per account; 400, 404, 429 `assistant_occupe`, 502 `assistant_erreur`, 503 `assistant_indisponible`. The text transport of `services/llm/*` is not wired to any route.

The system text is composed once per request by `compositionAssistant` from the active library elements ([agentique](agentique.md)); a universe with none gets the delivered base instruction alone: the person's exact permissions, answers in French, and on « Introuvable. » a statement that the item cannot be found.

## Data

No table: the assistant reads and writes through service functions and the thread is stored nowhere (AD-28). The `propositions` table belongs to [propositions](propositions.md).
