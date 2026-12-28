// The skills the posts of a ship roll, checked against the catalogue of the characters: a key it does not know would be counted as a
// skill nobody learnt, without a word. The screens say it.
import { CircleAlert } from 'lucide-react';

import { POSTES_VAISSEAU, REGLES_DE_POSTE } from '../../../../../../src/outils/swn/seance/equipage-joueurs';
import type { ContextePj } from '../../../../../../src/outils/swn/seance/pj';
import type { Poste } from '../../../../../../src/outils/swn/seance/vaisseau';
import { NOMS_POSTES } from './lecture';
import { useMonde } from './monde';
import './vaisseau.css';

/** The posts whose skill is not in the catalogue. Empty while the catalogue is not read: nothing is known then. */
export function postesInconnus(ctx: ContextePj | null): { poste: Poste; competence: string }[] {
  if (!ctx) return [];
  const connues = new Set((ctx.personnages.catalogue.natures.competences ?? []).map((c) => c.cle));
  return POSTES_VAISSEAU.map((poste) => ({ poste, competence: REGLES_DE_POSTE[poste].competence })).filter((x) => !connues.has(x.competence));
}

/** Says which posts are played wrong; nothing when every skill is known. `parmi`: only those posts. */
export function PostesInconnus({ parmi }: { parmi?: readonly Poste[] }) {
  const l = postesInconnus(useMonde().ctx).filter((x) => !parmi || parmi.includes(x.poste));
  if (l.length === 0) return null;
  const un = l.length === 1;
  return (
    <p className="ts-ent-inconnu" role="status">
      <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{un ? 'Compétence introuvable' : 'Compétences introuvables'} au catalogue des personnages : {l.map((x) => `« ${x.competence} » (${NOMS_POSTES[x.poste]})`).join(', ')}. {un ? 'Ce poste compte' : 'Ces postes comptent'} comme non formé : dis les totaux à la main.</span>
    </p>
  );
}
