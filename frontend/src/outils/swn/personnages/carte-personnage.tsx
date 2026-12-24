import { Link } from 'react-router-dom';

import { Avatar, Pastille } from '../../../ui';
import type { LignePersonnage } from './types';

/** A character of the list: one link, a slate edge, the portrait, the name, class and level; the player's name (or « Sans joueur ») for a GM outside Player mode only. */
export function CartePersonnage({ personnage: p, adresse, joueur }: { personnage: LignePersonnage; adresse: string; joueur: boolean }) {
  return (
    <Link className="carte-personnage" to={adresse}>
      <Avatar nom={p.nom} taille="moyen" image={p.portrait?.url} />
      <span className="carte-personnage-texte">
        <span className="carte-personnage-nom">{p.nom}</span>
        <span className="carte-personnage-sous">{[p.classe, p.niveau !== null ? `niveau ${p.niveau}` : null].filter(Boolean).join(' · ')}</span>
      </span>
      {joueur && <Pastille sens="neutre">{p.joueur ? p.joueur.nom : 'Sans joueur'}</Pastille>}
    </Link>
  );
}
