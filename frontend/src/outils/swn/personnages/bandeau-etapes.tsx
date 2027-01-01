import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Bouton } from '../../../ui';

export interface Etape {
  nom: string;
  fait: boolean;
  /** Given where the step is played elsewhere: a link « choisir » while it is left. */
  onChoisir?: () => void;
  /** Given where the banner itself leads to the step (the creation): the whole step is a button. */
  onAller?: () => void;
  /** The step shown below, among the buttons. */
  courante?: boolean;
}

export interface BoitePoints {
  /** « libres », « Expert »… */
  genre: string;
  nombre: number;
  /** What the points are for: « toute compétence ». */
  usage: string;
}

/**
 * The step banner (docs/charte.md « BandeauEtapes »; E-45 levelling, the creation later): a sticky section named by its
 * title, numbered steps, boxes of points, « C'est fini » (inert while a step is left; it writes nothing) and the undoing
 * (the caller confirms it). The creation's steps are buttons, with no box and no action. It decides nothing: steps and points are the module's. While shown, the page's
 * `scroll-padding-top` covers it, so that a focused control is scrolled clear of it.
 */
export function BandeauEtapes({
  titre,
  etapes,
  points = [],
  onFini,
  annuler,
  alerte,
}: {
  titre: string;
  etapes: Etape[];
  points?: BoitePoints[];
  /** Without it there is no « C'est fini ». */
  onFini?: () => void;
  /** `enCours`: this write is in flight; `attente`: another one is. */
  annuler?: { libelle: string; onAnnuler: () => void; enCours?: boolean; attente?: boolean };
  /** A refusal or a lost connection, said first. */
  alerte?: ReactNode;
}) {
  const racine = useRef<HTMLElement>(null);
  const idReste = useId();
  const reste = etapes.some((e) => !e.fait);

  useEffect(() => {
    const el = racine.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const page = document.documentElement;
    const avant = page.style.scrollPaddingTop;
    // The frame's header grows with its banners (connection lost, player mode). It is read itself: `--h-entete`, which places
    // the banner, may be written after this observer has run.
    const entete = el.closest('.cadre-documents')?.querySelector<HTMLElement>('.entete-documents');
    const haut = (e: HTMLElement) => parseFloat(getComputedStyle(e).top) || 0;
    const mesurer = () => {
      page.style.scrollPaddingTop = `${el.offsetHeight + (entete ? haut(entete) + entete.offsetHeight : haut(el))}px`;
    };
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    if (entete) observateur.observe(entete);
    mesurer();
    return () => {
      observateur.disconnect();
      page.style.scrollPaddingTop = avant;
    };
  }, []);

  return (
    <section ref={racine} className={`bandeau-etapes${onFini || annuler ? '' : ' sans-gestes'}`} aria-label={titre}>
      {alerte && <div className="bandeau-etapes-alerte">{alerte}</div>}
      <div className="bandeau-etapes-tete">
        <h2>{titre}</h2>
        <ol>
          {etapes.map((e, i) => {
            const contenu = (
              <>
                <span className="bandeau-etapes-rond" aria-hidden="true">{e.fait ? '✓' : i + 1}</span>
                <span>
                  {e.nom}
                  <span className="pj-cache">{e.fait ? ', fait' : ', à faire'}</span>
                </span>
              </>
            );
            return (
              <li key={e.nom} className={`${e.fait ? 'faite' : 'a-faire'}${e.onAller ? ' touchable' : ''}`}>
                {e.onAller ? (
                  <button type="button" className="bandeau-etapes-aller" aria-current={e.courante ? 'step' : undefined} onClick={e.onAller}>
                    {contenu}
                  </button>
                ) : (
                  contenu
                )}
                {!e.fait && e.onChoisir && (
                  <button type="button" className="bandeau-etapes-choisir" aria-label={`choisir : ${e.nom}`} onClick={e.onChoisir}>
                    choisir
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {points.length > 0 && (
        <div className="bandeau-etapes-points" role="status">
          {points.map((p) => (
            <div key={p.genre} className={`bandeau-etapes-boite${p.nombre === 0 ? ' vide' : ''}`}>
              <b>{p.nombre}</b>{' '}
              <span>
                <b>{p.genre}</b> <small>{p.usage}</small>
              </span>
            </div>
          ))}
        </div>
      )}
      {(onFini || annuler) && (
        <div className="bandeau-etapes-actions">
          {onFini && (
            <Bouton variante="principal" disabled={reste} aria-describedby={reste ? idReste : undefined} onClick={onFini}>
              C'est fini
            </Bouton>
          )}
          {onFini && reste && <span id={idReste} className="pj-cache">Il reste des étapes</span>}
          {annuler && (
            <Bouton petit ecrit enCours={annuler.enCours} disabled={annuler.attente} onClick={annuler.onAnnuler}>
              {annuler.libelle}
            </Bouton>
          )}
        </div>
      )}
    </section>
  );
}
