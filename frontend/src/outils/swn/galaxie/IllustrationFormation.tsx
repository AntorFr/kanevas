import { useEffect, useMemo, useState } from 'react';

import { versionRendu } from '../../../wasm/coeur';
import { enFond } from '../../../wasm/rendu-fond';
import { nomFormation } from './systeme-libelles';
import { entreePhoto, familleDe, primitivesDe, RATIO_HAUTEUR, type Famille } from './illustration-formation';
import { chargerClasses, lumiereDeEtoile } from './lumiere-corps';
import type { FormationSysteme, InterieurSysteme } from './types';

const COTE = 280;
const TYPE: Record<Famille, string> = { ceinture: 'ceinture', nebuleuse: 'nébuleuse', anomalie: 'anomalie' };
/** The photograph's two sizes (4 for 3): a quick preview, then the sharp one over it. */
const APERCU = 256;
const NET = 640;

type Photo = { k: 'attente' } | { k: 'ok'; flou: string | null; net: string | null } | { k: 'echec' };

/** RGBA bytes to a data URL. */
function versUrl(octets: Uint8Array, l: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(octets.buffer, octets.byteOffset, octets.byteLength).slice(), l, h), 0, 0);
  return c.toDataURL();
}

/** The photograph of a formation drawn by the core off the main thread (carte-allure): the preview, then the sharp one. */
function usePhoto(entree: string, lumiere: string | undefined, pret: boolean): Photo {
  const [photo, setPhoto] = useState<Photo>({ k: 'attente' });
  useEffect(() => {
    if (!pret) return;
    let vivant = true;
    setPhoto({ k: 'attente' });
    void (async () => {
      try {
        const version = await versionRendu();
        const tirer = (l: number) => enFond({ genre: 'formation', entree, largeur: l, hauteur: (l * 3) / 4, version, lumiere });
        const flou = versUrl(await tirer(APERCU), APERCU, (APERCU * 3) / 4);
        if (!vivant) return;
        setPhoto({ k: 'ok', flou, net: null });
        const net = versUrl(await tirer(NET), NET, (NET * 3) / 4);
        if (vivant) setPhoto({ k: 'ok', flou, net });
      } catch {
        if (vivant) setPhoto((p) => (p.k === 'ok' ? p : { k: 'echec' }));
      }
    })();
    return () => { vivant = false; };
  }, [entree, lumiere, pret]);
  return photo;
}

/** The light of a formation: the colour of the star it circles (`etoile_rang`), once the core's class colours are read. */
function useLumiere(formation: FormationSysteme, interieur: InterieurSysteme | undefined): { pret: boolean; lumiere: string | undefined } {
  const [classes, setClasses] = useState(false);
  useEffect(() => {
    let vivant = true;
    void chargerClasses().then(() => { if (vivant) setClasses(true); });
    return () => { vivant = false; };
  }, []);
  const etoile = interieur?.astres.find((a) => a.genre === 'etoile' && a.etoile_rang === formation.etoile_rang) ?? null;
  return { pret: classes, lumiere: classes && etoile ? lumiereDeEtoile(etoile) : undefined };
}

/**
 * E-23: the picture of a formation in the existing `.cs-illustration` frame. Since carte-allure its photograph as the reference
 * takes it (a belt's stones, a nebula's gas, an anomaly's lens), drawn by the core: the preview, then the sharp one in a fade.
 * Where the core cannot draw, the former drawing of pure primitives stands in.
 */
export default function IllustrationFormation({ formation, interieur }: { formation: FormationSysteme; interieur?: InterieurSysteme }) {
  const entree = useMemo(() => entreePhoto(formation), [formation]);
  const { pret, lumiere } = useLumiere(formation, interieur);
  const photo = usePhoto(entree, lumiere, pret);
  // The sharp picture shown once it has loaded (a data URL may load before an effect could reset a flag: the URL is the flag).
  const [chargee, setChargee] = useState<string | null>(null);
  const libelle = `Illustration de ${nomFormation(formation)}, ${TYPE[familleDe(formation)]}`;
  return (
    <div className="cs-illustration" role="img" aria-label={libelle} data-photo={photo.k}>
      {photo.k === 'ok' && photo.flou && <img className="cs-flou" src={photo.flou} alt="" />}
      {photo.k === 'ok' && photo.net && (
        <img className={`cs-net${chargee === photo.net ? ' pret' : ''}`} src={photo.net} alt="" onLoad={() => setChargee(photo.net)} />
      )}
      {photo.k === 'echec' && <Primitives formation={formation} />}
    </div>
  );
}

/** The former drawing (E-23): pure primitives, the same formation giving the same list. */
function Primitives({ formation }: { formation: FormationSysteme }) {
  const liste = useMemo(() => primitivesDe(formation, COTE), [formation]);
  return (
    <svg viewBox={`0 0 ${COTE} ${COTE * RATIO_HAUTEUR}`} width="100%" height="100%" aria-hidden="true" focusable="false">
      {liste.map((p, i) => p.k === 'anneau'
        ? <circle key={i} cx={p.x} cy={p.y} r={p.r} fill="none" stroke={p.couleur} strokeWidth={p.epaisseur} opacity={p.opacite} />
        : <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.couleur} opacity={p.opacite} />)}
    </svg>
  );
}
