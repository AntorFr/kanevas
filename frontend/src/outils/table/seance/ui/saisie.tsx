import { Check, type LucideIcon } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from 'react';

/** A tick: someone takes part, or not. 26 px in a zone of 44; with `children`, the words beside it are touched too. */
export function Coche({ nom, cochee, onChange, disabled, children }: {
  /** Accessible name; the words beside it by default. */
  nom?: string;
  cochee: boolean;
  onChange: (cochee: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <button type="button" role="checkbox" className="ts-coche" aria-checked={cochee} aria-label={nom} disabled={disabled} onClick={() => onChange(!cochee)}>
      <i aria-hidden="true">{cochee && <Check size={18} strokeWidth={3} />}</i>
      {children !== undefined && <span>{children}</span>}
    </button>
  );
}

type CommunChamp = {
  /** Accessible name: the field shows its example, not a label. */
  nom: string;
  valeur: string;
  onChange: (valeur: string) => void;
  /** Shown while it is empty. */
  exemple?: string;
};

/** A line to write in: hollow, ringed while one types. 48 px. */
export function ChampTable({ nom, valeur, onChange, exemple, icone: Icone, outils, ...reste }: CommunChamp & {
  icone?: LucideIcon;
  /** A key at the end of the field (erase). */
  outils?: ReactNode;
  ref?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'placeholder' | 'className' | 'children' | 'aria-label'>) {
  return (
    <label className="ts-champ">
      {Icone && <Icone size={18} strokeWidth={1.75} aria-hidden="true" />}
      <input type="text" autoComplete="off" {...reste} aria-label={nom} placeholder={exemple} value={valeur} onChange={(e) => onChange(e.target.value)} />
      {outils}
    </label>
  );
}

/** A page to write on: the notes of the evening, in the reading face. */
export function ZoneTable({ nom, valeur, onChange, exemple, ...reste }: CommunChamp & { ref?: Ref<HTMLTextAreaElement> } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'placeholder' | 'className' | 'children' | 'aria-label'>) {
  return <textarea {...reste} className="ts-zone" aria-label={nom} placeholder={exemple} value={valeur} onChange={(e) => onChange(e.target.value)} />;
}
