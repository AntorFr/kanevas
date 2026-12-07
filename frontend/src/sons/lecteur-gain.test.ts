// AD-sons-5: the player applies the `gain` of a sound's view (dB) through that sound's own gain node, 0 dB when it is null.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { creerLecteur, facteurDeGain, type Dependances, type ReponseFichier } from './lecteur';

type Param = { value: number; rampes: number[]; cancelScheduledValues(): void; setValueAtTime(v: number): void; linearRampToValueAtTime(v: number): void };
const param = (): Param => {
  const p: Param = { value: 1, rampes: [], cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v) { p.rampes.push(v); } };
  return p;
};
const noeud = () => ({ connect() {}, disconnect() {} });

function monde() {
  const gains: { gain: Param }[] = [];
  const ctx = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createGain: () => {
      const g = { ...noeud(), gain: param() };
      gains.push(g);
      return g;
    },
    createBufferSource: () => ({ ...noeud(), buffer: null, loop: false, onended: null, start() {}, stop() {} }),
    createMediaElementSource: () => noeud(),
    decodeAudioData: async () => ({}),
    resume: async () => {},
    onstatechange: null,
  };
  const deps: Dependances = {
    creerContexte: () => ctx as never,
    chercher: async () => ({ ok: true, status: 200, headers: { get: () => '1000' }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8) }) as ReponseFichier,
    creerElement: () => { throw new Error('pas de flux ici'); },
    apres: () => {},
  };
  return { deps, gains };
}

/** The gain node of the sound: the lecteur creates its general and type nodes first, so the sound's is the last one made. */
async function gainDe(demande: { type: 'musique' | 'fond' | 'bruitage'; gain?: number | null }) {
  const { deps, gains } = monde();
  const l = creerLecteur(deps);
  await l.jouer({ id: 's', nom: 'S', url: '/f/s', ...demande });
  return { valeur: valeurFinale(gains[gains.length - 1]!), cree: gains.length === 5 };
}

/** What the node ends at: the target of its fade-in when it has one, else its value. */
const valeurFinale = (g: { gain: Param }) => g.gain.rampes.at(-1) ?? g.gain.value;

test('deux sons de types différents : le nœud de gain de chacun vaut 10^(dB/20) de son gain', async () => {
  const a = await gainDe({ type: 'musique', gain: 5 });
  const b = await gainDe({ type: 'bruitage', gain: -6 });
  assert.ok(a.cree && b.cree);
  assert.ok(Math.abs(a.valeur - 10 ** (5 / 20)) < 1e-9);
  assert.ok(Math.abs(b.valeur - 10 ** (-6 / 20)) < 1e-9);
});

test('un gain nul, null ou absent : 0 dB, le nœud vaut 1', async () => {
  for (const gain of [0, null, undefined]) {
    const r = await gainDe({ type: 'fond', gain });
    assert.equal(r.valeur, 1, `gain ${String(gain)}`);
  }
});

test('facteurDeGain : 0 dB hors d’une valeur finie, +6 dB ≈ ×2, −20 dB = ×0,1', () => {
  assert.equal(facteurDeGain(null), 1);
  assert.equal(facteurDeGain(undefined), 1);
  assert.equal(facteurDeGain(Number.NaN), 1);
  assert.equal(facteurDeGain(Number.POSITIVE_INFINITY), 1);
  assert.ok(Math.abs(facteurDeGain(6) - 1.9953) < 1e-3);
  assert.ok(Math.abs(facteurDeGain(-20) - 0.1) < 1e-12);
});

test('le gain d’un son n’est pas un volume : les volumes de l’utilisateur restent à leur valeur', async () => {
  const { deps } = monde();
  const l = creerLecteur(deps);
  const avant = { ...l.etat().volumes };
  await l.jouer({ id: 's', nom: 'S', type: 'musique', url: '/f/s', gain: 9 });
  assert.deepEqual(l.etat().volumes, avant);
});

test('un son interrompu rejoué par « Réessayer » garde son gain', async () => {
  const { deps, gains } = monde();
  let appels = 0;
  const chercher = deps.chercher;
  deps.chercher = async (u, o) => (++appels === 1 ? Promise.reject(new Error('coupé')) : chercher(u, o));
  const l = creerLecteur(deps);
  await l.jouer({ id: 's', nom: 'S', type: 'fond', url: '/f/s', gain: 5 });
  assert.equal(l.etat().entrees[0]!.statut, 'interrompue');
  await l.reessayer('s');
  assert.equal(l.etat().entrees[0]!.statut, 'joue');
  assert.ok(Math.abs(valeurFinale(gains[gains.length - 1]!) - 10 ** (5 / 20)) < 1e-9);
});
