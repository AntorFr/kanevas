import { Play, Square } from 'lucide-react';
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
}: {
  nom: string;
  vers: string;
  meta: string[];
  pastilles?: ReactNode;
  joue: boolean;
  onBasculer: () => void;
}) {
  return (
    <li className={`ligne-son${joue ? ' joue' : ''}`}>
      <BoutonIcone
        etiquette={joue ? `Arrêter ${nom}` : `Écouter ${nom}`}
        infobulle={joue ? 'Arrêter' : 'Écouter'}
        icone={joue ? Square : Play}
        aria-pressed={joue}
        onClick={onBasculer}
      />
      <div className="ligne-son-corps">
        <Link className="ligne-son-nom tronque" to={vers} title={nom}>
          {nom}
        </Link>
        {meta.length > 0 && <div className="ligne-son-meta">{meta.join(' · ')}</div>}
      </div>
      {pastilles && <div className="ligne-son-pastilles">{pastilles}</div>}
    </li>
  );
}
