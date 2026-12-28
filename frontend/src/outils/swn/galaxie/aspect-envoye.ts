import type { ElementSysteme } from './types';

type AspectElement = ElementSysteme['aspect'];

/**
 * The `aspect` a « Modifier… » sends (AD-modifier-aspect-1): the server replaces the aspect, so a field of
 * asteroids (`amas`) sends back the `materiaux` and `photo` it was read with, unchanged; any other kind sends
 * the icon and colour only (the server refuses both keys outside `amas`).
 */
export function aspectEnvoye(lu: Partial<AspectElement> | undefined, genre: string, icone: string, couleur: string): AspectElement {
  const aspect: AspectElement = { icone, couleur };
  if (genre !== 'amas' || !lu) return aspect;
  if (lu.materiaux !== undefined) aspect.materiaux = lu.materiaux;
  if (lu.photo !== undefined) aspect.photo = lu.photo;
  return aspect;
}
