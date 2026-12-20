import { Play, Square, VolumeX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { BoutonIcone } from './composants';
import './ligne-son.css';

/** Framed list of sound rows (charte, « Ligne de son »): a `ul` of `li`. */
export function ListeSons({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <ul className="liste-sons" aria-label={etiquette}>
      {children}
    </ul>
  );
}

/**
 * Sound row (charte, « Ligne de son »; E-31): the play/stop button, the name (a link to E-32), a line of meta
 * under it, then the pills. The row is not clickable as a whole: the button plays or stops, the link opens.
 */
export function LigneSon({
  nom,
  vers,
  meta,
  pastilles,
  joue,
  onBasculer,
  commandes,
  pied,
  absent,
}: {
  nom: string;
  /** E-32 address; without it (a section entry, a choice row) the name is plain text, with no type pill by the caller. */
  vers?: string;
  meta: string[];
  pastilles?: ReactNode;
  joue: boolean;
  onBasculer?: () => void;
  /** Controls at the end of the row (section entry: ↑ ↓ « Modifier » « Retirer »; choice row: « Choisir »). */
  commandes?: ReactNode;
  /** Text under the row that wraps (the instruction of an entry, a refusal). */
  pied?: ReactNode;
  /** A missing or removed sound: nothing plays, a `volume-x` mark stands where the button would be, dashed rule. */
  absent?: boolean;
}) {
  return (
    <li className={`ligne-son${joue ? ' joue' : ''}${absent ? ' absent' : ''}`}>
      {absent ? (
        <span className="ligne-son-absent" aria-hidden="true">
          <VolumeX size={16} strokeWidth={1.75} />
        </span>
      ) : (
        onBasculer && (
          <BoutonIcone
            etiquette={joue ? `Arrêter ${nom}` : `Écouter ${nom}`}
            infobulle={joue ? 'Arrêter' : 'Écouter'}
            icone={joue ? Square : Play}
            aria-pressed={joue}
            onClick={onBasculer}
          />
        )
      )}
      <div className="ligne-son-corps">
        {vers ? (
          <Link className="ligne-son-nom tronque" to={vers} title={nom}>
            {nom}
          </Link>
        ) : (
          <span className="ligne-son-nom tronque" title={nom}>
            {nom}
          </span>
        )}
        {meta.length > 0 && <div className="ligne-son-meta">{meta.join(' · ')}</div>}
      </div>
      {pastilles && <div className="ligne-son-pastilles">{pastilles}</div>}
      {commandes && <div className="ligne-son-commandes">{commandes}</div>}
      {pied && <div className="ligne-son-pied">{pied}</div>}
    </li>
  );
}
