import { useCallback, useEffect, useRef } from 'react';

import type { DemandeArtefact, MessageArtefact } from '../../../../../../src/outils/table/seance/manifeste';

/**
 * The path asked when nobody says which page a display opens on: none. The view of the players names no page (`VueRendue`, genre
 * `artefact`), and the server, or the app, leads an address without a path to the page of entry of the manifest.
 */
export const ENTREE_PAR_DEFAUT = '';

const objet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** What a copy of the GM may ask: a partial change of the state. Anything else is ignored; the server checks the fields. */
export function lireDemande(brut: unknown): DemandeArtefact | null {
  return objet(brut) && brut.type === 'kanevas.artefact.demande' && objet(brut.etat) && Object.keys(brut).length === 2 ? { type: brut.type, etat: brut.etat } : null;
}

/**
 * An animated display in its frame: scripts, and nothing else (`sandbox` without `allow-same-origin`: it reads neither the page, nor
 * its storage, nor its cookies). It is told its settings and its state when it opens and at each change, by message.
 *
 * `pour: 'table'` is the copy of the players, the one every `VueJoueurs` draws: it is NEVER listened to. `pour: 'mj'` is the copy of the
 * GM, with the reserved fields: `onDemande` receives the changes it asks, from this very frame and no other window.
 */
export function CadreArtefact({ nom, adresse, pour, reglages, etat, onDemande }: {
  nom: string;
  adresse: string;
  pour: MessageArtefact['pour'];
  reglages: Record<string, unknown>;
  etat: Record<string, unknown>;
  onDemande?: (etat: Record<string, unknown>) => void;
}) {
  const cadre = useRef<HTMLIFrameElement>(null);
  const dire = useCallback(() => {
    const message: MessageArtefact = { type: 'kanevas.artefact', v: 1, pour, reglages, etat };
    // An isolated frame has no origin of its own to name: `*` is the only target it receives from. Nothing secret for whoever holds it.
    cadre.current?.contentWindow?.postMessage(message, '*');
  }, [pour, reglages, etat]);
  useEffect(dire, [dire]);

  const demander = useRef(onDemande);
  demander.current = onDemande;
  const ecoute = pour === 'mj' && onDemande !== undefined;
  useEffect(() => {
    if (!ecoute) return;
    const entendre = (e: MessageEvent): void => {
      if (cadre.current === null || e.source !== cadre.current.contentWindow) return;
      const demande = lireDemande(e.data);
      if (demande) demander.current?.(demande.etat);
    };
    window.addEventListener('message', entendre);
    return () => window.removeEventListener('message', entendre);
  }, [ecoute]);

  return <iframe ref={cadre} className="tsj-artefact" title={nom} tabIndex={pour === 'table' ? -1 : undefined} src={adresse} sandbox="allow-scripts" referrerPolicy="no-referrer" onLoad={dire} />;
}
