import { Component, createRef, type CSSProperties } from 'react';

import type { VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { PLANCHER_CQH, mesurerFile, type FormeOrdre } from './mesures';
import { immobile } from './passage';
import { Visage } from './visage';

/** One head of an order, as a module gives it to `OrdreJoueurs`. */
export interface TeteOrdre {
  /** What follows it from a turn to the next: a `pid` or an alias, unique in the order. */
  cle: string;
  /** `null`: the players do not know the name, none is written. */
  nom: string | null;
  /** The address of its picture; `null` draws a shape. */
  image: string | null;
  /** On the side of the players. */
  aNous: boolean;
  /** Out of the fight: greyed, still in its place. */
  hors?: boolean;
}

export interface PropsOrdre {
  /** In the order of the round. */
  tetes: readonly TeteOrdre[];
  /** The index of who plays; `null` when it is not said (someone hidden plays): « À suivre ». */
  tour: number | null;
  round: number;
  forme?: FormeOrdre;
  calme: boolean;
}

/** The heads of an order from the references a view carries and its directory. A reference the directory does not name keeps its shape. */
export const tetesDe = (liste: readonly { qui: string; a_nous?: boolean; a_terre?: boolean }[], annuaire: VueTable['annuaire'], adresseMedia: (jeton: string) => string): TeteOrdre[] =>
  liste.map(({ qui, a_nous, a_terre }) => {
    const connu = Object.hasOwn(annuaire, qui) ? annuaire[qui]! : { nom: null, media: null };
    return { cle: qui, nom: connu.nom, image: connu.media === null ? null : adresseMedia(connu.media), aNous: a_nous === true, ...(a_terre ? { hors: true } : {}) };
  });

const NUMERO = /^(.*\S)\s+(\d+)$/;
/**
 * The names under the cards: the first word of a person; a ship keeps its own, without its article. The ships of ONE numbered flight
 * have their number alone; with two flights, a number would not say which.
 */
export function nomsDeFile(noms: readonly (string | null)[], forme: FormeOrdre): string[] {
  if (forme !== 'vaisseaux') return noms.map((n) => n?.split(' ')[0] ?? '');
  const vols = noms.flatMap((n) => NUMERO.exec(n ?? '')?.[1] ?? []);
  const seul = vols.length > 1 && new Set(vols).size === 1;
  return noms.map((n) => (seul && NUMERO.exec(n ?? '')?.[2]) || (n ?? '').replace(/^(La |Le |Les |L[’'])/, ''));
}

interface Place { boite: DOMRect; grande: boolean }
type Avant = Map<string, Place> | null;
const DUREE = 1000;

/**
 * An order of play on the players' screen: who plays, very large, with their name; to the right the ones who follow, in a row that
 * always fits. A line stands before the first one of the next round. Only what is given is drawn: no hit points, no rank, no secret.
 *
 * It is not tied to a game: the module of a fight calls it from its `vueJoueurs`. When the turn passes, the large card shrinks and goes
 * to the end of the row, the others move up by one place. Interrupted by a second change, the movement starts again from where it is.
 */
export class OrdreJoueurs extends Component<PropsOrdre> {
  private readonly racine = createRef<HTMLDivElement>();

  private cartes(): HTMLElement[] {
    return [...(this.racine.current?.querySelectorAll<HTMLElement>('[data-tsj-cle]') ?? [])];
  }

  getSnapshotBeforeUpdate(avant: PropsOrdre): Avant {
    if (this.props.calme || immobile() || !this.racine.current?.animate) return null;
    if (avant.tetes === this.props.tetes && avant.tour === this.props.tour) return null;
    return new Map(this.cartes().map((c) => [c.dataset.tsjCle!, { boite: c.getBoundingClientRect(), grande: c.classList.contains('tsj-tete') }]));
  }

  componentDidUpdate(_avant: PropsOrdre, _etat: unknown, places: Avant): void {
    const racine = this.racine.current;
    if (!places || !racine) return;
    const unite = racine.getBoundingClientRect().height / 100;
    for (const c of this.cartes()) for (const e of [c, c.parentElement!]) for (const a of e.getAnimations()) if (!('animationName' in a)) a.cancel();
    const arrivees = this.cartes().map((carte) => ({ carte, boite: carte.getBoundingClientRect() }));
    arrivees.forEach(({ carte, boite }, rang) => {
      const depart = places.get(carte.dataset.tsjCle!);
      const grande = carte.classList.contains('tsj-tete');
      const li = grande ? carte : carte.parentElement!;
      if (!depart) {
        li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300, fill: 'backwards' });
        return;
      }
      const x = depart.boite.left - boite.left;
      const y = depart.boite.top - boite.top;
      const z = depart.boite.width / boite.width;
      if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(z - 1) < 0.01) return;
      const la = `translate(${x}px, ${y}px) scale(${z})`;
      carte.style.transformOrigin = '0 0';
      if (depart.grande && !grande) {
        // It goes to the end of the row, over the others.
        const haut = -17 * unite;
        li.animate([{ zIndex: 3 }, { zIndex: 3 }], { duration: DUREE });
        carte.nextElementSibling?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: DUREE });
        carte.animate([
          { transform: la, easing: 'cubic-bezier(.5,0,.7,.6)' },
          { transform: `translate(${x * 0.72}px, ${haut}px) scale(1.35)`, offset: 0.36, easing: 'cubic-bezier(.3,.4,.5,1)' },
          { transform: `translate(0, ${haut * 0.55}px) scale(1.2)`, offset: 0.78, easing: 'cubic-bezier(.4,0,.3,1)' },
          { transform: 'none' },
        ], { duration: DUREE });
      } else if (grande) {
        carte.animate([{ transform: la, zIndex: 2 }, { transform: 'none', zIndex: 2 }], { duration: DUREE * 0.7, delay: DUREE * 0.16, easing: 'cubic-bezier(.3,0,.1,1)', fill: 'backwards' });
      } else {
        (Math.abs(z - 1) < 0.01 ? li : carte).animate([{ transform: la }, { transform: 'none' }], { duration: DUREE * 0.55, delay: DUREE * 0.22 + rang * 28, easing: 'cubic-bezier(.3,0,.1,1)', fill: 'backwards' });
      }
    });
    racine.querySelector('.tsj-reprise')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 0.8 }], { duration: DUREE });
    racine.querySelector('.tsj-ordre-nom')?.animate([{ opacity: 0, transform: `translateX(${-4 * unite}px)` }, { opacity: 1, transform: 'none' }], { duration: DUREE * 0.4, delay: DUREE * 0.58, easing: 'ease-out', fill: 'backwards' });
  }

  render() {
    const { tetes, tour, round, forme = 'personnes' } = this.props;
    const joue = tour === null ? undefined : tetes[tour];
    // Someone hidden plays: the row starts from the first of the round, and says nothing of where it stands.
    const depart = joue ? tour! : 0;
    const suivent = tetes.map((_, i) => (depart + i) % tetes.length).slice(joue ? 1 : 0);
    // Of the whole order: who plays may be one of the flight.
    const courts = nomsDeFile(tetes.map((t) => t.nom), forme);
    const noms = suivent.map((i) => courts[i]!);
    const { hauteur, serree } = mesurerFile(suivent.map((i, n) => ({ aNous: tetes[i]!.aNous, nom: noms[n]! })), forme, !joue);
    const corps = Math.max(PLANCHER_CQH, Math.min(13, 170 / (joue?.nom?.length ?? 1)));
    return (
      <div className={`tsj-ordre${forme === 'vaisseaux' ? ' tsj-ordre-large' : ''}`} ref={this.racine}>
        <div className="tsj-ordre-ligne">
          {joue && <Visage key={joue.cle} cle={joue.cle} src={joue.image} forme={forme} classe={`tsj-tete${joue.aNous ? ' tsj-nous' : ''}`} />}
          <div className="tsj-ordre-droite">
            <div className="tsj-ordre-nom" style={{ '--tsj-corps': `${corps}cqh` } as CSSProperties}>
              {joue ? joue.nom !== null && <b>{joue.nom}</b> : <b>À suivre</b>}
              <small>Round {round}</small>
            </div>
            <ul className={`tsj-file${serree ? ' tsj-serree' : ''}`} style={{ '--tsj-s': `${hauteur.toFixed(2)}cqh` } as CSSProperties}>
              {suivent.flatMap((i, n) => {
                const t = tetes[i]!;
                const carte = (
                  <li key={t.cle}>
                    <Visage cle={t.cle} src={t.image} forme={forme} classe={[t.aNous && 'tsj-nous', t.hors && 'tsj-hors'].filter(Boolean).join(' ') || undefined} />
                    {!serree && noms[n] !== '' && <b>{noms[n]}</b>}
                  </li>
                );
                return i === 0 && joue ? [<li key="reprise" className="tsj-reprise" aria-hidden="true" />, carte] : [carte];
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }
}
