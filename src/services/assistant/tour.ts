import type { AgentTransport, MessageFil } from './transport.js';
import type { ContexteDemande, Evenement, Outil, Resultat } from './types.js';

/**
 * The deadline of a request (AD-75). It stops while a `horsDelai` tool runs (AD-90: the time spent
 * in the image tool is not counted), and resumes with what was left.
 */
/** AD-75: the deadline of a request, and of a nested agent turn (AD-agents-4). */
export const DELAI_MS = 120_000;

export class Echeance {
  private minuteur: NodeJS.Timeout | undefined;
  private reste: number;
  private debut = 0;
  private enCours = 0;
  readonly depasse: Promise<never>;

  constructor(
    delaiMs: number,
    private readonly surDelai: () => void,
  ) {
    this.reste = delaiMs;
    let rejeter!: (e: Error) => void;
    this.depasse = new Promise<never>((_, rejet) => (rejeter = rejet));
    this.depasse.catch(() => {});
    this.rejeter = rejeter;
    this.armer();
  }
  private rejeter: (e: Error) => void;

  private armer() {
    this.debut = Date.now();
    this.minuteur = setTimeout(() => {
      this.surDelai();
      this.rejeter(new Error('delai'));
    }, this.reste);
  }

  pause() {
    if (this.enCours++ > 0) return;
    clearTimeout(this.minuteur);
    this.reste = Math.max(0, this.reste - (Date.now() - this.debut));
  }

  reprendre() {
    if (--this.enCours > 0) return;
    this.armer();
  }

  arreter() {
    clearTimeout(this.minuteur);
  }
}

export interface DemandeTour {
  systeme: string;
  historique: MessageFil[];
  message: string;
  outils: Outil[];
  delaiMs: number;
  /** Aborted when the client leaves: stops the engine (AD-89). */
  signal?: AbortSignal;
}

/**
 * One turn of an agent: the event collection (AD-76) and the deadline (AD-75, AD-90) shared by the outer turn of
 * `repondre` and the nested turn of `demanderAgent` (AD-agents-2). Throws on any failure or on the deadline, with the
 * events collected so far dropped; the caller words the failure.
 */
export async function jouerTour(transport: AgentTransport, d: DemandeTour): Promise<{ texte: string; evenements: Evenement[] }> {
  const evenements: Evenement[] = [];
  const abort = new AbortController();
  const echeance = new Echeance(d.delaiMs, () => abort.abort());
  if (d.signal) {
    if (d.signal.aborted) abort.abort();
    else d.signal.addEventListener('abort', () => abort.abort(), { once: true });
  }
  // Shared by every tool call of this turn (AD-89: one image per request).
  const contexte: ContexteDemande = { signal: abort.signal };
  const ajouter = (e: Evenement) => {
    // A map composed in several batches is one event (AD-battlemap-assistant-6): same map, one block.
    const deja = e.type === 'carte_composee' ? evenements.findIndex((x) => x.type === 'carte_composee' && x.cible.carteId === e.cible.carteId) : -1;
    if (deja >= 0) evenements[deja] = e;
    else evenements.push(e);
  };
  const collecter = (r: Resultat): Resultat => {
    if (!r.ok) return r;
    if (r.evenement) ajouter(r.evenement);
    if (r.evenements) {
      for (const e of r.evenements) ajouter(e);
      const { evenements: _vus, ...reste } = r;
      return reste;
    }
    return r;
  };
  const outils: Outil[] = d.outils.map((o) => ({
    ...o,
    executer(args, c = contexte) {
      if (!o.horsDelai) {
        const r = o.executer(args, c);
        return r instanceof Promise ? r.then(collecter) : collecter(r);
      }
      echeance.pause();
      return Promise.resolve(o.executer(args, c)).then(collecter).finally(() => echeance.reprendre());
    },
  }));
  try {
    const texte = await Promise.race([
      transport.repondre({ systeme: d.systeme, historique: d.historique, message: d.message, outils, abort }),
      echeance.depasse,
    ]);
    return { texte, evenements };
  } catch (e) {
    abort.abort();
    throw e;
  } finally {
    echeance.arreter();
  }
}
