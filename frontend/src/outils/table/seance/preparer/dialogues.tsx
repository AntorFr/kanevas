import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import type { SeanceLue } from '../../../../../../src/outils/table/seance/portes';
import { Alerte, BoiteDialogue, Champ } from '../../../../ui';
import { cleDepuis } from './composition';
import { OUVERTURES } from './textes';

type Saisie = React.ChangeEvent<HTMLInputElement>;
type Choix = React.ChangeEvent<HTMLSelectElement>;

export interface EnteteSaisi { titre: string; serie: string; ouverture: SeanceLue['ouverture'] }

/** Creates a session, or changes the header of one: its title, its series, who may follow it. The key is set at the creation and never changes. */
export function DialogueSeance({ seance, prises, enCours, erreur, onEcrire, onFermer }: {
  seance?: SeanceLue; prises?: ReadonlySet<string>; enCours: boolean; erreur: string | null; onEcrire: (entete: EnteteSaisi, cle: string) => void; onFermer: () => void;
}) {
  const [titre, setTitre] = useState(seance?.titre ?? '');
  const [serie, setSerie] = useState(seance?.serie ?? '');
  const [ouverture, setOuverture] = useState<SeanceLue['ouverture']>(seance?.ouverture ?? 'personne');
  const [cleEcrite, setCleEcrite] = useState<string | null>(null);
  const cle = seance?.cle ?? cleEcrite ?? cleDepuis(titre, prises);
  const cleBonne = /^[a-z0-9][a-z0-9-]{0,63}$/.test(cle);
  return (
    <BoiteDialogue variante="principale" icone={seance ? Pencil : Plus} formulaire focusChamp titre={seance ? 'Modifier la séance' : 'Nouvelle séance'} texte={seance ? '' : 'Elle naît vide : on lui donne ensuite ses scénarios, ses scènes et ses participants.'}
      action={seance ? 'Enregistrer' : 'Créer la séance'} enCours={enCours} desactive={titre.trim() === '' || !cleBonne} onConfirmer={() => onEcrire({ titre: titre.trim(), serie: serie.trim(), ouverture }, cle)} onFermer={onFermer}>
      <div className="sp-dialogue">
        <Champ etiquette="Titre" value={titre} maxLength={200} onChange={(e: Saisie) => setTitre(e.target.value)} />
        <Champ etiquette="Série" facultatif value={serie} maxLength={200} onChange={(e: Saisie) => setSerie(e.target.value)} />
        <Champ etiquette="Qui la suit sur son écran" liste value={ouverture} onChange={(e: Choix) => setOuverture(e.target.value as SeanceLue['ouverture'])}>
          {OUVERTURES.map((o) => <option key={o.cle} value={o.cle}>{o.libelle}</option>)}
        </Champ>
        {!seance && <Champ etiquette="Clé, dans son adresse" value={cle} maxLength={64} erreur={cle !== '' && !cleBonne ? 'lettres minuscules, chiffres et tirets' : undefined} onChange={(e: Saisie) => setCleEcrite(e.target.value)} />}
        {erreur && <Alerte>{erreur}</Alerte>}
      </div>
    </BoiteDialogue>
  );
}
