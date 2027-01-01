import { useEffect, useRef, useState, type RefObject } from 'react';

import { useCoquille } from '../coquille/etat';
import { useSeance } from '../donnees/contexte';
import { RegieSuite, RegieSuiteFaite } from '../ui';
import { enchainer, useGestesRegie } from './gestes';
import { SECONDES_ENCHAINER, useMemoireRegie } from './memoire';
import { rangFait, suiteDe } from './modele';

/** The key of the panel that asks before a launch shows a surprise, in the registry of the shell. */
export const PANNEAU_ENCHAINER = 'regie-enchainer';

/**
 * Whether the centre already carries a full key (`principal`): one per screen, so « Enchaîner » then turns neutral. The parts
 * of the centre belong to other folders and to the tools of a game system: what they draw is read where it is, in the page.
 */
function useCentreALaSienne(): { ref: RefObject<HTMLSpanElement | null>; prise: boolean } {
  const ref = useRef<HTMLSpanElement>(null);
  const [prise, setPrise] = useState(false);
  useEffect(() => {
    const centre = ref.current?.closest('.ts-corps')?.querySelector('.ts-centre');
    if (!centre || typeof MutationObserver === 'undefined') return undefined;
    const voir = (): void => setPrise(centre.querySelector('.ts-touche.ts-principal') !== null);
    const veille = new MutationObserver(voir);
    veille.observe(centre, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    voir();
    return () => veille.disconnect();
  }, []);
  return { ref, prise };
}

/**
 * What comes next: the scene after the one in play, what going there brings, and « Enchaîner ». For a few seconds after it the
 * same block takes the launch back (the journal keeps the way back afterwards). Nothing after the last scene.
 */
export function BlocSuite() {
  const { acces, preparation, fil } = useSeance();
  const { ouvrir } = useCoquille();
  const g = useGestesRegie();
  const { enchainee, tenue } = useMemoireRegie(acces);
  const { ref, prise } = useCentreALaSienne();
  const faite = enchainee && enchainee.scene === fil.etat.scene ? preparation.scenes.find((s) => s.cle === enchainee.scene) : undefined;
  const suite = suiteDe(preparation, fil.etat);
  return (
    <>
      <span ref={ref} hidden />
      {faite ? (
        <RegieSuiteFaite
          rang={rangFait(preparation, faite.cle)} titre={faite.titre} secondes={SECONDES_ENCHAINER}
          onAnnuler={() => { const { entree } = enchainee!; tenue.oublierEnchainee(); void g.annuler(entree); }}
        />
      ) : suite && (
        <RegieSuite
          rang={suite.rang} titre={suite.scene.titre} details={suite.details} principale={!prise} raison={g.fermee ?? undefined}
          onEnchainer={() => {
            if (g.occupe) return;
            // A surprise nobody has seen: the question is asked over the centre, by the panel of the shell.
            if (suite.surprise) { tenue.demander(suite.scene.cle); ouvrir(PANNEAU_ENCHAINER); } else void enchainer(acces, suite.scene, 'tout');
          }}
        />
      )}
    </>
  );
}
