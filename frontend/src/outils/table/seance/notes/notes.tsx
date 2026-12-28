// The part « Notes » of the game screen (card `m2` § 4, 5, 7): one scene, cut into its places, each in two halves, what is for
// the players and what is for the GM. It reads the preparation and the thread, and writes through the commands of the thread.
//
// While the tablet is shown to the players only the text to read aloud is drawn, with the picture they already see: the GM's
// half, the names of the places, the finds and the keys are NOT rendered.
import { ArrowLeft, Check, Play } from 'lucide-react';
import type { CSSProperties } from 'react';

import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import { CheminEtapes, MoitiesTable, Portrait, ReperesEtape, SegmentsTable, ToucheTable } from '../ui';
import { AvisGeste } from './avis';
import { commandeFil, useGestesNotes } from './gestes';
import { useLancement, useMontrer } from './lancement';
import { useMemoireNotes } from './memoire';
import { aDonne, aDesNotes, etatPoste, lieuxDe, motsDuLieu, nomDuPoste, numeroDe, personneDe, scenesDe, trouvaillesDe, trouvee, type Lieu, type Poste } from './modele';
import { Bandes } from './bandes';
import { MoitieJoueurs, PourLesJoueurs, aPourJoueurs } from './moitie-joueurs';
import { MoitieMj } from './moitie-mj';
import './notes.css';

/** The people of a place, in a row: who one speaks to, and who already gave what they had. */
function Hotes({ postes, courant, onChoisir }: { postes: Extract<Poste, { genre: 'hote' }>[]; courant: string; onChoisir: (cle: string) => void }) {
  const { acces, preparation: p, fil } = useSeance();
  return (
    <div className="ts-note-hotes" role="group" aria-label="Les personnes de ce lieu" style={{ '--ts-colonnes': Math.max(6, postes.length) } as CSSProperties}>
      {postes.map((x) => {
        const personne = personneDe(p, x.element.donnees.fiche);
        const donne = aDonne(p, fil.etat, x.element);
        return (
          <button key={x.cle} type="button" className="ts-note-hote" aria-current={x.cle === courant ? 'step' : undefined} onClick={() => onChoisir(x.cle)}>
            <span className="ts-note-hote-image"><Portrait nom={personne.nom} src={personne.media === null ? null : acces.adresseMedia(personne.media)} taille="plein" />{donne && <span className="ts-note-hote-coche"><Check size={16} strokeWidth={2.5} aria-hidden="true" /><span className="ts-lu">a donné ce qu’il avait</span></span>}</span>
            <span>{nomDuPoste(p, x)}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function Notes() {
  const { preparation: p, fil } = useSeance();
  const { montrable } = useCoquille();
  const { consultee, lieux, postes, retour, tenue, aller } = useMemoireNotes();
  const { ouvert, faire, rendreTrouvaille } = useGestesNotes();
  const { lancer, question: demandeLancer } = useLancement();
  const { montrer, question: demandeMontrer } = useMontrer();
  const etat = fil.etat;
  const scenes = scenesDe(p);
  const scene = scenes.find((s) => s.cle === (consultee ?? etat.scene)) ?? scenes[0];
  if (!scene) return montrable ? null : <p className="ts-note-vide ts-note-seule">Cette séance n’a pas de scène : elles se choisissent dans sa préparation.</p>;

  const places = lieuxDe(p, scene);
  const lieu: Lieu = places.find((l) => l.cle === lieux[scene.cle]) ?? places[0]!;
  const cle = `${scene.cle}/${lieu.cle}`;
  const poste = lieu.postes.find((x) => x.cle === postes[cle]) ?? lieu.postes[0] ?? null;

  if (montrable) return <div className="ts-notes"><MoitiesTable modeJoueur joueurs={<PourLesJoueurs scene={scene} lieu={lieu} poste={poste} />} mj={null} /></div>;

  const enCours = etat.scene === scene.cle;
  const courante = scenes.find((s) => s.cle === etat.scene);
  const obstacles = lieu.postes.filter((x) => x.genre === 'obstacle');
  const hotes = lieu.postes.filter((x) => x.genre === 'hote');
  const trouvailles = trouvaillesDe(p, scene);
  const choisir = (c: string) => aller({ scene: scene.cle, lieu: lieu.cle, poste: c });

  return (
    <div className="ts-notes">
      {(retour || !enCours) && (
        <div className="ts-note-rangee">
          {retour ? (
            <ToucheTable icone={ArrowLeft} onClick={() => { const { adresse, reponse, consultee: avant } = retour; aller(adresse, { consultee: avant, reponse }); }}>Revenir où j’en étais</ToucheTable>
          ) : courante && <ToucheTable icone={ArrowLeft} onClick={() => tenue.changer({ consultee: null })}>Revenir à la scène en cours : {courante.titre}</ToucheTable>}
          {!enCours && <ToucheTable variante={courante ? 'neutre' : 'principal'} icone={Play} disabled={!ouvert} onClick={() => lancer(scene)}>Lancer cette scène</ToucheTable>}
        </div>
      )}
      {!enCours && <header className="ts-note-tete"><span>Scène {numeroDe(p, scene.cle)}</span><h1>{scene.titre}</h1></header>}
      {places.length > 1 && (
        <div className="ts-note-moments"><SegmentsTable nom="Les lieux et les moments de la scène" large valeur={lieu.cle} options={places.map((l) => ({ valeur: l.cle, libelle: l.titre }))} onChange={(l) => aller({ scene: scene.cle, lieu: l, poste: null })} /></div>
      )}
      {obstacles.length > 0 && lieu.postes.length > 1 && (
        <CheminEtapes
          nom="Les passages de ce lieu" courante={poste?.cle ?? ''} onChoisir={choisir}
          etapes={obstacles.map((x) => { const e = etatPoste(p, etat, x); return { cle: x.cle, nom: nomDuPoste(p, x), etat: e, ...(e === 'libre' ? { precision: 'sans jet' } : {}) }; })}
        />
      )}
      {hotes.length > 0 && lieu.postes.length > 1 && <Hotes postes={hotes} courant={poste?.cle ?? ''} onChoisir={choisir} />}
      {aDesNotes(p, scene) || lieu.postes.length > 0 ? (
        <div className="ts-note-place">
          <MoitiesTable
            key={`${cle}/${poste?.cle ?? ''}`}
            joueurs={!aPourJoueurs(p, scene, lieu, poste) ? null : <MoitieJoueurs scene={scene} lieu={lieu} poste={poste} onMontrer={montrer} />}
            mj={<MoitieMj scene={scene} lieu={lieu} poste={poste} onLancer={lancer} />}
            pied={<Bandes mots={motsDuLieu(lieu, poste)} scene={scene} poste={poste} />}
          />
          <AvisGeste />
        </div>
      ) : <div className="ts-note-place"><p className="ts-note-vide ts-note-seule">Pas de note pour cette scène.</p><AvisGeste /></div>}
      {trouvailles.length > 0 && (
        <div className="ts-note-trouvailles">
          <ReperesEtape
            reperes={trouvailles.map((t) => ({ cle: t.cle, nom: t.donnees.nom, acquis: trouvee(etat, t.cle), precision: trouvee(etat, t.cle) ? 'trouvé' : 'pas encore' }))}
            onBasculer={(c) => {
              if (!ouvert) return;
              const nom = trouvailles.find((t) => t.cle === c)!.donnees.nom;
              void (trouvee(etat, c) ? rendreTrouvaille(c, nom) : faire(`Trouvé : ${nom}.`, commandeFil('trouvaille', { trouvaille: c, par: null })));
            }}
          />
        </div>
      )}
      {demandeLancer}
      {demandeMontrer}
    </div>
  );
}
