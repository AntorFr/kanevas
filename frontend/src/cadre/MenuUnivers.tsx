import { Check, ChevronDown, ChevronsUpDown, KeyRound, Library, LogOut, Monitor, Moon, Sun, UserRound, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Sceau, adresseUnivers } from '../Barre';
import type { BlocMenu, Ligne } from '../menu';
import type { ChoixTheme } from '../theme';
import type { Moi, Role, UniversListe } from '../types';
import { Avatar, Bouton, BoutonIcone, PastilleRole } from '../ui';
import './menu-univers.css';

/** What a load is (the shape of `useCharge`), given by the caller so the panel stays pure of the frame's contexts. */
export type ChargeMenu<T> = { etat: 'chargement' } | { etat: 'erreur' } | { etat: 'ok'; valeur: T };

export interface PropsMenuUnivers {
  /** The universe's name, and the account's role in it. */
  nom: string | undefined;
  role: Role | undefined;
  /** The universe's id (current row of the list) and the reference used in the lines' addresses. */
  universId?: number;
  refUnivers: number | string;
  /** The blocks `lignesMenu` returned. */
  blocs: { gauche: BlocMenu[]; droite: BlocMenu[] };
  /** Key of the current line (the `outil` the screen declares). */
  courant?: string;
  /** Appended to the tool lines' address while the GM is in Player mode (`?mode=joueur`). */
  suffixeMode?: string;
  univers: ChargeMenu<UniversListe[]>;
  rechargerUnivers: () => void;
  moi: ChargeMenu<Moi>;
  theme: ChoixTheme;
  setTheme: (t: ChoixTheme) => void;
  deconnecter: () => void | Promise<void>;
  /** Open at first render (tests, server rendering); the disclosure unfolded at first render. */
  ouvertInitial?: boolean;
  depliInitial?: boolean;
}

const THEMES: { choix: ChoixTheme; libelle: string; icone: typeof Sun }[] = [
  { choix: 'clair', libelle: 'Clair', icone: Sun },
  { choix: 'sombre', libelle: 'Sombre', icone: Moon },
  { choix: 'systeme', libelle: 'Système', icone: Monitor },
];

function LigneMenu({ ligne, refUnivers, courant, suffixe, onChoix }: { ligne: Ligne; refUnivers: number | string; courant?: string; suffixe: string; onChoix: () => void }) {
  const Icone = ligne.icone;
  const actuelle = ligne.cle === courant;
  const adresse = ligne.chemin(refUnivers) + (ligne.garderMode ? suffixe : '');
  return (
    <Link
      to={adresse}
      className={`ligne-menu${ligne.phrase ? ' avec-phrase' : ''}`}
      aria-current={actuelle ? 'page' : undefined}
      data-cle={ligne.cle}
      title={ligne.libelle}
      onClick={onChoix}
    >
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="libelle tronque">{ligne.libelle}</span>
      {ligne.phrase && <span className="phrase">{ligne.phrase}</span>}
    </Link>
  );
}

function Bloc({ bloc, ...reste }: { bloc: BlocMenu; refUnivers: number | string; courant?: string; suffixe: string; onChoix: () => void; enfants?: ReactNode }) {
  const id = useId();
  return (
    <section className="bloc-menu" aria-labelledby={id}>
      <h3 id={id}>{bloc.titre}</h3>
      {bloc.lignes.map((l) => (
        <LigneMenu key={l.cle} ligne={l} {...reste} />
      ))}
      {reste.enfants}
    </section>
  );
}

function ChangerUnivers({ p, deplie, setDeplie, onChoix }: { p: PropsMenuUnivers; deplie: boolean; setDeplie: (b: boolean) => void; onChoix: () => void }) {
  const id = useId();
  return (
    <>
      <button type="button" className="ligne-menu" aria-expanded={deplie} aria-controls={id} onClick={() => setDeplie(!deplie)}>
        <ChevronsUpDown size={16} strokeWidth={1.75} aria-hidden="true" />
        <span className="libelle tronque">Changer d’univers</span>
      </button>
      {deplie && (
        <div id={id} className="changer-univers">
          {p.univers.etat === 'chargement' && <p className="chargement">…</p>}
          {p.univers.etat === 'erreur' && (
            <div className="erreur-univers">
              <p role="alert">Impossible de charger vos univers.</p>
              <Bouton petit onClick={p.rechargerUnivers}>
                Réessayer
              </Bouton>
            </div>
          )}
          {p.univers.etat === 'ok' && (
            <div className="rangees-univers">
              {p.univers.valeur.map((u) => (
                <Link key={u.id} to={`/univers/${adresseUnivers(u)}`} className="ligne-menu" title={u.nom} onClick={onChoix}>
                  <Sceau nom={u.nom} petit />
                  <span className="libelle tronque">{u.nom}</span>
                  <PastilleRole role={u.role} />
                  {u.id === p.universId && <Check size={14} strokeWidth={1.75} aria-hidden="true" />}
                </Link>
              ))}
            </div>
          )}
          <Link to="/" className="ligne-menu" onClick={onChoix}>
            <Library size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="libelle">Mes univers</span>
          </Link>
        </div>
      )}
    </>
  );
}

function BlocCompte({ p, onChoix }: { p: PropsMenuUnivers; onChoix: () => void }) {
  const id = useId();
  const nom = p.moi.etat === 'ok' ? p.moi.valeur.nom || p.moi.valeur.username || undefined : undefined;
  return (
    <section className="bloc-menu bloc-compte" aria-labelledby={id}>
      <h3 id={id}>Compte</h3>
      {nom && (
        <div className="qui">
          <Avatar nom={nom} />
          <span>
            <b className="tronque" title={nom}>
              {nom}
            </b>
            <small>Votre nom affiché</small>
          </span>
        </div>
      )}
      <div className="theme">
        <span className="theme-titre" aria-hidden="true">
          Thème
        </span>
        <div className="theme-bascule" role="group" aria-label="Thème">
          {THEMES.map((t) => (
            <button key={t.choix} type="button" title={t.libelle} aria-pressed={p.theme === t.choix} onClick={() => p.setTheme(t.choix)}>
              <t.icone size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="texte-cache">{t.libelle}</span>
            </button>
          ))}
        </div>
      </div>
      <Link to="/compte" className="ligne-menu" onClick={onChoix}>
        <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
        <span className="libelle">Mon compte</span>
      </Link>
      <Link to="/compte/jetons" className="ligne-menu" onClick={onChoix}>
        <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
        <span className="libelle">Mes jetons d’API</span>
      </Link>
      <button type="button" className="ligne-menu" onClick={() => void p.deconnecter()}>
        <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
        <span className="libelle">Se déconnecter</span>
      </button>
    </section>
  );
}

/** The panel alone (non modal dialog, E-42): two columns from 760 px, one full-screen column below. */
export function PanneauMenuUnivers({ p, deplie, setDeplie, onChoix, onFermer, panneau }: {
  p: PropsMenuUnivers;
  deplie: boolean;
  setDeplie: (b: boolean) => void;
  onChoix: () => void;
  onFermer: () => void;
  panneau?: React.Ref<HTMLDivElement>;
}) {
  const suffixe = p.suffixeMode ?? '';
  const commun = { refUnivers: p.refUnivers, courant: p.courant, suffixe, onChoix };
  const univers = p.blocs.droite.find((b) => b.bloc === 'univers');
  return (
    <div ref={panneau} className="panneau-menu-univers" role="dialog" aria-label="Menu de l’univers">
      <div className="tete-menu">
        <Sceau nom={p.nom ?? ''} />
        <span className="nom tronque">{p.nom}</span>
        <BoutonIcone etiquette="Fermer" icone={X} onClick={onFermer} />
      </div>
      <div className="colonnes">
        <div className="colonne gauche">
          {p.blocs.gauche.map((b) => (
            <Bloc key={b.bloc} bloc={b} {...commun} />
          ))}
        </div>
        <div className="colonne droite">
          {p.blocs.droite.map((b) => (
            <Bloc key={b.bloc} bloc={b} {...commun} enfants={b === univers ? <ChangerUnivers p={p} deplie={deplie} setDeplie={setDeplie} onChoix={onChoix} /> : undefined} />
          ))}
          {!univers && (
            <section className="bloc-menu">
              <ChangerUnivers p={p} deplie={deplie} setDeplie={setDeplie} onChoix={onChoix} />
            </section>
          )}
          <BlocCompte p={p} onChoix={onChoix} />
        </div>
      </div>
    </div>
  );
}

/** The universe's button and its menu (E-42). */
/** What Escape does: fold the open « Changer d’univers » disclosure (menu stays open, focus on its toggle), else close the menu (focus back to the universe button). */
export function choixEchap(deplie: boolean): 'replier' | 'fermer' {
  return deplie ? 'replier' : 'fermer';
}

export function MenuUnivers(p: PropsMenuUnivers) {
  const [ouvert, setOuvert] = useState(p.ouvertInitial ?? false);
  const [deplie, setDeplie] = useState(p.depliInitial ?? p.univers.etat === 'erreur');
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  const pliee = useRef(deplie);
  pliee.current = deplie;
  // The list may fail after the mount: unfold on « Impossible de charger vos univers. » when it does.
  const enErreur = p.univers.etat === 'erreur';
  useEffect(() => {
    if (enErreur) setDeplie(true);
  }, [enErreur]);

  const fermer = (rendreFocus = true) => {
    setOuvert(false);
    if (rendreFocus) bouton.current?.focus();
  };

  useEffect(() => {
    if (!ouvert) return;
    const cible = panneau.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? panneau.current?.querySelector<HTMLElement>('.colonnes a, .colonnes button');
    cible?.focus();
    // Phone: the page under stays still.
    const petit = window.matchMedia?.('(max-width: 759px)').matches;
    const debord = document.body.style.overflow;
    if (petit) document.body.style.overflow = 'hidden';
    const dehors = (e: PointerEvent) => {
      if (racine.current?.contains(e.target as Node)) return;
      // A field or a link clicked outside keeps the focus it takes; otherwise it goes back to the button, and
      // cancelling the pointerdown keeps the mousedown that follows from sending it to <body>.
      const prend = (e.target as Element).closest?.('a[href], button, input, select, textarea, summary, label, [contenteditable="true"], [tabindex]:not([tabindex="-1"])');
      if (!prend) e.preventDefault();
      fermer(!prend);
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (choixEchap(pliee.current) === 'replier') {
        setDeplie(false);
        panneau.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
        return;
      }
      fermer();
    };
    document.addEventListener('pointerdown', dehors);
    document.addEventListener('keydown', touche, true);
    return () => {
      document.body.style.overflow = debord;
      document.removeEventListener('pointerdown', dehors);
      document.removeEventListener('keydown', touche, true);
    };
  }, [ouvert]);

  const chargement = p.nom === undefined && p.univers.etat === 'chargement';
  return (
    <div className="menu-univers-racine" ref={racine}>
      <button
        ref={bouton}
        type="button"
        className="bouton-univers"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        disabled={chargement}
        title={p.nom ? `${p.nom} — menu de l’univers` : undefined}
        onClick={() => setOuvert(!ouvert)}
      >
        <Sceau nom={p.nom ?? ''} chargement={chargement} />
        <span className="nom tronque">{p.nom ?? '…'}</span>
        {p.role && <PastilleRole role={p.role} />}
        <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {ouvert && <PanneauMenuUnivers p={p} deplie={deplie} setDeplie={setDeplie} onChoix={() => fermer()} onFermer={() => fermer()} panneau={panneau} />}
    </div>
  );
}
