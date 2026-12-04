// ecrans: systeme, systeme-parametres, systeme-membres
// Ensemble de kanevas-espace-systeme-barre : l’admin qui a aussi un rôle (matrice rôle × entrée de E-15) ; l’admin seul est dans systeme-barre-ensemble-besoin.
// L’attendu est écrit en dur depuis la matrice de docs/ecrans.md E-15 : « Membres » pour l’admin seul, en plus de ce que son rôle donne.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-barre, admin avec un rôle : « Membres » en plus de ce que le rôle donne', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, admin: Any, mira: Any;
  let sidA = 0; // « Alpha » : MJ du système = Admin (et Admin n’a aucun rôle d’univers)
  let sidB = 0; // « Beta » rattaché à « Brume » où Admin est joueur ; MJ du système : Mira

  before(async () => {
    s = await startServer();
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    admin = await connecte(browser, s.base, 'Admin');
    mira = await connecte(browser, s.base, 'Mira');
    for (const c of [antor, admin, mira]) c.page.setDefaultTimeout(30000);
    const u = await antor.ctx.request.post('/api/univers', { data: { nom: 'Brume', description: 'd' } });
    assert.equal(u.status(), 201);
    const uid = (await u.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${uid}/membres`, { data: { username: 'admin' } })).status(), 201);
    const b = await antor.ctx.request.post(`/api/univers/${uid}/systeme-nouveau`, { data: { nom: 'Beta' } });
    assert.equal(b.status(), 201);
    sidB = (await b.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sidB}/membres`, { data: { username: 'mira' } })).status(), 201);
    const u2 = await antor.ctx.request.post('/api/univers', { data: { nom: 'Cendre', description: 'd' } });
    const a = await antor.ctx.request.post(`/api/univers/${(await u2.json()).id}/systeme-nouveau`, { data: { nom: 'Alpha' } });
    assert.equal(a.status(), 201);
    sidA = (await a.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sidA}/membres`, { data: { username: 'admin' } })).status(), 201);
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
  async function va(p: Any, adresse: string): Promise<void> {
    await p.goto(adresse);
    await attendre(p);
  }

  it('Admin MJ du système : « Membres » et « Paramètres » dans la barre, atterrit sur le premier type, ni « Outils » ni « Responsable »', { timeout: 120000 }, async () => {
    const p: Any = admin.page;
    await va(p, `/systemes/${sidA}`);
    await p.waitForURL(`**/systemes/${sidA}/types/personnage`);
    const b = barre(p);
    await b.getByRole('link', { name: 'Membres', exact: true }).waitFor();
    assert.equal(await b.getByRole('link', { name: 'Paramètres', exact: true }).count(), 1);
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).count(), 1);
    await va(p, `/systemes/${sidA}/parametres`);
    await p.getByRole('switch', { name: /Objet/ }).waitFor();
    assert.equal(await p.getByRole('switch', { name: /Objet/ }).isDisabled(), false);
    assert.doesNotMatch(await p.locator('body').innerText(), /Responsable : /);
    await va(p, `/systemes/${sidA}?type=mj`);
    await p.waitForURL(`**/systemes/${sidA}/membres`);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-admin-mj.png' });
  });

  it('Admin joueur d’un univers rattaché, non MJ du système : « Membres » et les types, pas de « Paramètres » (« Page introuvable. ») ; ?type=outils atterrit sur le premier type', { timeout: 120000 }, async () => {
    const p: Any = admin.page;
    await va(p, `/systemes/${sidB}/membres`);
    const b = barre(p);
    await b.getByRole('link', { name: 'Membres', exact: true }).waitFor();
    assert.equal(await b.getByRole('link', { name: 'Paramètres', exact: true }).count(), 0);
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).count(), 1);
    await va(p, `/systemes/${sidB}/parametres`);
    await p.getByText('Page introuvable.').waitFor();
    await va(p, `/systemes/${sidB}?type=outils`);
    await p.waitForURL(`**/systemes/${sidB}/types/personnage`);
  });

  it('exclusion : un MJ du système qui n’est pas admin n’a pas « Membres » et lit « Page introuvable. » sur son adresse', { timeout: 120000 }, async () => {
    const p: Any = mira.page;
    await va(p, `/systemes/${sidB}/membres`);
    await p.getByText('Page introuvable.').waitFor();
    assert.equal(await barre(p).getByRole('link', { name: 'Membres', exact: true }).count(), 0);
  });
});
