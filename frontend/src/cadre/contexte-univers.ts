import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { adresseUnivers, refUniversDeLAdresse, universDeRef } from '../adresse-univers';
import { lire } from '../api';
import { useMoi, useUnivers, useVue } from '../cadre-contexte';
import { lignesMenu } from '../menu';
import { useEntreesOutils } from '../outils/entrees';
import { outilClient } from '../outils/registre';
import { ecranEnregistre } from '../registre';
import { useTheme } from '../theme';
import { useOuverture } from './OuvertureRapide';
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
 * Everything the frames of a universe read to draw the universe button, E-42 and E-44 and the tool's name: shared by the documents bar
 * and the surface's pill, so both say the same thing.
 */
export function useContexteUnivers(outil: string | undefined) {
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

  return { pathname, univers, recharger, moi, mode, bascule, theme, setTheme, ref, lu, refUnivers, idNum, role, modeMenu, blocs, suffixe, ligneOutil, recherche, ouvrirPalette, nom };
}
