import { Copy, Minus, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { Alerte, Bouton, BoutonIcone, Fenetre, Pastille, useToasts } from '../../../ui';
import { ValeurCopiable } from '../../../ui/valeur-copiable';
import { chargerModule } from '../../../wasm/charger';
import { COTE_FLOU, dessineurDuCoeur } from './carte-sprites';
import { aspectDe, disposer, type Plan } from './carte-geometrie';
import { chargerClasses, eclairages, type Eclairage } from './lumiere-corps';
import { nomAstre, nomElement, placeAstre, typeAstre } from './systeme-libelles';
import { adresseFiche, LigneFiche } from './Liens';
import { useEdition } from './Edition';
import type { AstreSysteme, InterieurSysteme } from './types';

type Image =
  | { k: 'chargement' }
  | { k: 'ok'; url: string }
  | { k: 'indisponible' }
  | { k: 'introuvable' };

/** The route's picture of a body at `cote` px (AD-carte-2): `introuvable` for a 404, `indisponible` for anything else. */
function useImage(adresse: string, actif: boolean, essai: number): Image {
  const [etat, setEtat] = useState<Image>({ k: 'chargement' });
  useEffect(() => {
    if (!actif) return;
    setEtat({ k: 'chargement' });
    const arret = new AbortController();
    let url: string | null = null;
    fetch(adresse, { credentials: 'same-origin', signal: arret.signal }).then(
      async (r) => {
        if (r.status === 404) return setEtat({ k: 'introuvable' });
        if (!r.ok) return setEtat({ k: 'indisponible' });
        const blob = await r.blob();
        if (arret.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setEtat({ k: 'ok', url });
      },
      () => { if (!arret.signal.aborted) setEtat({ k: 'indisponible' }); },
    ).catch(() => { if (!arret.signal.aborted) setEtat({ k: 'indisponible' }); });
    return () => { arret.abort(); if (url) URL.revokeObjectURL(url); };
  }, [adresse, actif, essai]);
  return etat;
}

/** The blurred version: the core's own drawing at 16 px, smoothed by the browser (never a flat disc). Null when the core cannot draw. */
function useFlou(aspect: string, pret: boolean, e: Eclairage | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!pret) return;
    let vivant = true;
    setUrl(null);
    dessineurDuCoeur(aspect, COTE_FLOU, e?.angle, e?.lumiere).then(
      (octets) => {
        if (!vivant) return;
        const c = document.createElement('canvas');
        c.width = c.height = COTE_FLOU;
        c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(octets.buffer, octets.byteOffset, octets.byteLength).slice(), COTE_FLOU, COTE_FLOU), 0, 0);
        setUrl(c.toDataURL());
      },
      () => { /* the frame stays empty, the sharp version and the messages still work */ },
    );
    return () => { vivant = false; };
  }, [aspect, pret, e?.angle, e?.lumiere]);
  return url;
}

const COTE_PANNEAU = 512;
/** The side of the dialog's picture: what fits the window (device pixels), 64 to 2048. */
function coteFenetre(): number {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const dispo = Math.min(window.innerWidth * 0.9, window.innerHeight * 0.65);
  return Math.max(64, Math.min(2048, Math.round(dispo * dpr)));
}

/** The light of one body, the same value as the map's (E-23): `pret` once the core's plan and class colours are read. */
function useEclairage(astre: AstreSysteme, interieur: InterieurSysteme | undefined): { pret: boolean; e: Eclairage | undefined } {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [classes, setClasses] = useState(false);
  useEffect(() => {
    let vivant = true;
    chargerModule('coeur').then((c) => {
      if (vivant) setPlan(() => (r: number, h: number): [number, number] => { const v = c.orbite_heure_vers_plan(r, h); return [v[0]!, v[1]!]; });
    }, () => { if (vivant) setPlan(null); });
    void chargerClasses().then(() => { if (vivant) setClasses(true); });
    return () => { vivant = false; };
  }, []);
  return useMemo(() => {
    if (!interieur) return { pret: true, e: undefined };
    if (!plan || !classes) return { pret: false, e: undefined };
    return { pret: true, e: eclairages(disposer(interieur, plan).corps).get(astre.cle) };
  }, [astre.cle, interieur, plan, classes]);
}

interface Props {
  astre: AstreSysteme;
  /** The system the body belongs to: its star gives the lit side and the light. */
  interieur?: InterieurSysteme;
  q: number;
  r: number;
  /** `…/galaxies/:gid`, the tool's base. */
  base: string;
  /** `?mode=joueur` or empty. */
  suffixe: string;
  /** The GM's gestures (« Retirer l'astre »…), after « Voir l'illustration »: nothing for a player. */
  actions?: ReactNode;
  /** The deep link of this body (B-119), without `?mode=`: « Copier l'adresse » copies it. */
  lien?: string;
}

/** E-23, the panel of a body: the same for a GM and a player, plus the GM's `actions`. The rows are those of E-21's `gx-panneau`. */
export default function PanneauCorps({ astre, interieur, q, r, base, suffixe, actions, lien }: Props) {
  const { toast } = useToasts();
  const [refuse, setRefuse] = useState(false);
  async function copierAdresse() {
    if (lien === undefined) return;
    try {
      await navigator.clipboard.writeText(lien);
      setRefuse(false);
      toast('Adresse copiée.');
    } catch {
      setRefuse(true);
    }
  }
  const aspect = aspectDe(astre);
  const { pret, e } = useEclairage(astre, interieur);
  const flou = useFlou(aspect, pret, e);
  const [essai, setEssai] = useState(0);
  const [ouverte, setOuverte] = useState(false);
  const adresse = (cote: number) => `${base}/interieur/${q}/${r}/astres/${encodeURIComponent(astre.cle)}/illustration?cote=${cote}${e ? `&angle=${e.angle}&lumiere=${(e.lumiere ?? '').replace('#', '')}` : ''}${suffixe ? `&${suffixe.slice(1)}` : ''}`;
  const [coteHd] = useState(coteFenetre);
  const net = useImage(adresse(COTE_PANNEAU), pret, essai);
  const [essaiHd, setEssaiHd] = useState(0);
  const hd = useImage(adresse(coteHd), ouverte && pret, essaiHd);
  const nom = nomAstre(astre);
  const type = typeAstre(astre);
  const description = typeof (astre as { description?: unknown }).description === 'string' ? (astre as { description: string }).description : '';
  const fermer = useCallback(() => setOuverte(false), []);

  return (
    <section className="gx-bloc gx-panneau cs-panneau" aria-label="Corps sélectionné">
      <Cadre flou={flou} net={net} libelle={`Illustration de ${nom}, ${type}`} />
      {net.k === 'indisponible' && (
        <Alerte action={<Bouton petit onClick={() => setEssai((n) => n + 1)}>Réessayer</Bouton>}>Illustration indisponible.</Alerte>
      )}
      <div className="gx-tete"><h2 title={nom} className="cs-nom">{nom}</h2></div>
      <dl className="gx-kv">
        <dt>Type</dt><dd>{type}</dd>
        <dt>Lieu</dt><dd>{placeAstre(astre)}</dd>
        {astre.fiche?.resume && <><dt>Résumé</dt><dd className="gx-notes">{astre.fiche.resume}</dd></>}
      </dl>
      <p className="gx-note">Hexagone {q}, {r}</p>
      <LigneFiche fiche={astre.fiche} libelle={astre.fiche?.resume !== undefined ? 'Lire la fiche' : undefined} />
      {description !== '' && <dl className="gx-kv"><dt>{astre.fiche ? 'Texte' : 'Description'}</dt><dd className="gx-notes">{description}</dd></dl>}
      <Lieux astre={astre} interieur={interieur} />
      <div className="gx-actions">
        <Bouton disabled={ouverte && hd.k === 'chargement'} onClick={() => setOuverte(true)}>Voir l’illustration</Bouton>
        {lien !== undefined && <Bouton icone={Copy} onClick={() => void copierAdresse()}>Copier l’adresse</Bouton>}
        {actions}
      </div>
      {refuse && lien !== undefined && (
        <ValeurCopiable etiquette="Adresse de l’astre" valeur={lien} messageCopie="Adresse copiée." echecCopie="Copie impossible : sélectionnez l’adresse." />
      )}
      {ouverte && (
        <FenetreImage titre={nom} libelle={`Illustration de ${nom}, ${type}`} flou={flou} hd={hd} onFermer={fermer} onReessayer={() => setEssaiHd((n) => n + 1)} />
      )}
    </section>
  );
}

/** The 4/3 frame: the blurred version first, the sharp one over it in a fade (none under reduced motion, see the CSS). */
function Cadre({ flou, net, libelle }: { flou: string | null; net: Image; libelle: string }) {
  const [charge, setCharge] = useState(false);
  useEffect(() => setCharge(false), [net]);
  return (
    <div className="cs-illustration" role="img" aria-label={libelle}>
      {flou && <img className="cs-flou" src={flou} alt="" />}
      {net.k === 'ok' && <img className={`cs-net${charge ? ' pret' : ''}`} src={net.url} alt="" onLoad={() => setCharge(true)} />}
    </div>
  );
}

function FenetreImage({ titre, libelle, flou, hd, onFermer, onReessayer }: {
  titre: string; libelle: string; flou: string | null; hd: Image; onFermer: () => void; onReessayer: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const pas = (f: number) => setZoom((z) => Math.min(4, Math.max(1, z * f)));
  return (
    <Fenetre titre={titre} onFermer={onFermer} image>
      {hd.k === 'introuvable' ? (
        <>
          <p role="alert">Page introuvable.</p>
          <div className="boite-actions"><Bouton onClick={onFermer}>Fermer</Bouton></div>
        </>
      ) : (
        <>
          <div className="cs-grande" role="img" aria-label={libelle}>
            {hd.k === 'ok'
              ? <img className="cs-net pret" src={hd.url} alt="" style={{ transform: `scale(${zoom})` }} />
              : flou && <img className="cs-flou" src={flou} alt="" />}
          </div>
          {hd.k === 'chargement' && <p role="status" className="gx-note">Chargement de l’illustration…</p>}
          {hd.k === 'indisponible' && (
            <Alerte action={<Bouton petit onClick={onReessayer}>Réessayer</Bouton>}>Illustration indisponible.</Alerte>
          )}
          <div className="boite-actions">
            {hd.k === 'ok' && (
              <>
                <BoutonIcone etiquette="Zoom avant (+)" infobulle="+" icone={Plus} onClick={() => pas(1.5)} />
                <BoutonIcone etiquette="Zoom arrière (−)" infobulle="−" icone={Minus} onClick={() => pas(1 / 1.5)} />
              </>
            )}
            <Bouton onClick={onFermer}>Fermer</Bouton>
          </div>
        </>
      )}
    </Fenetre>
  );
}

/** CS-9: the elements put on this body, by name, each a link to its sheet when the reader reads it; no section without any, never a count. */
function Lieux({ astre, interieur }: { astre: AstreSysteme; interieur?: InterieurSysteme }) {
  const { place } = useEdition();
  const lieux = (interieur?.elements ?? []).filter((e) => e.sur === astre.cle)
    .map((e) => ({ e, nom: nomElement(e) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  if (lieux.length === 0) return null;
  return (
    <section className="cs-lieux" aria-labelledby={`lieux-${astre.cle}`}>
      <h3 id={`lieux-${astre.cle}`}>Lieux</h3>
      <ul>
        {lieux.map(({ e, nom }) => (
          <li key={e.cle}>{e.fiche ? <Link to={adresseFiche(place.universId, e.fiche.id)}>{nom}</Link> : nom}{e.reserve && <> <Pastille sens="mj">MJ seul</Pastille></>}</li>
        ))}
      </ul>
    </section>
  );
}
