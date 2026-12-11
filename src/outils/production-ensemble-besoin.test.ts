// Besoin (docs/mcp.md, kanevas-modules-production): a delivered tool module is active in every deployment, with no
// extra gesture. Played on a server launched as the image (NODE_ENV=production, no KANEVAS_STUB), in a child process.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function enProduction(corps: string): any {
  const code = `
    const { buildApp } = await import('./src/app.js');
    const { assurerCompte } = await import('./src/services/comptes.js');
    const { creerUnivers } = await import('./src/services/univers.js');
    const { creerEtRattacherSysteme } = await import('./src/services/systemes.js');
    const { creerJeton } = await import('./src/services/jetons.js');
    const { cleDeUnivers } = await import('./src/services/cles.js');
    const { poserActivation } = await import('./src/services/outils.js');
    const app = await buildApp();
    const compte = assurerCompte(app.db, 'antor');
    const u = creerUnivers(app.db, compte.id, { nom: 'U' });
    const s = creerEtRattacherSysteme(app.db, compte.id, u.id, { nom: 'Stars Without Number' });
    poserActivation(app.db, compte.id, { niveau: 'systeme', id: s.id ?? s.systeme?.id }, 'swn/galaxie', true);
    const cookie = 'kanevas_session=' + app.signCookie(Buffer.from(JSON.stringify({ id: compte.id, groups: [] })).toString('base64url'));
    const jeton = creerJeton(app.db, compte.id, { nom: 'Agent', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' } }, app.horloge());
    const cle = cleDeUnivers(app.db, u.id);
    const sid = s.id ?? s.systeme?.id;
    const sortie = {};
    ${corps}
    console.log('SORTIE' + JSON.stringify(sortie));
    await app.close();`;
  const base: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !/^(NODE_ENV|KANEVAS_STUB|OIDC_|DB_PATH)/.test(k)) base[k] = v;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code],
    { env: { ...base, NODE_ENV: 'production', DB_PATH: ':memory:', SESSION_SECRET: 'x'.repeat(32) }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const ligne = r.stdout.split('\n').find((l) => l.startsWith('SORTIE'));
  assert.ok(ligne, r.stdout + r.stderr);
  return JSON.parse(ligne.slice(6));
}

test('production : le jeton MJ voit swn_lire_systeme et les neuf écritures swn sur la porte /mcp, sans bouchon', () => {
  const s = enProduction(`
    const r = await app.inject({ method: 'POST', url: '/mcp/' + cle, headers: {
      authorization: 'Bearer ' + jeton.valeur, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      payload: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) });
    sortie.status = r.statusCode;
    sortie.noms = r.json().result.tools.map((t) => t.name);`);
  assert.equal(s.status, 200);
  const swn = s.noms.filter((n: string) => n.startsWith('swn_')).sort();
  assert.deepEqual(swn, ['swn_ancrer_systeme', 'swn_completer_astre', 'swn_completer_element', 'swn_deplacer_astre',
    'swn_lire_systeme', 'swn_masquer_systeme', 'swn_placer_astre', 'swn_placer_element', 'swn_retirer', 'swn_tracer_formation']);
});

test('production : l\'onglet Outils d\'un univers offre swn et battlemap, aucun outil d\'essai', () => {
  const s = enProduction(`
    const r = await app.inject({ method: 'GET', url: '/api/univers/' + u.id + '/outils', headers: { cookie } });
    sortie.status = r.statusCode;
    sortie.cles = (r.json().outils ?? []).map((o) => o.cle);`);
  assert.equal(s.status, 200);
  assert.ok(s.cles.some((c: string) => c.startsWith('swn/')), JSON.stringify(s.cles));
  assert.ok(s.cles.some((c: string) => c.startsWith('battlemap/')), JSON.stringify(s.cles));
  assert.deepEqual(s.cles.filter((c: string) => c.startsWith('essai/')), []);
});

test('production : le système de jeu offre les outils swn et battlemap, et aucun d\'essai', () => {
  const s = enProduction(`
    const r = await app.inject({ method: 'GET', url: '/api/systemes/' + sid + '/outils', headers: { cookie } });
    sortie.status = r.statusCode;
    sortie.cles = (r.json().outils ?? []).map((o) => o.cle);`);
  assert.equal(s.status, 200);
  assert.ok(s.cles.some((c: string) => c.startsWith('swn/')), JSON.stringify(s.cles));
  assert.ok(s.cles.some((c: string) => c.startsWith('battlemap/')), JSON.stringify(s.cles));
  assert.deepEqual(s.cles.filter((c: string) => c.startsWith('essai/')), []);
});
