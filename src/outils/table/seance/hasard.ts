import type { Hasard } from './contrat.js';
import { MOTIF_NOM_TIRE, type Jet } from './entree.js';

/**
 * The counted chance (session model § 5.1). The core never draws: a provider is handed to it (the server's, the page's, or
 * the one of a control replay below). What a module draws is counted, then compared with the dice it wrote.
 */

/** A chance that counts what is asked of it. */
export interface HasardCompte { hasard: Hasard; reels(): number; noms(): string[] }

/** Wraps a provider: how many numbers were drawn, and the names, in the order asked. */
export function compterHasard(source: Hasard): HasardCompte {
  let n = 0;
  const cles: string[] = [];
  return {
    hasard: {
      reel: () => {
        const v = source.reel();
        if (!(v >= 0 && v < 1)) throw new RangeError('The chance must give a number in [0, 1).');
        n += 1;
        return v;
      },
      cle: () => {
        const c = source.cle();
        if (!MOTIF_NOM_TIRE.test(c)) throw new RangeError('A drawn name is 8 to 16 lower case letters and digits.');
        cles.push(c);
        return c;
      },
    },
    reels: () => n,
    noms: () => [...cles],
  };
}

/** Every die written in rolls, set-aside ones included; a roll made on the table has none. */
export const desInscrits = (jets: readonly Jet[] | undefined): { faces: number; valeur: number }[] =>
  (jets ?? []).flatMap((j) => j.des ?? []);

/**
 * The chance of a control replay (§ 5.1, § 11.4): for each die written, `(value − 0.5) / faces`, which gives that value back
 * through `floor(chance × faces) + 1`; for each name, the one of `cles`, then the `ref` of the public part of the entry when it
 * has one (`ref`: it is drawn after them, and it is not in `cles`). Asked for more than was written, it throws: the rules no
 * longer ask the same dice.
 */
export function hasardRejoue(entrees: readonly { jets?: Jet[] | undefined; cles?: string[] | undefined; ref?: string | undefined }[]): Hasard {
  const des = entrees.flatMap((e) => desInscrits(e.jets));
  const cles = entrees.flatMap((e) => [...(e.cles ?? []), ...(e.ref === undefined ? [] : [e.ref])]);
  const suivant = <T,>(liste: T[], quoi: string): T => {
    const v = liste.shift();
    if (v === undefined) throw new RangeError(`The replay asks for more ${quoi} than the entry holds.`);
    return v;
  };
  return {
    reel: () => { const d = suivant(des, 'dice'); return (d.valeur - 0.5) / d.faces; },
    cle: () => suivant(cles, 'names'),
  };
}
