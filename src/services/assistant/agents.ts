import type { Db } from '../../db/db.js';
import type { AdaptateurChoisi } from '../images/index.js';
import { catalogueDe } from './catalogue.js';
import { agentsActifs, type Audience } from './elements.js';
import { INSTRUCTION_SYSTEME } from './instruction.js';
import { DELAI_MS, jouerTour } from './tour.js';
import type { AgentTransport } from './transport.js';
import type { Resultat } from './types.js';

/** The values the catalogue closes over, the same for the nested turn (AD-agents-2). */
export interface CtxAgent {
  compteId: number;
  universId: number;
  audience: Audience;
}

export interface DepsAgent {
  transport: AgentTransport;
  images?: AdaptateurChoisi;
  /** The outer request's signal. */
  signal?: AbortSignal;
  /** Deadline of the nested turn, apart from the request's (AD-agents-4). */
  delaiAgentMs?: number;
}

export const AGENT_SANS_REPONSE = "L'agent n'a pas répondu.";
/** Tools an agent never holds, even listed (AD-agents-3). */
const JAMAIS = new Set(['lire_skill', 'demander_a_agent']);

/**
 * The nested turn (AD-agents-3, AD-agents-4): the agent is looked up by name among the elements active for the caller's
 * audience; its tools are the caller's own catalogue filtered on its `outils`. Every failure of the turn is the fixed
 * message, never the cause (it could quote the token). No SQL here: names are resolved by `elements.ts`.
 */
export async function demanderAgent(db: Db, ctx: CtxAgent, nom: string, demande: string, deps: DepsAgent): Promise<Resultat> {
  const cherche = nom.toLowerCase();
  const agent = agentsActifs(db, ctx.universId, ctx.audience).find((a) => a.nom.toLowerCase() === cherche);
  if (!agent) return { ok: false, erreur: 'Introuvable.' };
  const voulus = new Set((agent.outils ?? []).filter((o) => !JAMAIS.has(o)));
  // The caller's own catalogue, with no runner: the agent has less than its caller, never more.
  const outils = catalogueDe(db, ctx.compteId, ctx.universId, { porte: 'assistant', images: deps.images })
    .outils.filter((o) => voulus.has(o.nom) && !JAMAIS.has(o.nom));
  try {
    const { texte, evenements } = await jouerTour(deps.transport, {
      systeme: `${INSTRUCTION_SYSTEME}\n\n${agent.contenu}`,
      historique: [],
      message: demande,
      outils,
      delaiMs: deps.delaiAgentMs ?? DELAI_MS,
      signal: deps.signal,
    });
    return { ok: true, donnees: { reponse: texte }, evenements };
  } catch {
    return { ok: false, erreur: AGENT_SANS_REPONSE };
  }
}
