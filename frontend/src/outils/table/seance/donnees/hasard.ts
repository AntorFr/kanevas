// The chance of the page (session model § 5.1, § 11.3): what the core asks for when the page plays by itself. Same grain as
// the server's (48 bits, names of 12 letters and digits), out of `crypto.getRandomValues`: that function exists outside a
// secure context, where `crypto.subtle` and `crypto.randomUUID` do not, and the pages of the app are served from its own scheme.
import type { Hasard } from '../../../../../../src/outils/table/seance/contrat';

/** The part of `crypto` used here. */
export interface SourceOctets { getRandomValues(octets: Uint8Array<ArrayBuffer>): unknown }

const TAILLE_NOM = 12;

/** Bytes of the browser's generator; of `Math.random` when there is none, so that an evening never stops for that. */
function octetsDe(source: SourceOctets | undefined, n: number): Uint8Array {
  const octets = new Uint8Array(n);
  if (source) source.getRandomValues(octets);
  else for (let i = 0; i < n; i += 1) octets[i] = Math.floor(Math.random() * 256);
  return octets;
}

/** The chance of the page. `reel` is in [0, 1); `cle` is a name of `MOTIF_NOM_TIRE`. */
export function hasardDuNavigateur(source: SourceOctets | undefined = typeof crypto === 'undefined' ? undefined : crypto): Hasard {
  return {
    reel: () => octetsDe(source, 6).reduce((n, o) => n * 256 + o, 0) / 2 ** 48,
    // 32 signs for 256 values: every sign has the same weight.
    cle: () => Array.from(octetsDe(source, TAILLE_NOM), (o) => (o % 32).toString(32)).join(''),
  };
}

/** The token of a gesture sent to the server (`schemaLotCommandes.geste`, 8 to 40 characters). */
export const jetonDeGeste = (hasard: Hasard): string => hasard.cle() + hasard.cle();
