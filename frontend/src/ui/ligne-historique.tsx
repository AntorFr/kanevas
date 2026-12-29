import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Pastille } from './composants';

/**
 * History line (charte, « Ligne d'historique », E-24): a row without frame, the date, who and by which way,
 * the sheet and what changed. The change label opens the detail; the sheet link is a second link, never nested.
 * The origin is carried by its word and its icon. The screen gives the content, this draws it.
 */
export function ListeHistorique({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <ul className="liste-historique" aria-label={etiquette}>
      {children}
    </ul>
  );
}

export function LigneHistorique({
  date,
  dateLisible,
  contributeur,
  via,
  origine,
  fiche,
  libelle,
  vers,
  courante,
  tronque,
}: {
  /** ISO instant, for `<time dateTime>`. */
  date: string;
  dateLisible: string;
  contributeur: string;
  /** « via Foundry », « assistant », « import · lot 3 ». */
  via?: string;
  origine: { mot: string; icone: LucideIcon };
  /** Absent for a character's line (E-45): no sheet link, the label is plain text, no « Restaurer ». Without `vers`: the sheet is deleted, its title shown as plain text with its pastille. */
  fiche?: { vers?: string; titre: string; /** The pastille of a title with no link: « supprimée » by default, « supprimé » for a character. */ mot?: string };
  libelle: string;
  /** Address of the detail; without it the label is plain text (a line with no detail screen, E-40). */
  vers?: string;
  courante?: boolean;
  /** Long names are cut with an ellipsis, the full text in `title` (E-40). */
  tronque?: boolean;
}) {
  return (
    <li className={`ligne-historique${tronque ? ' tronque' : ''}`}>
      <time dateTime={date} className="ligne-historique-date">
        {dateLisible}
      </time>
      <div className="ligne-historique-corps">
        <div className="ligne-historique-qui">
          <b title={tronque ? contributeur : undefined}>{contributeur}</b>
          {via && (
            <span className="ligne-historique-via" title={tronque ? via : undefined}>
              {via}
            </span>
          )}
          <Pastille sens="neutre" icone={origine.icone}>
            {origine.mot}
          </Pastille>
        </div>
        <div className="ligne-historique-quoi">
          {fiche === undefined ? null : fiche.vers ? (
            <Link className="ligne-historique-fiche" to={fiche.vers} title={tronque ? fiche.titre : undefined}>
              {fiche.titre}
            </Link>
          ) : (
            <span className="ligne-historique-supprimee">
              <span className="ligne-historique-titre" title={tronque ? fiche.titre : undefined}>
                {fiche.titre}
              </span>{' '}
              <Pastille sens="neutre">{fiche.mot ?? 'supprimée'}</Pastille>
            </span>
          )}
          {fiche !== undefined && <span aria-hidden="true">—</span>}
          {vers === undefined ? (
            <span className="ligne-historique-detail">{libelle}</span>
          ) : (
            <Link className="ligne-historique-detail" to={vers} aria-current={courante ? 'true' : undefined}>
              {libelle}
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}
