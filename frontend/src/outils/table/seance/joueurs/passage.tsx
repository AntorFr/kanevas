import { useEffect, useState, type ReactNode } from 'react';

/** Whether the device asks for no movement. Read when something changes, never held. */
export const immobile = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Piece<T> { rang: number; cle: string; valeur: T }
interface Etat<T> { courante: Piece<T> | null; partent: Piece<T>[]; rang: number; premiere: boolean }

/**
 * One plane of the players' screen: what it shows comes and goes, softly. While `cle` stays the same, what it shows changes in
 * place; another `cle` lays a new piece over the old one, which leaves after `duree`. The first piece does not come: a screen that
 * opens is already there. `calme`, or a device that asks for no movement: everything changes at once.
 *
 * `valeur` must be the same object as long as the view is the same one (it is a piece of the view).
 */
export function Passage<T>({ nom, cle, valeur, duree, calme, rendre }: {
  /** The class of the plane. */
  nom: string;
  /** `null`: nothing here. */
  cle: string | null;
  valeur: T;
  /** How long the old piece stays, in milliseconds. */
  duree: number;
  calme: boolean;
  rendre: (valeur: T) => ReactNode;
}) {
  const [etat, setEtat] = useState<Etat<T>>(() => ({ courante: cle === null ? null : { rang: 0, cle, valeur }, partent: [], rang: 0, premiere: true }));
  let vu = etat;
  if ((etat.courante?.cle ?? null) !== cle) {
    const rang = etat.rang + 1;
    const partent = calme || immobile() || etat.courante === null ? [] : [...etat.partent, etat.courante];
    vu = { courante: cle === null ? null : { rang, cle, valeur }, partent, rang, premiere: false };
    setEtat(vu);
  } else if (etat.courante && etat.courante.valeur !== valeur) {
    vu = { ...etat, courante: { ...etat.courante, valeur } };
    setEtat(vu);
  }
  const reste = vu.partent.length > 0;
  const rang = vu.rang;
  useEffect(() => {
    if (!reste) return;
    const minuterie = setTimeout(() => setEtat((e) => (e.rang === rang ? { ...e, partent: [] } : e)), duree);
    return () => clearTimeout(minuterie);
  }, [reste, rang, duree]);
  return (
    <div className={`tsj-plan ${nom}`}>
      {vu.partent.map((p) => <div key={p.rang} className="tsj-piece tsj-part">{rendre(p.valeur)}</div>)}
      {vu.courante && <div key={vu.courante.rang} className={`tsj-piece${vu.premiere ? '' : ' tsj-vient'}`}>{rendre(vu.courante.valeur)}</div>}
    </div>
  );
}
