import { ToucheTable } from './touche-table';

/** A fact of the scene, acquired or not (a clue, a point copied): a key, then pushed in and turquoise. A touch gives it back. */
export function Repere({ nom, acquis, mots = ['pas encore', 'trouvé'], onChange, disabled }: {
  nom: string;
  acquis: boolean;
  /** What is written under the name: not yet, then acquired. */
  mots?: readonly [string, string];
  onChange: (acquis: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <ToucheTable variante="repere" className="ts-fait" choisie={acquis} precision={mots[acquis ? 1 : 0]} disabled={disabled} onClick={() => onChange(!acquis)}>
      {nom}
    </ToucheTable>
  );
}
