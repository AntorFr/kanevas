/**
 * The address of a body (B-119, AD-rendu-7): the inside of its system, then `/astre/<cle>`.
 * The body is named by its `cle`, never by its numeric id; the `cle` is percent-encoded.
 */
export function adresseAstre(universId: number | string, galaxieId: number | string, q: number, r: number, cle: string, origine = ''): string {
  return `${origine}/univers/${universId}/outils/swn/galaxie/${galaxieId}/interieur/${q}/${r}/astre/${encodeURIComponent(cle)}`;
}

/** The `cle` a path (or a full address) names after `/astre/`, decoded; `null` when it names none. */
export function astreDeLAdresse(chemin: string): string | null {
  const m = /\/astre\/([^/?#]+)\/?(?:[?#].*)?$/.exec(chemin);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}
