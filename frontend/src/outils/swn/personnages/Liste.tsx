import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { lire } from '../../../api';
import { Avatar, ChargementListe, ErreurChargement, EtatVide, Pastille } from '../../../ui';
import { texteErreur } from './format';
import type { LignePersonnage } from './types';

export const adressePersonnage = (universId: number, id: number) => `/univers/${universId}/outils/swn/personnages/${id}`;

/** E-45's list: the characters the caller reads, by name. A GM's rows carry the player's name or « Sans joueur »; a player's own are all his. */
export function Liste({ universId, suffixe, mj }: { universId: number; suffixe: string; mj: boolean }) {
  const [etat, setEtat] = useState<{ k: 'chargement' } | { k: 'erreur'; texte: string } | { k: 'ok'; lignes: LignePersonnage[] }>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let actif = true;
    setEtat({ k: 'chargement' });
    lire<{ personnages: LignePersonnage[] }>(`/api/univers/${universId}/outils/swn/personnages${suffixe}`).then(
      (r) => actif && setEtat({ k: 'ok', lignes: r.personnages }),
      (e: unknown) => actif && setEtat({ k: 'erreur', texte: texteErreur(e, 'Impossible de charger les personnages.') }),
    );
    return () => {
      actif = false;
    };
  }, [universId, suffixe, essai]);

  return (
    <div className="personnages-liste">
      <h1>Personnages</h1>
      {etat.k === 'chargement' && <ChargementListe texte="Chargement des personnages…" />}
      {etat.k === 'erreur' && <ErreurChargement texte={etat.texte} onReessayer={() => setEssai((n) => n + 1)} />}
      {etat.k === 'ok' && etat.lignes.length === 0 && <EtatVide titre="Aucun personnage pour l'instant." />}
      {etat.k === 'ok' && etat.lignes.length > 0 && (
        <ul className="personnages-lignes" aria-label="Personnages">
          {etat.lignes.map((p) => (
            <li key={p.id}>
              <Link className="personnages-ligne" to={adressePersonnage(universId, p.id)}>
                <Avatar nom={p.nom} taille="moyen" />
                <span className="personnages-ligne-texte">
                  <span className="personnages-ligne-nom">{p.nom}</span>
                  <span className="personnages-ligne-sous">{[p.classe, p.niveau !== null ? `niveau ${p.niveau}` : null].filter(Boolean).join(' · ')}</span>
                </span>
                {mj && <Pastille sens="neutre">{p.joueur ? p.joueur.nom : 'Sans joueur'}</Pastille>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
