// Pure rules of the film strip viewer (AD-pellicule-4): no DOM, no React, tested without a browser.

/** A slide: the attributes of an `<img>` the server rendered, and whether it sits in a GM block. */
export interface Diapositive {
  src: string;
  alt: string;
  /** In a `.bloc-mj` of the film strip: only the GM outside player mode receives it (AD-114). */
  mj: boolean;
}

/** Next index; the last slide stays the last (no wrap-around). */
export function indiceSuivant(indice: number, total: number): number {
  return Math.min(Math.max(indice, 0) + 1, Math.max(total - 1, 0));
}

/** Previous index; the first slide stays the first. */
export function indicePrecedent(indice: number, total: number): number {
  return Math.max(Math.min(indice, Math.max(total - 1, 0)) - 1, 0);
}

export function indiceDebut(): number {
  return 0;
}

export function indiceFin(total: number): number {
  return Math.max(total - 1, 0);
}

/** The index a key leads to, or `null` when the key is not one of the viewer's. */
export function indiceParTouche(touche: string, indice: number, total: number): number | null {
  switch (touche) {
    case 'ArrowRight':
      return indiceSuivant(indice, total);
    case 'ArrowLeft':
      return indicePrecedent(indice, total);
    case 'Home':
      return indiceDebut();
    case 'End':
      return indiceFin(total);
    default:
      return null;
  }
}

/** A drag of at least this many pixels, more horizontal than vertical, changes slide. */
export const SEUIL_GLISSEMENT = 40;

/**
 * What a drag from a start point to an end point does: towards the left → the next slide, towards the right → the
 * previous one, anything else (short, or at least as vertical as horizontal) → nothing.
 */
export function decisionGlissement(dx: number, dy: number): 'suivante' | 'precedente' | null {
  if (Math.abs(dx) < SEUIL_GLISSEMENT || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'suivante' : 'precedente';
}

/** The sentence of the polite live region and of a thumbnail's name: « Image 3 sur 4 : <alt> » (index from 0). */
export function phraseImage(indice: number, total: number, alt: string): string {
  const base = `Image ${indice + 1} sur ${total}`;
  return alt.trim() === '' ? base : `${base} : ${alt}`;
}

/** The count read at the right of the caption: « 3 / 4 ». */
export function compteur(indice: number, total: number): string {
  return `${indice + 1} / ${total}`;
}

/** The stage's height by the viewport's width: 480 from 1024 px, 420 from 761 px, 300 under. */
export function hauteurScene(largeur: number): 480 | 420 | 300 {
  if (largeur >= 1024) return 480;
  if (largeur >= 761) return 420;
  return 300;
}

/** What the reading needs of a DOM node: the real `Node` fits, so does a hand-made tree in a test. */
export interface NoeudLu {
  nodeType: number;
  nodeName: string;
  textContent: string | null;
  childNodes: ArrayLike<NoeudLu>;
  getAttribute?(nom: string): string | null;
}

const ELEMENT = 1;
const TEXTE = 3;

function aClasse(n: NoeudLu, classe: string): boolean {
  return (n.getAttribute?.('class') ?? '').split(/\s+/).includes(classe);
}

function contientImage(n: NoeudLu): boolean {
  if (n.nodeType !== ELEMENT) return false;
  if (n.nodeName.toLowerCase() === 'img') return true;
  return Array.from(n.childNodes).some(contientImage);
}

export interface Lecture<N extends NoeudLu> {
  diapositives: Diapositive[];
  /** Every other child of the block, in the order of the text: it stays visible under the viewer. */
  autres: N[];
}

/**
 * Reads the children of a `div.pellicule`: each `<img>` is a slide (in document order), marked when one of its
 * ancestors inside the block is a `.bloc-mj`; whatever holds no image (the « Image réservée au MJ. » frame, a
 * paragraph, a link) is « not a slide ». A wrapper of images (a paragraph, a GM block) is not kept: only what it
 * holds besides the images is.
 */
export function lireDiapositives<N extends NoeudLu>(bloc: { childNodes: ArrayLike<N> }): Lecture<N> {
  const diapositives: Diapositive[] = [];
  const autres: N[] = [];
  const parcourir = (n: N, mj: boolean): void => {
    if (n.nodeType === TEXTE) {
      if ((n.textContent ?? '').trim() !== '') autres.push(n);
      return;
    }
    if (n.nodeType !== ELEMENT) return;
    if (n.nodeName.toLowerCase() === 'img') {
      diapositives.push({ src: n.getAttribute?.('src') ?? '', alt: n.getAttribute?.('alt') ?? '', mj });
      return;
    }
    // A line break between two images of a paragraph is only the text's own layout.
    if (n.nodeName.toLowerCase() === 'br') return;
    if (!contientImage(n)) {
      autres.push(n);
      return;
    }
    const dansMj = mj || aClasse(n, 'bloc-mj');
    for (const enfant of Array.from(n.childNodes)) parcourir(enfant as N, dansMj);
  };
  for (const enfant of Array.from(bloc.childNodes)) parcourir(enfant, false);
  return { diapositives, autres };
}
