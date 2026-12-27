import type { ReactNode } from 'react';

import { nomFormation, placeFormation, typeFormation } from './systeme-libelles';
import IllustrationFormation from './IllustrationFormation';
import { LigneFiche } from './Liens';
import type { FormationSysteme, InterieurSysteme } from './types';

/** E-23, the panel of a zone: its name, its form and its place; the GM's `actions` (« Retirer la zone ») follow. */
export default function PanneauFormation({ zone, q, r, interieur, actions }: { zone: FormationSysteme; q: number; r: number; interieur?: InterieurSysteme; actions?: ReactNode }) {
  const nom = nomFormation(zone);
  return (
    <section className="gx-bloc gx-panneau" aria-label="Zone sélectionnée">
      <div className="gx-tete"><h2 title={nom} className="cs-nom">{nom}</h2></div>
      <IllustrationFormation formation={zone} interieur={interieur} />
      <dl className="gx-kv">
        <dt>Forme</dt><dd>{typeFormation(zone)}</dd>
        <dt>Lieu</dt><dd>{placeFormation(zone)}</dd>
      </dl>
      <p className="gx-note">Hexagone {q}, {r}</p>
      <LigneFiche fiche={zone.fiche} />
      {actions && <div className="gx-actions">{actions}</div>}
    </section>
  );
}
