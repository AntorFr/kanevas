// The sound that comes out in a browser, outside the app (`SortieSon` of `port.ts`): a Web Audio graph, one gain per sound, one
// per way of playing, one general. It EXECUTES orders and decides nothing: that a music replaces another, that a fade lasts two
// seconds, is said by the page. The sound player of the site (`sons/lecteur.ts`) holds those rules and its own list of
// sounds: only its measures (the factor of a gain, the size above which a file is streamed) and the shapes of Web Audio are shared.
import { LIMITE_DECODAGE_OCTETS, facteurDeGain, type ContexteAudio, type Dependances, type NoeudGain, type ReponseFichier } from '../../../../sons/lecteur';
import type { LectureSon } from '../../../../../../src/outils/table/seance/types-fil';
import type { EtatSortieSon, RefusSon, SonADemarrer, SonEnSortie, SortieSon, VolumesSortie } from './port';

const LECTURES: readonly LectureSon[] = ['fond', 'musique', 'bruitage'];
/** What a source is left after its fade before it is let go, in milliseconds. */
const RESTE_MS = 50;

function dependancesReelles(): Dependances {
  return {
    creerContexte: () => new AudioContext() as unknown as ContexteAudio,
    chercher: (url, options) => fetch(url, { credentials: 'same-origin', signal: options.signal }) as unknown as Promise<ReponseFichier>,
    creerElement: () => new Audio() as unknown as ReturnType<Dependances['creerElement']>,
    apres: (fn, ms) => void setTimeout(fn, ms),
  };
}

/** One start of one sound. A sound started again is another start: nothing of the first one touches it. */
interface Depart {
  son: SonADemarrer;
  statut: SonEnSortie['statut'];
  gain: NoeudGain | null;
  liberer: () => void;
  charge: AbortController;
  /** A streamed file the browser would not play before a click: what `activer` calls. */
  reprendre?: () => Promise<void>;
}

/** The output of a page. `adresse` turns a reference into an address (`adresseMedia` of the access). */
export function sortieSonWeb(adresse: (media: string) => string, deps: Dependances = dependancesReelles()): SortieSon {
  let ctx: ContexteAudio | null = null;
  let general: NoeudGain | null = null;
  const parLecture = new Map<LectureSon, NoeudGain>();
  /** Whether the page asked for sound at least once: a context the system stops afterwards is an interruption, not a block. */
  let aJoue = false;
  const departs = new Map<string, Depart>();
  const abonnes = new Set<() => void>();
  let etat: EtatSortieSon = { sons: [], volumes: { general: 1, fond: 1, musique: 1, bruitage: 1 }, bloque: false, interrompu: false };

  function dire(volumes: VolumesSortie = etat.volumes): void {
    const arrete = ctx !== null && ctx.state !== 'running';
    etat = {
      sons: [...departs.values()].map(({ son, statut }) => ({ id: son.id, nom: son.nom, lecture: son.lecture, boucle: son.boucle, gainDb: son.gainDb, statut })),
      volumes, bloque: arrete && !aJoue, interrompu: arrete && aJoue,
    };
    for (const f of [...abonnes]) f();
  }

  function contexte(): ContexteAudio {
    if (ctx) return ctx;
    const c = deps.creerContexte();
    ctx = c;
    general = c.createGain();
    general.gain.value = etat.volumes.general;
    general.connect(c.destination);
    for (const l of LECTURES) {
      const g = c.createGain();
      g.gain.value = etat.volumes[l];
      g.connect(general);
      parLecture.set(l, g);
    }
    if (c.state === 'running') aJoue = true;
    c.onstatechange = () => { if (c.state === 'running') aJoue = true; dire(); };
    return c;
  }

  /** Takes a gain from where it is to `cible`, in a straight line; at once when the length is 0. */
  function glisser(c: ContexteAudio, gain: NoeudGain, cible: number, dureeS: number): void {
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    if (dureeS <= 0) { gain.gain.setValueAtTime(cible, t); return; }
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(cible, t + dureeS);
  }

  /** Whether this start is still the one its id names. */
  const vivant = (d: Depart): boolean => departs.get(d.son.id) === d;

  function lacher(d: Depart, fonduS: number): void {
    d.charge.abort();
    if (vivant(d)) departs.delete(d.son.id);
    if (!ctx || !d.gain || fonduS <= 0) { d.liberer(); return; }
    glisser(ctx, d.gain, 0, fonduS);
    deps.apres(d.liberer, fonduS * 1000 + RESTE_MS);
  }

  const seTait = (d: Depart, statut?: 'interrompue'): void => {
    if (!vivant(d)) return;
    d.liberer();
    if (statut) d.statut = statut; else departs.delete(d.son.id);
    dire();
  };
  /** It could not start: it leaves the list, and the page learns why. */
  const refuser = (d: Depart, code: RefusSon): never => { seTait(d); throw new Error(code); };

  /** It is heard from now on, at the level of now: it may have been changed while it loaded. */
  function sonner(c: ContexteAudio, d: Depart, gain: NoeudGain): void {
    glisser(c, gain, facteurDeGain(d.son.gainDb), d.son.fonduS);
    d.statut = 'joue';
    dire();
  }

  /** A big file is played as it arrives: the browser reads it by pieces, and nothing holds it whole in memory. */
  async function diffuser(c: ContexteAudio, d: Depart, gain: NoeudGain, url: string): Promise<void> {
    const el = deps.creerElement();
    el.crossOrigin = 'use-credentials';
    el.preload = 'auto';
    el.loop = d.son.boucle;
    el.src = url;
    const noeud = c.createMediaElementSource(el);
    noeud.connect(gain);
    d.liberer = () => {
      d.liberer = () => undefined;
      el.onerror = null;
      el.onended = null;
      el.pause();
      el.removeAttribute('src');
      noeud.disconnect();
      gain.disconnect();
    };
    el.onerror = () => seTait(d, 'interrompue');
    el.onended = () => seTait(d);
    try { await el.play(); } catch (e) {
      if ((e as { name?: unknown } | null)?.name !== 'NotAllowedError') throw e;
      d.reprendre = () => el.play();
    }
  }

  async function decoder(c: ContexteAudio, d: Depart, gain: NoeudGain, reponse: ReponseFichier): Promise<void> {
    const buffer = await c.decodeAudioData(await reponse.arrayBuffer());
    if (!vivant(d)) return;
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.loop = d.son.boucle;
    source.connect(gain);
    d.liberer = () => {
      d.liberer = () => undefined;
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
      gain.disconnect();
    };
    source.onended = () => seTait(d);
    source.start();
  }

  return {
    async demarrer(son) {
      const c = contexte();
      const avant = departs.get(son.id);
      if (avant) lacher(avant, 0);
      const d: Depart = { son: { ...son }, statut: 'chargement', gain: null, liberer: () => undefined, charge: new AbortController() };
      departs.set(son.id, d);
      dire();
      const url = adresse(son.media);
      let reponse: ReponseFichier;
      try { reponse = await deps.chercher(url, { signal: d.charge.signal }); } catch {
        // Stopped, or started again, while it loaded: that is what was asked, not a failure.
        if (vivant(d)) seTait(d, 'interrompue');
        return;
      }
      if (!vivant(d)) return;
      if (!reponse.ok) {
        if (reponse.status >= 500) { seTait(d, 'interrompue'); return; }
        refuser(d, 'media_absent');
      }
      const gain = c.createGain();
      gain.gain.value = 0;
      gain.connect(parLecture.get(son.lecture)!);
      d.gain = gain;
      d.liberer = () => gain.disconnect();
      try {
        if (Number(reponse.headers.get('content-length')) > LIMITE_DECODAGE_OCTETS) {
          await reponse.body?.cancel();
          await diffuser(c, d, gain, url);
        } else await decoder(c, d, gain, reponse);
      } catch {
        if (vivant(d)) refuser(d, 'son_illisible');
        return;
      }
      if (vivant(d) && !d.reprendre) sonner(c, d, gain);
    },
    async arreter(id, fonduS) {
      const d = departs.get(id);
      if (!d) return;
      lacher(d, fonduS);
      dire();
    },
    async reglerGain(id, gainDb, fonduS) {
      const d = departs.get(id);
      if (!d) return;
      d.son = { ...d.son, gainDb };
      if (ctx && d.gain && d.statut === 'joue') glisser(ctx, d.gain, facteurDeGain(gainDb), fonduS);
      dire();
    },
    async toutCouper(fonduS, lectures = LECTURES) {
      for (const d of [...departs.values()]) if (lectures.includes(d.son.lecture)) lacher(d, fonduS);
      dire();
    },
    async reglerVolume(cible, volume) {
      const v = Math.min(1, Math.max(0, volume));
      const noeud = cible === 'general' ? general : parLecture.get(cible);
      if (noeud) noeud.gain.value = v;
      dire({ ...etat.volumes, [cible]: v });
    },
    async activer() {
      const c = contexte();
      if (c.state !== 'running') await c.resume();
      if (c.state === 'running') aJoue = true;
      for (const d of [...departs.values()]) {
        const { reprendre, gain } = d;
        if (!reprendre || !gain) continue;
        delete d.reprendre;
        try { await reprendre(); } catch { seTait(d, 'interrompue'); continue; }
        if (vivant(d)) sonner(c, d, gain);
      }
      dire();
    },
    etat: () => etat,
    abonner(f) { const abonne = () => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
  };
}
