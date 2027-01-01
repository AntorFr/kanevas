// The entry of the tool `swn/seance` (`outils/registre.ts`): who manages the catalogues gets their page; anybody else gets the
// combat sheet the address names when the server lets them read it, and « Page introuvable » otherwise.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Chargement, ErreurChargement, PageIntrouvable } from '../../../../ui';
import type { PropsOutil } from '../../../types';
import { accesCataloguesHttp, statutDe, type AccesCatalogues, type VueCombat } from './acces';
import { PageCatalogues, VaisseauLu, lireTout, type LectureCatalogues } from './page';

type Etat = { k: 'cours' } | { k: 'erreur' } | { k: 'introuvable' } | { k: 'gestion'; lecture: LectureCatalogues } | { k: 'lu'; vue: VueCombat };

export async function ouvrir(acces: AccesCatalogues, q: URLSearchParams): Promise<Etat> {
  try {
    return { k: 'gestion', lecture: await lireTout(acces) };
  } catch (e) {
    if (statutDe(e) !== 404 && statutDe(e) !== 403) return { k: 'erreur' };
  }
  const cle = q.get('onglet') === 'vaisseaux' ? q.get('element') : null;
  try {
    const vue = cle === null ? null : await acces.lireCombat(cle);
    return vue ? { k: 'lu', vue } : { k: 'introuvable' };
  } catch { return { k: 'erreur' }; }
}

export default function Catalogues({ universId, suffixeMode = '' }: PropsOutil) {
  const acces = useMemo(() => accesCataloguesHttp(universId, suffixeMode), [universId, suffixeMode]);
  const [q] = useSearchParams();
  const [etat, setEtat] = useState<Etat>({ k: 'cours' });
  const [essai, setEssai] = useState(0);
  // Read once: the addresses of the page are its own business after that. Another ship for a player is another address, read again.
  const lue = etat.k === 'lu' || etat.k === 'introuvable' ? q.get('element') : null;
  useEffect(() => {
    let actif = true;
    void ouvrir(acces, q).then((e) => { if (actif) setEtat(e); });
    return () => { actif = false; };
  }, [acces, essai, lue]); // eslint-disable-line react-hooks/exhaustive-deps
  const relire = useCallback(async () => { const lecture = await lireTout(acces); setEtat({ k: 'gestion', lecture }); }, [acces]);

  switch (etat.k) {
    case 'cours': return <Chargement texte="Chargement des catalogues…" />;
    case 'erreur': return <ErreurChargement page texte="Impossible de charger les catalogues de la séance." onReessayer={() => { setEtat({ k: 'cours' }); setEssai((n) => n + 1); }} />;
    case 'introuvable': return <PageIntrouvable />;
    case 'lu': return <VaisseauLu vue={etat.vue} />;
    case 'gestion': return <PageCatalogues univers={universId} suffixe={suffixeMode} acces={acces} lecture={etat.lecture} relire={relire} />;
  }
}
