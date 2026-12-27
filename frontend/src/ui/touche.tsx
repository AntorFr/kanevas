import type { ReactNode } from 'react';

import './touche.css';

/** Key (charte, « Key »): a keycap shown as decoration, never focusable. */
export function Touche({ children }: { children: ReactNode }) {
  return <kbd className="touche">{children}</kbd>;
}
