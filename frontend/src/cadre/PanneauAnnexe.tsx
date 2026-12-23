import { ArrowLeft, ArrowUpRight, BookOpen, Lock, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';

import { ErreurApi, lire as lireApi } from '../api';
import type { FicheVue, SectionVue } from '../ecrans/fiche/types';
import { badgeFiche, iconeDuType, useTypes } from '../types-contexte';
import { Alerte, Bouton, EtatVide, Markdown, Pastille, etatAudience } from '../ui';
import { estExterne, ficheDeAdresse } from './annexe-liens';
import './annexe.css';

export type Reference = number | string;
type Lire = <T>(chemin: string, signal?: AbortSignal) => Promise<T>;

/** The panel's stack never holds more than this many sheets (the oldest is dropped). */
export const MAX_PILE = 50;

type Etat =
  | { k: 'chargement' }
  | { k: 'erreur' }
  | { k: 'introuvable' }
  | { k: 'ok'; fiche: FicheVue; aucuneVisible?: boolean };

/** The address the panel reads: E-9's own (AD-annexe-2); `?mode=joueur` for a GM in Player mode. */
export const adresseLecture = (universRef: Reference, fid: Reference, joueur: boolean): string =>
  `/api/univers/${universRef}/fiches/${fid}${joueur ? '?mode=joueur' : ''}`;

/** Adds `target="_blank" rel="noopener"` to the external links of a rendered body (set by the panel, never by the server). */
function marquerExternes(racine: HTMLElement | null) {
  racine?.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
    if (estExterne(a.getAttribute('href') ?? '')) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  });
}

function Section({ section, joueur }: { section: SectionVue; joueur: boolean }) {
  const reserveMj = !joueur && section.audience !== undefined && etatAudience(section.audience) === 'mj';
  return (
    <section className="annexe-section" aria-label={section.titre}>
      <h3 className="annexe-section-titre">
        {section.titre}
        {reserveMj && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
      </h3>
      {section.html.trim() === '' ? <p className="annexe-vide">Rien d’écrit pour l’instant.</p> : <Markdown html={section.html} />}
    </section>
  );
}

/**
 * E-43, the annex panel (AD-annexe-2, AD-annexe-3): one sheet read the way E-9 reads it, its stack of followed links, no write control.
 * It knows no router: the frame (`annexe.tsx`) gives it the way out of the surface. `lireFn` is the read (stubbed in tests).
 */
/** May the last good read stay on screen when a re-read lost the connection (same address; across a change of mode only if it holds nothing for the GM). */
function gardable(dernier: { cle: string; joueur: boolean; fiche: FicheVue } | null, cle: string, joueur: boolean): boolean {
  if (!dernier) return false;
  if (dernier.cle === cle) return true;
  if (!joueur || dernier.joueur) return false;
  const base = (c: string) => c.split('?')[0];
  return base(dernier.cle) === base(cle) && dernier.fiche.sections.every((x) => x.audience?.joueursLisent === true && !x.html.includes('bloc-mj'));
}

export function PanneauAnnexe({
  fid,
  universRef,
  universRefs,
  joueur,
  onFermer,
  onOuvrirFiche,
  onQuitter,
  lireFn = lireApi,
  typesConnus,
}: {
  /** The sheet the panel opened on; another one replaces it (the caller changes `key`). */
  fid: Reference;
  /** The universe as the address says it (id or key): what the read and the way to E-9 use. */
  universRef: Reference;
  /** Every way the same universe is addressed (id and key), for the links of the body. */
  universRefs?: Reference[];
  /** A GM in Player mode: the read asks `?mode=joueur`. */
  joueur: boolean;
  onFermer: () => void;
  /** « Ouvrir la fiche »: leave for E-9 with the return. */
  onOuvrirFiche: (fid: Reference) => void;
  /** A link to another address of Kanevas. */
  onQuitter: (adresse: string) => void;
  lireFn?: Lire;
  typesConnus?: string[];
}) {
  const { types } = useTypes();
  const [pile, setPile] = useState<Reference[]>([fid]);
  const [essai, setEssai] = useState(0);
  const courant = pile[pile.length - 1]!;
  const cle = adresseLecture(universRef, courant, joueur);
  const [lu, setLu] = useState<{ cle: string; etat: Etat }>({ cle: '', etat: { k: 'chargement' } });
  const dernierOk = useRef<{ cle: string; joueur: boolean; fiche: FicheVue } | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const corps = useRef<HTMLDivElement>(null);
  const lireRef = useRef(lireFn);
  lireRef.current = lireFn;

  useEffect(() => {
    const c = new AbortController();
    let actif = true;
    const terminer = (etat: Etat) => {
      if (!actif) return;
      if (etat.k === 'ok') dernierOk.current = { cle, joueur, fiche: etat.fiche };
      setLu({ cle, etat });
    };
    (async () => {
      try {
        terminer({ k: 'ok', fiche: await lireRef.current<FicheVue>(cle, c.signal) });
      } catch (e) {
        if (!actif) return;
        const statut = e instanceof ErreurApi ? e.statut : -1;
        if (statut === 404 || statut === 403) {
          if (statut === 404 && joueur) {
            // Player mode: nothing readable by players, or no such sheet? Ask again as the GM (E-9 does).
            try {
              return terminer({ k: 'ok', fiche: await lireRef.current<FicheVue>(adresseLecture(universRef, courant, false), c.signal), aucuneVisible: true });
            } catch {
              /* the same silence */
            }
          }
          return terminer({ k: 'introuvable' });
        }
        // Lost connection on a re-read: the sheet on screen stays when it was read the same way, or when nothing in it is for the GM only.
        const garde = dernierOk.current;
        if (statut === 0 && garde && gardable(garde, cle, joueur)) return terminer({ k: 'ok', fiche: garde.fiche });
        terminer({ k: 'erreur' });
      }
    })();
    return () => {
      actif = false;
      c.abort();
    };
  }, [cle, essai, joueur, universRef, courant]);

  const etat: Etat = lu.cle === cle ? lu.etat : { k: 'chargement' };
  const fiche = etat.k === 'ok' ? etat.fiche : undefined;
  const titreAffiche = fiche?.titre ?? 'Fiche';

  // The focus goes to the title at the opening and when the sheet shown changes.
  useEffect(() => {
    titre.current?.focus({ preventScroll: true });
  }, [courant]);
  useEffect(() => {
    marquerExternes(corps.current);
  });

  const empiler = useCallback((ref: Reference) => setPile((p) => [...p, ref].slice(-MAX_PILE)), []);
  const surClic = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.('a');
    const href = a?.getAttribute('href');
    if (!a || !href || href.startsWith('#') || estExterne(href)) return;
    const ref = ficheDeAdresse(href, universRefs ?? [universRef], typesConnus ?? (types.length > 0 ? types.map((t) => t.type) : undefined));
    if (ref !== null) {
      e.preventDefault();
      e.stopPropagation();
      return empiler(ref);
    }
    if (href.startsWith('/')) {
      e.preventDefault();
      e.stopPropagation();
      onQuitter(href);
    }
  };

  const Icone = fiche ? iconeDuType(types, fiche.type) : BookOpen;
  const ouvrir = () => onOuvrirFiche(fiche?.id ?? courant);
  const visibles = fiche?.sections ?? [];

  return (
    <aside
      className="panneau-annexe"
      aria-label={`Fiche : ${titreAffiche}`}
      aria-busy={etat.k === 'chargement' || undefined}
      onKeyDown={(e) => {
        const dansBoite = e.target instanceof Element && e.target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null;
        if (e.key === 'Escape' && !dansBoite) {
          e.preventDefault();
          e.nativeEvent.stopPropagation();
          onFermer();
        }
      }}
    >
      <div className="annexe-tete">
        {pile.length > 1 && (
          <button type="button" className="bouton-icone" aria-label="Retour à la fiche précédente" title="Retour à la fiche précédente" onClick={() => setPile((p) => p.slice(0, -1))}>
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
        <BookOpen size={14} strokeWidth={1.75} aria-hidden="true" className="annexe-icone" />
        <h2 ref={titre} tabIndex={-1} className="annexe-titre" title={titreAffiche}>
          {etat.k === 'chargement' ? <span className="squelette annexe-titre-squelette" aria-hidden="true" /> : titreAffiche}
        </h2>
        <button type="button" className="bouton-icone" aria-label="Fermer" title="Fermer" onClick={onFermer}>
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <div className="annexe-corps" ref={corps} onClickCapture={surClic}>
        {etat.k === 'chargement' && (
          <div className="annexe-squelette" aria-hidden="true">
            <span className="squelette" /><span className="squelette" /><span className="squelette" />
          </div>
        )}
        {etat.k === 'erreur' && (
          <Alerte action={<Bouton petit onClick={() => setEssai((n) => n + 1)}>Réessayer</Bouton>}>Impossible de charger la fiche.</Alerte>
        )}
        {etat.k === 'introuvable' && <EtatVide titre="Introuvable." />}
        {fiche && (
          <>
            <p className="annexe-type"><Icone size={14} strokeWidth={1.75} aria-hidden="true" />{badgeFiche(types, fiche)}</p>
            <h3 className="annexe-fiche-titre">{fiche.titre}</h3>
            {etat.k === 'ok' && etat.aucuneVisible ? (
              <p className="annexe-vide">Aucune section n’est visible des joueurs.</p>
            ) : visibles.length === 0 ? (
              <p className="annexe-vide">Cette fiche n’a pas encore de section.</p>
            ) : (
              visibles.map((s) => <Section key={s.id} section={s} joueur={joueur} />)
            )}
          </>
        )}
      </div>
      <div className="annexe-pied">
        <Bouton variante="principal" icone={ArrowUpRight} onClick={ouvrir}>Ouvrir la fiche</Bouton>
      </div>
    </aside>
  );
}
