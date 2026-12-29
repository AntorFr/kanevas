// The sound that comes out in a browser, on a fake audio context: it does what it is told, and nothing else.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LIMITE_DECODAGE_OCTETS, type Dependances, type ElementMedia, type ReponseFichier } from '../../../../sons/lecteur';
import type { SonADemarrer } from './port';
import { sortieSonWeb } from './son-web';

type Rampe = [quoi: 'pose' | 'rampe', valeur: number, t: number];

function monde(reponses: Record<string, Partial<ReponseFichier> & { taille?: number; attendre?: Promise<unknown> }> = {}) {
  let etat = 'running';
  const gains: { value: number; rampes: Rampe[]; libre: boolean }[] = [];
  const sources: { loop: boolean; lancee: boolean; arretee: boolean; onended: (() => void) | null }[] = [];
  const elements: (ElementMedia & { lus: number })[] = [];
  const planifies: { fn: () => void; ms: number }[] = [];
  const demandes: string[] = [];
  let refuserLecture = false;
  const ctx = {
    currentTime: 10,
    get state() { return etat; },
    destination: {},
    createGain() {
      const g = { value: 1, rampes: [] as Rampe[], libre: false };
      gains.push(g);
      return {
        connect() {}, disconnect() { g.libre = true; },
        gain: {
          get value() { return g.value; }, set value(v: number) { g.value = v; }, cancelScheduledValues() {},
          setValueAtTime(v: number, t: number) { g.value = v; g.rampes.push(['pose', v, t]); },
          linearRampToValueAtTime(v: number, t: number) { g.value = v; g.rampes.push(['rampe', v, t]); },
        },
      };
    },
    createBufferSource() {
      const s = { connect() {}, disconnect() {}, buffer: null as unknown, loop: false, onended: null as (() => void) | null, lancee: false, arretee: false, start() { this.lancee = true; }, stop() { this.arretee = true; } };
      sources.push(s);
      return s;
    },
    createMediaElementSource: () => ({ connect() {}, disconnect() {} }),
    decodeAudioData: async (d: ArrayBuffer) => { if (d.byteLength === 0) throw new Error('cannot decode'); return {}; },
    resume: async () => { etat = 'running'; ctx.onstatechange?.(); },
    onstatechange: null as (() => void) | null,
  };
  const deps: Dependances = {
    creerContexte: () => ctx,
    async chercher(url) {
      demandes.push(url);
      const { taille = 1000, attendre, ...r } = reponses[url] ?? {};
      await attendre;
      const status = r.status ?? 200;
      return { ok: status < 400, status, headers: { get: () => String(taille) }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8), ...r };
    },
    creerElement() {
      const el = {
        src: '', loop: false, crossOrigin: null, preload: '', onerror: null, onended: null, lus: 0, pause() {}, removeAttribute() {},
        async play() { if (refuserLecture) throw Object.assign(new Error('click first'), { name: 'NotAllowedError' }); el.lus += 1; },
      } as ElementMedia & { lus: number };
      elements.push(el);
      return el;
    },
    apres: (fn, ms) => void planifies.push({ fn, ms }),
  };
  return {
    sortie: sortieSonWeb((ref) => `/m/${ref}`, deps), gains, sources, elements, planifies, demandes,
    passerA(e: string) { etat = e; ctx.onstatechange?.(); },
    depart(e: string) { etat = e; },
    refuserLecture(v: boolean) { refuserLecture = v; },
  };
}
const son = (id: string, plus: Partial<SonADemarrer> = {}): SonADemarrer => ({ id, media: id, nom: `Son ${id}`, lecture: 'fond', boucle: true, gainDb: 0, fonduS: 0, ...plus });
const statuts = (m: ReturnType<typeof monde>) => m.sortie.etat().sons.map((s) => [s.id, s.statut]);
/** The general gain and the three ways of playing come first: the gain of the n-th sound follows. */
const gainDuSon = (m: ReturnType<typeof monde>, n: number) => m.gains[4 + n]!;

test('un son démarre à son niveau, monte en ligne droite sur son fondu, et se dit joué', async () => {
  const m = monde();
  await m.sortie.demarrer(son('pluie', { gainDb: -20, fonduS: 2 }));
  assert.deepEqual(m.demandes, ['/m/pluie']);
  assert.deepEqual(gainDuSon(m, 0).rampes, [['pose', 0, 10], ['rampe', 0.1, 12]]);
  assert.deepEqual([m.sources[0]!.loop, m.sources[0]!.lancee], [true, true]);
  assert.deepEqual(m.sortie.etat().sons, [{ id: 'pluie', nom: 'Son pluie', lecture: 'fond', boucle: true, gainDb: -20, statut: 'joue' }]);
  assert.equal(m.sortie.etat(), m.sortie.etat());
});

test('la sortie ne décide de rien : une musique n’en arrête pas une autre', async () => {
  const m = monde();
  await m.sortie.demarrer(son('a', { lecture: 'musique' }));
  await m.sortie.demarrer(son('b', { lecture: 'musique' }));
  assert.deepEqual(statuts(m), [['a', 'joue'], ['b', 'joue']]);
});

test('relancer un son qui joue le reprend du début ; arrêter descend sur son fondu puis libère', async () => {
  const m = monde();
  await m.sortie.demarrer(son('a'));
  await m.sortie.demarrer(son('a', { gainDb: 6 }));
  assert.deepEqual([m.sources[0]!.arretee, m.sources[1]!.arretee, m.sortie.etat().sons.length], [true, false, 1]);
  await m.sortie.arreter('a', 1.5);
  assert.deepEqual(m.sortie.etat().sons, []);
  assert.deepEqual(gainDuSon(m, 1).rampes.at(-1), ['rampe', 0, 11.5]);
  assert.equal(m.sources[1]!.arretee, false);
  assert.equal(m.planifies[0]!.ms, 1550);
  m.planifies[0]!.fn();
  assert.equal(m.sources[1]!.arretee, true);
  await m.sortie.arreter('inconnu', 1);
});

test('un son arrêté pendant qu’il se charge ne démarre jamais ; un niveau changé alors est celui qu’on entend', async () => {
  let livrer = (): void => undefined;
  const attendre = new Promise<void>((ok) => { livrer = ok; });
  const m = monde({ '/m/a': { attendre }, '/m/b': { attendre } });
  const [a, b] = [m.sortie.demarrer(son('a')), m.sortie.demarrer(son('b'))];
  assert.deepEqual(statuts(m), [['a', 'chargement'], ['b', 'chargement']]);
  await m.sortie.arreter('a', 0);
  await m.sortie.reglerGain('b', -20, 1);
  livrer();
  await Promise.all([a, b]);
  assert.deepEqual(statuts(m), [['b', 'joue']]);
  assert.deepEqual([m.sources.length, gainDuSon(m, 0).value], [1, 0.1]);
});

test('un fichier absent ou indéchiffrable est refusé par son code, un serveur en panne laisse le son à retenter', async () => {
  const m = monde({ '/m/absent': { status: 404 }, '/m/bruit': { arrayBuffer: async () => new ArrayBuffer(0) }, '/m/panne': { status: 503 } });
  await assert.rejects(m.sortie.demarrer(son('absent')), { message: 'media_absent' });
  await assert.rejects(m.sortie.demarrer(son('bruit')), { message: 'son_illisible' });
  assert.deepEqual(statuts(m), []);
  await m.sortie.demarrer(son('panne'));
  assert.deepEqual(statuts(m), [['panne', 'interrompue']]);
});

test('un bruitage qui finit quitte la liste et le dit ; un gros fichier se lit au fil de l’eau et se coupe en route', async () => {
  const m = monde({ '/m/long': { taille: LIMITE_DECODAGE_OCTETS + 1 } });
  let signaux = 0;
  const arreter = m.sortie.abonner(() => { signaux += 1; });
  await m.sortie.demarrer(son('porte', { lecture: 'bruitage', boucle: false }));
  await m.sortie.demarrer(son('long', { boucle: false }));
  assert.deepEqual([m.sources.length, m.elements[0]!.src, m.elements[0]!.lus, m.elements[0]!.crossOrigin], [1, '/m/long', 1, 'use-credentials']);
  const avant = signaux;
  m.sources[0]!.onended!();
  assert.equal(signaux, avant + 1);
  assert.deepEqual(statuts(m), [['long', 'joue']]);
  m.elements[0]!.onerror!();
  assert.deepEqual(statuts(m), [['long', 'interrompue']]);
  arreter();
  await m.sortie.demarrer(son('long'));
  assert.deepEqual(statuts(m), [['long', 'joue']]);
  assert.equal(signaux, avant + 2);
});

test('tout couper prend tout, ou seulement ces façons de jouer ; un volume vaut pour ce qui joue et ce qui viendra', async () => {
  const m = monde();
  await m.sortie.reglerVolume('musique', 0.4);
  await m.sortie.demarrer(son('m', { lecture: 'musique' }));
  await m.sortie.demarrer(son('f'));
  assert.deepEqual(m.gains.slice(0, 4).map((g) => g.value), [1, 1, 0.4, 1]);
  await m.sortie.reglerVolume('general', 3);
  assert.deepEqual(m.sortie.etat().volumes, { general: 1, fond: 1, musique: 0.4, bruitage: 1 });
  await m.sortie.toutCouper(0, ['musique']);
  assert.deepEqual(statuts(m), [['f', 'joue']]);
  await m.sortie.toutCouper(1);
  assert.deepEqual([statuts(m), m.planifies.length], [[], 1]);
});

test('avant le premier clic la sortie est bloquée, `activer` lance ce qui attendait ; coupée ensuite, elle est interrompue', async () => {
  const m = monde({ '/m/long': { taille: LIMITE_DECODAGE_OCTETS + 1 } });
  m.depart('suspended');
  m.refuserLecture(true);
  await m.sortie.demarrer(son('long'));
  assert.deepEqual([m.sortie.etat().bloque, m.sortie.etat().interrompu, statuts(m)], [true, false, [['long', 'chargement']]]);
  m.refuserLecture(false);
  await m.sortie.activer();
  assert.deepEqual([m.sortie.etat().bloque, m.elements[0]!.lus, statuts(m)], [false, 1, [['long', 'joue']]]);
  m.passerA('interrupted');
  assert.deepEqual([m.sortie.etat().bloque, m.sortie.etat().interrompu], [false, true]);
  m.passerA('running');
  assert.equal(m.sortie.etat().interrompu, false);
});
