import type { ElementPropre } from '../../../table/seance/ui';
import { PropreSeance } from '../../../table/seance/ui';
import { useTitreSeance } from './commun';
import { surFil, useGestes } from './gestes';
import { propresA, signe } from './lecture';
import { useMonde } from './monde';

/** What this session adds to someone: the counters kept for each character, and what to remember about them. Empty, there is no block. */
export function PropreA({ participant, nom }: { participant: string; nom: string }) {
  const monde = useMonde();
  const titre = useTitreSeance();
  const { faire, ouvert } = useGestes();
  const { compteurs, rappels } = propresA(monde, participant);
  const elements: ElementPropre[] = compteurs.map(({ cle, donnees: d, valeur }) => {
    const fixer = (n: number) => { if (ouvert && n !== valeur) void faire(`${d.nom}, ${nom} : ${signe(n - valeur)}`, surFil('compteur', { sur: cle, delta: n - valeur, participant })); };
    const mot = d.sauf?.find((s) => s.participant === participant)?.mot;
    const seuil = [...(d.seuils ?? [])].sort((a, b) => b.a - a.a).find((s) => valeur >= s.a);
    return {
      cle, nom: d.nom, famille: 'comp', ...(d.jet ? { precision: `1d${d.jet.faces}` } : {}),
      ...(seuil || d.jet ? { aide: seuil?.texte ?? d.jet!.dit } : {}),
      forme: mot !== undefined ? { type: 'texte', texte: mot }
        : d.presentation === 'case' && (d.max ?? 1) === 1 ? { type: 'case', oui: valeur > 0, onBasculer: () => fixer(valeur > 0 ? 0 : 1) }
        : { type: d.presentation === 'jauge' ? 'jauge' : 'compteur', valeur, ...(d.max === undefined ? {} : { max: d.max }), onFixer: fixer },
    };
  });
  return <PropreSeance seance={titre} elements={[...elements, ...rappels.map(({ cle, donnees: d }): ElementPropre => ({ cle, nom: d.titre, famille: 'ident', forme: { type: 'texte', texte: d.texte } }))]} />;
}
