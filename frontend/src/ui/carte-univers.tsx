import { Dices, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';

import type { UniversListe } from '../types';
import { coupe } from '../ecrans/systeme/puces';
import { PastilleRole, Sceau } from './composants';
import { VisuelUnivers } from './dessins';

/** What a card needs; the full card (E-1) also reads the rest of `UniversListe`, the compact one (E-41) does not. */
export type DonneesCarteUnivers = Pick<UniversListe, 'id' | 'nom' | 'role'> & Partial<UniversListe>;

/**
 * One universe card. Whole card = one link to the universe. Full (E-1): a drawn header, the name, the
 * description, the system and the members. `compacte` (E-41, « Vos univers » of a system): seal on the left,
 * the name on one line cut at 24 characters, the role under it; the accessible name is « <name> — MJ|Joueur ».
 */
export function CarteUnivers({ u, compacte = false }: { u: DonneesCarteUnivers; compacte?: boolean }) {
  if (compacte) {
    return (
      <Link
        className="carte-univers-compacte"
        to={`/univers/${u.id}`}
        title={u.nom}
        aria-label={`${u.nom} — ${u.role === 'mj' ? 'MJ' : 'Joueur'}`}
      >
        <Sceau nom={u.nom} taille="moyen" />
        <span className="nom-u" aria-hidden="true">
          {coupe(u.nom)}
        </span>
        <PastilleRole role={u.role} />
      </Link>
    );
  }
  const membres = u.nbMembres ?? 0;
  return (
    <Link className="carte-dessin" to={`/univers/${u.cle ?? u.id}`}>
      {/* The text comes first in the source (read first, the link's name starts with the universe); CSS puts the header on top. */}
      <div className="pied-dessin">
        <span className="lien-carte une-ligne nom-u" title={u.nom}>
          {u.nom}
        </span>
        {u.description && <span className="desc-carte">{u.description}</span>}
        <span className="meta-u">
          {u.systeme ? (
            <span className="sys-u" title={`Système de jeu : ${u.systeme.nom}`}>
              <Dices size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className="t">{u.systeme.nom}</span>
            </span>
          ) : (
            <span>Sans système de jeu</span>
          )}
          <span>
            <UsersRound size={14} strokeWidth={1.75} aria-hidden="true" />
            {membres} membre{membres > 1 ? 's' : ''}
          </span>
        </span>
      </div>
      <div className="entete-dessin tete-univers">
        <VisuelUnivers nom={u.nom} />
        <span className="pos-sceau">
          <Sceau nom={u.nom} taille="moyen" />
        </span>
        <PastilleRole role={u.role} />
      </div>
    </Link>
  );
}
