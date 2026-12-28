import { Crown, Eye, LockKeyhole, User } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';

import { useVue, type ModeVue } from '../cadre-contexte';
import { BoutonIcone } from '../ui';
import { TELEPHONE, useMedia } from './media';

const MODES: { mode: ModeVue; mot: string; icone: typeof Eye }[] = [
  { mode: 'mj', mot: 'MJ', icone: LockKeyhole },
  { mode: 'joueur', mot: 'Joueur', icone: Eye },
];

/** « Mode MJ » / « Mode Joueur » (« MJ » / « Joueur » on a phone), a radio group the arrows move. */
export function BasculeMode({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useVue();
  const telephone = useMedia(TELEPHONE);
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  // The shape can change under the focus (a player's row is shorter): the new control takes it over. React mutes the blur a
  // node fires while a commit removes it, so `focalise` still says the toggle held the focus.
  const compacte = telephone || compact;
  const seul = useRef<HTMLButtonElement>(null);
  const focalise = useRef(false);
  const suivi = { onFocus: () => { focalise.current = true; }, onBlur: () => { focalise.current = false; } };
  useLayoutEffect(() => {
    if (focalise.current) (compacte ? seul.current : boutons.current[MODES.findIndex((m) => m.mode === mode)])?.focus();
    // Only a change of shape moves the focus; within a shape the arrows and the click place it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compacte]);
  const touche = (e: React.KeyboardEvent, i: number) => {
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const n = (i + delta + MODES.length) % MODES.length;
    setMode(MODES[n]!.mode);
    boutons.current[n]?.focus();
  };
  if (compacte) {
    // A phone, or a surface's row that would squeeze the pill: one icon button, the GM's mode as a pressed state.
    // In a surface's row (`compact`) it keeps the mode's colours, so the GM sees that secrets are on screen.
    const joueur = mode === 'joueur';
    return (
      <BoutonIcone
        {...suivi}
        ref={seul}
        etiquette={joueur ? 'Mode Joueur' : 'Mode MJ'}
        icone={compact ? (joueur ? Eye : LockKeyhole) : joueur ? User : Crown}
        aria-pressed={joueur}
        data-mode={compact ? mode : undefined}
        onClick={() => setMode(joueur ? 'mj' : 'joueur')}
      />
    );
  }
  return (
    <div className="mode" role="radiogroup" aria-label="Mode d’affichage">
      {MODES.map((m, i) => (
        <button
          key={m.mode}
          ref={(el) => {
            boutons.current[i] = el;
          }}
          {...suivi}
          type="button"
          role="radio"
          className={m.mode}
          aria-checked={mode === m.mode}
          aria-label={`Mode ${m.mot}`}
          tabIndex={mode === m.mode ? 0 : -1}
          onClick={() => setMode(m.mode)}
          onKeyDown={(e) => touche(e, i)}
        >
          <m.icone size={14} strokeWidth={1.75} aria-hidden="true" />
          <span aria-hidden="true">
            <span className="lib-long">Mode </span>
            {m.mot}
          </span>
        </button>
      ))}
    </div>
  );
}
