import { useId, useState, type FormEvent } from 'react';

import { ToucheTable } from './touche-table';

/** A number that means something before it is touched: the face that wins, the crash. `mot` is written under it: never the hue alone. */
export interface MarqueNombre { sens: 'bon' | 'alerte'; mot?: string }

/**
 * A number, in one touch: a grid of keys (damage, the die read on the table), and a box for the ones beyond. Each touch acts at once,
 * unless `choisi` is given: the key then keeps its state.
 */
export function ClavierNombre({ nom, de = 1, a = 20, colonnes = 5, hauteur = 56, choisi, marques, dit = String, onChoisir, autre, disabled }: {
  nom: string;
  de?: number;
  a?: number;
  colonnes?: number;
  /** 56 px, or 48 where the place is short. */
  hauteur?: 48 | 56;
  /** The number held; `null`, none yet. Absent, the keys have no such state. */
  choisi?: number | null;
  marques?: Readonly<Record<number, MarqueNombre>>;
  /** Accessible name of a key: « 7 dégâts ». */
  dit?: (n: number) => string;
  onChoisir: (n: number) => void;
  /** Also offers to type another number, up to this one. */
  autre?: number;
  disabled?: boolean;
}) {
  return (
    <div className="ts-clavier" role="group" aria-label={nom}>
      <div className={hauteur === 48 ? 'ts-clavier-touches ts-bas' : 'ts-clavier-touches'} style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))` }}>
        {Array.from({ length: Math.max(0, a - de + 1) }, (_, i) => de + i).map((n) => {
          const m = marques?.[n];
          return (
            <ToucheTable key={n} forme="libre" variante={m?.sens === 'alerte' ? 'danger' : 'neutre'} className={m?.sens === 'bon' ? 'ts-nombre ts-bon' : 'ts-nombre'} nom={`${dit(n)}${m?.mot ? `, ${m.mot}` : ''}`}
              choisie={choisi === undefined ? undefined : choisi === n} disabled={disabled} onClick={() => onChoisir(n)}>
              {n}{m?.mot && <small>{m.mot}</small>}
            </ToucheTable>
          );
        })}
      </div>
      {autre !== undefined && <AutreNombre maximum={autre} minimum={de} dit={nom} valeur={choisi !== undefined && choisi !== null && (choisi > a || choisi < de) ? choisi : undefined} disabled={disabled} onChoisir={onChoisir} />}
    </div>
  );
}

/** The number that has no key. It goes with « Valider » or Enter, never by leaving the box: a key touched next would act twice. */
function AutreNombre({ minimum, maximum, dit, valeur, disabled, onChoisir }: { minimum: number; maximum: number; dit: string; valeur?: number; disabled?: boolean; onChoisir: (n: number) => void }) {
  const [brut, setBrut] = useState('');
  const [refus, setRefus] = useState(false);
  const id = useId();
  function valider(e: FormEvent) {
    e.preventDefault();
    const texte = brut.trim();
    if (!/^\d{1,9}$/.test(texte) || Number(texte) < minimum || Number(texte) > maximum) return setRefus(true);
    setRefus(false);
    setBrut('');
    onChoisir(Number(texte));
  }
  return (
    <form className="ts-autre-nombre" onSubmit={valider}>
      <label htmlFor={id}>Autre nombre</label>
      <input id={id} className="ts-autre-saisie" type="text" inputMode="numeric" autoComplete="off" aria-label={`${dit} : autre nombre`} aria-invalid={refus || undefined} disabled={disabled} placeholder={valeur === undefined ? undefined : String(valeur)} value={brut}
        onChange={(e) => { setBrut(e.target.value); setRefus(false); }} />
      <ToucheTable marge="serree" disabled={disabled || brut.trim() === ''} onClick={(e) => e.currentTarget.form?.requestSubmit()}>Valider</ToucheTable>
      {refus && <span className="ts-refus" role="alert">Entre {minimum} et {maximum}.</span>}
    </form>
  );
}
