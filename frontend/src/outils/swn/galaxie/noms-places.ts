// The names of the systems on a map someone else drives (the players' screen): read from across a room, they are large, and the
// GM's framing may hold thirty of them. Each takes the first free side of its star; one with no room is not written, and comes back
// as the GM zooms in. Pure.

export interface NomAPlacer { cle: string; nom: string; /** The star on the screen, and the radius of its heart. */ x: number; y: number; r: number }

/** About the width of a character of the map's font, in its size. */
const CHASSE = 0.56;

/** Where each name is written (its left end, on its baseline). The chosen system first, then in the order given. */
export function placerNoms(noms: readonly NomAPlacer[], choisi: string | null, corps: number, taille: { w: number; h: number }): Map<string, { x: number; y: number }> {
  const visibles = noms.filter((n) => n.x > 0 && n.y > 0 && n.x < taille.w && n.y < taille.h);
  const prises = visibles.map((n) => ({ cle: n.cle, x0: n.x - n.r, y0: n.y - n.r, x1: n.x + n.r, y1: n.y + n.r }));
  const out = new Map<string, { x: number; y: number }>();
  for (const n of [...visibles].sort((a, b) => Number(b.cle === choisi) - Number(a.cle === choisi))) {
    const l = n.nom.length * corps * CHASSE, d = n.r + corps * 0.35;
    const cotes = [[n.x + d, n.y - corps / 2], [n.x - d - l, n.y - corps / 2], [n.x - l / 2, n.y + d], [n.x - l / 2, n.y - d - corps]] as const;
    for (const [x0, y0] of cotes) {
      const [x1, y1] = [x0 + l, y0 + corps];
      if (x0 < 2 || y0 < 2 || x1 > taille.w - 2 || y1 > taille.h - 2) continue;
      if (prises.some((p) => p.cle !== n.cle && x0 < p.x1 && x1 > p.x0 && y0 < p.y1 && y1 > p.y0)) continue;
      prises.push({ cle: n.cle, x0, y0, x1, y1 });
      out.set(n.cle, { x: x0, y: y0 + corps * 0.8 });
      break;
    }
  }
  return out;
}
