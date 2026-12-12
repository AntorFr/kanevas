// Black-box tests of kanevas-carte-rendu-liens-profonds (B-119, P-29, AD-rendu-7), written from its sheet (« Livre », exit criterion)
// and docs/parcours.md (P-29 « Share a place ») — not from the code. Real server in stub mode, real SQLite, real routes.
// The address of a body has no route of its own (the screen reads it): its door is the read of the system's interior, which the
// screen calls; the page itself is the rendered « Page introuvable. », proved on screen in src/e2e/liens-profonds-ensemble-ecran-besoin.test.ts.
//
// TEST PLAN
//   B-119 nominal    : Léa (Player) reads the interior of a readable system: 200, each body carries its `cle` (« clyra-ii »), no numeric-id-only key
//   B-119 bords      : a system seeded with a body of key with a space ; a hexagon with no system
//   B-119 exclusions : Léa on a hidden system and on a hexagon with no system: same status, same bytes, no name nor key of the hidden bodies ;
//                      the GM reads the hidden system (the secret is the Player's, not the GM's) ; no session: refused, never the interior
//   échec            : a coordinate that is no integer answers like an unknown hexagon, not a 400/500
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { startServer, type Any, type Server } from '../e2e/harnais.test.js';

const OUVERT = { q: 70, r: 71 };
const CACHE = { q: 72, r: 71 };
let srv: Server;
let E = 0;
let G = 0;
const cookies: Record<string, string> = {};
after(() => srv?.stop());

async function lire(compte: string | null, chemin: string): Promise<{ status: number; texte: string }> {
  if (compte && !cookies[compte]) {
    const r = await fetch(`${srv.base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}` });
    cookies[compte] = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  }
  const r = await fetch(srv.base + chemin, { redirect: 'manual', headers: compte ? { cookie: cookies[compte]! } : {} });
  return { status: r.status, texte: await r.text() };
}
const interieur = (compte: string | null, q: number | string, r: number | string) =>
  lire(compte, `/api/univers/${E}/outils/swn/galaxie/galaxies/${G}/interieur/${q}/${r}`);

describe('B-119 / P-29 : l’intérieur d’un système, porte de l’adresse d’un astre', () => {
  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-liens-profonds-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    const us = JSON.parse((await lire('antor', '/api/univers')).texte) as Any;
    E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cs = JSON.parse((await lire('antor', `/api/univers/${E}/cartes`)).texte) as Any;
    G = Number(String(cs.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const o = sys.run(G, E, 'lp-clyra', 'Clyra', OUVERT.q, OUVERT.r, 0).lastInsertRowid as number;
      ast.run(o, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil de Clyra', 0, 0, 0.3);
      ast.run(o, 'clyra-ii', 'planete', null, 0, 'tellurique', 'Clyra II', 2, 3, 0.3);
      ast.run(o, 'mon astre', 'planete', null, 0, 'gazeuse', 'Astre à espace', 3, 4, 0.3);
      const c = sys.run(G, E, 'lp-cache', 'Zorglub-secret', CACHE.q, CACHE.r, 1).lastInsertRowid as number;
      ast.run(c, 'soleil-cache', 'etoile', null, 0, 'rouge', 'Soleil de Zorglub', 0, 0, 0.3);
      ast.run(c, 'zorglub-ii', 'planete', null, 0, 'lave', 'Zorglub II', 2, 3, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });

  it('nominal : Léa lit Clyra, chaque astre porte sa clé (« clyra-ii »), jamais seulement un id numérique', async () => {
    const rep = await interieur('lea', OUVERT.q, OUVERT.r);
    assert.equal(rep.status, 200);
    assert.ok(rep.texte.includes('"cle":"clyra-ii"'), rep.texte.slice(0, 400));
    assert.ok(rep.texte.includes('"cle":"mon astre"'));
    assert.ok(rep.texte.includes('Clyra II'));
  });

  it('exclusion : un système caché à Léa répond comme un hexagone sans système, mêmes octets, sans nom ni clé de ses astres', async () => {
    const cache = await interieur('lea', CACHE.q, CACHE.r);
    const inconnu = await interieur('lea', 90, 90);
    assert.equal(inconnu.status, 404);
    assert.equal(cache.status, 404);
    assert.equal(cache.texte, inconnu.texte);
    for (const mot of ['Zorglub', 'zorglub-ii', 'soleil-cache', 'lp-cache']) assert.ok(!cache.texte.includes(mot), mot);
  });

  it('bord : le MJ lit le système caché (le secret est opposé au joueur seulement)', async () => {
    const rep = await interieur('antor', CACHE.q, CACHE.r);
    assert.equal(rep.status, 200);
    assert.ok(rep.texte.includes('"cle":"zorglub-ii"'));
  });

  it('bord : Teo, sans rôle dans l’univers, reçoit pour Clyra les mêmes octets que pour un hexagone sans système', async () => {
    const teo = await interieur('teo', OUVERT.q, OUVERT.r);
    const inconnu = await interieur('teo', 90, 90);
    assert.equal(teo.status, 404);
    assert.equal(teo.texte, inconnu.texte);
    assert.ok(!teo.texte.includes('clyra-ii'));
  });

  it('échec : une coordonnée qui n’est pas un entier répond comme un hexagone inconnu', async () => {
    const inconnu = await interieur('lea', 90, 90);
    const rep = await interieur('lea', 'x', 'y');
    assert.equal(rep.status, 404);
    assert.equal(rep.texte, inconnu.texte);
  });

  it('exclusion : sans session, l’intérieur n’est jamais rendu', async () => {
    const rep = await interieur(null, OUVERT.q, OUVERT.r);
    assert.notEqual(rep.status, 200);
    assert.ok(!rep.texte.includes('clyra-ii'));
  });
});
