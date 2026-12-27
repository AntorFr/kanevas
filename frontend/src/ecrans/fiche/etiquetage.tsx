import { Tags } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../../api';
import { Bouton, ChampPastilles, Fenetre, useToasts } from '../../ui';
import type { FicheVue } from './types';

export const MAX_ALIAS = 20;
export const MAX_ETIQUETTES = 20;
export const LONGUEUR_ALIAS = 120;
export const LONGUEUR_ETIQUETTE = 40;
const ECHEC = 'L’action n’a pas abouti. Réessayez.';

/** The refusal codes of `PUT …/etiquetage` (AD-118), in the words of the interface. */
export function messageRefus(code: string | undefined): string | undefined {
  switch (code) {
    case 'alias_trop_nombreux':
      return `Erreur : ${MAX_ALIAS} alias au plus.`;
    case 'etiquettes_trop_nombreuses':
      return `Erreur : ${MAX_ETIQUETTES} étiquettes au plus.`;
    case 'alias_trop_long':
      return `Erreur : ${LONGUEUR_ALIAS} caractères au plus.`;
    case 'etiquette_trop_longue':
      return `Erreur : ${LONGUEUR_ETIQUETTE} caractères au plus.`;
    default:
      return undefined;
  }
}

/** E-9 « Alias et étiquettes… »: both lists replaced at once (AD-118), GM outside player mode. */
export function BoiteEtiquetage({
  universId,
  fiche,
  onFermer,
  rafraichir,
  onDroitPerdu,
}: {
  universId: string;
  fiche: FicheVue;
  onFermer: () => void;
  rafraichir: () => Promise<void>;
  onDroitPerdu: () => void;
}) {
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const [alias, setAlias] = useState<string[]>(fiche.alias ?? []);
  const [etiquettes, setEtiquettes] = useState<string[]>(fiche.etiquettes ?? []);
  const [propositions, setPropositions] = useState<string[]>([]);
  const [refus, setRefus] = useState<string>();
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    let actif = true;
    lire<{ nom: string }[]>(`/api/univers/${universId}/etiquettes`).then(
      (l) => actif && setPropositions(l.map((e) => e.nom)),
      () => undefined,
    );
    return () => {
      actif = false;
    };
  }, [universId]);

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (enCours || perdue) return;
    setRefus(undefined);
    setEnCours(true);
    try {
      await appeler('PUT', `/api/univers/${universId}/fiches/${fiche.id}/etiquetage`, { alias, etiquettes });
      await rafraichir();
      toast('Alias et étiquettes enregistrés.');
      onFermer();
    } catch (err) {
      setEnCours(false);
      if (err instanceof ErreurApi && err.statut === 403) {
        onFermer();
        onDroitPerdu();
      } else {
        setRefus((err instanceof ErreurApi && err.statut === 400 ? messageRefus(err.code) : undefined) ?? ECHEC);
      }
    }
  }

  return (
    <Fenetre titre={`Alias et étiquettes de « ${fiche.titre} »`} onFermer={onFermer} icone={Tags}>
      <form className="boite-etiquetage" onSubmit={enregistrer} noValidate>
        {refus && (
          <div className="echec" role="alert">
            {refus}
          </div>
        )}
        <ChampPastilles
          etiquette="Alias"
          valeurs={alias}
          onChange={setAlias}
          max={MAX_ALIAS}
          longueurMax={LONGUEUR_ALIAS}
          quoi="alias"
          autoFocus
        />
        <ChampPastilles
          etiquette="Étiquettes"
          valeurs={etiquettes}
          onChange={setEtiquettes}
          max={MAX_ETIQUETTES}
          longueurMax={LONGUEUR_ETIQUETTE}
          quoi="étiquettes"
          propositions={propositions}
        />
        <div className="actions">
          <Bouton type="submit" variante="principal" ecrit enCours={enCours} disabled={perdue}>
            Enregistrer
          </Bouton>
          <Bouton onClick={onFermer}>Annuler</Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
