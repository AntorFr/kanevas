import { Eye, ScrollText } from 'lucide-react';

import { reglagesPrepares } from '../artefacts/montrer';
import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import type { SceneJouee } from '../donnees/port';
import { Markdown } from '../../../../ui';
import { ALire, Portrait, ToucheSon, ToucheTable, VignetteTable } from '../ui';
import { commandeFil, useGestesNotes } from './gestes';
import { LIEU_SCENE, imageDe, imageDeDepart, imageMontree, imagesDe, lirePourJoueurs, marqueDe, nomDeCle, nomSon, personneDe, portraitMontre, sonJoue, sonsDe, suivisDe, type ImageNote, type Lieu, type Poste } from './modele';
import { useMemoireNotes } from './memoire';
import { PANNEAU_JET } from './panneau-jet';
import { PANNEAU_TEXTE } from './panneau-texte';
import { TexteScene } from './texte';

interface PropsMoitie { scene: SceneJouee; lieu: Lieu; poste: Poste | null; onMontrer: (cle: string, depuis?: string) => void }

/** The picture of the place: the post's, else the moment's; that of the scene when it is not cut into places. */
function imageDuLieu(p: ReturnType<typeof useSeance>['preparation'], scene: SceneJouee, lieu: Lieu, poste: Poste | null): ImageNote | null {
  if (poste?.genre === 'obstacle' && poste.element.donnees.image) return imageDe(p, poste.element.donnees.image, poste.cle);
  if (poste?.genre === 'hote') return null;
  return lieu.moment?.donnees.image ? imageDe(p, lieu.moment.donnees.image, lieu.cle) : lieu.texte || lieu.cle === LIEU_SCENE ? imageDeDepart(p, scene) : null;
}

/** What is read aloud here: the moment, then the passage. */
const textesALire = (lieu: Lieu, poste: Poste | null): string[] => [lieu.moment?.donnees.lire, poste?.genre === 'obstacle' ? poste.element.donnees.lire : undefined].filter((t) => t !== undefined);

/**
 * The same place, for the players who look at the tablet: its text, and its picture ONLY if they are seeing it already. No
 * key, no name of a place or of a passage, nothing that is still to be found.
 */
export function PourLesJoueurs({ scene, lieu, poste }: { scene: SceneJouee; lieu: Lieu; poste: Poste | null }) {
  const { acces, preparation, fil } = useSeance();
  const image = imageDuLieu(preparation, scene, lieu, poste);
  const textes = textesALire(lieu, poste);
  return (
    <>
      {image?.media && imageMontree(image, fil.etat) && <img className="ts-note-image" src={acces.adresseMedia(image.media)} alt="" />}
      {textes.length > 0 && <ALire place="moitie" grand>{textes.join('\n\n')}</ALire>}
      {lieu.texte && lieu.texte.lire !== '' && <ALire place="moitie" grand><Markdown html={lirePourJoueurs(lieu.texte.lire)} /></ALire>}
    </>
  );
}

/** Whether this half has anything to show, to say or to play here; without, the other takes the whole width. */
export const aPourJoueurs = (p: ReturnType<typeof useSeance>['preparation'], scene: SceneJouee, lieu: Lieu, poste: Poste | null): boolean =>
  !lieu.texte || lieu.texte.lire !== '' || imageDuLieu(p, scene, lieu, poste) !== null || imagesDe(p, scene).length > 0 || scene.sons.length > 0 || suivisDe(p, scene).length > 0;

/** The half « Aux joueurs »: what is shown, said and heard at this place. */
export function MoitieJoueurs({ scene, lieu, poste, onMontrer }: PropsMoitie) {
  const { acces, preparation: p, fil } = useSeance();
  const { ouvrir, panneau } = useCoquille();
  const { faire, faireUneFois, ouvert } = useGestesNotes();
  const { tenue } = useMemoireNotes();
  const etat = fil.etat;
  const image = imageDuLieu(p, scene, lieu, poste);
  const textes = textesALire(lieu, poste);
  const autres = imagesDe(p, scene).filter((x) => x.fichier !== image?.fichier);
  const jalons = lieu.texte || lieu.cle === LIEU_SCENE || lieu.moment ? suivisDe(p, scene).flatMap(({ suivi, jalons: js }) => js.filter((j) => etat.suivis[suivi.cle]?.jalon === j.cle).map((j) => ({ suivi, j }))) : [];
  const nommes = [...(lieu.moment?.donnees.sons ?? []), ...(poste?.genre === 'obstacle' ? poste.element.donnees.sons ?? [] : []), ...jalons.flatMap(({ j }) => j.donnees.sons ?? [])];
  const facons = poste ? [...(poste.element.donnees.approches ?? []), ...(poste.genre === 'obstacle' ? poste.element.donnees.ensuite ?? [] : [])] : [];
  const arrive = facons.flatMap((a) => {
    const m = poste && marqueDe(etat, poste.cle, a.cle);
    const lire = m === 'reussi' ? a.reussi?.lire : m === 'rate' ? a.rate?.lire : undefined;
    return lire ? [{ cle: a.cle, titre: `${m === 'reussi' ? 'Passé' : 'Raté'} : ${a.libelle}`, lire }] : [];
  });
  const hote = poste?.genre === 'hote' ? poste.element.donnees : null;
  const personne = hote && personneDe(p, hote.fiche);
  const enPortrait = hote !== null && portraitMontre(etat.ecran.vue, hote.fiche);

  return (
    <>
      {hote && personne && (
        <>
          <div className="ts-note-personne-tete">
            <Portrait nom={personne.nom} src={personne.media === null ? null : acces.adresseMedia(personne.media)} taille="l" montre={enPortrait} />
            <div><h3>{personne.nom}</h3>{hote.fonction && <p>{hote.fonction}</p>}</div>
          </div>
          <ToucheTable
            variante="table" large icone={Eye} choisie={enPortrait} disabled={!ouvert}
            onClick={() => void (enPortrait ? faire('L’écran d’avant est remis.', commandeFil('remettre_ecran', {})) : faire(`Portrait montré : ${personne.nom}.`, commandeFil('montrer', { vue: { genre: 'portrait', fiche: hote.fiche } })))}
          >
            {enPortrait ? 'Portrait à l’écran' : 'Montrer son portrait'}
          </ToucheTable>
        </>
      )}
      {image && (
        <figure className="ts-note-figure">
          {image.media ? <img className="ts-note-image" src={acces.adresseMedia(image.media)} alt={image.titre} /> : <div className="ts-note-image ts-note-image-absente">{image.titre} : image absente</div>}
          <ToucheTable variante="table" icone={Eye} choisie={imageMontree(image, etat)} disabled={!ouvert} nom={`${imageMontree(image, etat) ? 'À l’écran' : 'Montrer'} : ${image.titre}`} onClick={() => onMontrer(image.fichier)}>
            {imageMontree(image, etat) ? 'À l’écran' : 'Montrer'}
          </ToucheTable>
        </figure>
      )}
      {textes.length > 0 && <ALire place="moitie">{textes.join('\n\n')}</ALire>}
      {lieu.texte && lieu.texte.lire !== '' && (
        <ALire place="moitie"><TexteScene html={lieu.texte.lire} ouvert={ouvert} onJet={(jet) => { tenue.changer({ jet: { jet } }); ouvrir(PANNEAU_JET); }} onAction={(cle, libelle) => void faireUneFois(`${libelle}.`, commandeFil('agir', { action: cle }))} /></ALire>
      )}
      {jalons.filter(({ j }) => j.donnees.lire || j.donnees.titre).map(({ suivi, j }) => (
        <section key={j.cle}><h3 className="ts-note-titre">{suivi.donnees.titre} : {j.donnees.titre ?? j.donnees.nom}</h3>{j.donnees.lire && <ALire place="moitie">{j.donnees.lire}</ALire>}</section>
      ))}
      {arrive.map((x) => <section key={x.cle}><h3 className="ts-note-titre">{x.titre}</h3><ALire place="moitie">{x.lire}</ALire></section>)}
      {(lieu.moment?.donnees.affichages ?? []).map((cle) => {
        const nom = p.artefacts.find((a) => a.cle === cle)?.manifeste.nom;
        const titre = typeof nom === 'string' ? nom : nomDeCle(cle);
        const vu = etat.ecran.vue.genre === 'artefact' && etat.ecran.vue.artefact === cle;
        return (
          <ToucheTable
            key={cle} variante="table" large icone={Eye} choisie={vu} disabled={!ouvert}
            onClick={() => void (vu ? faire('L’écran d’avant est remis.', commandeFil('remettre_ecran', {})) : faire(`Affichage montré : ${titre}.`, commandeFil('montrer', { vue: { genre: 'artefact', artefact: cle, reglages: reglagesPrepares(p, cle, etat.scene) } })))}
          >
            {vu ? `${titre}, à l’écran` : `Montrer : ${titre}`}
          </ToucheTable>
        );
      })}
      {sonsDe(p, scene, nommes).length > 0 && (
        <div className="ts-note-grille" role="group" aria-label="Sons">
          {sonsDe(p, scene, nommes).map((s) => {
            const joue = sonJoue(s, etat);
            const commande = commandeFil('son', { lecture: s.lecture, son: s.cle, ...(joue ? { actif: false } : { gain_db: s.gain_db }) });
            return <ToucheSon key={s.cle} titre={nomSon(p, s.cle)} lecture={s.lecture} joue={joue} disabled={!ouvert} onClick={() => void faire(`${nomSon(p, s.cle)} : ${joue ? 'arrêté' : 'lancé'}.`, commande)} />;
          })}
        </div>
      )}
      {!hote && autres.length > 0 && (
        <div className="ts-note-grille" role="group" aria-label="Autres images de la scène">
          {autres.map((x) => <VignetteTable key={x.fichier} titre={x.titre} src={x.media === null ? '' : acces.adresseMedia(x.media)} montree={imageMontree(x, etat)} surprise={x.surprise && etat.ecran.vus[x.fichier] !== true} disabled={!ouvert} onToucher={() => onMontrer(x.fichier)} />)}
        </div>
      )}
      <ToucheTable variante="fantome" icone={ScrollText} className="ts-note-entier" ouverte={panneau === PANNEAU_TEXTE} onClick={() => ouvrir(PANNEAU_TEXTE)}>Le texte entier</ToucheTable>
    </>
  );
}
