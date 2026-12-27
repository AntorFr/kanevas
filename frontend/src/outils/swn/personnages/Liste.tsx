import { useEffect, useState } from 'react';

import { lire } from '../../../api';
import { ChargementListe, ErreurChargement, EtatVide } from '../../../ui';
import { CartePersonnage } from './carte-personnage';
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
      {etat.k === 'chargement' && <div className="pj-carte"><ChargementListe texte="Chargement des personnages…" /></div>}
      {etat.k === 'erreur' && <div className="pj-carte"><ErreurChargement texte={etat.texte} onReessayer={() => setEssai((n) => n + 1)} /></div>}
      {etat.k === 'ok' && etat.lignes.length === 0 && <div className="pj-carte"><EtatVide titre="Aucun personnage pour l'instant." /></div>}
      {etat.k === 'ok' && etat.lignes.length > 0 && (
        <ul className="personnages-cartes" aria-label="Personnages">
          {etat.lignes.map((p) => (
            <li key={p.id}>
              <CartePersonnage personnage={p} adresse={adressePersonnage(universId, p.id)} joueur={mj} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
