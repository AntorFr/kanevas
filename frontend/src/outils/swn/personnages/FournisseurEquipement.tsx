import { useEffect, useState, type ReactNode } from 'react';

import type { Catalogue } from '../../../../../src/outils/swn/personnages/types';
import { lire } from '../../../api';
import type { Niveau } from './action-niveau';
import { ContexteEnEquipement } from './en-equipement';
import { Equipement, type LectureCatalogue } from './equipement';
import { texteErreur } from './format';
import type { VuePersonnage } from './types';

/**
 * The catalogue the offers are made on (AD-personnages-equiper-2): read when the tab is first shown, once per page, and again
 * when the view says another version. A read again keeps the previous one shown until its answer.
 */
function useCatalogue(universId: number, suffixe: string, version: string, voulu: boolean): { lecture: LectureCatalogue; relire: () => void } {
  const [lecture, setLecture] = useState<LectureCatalogue>({ k: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [demande, setDemande] = useState(voulu);
  if (voulu && !demande) setDemande(true);

  useEffect(() => {
    if (!demande) return;
    let actif = true;
    setLecture((l) => (l.k === 'ok' ? l : { k: 'chargement' }));
    lire<Catalogue>(`/api/univers/${universId}/outils/swn/personnages/catalogue${suffixe}`).then(
      (catalogue) => actif && setLecture({ k: 'ok', catalogue }),
      (e: unknown) => actif && setLecture({ k: 'erreur', texte: texteErreur(e, 'Impossible de charger le catalogue.') }),
    );
    return () => {
      actif = false;
    };
  }, [universId, suffixe, version, demande, essai]);

  return { lecture, relire: () => { setLecture({ k: 'chargement' }); setEssai((n) => n + 1); } };
}

/** Gives the « Équipement » tab its gestures when `actif`: one who may equip, on that tab. */
export function FournisseurEquipement({ universId, suffixe, vue, n, actif, children }: {
  universId: number; suffixe: string; vue: VuePersonnage; n: Niveau; actif: boolean; children: ReactNode;
}) {
  const catalogue = useCatalogue(universId, suffixe, vue.version_catalogue, actif);
  return (
    <ContexteEnEquipement.Provider value={actif ? <Equipement vue={vue} n={n} lecture={catalogue.lecture} onRelire={catalogue.relire} /> : null}>
      {children}
    </ContexteEnEquipement.Provider>
  );
}
