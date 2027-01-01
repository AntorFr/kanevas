import { ChevronDown, ChevronsUpDown, KeyRound, LogOut, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';

import { deconnecter } from './api';
import { useMoi } from './cadre-contexte';
import { GROUPE_ADMIN, LIGNES_COMPTE, LOGO, LIGNES_HORS_UNIVERS, itemsFixesSysteme, itemsSysteme, itemsTypesSysteme, typesActifsSysteme, type Item } from './menu';
import { ecranEnregistre } from './registre';
import { sidDeLAdresse, useSysteme } from './systeme-contexte';
import { type ChoixTheme, useTheme } from './theme';
import { adresseUnivers, estFicheDeSysteme, itemCourant, refUniversDeLAdresse, universDeLAdresse, universDeRef } from './adresse-univers';
import { TELEPHONE, useMedia } from './cadre/media';
import { Avatar, Bouton, initialeUnivers, Menu, type EntreeMenu } from './ui';

export { adresseUnivers, itemCourant, refUniversDeLAdresse, universDeLAdresse, universDeRef };
export { estAdresseFiche } from './adresse-univers';


/** An outside line is current on its address; « Systèmes de jeu » also on a system's page (one level below), the others below it. */
function ligneCourante(i: Item, pathname: string, unNiveau = false): boolean {
  const chemin = i.chemin(0);
  if (matchPath({ path: chemin, end: true }, pathname)) return true;
  return unNiveau ? matchPath({ path: `${chemin}/:sid` }, pathname) !== null : chemin.length > 1 && pathname.startsWith(`${chemin}/`);
}

/** The seal of a universe: its initial on a quiet tile. */
export function Sceau({ nom, petit, chargement }: { nom: string; petit?: boolean; chargement?: boolean }) {
  return (
    <span className={`sceau${petit ? ' petit' : ''}${chargement ? ' charge' : ''}`} aria-hidden="true">
      {chargement ? '' : initialeUnivers(nom) || '·'}
    </span>
  );
}

const THEMES: { choix: ChoixTheme; libelle: string; icone: typeof Sun }[] = [
  { choix: 'clair', libelle: 'Clair', icone: Sun },
  { choix: 'sombre', libelle: 'Sombre', icone: Moon },
  { choix: 'systeme', libelle: 'Système', icone: Monitor },
];

/** The account, at the right of the top bar outside a universe: an avatar and the identifier (the initial alone below 760 px), opening the menu with the theme and « Se déconnecter ». */
export function Compte() {
  const telephone = useMedia(TELEPHONE);
  const moi = useMoi();
  const [theme, setTheme] = useTheme();
  const navigate = useNavigate();
  const nom = moi.etat === 'ok' ? moi.valeur.nom : undefined;
  const entrees: EntreeMenu[] = [
    ...(nom
      ? [
          {
            contenu: (
              <div className="qui">
                <Avatar nom={nom} />
                <span>
                  <b className="tronque" title={nom}>
                    {nom}
                  </b>
                  <small>Votre nom affiché</small>
                </span>
              </div>
            ),
          } as EntreeMenu,
          { separateur: true } as EntreeMenu,
        ]
      : []),
    {
      groupe: 'Thème',
      options: THEMES.map((t) => ({ libelle: t.libelle, icone: t.icone, actif: theme === t.choix, onChoisir: () => setTheme(t.choix) })),
    },
    { separateur: true },
    { libelle: 'Mon compte', icone: UserRound, onChoisir: () => navigate(LIGNES_COMPTE.find((l) => l.cle === 'compte')!.chemin(0)) },
    { libelle: 'Mes jetons d’API', icone: KeyRound, onChoisir: () => navigate(LIGNES_COMPTE[0]!.chemin(0)) },
    {
      libelle: 'Se déconnecter',
      icone: LogOut,
      onChoisir: deconnecter,
    },
  ];
  return (
    <div className="compte-haut">
      <Menu
        etiquette="Compte"
        ouvre="bas"
        aligne="fin"
        nomDeclencheur={telephone ? `Compte ${nom ?? ''}`.trim() : undefined}
        entrees={entrees}
        declencheur={
          <>
            <Avatar nom={nom ?? '?'} />
            <span className="ident tronque" title={nom}>
              {moi.etat === 'chargement' ? '…' : (nom ?? 'Compte')}
            </span>
            <ChevronsUpDown size={14} strokeWidth={1.75} aria-hidden="true" />
          </>
        }
      />
    </div>
  );
}

/**
 * The groups of a system's bar (E-15, AD-espace-systeme-1), under the outside links: the types activated for the
 * system (the group « Éléments »), then « Système de jeu ». Both read the shared system once; an entry
 * shows only when its screen is registered and the account's role carries it. Every entry keeps `?mode=joueur`.
 */
function GroupesSysteme({ sid, pathname, search }: { sid: string; pathname: string; search: string }) {
  const { etat, systeme, recharger, typeCourant } = useSysteme();
  const moi = useMoi();
  const admin = moi.etat === 'ok' && moi.valeur.groups.includes(GROUPE_ADMIN);
  const modeJoueur = new URLSearchParams(search).get('mode') === 'joueur';
  const suffixe = modeJoueur ? '?mode=joueur' : '';
  const lien = (i: Item) => (
    <Link key={i.libelle} to={i.chemin(sid) + suffixe} className="item" aria-current={itemCourant(i, sid, pathname) || (i.typeCle !== undefined && i.typeCle === typeCourant && estFicheDeSysteme(pathname, sid)) ? 'page' : undefined}>
      <i.icone size={16} strokeWidth={1.75} aria-hidden="true" />
      {i.libelle}
    </Link>
  );
  const enregistre = (i: Item) => ecranEnregistre(i.chemin(sid), undefined);
  // The top group of fixed entries (« Sons », later) is empty: nothing is drawn for it.
  if (etat === 'introuvable') return null;
  if (etat === 'chargement' || etat === 'erreur' || !systeme) {
    // The role is not known: no « Système de jeu ».
    return (
      <div className="groupe">
        <div className="groupe-titre">Éléments</div>
        {etat === 'chargement' ? (
          <div role="status" aria-label="Chargement des types">
            {[62, 48, 56].map((l) => (
              <span key={l} className="item item-squelette" aria-hidden="true">
                <span className="squelette" style={{ width: `${l}%` }} />
              </span>
            ))}
          </div>
        ) : (
          <div className="lore-etat">
            <p role="alert">Impossible de charger les types.</p>
            <Bouton petit onClick={recharger}>
              Réessayer
            </Bouton>
          </div>
        )}
      </div>
    );
  }
  const types = itemsTypesSysteme(systeme);
  const typesVisibles = (types ?? []).filter(enregistre);
  const aucunType = types !== null && typesActifsSysteme(systeme).length === 0;
  const entrees = itemsSysteme(systeme, admin, modeJoueur).filter(enregistre);
  const fixes = itemsFixesSysteme(systeme, admin, modeJoueur).filter(enregistre);
  return (
    <>
      {fixes.length > 0 && <div className="groupe groupe-fixe">{fixes.map(lien)}</div>}
      {types !== null && (aucunType || typesVisibles.length > 0) && (
        <div className="groupe">
          <div className="groupe-titre">Éléments</div>
          {aucunType && (
            <div className="lore-etat">
              <p>Aucun type de fiche activé.</p>
            </div>
          )}
          {typesVisibles.map(lien)}
        </div>
      )}
      {entrees.length > 0 && (
        <div className="groupe">
          <div className="groupe-titre">Système de jeu</div>
          {entrees.map(lien)}
        </div>
      )}
    </>
  );
}

/** The bar outside a universe: « Mes univers », « Systèmes de jeu », the instance's lines, a system's groups (the account is in the top bar; a universe has the top bar and its menu instead). */
function Contenu() {
  const { pathname, search } = useLocation();
  const moi = useMoi();
  const sid = sidDeLAdresse(pathname);
  const systemeLu = useSysteme();
  const groupes = moi.etat === 'ok' ? moi.valeur.groups : [];
  const visible = (i: Item, chemin: string) => ecranEnregistre(chemin, undefined) && (!i.groupe || groupes.includes(i.groupe));
  const [accueil, systemes, ...autres] = LIGNES_HORS_UNIVERS;
  const horsUnivers = autres.filter((i) => visible(i, i.chemin(0)) && (!i.mjQuelquePart || (moi.etat === 'ok' && moi.valeur.mjQuelquePart === true)));

  // True while the nav has more entries below the visible part (drawer on a short phone): shows a « more below » cue.
  const nav = useRef<HTMLElement>(null);
  const [plus, setPlus] = useState(false);
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const mesurer = () => setPlus(el.scrollHeight - el.clientHeight - el.scrollTop > 24);
    mesurer();
    el.addEventListener('scroll', mesurer, { passive: true });
    window.addEventListener('resize', mesurer);
    const obs = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mesurer);
    obs?.observe(el);
    return () => {
      el.removeEventListener('scroll', mesurer);
      window.removeEventListener('resize', mesurer);
      obs?.disconnect();
    };
  }, [sid, systemeLu.etat]);

  return (
    <>
      <Link to={accueil!.chemin(0)} className="marque" aria-label="Kanevas — Mes univers">
        <img src={LOGO} className="logo" alt="" width={30} height={30} />
        <span className="nom-marque">Kanevas</span>
      </Link>
      <nav aria-label="Navigation principale" ref={nav} data-plus={plus ? 'oui' : undefined}>
        <div className="groupe">
          {[accueil!, systemes!].map((i) => (
            <Link key={i.cle} to={i.chemin(0)} className="item" aria-current={ligneCourante(i, pathname, i === systemes) ? 'page' : undefined}>
              <i.icone size={16} strokeWidth={1.75} aria-hidden="true" />
              {i.libelle}
            </Link>
          ))}
        </div>
        {horsUnivers.map((i) => {
          const exact = pathname === i.chemin(0);
          const dessous = pathname.startsWith(`${i.chemin(0)}/`);
          // The parent stays marked on the page of its sub-item (« true »: on the path, « page »: the page itself).
          const surSousItem = horsUnivers.some((a) => a !== i && a.sous && a.chemin(0) === pathname);
          const courant = exact || (dessous && !surSousItem) ? 'page' : dessous ? 'true' : undefined;
          return (
            <Link key={i.cle} to={i.chemin(0)} className={`item${i.sous ? ' sous' : ''}`} aria-current={courant}>
              <i.icone size={16} strokeWidth={1.75} aria-hidden="true" />
              {i.libelle}
            </Link>
          );
        })}
        {sid !== null && <GroupesSysteme sid={sid} pathname={pathname} search={search} />}
        <span className="plus-bas" aria-hidden="true">
          <ChevronDown size={14} strokeWidth={2} />
        </span>
      </nav>
    </>
  );
}

/**
 * Fixed bar on wide screens; below 760 px a drawer over the page with a veil behind, opened from the
 * top bar's « Menu ». Escape, the veil or an entry close it; the focus goes in, then back to « Menu ».
 */
export function Barre({ tiroir, fermer }: { tiroir: boolean; fermer: (rendreFocus: boolean) => void }) {
  const barre = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => fermer(false), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!tiroir) return;
    barre.current?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermer(true);
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [tiroir]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div id="barre" className={`colonne-barre${tiroir ? ' ouverte' : ''}`}>
        <aside ref={barre} className="barre" aria-label="Barre latérale" tabIndex={-1}>
          <Contenu />
        </aside>
      </div>
      <div className={`voile-tiroir${tiroir ? ' ouvert' : ''}`} onClick={() => fermer(true)} aria-hidden="true" />
    </>
  );
}
