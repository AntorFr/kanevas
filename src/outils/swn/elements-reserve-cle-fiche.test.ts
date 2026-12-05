import assert from 'node:assert/strict';
import { test } from 'node:test';

// Ensemble test of rouge-kanevas-32: the « Réservé au MJ » station stays absent (no gap, no count, no sheet link) for the
// player whatever the random key of a visible element looks like, in particular when it ends with the id of the linked sheet.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { creerFiche } = await import('../../services/fiches.js');
const { trouverCompte } = await import('../../services/comptes.js');

async function essai(suffixe: (fid: number) => string) {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cook = async (compte: string) => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const h = { antor: await cook('antor'), lea: await cook('lea') };
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one('SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  app.db.prepare('UPDATE swn_galaxies SET visible = 1 WHERE id = ?').run(g);
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) app.db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  const s = app.db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
    .run(g, E, 'ouvert', 'Vael', 42, 43).lastInsertRowid as number;
  for (const [c, genre, type, o, hh] of [['etoile', 'etoile', 'naine_jaune', 0, 0], ['mere', 'planete', 'rocheux', 2, 4]] as const)
    app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille) VALUES (?,?,?,?,?,?,1)').run(s, c, genre, type, o, hh);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}`;
  const req = (who: 'antor' | 'lea', method: 'GET' | 'PUT' | 'POST', path: string, payload?: unknown) =>
    app.inject({ method, url: `${base}/${path}`, headers: h[who], ...(payload === undefined ? {} : { payload: payload as object }) });
  const fid = creerFiche(app.db, trouverCompte(app.db, 'antor')!.id, E, { type: 'lieu', titre: 'Station Oméga', sections: [{ titre: 'Apparence', joueursLisent: true }] }).id as number;
  const ajout = async (corps: Record<string, unknown>) => {
    const v = (await req('antor', 'GET', 'interieur/42/43')).json();
    const r = await req('antor', 'POST', 'interieur/42/43/elements', { ...corps, versionSysteme: v.versionSysteme });
    assert.equal(r.statusCode, 201, r.body);
  };
  await ajout({ genre: 'vaisseau', nom: 'Visible', orbite: 3, heure: 2 });
  await ajout({ genre: 'station', nom: 'Oméga-Secrète', orbite: 6, heure: 6, secret: true });
  app.db.prepare("UPDATE swn_elements SET cle = ? WHERE nom = 'Visible'").run(`visible-ab12${suffixe(fid)}`);
  const v = (await req('antor', 'GET', 'interieur/42/43')).json();
  const st = v.elements.find((e: any) => e.nom === 'Oméga-Secrète');
  const lie = await req('antor', 'PUT', `interieur/42/43/elements/${st.cle}/fiche`, { ficheId: fid, version: st.version, versionSysteme: v.versionSysteme });
  assert.equal(lie.statusCode, 200, lie.body);
  const lea = await req('lea', 'GET', 'interieur/42/43');
  const modeJ = await app.inject({ method: 'GET', url: `${base}/interieur/42/43?mode=joueur`, headers: h.antor });
  return { fid, lea, modeJ };
}

async function verifier(suffixe: (fid: number) => string) {
  const { fid, lea, modeJ } = await essai(suffixe);
  assert.equal(lea.statusCode, 200, lea.body);
  assert.equal(modeJ.body, lea.body);
  const j = lea.json();
  assert.deepEqual(j.elements.map((e: any) => e.nom), ['Visible']);
  assert.ok(!lea.body.includes('Oméga'));
  assert.ok(!lea.body.includes('"reserve"'));
  // le lien de fiche de la station n'apparaît nulle part comme clé non nulle
  const liens: string[] = [];
  const parcourir = (n: unknown, c: string): void => {
    if (Array.isArray(n)) n.forEach((x, i) => parcourir(x, `${c}[${i}]`));
    else if (n && typeof n === 'object') for (const [k, x] of Object.entries(n)) { if (/fiche/i.test(k) && x !== null) liens.push(`${c}.${k}`); parcourir(x, `${c}.${k}`); }
  };
  parcourir(j, '$');
  assert.deepEqual(liens, [], `fiche ${fid}`);
}

test('critère : station « Réservé au MJ » absente de la joueuse, clé visible terminée par id de la fiche', async () => {
  await verifier((f) => String(f));
});
test('critère : station « Réservé au MJ » absente de la joueuse, clé visible terminée par id de la fiche puis 0', async () => {
  await verifier((f) => `${f}0`);
});
test('critère : station « Réservé au MJ » absente de la joueuse, clé visible terminée par un seul chiffre fixe 3', async () => {
  await verifier(() => '3');
});
