# Assistant

The member's assistant and the agent doors: the tool catalogue `catalogueDe` (`services/assistant/`), the transport and its adapters (`bouchon`, `claude-agent`), availability, the Claude token (`jeton.ts`, `connexion-claude.ts`), the screen E-12, update proposals (`services/propositions.ts`), the MCP door (`routes/mcp.ts`) and the administrator's agentic library (`outils-agentique-mcp.ts`).

## Pages

| Page | Covers |
|---|---|
| [assistant/membre](assistant/membre.md) | E-12, the thread, the event blocks, the « Image attachée » block, the tool catalogue, the transport and availability |
| [assistant/propositions](assistant/propositions.md) | update proposals: the « Mise à jour proposée » block, the `propositions` table, applying and abandoning |
| [assistant/jeton](assistant/jeton.md) | the Claude token: file, connection session, the panel of E-5 |
| [assistant/mcp](assistant/mcp.md) | the MCP door: address, guard, tools, fingerprints, refusals, trying it in stub mode |
| [assistant/agentique](assistant/agentique.md) | the agentic library: elements, agents, imports, E-39, the administrator's routes and tools |
| [assistant/recipes](assistant/recipes.md) | hand-run recipes in stub mode: creation, world update, library writes, agents, the assistant token |

## Needs

- **B-26** — Each member has an assistant opened from a button on every screen of a universe (E-12): it searches, summarises and edits what the person may read and write, no more and no less; a refusal is the interface's. See [membre](assistant/membre.md).
- **B-27** — A GM's assistant also creates sheets, proposes a world update and generates an image; a player's cannot. See [membre](assistant/membre.md).
- **B-21** — The assistant proposes new section content from a report without writing; the GM applies or abandons it in one action. See [propositions](assistant/propositions.md).
- **B-51** — The instance admin connects the Claude subscription from E-5 without redeploying; the screen never shows the token. See [jeton](assistant/jeton.md).
- **B-97** — An agent reaches Kanevas through an MCP server (`/mcp`) with an API token and the assistant's catalogue. See [mcp](assistant/mcp.md).
- **B-98** — A text search returns passages, never matching a word only in a GM block the reader cannot read. See [mcp](assistant/mcp.md).
- **B-141** to **B-148** — The agentic library: one library of instructions, skills and agents; the active rule; delivered and added origins; administrator-only writes through the API or the MCP; use by the member's assistant within the member's rights; the screen E-39; the one administrator access; cascading withdrawal. See [agentique](assistant/agentique.md).

## Journeys

| Journey | Page |
|---|---|
| P-5 — Update the world after the game (GM) | [propositions](assistant/propositions.md) |
| P-15 — Set the assistant's token (admin) | [jeton](assistant/jeton.md) |
| P-24 — Work the lore with an agent | [mcp](assistant/mcp.md) |
| P-37 — Add a skill and open it to two universes (administrator) | [agentique](assistant/agentique.md) |
| P-38 — The assistant uses what is active (GM) | [agentique](assistant/agentique.md) |
| P-39 — Read the library and meet a delivered element (administrator) | [agentique](assistant/agentique.md) |

## Screens

- **E-12 Assistant** — a floating button and a right panel on every screen of a universe, for a member with a role: header with the catalogue badge, the in-memory thread, one block per event, the input. It mounts through `frontend/src/ecrans/assistant.tsx` in its own React root, reads the address through `ecrans/assistant/adresse.ts`, and keeps the thread in `assistant/fil.ts`; its registered path answers « Page introuvable. ». Blocks under an answer are one line per event `type` in `assistant/blocs/registre.ts`. In CSS never target `.principal` alone (it is also the primary button variant): use `main.principal`. States and texts: [membre](assistant/membre.md); the proposal block: [propositions](assistant/propositions.md).
- **E-39 Library of agentic elements** — the administrator's read-only list at `/administration/bibliotheque`: [agentique](assistant/agentique.md).
- The panel « Jeton de l'assistant » of E-5: [jeton](assistant/jeton.md).

## Data

- No table for the assistant itself: the thread is stored nowhere (AD-28). It reads and writes through service functions (AD-2).
- `propositions`: one row per update proposal, one pending per (requester, section) ([propositions](assistant/propositions.md)).
- `elements_agentiques` and `elements_agentiques_imports`: the added elements of the library and their imports, cascading with the element, the universe and the game system; delivered elements are code ([agentique](assistant/agentique.md)).
- The Claude token is a file on the volume, not a row ([jeton](assistant/jeton.md)).
- Rights: a proposal is read, applied and abandoned only by its requester, still a GM; the library is read and written only by the instance administrator; the active set for a universe is read by the assistant's composition for the member's audience.

## Invariants

- `catalogueDe` is the only door of the tools, for the assistant and for the MCP door; the server picks the catalogue from the role read in `membres` (no role, `introuvable`, AD-26). A tool is `{nom, description, schema (zod strictObject), executer}`, neutral of any transport. Account, universe and role are closed over, never a tool parameter; the actor is `{compteId}` with no player mode. The one exception is the seven library tools of the administrator token (`outils-agentique-mcp.ts`, AD-portes-1), never in `catalogueDe`, only on bare `/mcp`, reading `niveauTous === 'administrateur'` and `estAdministrateurJeton` at each request.
- Tools only compose service functions (AD-27, no SQL): refusals come back as `{ok:false, erreur}` in the interface's words and no event; only a successful write returns an `evenement` (AD-76).
- `repondre` is the single entry point of the transport; availability is checked first (AD-77): `KANEVAS_STUB=1` gives `bouchon`, a token (`jetonEffectif()`) gives `claude-agent`, otherwise `assistant_indisponible` and no adapter is built — never a silent stub fallback. Errors are `ErreurAssistant` with a fixed message, never the cause.
- The token is read only through `services/assistant/jeton.ts`, and never returned, logged or relayed, nor is the pasted code. The text transport of `services/llm/*` is reused from Antre-du-maitre and wired to no route; the setup-token window is `services/assistant/connexion-claude.ts` (AD-112).
- A proposal is read, applied and abandoned only by its requester, still a GM; `etat` is computed at each read; applying writes through `ecrireContenu` with `version_origine` in the same transaction as the mark. Never write a section from here by another path (AD-48).
- The MCP door adds no right; its guard is the one of `/api/v1`; the catalogue is one.
- One function decides what is active in a universe (`elementsActifs`); an element imported `mj` never reaches a player's assistant; an agent holds at most its caller's catalogue.

## Decisions

| Id | Decision | ADR | Status |
|---|---|---|---|
| AD-26 | **The agent's tool catalogue is selected by the server, never by the client** | `adr/ad-26-the-agent-s-tool-catalogue-is-selected.md` | in force |
| AD-27 | **Agent tools compose service functions in-process** | `adr/ad-27-agent-tools-compose-service-functions-in-process.md` | in force |
| AD-28 | **No conversation is stored: the thread lives in the browser** | `adr/ad-28-no-conversation-stored.md` | in force |
| AD-48 | **The agent proposes an update, never writes it** | `adr/ad-48-the-agent-proposes-an-update-never-writes.md` | in force |
| AD-49 | **A proposal belongs to its requester, is applied once, and only if the section has not changed** | `adr/ad-49-a-proposal-belongs-to-its-requester-is.md` | in force |
| AD-54 | **The assistant reaches the model through the administrator's Claude subscription** | `adr/ad-54-the-assistant-accesses-the-model-through-monsieur.md` | in force |
| AD-73 | **The agent is an `AgentTransport` port, separate from the text transport** | `adr/ad-73-the-agent-is-an-agenttransport-port-separate.md` | in force |
| AD-74 | **Two catalogues, selected by the server** | `adr/ad-74-two-catalogues-selected-by-the-server.md` | in force |
| AD-75 | **One request, one response** | `adr/ad-75-one-request-one-response.md` | in force |
| AD-76 | **What the agent wrote is stated** | `adr/ad-76-what-the-agent-wrote-is-stated.md` | in force |
| AD-77 | **Without a token, the assistant is unavailable and says so** | `adr/ad-77-without-a-token-the-assistant-is-unavailable.md` | in force |
| AD-78 | **The assistant stub is an ordered keyword script** | `adr/ad-78-the-assistant-stub-is-an-ordered-keyword.md` | in force |
| AD-79 | **A proposal is one row, belonging only to its requester** | `adr/ad-79-a-proposal-is-one-row-belonging-only.md` | in force |
| AD-80 | **`proposer_mise_a_jour` is a tool of the GM catalogue only** | `adr/ad-80-proposer-mise-a-jour-is-a-tool.md` | in force |
| AD-81 | **Applying is a route, a GM action** | `adr/ad-81-applying-is-a-route-a-gm-action.md` | in force |
| AD-82 | **The block rereads from the server** | `adr/ad-82-the-block-rereads-from-the-server.md` | in force |
| AD-109 | **The assistant token is set through administration** | `adr/ad-109-the-assistant-token-set-through-administration.md` | in force |
| AD-112 | **The assistant token: file, connection session, routes** | `adr/ad-112-the-assistant-token.md` | in force |
| AD-145 | **The MCP server** | `adr/ad-145-the-mcp-server.md` | in force |
| AD-agentique-1 | **One library, one active rule, one function** | `adr/ad-agentique-1-one-library-one-active-rule-one-function.md` | in force |
| AD-agentique-2 | **Delivered elements are code, not rows** | `adr/ad-agentique-2-delivered-elements-are-code-not-rows.md` | in force |
| AD-agentique-3 | **The prompt is composed once per request** | `adr/ad-agentique-3-the-prompt-composed-once-per-request.md` | in force |
| AD-agentique-4 | **Two tools, on the assistant door only** | `adr/ad-agentique-4-two-tools-the-assistant-door-only.md` | in force |
| AD-agentique-5 | **An agent is a bounded nested turn** | `adr/ad-agentique-5-an-agent-is-a-bounded-nested-turn.md` | in force |
| AD-agentique-6 | **The administrator is one access** | `adr/ad-agentique-6-the-administrator-is-one-access.md` | in force |
| AD-agentique-7 | **The routes and the MCP tools are one set** | `adr/ad-agentique-7-the-routes-and-the-mcp-tools-one.md` | in force |
| AD-agentique-8 | **A skill is one Markdown text; the front matter is read once** | `adr/ad-agentique-8-a-skill-is-one-markdown-text.md` | in force |
| AD-agentique-9 | **Security of the library** | `adr/ad-agentique-9-security.md` | in force |
| AD-agents-1 | **The agents block of the prompt** | `adr/ad-agents-1-the-agents-block-of-the-prompt.md` | in force |
| AD-agents-2 | **One nested-turn function, injected into the catalogue** | `adr/ad-agents-2-one-nested-turn-function-injected-into-the.md` | in force |
| AD-agents-3 | **What the nested turn is made of** | `adr/ad-agents-3-what-the-nested-turn-is-made-of.md` | in force |
| AD-agents-4 | **Deadline, events, failure** | `adr/ad-agents-4-deadline-events-failure.md` | in force |
| AD-agents-5 | **Stub** | `adr/ad-agents-5-stub.md` | in force |
| AD-ajout-1 | **One service file, one pure parser** | `adr/ad-ajout-1-one-service-file-one-pure-parser.md` | in force |
| AD-ajout-2 | **The front matter, exactly** | `adr/ad-ajout-2-the-frontmatter-exactly.md` | in force |
| AD-ajout-3 | **The writes** | `adr/ad-ajout-3-the-writes.md` | in force |
| AD-ajout-4 | **The imports** | `adr/ad-ajout-4-the-imports.md` | in force |
| AD-ajout-5 | **What a read gives** | `adr/ad-ajout-5-what-a-read-gives.md` | in force |
| AD-ajout-6 | **Stub data** | `adr/ad-ajout-6-stub-data.md` | in force |
| AD-mcp-1 | **The address, the transport, the guard** | `adr/ad-mcp-1-the-address-the-transport-the-guard.md` | in force |
| AD-mcp-2 | **Two doors, one catalogue** | `adr/ad-mcp-2-two-doors-one-catalogue.md` | in force |
| AD-mcp-3 | **Pages** | `adr/ad-mcp-3-pages.md` | in force |
| AD-mcp-4 | **The passages** | `adr/ad-mcp-4-the-passages.md` | in force |
| AD-mcp-5 | **Writes** | `adr/ad-mcp-5-writes.md` | in force |
| AD-mcp-6 | **The history tool** | `adr/ad-mcp-6-the-history-tool.md` | in force |
| AD-portes-1 | **The administrator's MCP tools: bare `/mcp`, one condition, read on the token** | `adr/ad-portes-1-the-administrator-s-mcp-tools.md` | in force |
| AD-portes-2 | **The twin routes: the same handlers, mounted twice** | `adr/ad-portes-2-the-twin-routes.md` | in force |
| AD-portes-3 | **The stub token of level `administrateur`** | `adr/ad-portes-3-the-stub-token-of-level-administrateur.md` | in force |
| AD-portes-4 | **Tool contract** | `adr/ad-portes-4-tool-contract.md` | in force |
| AD-sourcesys-1 | **The system source is a read, never a copy** | `adr/ad-sourcesys-1-the-system-source-is-a-read-never.md` | in force |
| AD-sourcesys-2 | **The system routes mirror the universe's** | `adr/ad-sourcesys-2-the-system-routes-mirror-the-universe-s.md` | in force |
| AD-sourcesys-3 | **Deleting a system is the foreign key's** | `adr/ad-sourcesys-3-deleting-a-system-is-the-foreign-key.md` | in force |
| AD-sourcesys-4 | **Stub data** | `adr/ad-sourcesys-4-stub-data.md` | in force |

`AD-145` also numbers, in the atlas of a game-system map, a decision that belongs to [carte-spatiale](carte-spatiale.md); `B-97` and `B-98` are likewise numbers other subsystems use for needs of their own.
