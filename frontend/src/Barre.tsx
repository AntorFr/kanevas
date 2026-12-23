import { Check, ChevronDown, ChevronsUpDown, Dices, KeyRound, Library, LogOut, Monitor, Moon, Music, Sun, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';

import { appeler } from './api';
import { useMoi, useUnivers, useVue } from './cadre-contexte';
import { GROUPE_ADMIN, ITEMS_UNIVERS, itemsFixesSysteme, itemsLore, itemsSysteme, itemsTypesSysteme, typesActifsSysteme, type Item } from './items';
import { useEntreesOutils } from './outils/entrees';
import { outilClient } from './outils/registre';
import { ecranEnregistre } from './registre';
import { sidDeLAdresse, useSysteme } from './systeme-contexte';
import { type ChoixTheme, useTheme } from './theme';
import { typesActifs, useTypes } from './types-contexte';
import { adresseUnivers, refUniversDeLAdresse, universDeLAdresse, universDeRef } from './adresse-univers';
import { Avatar, Bouton, initialeUnivers, Menu, PastilleRole, type EntreeMenu } from './ui';

export { adresseUnivers, refUniversDeLAdresse, universDeLAdresse, universDeRef };

/**
 * An item is current on its own address and below it; a sheet's address is under no item, so the
 * sheet names its type (`section`, the label of the item it hangs under) and that item is current.
 */
export function itemCourant(item: Item, id: number | string, pathname: string, section?: string, slugs: string[] = []): boolean {
  if (section !== undefined && estAdresseFiche(pathname, id, slugs)) return item.libelle === section;
  const chemin = item.chemin(id);
  return pathname === chemin || (chemin !== `/univers/${id}` && pathname.startsWith(`${chemin}/`));
}

/** A sheet's address: `/fiche/<id or key>`, or `/<type>/<name>` (the type word, not the plural slug) for a key `type:name` whose type is registered (B-101). */
export function estAdresseFiche(pathname: string, id: number | string, slugs: string[] = []): boolean {
  if (pathname.startsWith(`/univers/${id}/fiche/`)) return true;
  const m = matchPath({ path: '/univers/:u/:a/:b' }, pathname);
  return m !== null && m.params.u === String(id) && slugs.includes(m.params.a!);
}

/** The seal of a universe: its initial on a quiet tile. */
export function Sceau({ nom, petit }: { nom: string; petit?: boolean }) {
  return (
    <span className={`sceau${petit ? ' petit' : ''}`} aria-hidden="true">
      {initialeUnivers(nom) || '·'}
    </span>
  );
}

function Selecteur({ courant, onChoix }: { courant: string; onChoix: () => void }) {
  const { univers, recharger } = useUnivers();
  const moi = useMoi();
  const sonotheque = moi.etat === 'ok' && moi.valeur.mjQuelquePart === true && ecranEnregistre('/sons', undefined);
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const actuel = univers.etat === 'ok' ? universDeRef(univers.valeur, courant) : undefined;
  const etiquette = univers.etat === 'chargement' ? '…' : actuel ? actuel.nom : 'Univers';

  useEffect(() => {
    if (!ouvert) return;
    racine.current?.querySelector<HTMLElement>('.menu a, .menu button')?.focus();
    const dehors = (e: PointerEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOuvert(false);
      bouton.current?.focus();
    };
    document.addEventListener('pointerdown', dehors);
    document.addEventListener('keydown', touche, true);
    return () => {
      document.removeEventListener('pointerdown', dehors);
      document.removeEventListener('keydown', touche, true);
    };
  }, [ouvert]);

  const choisi = () => {
    setOuvert(false);
    onChoix();
  };
  return (
    <div className="selecteur" ref={racine}>
      <button
        ref={bouton}
        type="button"
        className="univers"
        aria-expanded={ouvert}
        aria-haspopup="true"
        title={actuel ? `${actuel.nom} — changer d’univers` : undefined}
        onClick={() => setOuvert(!ouvert)}
      >
        <Sceau nom={actuel ? actuel.nom : ''} />
        <span className="nom tronque">{etiquette}</span>
        {actuel && <PastilleRole role={actuel.role} />}
        <ChevronsUpDown size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {ouvert && (
        <div className="menu menu-univers">
          {univers.etat === 'erreur' && (
            <div className="menu-contenu">
              <p role="alert">Impossible de charger vos univers.</p>
              <Bouton petit onClick={recharger}>
                Réessayer
              </Bouton>
            </div>
          )}
          {univers.etat === 'ok' && (
            <>
              <div className="menu-titre">Vos univers</div>
              {univers.valeur.map((u) => (
                <Link key={u.id} to={`/univers/${adresseUnivers(u)}`} className="menu-entree" title={u.nom} onClick={choisi}>
                  <Sceau nom={u.nom} petit />
                  <span className="tronque">{u.nom}</span>
                  <PastilleRole role={u.role} />
                  {u.id === actuel?.id && <Check size={14} strokeWidth={1.75} aria-hidden="true" />}
                </Link>
              ))}
              <div className="menu-separateur" role="separator" />
            </>
          )}
          <Link to="/" className="menu-entree" onClick={choisi}>
            <Library size={16} strokeWidth={1.75} aria-hidden="true" />
            Mes univers
          </Link>
          <Link to="/systemes" className="menu-entree" onClick={choisi}>
            <Dices size={16} strokeWidth={1.75} aria-hidden="true" />
            Systèmes de jeu
          </Link>
          {sonotheque && (
            <Link to="/sons" className="menu-entree" onClick={choisi}>
              <Music size={16} strokeWidth={1.75} aria-hidden="true" />
              Sonothèque
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

const THEMES: { choix: ChoixTheme; libelle: string; icone: typeof Sun }[] = [
  { choix: 'clair', libelle: 'Clair', icone: Sun },
  { choix: 'sombre', libelle: 'Sombre', icone: Moon },
  { choix: 'systeme', libelle: 'Système', icone: Monitor },
];

/** The account: an avatar and the identifier, opening the menu with the theme and « Se déconnecter ». */
function Compte() {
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
    { libelle: 'Mon compte', icone: UserRound, onChoisir: () => navigate('/compte') },
    { libelle: 'Mes jetons d’API', icone: KeyRound, onChoisir: () => navigate('/compte/jetons') },
    {
      libelle: 'Se déconnecter',
      icone: LogOut,
      onChoisir: async () => {
        const r = await appeler<{ loginUrl: string }>('POST', '/api/auth/logout');
        window.location.assign(r.loginUrl);
      },
    },
  ];
  return (
    <div className="pied">
      <Menu
        etiquette="Compte"
        large
        ouvre="haut"
        aligne="debut"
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
    <Link key={i.libelle} to={i.chemin(sid) + suffixe} className="item" aria-current={itemCourant(i, sid, pathname) || (i.typeCle !== undefined && i.typeCle === typeCourant && pathname.startsWith(`/systemes/${sid}/fiches/`)) ? 'page' : undefined}>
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

/** The bar's content: universe selector and items inside a universe, « Mes univers » outside. */
function Contenu({ onNavigue }: { onNavigue: () => void }) {
  const { pathname, search } = useLocation();
  const { univers } = useUnivers();
  const { section, mode } = useVue();
  const moi = useMoi();
  const ref = refUniversDeLAdresse(pathname);
  const lu = univers.etat === 'ok' ? universDeRef(univers.valeur, ref) : undefined;
  // Inside a universe only if the account has it: an unknown universe, or one without a role,
  // gets the bar of a screen outside (no selector, no name) — the refusal state of docs/ecrans.md.
  const connu = univers.etat !== 'ok' || lu !== undefined;
  const dedans = ref !== null && connu;
  const sid = dedans ? null : sidDeLAdresse(pathname);
  const systemeLu = useSysteme();
  // The links carry the key when the list gave it, else the reference as typed.
  const id: string = lu ? adresseUnivers(lu) : (ref ?? '');
  const idNum = lu?.id ?? (ref !== null && /^\d+$/.test(ref) ? Number(ref) : null);
  const role = lu?.role;
  const groupes = moi.etat === 'ok' ? moi.valeur.groups : [];
  const visible = (i: Item, chemin: string) => ecranEnregistre(chemin, undefined) && (!i.groupe || groupes.includes(i.groupe));
  const items = dedans ? ITEMS_UNIVERS.filter((i) => visible(i, i.chemin(id)) && (!i.role || i.role === role) && !(i.horsModeJoueur && mode === 'joueur')) : [];
  // « Lore » comes from the types the server sends, between the first group and « Univers ».
  const typesLu = useTypes();
  const lore = dedans ? itemsLore(typesActifs(typesLu.types)) : [];
  // « Outils » comes from the entries the server sends (AD-133), between the first group and « Lore »;
  // a GM in player mode asks as a player, so the bar shows what a player sees.
  const entreesOutils = useEntreesOutils(dedans ? idNum : null, role === 'mj' && mode === 'joueur' ? 'joueur' : 'mj');
  const outils: Item[] = entreesOutils.map((e) => ({
    libelle: e.libelle,
    icone: outilClient(e.cle)!.icone,
    section: 'Outils',
    garderMode: true,
    chemin: (u: number | string) => `/univers/${u}/outils/${e.cle}`,
  }));
  const sections = [...new Set(items.map((i) => i.section ?? ''))];
  if (dedans) sections.splice(Math.min(1, sections.length), 0, 'Lore');
  if (dedans && outils.length > 0) sections.splice(Math.min(1, sections.length), 0, 'Outils');
  const sonotheque = moi.etat === 'ok' && moi.valeur.mjQuelquePart === true && ecranEnregistre('/sons', undefined);
  const horsUnivers = dedans ? [] : ITEMS_UNIVERS.filter((i) => i.horsUnivers && visible(i, i.chemin(0)));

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
  }, [items.length, outils.length, dedans, sid, systemeLu.etat]);

  return (
    <>
      {dedans ? (
        <Selecteur courant={ref!} onChoix={onNavigue} />
      ) : (
        <Link to="/" className="marque" aria-label="Kanevas — Mes univers">
          <img src="/favicon.svg" className="logo" alt="" width={30} height={30} />
          <span className="nom-marque">Kanevas</span>
        </Link>
      )}
      <nav aria-label="Navigation principale" ref={nav} data-plus={plus ? 'oui' : undefined}>
        {!dedans && (
          <div className="groupe">
            <Link to="/" className="item" aria-current={pathname === '/' ? 'page' : undefined}>
              <Library size={16} strokeWidth={1.75} aria-hidden="true" />
              Mes univers
            </Link>
            <Link to="/systemes" className="item" aria-current={pathname === '/systemes' || /^\/systemes\/[^/]+\/?$/.test(pathname) ? 'page' : undefined}>
              <Dices size={16} strokeWidth={1.75} aria-hidden="true" />
              Systèmes de jeu
            </Link>
            {sonotheque && (
              <Link to="/sons" className="item" aria-current={pathname === '/sons' || pathname.startsWith('/sons/') ? 'page' : undefined}>
                <Music size={16} strokeWidth={1.75} aria-hidden="true" />
                Sonothèque
              </Link>
            )}
          </div>
        )}
        {horsUnivers.map((i) => {
          const exact = pathname === i.chemin(0);
          const dessous = pathname.startsWith(`${i.chemin(0)}/`);
          // The parent stays marked on the page of its sub-item (« true »: on the path, « page »: the page itself).
          return (
            <Link key={i.libelle} to={i.chemin(0)} className={`item${i.sous ? ' sous' : ''}`} aria-current={exact || (dessous && !horsUnivers.some((a) => a !== i && a.sous && a.chemin(0) === pathname)) ? 'page' : dessous ? 'true' : undefined}>
              <i.icone size={16} strokeWidth={1.75} aria-hidden="true" />
              {i.libelle}
            </Link>
          );
        })}
        {sid !== null && <GroupesSysteme sid={sid} pathname={pathname} search={search} />}
        {sections.map((s) => (
          <div key={s} className="groupe">
            {s && <div className="groupe-titre">{s}</div>}
            {s === 'Lore' && typesLu.etat === 'chargement' && (
              <div role="status" aria-label="Chargement des types">
                {[62, 48, 56].map((l) => (
                  <span key={l} className="item item-squelette" aria-hidden="true">
                    <span className="squelette" style={{ width: `${l}%` }} />
                  </span>
                ))}
              </div>
            )}
            {s === 'Lore' && typesLu.etat === 'erreur' && (
              <div className="lore-etat">
                <p role="alert">Impossible de charger les types.</p>
                <Bouton petit onClick={typesLu.recharger}>
                  Réessayer
                </Bouton>
              </div>
            )}
            {s === 'Lore' && typesLu.etat === 'ok' && lore.length === 0 && (
              <div className="lore-etat">
                <p>Aucun type de fiche activé.</p>
                {role === 'mj' && (
                  <Link to={`/univers/${id}/parametres`} className="item">
                    Régler les types
                  </Link>
                )}
              </div>
            )}
            {(s === 'Lore' ? lore : s === 'Outils' ? outils : items.filter((i) => (i.section ?? '') === s))
              .map((i) => (
                <Link key={i.libelle} to={i.chemin(id) + (i.garderMode && mode === 'joueur' ? '?mode=joueur' : '')} className="item" aria-current={itemCourant(i, id, pathname, section, typesLu.types.map((t) => t.type)) ? 'page' : undefined}>
                  <i.icone size={16} strokeWidth={1.75} aria-hidden="true" />
                  {i.libelle}
                </Link>
              ))}
          </div>
        ))}
        <span className="plus-bas" aria-hidden="true">
          <ChevronDown size={14} strokeWidth={2} />
        </span>
      </nav>
      <Compte />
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
          <Contenu onNavigue={() => fermer(false)} />
        </aside>
      </div>
      <div className={`voile-tiroir${tiroir ? ' ouvert' : ''}`} onClick={() => fermer(true)} aria-hidden="true" />
    </>
  );
}
