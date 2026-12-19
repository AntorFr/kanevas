// The stone sheets of the system map (carte-allure, after the reference's `vignettes/rochers-<matière>.webp`): sixteen stones of a
// material on a 4 × 4 sheet, drawn by the core off the main thread on first need and kept for the page (they depend on nothing
// but the material). Until a sheet is there, the map draws its stand-in stones.
import { versionRendu } from '../../../wasm/coeur';
import { enFond } from '../../../wasm/rendu-fond';
import { CASE_ROCHER } from './ciel-systeme';

export type DessineurRochers = (materiau: string) => Promise<Uint8Array>;

const duCoeur: DessineurRochers = async (materiau) => enFond({ genre: 'rochers', materiau, cas: CASE_ROCHER, version: await versionRendu() });

/** The sheets of a page: one drawing per material, whatever asks; `quandPrete` is called once its sheet is there. */
export class PlanchesRochers {
  private planches = new Map<string, CanvasImageSource>();
  private demandees = new Set<string>();
  private rappels = new Map<string, () => void>();

  constructor(private dessineur: DessineurRochers = duCoeur, private versImage: (octets: Uint8Array, cote: number) => CanvasImageSource = versCanvas) {}

  /** The sheet of `materiau` if it is there; else asks it (once) and gives nothing. A material the core does not know never gets one. */
  planche(materiau: string, quandPrete: () => void): CanvasImageSource | undefined {
    const p = this.planches.get(materiau);
    if (p) return p;
    this.rappels.set(materiau, quandPrete);
    if (!this.demandees.has(materiau)) {
      this.demandees.add(materiau);
      this.dessineur(materiau).then((octets) => {
        this.planches.set(materiau, this.versImage(octets, 4 * CASE_ROCHER));
        const rappel = this.rappels.get(materiau);
        this.rappels.delete(materiau);
        rappel?.();
      }, () => { this.rappels.delete(materiau); });
    }
    return undefined;
  }
}

function versCanvas(octets: Uint8Array, cote: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = cote;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(octets.buffer, octets.byteOffset, octets.byteLength).slice(), cote, cote), 0, 0);
  return c;
}

/** The sheets every system map of the page shares. */
export const planchesDeLaPage = new PlanchesRochers();
