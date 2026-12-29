import { useState, type CSSProperties } from 'react';

import type { CalqueRendu, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { corpsDuTexte, hauteurBrique, nombreDeBriques, rangBrique } from './mesures';
import { Visage } from './visage';

/** One layer of the view, of one genre, with its key. */
export type CalquePose<G extends CalqueRendu['genre']> = { cle: string; calque: Extract<CalqueRendu, { genre: G }> };
export type CompteurRendu = Extract<CalqueRendu, { genre: 'compteur' }>;
type Annuaire = VueTable['annuaire'];
type Adresse = (jeton: string) => string;

const corps = (cqh: number): CSSProperties => ({ '--tsj-corps': `${cqh}cqh` }) as CSSProperties;

/** The stages of the trackers: the picture and the name of the stage, nothing of what comes after. */
export const Suivis = ({ poses, adresseMedia }: { poses: readonly CalquePose<'suivi'>[]; adresseMedia: Adresse }) => (
  <div className="tsj-suivis" style={{ '--tsj-coin': `${20 + 22 * poses.length}cqh` } as CSSProperties}>
    <ul>
      {poses.map(({ cle, calque }) => (
        <li key={cle} className="tsj-suivi">
          {calque.media !== null && <img src={adresseMedia(calque.media)} alt="" />}
          <b style={corps(corpsDuTexte(calque.nom, [[18, 9.4], [40, 7]], 5.4))}>{calque.nom}</b>
        </li>
      ))}
    </ul>
  </div>
);

/** One value a person, by name; whoever the directory does not name is left out: a figure alone would say someone is hidden. */
export const valeursParPersonne = (par: Readonly<Record<string, number>> | undefined, annuaire: Annuaire): { ref: string; nom: string; media: string | null; valeur: number }[] =>
  Object.entries(par ?? {}).flatMap(([ref, valeur]) => {
    const connu = Object.hasOwn(annuaire, ref) ? annuaire[ref]! : null;
    return connu?.nom ? [{ ref, nom: connu.nom, media: connu.media, valeur }] : [];
  });

/** Whether a counter draws itself in bricks: one value for all, a gauge. */
export const enBriques = (c: CompteurRendu): boolean => c.presentation === 'jauge' && c.par === undefined;

/** The bricks of a gauge, the lowest first; from `neuves` on, they fall in. No figure is written: nobody counts for the players. */
const Briques = ({ nombre, hauteur, neuves = Infinity }: { nombre: number; hauteur?: number; neuves?: number }) =>
  Array.from({ length: nombre }, (_, i) => (
    <i key={i} className={`ts-brique-joueurs${i >= neuves ? ' tsj-neuve' : ''}`} style={{ '--j-rang': `${rangBrique(i)}%`, ...(hauteur === undefined ? {} : { '--tsj-h': `${hauteur.toFixed(2)}cqh` }) } as CSSProperties} />
  ));

function Jauge({ compteur, surUnOrdre }: { compteur: CompteurRendu; surUnOrdre: boolean }) {
  // The bricks that were there when it appeared come with it; those that are added fall.
  const [premiere] = useState(compteur.valeur);
  const nombre = nombreDeBriques(compteur.valeur, surUnOrdre);
  return <li className="tsj-jauge"><span>{compteur.nom}</span><Briques nombre={nombre} hauteur={hauteurBrique(nombre, surUnOrdre)} neuves={premiere} /></li>;
}

/** The gauges, at the bottom right; above an order, name included (it goes up to 51cqh), when there is one; red during the alert. At zero, a gauge shows nothing. */
export const Jauges = ({ poses, surUnOrdre, rouges }: { poses: readonly CalquePose<'compteur'>[]; surUnOrdre: boolean; rouges: boolean }) => (
  <div className={`tsj-jauges${rouges ? ' tsj-rouges' : ''}`} style={{ '--tsj-bas': surUnOrdre ? '55cqh' : '5cqh' } as CSSProperties}>
    <ul>{poses.filter(({ calque }) => calque.valeur > 0).map(({ cle, calque }) => <Jauge key={cle} compteur={calque} surUnOrdre={surUnOrdre} />)}</ul>
  </div>
);

/** The counters that are read: a number, boxes, or one number a person; under the word of the alert when there is one. */
export const Releves = ({ poses, annuaire, sousAlerte }: { poses: readonly CalquePose<'compteur'>[]; annuaire: Annuaire; sousAlerte: boolean }) => (
  <div className="tsj-releves" style={{ '--tsj-haut': sousAlerte ? '20cqh' : '5cqh' } as CSSProperties}>
    <ul>
      {poses.map(({ cle, calque }) => (
        <li key={cle} className="tsj-releve">
          <p>{calque.nom}{calque.par === undefined && calque.presentation !== 'case' && <b>{calque.valeur}</b>}</p>
          {calque.par === undefined && calque.presentation === 'case' && <span className="tsj-cases">{Array.from({ length: nombreDeBriques(calque.valeur) }, (_, i) => <i key={i} />)}</span>}
          {calque.par !== undefined && (
            <ul className="tsj-chacun">{valeursParPersonne(calque.par, annuaire).map((p) => <li key={p.ref}>{p.nom.split(' ')[0]}<b>{p.valeur}</b></li>)}</ul>
          )}
        </li>
      ))}
    </ul>
  </div>
);

/** The alert: the whole picture turns red, two slow beams, one word. Nothing ever blinks, whatever is asked: it is a screen children watch. */
export const Alerte = ({ faisceaux }: { faisceaux: boolean }) => (
  <>
    <div className="tsj-alerte-rouge" />
    <div className="tsj-alerte-teinte" />
    {faisceaux && <><div className="tsj-faisceau" /><div className="tsj-faisceau" /></>}
    <div className="tsj-alerte-haut" />
    <div className="tsj-alerte-mot">Alerte</div>
  </>
);

/** What is announced, from the left edge. It stays as long as the GM leaves it, and leaves the corner of the gauges free. */
export const Annonces = ({ poses, surUnOrdre, avecJauge }: { poses: readonly CalquePose<'annonce'>[]; surUnOrdre: boolean; avecJauge: boolean }) =>
  poses.map(({ cle, calque }) => (
    <div key={cle} className="tsj-annonce" style={{ ...corps(corpsDuTexte(calque.texte, [[60, 8], [140, 6.4]], 4.8)), '--tsj-bas-annonce': surUnOrdre ? '54cqh' : '10cqh', '--tsj-large-annonce': avecJauge ? '124cqh' : '150cqh' } as CSSProperties}>{calque.texte}</div>
  ));

/** A counter that is the whole view: its name, and its value the way it presents itself. */
export function CompteurSeul({ compteur, annuaire, adresseMedia }: { compteur: Pick<CompteurRendu, 'nom' | 'presentation' | 'valeur' | 'par'>; annuaire: Annuaire; adresseMedia: Adresse }) {
  const chacun = valeursParPersonne(compteur.par, annuaire);
  const rangee = compteur.presentation === 'jauge' || compteur.presentation === 'case';
  return (
    <div className="tsj-centre" style={corps(corpsDuTexte(compteur.nom, [[30, 9.4], [70, 7]], 5.4))}>
      <b>{compteur.nom}</b>
      {compteur.par !== undefined
        ? <ul className="tsj-personnes" style={{ '--tsj-colonnes': chacun.length > 5 ? 2 : 1 } as CSSProperties}>{chacun.map((p) => <li key={p.ref}><Visage src={p.media === null ? null : adresseMedia(p.media)} /><span>{p.nom}</span><b>{p.valeur}</b></li>)}</ul>
        : rangee ? <div className="tsj-rangee"><Briques nombre={nombreDeBriques(compteur.valeur)} /></div> : <span className="tsj-nombre">{compteur.valeur}</span>}
    </div>
  );
}
