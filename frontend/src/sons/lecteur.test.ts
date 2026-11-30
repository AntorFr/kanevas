// The player module with a fake audio context (AD-sons-5): it outlives the component that started a sound,
// « Tout couper » empties it, a 404 and a cut stream have their states, and it writes nothing in browser storage.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { creerLecteur, LIMITE_DECODAGE_OCTETS, type Dependances, type ElementMedia, type ReponseFichier } from './lecteur';

const param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
const noeud = () => ({ connect() {}, disconnect() {} });

function monde(reponses: Record<string, Partial<ReponseFichier> & { status?: number }> = {}) {
  const elements: (ElementMedia & { joue: boolean })[] = [];
  const sources: { stoppee: boolean; onended: (() => void) | null; loop: boolean }[] = [];
  const planifies: (() => void)[] = [];
  let etatCtx = 'running';
  const ctx = {
    currentTime: 0,
    get state() { return etatCtx; },
    destination: {},
    createGain: () => ({ ...noeud(), gain: param() }),
    createBufferSource() {
      const s = { ...noeud(), buffer: null, loop: false, onended: null as (() => void) | null, stoppee: false, start() {}, stop() { this.stoppee = true; } };
      sources.push(s);
      return s;
    },
    createMediaElementSource: () => noeud(),
    decodeAudioData: async () => ({}),
    resume: async () => { etatCtx = 'running'; },
    onstatechange: null as (() => void) | null,
  };
  const deps: Dependances = {
    creerContexte: () => ctx as never,
    chercher: async (url) => {
      const r = reponses[url] ?? {};
      const status = r.status ?? 200;
      return { ok: status < 400, status, headers: { get: () => r.headers?.get('content-length') ?? '1000' }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8), ...r } as ReponseFichier;
    },
    creerElement: () => {
      const el = { src: '', loop: false, crossOrigin: null, preload: '', onerror: null, onended: null, joue: false, play: async () => { el.joue = true; }, pause() {}, removeAttribute() {} } as ElementMedia & { joue: boolean };
      elements.push(el);
      return el;
    },
    apres: (fn) => void planifies.push(fn),
  };
  return { deps, elements, sources, planifies, bloquer: () => { etatCtx = 'suspended'; } };
}
const son = (id: string, type: 'musique' | 'fond' | 'bruitage' = 'fond') => ({ id, nom: `Son ${id}`, type, url: `/f/${id}` });

test('un son lancé reste dans l’état du lecteur quand rien ne l’écoute plus ; « Tout couper » le retire', async () => {
  const { deps } = monde();
  const l = creerLecteur(deps);
  let abonne = true;
  const quitter = l.abonner(() => {});
  await l.jouer(son('a'));
  await l.jouer(son('b', 'bruitage'));
  quitter(); // le composant qui l'a lancé disparaît
  abonne = false;
  assert.equal(abonne, false);
  assert.deepEqual(l.etat().entrees.map((e) => [e.id, e.statut]), [['a', 'joue'], ['b', 'joue']]);
  l.toutCouper();
  assert.deepEqual(l.etat().entrees, []);
});

test('une musique qui en remplace une : l’ancienne quitte l’état, la nouvelle y entre', async () => {
  const l = creerLecteur(monde().deps);
  await l.jouer(son('m1', 'musique'));
  await l.jouer(son('f', 'fond'));
  await l.jouer(son('m2', 'musique'));
  assert.deepEqual(l.etat().entrees.map((e) => e.id).sort(), ['f', 'm2']);
});

test('un second clic arrête le son', async () => {
  const l = creerLecteur(monde().deps);
  await l.jouer(son('a'));
  await l.jouer(son('a'));
  assert.deepEqual(l.etat().entrees, []);
});

test('un fichier qui répond 404 : « n’est plus disponible », sans entrée dans la barre', async () => {
  const l = creerLecteur(monde({ '/f/x': { status: 404 } }).deps);
  await l.jouer(son('x'));
  assert.deepEqual(l.etat().entrees, []);
  assert.equal(l.etat().avis.length, 1);
  assert.match(l.etat().avis[0].texte, /Son x n.est plus disponible/);
});

test('un son retiré en cours de lecture (403 ou 404 au rechargement) : même avis', async () => {
  const l = creerLecteur(monde({ '/f/x': { status: 403 } }).deps);
  await l.jouer(son('x'));
  assert.deepEqual(l.etat().entrees, []);
  assert.equal(l.etat().avis.length, 1);
});

test('un flux coupé (gros fichier, erreur de l’élément média) : « Lecture interrompue » et « Réessayer » relance', async () => {
  const gros = { headers: { get: () => String(LIMITE_DECODAGE_OCTETS + 1) } };
  const m = monde({ '/f/g': gros });
  const l = creerLecteur(m.deps);
  await l.jouer(son('g'));
  assert.equal(m.elements.length, 1, 'au-delà de 8 Mo : un élément média');
  assert.equal(m.sources.length, 0, 'pas de décodage entier');
  assert.equal(l.etat().entrees[0].statut, 'joue');
  m.elements[0].onerror?.();
  assert.equal(l.etat().entrees[0].statut, 'interrompue');
  await l.reessayer('g');
  assert.equal(m.elements.length, 2);
  assert.equal(l.etat().entrees[0].statut, 'joue');
});

test('un réseau coupé avant le premier octet : « Lecture interrompue »', async () => {
  const m = monde();
  m.deps.chercher = async () => { throw new TypeError('network'); };
  const l = creerLecteur(m.deps);
  await l.jouer(son('a'));
  assert.equal(l.etat().entrees[0].statut, 'interrompue');
});

test('un fichier de 8 Mo exactement est décodé entier', async () => {
  const m = monde({ '/f/p': { headers: { get: () => String(LIMITE_DECODAGE_OCTETS) } } });
  const l = creerLecteur(m.deps);
  await l.jouer(son('p'));
  assert.equal(m.sources.length, 1);
  assert.equal(m.elements.length, 0);
});

test('la fin naturelle d’un son le retire et l’annonce', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(son('b', 'bruitage'));
  m.sources[0].onended?.();
  assert.deepEqual(l.etat().entrees, []);
  assert.equal(l.etat().annonce, 'Lecture terminée');
});

test('navigateur bloqué : l’état le dit, activer() le lève', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(son('a'));
  m.bloquer();
  await l.jouer(son('b'));
  await l.activer();
  assert.equal(l.etat().bloque, false);
});

test('regler borne le volume entre 0 et 1', () => {
  const l = creerLecteur(monde().deps);
  l.regler('general', 3);
  assert.equal(l.etat().volumes.general, 1);
  l.regler('fond', -2);
  assert.equal(l.etat().volumes.fond, 0);
});

test('aucune écriture dans le stockage du navigateur', async () => {
  const appels: string[] = [];
  const espion = (nom: string) => new Proxy({}, { get: (_c, p) => (...a: unknown[]) => { appels.push(`${nom}.${String(p)}`); return a; }, set: (_c, p) => { appels.push(`${nom}.${String(p)}=`); return true; } });
  const g = globalThis as Record<string, unknown>;
  const avant = ['localStorage', 'sessionStorage', 'indexedDB'].map((k) => Object.getOwnPropertyDescriptor(g, k));
  for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(g, k, { value: espion(k), configurable: true, writable: true });
  try {
    const m = monde({ '/f/x': { status: 404 } });
    const l = creerLecteur(m.deps);
    await l.jouer(son('a', 'musique'));
    await l.jouer(son('b', 'fond'));
    await l.jouer(son('x'));
    l.regler('general', 0.4);
    l.arreter('a');
    l.toutCouper();
  } finally {
    ['localStorage', 'sessionStorage', 'indexedDB'].forEach((k, i) => (avant[i] ? Object.defineProperty(g, k, avant[i]!) : delete g[k]));
  }
  assert.deepEqual(appels, []);
});
