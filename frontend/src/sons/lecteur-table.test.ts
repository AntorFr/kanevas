// Table player (AD-sons-5, AD-table-2): preload, release, volume by sound, mode over type.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { creerLecteur, LIMITE_DECODAGE_OCTETS, PRECHARGES_SIMULTANEES, type Dependances, type ReponseFichier } from './lecteur';

type Param = { value: number; rampes: number[]; cancelScheduledValues(): void; setValueAtTime(): void; linearRampToValueAtTime(v: number): void };
const param = (): Param => {
  const p: Param = { value: 1, rampes: [], cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v) { p.rampes.push(v); } };
  return p;
};
const noeud = () => ({ connect() {}, disconnect() {} });

function monde(tailles: Record<string, number> = {}, opts: { echecs?: string[]; attente?: boolean } = {}) {
  const gains: { gain: Param }[] = [];
  const sources: { stoppee: boolean; loop: boolean; start(): void; stop(): void }[] = [];
  const elements: { src: string; loop: boolean }[] = [];
  const chargees: string[] = [];
  const decodees: number[] = [];
  let enVol = 0;
  let maxEnVol = 0;
  const portes: (() => void)[] = [];
  const ctx = {
    currentTime: 0, state: 'running', destination: {},
    createGain: () => { const g = { ...noeud(), gain: param() }; gains.push(g); return g; },
    createBufferSource: () => {
      const s = { ...noeud(), buffer: null, loop: false, onended: null, stoppee: false, start() {}, stop() { this.stoppee = true; } };
      sources.push(s);
      return s;
    },
    createMediaElementSource: () => noeud(),
    decodeAudioData: async () => { decodees.push(1); return {}; },
    resume: async () => {},
    onstatechange: null,
  };
  const deps: Dependances = {
    creerContexte: () => ctx as never,
    chercher: async (url) => {
      chargees.push(url);
      enVol++;
      maxEnVol = Math.max(maxEnVol, enVol);
      if (opts.attente) await new Promise<void>((r) => portes.push(r));
      enVol--;
      if (opts.echecs?.includes(url)) throw new TypeError('network');
      return { ok: true, status: 200, headers: { get: () => String(tailles[url] ?? 1000) }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8) } as ReponseFichier;
    },
    creerElement: () => { const el = { src: '', loop: false, crossOrigin: null, preload: '', onerror: null, onended: null, play: async () => {}, pause() {}, removeAttribute() {} }; elements.push(el); return el as never; },
    apres: () => {},
  };
  return { deps, gains, sources, elements, chargees, decodees, maxEnVol: () => maxEnVol, portes };
}
const s = (id: string, extra: Record<string, unknown> = {}) => ({ id, nom: `S${id}`, type: 'fond' as const, url: `/f/${id}`, ...extra });
const attendre = () => new Promise((r) => setTimeout(r, 0));

test('précharge : un fichier de 8 Mo ou moins est décodé entier, un plus gros n’est pas décodé', async () => {
  const m = monde({ '/f/p': LIMITE_DECODAGE_OCTETS, '/f/g': LIMITE_DECODAGE_OCTETS + 1 });
  const l = creerLecteur(m.deps);
  await l.precharger([{ id: 'p', url: '/f/p' }, { id: 'g', url: '/f/g' }]);
  assert.equal(m.decodees.length, 1);
});

test('précharge : quatre à la fois au plus, tous finissent', async () => {
  const ids = Array.from({ length: 10 }, (_, i) => `n${i}`);
  const m = monde({}, { attente: true });
  const l = creerLecteur(m.deps);
  const fin = l.precharger(ids.map((id) => ({ id, url: `/f/${id}` })));
  for (let i = 0; i < 40; i++) {
    await attendre();
    m.portes.splice(0).forEach((p) => p());
  }
  await fin;
  assert.equal(PRECHARGES_SIMULTANEES, 4);
  assert.equal(m.maxEnVol(), 4);
  assert.equal(m.decodees.length, 10);
});

test('précharge : un échec ne marque rien, le clic charge le son', async () => {
  const m = monde({}, { echecs: ['/f/a'] });
  const l = creerLecteur(m.deps);
  await l.precharger([{ id: 'a', url: '/f/a' }]);
  assert.equal(m.decodees.length, 0);
  m.deps.chercher = async () => ({ ok: true, status: 200, headers: { get: () => '10' }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8) }) as ReponseFichier;
  await l.jouer(s('a'));
  assert.equal(l.etat().entrees[0]!.statut, 'joue');
  assert.equal(m.sources.length, 1);
});

test('un son préchargé ne se récupère pas au clic ; un gros fichier s’ouvre au clic en élément média', async () => {
  const m = monde({ '/f/g': LIMITE_DECODAGE_OCTETS + 1 });
  const l = creerLecteur(m.deps);
  await l.precharger([{ id: 'p', url: '/f/p' }, { id: 'g', url: '/f/g' }]);
  const avant = m.chargees.length;
  await l.jouer(s('p'));
  assert.equal(m.chargees.length, avant, 'pas de second chargement');
  assert.equal(m.sources.length, 1);
  await l.jouer(s('g'));
  assert.equal(m.elements.length, 1);
  assert.equal(m.elements[0]!.src, '/f/g');
  assert.equal(m.sources.length, 1, 'pas décodé entier');
});

test('libérer la précharge n’arrête aucun son, et le clic suivant recharge', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.precharger([{ id: 'a', url: '/f/a' }, { id: 'b', url: '/f/b' }]);
  await l.jouer(s('a'));
  l.libererPrecharge();
  assert.deepEqual(l.etat().entrees.map((e) => [e.id, e.statut]), [['a', 'joue']]);
  assert.equal(m.sources[0]!.stoppee, false);
  const n = m.chargees.length;
  await l.jouer(s('b'));
  assert.equal(m.chargees.length, n + 1);
});

test('précharge en vol libérée : rien n’est gardé', async () => {
  const m = monde({}, { attente: true });
  const l = creerLecteur(m.deps);
  const fin = l.precharger([{ id: 'a', url: '/f/a' }]);
  await attendre();
  l.libererPrecharge();
  m.portes.splice(0).forEach((p) => p());
  await fin;
  const n = m.chargees.length;
  const jeu = l.jouer(s('a'));
  await attendre();
  m.portes.splice(0).forEach((p) => p());
  await jeu;
  assert.equal(m.chargees.length, n + 1);
});

test('mode de l’entrée : un bruitage réglé sur fond boucle ; un fond réglé sur bruitage joue une fois', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(s('x', { type: 'bruitage', mode: 'fond' }));
  await l.jouer(s('y', { type: 'fond', mode: 'bruitage', boucle: true }));
  assert.deepEqual(m.sources.map((x) => x.loop), [true, false]);
  assert.deepEqual(l.etat().entrees.map((e) => e.mode), ['fond', 'bruitage']);
});

test('deux entrées du même son = un son : la seconde arrête la première', async () => {
  const l = creerLecteur(monde().deps);
  await l.jouer(s('a', { boucle: true }));
  await l.jouer(s('a', { boucle: false, gain: 3 }));
  assert.deepEqual(l.etat().entrees, []);
});

test('volume par son : règle ce son seul, ni les autres ni le volume du type ni le général', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(s('a'));
  await l.jouer(s('b'));
  const [na, nb] = [m.gains.at(-2)!, m.gains.at(-1)!];
  const avantB = nb.gain.rampes.at(-1);
  const volumes = { ...l.etat().volumes };
  const noeudsType = m.gains.slice(0, 4).map((g) => g.gain.value);
  l.reglerSon('a', 0.3);
  assert.ok(Math.abs((na.gain.value) - 0.3) < 1e-9);
  assert.equal(nb.gain.rampes.at(-1), avantB);
  assert.deepEqual(l.etat().volumes, volumes);
  assert.deepEqual(m.gains.slice(0, 4).map((g) => g.gain.value), noeudsType);
  assert.deepEqual(l.etat().entrees.map((e) => e.volume), [0.3, 1]);
  l.reglerSon('a', 7);
  assert.equal(l.etat().entrees[0]!.volume, 1);
  l.reglerSon('a', -1);
  assert.equal(l.etat().entrees[0]!.volume, 0);
});

test('volume par son : se combine avec le gain mesuré + d’entrée', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(s('a', { gain: 6, gainMesure: -6 }));
  l.reglerSon('a', 0.5);
  assert.ok(Math.abs(m.gains.at(-1)!.gain.value - 0.5) < 1e-9);
});

test('volume par son réglé pendant le fondu d’entrée : la rampe en cours vise le nouveau volume', async () => {
  const m = monde();
  const l = creerLecteur(m.deps);
  await l.jouer(s('a'));
  l.reglerSon('a', 0.2);
  const n = m.gains.at(-1)!;
  const final = n.gain.rampes.at(-1) ?? n.gain.value;
  assert.ok(Math.abs(final - 0.2) < 1e-9, `la rampe vise ${final}`);
});

test('volume par son réglé pendant le chargement : il s’applique au démarrage', async () => {
  const m = monde({}, { attente: true });
  const l = creerLecteur(m.deps);
  const jeu = l.jouer(s('a'));
  await attendre();
  l.reglerSon('a', 0.2);
  m.portes.splice(0).forEach((p) => p());
  await jeu;
  const n = m.gains.at(-1)!;
  const final = n.gain.rampes.at(-1) ?? n.gain.value;
  assert.ok(Math.abs(final - 0.2) < 1e-9, `le nœud finit à ${final}`);
});
