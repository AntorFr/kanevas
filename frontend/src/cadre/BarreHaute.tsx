import { PanelLeft, Search } from 'lucide-react';
import { useEffect, useState, type Ref } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { adresseUnivers, refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { deconnecter, lire } from '../api';
import { useMoi, useUnivers, useVue } from '../cadre-contexte';
import { lignesMenu } from '../menu';
import { useEntreesOutils } from '../outils/entrees';
import { outilClient } from '../outils/registre';
import { ecranEnregistre } from '../registre';
import { useTheme } from '../theme';
import { Touche } from '../ui/touche';
import { Ariane } from './Ariane';
import { BasculeMode } from './BasculeMode';
import { MenuUnivers } from './MenuUnivers';
import { MontageOuverture, useOuverture } from './OuvertureRapide';
import { adresseRecherche } from './raccourci';

/** The universe the address names, read on its own (`GET /api/univers/:ref`); asked only when `ref` is given, none on an error or while loading. */
function useUniversCourant(ref: string | null): { role: 'mj' | 'joueur' } | undefined {
  const [lu, setLu] = useState<{ ref: string; role: 'mj' | 'joueur' } | null>(null);
  useEffect(() => {
    if (ref === null) return;
    let actif = true;
    lire<{ role: 'mj' | 'joueur' }>(`/api/univers/${encodeURIComponent(ref)}`).then(
      (u) => actif && setLu({ ref, role: u.role }),
      () => actif && setLu(null),
    );
    return () => {
      actif = false;
    };
  }, [ref]);
  return ref !== null && lu?.ref === ref ? lu : undefined;
}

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
  const { pathname } = useLocation();
  const { univers, recharger } = useUnivers();
  const moi = useMoi();
  const { mode, bascule } = useVue();
  const [theme, setTheme] = useTheme();
  const ref = refUniversDeLAdresse(pathname);
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  const courant = useUniversCourant(univers.etat === 'erreur' ? ref : null);
  const refUnivers: number | string = lu ? adresseUnivers(lu) : (ref ?? '');
  const idNum = lu?.id ?? (ref !== null && /^\d+$/.test(ref) ? Number(ref) : null);
  // The list of the account's universes failed: the current universe's own read still gives the role (E-42, « le reste du menu marche »).
  const role = lu?.role ?? courant?.role;
  // A GM in Player mode asks as a player: the menu shows what a player sees.
  const modeMenu = role === 'mj' && mode === 'joueur' ? 'joueur' : 'mj';
  const entrees = useEntreesOutils(idNum, modeMenu);
  const groupes = moi.etat === 'ok' ? moi.valeur.groups : [];
  const blocs = lignesMenu({ ref: refUnivers, role, mode: modeMenu, groupes, mjQuelquePart: moi.etat === 'ok' && moi.valeur.mjQuelquePart === true, entrees, enregistre: (u) => ecranEnregistre(u), client: outilClient });
  const suffixe = modeMenu === 'joueur' ? '?mode=joueur' : '';
  const ligneOutil = outil === undefined ? undefined : [...blocs.gauche, ...blocs.droite].flatMap((b) => b.lignes).find((l) => l.cle === outil);
  const recherche = adresseRecherche(refUnivers, mode);
  const { ouvrirPalette } = useOuverture();
  const nom = lu?.nom; // the name stays unknown when the list failed (E-42)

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
