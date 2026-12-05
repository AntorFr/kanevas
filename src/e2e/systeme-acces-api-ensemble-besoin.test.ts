// ecrans: systeme-acces-api
// Ensemble de kanevas-espace-systeme-acces-api, écrit depuis la fiche (critère de sortie), B-154, P-41 et E-40 :
// le MJ d'un système suit les écritures de ses scripts ; lecteur, étranger et admin sans rôle ne voient ni la route ni l'entrée.
// L'attendu est écrit en dur depuis le besoin, pas depuis le code. Les écritures sont de vraies écritures par jeton (API /api/v1/systemes).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-acces-api, besoin assemblé : B-154 / P-41 / E-40, les écritures de scripts d’un système', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, lea: Any, mira: Any, admin: Any, teo: Any;
  let sid = 0; // « Zeta » : MJ du système Mira seule ; Léa joueuse de l'univers rattaché
  let sidVide = 0; // « Vide » : aucune écriture de script
  let valeur = '';
  let jetonId = 0;

  before(async () => {
    s = await startServer();
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    lea = await connecte(browser, s.base, 'Léa');
    mira = await connecte(browser, s.base, 'Mira');
    admin = await connecte(browser, s.base, 'Admin');
    teo = await connecte(browser, s.base, 'Teo');
    for (const c of [antor, lea, mira, admin, teo]) c.page.setDefaultTimeout(30000);
    const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
    assert.equal(u.status(), 201);
    const uid = (await u.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${uid}/membres`, { data: { username: 'lea' } })).status(), 201);
    const sys = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Zeta' } });
    assert.equal(sys.status(), 201);
    sid = (await sys.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } })).status(), 201);
    const u2 = await antor.ctx.request.post('/api/univers', { data: { nom: 'Cendre', description: 'd' } });
    const uid2 = (await u2.json()).id;
    const sys2 = await antor.ctx.request.post(`/api/univers/${uid2}/systeme-nouveau`, { data: { nom: 'Vide' } });
    sidVide = (await sys2.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sidVide}/membres`, { data: { username: 'mira' } })).status(), 201);
    // le jeton de Mira, écriture sur Zeta
    const j = await mira.ctx.request.post('/api/compte/jetons', {
      data: { nom: 'script-forge', dureeJours: 30, contenu: true, acces: { tous: true, niveauTous: 'lecture' }, systemes: [{ id: sid, niveau: 'ecriture' }] },
    });
    assert.equal(j.status(), 201);
    const jj = await j.json();
    valeur = jj.valeur;
    jetonId = jj.jeton.id;
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  const ecrire = (method: 'POST' | 'PUT', url: string, data: object) =>
    mira.ctx.request.fetch(`${s.base}/api/v1/systemes/${sid}${url}`, { method, data, headers: { authorization: `Bearer ${valeur}` } });
  const lire = (c: Any, id: number) => c.ctx.request.get(`/api/systemes/${id}/activite-api`);

  it('route, vide : un système sans écriture de script rend une liste vide au MJ', async () => {
    const r = await lire(mira, sidVide);
    assert.equal(r.status(), 200);
    assert.deepEqual((await r.json()).lignes, []);
  });

  it('route, nominal : deux écritures par jeton ressortent, la plus récente d’abord, avec l’auteur « mira » et le jeton « script-forge »', { timeout: 60000 }, async () => {
    const c = await ecrire('POST', '/fiches', { type: 'objet', titre: 'Pistolet' });
    assert.equal(c.status(), 201);
    const fid = (await c.json()).id;
    const w = await ecrire('PUT', `/fiches/${fid}/sections/desc`, { titre: 'Description', contenu: 'Un pistolet', joueursLisent: true });
    assert.equal(w.status(), 200);
    {
      const r = await lire(mira, sid);
      assert.equal(r.status(), 200);
      const l: Any[] = (await r.json()).lignes;
      assert.ok(l.length >= 2, JSON.stringify(l));
      assert.equal(l[0].objet, 'section', 'la section est écrite après la fiche : elle vient d’abord');
      assert.equal(l[0].ficheTitre, 'Pistolet');
      assert.equal(l[0].sectionTitre, 'Description');
      assert.equal(l[0].compte.username, 'mira');
      assert.equal(l[0].jeton.nom, 'script-forge');
      assert.equal(l[0].jeton.id, jetonId);
      assert.equal(l[l.length - 1].objet, 'fiche');
      assert.equal(l[l.length - 1].action, 'creee');
    }
  });

  it('route, exclusion : une écriture faite à l’écran par le MJ n’est pas une écriture de script', { timeout: 60000 }, async () => {
    const avant: Any[] = (await (await lire(mira, sid)).json()).lignes;
    const c = await mira.ctx.request.post(`/api/systemes/${sid}/fiches`, { data: { type: 'objet', titre: 'Écran seulement' } });
    assert.equal(c.status(), 201);
    const apres: Any[] = (await (await lire(mira, sid)).json()).lignes;
    assert.equal(apres.length, avant.length);
    assert.ok(!apres.some((x) => x.ficheTitre === 'Écran seulement'));
  });

  it('route, exclusion : lecteur, compte étranger et admin sans rôle reçoivent introuvable (404), comme pour un système inconnu', async () => {
    const inconnu = await lire(mira, 987654);
    assert.equal(inconnu.status(), 404);
    for (const [nom, c] of [['Léa', lea], ['Teo', teo], ['Admin', admin], ['Antor', antor]] as const) {
      const r = await lire(c, sid);
      assert.equal(r.status(), 404, nom);
      assert.equal(await r.text(), await inconnu.text(), nom);
    }
  });

  it('route, échec : sans session, pas de lignes', async () => {
    const r = await fetch(`${s.base}/api/systemes/${sid}/activite-api`, { redirect: 'manual' });
    assert.notEqual(r.status, 200);
  });

  it('E-40 nominal : après une écriture de script, le MJ voit la ligne « via script-forge » et l’adresse à copier', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    const rep = p.waitForResponse((r: Any) => r.url().includes(`/api/systemes/${sid}/activite-api`) && r.status() === 200);
    await p.goto(`/systemes/${sid}/acces-api`);
    await rep;
    await attendre(p);
    const corps = async (): Promise<string> => p.locator('body').innerText();
    await p.getByText('Écritures de scripts').first().waitFor();
    await p.getByText('Pistolet').first().waitFor();
    const t = await corps();
    assert.match(t, /via script-forge/);
    assert.match(t, new RegExp(`/api/v1/systemes/${sid}`));
    assert.match(t, /Section « Description » (réécrite|créée)/);
    assert.doesNotMatch(t, /Aucune écriture de script/);
    const entrees = await p.getByRole('complementary', { name: 'Barre latérale' }).getByRole('link').allInnerTexts();
    assert.equal(entrees[entrees.length - 1], 'Accès par API');
    await p.screenshot({ path: '/tmp/kanevas-ensemble-acces-api-ligne.png' });
  });

  it('E-40 vide : un système sans écriture affiche « Aucune écriture de script ces 90 derniers jours. » et l’adresse', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    const rep = p.waitForResponse((r: Any) => r.url().includes(`/api/systemes/${sidVide}/activite-api`) && r.status() === 200);
    await p.goto(`/systemes/${sidVide}/acces-api`);
    await rep;
    await p.getByText('Aucune écriture de script ces 90 derniers jours.').waitFor();
    const t = await p.locator('body').innerText();
    assert.match(t, new RegExp(`/api/v1/systemes/${sidVide}`));
    await p.screenshot({ path: '/tmp/kanevas-ensemble-acces-api-vide.png' });
  });

  it('E-40 exclusions : Léa, Teo et l’admin sans rôle n’ont pas l’entrée « Accès par API » et lisent « Page introuvable. » à l’adresse', { timeout: 180000 }, async () => {
    for (const [nom, c] of [['Léa', lea], ['Teo', teo], ['Admin', admin]] as const) {
      const p: Any = c.page;
      await p.goto(`/systemes/${sid}/acces-api`);
      await p.getByText('Page introuvable.').waitFor();
      assert.equal(await p.getByRole('link', { name: 'Accès par API', exact: true }).count(), 0, nom);
      assert.doesNotMatch(await p.locator('body').innerText(), /script-forge/, nom);
    }
  });
});
