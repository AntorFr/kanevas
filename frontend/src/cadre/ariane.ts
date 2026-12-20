import { matchPath } from 'react-router-dom';

import { refUniversDeLAdresse } from '../adresse-univers';
import type { AncetreAriane } from '../cadre-contexte';
import { LIGNES_UNIVERS, lignesArbre, type Item } from '../menu';

/** The lines a crumb can name besides the types: the fixed lines of the tree, then those of the universe (the knowledge base's own line is the overview's address). */
const LIGNES_ARIANE: Item[] = [...lignesArbre([]), ...LIGNES_UNIVERS.filter((l) => l.bloc === 'barre' || l.bloc === 'univers' || l.cle === 'cartes')];

export interface Maillon {
  libelle: string;
  vers?: string;
  /** Sits before the text on a phone, where the label of a middle crumb is dropped. */
  icone?: 'bibliotheque' | 'item' | 'systemes' | 'systemes-court';
  sceau?: boolean;
  /** Dropped on a phone with its separator (the first crumb of a page of a system). */
  long?: boolean;
  /** The « … » crumb: the ancestors it hides, in a menu (AD-115). */
  autres?: AncetreAriane[];
}

/** More ancestors than this fold: the first, « … », the last two. */
const ANCETRES_VISIBLES = 3;

/** The crumbs of the readable ancestors of a sheet, folded past three. */
function maillonsAncetres(racine: string, ancetres: AncetreAriane[], telephone: boolean, bascule = false): Maillon[] {
  const lien = (a: AncetreAriane): Maillon => ({ libelle: a.titre, vers: `${racine}/fiche/${a.id}` });
  // On a phone, two readable ancestors or more all go in the « … » menu; a single one is ellipsed.
  // The MJ / Player switch takes the width of the trail there: even one ancestor then folds, so the current title stays whole.
  if (telephone && (ancetres.length >= 2 || (bascule && ancetres.length >= 1))) return [{ libelle: '…', autres: ancetres }];
  if (ancetres.length <= ANCETRES_VISIBLES) return ancetres.map(lien);
  return [lien(ancetres[0]!), { libelle: '…', autres: ancetres.slice(1, -2) }, ...ancetres.slice(-2).map(lien)];
}

/**
 * The crumbs of an address (pure, tested): the universe, then the section of the sidebar that
 * answers, then the last crumb it gave (a sheet's title). Outside a universe: « Mes univers »,
 * then « Créer un univers ».
 */
export function maillons(pathname: string, nomUnivers: string | undefined, titre: string | undefined, dedans: boolean, section?: string, lore: Item[] = [], ancetres: AncetreAriane[] = [], telephone = false, bascule = false, adresse?: string | number, systeme?: { nom?: string; page: string }, admin = false): Maillon[] {
  if (!dedans) {
    // E-5: the instance screen, not a universe's; its crumb says where it sits in the bar.
    // Only the instance admin's crumb names the library: anyone else reads the trail of an unknown address.
    if (admin && pathname === '/administration/bibliotheque') return [{ libelle: 'Instance', long: true }, { libelle: 'Administration', vers: '/administration' }, { libelle: 'Bibliothèque agentique' }];
    if (pathname === '/administration' || pathname.startsWith('/administration/')) {
      return [{ libelle: 'Instance' }, { libelle: 'Administration' }];
    }
    // E-33: the global sound library and, below it, one sound.
    if (pathname === '/sons') return [{ libelle: 'Sonothèque' }];
    if (matchPath('/sons/:cle', pathname)) return titre ? [{ libelle: 'Sonothèque', vers: '/sons' }, { libelle: titre }] : [{ libelle: 'Sonothèque', vers: '/sons' }];
    if (pathname === '/systemes') return [{ libelle: 'Systèmes de jeu', icone: 'systemes' }];
    // E-9 of a system's space: « <system> › <element> », the system's crumb leading back to its page.
    const espace = matchPath('/systemes/:sid/fiches/:fid', pathname);
    if (espace) {
      const liste: Maillon[] = [{ libelle: section ?? 'Système', vers: `/systemes/${espace.params.sid}`, icone: 'systemes-court' }];
      if (titre) liste.push({ libelle: titre });
      return liste;
    }
    // A page of a system's bar: « Systèmes de jeu › <system> › <page> », the system's crumb leading back to the landing.
    const page = matchPath('/systemes/:sid/:page/*', pathname);
    if (page && systeme && ['parametres', 'membres', 'types', 'acces-api', 'sons'].includes(page.params.page!)) {
      return [
        { libelle: 'Systèmes de jeu', vers: '/systemes', icone: 'systemes', long: true },
        { libelle: systeme.nom ?? titre ?? '…', vers: `/systemes/${page.params.sid}`, icone: 'systemes-court' },
        { libelle: systeme.page },
      ];
    }
    if (matchPath('/systemes/:sid', pathname)) {
      const liste: Maillon[] = [{ libelle: 'Systèmes de jeu', vers: '/systemes', icone: 'systemes', long: true }];
      if (titre) liste.push({ libelle: titre, icone: 'systemes-court' });
      return liste;
    }
    if (matchPath('/univers/nouveau', pathname)) return [{ libelle: 'Mes univers', vers: '/', icone: 'bibliotheque' }, { libelle: 'Créer un univers' }];
    return pathname === '/' ? [{ libelle: 'Mes univers', icone: 'bibliotheque' }] : [{ libelle: 'Mes univers', vers: '/', icone: 'bibliotheque' }];
  }
  // The links carry the universe's key when the caller knows it (`adresse`), else the reference of the address.
  const id = refUniversDeLAdresse(pathname) ?? matchPath('/univers/:id', pathname)?.params.id;
  const refAdresse = String(id);
  const racine = `/univers/${adresse ?? id}`;
  const ici = `/univers/${refAdresse}`;
  // The address as it would read with the universe's key: crumbs are compared to it.
  const chemin = pathname === ici || pathname.startsWith(`${ici}/`) ? racine + pathname.slice(ici.length) : pathname;
  const liste: Maillon[] = [{ libelle: nomUnivers ?? 'Univers', vers: racine, sceau: true }];
  // The overview is the universe's own address: its item is a crumb only on that address itself
  // (« univers › Vue d'ensemble »); on any other page the universe crumb already stands for it.
  const surRacine = pathname === ici || pathname === `${ici}/`;
  const item = [...LIGNES_ARIANE, ...lore].filter((i) => (i.chemin(refAdresse) === ici ? surRacine && section === undefined : true))
    .filter((i) => section === undefined || i.libelle === section)
    .filter((i) => section !== undefined || i.chemin(refAdresse) === ici || pathname === i.chemin(refAdresse) || pathname.startsWith(`${i.chemin(refAdresse)}/`))
    .sort((a, b) => b.chemin(refAdresse).length - a.chemin(refAdresse).length)[0];
  if (item) liste.push({ libelle: item.libelle, vers: item.chemin(adresse ?? refAdresse), icone: 'item' });
  if (titre) liste.push(...maillonsAncetres(racine, ancetres, telephone, bascule), { libelle: titre });
  // The last crumb is the page you are on: it is not a link.
  const dernier = liste[liste.length - 1]!;
  liste[liste.length - 1] = { ...dernier, vers: titre || chemin === dernier.vers || (surRacine && dernier.vers === racine) || chemin === dernier.vers ? undefined : dernier.vers };
  return liste;
}

/** The label of the page of a system's bar the address names, `undefined` elsewhere (a type shows its plural once the system is read). */
export function pageDeSysteme(pathname: string, systeme?: { mots: { type: string; pluriel: string }[] }): string | undefined {
  const m = matchPath('/systemes/:sid/:page/*', pathname);
  if (!m) return undefined;
  if (m.params.page === 'parametres') return 'Paramètres';
  if (m.params.page === 'membres') return 'Membres';
  if (m.params.page === 'acces-api') return 'Accès par API';
  if (m.params.page === 'sons') return 'Sons';
  if (m.params.page !== 'types') return undefined;
  const type = matchPath('/systemes/:sid/types/:type', pathname)?.params.type;
  return type === undefined ? undefined : (systeme?.mots.find((x) => x.type === type)?.pluriel ?? '…');
}
