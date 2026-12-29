import { lancerLibre } from '../../../table/seance/journal/des';
import { JournalDeSeance } from '../../../table/seance/journal/journal';
import { estDite, type LigneDite, type LigneMontree } from '../../../table/seance/journal/lecture';
import { DesLibres, ToucheTable, type EntreeJournal } from '../../../table/seance/ui';
import { useCourse } from './contexte';
import { campDe, etapesDuJournal } from './lecture';
import { aRegler, court, nomDe, nomDuJet, recours, type ARegler } from './modele';
import { CLE_COURSE } from './presence';
import { Regler } from './regler-jets';

const coupDe = (l: LigneDite): string | null => {
  for (const x of l.entree.ecarts) { const m = /^\/coups\/([^/]+)$/.exec(x.chemin); if (m) return m[1]!; }
  return null;
};

/** What a line of the race still allows: another result, a crisis in the place of a blow. */
function Suite({ l }: { l: LigneDite }) {
  const c = useCourse();
  const { donnees, id, sorte } = l.entree;
  const nom = sorte.slice(CLE_COURSE.length + 1);
  if (!l.compte || c.etat.valide || c.fini) return null;
  const touches = [];
  const jet = typeof donnees.jet === 'string' && Object.hasOwn(c.etat.jets, donnees.jet) ? c.etat.jets[donnees.jet] : undefined;
  if (nom === 'trancher' && jet?.res) {
    const res = jet.res === 'fait' ? 'rate' : 'fait';
    touches.push(<ToucheTable key="changer" marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'trancher', donnees: { jet: donnees.jet, res } }, { remplace: id })}>{res === 'fait' ? 'Finalement réussi' : 'Finalement raté'}</ToucheTable>);
  }
  if ((nom === 'toucher' || nom === 'rater') && typeof donnees.tir === 'string' && c.etat.tirs[donnees.tir]?.res) {
    touches.push(<ToucheTable key="cible" marge="serree" onClick={() => c.memoire.tenue.changer({ panneau: { t: 'tir', tir: donnees.tir as string, remplace: id } })}>Changer</ToucheTable>);
  }
  const coup = coupDe(l);
  const r = coup === null ? null : recours(c, coup);
  if (coup !== null && r) {
    if (r.prise !== null) touches.push(<ToucheTable key="sans" marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'sans_crise', donnees: { crise: r.prise } })}>Reprendre le coup</ToucheTable>);
    if (r.crise) touches.push(<ToucheTable key="crise" marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'crise_a_la_place', donnees: { coup } })}>Une crise à la place</ToucheTable>);
    if (r.tenezBon) touches.push(<ToucheTable key="tenez" marge="serree" disabled={!c.libre} onClick={() => void c.jouer({ nom: 'crise_a_la_place', donnees: { coup, tenez_bon: true } })}>Tenez bon !</ToucheTable>);
  }
  return touches.length > 0 ? <div className="ts-crs-touches">{touches}</div> : null;
}

/** The journal at the right of the race: what is still to settle first, the first one open; each line keeps what it allows. */
export function JournalDeCourse() {
  const c = useCourse();
  const etapes = etapesDuJournal(c.journal.journal.lignes, c.cle, (n) => { const e = c.d?.etapes[n - 1]; return e ? `Étape ${n} · ${court(e)}` : `Étape ${n}`; });
  const attente = aRegler(c).map((x, i): EntreeJournal => {
    const v = c.etat.v[x.t === 'jet' ? x.jet.v : x.tir.v];
    return {
      cle: x.nom, acteur: { nom: nomDe(c, x.t === 'jet' ? x.jet.v : x.tir.v), camp: v ? campDe(v) : 'ennemi' },
      titre: x.t === 'jet' ? `${nomDuJet(x.jet)}${x.jet.contre === null ? '' : `, contre ${nomDe(c, x.jet.contre)}`}` : `${x.tir.nom}${x.tir.vise ? ', tir visé' : ''}`,
      // One keypad at a time: the next one opens once this one is settled.
      ...(i === 0 ? { suite: <Regler key={`${x.nom}.${x.manque}`} x={x as ARegler} /> } : { detail: 'Ensuite' }),
    };
  });
  return (
    <div className="ts-crs-suivi"><JournalDeSeance attente={attente} lieu={(l) => etapes.get(l.rang) ?? c.journal.lieu(l)}
      habiller={(m: LigneMontree) => (estDite(m.ligne) && m.ligne.entree.ou?.episode === c.cle && m.ligne.entree.sorte.startsWith(`${CLE_COURSE}:`) ? { suite: <Suite l={m.ligne} /> } : undefined)}
      des={<DesLibres onLancer={(jet) => void c.journal.tenue.jouer([lancerLibre(jet)])} />} /></div>
  );
}
