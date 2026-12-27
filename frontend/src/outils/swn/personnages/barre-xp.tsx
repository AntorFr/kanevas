/** The bar of experience of E-45, filled in proportion. Silent for a screen reader: the text above it says the same figures. */
export function BarreXp({ valeur, total }: { valeur: number; total: number }) {
  // A total of nothing (nothing left to reach) is a full bar.
  const part = total > 0 ? Math.min(100, Math.max(0, (valeur / total) * 100)) : 100;
  return (
    <div className="barre-xp" aria-hidden="true">
      <i style={{ width: `${part}%` }} />
    </div>
  );
}
