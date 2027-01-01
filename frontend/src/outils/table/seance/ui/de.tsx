import { Dices } from 'lucide-react';
import { useId } from 'react';

import type { FamilleTable } from './racine';
import { ToucheTable } from './touche-table';

/** Outline, edges, foot of the figure: the six dice, on a square of 40. The d6 has a rounded face in place of its edges. */
const FORMES: Record<number, [contour: string, aretes: string, pied: number]> = {
  4: ['20,2 39,35 1,35', '20,2 20,35', 31],
  6: ['5,5 35,5 35,35 5,35', '', 25],
  8: ['20,1 37,20 20,39 3,20', '20,1 34,24 6,24 20,1 M6,24 20,39 34,24', 23.5],
  10: ['20,1 38,16 38,24 20,39 2,24 2,16', '20,1 31,23 20,29 9,23 20,1 M31,23 38,20 M9,23 2,20 M20,29 20,39', 25],
  12: ['20,1 32,5 39,15 39,26 32,35 20,39 8,35 1,26 1,15 8,5', '20,9 31,17 27,30 13,30 9,17 20,9 M20,9 20,1 M31,17 39,15 M27,30 32,35 M13,30 8,35 M9,17 1,15', 26],
  20: ['20,1 37,10.5 37,29.5 20,39 3,29.5 3,10.5', '20,8 32,28 8,28 20,8 M20,8 20,1 M20,8 37,10.5 M20,8 3,10.5 M32,28 37,10.5 M32,28 37,29.5 M8,28 3,29.5 M8,28 3,10.5 M32,28 20,39 M8,28 20,39', 27.5],
};

/** The dice that have a drawing. Another one (d3, d100) takes the d6 up to 6 faces, the d10 beyond. */
export const DES_DESSINES = [4, 6, 8, 10, 12, 20] as const;

/**
 * A die in relief, in the colour of the family around it (`ts-fam-…`), with the figure read on it. `ecarte`: rolled and not kept, dull
 * and flat. A picture: its name is given by what shows it, or by `nom`.
 */
export function De({ faces, valeur, taille = 44, ecarte, nom }: { faces: number; valeur: number | string; taille?: number; ecarte?: boolean; nom?: string }) {
  const id = useId();
  const [contour, aretes, pied] = FORMES[faces] ?? FORMES[faces > 6 ? 10 : 6]!;
  // 40 at least: the figure is 14 units high in a drawing of 40.
  return (
    <svg className={ecarte ? 'ts-de ts-ecarte' : 'ts-de'} viewBox="0 0 40 40" width={taille} height={taille} {...(nom ? { role: 'img', 'aria-label': nom } : { 'aria-hidden': true })}>
      {!ecarte && (
        // One light, from above: the relief of the die. Its colour is a token (primitives.css).
        <filter id={id} colorInterpolationFilters="sRGB" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="a" />
          <feDiffuseLighting in="a" surfaceScale="5" diffuseConstant="1.05" result="l"><feDistantLight azimuth="255" elevation="52" /></feDiffuseLighting>
          <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.12" k2="0" k3=".04" k4="0" result="m" />
          <feComposite in="m" in2="SourceAlpha" operator="in" />
        </filter>
      )}
      <polygon className="ts-de-corps" points={contour} filter={ecarte ? undefined : `url(#${id})`} />
      {aretes ? <path className="ts-de-aretes" d={`M${aretes}`} /> : <rect className="ts-de-face" x="9" y="9" width="22" height="22" rx="4" />}
      <text x="20" y={pied}>{valeur}</text>
    </svg>
  );
}

/** What the free dice offer: how many of which. */
export interface JetLibre { nombre: number; faces: number }
const LIBRES: readonly JetLibre[] = [...DES_DESSINES.map((faces) => ({ nombre: 1, faces })), { nombre: 2, faces: 6 }];

/** The dice to roll freely: d4 to d20, then two d6. Each one is its own key, drawn: no edge, 60 × 64. */
export function DesLibres({ onLancer }: { onLancer: (jet: JetLibre) => void }) {
  return (
    <div className="ts-des-libres ts-fam-ident" role="group" aria-label="Dés à lancer">
      {LIBRES.map((j) => (
        <button key={`${j.nombre}d${j.faces}`} type="button" aria-label={j.nombre === 1 ? `Lancer un d${j.faces}` : `Lancer ${j.nombre} d${j.faces}`} onClick={() => onLancer(j)}>
          {j.nombre === 1 ? <De faces={j.faces} valeur={j.faces} taille={50} /> : [2, 6].map((v) => <De key={v} faces={j.faces} valeur={v} taille={50} />)}
        </button>
      ))}
    </div>
  );
}

/** The key that rolls, with its picture alone, 48 px: beside a figure of the session whose name and formula are written next to it. */
export function ToucheDe({ famille, nom, disabled, onClick, appui }: { famille: FamilleTable; nom: string; disabled?: boolean; onClick?: () => void; appui?: boolean }) {
  return (
    <ToucheTable forme="libre" jet={famille} className="ts-touche-de" nom={nom} disabled={disabled} appui={appui} onClick={onClick}>
      <Dices size={26} strokeWidth={1.75} aria-hidden="true" />
    </ToucheTable>
  );
}
