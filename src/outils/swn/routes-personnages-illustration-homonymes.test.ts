import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

// An NPC or a ship that shares its source key with a character does not borrow the character's picture (AD-import-portrait-3).
const RACINE = mkdtempSync(join(tmpdir(), 'illustration-homonymes-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('../../routes/monde-routes-api.js');
const { avecCarteSpatiale, SEMIS_CARTE_SPATIALE } = await import('./monde-carte-spatiale.js');
const { table } = await import('../table/index.js');
const { semerSeance, SEANCE_PRETE, UNIVERS_SEANCE_ESSAI } = await import('../../bouchon/semis/seance.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('a character keeps its picture, an NPC and a ship of the same key get none', async () => {
  const app = await monterApi(avecCarteSpatiale({ modules: [table] }));
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  await semerSeance(app.db, RACINE);
  const un = (q: string, ...a: unknown[]) => app.db.prepare(q).get(...a) as any;
  const antor = un("SELECT id FROM comptes WHERE username = 'antor'").id as number;
  const headers = { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: antor, groups: [] }))}` };
  const univers = un('SELECT id FROM univers WHERE nom = ?', UNIVERS_SEANCE_ESSAI).id as number;
  const S = `/api/univers/${univers}/outils/table/seance/seances/${SEANCE_PRETE}`;
  const req = async (method: 'GET' | 'POST', url: string, payload?: object) => {
    const r = await app.inject({ method, url, headers, ...(payload === undefined ? {} : { payload }) });
    assert.ok(r.statusCode < 300, `${method} ${url} -> ${r.statusCode} ${r.body}`);
    return r.json();
  };
  // The stub's profiles and combat sheets all have a picture: none for this test.
  for (const t of ['swn_catalogue_profils', 'swn_catalogue_vaisseaux_combat']) app.db.exec(`UPDATE ${t} SET donnees = json_remove(donnees, '$.portrait', '$.fiche')`);
  const avant = await req('GET', `${S}/preparation`);
  const paquetAvant = await req('GET', `${S}/paquet`);
  const [premier, second] = avant.participants.filter((p: any) => p.genre === 'swn/pj' && p.portrait);
  const seance = un('SELECT id FROM seance_seances WHERE univers_id = ? AND cle = ?', univers, SEANCE_PRETE).id as number;
  // A real profile and a real ship join, and a character takes the key of each.
  const autres = ['swn/pnj', 'swn/vaisseau'].map((genre, i) => {
    // The ship comes from the reserve; no profile is in it (nothing was kept of any), so one is read from the share.
    const libre = (x: string) => !avant.participants.some((p: any) => p.source === x);
    const source: string | undefined = genre === 'swn/pnj'
      ? Object.entries<any>(paquetAvant.contributions['swn/seance'].profils).find(([x, v]) => libre(x) && !/"(portrait|fiche)":"/.test(JSON.stringify(v)))?.[0]
      : avant.reserve.find((x: any) => x.genre === genre && !/"(portrait|fiche)":"/.test(JSON.stringify(x.amorce)) && libre(x.source))?.source;
    assert.ok(source, genre);
    const pj = [premier, second][i];
    app.db.prepare('UPDATE swn_personnages SET cle = ? WHERE univers_id = ? AND cle = ?').run(source, univers, pj.source);
    app.db.prepare('UPDATE seance_participants SET source_cle = ? WHERE seance_id = ? AND cle = ?').run(source, seance, pj.cle);
    app.db.prepare(`INSERT INTO seance_participants (seance_id, cle, pid, genre, nom, source_outil, source_cle, ajoute_le)
      VALUES (?, ?, ?, ?, 'Homonyme', 'swn/seance', ?, '2026-01-01T00:00:00.000Z')`).run(seance, `homonyme.${i}`, `homonyme0${i}`, genre, source);
    return { cle: `homonyme.${i}`, genre };
  });

  const prep = await req('GET', `${S}/preparation`);
  const paquet = await req('GET', `${S}/paquet`);
  await req('POST', `${S}/commandes`, { geste: 'geste-000001', commandes: [{ sorte: 'table/socle:ouvrir', forme: 1, donnees: {} }] });
  let n = 1;
  const ecran = async (participant: string) => {
    await req('POST', `${S}/commandes`, { geste: `geste-${String(n += 1).padStart(6, '0')}`, commandes: [{ sorte: 'table/fil:montrer', forme: 1, donnees: { vue: { genre: 'portrait', participant } } }] });
    return (await req('GET', `${S}/vue?role=affichage`)).vue.vue.genre as string;
  };
  for (const p of [premier, second, ...autres]) {
    const sien = p.cle === premier.cle || p.cle === second.cle;
    assert.equal(Boolean(prep.participants.find((x: any) => x.cle === p.cle).portrait), sien, `preparation ${p.genre}`);
    assert.equal(paquet.portraits?.[p.cle] !== undefined, sien, `package ${p.genre}`);
    assert.equal((await ecran(p.cle)) === 'portrait', sien, `players' screen ${p.genre}`);
  }
});
