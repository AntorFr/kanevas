import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

import { deconnecter } from '../api';
import { useVue } from '../cadre-contexte';
import { BoutonIcone } from '../ui';
import { MenuUnivers } from './MenuUnivers';
import { MontageOuverture } from './OuvertureRapide';
import { useContexteUnivers } from './contexte-univers';

/**
 * The pill of the surface frame (docs/charte.md, « Components of `kanevas-navigation-univers-surfaces` »): the universe button (E-42, the
 * documents bar's own), « / », the tool's name, « · » and the title of what is open, then the search button (E-44). Below 760 px only the
 * seal, the tool and the search remain (CSS). `Pastille` of `ui/` is a status badge and is not used here.
 */
export function PastilleCadre({ outil }: { outil: string | undefined }) {
  const u = useContexteUnivers(outil);
  const { titre } = useVue();
  const { univers, recharger, moi, theme, setTheme, lu, refUnivers, idNum, role, blocs, suffixe, ligneOutil, recherche, ouvrirPalette, nom, mode } = u;
  const titreRef = useRef<HTMLSpanElement>(null);
  const [coupe, setCoupe] = useState(false);
  const [cache, setCache] = useState(false);
  // The title gives way first: hidden as soon as the budget cuts its box by more than a fifth of its natural width (220 px at most); a slight cut only shortens it with « … » (docs/ecrans.md, « The width budget »); its tooltip exists only when it is cut.
  // It is not focusable: it says nothing its tooltip does not.
  useEffect(() => {
    const el = titreRef.current;
    if (!el) return;
    const mesurer = () => {
      setCoupe(el.scrollWidth > el.clientWidth);
      setCache(el.clientWidth < Math.min(el.scrollWidth, 220) * 0.82);
    };
    mesurer();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, [titre, ligneOutil?.cle]);
  const chargement = nom === undefined && univers.etat === 'chargement';

  return (
    <div className="pastille-cadre" data-chargement={chargement || undefined}>
      <MenuUnivers
        nom={nom}
        role={role}
        universId={lu?.id}
        refUnivers={refUnivers}
        blocs={blocs}
        courant={outil}
        suffixeMode={suffixe}
        univers={univers}
        rechargerUnivers={recharger}
        moi={moi}
        theme={theme}
        setTheme={setTheme}
        deconnecter={deconnecter}
      />
      {/* E-44 is drawn over the whole window: it leaves the frame's stacking context, under the same React tree. */}
      {typeof document !== 'undefined' &&
        createPortal(<MontageOuverture universId={idNum ?? refUnivers} refUnivers={refUnivers} blocs={blocs} joueur={mode === 'joueur' && role === 'mj'} />, document.body)}
      {ligneOutil && (
        <>
          <span className="sep" aria-hidden="true">/</span>
          <Link to={ligneOutil.chemin(refUnivers) + (ligneOutil.garderMode ? suffixe : '')} className="nom-outil" title={ligneOutil.libelle}>
            <ligneOutil.icone size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="tronque">{ligneOutil.libelle}</span>
          </Link>
          {titre && (
            <>
              <span className={`sep${cache ? ' cache' : ''}`} aria-hidden="true">·</span>
              <span ref={titreRef} className={`titre-cadre tronque${cache ? ' cache' : ''}`} title={coupe ? titre : undefined} aria-hidden={cache || undefined}>{titre}</span>
            </>
          )}
        </>
      )}
      {recherche && <BoutonIcone etiquette="Rechercher" icone={Search} aria-haspopup="dialog" onClick={ouvrirPalette} />}
    </div>
  );
}
