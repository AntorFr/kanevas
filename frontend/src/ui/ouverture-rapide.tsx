import { Search, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import type { Choix, GroupeOuverture } from '../cadre/ouverture';
import type { Fiche } from '../ecrans/fiche/types';
import { BandeAttente } from './bande-attente';
import { BoutonIcone } from './composants';
import { iconeDuType, libelleDuType, useTypes } from '../types-contexte';
import { Touche } from './touche';
import './ouverture-rapide.css';

export const MAX_SAISIE = 100;
export const MAX_MOTS_RECHERCHE = 40;

/**
 * Next active line for a key in a flat list of `n` lines (↑ ↓ wrap through the groups); `null` for any other key.
 * With no line there is no active one. Pure: the keyboard rule of the palette.
 */
export function deplacerActif(n: number, courant: number | null, touche: string): number | null {
  if (n <= 0) return null;
  const c = courant === null || courant < 0 || courant >= n ? 0 : courant;
  if (touche === 'ArrowDown') return courant === null ? 0 : (c + 1) % n;
  if (touche === 'ArrowUp') return courant === null ? n - 1 : (c - 1 + n) % n;
  return courant;
}

/** The line that opens the full search, words cut at 40 characters. */
export function libelleRecherche(saisie: string): string {
  const mots = saisie.trim();
  return `Chercher « ${mots.length > MAX_MOTS_RECHERCHE ? `${mots.slice(0, MAX_MOTS_RECHERCHE)}…` : mots} » dans tout l’univers`;
}

const plie = (c: string) => c.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');

/** Splits a text around the first occurrence of the typed words, case and accents ignored. */
export function decouper(texte: string, saisie: string): { avant: string; trouve: string; apres: string } | null {
  const q = plie(saisie.trim());
  if (q === '') return null;
  let pliee = '';
  const debuts: number[] = [];
  let i = 0;
  for (const c of texte) {
    const p = plie(c);
    for (let k = 0; k < p.length; k++) debuts.push(i);
    pliee += p;
    i += c.length;
  }
  const at = pliee.indexOf(q);
  if (at < 0) return null;
  const fin = at + q.length;
  const d = debuts[at];
  const f = fin < debuts.length ? debuts[fin] : texte.length;
  return { avant: texte.slice(0, d), trouve: texte.slice(d, f), apres: texte.slice(f) };
}

function Surligne({ texte, saisie }: { texte: string; saisie: string }) {
  const c = decouper(texte, saisie);
  if (!c) return <>{texte}</>;
  return (
    <>
      {c.avant}
      <mark className="ouverture-mark">{c.trouve}</mark>
      {c.apres}
    </>
  );
}

export type EtatFiches = 'inactif' | 'chargement' | 'pret' | 'echec';

type Option = { id: string; choix: Choix };

/**
 * Quick opening (E-44): a dialog with a combobox over grouped lines. It knows no route and fetches nothing: it
 * receives the groups, the state of the sheets and the callbacks; the delay of the search is the caller's.
 */
export function OuvertureRapide({ universId, saisie, groupes, fiches, etatFiches, onSaisie, onChoix, onFermer }: {
  universId: number | string;
  saisie: string;
  /** Tools and functions, already filtered by the typed words. */
  groupes: GroupeOuverture[];
  fiches: Fiche[];
  etatFiches: EtatFiches;
  onSaisie: (saisie: string) => void;
  onChoix: (choix: Choix) => void;
  onFermer: () => void;
}) {
  const racine = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const idBase = useId();
  const [actif, setActif] = useState<number | null>(null);
  const mots = saisie.trim();
  const { types } = useTypes();

  const options: Option[] = [];
  const idDe = (n: number) => `${idBase}-o${n}`;
  const groupesRendus = groupes.map((g) => ({
    titre: g.titre as string,
    lignes: g.lignes.map((ligne) => {
      const o = { id: idDe(options.length), choix: { nature: 'ligne', ligne } as Choix };
      options.push(o);
      return { ligne, id: o.id };
    }),
  }));
  const montreFiches = etatFiches !== 'inactif';
  const fichesRendues = (etatFiches === 'pret' ? fiches : []).map((fiche) => {
    const o = { id: idDe(options.length), choix: { nature: 'fiche', id: fiche.id } as Choix };
    options.push(o);
    return { fiche, id: o.id };
  });
  const rechercheId = mots !== '' ? idDe(options.length) : null;
  if (rechercheId) options.push({ id: rechercheId, choix: { nature: 'recherche', saisie: mots } });

  const actifValide = actif !== null && actif < options.length ? actif : options.length > 0 ? 0 : null;
  const vide = etatFiches === 'pret' && groupes.length === 0 && fichesRendues.length === 0;

  // Focus in the field, handed back to the opener; the page behind does not scroll.
  useLayoutEffect(() => {
    const ouvreur = document.activeElement as HTMLElement | null;
    champ.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      ouvreur?.focus?.();
    };
  }, []);

  // Below 760 px the list follows the visual viewport (the keyboard must not hide the field).
  useEffect(() => {
    const vv = window.visualViewport;
    const el = racine.current;
    if (!vv || !el) return;
    const suivre = () => el.style.setProperty('--ouverture-hauteur', `${Math.floor(vv.height)}px`);
    suivre();
    vv.addEventListener('resize', suivre);
    return () => vv.removeEventListener('resize', suivre);
  }, []);

  useEffect(() => {
    if (actifValide === null) return;
    document.getElementById(options[actifValide]!.id)?.scrollIntoView?.({ block: 'nearest' });
  }, [actifValide]); // eslint-disable-line react-hooks/exhaustive-deps

  const touche = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return onFermer();
    }
    if (e.key === 'Enter') {
      if (e.nativeEvent.isComposing || actifValide === null) return;
      e.preventDefault();
      return onChoix(options[actifValide]!.choix);
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActif(deplacerActif(options.length, actifValide, e.key));
      return;
    }
    if (e.key === 'Tab') {
      const f = Array.from(racine.current?.querySelectorAll<HTMLElement>('button,input,[tabindex]:not([tabindex="-1"])') ?? []).filter(
        (x) => x.getClientRects().length > 0,
      );
      if (f.length === 0) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      const suivant = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === f.length - 1 ? 0 : i + 1;
      e.preventDefault();
      f[suivant]!.focus();
    }
  };

  const ligneOption = (id: string, n: number, choix: Choix, contenu: React.ReactNode, titre?: string) => (
    <div
      key={id}
      id={id}
      role="option"
      aria-selected={actifValide === n}
      className={`ouverture-ligne${actifValide === n ? ' active' : ''}`}
      title={titre}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onChoix(choix)}
    >
      {contenu}
    </div>
  );

  let n = 0;
  return (
    <div className="ouverture-voile" onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div ref={racine} className="ouverture-panneau" role="dialog" aria-modal="true" aria-label="Ouvrir…" onKeyDown={touche}>
        <div className="ouverture-entete">
          <Search size={18} strokeWidth={1.75} className="ouverture-loupe" aria-hidden="true" />
          <input
            ref={champ}
            className="ouverture-champ"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${idBase}-liste`}
            aria-activedescendant={actifValide !== null ? options[actifValide]!.id : undefined}
            aria-autocomplete="list"
            aria-label="Outil, fonction ou fiche"
            placeholder="Outil, fonction ou fiche…"
            maxLength={MAX_SAISIE}
            autoComplete="off"
            spellCheck={false}
            value={saisie}
            onChange={(e) => {
              setActif(null);
              onSaisie(e.target.value);
            }}
          />
          <span className="ouverture-indice"><Touche>Échap</Touche></span>
          <span className="ouverture-fermer">
            <BoutonIcone etiquette="Fermer" icone={X} onClick={onFermer} />
          </span>
        </div>
        <div id={`${idBase}-liste`} className="ouverture-liste" role="listbox" aria-label="Résultats">
          {groupesRendus.map((g) => (
            <div key={g.titre} role="group" aria-labelledby={`${idBase}-${g.titre}`}>
              <div id={`${idBase}-${g.titre}`} className="ouverture-titre" role="presentation">{g.titre}</div>
              {g.lignes.map(({ ligne, id }) => {
                const Icone = ligne.icone;
                const k = n++;
                return ligneOption(
                  id, k, { nature: 'ligne', ligne },
                  <>
                    <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span className="ouverture-nom"><Surligne texte={ligne.libelle} saisie={saisie} /></span>
                    {ligne.phrase && <span className="ouverture-phrase">{ligne.phrase}</span>}
                  </>,
                );
              })}
            </div>
          ))}
          {vide && <p role="status" className="ouverture-statut">Aucun résultat.</p>}
          {montreFiches && !vide && (
            <div role="group" aria-labelledby={`${idBase}-Fiches`}>
              <div id={`${idBase}-Fiches`} className="ouverture-titre" role="presentation">Fiches</div>
              {etatFiches === 'chargement' && <BandeAttente etiquette="Recherche des fiches" />}
              {etatFiches === 'echec' && <p role="status" className="ouverture-statut danger">La recherche a échoué.</p>}
              {fichesRendues.map(({ fiche, id }) => {
                const k = n++;
                const IconeFiche = iconeDuType(types, fiche.type);
                return ligneOption(
                  id, k, { nature: 'fiche', id: fiche.id },
                  <>
                    <IconeFiche size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span className="ouverture-nom ouverture-titre-fiche"><Surligne texte={fiche.titre} saisie={saisie} /></span>
                    <span className="ouverture-type">
                      {libelleDuType(types, fiche.type)}
                      {fiche.aliasTrouve !== undefined && <> · alias : {fiche.aliasTrouve}</>}
                    </span>
                  </>,
                  fiche.titre,
                );
              })}
            </div>
          )}
          {rechercheId && (
            <div role="group" aria-label="Recherche">
              {ligneOption(
                rechercheId, n++, { nature: 'recherche', saisie: mots },
                <>
                  <Search size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span className="ouverture-nom ouverture-coupe">{libelleRecherche(mots)}</span>
                </>,
              )}
            </div>
          )}
        </div>
        <div className="ouverture-pied" aria-hidden="true">
          <Touche>↑↓</Touche> choisir · <Touche>↵</Touche> ouvrir · <Touche>Échap</Touche> fermer
        </div>
      </div>
    </div>
  );
}
