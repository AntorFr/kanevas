import { Eye } from 'lucide-react';
import { useState } from 'react';

import { reglagesPrepares } from '../artefacts/montrer';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { commandeFil } from '../gestes';
import { PanneauTable, QuestionTable, ToucheTable, VignetteTable } from '../ui';
import { commandeImage, useGestesRegie } from './gestes';
import { imagesOffertes, sousTitreDe, type ImageOfferte } from './modele';
import './regie.css';

/**
 * What can be shown to the players, from the column: the animated displays of the session, then the pictures of the scene. A
 * touch shows; a touch on what is shown takes it off. A surprise nobody has seen asks first. What was done is said by the
 * banner of the journal, with its way back.
 */
export default function PanneauImages({ onFermer }: PropsPanneauSeance) {
  const { acces, preparation, fil } = useSeance();
  const g = useGestesRegie();
  const [demande, setDemande] = useState<ImageOfferte | null>(null);
  const { scene, animes, images, autres } = imagesOffertes(preparation, fil.etat);
  const ferme = g.fermee !== null;
  const montrer = (i: ImageOfferte): void => { setDemande(null); void g.jouer([commandeImage(i)]); };
  const toucher = (i: ImageOfferte) => (): void => {
    if (i.montree) void g.jouer([commandeFil('masquer', {})]);
    else if (i.aConfirmer) setDemande(i);
    else montrer(i);
  };
  const vignettes = (liste: readonly ImageOfferte[]) => liste.map((i) => (
    <VignetteTable key={i.fichier} titre={i.titre} src={i.media === null ? '' : acces.adresseMedia(i.media)} montree={i.montree} surprise={i.aConfirmer} disabled={ferme} onToucher={toucher(i)} />
  ));
  return (
    <>
      <PanneauTable titre="Images" sousTitre={scene ? sousTitreDe(preparation, scene) : undefined} onFermer={onFermer}>
        {g.fermee && <p className="ts-regie-vide" role="status">{g.fermee} : rien ne se montre d’ici.</p>}
        {animes.length > 0 && (
          <section className="ts-regie-groupe" aria-label="Écrans animés">
            <h3 className="ts-regie-titre">Écrans animés</h3>
            <div className="ts-regie-touches">
              {animes.map((a) => (
                <ToucheTable
                  key={a.cle} variante="table" large icone={Eye} choisie={a.montre} disabled={ferme}
                  nom={a.montre ? `${a.nom} : à l’écran, remettre l’écran d’avant` : `Montrer aux joueurs : ${a.nom}`}
                  onClick={() => void g.jouer([a.montre ? commandeFil('remettre_ecran', {}) : commandeFil('montrer', { vue: { genre: 'artefact', artefact: a.cle, reglages: reglagesPrepares(preparation, a.cle, fil.etat.scene) } })])}
                >
                  {a.nom}
                </ToucheTable>
              ))}
            </div>
          </section>
        )}
        <section className="ts-regie-groupe" aria-label="Images de la scène">
          <h3 className="ts-regie-titre">Images de la scène</h3>
          {images.length > 0 ? <div className="ts-regie-images">{vignettes(images)}</div> : <p className="ts-regie-vide">Pas d’image dans cette scène.</p>}
        </section>
        {autres.length > 0 && (
          <section className="ts-regie-groupe" aria-label="Autres images">
            <h3 className="ts-regie-titre">Autres images</h3>
            <div className="ts-regie-images">{vignettes(autres)}</div>
          </section>
        )}
      </PanneauTable>
      {demande && (
        <QuestionTable
          titre="Montrer cette image aux joueurs ?" onFermer={() => setDemande(null)}
          actions={<>
            <ToucheTable onClick={() => setDemande(null)}>Pas maintenant</ToucheTable>
            <ToucheTable variante="principal" onClick={() => montrer(demande)}>Montrer</ToucheTable>
          </>}
        >
          « {demande.titre} » est gardée pour la surprise.
        </QuestionTable>
      )}
    </>
  );
}
