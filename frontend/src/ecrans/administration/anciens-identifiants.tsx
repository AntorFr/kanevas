import { KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';

import { appeler, ErreurApi } from '../../api';
import { useCharge } from '../../cadre-contexte';
import { Alerte, BoiteDialogue, Bouton, Chargement, ErreurChargement, Pastille, TableauDonnees, useToasts, type Colonne } from '../../ui';
import { dateCourte } from '../jetons/format';
import './anciens-identifiants.css';

const BASE = '/api/instance/cles-connexion';

interface Cle {
  id: number;
  champ: 'login' | 'mail';
  valeur: string;
  compte: { id: number; nom: string };
  vueLe: string | null;
  libreLe: string;
}

/** E-5 panel « Anciens identifiants et adresses » (B-connexion-10): former values only, never a current login or mail. */
export function AnciensIdentifiants() {
  const [charge, recharger] = useCharge<{ cles: Cle[] }>(BASE);
  // The last list read stays shown while it is read again, without the rows released since.
  const [cles, setCles] = useState<Cle[]>();
  useEffect(() => {
    if (charge.etat === 'ok') setCles(charge.valeur.cles);
  }, [charge]);
  const retirer = (id: number) => setCles((l) => l?.filter((c) => c.id !== id));
  const { toast } = useToasts();
  const [aLiberer, setALiberer] = useState<Cle | null>(null);
  const [liberation, setLiberation] = useState({ enCours: false, echec: false });

  const fermer = () => {
    setALiberer(null);
    setLiberation({ enCours: false, echec: false });
  };

  async function liberer(c: Cle) {
    setLiberation({ enCours: true, echec: false });
    try {
      await appeler('DELETE', `${BASE}/${c.id}`);
    } catch (e) {
      if (!(e instanceof ErreurApi && e.statut === 404)) return setLiberation({ enCours: false, echec: true });
      fermer();
      toast('Cette valeur est déjà libre.');
      retirer(c.id);
      return recharger();
    }
    fermer();
    retirer(c.id);
    toast('Ancienne valeur libérée.');
  }

  const colonnes: Colonne<Cle>[] = [
    {
      cle: 'valeur',
      entete: 'Ancienne valeur',
      cellule: (c) => (
        <span className="ancienne-valeur">
          <span>{c.valeur}</span>
          <Pastille sens="neutre">{c.champ === 'login' ? 'Identifiant' : 'Adresse email'}</Pastille>
        </span>
      ),
    },
    {
      cle: 'compte',
      entete: 'Compte',
      cellule: (c) => (
        <span className="ancien-compte" title={c.compte.nom}>
          {c.compte.nom}
        </span>
      ),
    },
    { cle: 'vue', entete: 'Dernière connexion', cellule: (c) => <span className="ancienne-date">{c.vueLe ? dateCourte(c.vueLe) : 'inconnue'}</span> },
    { cle: 'libre', entete: 'Libre le', cellule: (c) => <span className="ancienne-date">{dateCourte(c.libreLe)}</span> },
    {
      cle: 'actions',
      entete: 'Actions',
      actions: true,
      cellule: (c) => (
        <Bouton petit variante="fantome" ecrit aria-label={`Libérer ${c.valeur} (${c.compte.nom})`} onClick={() => setALiberer(c)}>
          Libérer
        </Bouton>
      ),
    },
  ];

  let corps;
  if (charge.etat === 'erreur') {
    corps = <ErreurChargement texte="Impossible de charger les anciens identifiants et adresses." onReessayer={recharger} />;
  } else if (!cles) {
    corps = <Chargement texte="Chargement des anciens identifiants et adresses…" />;
  } else if (cles.length === 0) {
    corps = <p className="note-admin">Aucun ancien identifiant ni adresse réservé.</p>;
  } else {
    corps = <TableauDonnees nom="Anciens identifiants et adresses réservés" colonnes={colonnes} lignes={cles} id={(c) => String(c.id)} />;
  }

  return (
    <section className="panneau anciens-identifiants" aria-labelledby="anciens-titre">
      <h2 id="anciens-titre" tabIndex={-1}>Anciens identifiants et adresses</h2>
      <p className="note-admin">
        Un identifiant ou une adresse qui a servi à se connecter reste réservé à son compte quand la personne le change. Il se
        libère seul 30 jours après ce changement, ou après la dernière connexion par lui si elle est plus récente.
      </p>
      {corps}
      {aLiberer && (
        <BoiteDialogue
          titre="Libérer cette ancienne valeur ?"
          icone={KeyRound}
          variante="principale"
          texte={`« ${aLiberer.valeur} » ne mènera plus au compte de ${aLiberer.compte.nom}, et un autre compte pourra la prendre. Si la connexion de cette personne envoie encore « ${aLiberer.valeur} », elle arrivera dans un compte neuf, ou dans celui qui l’aura prise. Le compte, ses univers et ses rôles ne changent pas.`}
          action="Libérer la valeur"
          enCours={liberation.enCours}
          reperage={() => document.getElementById('anciens-titre')}
          onConfirmer={() => void liberer(aLiberer)}
          onFermer={fermer}
        >
          {liberation.echec && <Alerte>L’action n’a pas abouti. Réessayez.</Alerte>}
        </BoiteDialogue>
      )}
    </section>
  );
}
