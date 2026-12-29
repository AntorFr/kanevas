import { Dices, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { appeler, ErreurApi } from '../../api';
import { Alerte, Bouton, Champ, Fenetre, useToasts } from '../../ui';

const NOM_MAX = 80;
const PLUS_MJ = 'Vous n’êtes plus MJ d’aucun univers : vous ne pouvez pas créer de système.';
const ECHEC = 'L’action n’a pas abouti. Réessayez.';

/** The creation window: a name, nothing else; the system is attached to no universe (B-sans-systeme-3). */
function FenetreCreerSysteme({ onFermer, onCree }: { onFermer: () => void; onCree: () => void }) {
  const { toast } = useToasts();
  const [nom, setNom] = useState('');
  const [refus, setRefus] = useState<string>();
  const [echec, setEchec] = useState<string>();
  const [enCours, setEnCours] = useState(false);
  const trop = nom.trim().length > NOM_MAX;

  async function creer(e: FormEvent) {
    e.preventDefault();
    if (enCours) return;
    setRefus(undefined);
    setEchec(undefined);
    if (nom.trim() === '') return setRefus('Le nom est obligatoire.');
    if (trop) return;
    setEnCours(true);
    try {
      const cree = await appeler<{ nom: string }>('POST', '/api/systemes', { nom });
      toast(`« ${cree.nom} » créé`);
      onCree();
    } catch (err) {
      setEnCours(false); // the input is kept
      if (err instanceof ErreurApi && err.statut === 409) setRefus('Un système porte déjà ce nom.');
      else setEchec(err instanceof ErreurApi && err.statut === 403 ? PLUS_MJ : ECHEC);
    }
  }

  // While the request runs the window stays: closing it would hide its outcome.
  const fermer = () => {
    if (!enCours) onFermer();
  };

  return (
    <Fenetre titre="Créer un système de jeu" icone={Dices} onFermer={fermer}>
      <form className="form-systeme" onSubmit={creer} noValidate>
        {echec && <Alerte>{echec}</Alerte>}
        <Champ
          etiquette="Nom du système"
          value={nom}
          erreur={trop ? `${NOM_MAX} caractères au plus.` : refus}
          autoComplete="off"
          aria-required="true"
          onChange={(e: { target: { value: string } }) => {
            setNom(e.target.value);
            setRefus(undefined);
          }}
        />
        <p className="note-systeme">
          Il ne sera rattaché à aucun univers : rattachez-le ensuite depuis les paramètres d’un univers. Ses MJ, qui en écrivent les
          éléments, sont nommés par l’administrateur.
        </p>
        <div className="actions-systeme">
          <Bouton disabled={enCours} onClick={fermer}>
            Annuler
          </Bouton>
          <Bouton type="submit" variante="principal" ecrit disabled={enCours}>
            {enCours ? 'Création…' : 'Créer le système'}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}

/** E-16 « Créer un système » and its window; the caller shows it to a GM of at least one universe only. */
export function CreerSysteme({ onCree }: { onCree: () => void }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Bouton variante="principal" icone={Plus} ecrit aria-haspopup="dialog" onClick={() => setOuverte(true)}>
        Créer un système
      </Bouton>
      {ouverte && (
        <FenetreCreerSysteme
          onFermer={() => setOuverte(false)}
          onCree={() => {
            setOuverte(false);
            onCree();
          }}
        />
      )}
    </>
  );
}
