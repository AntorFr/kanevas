import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { ouvrirVue } from '../donnees/ouvrir-vue';
import type { AccesVue } from '../donnees/port';
import { useVueTenue } from './tenue-vue';
import { VueJoueurs } from './vue-joueurs';

/** What a screen shows before it read anything: the sky, as when the GM shows nothing. */
const ATTENTE: VueTable = { v: 1, vue: { genre: 'rien' }, calques: {}, annuaire: {}, efface: [], calme: false };
/** The session is not there, or not for this reader: said in the drawing itself, readable from a chair. */
const INTROUVABLE: VueTable = { ...ATTENTE, vue: { genre: 'titre', texte: 'Séance introuvable', sous_titre: 'Elle n’existe plus, ou ce compte ne peut pas la voir.' } };

const POINTEUR_MS = 3000;
/** Whether the pointer rested: over a television it goes away, and comes back when it moves. */
function usePointeurAuRepos(): boolean {
  const [repos, setRepos] = useState(false);
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout>;
    const armer = (): void => {
      setRepos(false);
      clearTimeout(minuterie);
      minuterie = setTimeout(() => setRepos(true), POINTEUR_MS);
    };
    armer();
    window.addEventListener('mousemove', armer);
    return () => {
      clearTimeout(minuterie);
      window.removeEventListener('mousemove', armer);
    };
  }, []);
  return repos;
}

/** The players' screen on one access: the drawing, the whole window. Nothing in it is touched. */
export function EcranDesJoueurs({ acces }: { acces: AccesVue }) {
  const { vue, echec } = useVueTenue(acces);
  const abonner = useCallback((f: () => void) => acces.abonnerEtat(f), [acces]);
  const lireEtat = useCallback(() => acces.etat(), [acces]);
  const etat = useSyncExternalStore(abonner, lireEtat, lireEtat);
  const repos = usePointeurAuRepos();
  const perdue = echec !== 'introuvable' && ((etat.mode === 'serveur' && etat.connexion === 'perdue') || echec !== null);
  return (
    <main className={`ts-affichage${repos ? ' tsj-sans-pointeur' : ''}`} aria-label="Écran des joueurs">
      <VueJoueurs vue={echec === 'introuvable' ? INTROUVABLE : vue ?? ATTENTE} adresseMedia={(j) => acces.adresseMedia(j)} adresseArtefact={(c, f) => acces.adresseArtefact(c, f)} />
      {perdue && <p className="tsj-perdue" role="status">Reconnexion…</p>}
    </main>
  );
}

/** The players' screen of the session the address names, as `ecrans/seance-affichage.tsx` loads it. */
export default function Affichage({ univers, cible }: { univers: string; cible: string }) {
  const [acces, setAcces] = useState<AccesVue | null>(null);
  useEffect(() => {
    const a = ouvrirVue({ univers, seance: cible });
    setAcces(a);
    return () => a.fermer();
  }, [univers, cible]);
  return acces && <EcranDesJoueurs key={`${univers}/${cible}`} acces={acces} />;
}
