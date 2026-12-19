import { Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useVue } from '../../cadre-contexte';
import { Pastille } from '../../ui';
import { badgeFiche, iconeDuType, marqueDe, useTypes } from '../../types-contexte';
import { MarqueDisparu, classeDisparu } from './marque';
import { MarqueOrigine } from './marque-personnalise';
import type { Fiche } from './types';
import { StatutAventure } from './statut';

/** An illustration the browser can draw: a file of the library or the live image of a body. */
export type IllustrationImage = Extract<NonNullable<Fiche['illustration']>, { jeton: string } | { vivante: true }>;

/** The image of an illustration, if it has one (never the closed, waiting or orphan states). */
export const illustrationImage = (ill: Fiche['illustration'] | undefined): IllustrationImage | null =>
  ill && ('jeton' in ill || 'vivante' in ill) ? ill : null;

/** Side asked of a live image: twice the displayed height, up to the next multiple of 64, within 64..2048. */
export const coteImage = (hauteur: number): number => Math.max(64, Math.min(2048, Math.ceil((2 * hauteur) / 64) * 64));

/**
 * The one address of an illustration image. A file: the token makes a replaced image reload and a kept one cache.
 * A live image: the body's route with the side it is drawn at (`cote`, see `coteImage`).
 */
export function adresseIllustration(universId: number | string, ill: IllustrationImage, cote = 2048): string {
  if ('vivante' in ill) return `${ill.adresse}?cote=${cote}`;
  return `/api/univers/${universId}/fichiers/${ill.id}?v=${encodeURIComponent(ill.jeton)}`;
}

/** Key that changes when the image does (a file's token, a live image's address): resets a « broken image » memo. */
export const cleImage = (ill: IllustrationImage): string => ('vivante' in ill ? ill.adresse : ill.jeton);

/** The first letter of a title, article set aside (« Le Gué-aux-Saules » → « G »). */
export function initiale(titre: string): string {
  const sans = titre.trim().replace(/^(le |la |les |l['’])/i, '');
  return ([...(sans || titre.trim())][0] ?? '?').toUpperCase();
}

export const PHRASE_MJ_SEUL = "Aucune section n'est visible des joueurs.";

/**
 * The « MJ seul » badge of a whole sheet (B-57) and the sentence it writes on focus or touch.
 * Nothing unless the server said `visibleJoueurs: false` (it says nothing to a player or in player mode).
 * `badge` goes where the badge stands, `aide` under the title or the line.
 */
export function useMJSeul(
  fiche: Pick<Fiche, 'visibleJoueurs'>,
  reserver = false,
): { badge: ReactNode; aide: ReactNode } {
  const [lue, setLue] = useState(false);
  const { mode } = useVue();
  if (mode === 'joueur' || fiche.visibleJoueurs !== false) return { badge: null, aide: null };
  return {
    badge: (
      <span
        className="mj-seul"
        role="img"
        tabIndex={0}
        title={PHRASE_MJ_SEUL}
        aria-label={PHRASE_MJ_SEUL}
        onFocus={() => setLue(true)}
        onBlur={() => setLue(false)}
        onClick={(e) => {
          e.preventDefault();
          setLue(true);
        }}
      >
        <Pastille sens="secrete" icone={Lock}>
          <span className="mj-seul-texte">MJ seul</span>
        </Pastille>
      </span>
    ),
    // `reserver`: the line keeps its place while unread, so the layout does not move on blur (a click
    // landing on what was below would be lost between mousedown and mouseup).
    aide: lue ? (
      <span className="aide-mj-seul" role="status">
        {PHRASE_MJ_SEUL}
      </span>
    ) : reserver ? (
      <span className="aide-mj-seul reservee" aria-hidden="true">
        {'\u00a0'}
      </span>
    ) : null,
  };
}

/** Fallback thumbnail: dotted flat, the initial, the type icon. Never an empty frame. */
function Repli({ fiche }: { fiche: Fiche }) {
  const { types } = useTypes();
  const Icone = iconeDuType(types, fiche.type);
  const marque = marqueDe(types, fiche);
  if (marque) {
    return (
      <span className="repli">
        <MarqueDisparu mot={marque.mot} Icone={marque.Icone} seul />
      </span>
    );
  }
  return (
    <span className="repli">
      <span className="puce-type" aria-hidden="true">
        <Icone size={14} strokeWidth={1.75} />
      </span>
      <span className="initiale" aria-hidden="true">
        {initiale(fiche.titre)}
      </span>
    </span>
  );
}

const HAUTEUR_CARTE = 220;

/** A card of the grid of E-8: a link to the sheet, thumbnail (or fallback), title, PJ / PNJ for a character. */
export function CarteFiche({ universId, fiche, gestion = false, onChange }: {
  universId: number | string;
  fiche: Fiche;
  gestion?: boolean;
  onChange?: (fiche: Fiche) => void;
}) {
  const { types } = useTypes();
  const ill = illustrationImage(fiche.illustration);
  const jeton = ill ? cleImage(ill) : undefined;
  const [ko, setKo] = useState<string>();
  const mjSeul = useMJSeul(fiche);
  const image = jeton !== undefined && ko !== jeton;
  const marque = marqueDe(types, fiche);
  const carte = (
    <Link className="carte" to={`/univers/${universId}/fiche/${fiche.id}`}>
      <span className={`vue${classeDisparu(marque)}`}>
        {image ? (
          <img
            src={adresseIllustration(universId, ill!, coteImage(HAUTEUR_CARTE))}
            alt=""
            width={600}
            height={450}
            loading="lazy"
            decoding="async"
            onError={() => setKo(jeton)}
          />
        ) : (
          <Repli fiche={fiche} />
        )}
        {marque && image && <MarqueDisparu mot={marque.mot} Icone={marque.Icone} />}
      </span>
      <span className="pied-carte">
        <span className="titre" title={fiche.titre}>
          {fiche.titre}
        </span>
        <MarqueOrigine fiche={fiche} />
        {fiche.type === 'personnage' && (
          <span className={`badge-type${fiche.charge.pj ? ' pj' : ''}`}>{badgeFiche(types, fiche)}</span>
        )}
      </span>
      {mjSeul.badge && <span className="pastille-carte">{mjSeul.badge}</span>}
      {mjSeul.aide}
      {fiche.type !== 'aventure' && fiche.sousType && (
        <span className="sous-type" title={fiche.sousType}>
          {fiche.sousType}
        </span>
      )}
    </Link>
  );
  if (fiche.type !== 'aventure') return carte;
  // The menu is beside the link: no nested interactive controls, including for keyboard users.
  return (
    <div className="carte-aventure">
      {carte}
      <div className="details-aventure">
        {fiche.sousType && <span className="sous-type" title={fiche.sousType}>{fiche.sousType}</span>}
        <StatutAventure universId={universId} fiche={fiche} gestion={gestion} onChange={onChange} />
      </div>
    </div>
  );
}

/** Loading of the grid: ten skeleton cards (two rows on desktop) and the sentence. */
export function ChargementGrille({ texte }: { texte: string }) {
  return (
    <div role="status" className="chargement-liste">
      <ul className="grille-fiches squelettes" aria-hidden="true">
        {[70, 52, 64, 46, 58, 40, 66, 50, 60, 44].map((l, i) => (
          <li key={i}>
            <span className="squelette cadre" />
            <span className="squelette trait" style={{ width: `${l}%` }} />
          </li>
        ))}
      </ul>
      <p className="squelette-texte">{texte}</p>
    </div>
  );
}
