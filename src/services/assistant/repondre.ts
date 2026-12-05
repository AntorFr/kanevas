import type { Db } from '../../db/db.js';
import { env } from '../../config/env.js';
import { BouchonTransport } from './bouchon.js';
import { catalogueDe } from './catalogue.js';
import { ClaudeAgentTransport } from './claude-agent.js';
import { disponibilite, type ConfigAssistant } from './disponibilite.js';
import { jetonEffectif } from './jeton.js';
import { ErreurAssistant } from './erreurs.js';
import { exigerRole } from '../droits.js';
import { demanderAgent } from './agents.js';
import { compositionAssistant } from './elements.js';
import type { AgentTransport, MessageFil } from './transport.js';
import type { AdaptateurChoisi } from '../images/index.js';
import type { Evenement } from './types.js';
import { DELAI_MS, jouerTour } from './tour.js';

export { DELAI_MS };

/** AD-75 limits, checked by the routes (400) and read by the screen. */
export const MAX_MESSAGE = 2000;
export const MAX_HISTORIQUE = 20;

export interface Reponse {
  reponse: string;
  evenements: Evenement[];
}

export interface DepsRepondre {
  config?: ConfigAssistant;
  /** Replaces the transport chosen by availability (tests). */
  transport?: AgentTransport;
  delaiMs?: number;
  /** Image engine of the catalogue; default: the one the configuration picks (AD-88). */
  images?: AdaptateurChoisi;
  /** Aborted when the client leaves: stops the engine, nothing is attached (AD-89). */
  signal?: AbortSignal;
  /** Deadline of a nested agent turn, apart from the request's (AD-agents-4); default `DELAI_MS`. */
  delaiAgentMs?: number;
}

function transportDe(config: ConfigAssistant): AgentTransport {
  if (disponibilite(config) === 'bouchon') return new BouchonTransport();
  return new ClaudeAgentTransport({
    jeton: jetonEffectif(config)!,
    modele: config.ANTHROPIC_MODEL ?? env.ANTHROPIC_MODEL,
  });
}

/**
 * One request, one answer (AD-75). Availability is checked first: without a
 * token neither the stub nor the SDK is called (AD-77). The catalogue comes from
 * the role read in `membres` (no role → `introuvable`, AD-26); each tool is
 * wrapped to collect the events of its successful writes (AD-76). Any transport
 * failure or the deadline becomes `assistant_erreur`, whose message never carries
 * the cause (it could quote the token); no event is returned then.
 */
export async function repondre(
  db: Db,
  compteId: number,
  universId: number,
  message: string,
  historique: MessageFil[],
  deps: DepsRepondre = {},
): Promise<Reponse> {
  const config = deps.config ?? env;
  // Availability first (AD-77): without a token no adapter is even built.
  if (disponibilite(config) === 'aucune') {
    throw new ErreurAssistant('assistant_indisponible', "L'assistant n'est pas disponible.");
  }
  const transport = deps.transport ?? transportDe(config);

  const role = exigerRole(db, universId, compteId);
  const catalogue = catalogueDe(db, compteId, universId, {
    porte: 'assistant',
    images: deps.images,
    agent: (nom, demande, signal) => demanderAgent(
      db,
      { compteId, universId, audience: { mj: role === 'mj' } },
      nom,
      demande,
      { transport, images: deps.images, signal: signal ?? deps.signal, delaiAgentMs: deps.delaiAgentMs },
    ),
  });
  // The one place the system text is composed (AD-agentique-3); the audience is read from `membres`, like the catalogue.
  const systeme = compositionAssistant(db, universId, { mj: catalogue.role === 'mj' });
  try {
    const { texte, evenements } = await jouerTour(transport, {
      systeme,
      historique: historique.slice(-MAX_HISTORIQUE),
      message,
      outils: catalogue.outils,
      delaiMs: deps.delaiMs ?? DELAI_MS,
      signal: deps.signal,
    });
    return { reponse: texte, evenements };
  } catch {
    throw new ErreurAssistant('assistant_erreur', "L'assistant n'a pas pu répondre.");
  }
}
