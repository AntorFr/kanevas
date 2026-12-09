// The sound player (AD-sons-5): a module that outlives the routes, never the state of a screen. One AudioContext,
// one gain per playing sound, one per type, one general. Memory only: nothing is written in the browser's storage.
import { useSyncExternalStore } from 'react';

import { decider, type Action, type TypeSon } from './regles';

/** A file of this size or less is fetched and decoded whole; a larger one is streamed by ranges (AD-sons-4). */
export const LIMITE_DECODAGE_OCTETS = 8 * 1024 * 1024;
/** The linear factor of a gain in dB; null or not finite is 0 dB. */
export function facteurDeGain(db: number | null | undefined): number {
  return db === null || db === undefined || !Number.isFinite(db) ? 1 : 10 ** (db / 20);
}

/** The cut of « Tout couper », in seconds: short, but without a click. */
const FONDU_COUPURE_S = 0.2;

export type Statut = 'chargement' | 'joue' | 'interrompue';

export interface Entree {
  id: string;
  nom: string;
  type: TypeSon;
  boucle: boolean;
  statut: Statut;
  /** Kept for « Réessayer ». */
  url: string;
  /** Playback gain of the sound in dB (null: 0 dB). */
  gain: number | null;
}

export type Volumes = Record<'general' | TypeSon, number>;

export interface Avis {
  n: number;
  texte: string;
}

export interface EtatLecteur {
  entrees: readonly Entree[];
  volumes: Volumes;
  /** The browser refuses to start audio before a click. */
  bloque: boolean;
  /** Text of the polite live region (« <nom> joue », « Lecture terminée »). */
  annonce: string;
  /** « <nom> n'est plus disponible »: the bar shows each one once, as a toast. */
  avis: readonly Avis[];
}

export interface DemandeSon {
  id: string;
  nom: string;
  type: TypeSon;
  /** The file, served by ranges (`…/sons/:cle/fichier`). */
  url: string;
  boucle?: boolean;
  /** `gain` of the sound's view, in dB: applied by the sound's own gain node, never shown. */
  gain?: number | null;
}

// The slice of the Web Audio API the player uses: a fake context implements it in tests.
export interface ParamAudio {
  value: number;
  cancelScheduledValues(t: number): unknown;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
}
export interface NoeudAudio {
  connect(vers: unknown): unknown;
  disconnect(): unknown;
}
export interface NoeudGain extends NoeudAudio {
  gain: ParamAudio;
}
export interface SourceBuffer extends NoeudAudio {
  buffer: unknown;
  loop: boolean;
  onended: (() => void) | null;
  start(quand?: number): void;
  stop(quand?: number): void;
}
export interface ContexteAudio {
  currentTime: number;
  state: string;
  destination: unknown;
  createGain(): NoeudGain;
  createBufferSource(): SourceBuffer;
  createMediaElementSource(el: ElementMedia): NoeudAudio;
  decodeAudioData(donnees: ArrayBuffer): Promise<unknown>;
  resume(): Promise<void>;
  onstatechange: (() => void) | null;
}
export interface ElementMedia {
  src: string;
  loop: boolean;
  crossOrigin: string | null;
  preload: string;
  onerror: (() => void) | null;
  onended: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
  removeAttribute(nom: string): void;
}
export interface ReponseFichier {
  ok: boolean;
  status: number;
  headers: { get(nom: string): string | null };
  body?: { cancel(): Promise<unknown> | unknown } | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}
export interface Dependances {
  creerContexte(): ContexteAudio;
  chercher(url: string, options: { signal: AbortSignal }): Promise<ReponseFichier>;
  creerElement(): ElementMedia;
  /** Runs `fn` after `ms` (fade end). */
  apres(fn: () => void, ms: number): void;
}

const VOLUMES_DEPART: Volumes = { general: 1, musique: 1, fond: 1, bruitage: 1 };

function dependancesReelles(): Dependances {
  return {
    creerContexte: () => new AudioContext() as unknown as ContexteAudio,
    chercher: (url, options) => fetch(url, { credentials: 'same-origin', signal: options.signal }) as unknown as Promise<ReponseFichier>,
    creerElement: () => new Audio() as unknown as ElementMedia,
    apres: (fn, ms) => void setTimeout(fn, ms),
  };
}

interface Vivant {
  gain: NoeudGain;
  /** Stops and releases the source. */
  liberer(): void;
}

export function creerLecteur(deps: Dependances = dependancesReelles()) {
  let etat: EtatLecteur = { entrees: [], volumes: VOLUMES_DEPART, bloque: false, annonce: '', avis: [] };
  const ecouteurs = new Set<() => void>();
  let ctx: ContexteAudio | null = null;
  let general: NoeudGain | null = null;
  const parType = new Map<TypeSon, NoeudGain>();
  const vivants = new Map<string, Vivant>();
  const charges = new Map<string, AbortController>();
  let numeroAvis = 0;

  function maj(partiel: Partial<EtatLecteur>) {
    etat = { ...etat, ...partiel };
    for (const f of [...ecouteurs]) f();
  }
  const retirerEntree = (id: string) => etat.entrees.filter((e) => e.id !== id);
  const changerEntree = (id: string, partiel: Partial<Entree>) =>
    maj({ entrees: etat.entrees.map((e) => (e.id === id ? { ...e, ...partiel } : e)) });

  function contexte(): ContexteAudio {
    if (ctx) return ctx;
    const c = deps.creerContexte();
    ctx = c;
    general = c.createGain();
    general.gain.value = etat.volumes.general;
    general.connect(c.destination);
    for (const t of ['musique', 'fond', 'bruitage'] as const) {
      const g = c.createGain();
      g.gain.value = etat.volumes[t];
      g.connect(general);
      parType.set(t, g);
    }
    c.onstatechange = () => maj({ bloque: c.state === 'suspended' });
    return c;
  }

  function terminer(id: string, annonce: string) {
    const v = vivants.get(id);
    vivants.delete(id);
    v?.liberer();
    maj({ entrees: retirerEntree(id), annonce });
  }

  function arreter(id: string, fondu: number) {
    charges.get(id)?.abort();
    charges.delete(id);
    const v = vivants.get(id);
    vivants.delete(id);
    maj({ entrees: retirerEntree(id) });
    if (!v || !ctx) return;
    if (fondu > 0) {
      const t = ctx.currentTime;
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(v.gain.gain.value, t);
      v.gain.gain.linearRampToValueAtTime(0, t + fondu);
      deps.apres(() => v.liberer(), fondu * 1000 + 50);
    } else v.liberer();
  }

  function avertir(texte: string) {
    maj({ avis: [...etat.avis.slice(-9), { n: ++numeroAvis, texte }] });
  }

  async function demarrer(son: DemandeSon, boucle: boolean, fondu: number): Promise<void> {
    const id = son.id;
    const c = contexte();
    const entree: Entree = { id, nom: son.nom, type: son.type, boucle, statut: 'chargement', url: son.url, gain: son.gain ?? null };
    maj({ entrees: [...retirerEntree(id), entree] });
    const controle = new AbortController();
    charges.set(id, controle);
    const actif = () => charges.get(id) === controle;
    let rep: ReponseFichier;
    try {
      rep = await deps.chercher(son.url, { signal: controle.signal });
    } catch {
      if (actif()) changerEntree(id, { statut: 'interrompue' });
      return;
    }
    if (!actif()) return;
    if (!rep.ok) {
      charges.delete(id);
      if (rep.status >= 500) {
        changerEntree(id, { statut: 'interrompue' });
        return;
      }
      maj({ entrees: retirerEntree(id) });
      avertir(`${son.nom} n’est plus disponible`);
      return;
    }
    const taille = Number(rep.headers.get('content-length'));
    const gain = c.createGain();
    const cible = facteurDeGain(son.gain);
    gain.gain.value = fondu > 0 ? 0 : cible;
    gain.connect(parType.get(son.type)!);
    let liberer: () => void;
    try {
      if (taille > LIMITE_DECODAGE_OCTETS) {
        await rep.body?.cancel();
        const el = deps.creerElement();
        el.crossOrigin = 'use-credentials';
        el.preload = 'auto';
        el.loop = boucle;
        el.src = son.url;
        const noeud = c.createMediaElementSource(el);
        noeud.connect(gain);
        el.onerror = () => {
          if (vivants.has(id)) {
            vivants.delete(id);
            liberer();
            changerEntree(id, { statut: 'interrompue' });
          }
        };
        el.onended = () => terminer(id, 'Lecture terminée');
        liberer = () => {
          el.onerror = null;
          el.onended = null;
          el.pause();
          el.removeAttribute('src');
          noeud.disconnect();
          gain.disconnect();
        };
        vivants.set(id, { gain, liberer });
        charges.delete(id);
        await el.play();
      } else {
        const buffer = await c.decodeAudioData(await rep.arrayBuffer());
        if (!actif()) {
          gain.disconnect();
          return;
        }
        const source = c.createBufferSource();
        source.buffer = buffer;
        source.loop = boucle;
        source.connect(gain);
        source.onended = () => {
          if (vivants.get(id)?.gain === gain) terminer(id, 'Lecture terminée');
        };
        liberer = () => {
          source.onended = null;
          try {
            source.stop();
          } catch {
            /* already stopped */
          }
          source.disconnect();
          gain.disconnect();
        };
        vivants.set(id, { gain, liberer });
        charges.delete(id);
        source.start();
      }
    } catch {
      if (!actif() && !vivants.has(id)) {
        gain.disconnect();
        return;
      }
      charges.delete(id);
      const v = vivants.get(id);
      vivants.delete(id);
      v?.liberer();
      changerEntree(id, { statut: 'interrompue' });
      return;
    }
    if (fondu > 0) {
      const t = c.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(cible, t + fondu);
    }
    changerEntree(id, { statut: 'joue' });
    maj({ annonce: `${son.nom} joue` });
  }

  async function jouer(son: DemandeSon): Promise<void> {
    const c = contexte();
    // A stopped-by-error entry is replaced by a fresh start.
    if (etat.entrees.some((e) => e.id === son.id && e.statut === 'interrompue')) arreter(son.id, 0);
    const types: Record<string, TypeSon> = { [son.id]: son.type };
    for (const e of etat.entrees) types[e.id] = e.type;
    const actions: Action[] = decider(types, etat.entrees.map((e) => e.id), { id: son.id, boucle: son.boucle });
    const departs: Promise<void>[] = [];
    for (const a of actions) {
      if (a.action === 'arreter') arreter(a.id, a.fondu);
      else departs.push(demarrer(son, a.boucle, a.fondu));
    }
    if (c.state === 'suspended') {
      try {
        await c.resume();
      } catch {
        /* still blocked */
      }
      maj({ bloque: c.state === 'suspended' });
    }
    await Promise.all(departs);
  }

  return {
    abonner(f: () => void) {
      ecouteurs.add(f);
      return () => void ecouteurs.delete(f);
    },
    etat: () => etat,
    jouer,
    arreter: (id: string) => arreter(id, 1.5),
    toutCouper() {
      for (const e of etat.entrees) arreter(e.id, FONDU_COUPURE_S);
      maj({ annonce: '' });
    },
    async reessayer(id: string): Promise<void> {
      const e = etat.entrees.find((x) => x.id === id && x.statut === 'interrompue');
      if (!e) return undefined;
      arreter(id, 0);
      await jouer({ id: e.id, nom: e.nom, type: e.type, url: e.url, boucle: e.boucle, gain: e.gain });
    },
    /** The one click that lifts the browser's block. */
    async activer() {
      if (!ctx) return;
      try {
        await ctx.resume();
      } catch {
        /* stays blocked */
      }
      maj({ bloque: ctx.state === 'suspended' });
    },
    regler(cible: 'general' | TypeSon, valeur: number) {
      const v = Math.min(1, Math.max(0, valeur));
      maj({ volumes: { ...etat.volumes, [cible]: v } });
      const noeud = cible === 'general' ? general : parType.get(cible);
      if (noeud) noeud.gain.value = v;
    },
  };
}

export type Lecteur = ReturnType<typeof creerLecteur>;

let unique: Lecteur | null = null;
/** The one player of the page (created at the first use, so a test or a server render builds no context). */
export function lecteur(): Lecteur {
  return (unique ??= creerLecteur());
}

export function useLecteur(): EtatLecteur {
  const l = lecteur();
  return useSyncExternalStore(l.abonner, l.etat, l.etat);
}
