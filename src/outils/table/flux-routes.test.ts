// Tests of the stream of the session (session model § 8.3, § 8.4), read as bytes on a real HTTP server: a signal and nothing else,
// for whom something they may read has moved. No fixed delay: a stream is read until a frame arrives, and what must NOT have
// arrived is judged on the bytes that came before a later frame of the same stream.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, afterEach, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { SEANCE, mondeTable } = await import('./monde-table.js');
const { reglerBattementSeance } = await import('../../services/table/flux.js');
type Monde = Awaited<ReturnType<typeof mondeTable>>;
type Compte = 'antor' | 'lea' | 'teo' | 'mira';

const S = `/seances/${SEANCE}`;
/** Long enough that no heartbeat comes in unless a test asks for one. */
const SANS_BATTEMENT = 600_000;
const options = { timeout: 20_000 };

let w: Monde;
let port = 0;
const requetes = new Set<http.ClientRequest>();
before(async () => {
  reglerBattementSeance(SANS_BATTEMENT);
  w = await mondeTable();
  await w.ouvrir();
  await w.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'quai', mise_en_place: 'tout' } });
  await w.app.listen({ port: 0, host: '127.0.0.1' });
  port = (w.app.server.address() as AddressInfo).port;
});
afterEach(() => { reglerBattementSeance(SANS_BATTEMENT); for (const r of requetes) r.destroy(); requetes.clear(); });
after(() => w.app.close());

interface Suivi { statut: number; entetes: http.IncomingHttpHeaders; octets(): string; majs(): number; jusqua(re: RegExp): Promise<void>; fini: Promise<void> }
/** Follows the stream as this account, on the player's side of the door when `requete` says so. */
const suivre = (compte: Compte, requete = '', cle: string = SEANCE): Promise<Suivi> => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, path: `/api/univers/${w.u}/outils/table/seance/seances/${cle}/flux${requete}`, headers: w.entetes[compte]! }, (res) => {
    let octets = '';
    const attentes = new Set<() => void>();
    res.setEncoding('utf8');
    res.on('data', (d: string) => { octets += d; for (const voir of [...attentes]) voir(); });
    res.on('error', () => {});
    resolve({
      statut: res.statusCode!, entetes: res.headers, octets: () => octets, majs: () => octets.split('event: maj\n').length - 1,
      jusqua: (re) => new Promise((ok) => {
        const voir = () => { if (re.test(octets)) { attentes.delete(voir); ok(); } };
        attentes.add(voir);
        voir();
      }),
      fini: new Promise((ok) => { res.on('end', () => ok()); }),
    });
  });
  r.on('error', (e) => reject(e));
  requetes.add(r);
  r.end();
});
const nMaj = (n: number) => new RegExp(`(event: maj\\n[^]*){${n}}`);
/** One heartbeat on every stream: all that was sent before it has then arrived. */
const battre = async (...suivis: Suivi[]) => { reglerBattementSeance(5); await Promise.all(suivis.map((s) => s.jusqua(/event: battement\n/))); reglerBattementSeance(SANS_BATTEMENT); };
const noter = () => w.jouer({ sorte: 'table/fil:noter', donnees: { texte: 'Une note du MJ.' } });
const montrer = (image: string) => w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'image', image } } });

test('à l’ouverture : les en-têtes d’un flux, un signal, puis un battement ; jamais une donnée', options, async () => {
  const s = await suivre('antor');
  assert.equal(s.statut, 200);
  assert.match(String(s.entetes['content-type']), /^text\/event-stream/);
  assert.match(String(s.entetes['cache-control']), /no-cache.*no-transform/);
  assert.equal(s.entetes['x-accel-buffering'], 'no');
  await s.jusqua(nMaj(1));
  await battre(s);
  assert.match(s.octets(), /^retry: 3000\n\n(event: (maj|battement)\ndata: \{\}\n\n)+$/);
});

test('un geste caché signale le MJ et se tait pour le joueur ; un geste montré signale les deux', options, async () => {
  w.ouvrirAux('membres');
  await montrer('plan-du-quai');
  const [mj, lea] = await Promise.all([suivre('antor'), suivre('lea')]);
  await Promise.all([mj.jusqua(nMaj(1)), lea.jusqua(nMaj(1))]);
  await noter();
  await mj.jusqua(nMaj(2));
  await battre(lea);
  assert.equal(lea.majs(), 1);
  await montrer('salle-des-machines');
  await Promise.all([mj.jusqua(nMaj(3)), lea.jusqua(nMaj(2))]);
  assert.ok(!/salle|pj\.|\d{4}-/.test(lea.octets()));
});

test('l’écran de la table n’est pas signalé de ce qui n’est qu’à un joueur ; un MJ en mode joueur suit comme un joueur', options, async () => {
  w.ouvrirAux('membres');
  const [lea, ecran, joueur] = await Promise.all([suivre('lea'), suivre('lea', '?role=affichage'), suivre('antor', '?mode=joueur')]);
  await Promise.all([lea, ecran, joueur].map((s) => s.jusqua(nMaj(1))));
  // The hero of Léa loses life: only the one who holds her has it in what they read.
  await w.jouer({ sorte: 'essai/heros:vie', espace: 'entite:pj.ilse-varn', donnees: { delta: -1 } });
  await lea.jusqua(nMaj(2));
  await battre(ecran, joueur);
  assert.deepEqual([ecran.majs(), joueur.majs()], [1, 1]);
});

test('l’en-tête, la composition, les éléments, la délégation signalent le MJ, par l’une ou l’autre porte', options, async () => {
  const s = await suivre('antor');
  await s.jusqua(nMaj(1));
  let n = 1;
  for (const appel of [w.portes.session, w.portes.jeton]) {
    const version = async () => ((await appel('GET', S)).json() as { version: number }).version;
    for (const [chemin, corps] of [
      [S, { titre: `La balise ${n}`, version_lue: await version() }],
      [`${S}/elements`, { elements: [{ cle: `son-${n}`, genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } }] }],
      [`/scenarios/${encodeURIComponent(w.balise.cle)}/elements`, { elements: [{ cle: `bruit-${n}`, genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } }] }],
      [`${S}/participants/pj.dorian-hale/confie`, { compteId: n === 1 ? w.comptes.teo : null }],
    ] as const) {
      const r = await appel('PUT', chemin, corps);
      assert.ok(r.statusCode < 300, r.body);
      await s.jusqua(nMaj(n += 1));
    }
  }
});

test('ce qui s’écrit ailleurs se voit au battement suivant', options, async () => {
  const s = await suivre('antor');
  await s.jusqua(nMaj(1));
  w.db.prepare("UPDATE seance_seances SET titre = 'Changée ailleurs', version = version + 1 WHERE cle = ?").run(SEANCE);
  await battre(s);
  assert.equal(s.majs(), 2);
});

test('la séance refermée aux joueurs ferme leur flux ; le MJ garde le sien', options, async () => {
  w.ouvrirAux('membres');
  const [mj, lea] = await Promise.all([suivre('antor'), suivre('lea')]);
  await Promise.all([mj.jusqua(nMaj(1)), lea.jusqua(nMaj(1))]);
  w.ouvrirAux('personne');
  reglerBattementSeance(5);
  await lea.fini;
  await mj.jusqua(/event: battement\n/);
});

test('une séance inconnue, fermée, ou un autre univers : introuvable, avant le premier octet du flux', options, async () => {
  w.ouvrirAux('personne');
  for (const s of [await suivre('antor', '', 'jamais-creee'), await suivre('lea'), await suivre('mira')]) {
    assert.equal(s.statut, 404);
    await s.fini;
    assert.ok(!s.octets().includes('event:'));
  }
});

test('l’arrêt du serveur ferme les flux ouverts', options, async () => {
  const m = await mondeTable();
  await m.ouvrir();
  await m.app.listen({ port: 0, host: '127.0.0.1' });
  const [avant, vrai] = [port, w];
  try {
    port = (m.app.server.address() as AddressInfo).port;
    w = m;
    const s = await suivre('antor');
    await s.jusqua(nMaj(1));
    await Promise.all([m.app.close(), s.fini]);
  } finally {
    port = avant;
    w = vrai;
  }
});
