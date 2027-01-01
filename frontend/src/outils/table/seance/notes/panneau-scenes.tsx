import { ChevronDown, ChevronUp, Play, Search, X } from 'lucide-react';
import { useState } from 'react';

import { useCoquille } from '../coquille/etat';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import type { SceneJouee } from '../donnees/port';
import { ChampTable, PanneauTable, PastilleTable, ToucheTable } from '../ui';
import { AvisGeste } from './avis';
import { useGestesNotes } from './gestes';
import { useLancement } from './lancement';
import { useMemoireNotes } from './memoire';
import { chercher, direMiseEnPlace, lieuxDe, numeroDe, scenesDe, type Adresse } from './modele';
import './notes.css';

/** As many passages as one reads; the count says how many there are. */
const MAX_PASSAGES = 40;

/** The scenes of the session: read one without changing anything, launch one with its setting, or search the notes of all. */
export default function PanneauScenes({ onFermer }: PropsPanneauSeance) {
  const { seance, preparation, fil } = useSeance();
  const { allerA } = useCoquille();
  const { aller, tenue, lieux } = useMemoireNotes();
  const { ouvert } = useGestesNotes();
  const { lancer, question } = useLancement();
  const [texte, setTexte] = useState('');
  const [deplie, setDeplie] = useState<string | null>(null);
  const courante = fil.etat.scene;
  const passages = chercher(preparation, texte, courante);
  const enRecherche = texte.trim().length >= 2;

  const lire = (adresse: Adresse) => {
    aller(adresse);
    allerA('notes');
    onFermer();
  };
  const lireScene = (s: SceneJouee) => {
    const places = lieuxDe(preparation, s);
    lire({ scene: s.cle, lieu: (places.find((l) => l.cle === lieux[s.cle]) ?? places[0]!).cle, poste: null });
  };
  const nombre = new Set(passages.map((x) => x.scene.cle)).size;

  return (
    <>
      <PanneauTable place="gauche" largeur={600} titre={seance.entete.titre} sousTitre="Toucher une scène pour la lire, sans rien changer à la partie" onFermer={onFermer}>
        <ChampTable
          nom="Chercher dans les notes" exemple="Chercher dans les notes" icone={Search} valeur={texte} onChange={setTexte}
          outils={texte !== '' && <ToucheTable forme="icone" variante="fantome" icone={X} nom="Effacer la recherche" onClick={() => setTexte('')} />}
        />
        {enRecherche ? (
          <div className="ts-note-passages">
            <p className="ts-note-compte" role="status">{passages.length === 0 ? 'Rien dans les notes.' : `${passages.length} passage${passages.length > 1 ? 's' : ''}, ${nombre} scène${nombre > 1 ? 's' : ''}`}</p>
            {passages.slice(0, MAX_PASSAGES).map((x, i) => (
              <button type="button" className="ts-note-passage" key={i} onClick={() => lire(x.adresse)}>
                <small>{x.scene.cle === courante ? 'Scène en cours' : `Scène ${numeroDe(preparation, x.scene.cle)}`} · {x.scene.titre}</small>
                <span>{x.avant}<mark>{x.mot}</mark>{x.apres}</span>
              </button>
            ))}
            {passages.length > MAX_PASSAGES && <p className="ts-note-compte">Les {MAX_PASSAGES} premiers sont montrés : précise la recherche.</p>}
          </div>
        ) : (
          <ul className="ts-note-scenes">
            {scenesDe(preparation).map((s, i) => {
              const enCours = s.cle === courante;
              const reglages = direMiseEnPlace(preparation, fil.etat, s).lignes;
              const statut = !enCours && fil.etat.scenes_lancees.includes(s.cle) ? `Scène ${i + 1} · déjà jouée` : `Scène ${i + 1}`;
              return (
                <li key={s.cle} className={enCours ? 'ts-note-scene ts-note-scene-ici' : 'ts-note-scene'}>
                  <button type="button" className="ts-note-scene-lire" aria-current={enCours || undefined} onClick={() => lireScene(s)}>
                    <span className="ts-sceau" aria-hidden="true">{i + 1}</span>
                    <span className="ts-note-scene-mots"><small>{statut}</small><span>{s.titre}</span></span>
                  </button>
                  {enCours ? <PastilleTable sens="accent" icone={Play}>En cours</PastilleTable> : (
                    <>
                      <ToucheTable disabled={!ouvert} nom={`Lancer la scène ${i + 1}, ${s.titre}`} onClick={() => lancer(s)}>Lancer</ToucheTable>
                      <ToucheTable forme="icone" variante="fantome" icone={deplie === s.cle ? ChevronUp : ChevronDown} nom={`Ce que lancer « ${s.titre} » met en place`} ouverte={deplie === s.cle} onClick={() => setDeplie(deplie === s.cle ? null : s.cle)} />
                    </>
                  )}
                  {deplie === s.cle && !enCours && (
                    <div className="ts-note-reglage">
                      {reglages.length === 0 ? <p>Rien n’est préparé : lancer change seulement la scène en cours.</p> : reglages.map((l) => <p key={l}>{l}</p>)}
                      {reglages.length > 0 && (
                        <div className="ts-note-rangee">
                          <ToucheTable marge="serree" disabled={!ouvert} onClick={() => lancer(s, 'sans_ecran')}>Sans changer l’écran</ToucheTable>
                          <ToucheTable marge="serree" disabled={!ouvert} onClick={() => lancer(s, 'rien')}>Sans rien mettre en place</ToucheTable>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {preparation.scenes.length === 0 && <p className="ts-note-vide">Cette séance n’a pas de scène.</p>}
        {tenue.lire().avis?.echec && <AvisGeste />}
      </PanneauTable>
      {question}
    </>
  );
}
