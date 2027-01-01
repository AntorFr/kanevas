// A sound output that plays nothing and writes down what it was ordered, for the tests of this folder: the rules of the
// sound and the column are tried on it, without a browser and without the app. Never imported by a screen.
import type { EtatSortieSon, RefusSon, SonADemarrer, SortieSon } from '../donnees/port';

export interface SortieEssai extends SortieSon {
  /** Every order received, in order, in a few words. */
  ordres: string[];
  /** What starting this sound answers from now on (`null`: it plays). */
  refuser(id: string, refus: RefusSon | null): void;
  /** The output loses a sound by itself (a one-shot sound that ended, an error). */
  perdre(id: string, statut?: 'interrompue'): void;
}

export function sortieEssai(depart: readonly SonADemarrer[] = []): SortieEssai {
  let etat: EtatSortieSon = {
    sons: depart.map((s) => ({ id: s.id, nom: s.nom, lecture: s.lecture, boucle: s.boucle, gainDb: s.gainDb, statut: 'joue' as const })),
    volumes: { general: 1, fond: 1, musique: 1, bruitage: 1 }, bloque: false, interrompu: false,
  };
  const ordres: string[] = [];
  const refus = new Map<string, RefusSon>();
  const abonnes = new Set<() => void>();
  const poser = (plus: Partial<EtatSortieSon>): void => { etat = { ...etat, ...plus }; for (const f of [...abonnes]) f(); };
  return {
    ordres,
    refuser: (id, r) => void (r ? refus.set(id, r) : refus.delete(id)),
    perdre: (id, statut) => poser({ sons: statut ? etat.sons.map((s) => (s.id === id ? { ...s, statut } : s)) : etat.sons.filter((s) => s.id !== id) }),
    async demarrer(son) {
      ordres.push(`demarrer ${son.id} ${son.lecture} ${son.gainDb} dB${son.boucle ? ' en boucle' : ''}`);
      const r = refus.get(son.id);
      if (r) throw new Error(r);
      poser({ sons: [...etat.sons.filter((s) => s.id !== son.id), { id: son.id, nom: son.nom, lecture: son.lecture, boucle: son.boucle, gainDb: son.gainDb, statut: 'joue' }] });
    },
    async arreter(id, fonduS) {
      ordres.push(`arreter ${id} en ${fonduS} s`);
      poser({ sons: etat.sons.filter((s) => s.id !== id) });
    },
    async reglerGain(id, gainDb, fonduS) {
      ordres.push(`gain ${id} ${gainDb} dB en ${fonduS} s`);
      poser({ sons: etat.sons.map((s) => (s.id === id ? { ...s, gainDb } : s)) });
    },
    async toutCouper(fonduS, lectures) {
      ordres.push(`tout couper en ${fonduS} s${lectures ? ` (${lectures.join(', ')})` : ''}`);
      poser({ sons: lectures ? etat.sons.filter((s) => !lectures.includes(s.lecture)) : [] });
    },
    async reglerVolume(cible, volume) {
      ordres.push(`volume ${cible} ${volume}`);
      poser({ volumes: { ...etat.volumes, [cible]: volume } });
    },
    async activer() { ordres.push('activer'); },
    etat: () => etat,
    abonner(f) { abonnes.add(f); return () => void abonnes.delete(f); },
  };
}
