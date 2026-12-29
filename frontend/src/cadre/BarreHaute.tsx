import { PanelLeft, Search } from 'lucide-react';
import { type Ref } from 'react';
import { Link } from 'react-router-dom';

import { deconnecter } from '../api';
import { Touche } from '../ui/touche';
import { Ariane } from './Ariane';
import { BasculeMode } from './BasculeMode';
import { MenuUnivers } from './MenuUnivers';
import { MontageOuverture } from './OuvertureRapide';
import { RetourSurface } from './RetourSurface';
import { useContexteUnivers } from './contexte-univers';

/**
 * The top bar of the documents frame (E-9 and its kin, docs/ecrans.md « The documents frame »): the tree button (phone, tree screens),
 * the universe button and its menu, the tool's name, the breadcrumb, « Rechercher », the Mode toggle, then the slot of the assistant's button.
 */
export function BarreHaute({ outil, arbre, arbreOuvert, onArbre, boutonArbre }: {
  /** Key of the menu line the screen declares. */
  outil: string | undefined;
  arbre: boolean;
  arbreOuvert: boolean;
  onArbre: () => void;
  boutonArbre: Ref<HTMLButtonElement>;
}) {
  const u = useContexteUnivers(outil);
  const { univers, recharger, moi, mode, bascule, theme, setTheme, lu, refUnivers, idNum, role, modeMenu, blocs, suffixe, ligneOutil, recherche, ouvrirPalette, nom } = u;

  return (
    <header className="haute haute-doc">
      {arbre && (
        <button
          type="button"
          ref={boutonArbre}
          className="bouton-icone bouton-arbre"
          aria-label="Arbre de la base de connaissance"
          aria-expanded={arbreOuvert}
          aria-controls="arbre"
          onClick={onArbre}
        >
          <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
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
      <MontageOuverture universId={idNum ?? refUnivers} refUnivers={refUnivers} blocs={blocs} joueur={modeMenu === 'joueur'} />
      {ligneOutil && (
        <>
          <span className="sep-outil" aria-hidden="true">/</span>
          <Link to={ligneOutil.chemin(refUnivers) + (ligneOutil.garderMode ? suffixe : '')} className="nom-outil" title={ligneOutil.libelle}>
            <ligneOutil.icone size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="tronque">{ligneOutil.libelle}</span>
          </Link>
        </>
      )}
      <Ariane outil={ligneOutil?.libelle} />
      <span className="espaceur-haute" aria-hidden="true" />
      <RetourSurface />
      {recherche && (
        <button type="button" className="bouton neutre recherche-haute" aria-label="Rechercher" title="Rechercher" aria-haspopup="dialog" onClick={ouvrirPalette}>
          <Search size={14} strokeWidth={1.75} aria-hidden="true" />
          <span className="lib-recherche">Rechercher</span>
          <span aria-hidden="true"><Touche>/</Touche></span>
        </button>
      )}
      {bascule && <BasculeMode />}
      <span id="assistant-bouton" className="emplacement-assistant" />
    </header>
  );
}
