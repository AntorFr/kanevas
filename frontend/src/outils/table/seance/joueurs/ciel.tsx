/** The stars, always the same: drawn once from a fixed seed, in a box of 1600 × 900. */
const ASTRES = (() => {
  let graine = 7;
  const suivant = (): number => (graine = (graine * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 150 }, () => {
    const r = suivant();
    return { x: Math.round(suivant() * 1600), y: Math.round(suivant() * 900), r: Number((0.5 + r * r * 1.7).toFixed(1)), force: Number((0.25 + suivant() * 0.7).toFixed(2)), froid: r > 0.7 };
  });
})();

/** The night sky: the waiting screen, and the ground of whatever brings no picture. It names nothing. */
export const Ciel = () => (
  <svg className="tsj-ciel" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {ASTRES.map((a, i) => <circle key={i} cx={a.x} cy={a.y} r={a.r} opacity={a.force} className={a.froid ? 'tsj-froid' : undefined} />)}
  </svg>
);
