import { Hourglass, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Bulle, useBulle, type ContenuBulle } from './bulle';
import { classeFamille, type FamilleTable } from './racine';

/**
 * A label: an effect someone is under, or a quality of a weapon, in the colour of its family. With a `bulle` it is touched (a bar at
 * its foot) and says what it does; without, it is read. `effet` is 40 px, `qualite` 28 px: the finger always has 44.
 */
export function Etiquette({ nom, famille = 'comp', icone: Icone, valeur, reste, taille = 'effet', bulle }: {
  nom: string;
  famille?: FamilleTable;
  icone?: LucideIcon;
  /** Its value, short: « −4 ». */
  valeur?: string;
  /** How many rounds are left, when they are counted. */
  reste?: number;
  taille?: 'effet' | 'qualite';
  /** What it does; its title is the name of the label, unless it says otherwise. */
  bulle?: ContenuBulle;
}) {
  const b = useBulle();
  const classe = `ts-etiquette ts-${taille} ${classeFamille(famille)}`;
  const dedans = (
    <>
      {Icone && <Icone size={taille === 'qualite' ? 16 : 18} strokeWidth={1.75} aria-hidden="true" />}
      <span>{nom}</span>
      {valeur && <small>{valeur}</small>}
      {reste !== undefined && <em aria-label={`encore ${reste}`}><Hourglass size={15} strokeWidth={1.75} aria-hidden="true" />{reste}</em>}
    </>
  );
  if (!bulle) return <span className={classe}>{dedans}</span>;
  return (
    <>
      <button type="button" ref={b.ref} className={classe} aria-expanded={b.ouverte} onClick={b.basculer}
        aria-label={`${nom}${valeur ? `, ${valeur}` : ''}${reste === undefined ? '' : `, encore ${reste}`} : voir l’effet`}>
        {dedans}
      </button>
      {b.ouverte && <Bulle ancre={b.ref} famille={famille} titre={nom} icone={Icone} {...bulle} onFermer={b.fermer} />}
    </>
  );
}

/** A row of labels; when it wraps, the zones of two rows do not overlap. */
export function Etiquettes({ children }: { children: ReactNode }) {
  return <span className="ts-etiquettes">{children}</span>;
}
