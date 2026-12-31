import { X, CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { ALire, Camp, CaseTable, Portrait, ToucheDe, ToucheTable, type Cible, type FamilleTable } from '../../../table/seance/ui';
import { armureDe, caDe, estChasseur, estPetit } from '../../../../../../src/outils/swn/seance/course-regles';
import { ClasseCible } from '../entites/commun';
import { useCourse } from './contexte';
import { campDe } from './lecture';
import { nomDe, type Course } from './modele';
import './course.css';

/** The picture of a competitor, lying down, whole in its box; its initials when there is none. A ship of the players has their white frame, unless the line it stands in says so (`nue`). */
export function ImageVaisseau({ cle, tour, eteint, nue }: { cle: string; tour?: boolean; eteint?: boolean; nue?: boolean }) {
  const c = useCourse();
  const image = <Portrait nom={nomDe(c, cle)} src={c.image(cle)} taille="plein" cadrage={50} tour={tour} eteint={eteint} />;
  return !nue && c.etat.v[cle]?.joueurs ? <span className="ts-crs-cadre"><Camp camp="joueurs" mot={false}>{image}</Camp></span> : image;
}

/** A figure in its box, its name at its right; touched, it is set. */
export const Chiffre = ({ famille, nom, valeur, sous, onToucher, disabled }: { famille: FamilleTable; nom: string; valeur: number; sous?: string; onToucher?: () => void; disabled?: boolean }) => (
  <span className="ts-crs-chiffre"><CaseTable famille={famille} seule nom={nom} valeur={valeur} onToucher={onToucher} disabled={disabled} geste={onToucher && 'régler'} /><span aria-hidden="true"><b>{nom}</b>{sous && <small>{sous}</small>}</span></span>
);

/** What a gesture of several calls could not finish: it stays until it is closed. */
export function MotEchec({ texte, onFermer }: { texte: string | null; onFermer: () => void }) {
  if (texte === null) return null;
  return (
    <div className="ts-crs-echec" role="alert">
      <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{texte}</span>
      <ToucheTable forme="icone" variante="fantome" icone={X} nom="Fermer ce message" onClick={onFermer} />
    </div>
  );
}

/** The die of the app, beside a number the players say. */
export const DeApp = ({ famille = 'comp', nom, ferme, onLancer }: { famille?: FamilleTable; nom: string; ferme?: boolean; onLancer: () => void }) => {
  const { libre } = useCourse();
  return <ToucheDe famille={famille} nom={nom} disabled={!libre || ferme} onClick={onLancer} />;
};

/**
 * The competitors one may aim at, as keys: their side, their picture, the class of their hull, and what `dire` says of each. A fighter,
 * those of the patrol too, is marked with what it changes to a shot of a weapon with these `traits`.
 */
export function useCibles(): (cles: readonly string[], dire?: (cle: string) => ReactNode, traits?: readonly string[]) => Cible[] {
  const c = useCourse();
  return (cles, dire, traits) => cles.map((cle) => {
    const v = c.etat.v[cle];
    const classe = cle === 'patrouille' || estPetit(c.etat, cle) ? 'chasseur' : v?.classe;
    const precision = classe === undefined ? dire?.(cle) : <><ClasseCible classe={classe} traits={traits} />{dire?.(cle)}</>;
    return { cle, nom: nomDe(c, cle), src: c.image(cle), camp: v ? campDe(v) : estChasseur(cle) || cle === 'patrouille' ? 'ennemi' : 'neutre', ...(precision === undefined ? {} : { precision }) };
  });
}

/** The figures of a ship, as they count now. */
export const chiffresDe = (c: Course, cle: string): { ca: number; armure: number; vitesse: number } => { const v = c.etat.v[cle]!; return { ca: caDe(v), armure: armureDe(v), vitesse: v.vitesse }; };

/** A text of the preparation that the GM reads aloud; nothing when there is none. */
export const Lecture = ({ children }: { children?: string }) => (children ? <ALire>{children}</ALire> : null);
