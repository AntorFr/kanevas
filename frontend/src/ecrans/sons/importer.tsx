import { Library, Upload } from 'lucide-react';
import { useState } from 'react';

import { adresseUnivers } from '../../adresse-univers';
import { appeler, ErreurApi, useConnexionPerdue } from '../../api';
import { useUnivers } from '../../cadre-contexte';
import { Alerte, Bouton, ChargementListe, Fenetre, Interrupteur, LigneChoix, useToasts } from '../../ui';
import { adresseSon, apiSons, type BibliothequeEcrite } from './commun';

/**
 * « Importer dans… » (E-33, E-32 from the global library): the universes the account is a GM of, one line each; the one
 * that already holds the sound is shown and cannot be chosen. A system's library is another slice's.
 */
export function ImporterDans({
  son,
  onFermer,
  onImporte,
}: {
  son: { cle: string; nom: string; dejaDans: BibliothequeEcrite[] };
  onFermer: () => void;
  onImporte: () => void;
}) {
  const { univers, recharger } = useUnivers();
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const ecrits = univers.etat === 'ok' ? univers.valeur.filter((u) => u.role === 'mj') : [];
  const deja = (id: number) => son.dejaDans.some((b) => !b.systeme && b.id === id);
  const libres = ecrits.filter((u) => !deja(u.id));
  const [choix, setChoix] = useState<number>();
  const choisi = choix ?? (libres.length === 1 ? libres[0]!.id : undefined);
  const [joueurs, setJoueurs] = useState(false);
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'echec' | 'disparu'>('repos');

  async function importer() {
    const cible = ecrits.find((u) => u.id === choisi);
    if (!cible) return;
    setEtat('envoi');
    try {
      await appeler('POST', `${apiSons(cible.id)}/${encodeURIComponent(son.cle)}/importer`, { visibilite: joueurs ? 'joueurs' : 'mj' });
    } catch (e) {
      // Already there (held since the list was read): the sound is in the library all the same.
      if (!(e instanceof ErreurApi && e.code === 'son_existant')) {
        setEtat(e instanceof ErreurApi && e.statut === 404 ? 'disparu' : 'echec');
        return;
      }
    }
    toast(`${son.nom} importé dans ${cible.nom}`, { libelle: 'Ouvrir', href: adresseSon(adresseUnivers(cible), son.cle) });
    onImporte();
    onFermer();
  }

  return (
    <Fenetre titre={`Importer ${son.nom}`} icone={Upload} onFermer={onFermer}>
      {etat === 'disparu' ? (
        <>
          <p role="alert">Ce son n’est plus disponible.</p>
          <div className="actions">
            <Bouton onClick={onFermer}>Fermer</Bouton>
          </div>
        </>
      ) : (
        <form
          className="changer-type deplacer"
          onSubmit={(e) => {
            e.preventDefault();
            void importer();
          }}
          noValidate
        >
          {univers.etat === 'chargement' && <ChargementListe texte="Chargement de vos univers…" />}
          {univers.etat === 'erreur' && (
            <Alerte sens="danger" action={<Bouton petit onClick={recharger}>Réessayer</Bouton>}>
              Impossible de charger vos univers
            </Alerte>
          )}
          {univers.etat === 'ok' && ecrits.length === 0 && <p>Aucune bibliothèque d’univers où importer.</p>}
          {ecrits.length > 0 && (
            <div className="resultats importer-liste" role="radiogroup" aria-label="Bibliothèque d’univers">
              {ecrits.map((u) => (
                <div key={u.id} className="ligne-res">
                  <LigneChoix
                    nom="importer-dans"
                    titre={u.nom}
                    Icone={Library}
                    detail={deja(u.id) ? 'Déjà dans cette bibliothèque' : ''}
                    soi={deja(u.id)}
                    choisi={choisi === u.id}
                    onChoisir={() => setChoix(u.id)}
                  />
                </div>
              ))}
            </div>
          )}
          {ecrits.length > 0 && <Interrupteur etiquette="Ouvert aux joueurs" ecrit coche={joueurs} onChange={setJoueurs} />}
          {etat === 'echec' && (
            <Alerte sens="danger">Importation impossible</Alerte>
          )}
          {perdue && <p role="status">Connexion perdue</p>}
          <div className="actions">
            <Bouton variante="fantome" onClick={onFermer}>Annuler</Bouton>
            <Bouton type="submit" variante="principal" ecrit disabled={choisi === undefined || etat === 'envoi' || perdue}>
              {etat === 'echec' ? 'Réessayer' : 'Importer'}
            </Bouton>
          </div>
        </form>
      )}
    </Fenetre>
  );
}
