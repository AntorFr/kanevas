/**
 * The bar of experience of E-45, filled in proportion (100 % at most). Silent for a screen reader: the text beside it says
 * the same figures. `variante="charge"` is the shorter, family-coloured bar of a load.
 */
export function BarreXp({ valeur, total, variante }: { valeur: number; total: number; variante?: 'charge' }) {
  // A total of nothing (nothing left to reach) is a full bar.
  const part = total > 0 ? Math.min(100, Math.max(0, (valeur / total) * 100)) : 100;
  return (
    <div className={variante ? `barre-xp ${variante}` : 'barre-xp'} aria-hidden="true">
      <i style={{ width: `${part}%` }} />
    </div>
  );
}
