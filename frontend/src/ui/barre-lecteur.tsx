import { Music, Repeat, Square, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { lecteur, useLecteur, type Entree, type EtatLecteur, type Lecteur } from '../sons/lecteur';
import type { TypeSon } from '../sons/regles';
import { Bouton, BoutonIcone, Pastille } from './composants';
import { Curseur } from './curseur';
import { useToasts } from './toast';
import './barre-lecteur.css';

const NOM_MAX = 24;
export const nomCourt = (nom: string): string => (nom.length > NOM_MAX ? `${nom.slice(0, NOM_MAX - 1)}…` : nom);

const VOLUMES: { cible: 'general' | TypeSon; etiquette: string }[] = [
  { cible: 'general', etiquette: 'Volume général' },
  { cible: 'fond', etiquette: 'Volume des fonds' },
  { cible: 'musique', etiquette: 'Volume de la musique' },
  { cible: 'bruitage', etiquette: 'Volume des bruitages' },
];

/** One playing sound on the bar (charte, « Entrée de barre »): pill, name, state, stop. */
export function EntreeLecteur({ entree, onArreter, onReessayer, onVolume }: { entree: Entree; onArreter: () => void; onReessayer: () => void; onVolume?: (valeur: number) => void }) {
  return (
    <li className="entree-lecteur">
      <Pastille sens="neutre" icone={Music}>
        <span title={entree.nom}>{nomCourt(entree.nom)}</span>
      </Pastille>
      {entree.boucle || (entree.mode ?? entree.type) === 'fond' ? <Repeat size={12} strokeWidth={1.75} aria-label="En boucle" role="img" /> : null}
      {entree.statut === 'chargement' && <span className="entree-lecteur-etat" role="status">Chargement…</span>}
      {entree.statut === 'interrompue' && (
        <>
          <span className="entree-lecteur-etat" role="status">Lecture interrompue</span>
          <Bouton petit onClick={onReessayer}>Réessayer</Bouton>
        </>
      )}
      {onVolume && (
        <Curseur enLigne etiquette={`Volume de ${entree.nom}`} valeur={entree.volume ?? 1} min={0} max={1} onChange={onVolume} />
      )}
      <BoutonIcone etiquette={`Arrêter ${entree.nom}`} infobulle="Arrêter" icone={Square} onClick={onArreter} />
    </li>
  );
}

/** What the bar is made of, given the state: nothing while nothing plays and nothing waits for a click. */
export function barreVisible(etat: Pick<EtatLecteur, 'entrees' | 'bloque'>): boolean {
  return etat.entrees.length > 0;
}

/**
 * Player bar (E-34), mounted once in `Cadre.tsx`. It is not in the DOM while nothing plays; the sounds are those of the
 * module `sons/lecteur.ts`, so changing page changes nothing here. On a surface the frame covers the window: the bar is drawn in its
 * foot slot (`hote`, B-174), which the frame measures (`--h-pied`); the component stays the same, only its DOM moves.
 */
export function BarreLecteur({ moteur = lecteur(), hote = null }: { moteur?: Lecteur; hote?: HTMLElement | null }) {
  const etat = useLecteur();
  const { toast } = useToasts();
  const vus = useRef(0);
  const [volumes, setVolumes] = useState(false);
  useEffect(() => {
    for (const a of etat.avis) {
      if (a.n > vus.current) {
        vus.current = a.n;
        toast(a.texte);
      }
    }
  }, [etat.avis, toast]);
  const visible = barreVisible(etat);
  useEffect(() => {
    document.body.classList.toggle('avec-barre-lecteur', visible);
    return () => document.body.classList.remove('avec-barre-lecteur');
  }, [visible]);
  if (!visible) return null;
  const barre = (
    <div className="barre-lecteur" role="region" aria-label="Lecteur de sons">
      <span className="barre-lecteur-annonce" role="status" aria-live="polite">{etat.annonce}</span>
      {etat.bloque ? (
        <Bouton petit onClick={() => void moteur.activer()}>Cliquer pour activer le son</Bouton>
      ) : (
        <ul className="barre-lecteur-entrees">
          {etat.entrees.map((e) => (
            <EntreeLecteur key={e.id} entree={e} onArreter={() => moteur.arreter(e.id)} onReessayer={() => void moteur.reessayer(e.id)} onVolume={(x) => moteur.reglerSon(e.id, x)} />
          ))}
        </ul>
      )}
      <div className="barre-lecteur-droite">
        <Bouton petit className="barre-lecteur-volumes" icone={Volume2} aria-expanded={volumes} onClick={() => setVolumes(!volumes)}>
          Volumes
        </Bouton>
        <div className={`barre-lecteur-curseurs${volumes ? ' ouvert' : ''}`}>
          {VOLUMES.map((v) => (
            <Curseur key={v.cible} enLigne etiquette={v.etiquette} valeur={etat.volumes[v.cible]} min={0} max={1} onChange={(x) => moteur.regler(v.cible, x)} />
          ))}
        </div>
        <Bouton
          petit
          icone={VolumeX}
          onClick={() => {
            moteur.toutCouper();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          Tout couper
        </Bouton>
      </div>
    </div>
  );
  return hote ? createPortal(barre, hote) : barre;
}
