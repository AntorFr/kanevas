// The one merge of an aspect (AD-reglages-6): a galaxy's override of a type under what the body itself sets.
import type { Objet } from './lignes.js';

const estObjet = (v: unknown): v is Objet => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Deep merge of objects, `sur` over `base`; anything else (a list, a number, a colour) is replaced whole, as the core does. */
function fusion(base: Objet, sur: Objet): Objet {
  const sortie: Objet = { ...base };
  for (const [k, v] of Object.entries(sur)) {
    const b = sortie[k];
    sortie[k] = estObjet(b) && estObjet(v) ? fusion(b, v) : v;
  }
  return sortie;
}

/**
 * The effective aspect of a body of `type`, the overrides of the galaxy already read. An unknown type, or one without override,
 * gives the body's own aspect. The core's default is not copied in: the renderer applies it itself.
 */
export function fusionSurcharges(surcharges: ReadonlyMap<string, Objet>, type: string, aspectDuCorps: Objet): Objet {
  const surcharge = surcharges.get(type);
  return surcharge ? fusion(surcharge, aspectDuCorps) : aspectDuCorps;
}
