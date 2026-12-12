// Door of the effects of kanevas-carte-rendu-zones-illustrations (B-119, P-27, E-23), written from the exit criterion and the screen
// criteria of docs/ecrans.md, not from the code: « par la route, `lireInterieur` donne les `parametres` d'une formation sous la garde du
// système et rien pour un système que la joueuse ne lit pas ». The door is the route the screen calls: GET …/interieur/:q/:r.
// The panel's drawing is made by the browser from these `parametres` (no route, no column): this file proves what is handed to it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Any, lire, type Monde, monde } from './monde-lot-cartes.js';

const url = (m: Monde, q: number, r: number) => `/api/univers/${m.uid}/outils/swn/galaxie/galaxies/${m.gid}/interieur/${q}/${r}`;
// Fixture: « Port-Sel » (0, 0) is readable by everyone; « Station fantôme » (-4, 2) is a secret system.
const PORT_SEL = 1;
const FANTOME = 4;

function formations(m: Monde) {
  const ins = m.app.db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
  ins.run(PORT_SEL, 'ceinture', 'anneau', 0, 'Ceinture neutre', JSON.stringify({ de: 2.6, a: 3.4 }));
  ins.run(PORT_SEL, 'nebuleuse', 'nuage', 0, 'Nébuleuse neutre', JSON.stringify({ orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.4 } }));
  ins.run(PORT_SEL, 'anomalie', 'nuage', 0, 'Anomalie neutre', JSON.stringify({ orbite: 6, heure: 9, lentille: { force: 0.7, couleur: '#ffd27a' } }));
  ins.run(PORT_SEL, 'brume', 'nuage', 0, 'Brume nue', JSON.stringify({ orbite: 4, heure: 2 }));
  ins.run(FANTOME, 'cachee', 'nuage', 0, 'Brume du fantôme', JSON.stringify({ orbite: 5, heure: 1, voile: { couleur: '#ff0000', force: 0.9 }, lentille: { force: 1.3, couleur: '#00ff00' } }));
}

test('B-119 nominal : Léa, Joueuse, lit les formations de Port-Sel avec leurs parametres de voile et de lentille tels que posés', async () => {
  const m = await monde();
  formations(m);
  const r = await lire(m, 'lea', url(m, 0, 0));
  assert.equal(r.status, 200);
  const par = (cle: string) => r.json.formations.find((f: Any) => f.cle === cle);
  assert.equal(r.json.formations.length, 4);
  assert.equal(par('ceinture').forme, 'anneau');
  assert.deepEqual(par('ceinture').parametres, { de: 2.6, a: 3.4 });
  assert.equal(par('nebuleuse').forme, 'nuage');
  assert.deepEqual(par('nebuleuse').parametres.voile, { couleur: '#5a6cff', force: 0.4 });
  assert.equal(par('nebuleuse').parametres.lentille, undefined);
  assert.deepEqual(par('anomalie').parametres.lentille, { force: 0.7, couleur: '#ffd27a' });
  assert.equal(par('anomalie').parametres.voile, undefined);
});

test('B-119 bords : un nuage sans voile ni lentille rend ses parametres sans clé inventée (le défaut est celui du dessin)', async () => {
  const m = await monde();
  formations(m);
  const r = await lire(m, 'lea', url(m, 0, 0));
  assert.deepEqual(r.json.formations.find((f: Any) => f.cle === 'brume').parametres, { orbite: 4, heure: 2 });
});

test('B-119 bords : Antor, MJ, lit la même formation que Léa à l’identique (parametres, nom, forme)', async () => {
  const m = await monde();
  formations(m);
  const lea = (await lire(m, 'lea', url(m, 0, 0))).json.formations;
  const antor = (await lire(m, 'antor', url(m, 0, 0))).json.formations;
  const cut = (l: Any[]) => l.map((f) => ({ cle: f.cle, forme: f.forme, nom: f.nom, parametres: f.parametres }));
  assert.deepEqual(cut(antor), cut(lea));
});

test('B-119 exclusion : Léa ne reçoit rien d’un système secret, ni formation, ni parametres, ni nom ; réponse « Page introuvable. »', async () => {
  const m = await monde();
  formations(m);
  const r = await lire(m, 'lea', url(m, -4, 2));
  assert.equal(r.status, 404);
  assert.match(r.texte, /Page introuvable\./);
  for (const trace of ['Brume du fantôme', 'cachee', '#ff0000', '#00ff00', 'lentille', 'voile', 'formations']) assert.ok(!r.texte.includes(trace), `la réponse ne porte pas « ${trace} »`);
});

test('B-119 exclusion : la réponse pour un système secret est la même, octet pour octet, que pour un système inconnu', async () => {
  const m = await monde();
  formations(m);
  const secret = await lire(m, 'lea', url(m, -4, 2));
  const inconnu = await lire(m, 'lea', url(m, 55, 55));
  assert.equal(inconnu.status, 404);
  assert.equal(secret.status, inconnu.status);
  assert.equal(secret.texte, inconnu.texte);
});

test('B-119 bords : Antor, MJ, lit les formations du système secret avec leurs parametres', async () => {
  const m = await monde();
  formations(m);
  const r = await lire(m, 'antor', url(m, -4, 2));
  assert.equal(r.status, 200);
  assert.equal(r.json.formations.length, 1);
  assert.deepEqual(r.json.formations[0].parametres, { orbite: 5, heure: 1, voile: { couleur: '#ff0000', force: 0.9 }, lentille: { force: 1.3, couleur: '#00ff00' } });
});

test('B-119 échec : sans session, aucune formation n’est rendue', async () => {
  const m = await monde();
  formations(m);
  const r = await m.app.inject({ method: 'GET', url: url(m, 0, 0) });
  assert.notEqual(r.statusCode, 200);
  assert.ok(!r.body.includes('Nébuleuse neutre'));
  assert.ok(!r.body.includes('#5a6cff'));
});
