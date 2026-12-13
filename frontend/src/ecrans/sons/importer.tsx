import { Dices, Library, Upload } from 'lucide-react';
import { useState } from 'react';

import { adresseUnivers } from '../../adresse-univers';
import { appeler, ErreurApi, useConnexionPerdue } from '../../api';
import { useCharge, useUnivers } from '../../cadre-contexte';
import type { SystemeCompte } from '../../types';
import { Alerte, Bouton, ChargementListe, Fenetre, Interrupteur, LigneChoix, useToasts } from '../../ui';
import { adresseSon, apiSons, apiSonsSysteme, type BibliothequeEcrite } from './commun';

/** A library the account writes: a universe, or a system. */
interface Cible {
  cle: string;
  id: number;
  nom: string;
  systeme: boolean;
  /** The address of a universe (its key or id); a system's is its id. */
  ref: string;
}

/**
 * « Importer dans… » (E-33, E-32 from the global library): the universes the account is a GM of, then the systems it is a GM
 * of, one line each; the one that already holds the sound is shown and cannot be chosen. A GM of a universe only never sees a system.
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
  const [mesSystemes, rechargerSystemes] = useCharge<SystemeCompte[]>('/api/systemes');
  const ecrits: Cible[] = [
    ...(univers.etat === 'ok' ? univers.valeur.filter((u) => u.role === 'mj').map((u) => ({ cle: `u${u.id}`, id: u.id, nom: u.nom, systeme: false, ref: adresseUnivers(u) })) : []),
    ...(mesSystemes.etat === 'ok' ? mesSystemes.valeur.filter((s) => s.peutEcrire).map((s) => ({ cle: `s${s.id}`, id: s.id, nom: s.nom, systeme: true, ref: String(s.id) })) : []),
  ];
  const deja = (c: Cible) => son.dejaDans.some((b) => (c.systeme ? b.systemeId === c.id : !b.systeme && b.id === c.id));
  const libres = ecrits.filter((c) => !deja(c));
  const [choix, setChoix] = useState<string>();
  const choisi = choix ?? (libres.length === 1 ? libres[0]!.cle : undefined);
  const [joueurs, setJoueurs] = useState(false);
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'echec' | 'disparu'>('repos');

  async function importer() {
    const cible = ecrits.find((c) => c.cle === choisi);
    if (!cible) return;
    setEtat('envoi');
    try {
      await appeler('POST', `${cible.systeme ? apiSonsSysteme(cible.id) : apiSons(cible.id)}/${encodeURIComponent(son.cle)}/importer`, { visibilite: joueurs ? 'joueurs' : 'mj' });
    } catch (e) {
      // Already there (held since the list was read): the sound is in the library all the same.
      if (!(e instanceof ErreurApi && e.code === 'son_existant')) {
        setEtat(e instanceof ErreurApi && e.statut === 404 ? 'disparu' : 'echec');
        return;
      }
    }
    toast(`${son.nom} importé dans ${cible.nom}`, { libelle: 'Ouvrir', href: cible.systeme ? `/systemes/${cible.id}/sons/${encodeURIComponent(son.cle)}` : adresseSon(cible.ref, son.cle) });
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
          {mesSystemes.etat === 'chargement' && univers.etat !== 'chargement' && <ChargementListe texte="Chargement de vos systèmes…" />}
          {(univers.etat === 'erreur' || mesSystemes.etat === 'erreur') && (
            <Alerte sens="danger" action={<Bouton petit onClick={() => { recharger(); rechargerSystemes(); }}>Réessayer</Bouton>}>
              Impossible de charger vos univers
            </Alerte>
          )}
          {univers.etat === 'ok' && mesSystemes.etat === 'ok' && ecrits.length === 0 && <p>Aucune bibliothèque d’univers où importer.</p>}
          {ecrits.length > 0 && (
            <div className="resultats importer-liste" role="radiogroup" aria-label="Bibliothèque d’univers">
              {ecrits.map((u) => (
                <div key={u.cle} className="ligne-res">
                  <LigneChoix
                    nom="importer-dans"
                    titre={u.nom}
                    Icone={u.systeme ? Dices : Library}
                    detail={deja(u) ? 'Déjà dans cette bibliothèque' : u.systeme ? 'Système de jeu' : ''}
                    soi={deja(u)}
                    choisi={choisi === u.cle}
                    onChoisir={() => setChoix(u.cle)}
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
