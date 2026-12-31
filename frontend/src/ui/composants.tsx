import { ChevronDown, CircleAlert, Eye, Lock, PenLine, WifiOff, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';

import { useConnexionPerdue } from '../api';
import type { Role } from '../types';

/** Disabled state shared by every button: explicit, in flight, or a writing gesture while offline. */
function useInactif(disabled?: boolean, enCours?: boolean, ecrit?: boolean): boolean {
  const perdue = useConnexionPerdue();
  return Boolean(disabled) || Boolean(enCours) || Boolean(ecrit && perdue);
}

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * Visual role: neutral by default; `fantome` has no background; `appuye` is a two-state command (give it `aria-pressed`);
   * `mj` is the GM's amber (a writing gesture of the GM); `achat` is an outlined purchase, drawn by the screen that uses it (E-45).
   */
  variante?: 'neutre' | 'principal' | 'danger' | 'fantome' | 'mj' | 'appuye' | 'achat';
  petit?: boolean;
  /** Request in flight: label becomes « … », a second trigger is ignored. */
  enCours?: boolean;
  /** The button writes: disabled while the connection is lost. */
  ecrit?: boolean;
  /** Lucide icon, 14 px, left of the label. */
  icone?: LucideIcon;
  /** A name as a button (a skill, a weapon): no icon, weight 600, no underline, 44 px on a coarse pointer. */
  nom?: boolean;
};

/**
 * Button (charte, « Bouton »). Disabled = opacity + `aria-disabled` (still focusable, never fires).
 */
export function Bouton({ variante = 'neutre', petit, enCours, ecrit, disabled, onClick, icone: Icone, nom, children, ...reste }: PropsBouton) {
  const inactif = useInactif(disabled, enCours, ecrit);
  return (
    <button
      type="button"
      {...reste}
      className={`bouton ${variante}${petit ? ' petit' : ''}${nom ? ' nom' : ''}${reste.className ? ` ${reste.className}` : ''}`}
      aria-disabled={inactif || undefined}
      onClick={(e) => {
        if (inactif) return e.preventDefault();
        onClick?.(e);
      }}
    >
      {Icone && !nom && <Icone size={14} strokeWidth={1.75} aria-hidden="true" style={enCours ? { visibility: 'hidden' } : undefined} />}
      {enCours ? <span className="bouton-contenu-masque">{children}</span> : children}
      {enCours && <span className="bouton-attente">…</span>}
    </button>
  );
}

/**
 * Icon-only button (28 px). `etiquette` is the accessible name and names the object
 * (« Retirer la relation membre de → Lames Grises »); `infobulle` is the short tooltip (« Retirer »).
 */
export function BoutonIcone({
  etiquette,
  infobulle,
  icone: Icone,
  danger,
  flottante,
  ecrit,
  disabled,
  onClick,
  ...reste
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  etiquette: string;
  infobulle?: string;
  icone: LucideIcon;
  danger?: boolean;
  /** Floating variant: a 44 px round button over an image (the film strip's arrows). */
  flottante?: boolean;
  ecrit?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const inactif = useInactif(disabled, false, ecrit);
  return (
    <button
      type="button"
      title={infobulle ?? etiquette}
      {...reste}
      aria-label={etiquette}
      className={`bouton-icone${danger ? ' danger' : ''}${flottante ? ' flottante' : ''}`}
      aria-disabled={inactif || undefined}
      onClick={(e) => {
        if (inactif) return e.preventDefault();
        onClick?.(e);
      }}
    >
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/**
 * Field with a visible label (34 px); the error sits under it, prefixed « Erreur : », via
 * aria-describedby. `zone` is a textarea, `liste` a dressed native select (`children` = options).
 * `grand` is the page-form size (title-sized input), `facultatif` says so beside the label,
 * `compteur` (« 12 / 80 ») sits at the foot, red when `trop`.
 */
export function Champ({
  etiquette,
  erreur,
  zone,
  liste,
  grand,
  facultatif,
  compteur,
  trop,
  libelleMasque,
  children,
  ...reste
}: {
  etiquette: string;
  erreur?: string;
  zone?: boolean;
  liste?: boolean;
  grand?: boolean;
  facultatif?: boolean;
  compteur?: string;
  trop?: boolean;
  /** The label names the field without being seen (its hiding is the screen's style, `.lib-masque`). */
  libelleMasque?: boolean;
  children?: ReactNode;
} & Record<string, unknown>) {
  const id = useId();
  const idErreur = `${id}-e`;
  const idCompteur = `${id}-c`;
  const decrit = [erreur ? idErreur : '', compteur ? idCompteur : '', (reste['aria-describedby'] as string | undefined) ?? ''].filter(Boolean).join(' ');
  const props = {
    ...reste,
    id,
    'aria-invalid': erreur ? true : (reste['aria-invalid'] as boolean | undefined),
    'aria-describedby': decrit || undefined,
  };
  return (
    <div className={`champ${grand ? ' grand' : ''}`}>
      <label className={`lib-champ${libelleMasque ? ' lib-masque' : ''}`} htmlFor={id}>
        {etiquette}
        {facultatif && <small>facultative</small>}
      </label>
      {zone ? (
        <textarea {...props} />
      ) : liste ? (
        <span className="champ-liste">
          <select {...props}>{children}</select>
          <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
        </span>
      ) : (
        <input {...props} />
      )}
      {(erreur || compteur) && (
        <div className="pied-champ">
          {erreur && (
            <div className="erreur" id={idErreur}>
              <CircleAlert size={12} strokeWidth={2} aria-hidden="true" />
              <span>Erreur : {erreur}</span>
            </div>
          )}
          {compteur && (
            <span className={`compteur${trop ? ' trop' : ''}`} id={idCompteur}>
              {compteur}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** The initial of a universe name, a leading article (le, les, la, l') set aside: « Les Cendres » → « C ». */
export function initialeUnivers(nom: string): string {
  const net = nom.trim();
  const sans = net.replace(/^(?:(?:les?|la)\s+|l['’])/i, '');
  return (Array.from(sans)[0] ?? Array.from(net)[0] ?? '').toUpperCase();
}

/** The universe's seal: its initial on a tile. `inconnu` is the dashed placeholder (no name yet). */
export function Sceau({
  nom,
  taille,
  inconnu,
  chargement,
}: {
  nom: string;
  taille?: 'grand' | 'moyen' | 'petit';
  inconnu?: boolean;
  /** The name is not known yet: a skeleton tile, no mark. */
  chargement?: boolean;
}) {
  const initiale = initialeUnivers(nom);
  return (
    <span className={`sceau${taille ? ` ${taille}` : ''}${chargement ? ' charge' : inconnu || !initiale ? ' inconnu' : ''}`} aria-hidden="true" data-initiale={chargement ? '' : inconnu || !initiale ? '?' : initiale} />
  );
}

/** The four audience states of a section (charte, « Pastille d'audience »). */
export type EtatAudience = 'lue' | 'ecrite' | 'confiee' | 'mj';

export interface ReglagesAudience {
  joueursLisent: boolean;
  joueursEcrivent: boolean;
  auteurLit: boolean;
  auteurEcrit: boolean;
}

/** The state a section's settings spell: players read → lue (ecrite if they write too); else an author → confiee; else MJ only. */
export function etatAudience(r: ReglagesAudience): EtatAudience {
  if (r.joueursLisent) return r.joueursEcrivent ? 'ecrite' : 'lue';
  if (r.auteurLit || r.auteurEcrit) return 'confiee';
  return 'mj';
}

/** The word of a state: the state is carried by icon + word + tint, never the tint alone. */
export function motAudience(etat: EtatAudience, auteur?: string): string {
  switch (etat) {
    case 'lue':
      return 'Lue des joueurs';
    case 'ecrite':
      return 'Écrite par les joueurs';
    case 'confiee':
      return `Confiée à ${auteur ?? 'un joueur'}`;
    case 'mj':
      return 'MJ seul';
  }
}

/** Badge, 22 px: a word plus a tint (and an icon). `onClick` makes it a button with a chevron. */
export function Pastille({
  sens,
  icone: Icone,
  onClick,
  etiquette,
  expanded,
  children,
}: {
  sens: 'mj' | 'table' | 'neutre' | 'secrete' | 'danger' | 'accent';
  /** A button that opens a setting: whether it is open (`aria-expanded`). */
  expanded?: boolean;
  icone?: LucideIcon;
  onClick?: () => void;
  /** Accessible name when it is a button (state and gesture). */
  etiquette?: string;
  children: ReactNode;
}) {
  const contenu = (
    <>
      {Icone && <Icone size={12} strokeWidth={1.75} aria-hidden="true" />}
      {children}
      {onClick && <ChevronDown size={12} strokeWidth={1.75} aria-hidden="true" />}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        className={`pastille ${sens} cliquable`}
        aria-label={etiquette}
        aria-haspopup={expanded === undefined ? undefined : 'dialog'}
        aria-expanded={expanded}
        onClick={onClick}
      >
        {contenu}
      </button>
    );
  }
  return <span className={`pastille ${sens}`}>{contenu}</span>;
}

export function PastilleRole({ role }: { role: Role }) {
  return role === 'mj' ? <Pastille sens="mj">MJ</Pastille> : <Pastille sens="table">Joueur</Pastille>;
}

/** Audience badge of a section. With `onRegler` (the GM's sheet) it opens the audience setting. */
export function PastilleAudience({
  etat,
  auteur,
  section,
  expanded,
  onRegler,
}: {
  etat: EtatAudience;
  auteur?: string;
  section?: string;
  expanded?: boolean;
  onRegler?: () => void;
}) {
  const mot = motAudience(etat, auteur);
  const sens = etat === 'mj' ? 'mj' : etat === 'confiee' ? 'neutre' : 'table';
  const icone = etat === 'mj' ? Lock : etat === 'lue' ? Eye : etat === 'ecrite' ? PenLine : undefined;
  return (
    <Pastille
      sens={sens}
      icone={icone}
      onClick={onRegler}
      expanded={expanded}
      etiquette={onRegler ? `${mot} — régler l’audience de « ${section ?? ''} »` : undefined}
    >
      {etat === 'confiee' && auteur && <Avatar nom={auteur} joueur petit />}
      {mot}
    </Pastille>
  );
}

/** Two letters: first letters of the first two words, or the first two letters of a single word. */
export function initialesDe(nom: string): string {
  const mots = nom.split(/[\s._-]+/).filter(Boolean);
  if (mots.length === 0) return '';
  const lettres = mots.length === 1 ? Array.from(mots[0]!).slice(0, 2) : mots.slice(0, 2).map((m) => Array.from(m)[0]!);
  return lettres.join('').toUpperCase();
}

/**
 * Round initials, decorative (the name is always written beside it). With `image` the picture fills the round; absent or
 * unreadable, the initials stay (E-45 portrait).
 */
export function Avatar({ nom, joueur, petit, taille, image }: { nom: string; joueur?: boolean; petit?: boolean; /** E-45: `moyen` 40 px (list), `grand` 56 px (header). */ taille?: 'moyen' | 'grand'; image?: string | null }) {
  const initiales = initialesDe(nom);
  const [casse, setCasse] = useState<string | null>(null);
  const montre = image && casse !== image ? image : null;
  return (
    <span className={`avatar${joueur ? ' joueur' : ''}${petit ? ' petit' : ''}${taille ? ` ${taille}` : ''}`} aria-hidden="true">
      {montre ? <img className="avatar-image" src={montre} alt="" onError={() => setCasse(montre)} /> : initiales}
    </span>
  );
}

/** A titled `section`; `reserveMj` adds the amber rule and the words « MJ seul »; `actions` sit at the right of the title. */
export function Panneau({ titre, reserveMj, danger, actions, children }: { titre: string; reserveMj?: boolean; danger?: boolean; actions?: ReactNode; children: ReactNode }) {
  const id = useId();
  const titreH2 = (
    <h2 id={id}>
      {titre} {reserveMj && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
    </h2>
  );
  return (
    <section className={`panneau${reserveMj ? ' reserve-mj' : ''}${danger ? ' zone-danger' : ''}`} aria-labelledby={id}>
      {actions ? (
        <div className="panneau-tete">
          {titreH2}
          <div className="panneau-actions">{actions}</div>
        </div>
      ) : (
        titreH2
      )}
      {children}
    </section>
  );
}

/** Full-width status banner, not dismissible (`role="status"`). */
export function Bandeau({ sorte, flottant, children }: { sorte: 'bouchon' | 'perdue' | 'joueur' | 'lecture'; flottant?: boolean; children: ReactNode }) {
  return (
    <div className={`bandeau ${sorte}${flottant ? ' flottant' : ''}`} role="status">
      {sorte === 'perdue' && <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />}
      {sorte === 'joueur' && <Eye size={14} strokeWidth={1.75} aria-hidden="true" />}
      {children}
    </div>
  );
}

/** Two radio buttons: mode MJ / mode Joueur, the change announced. */
export function BasculeMjJoueur({ mode, onChange }: { mode: 'mj' | 'joueur'; onChange: (m: 'mj' | 'joueur') => void }) {
  const nom = useId();
  return (
    <div>
      <div role="radiogroup" aria-label="Mode d’affichage" className={`bascule ${mode}`}>
        {(['mj', 'joueur'] as const).map((m) => (
          <label key={m}>
            <input type="radio" name={nom} checked={mode === m} onChange={() => onChange(m)} />
            {m === 'mj' ? 'Mode MJ' : 'Mode Joueur'}
          </label>
        ))}
      </div>
      <span role="status" className="sr-seul" style={{ position: 'absolute', left: -9999 }}>
        {mode === 'joueur' ? 'Mode Joueur : vous voyez ce que voit un joueur' : ''}
      </span>
    </div>
  );
}

/**
 * Modal dialog: focus enters and stays, Escape closes, focus returns to the opener.
 * `large` is the 560 px version, scrolling inside itself; `image` is the image variant (sized to its picture, charte
 * « Body illustration »); `verrouillee` keeps it open (Escape does nothing) while a value shown once has not been
 * acknowledged (E-23). The veil never closes a window.
 */
export function Fenetre({
  titre,
  onFermer,
  icone: Icone,
  large,
  image,
  verrouillee,
  children,
}: {
  titre: string;
  onFermer: () => void;
  icone?: LucideIcon;
  large?: boolean;
  image?: boolean;
  verrouillee?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const fermer = useRef(onFermer);
  fermer.current = onFermer;
  const verrou = useRef(verrouillee);
  verrou.current = verrouillee;
  useEffect(() => {
    const ouvrant = document.activeElement as HTMLElement | null;
    const focalisables = () =>
      Array.from(ref.current?.querySelectorAll<HTMLElement>('a[href],button,input,textarea,select,[tabindex]') ?? []).filter(
        (e) => e.getAttribute('aria-disabled') !== 'true' && !(e as HTMLButtonElement).disabled,
      );
    (focalisables()[0] ?? ref.current)?.focus();
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (verrou.current) return e.preventDefault();
        return fermer.current();
      }
      if (e.key !== 'Tab') return;
      const f = focalisables();
      if (f.length === 0) return e.preventDefault();
      const premier = f[0]!;
      const dernier = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('keydown', touche);
      ouvrant?.focus();
    };
  }, []);
  return (
    <div className="voile">
      <div className={`fenetre${image ? ' image-large' : large ? ' large' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        {Icone && (
          <div className="ic-fenetre">
            <Icone size={18} strokeWidth={1.75} aria-hidden="true" />
          </div>
        )}
        <h2 id={id}>{titre}</h2>
        {children}
      </div>
    </div>
  );
}

/** Loading skeleton shaped like a sheet (type, title, rule, two sections); `role="status"`, the text is read and written. */
export function SqueletteFiche({ texte = 'Chargement de la fiche…', cadre }: { texte?: string; cadre?: boolean }) {
  return (
    <div className="squelette-fiche" role="status">
      {cadre ? (
        <div className="s-entete" aria-hidden="true">
          <div className="squelette s-cadre" />
          <div>
            <div className="squelette s-type" />
            <div className="squelette s-titre" />
          </div>
        </div>
      ) : (
        <>
          <div className="squelette s-type" aria-hidden="true" />
          <div className="squelette s-titre" aria-hidden="true" />
        </>
      )}
      <div className="squelette s-filet" aria-hidden="true" />
      {[0, 1].map((i) => (
        <div key={i} className="squelette-section" aria-hidden="true">
          <div className="squelette s-sous-titre" />
          <div className="squelette s-ligne" />
          <div className="squelette s-ligne" />
          <div className="squelette s-ligne court" />
        </div>
      ))}
      <p className="squelette-texte">{texte}</p>
    </div>
  );
}

/**
 * Checkbox, 16 px; `mj` tints it amber (the one box of the product that says « Secrète (MJ seul) »). `indisponible`: greyed
 * and never checked, but still reached by Tab so that its `detail` (the reason) is read — `aria-disabled`, not `disabled`.
 */
export function Case({
  etiquette,
  detail,
  mj,
  indisponible,
  ...reste
}: { etiquette: string; detail?: string; mj?: boolean; indisponible?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={`case${detail ? ' avec-detail' : ''}${mj ? ' mj' : ''}`}>
      <input type="checkbox" {...reste} {...(indisponible ? { 'aria-disabled': true, checked: false, onChange: () => {} } : {})} />
      {detail ? (
        <span>
          {etiquette} <small>{detail}</small>
        </span>
      ) : (
        etiquette
      )}
    </label>
  );
}

/**
 * Conversion line of the GM's movement form (charte, « Conversion line »): « = Orbite 4 · 7 h » in a polite live region.
 * The field it explains points to it by `aria-describedby={id}`.
 */
export function LigneConversion({ id, texte }: { id: string; texte: string }) {
  return (
    <p id={id} className="ligne-conversion" aria-live="polite">
      {texte}
    </p>
  );
}
