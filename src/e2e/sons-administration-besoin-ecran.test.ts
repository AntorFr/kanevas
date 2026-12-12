// ecrans: administration, jetons
// Browser test of kanevas-sons-administration (E-37, E-38, E-23 level; P-35), written from the card (exit criterion),
// docs/parcours.md « P-35 in detail » and docs/ecrans.md — not from the code. The effects (403, `invalide`, counts,
// erasures, 404) are proved at their door in src/routes/sons-administration-besoin.test.ts; here only what is seen.
// Stub world with the seed; the sounds are deposited through the routes by the GM, the admin looks at them.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';

const audio = (n: number, graine: number) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

describe('E-37, E-38 de « Administration » et niveau « Administrateur » de E-23 (P-35)', { timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let universId: number;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
  }, { timeout: 200000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  async function depose(page: Any, nom: string, graine: number, taille = 400): Promise<string> {
    const r = await page.request.post(`/api/univers/${universId}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=joueurs`, {
      headers: { 'content-type': 'application/octet-stream' },
      data: audio(taille, graine),
    });
    assert.equal(r.status(), 200, await r.text());
    return (await r.json()).cle as string;
  }

  it('E-37_le_compte_est_lu_avant_le_retrait_puis_le_retrait_ne_touche_que_ses_rattachements', async () => {
    const gm = await connecte(browser, srv.base, 'Antor');
    const liste = (await (await gm.page.request.get('/api/univers')).json()) as Any[];
    universId = liste.find((x) => x.nom === "Éneria d'essai")?.id ?? assert.fail('univers: ' + JSON.stringify(liste).slice(0, 300));
    const ad = await connecte(browser, srv.base, 'Admin');
    const creeV = await ad.page.request.post('/api/instance/sons/valeurs', { data: { categorieId: 1, nom: 'Épique' } });
    assert.equal(creeV.status(), 201);
    const a = await depose(gm.page, 'Tonnerre', 1);
    const b = await depose(gm.page, 'Chant', 2);
    for (const cle of [a, b]) {
      const v = (await (await gm.page.request.get(`/api/univers/${universId}/sons/${cle}`)).json()).version;
      const r = await gm.page.request.patch(`/api/univers/${universId}/sons/${cle}`, { data: { commun: { version: v, etiquettes: { Genre: ['Épique'] } } } });
      assert.equal(r.status(), 200, await r.text());
    }

    await ad.page.goto('/administration');
    await attendre(ad.page);
    const panneau = ad.page.getByRole('region', { name: /Tags de sons/ });
    await panneau.waitFor();
    await panneau.getByText('Les tags génériques des sons', { exact: false }).waitFor();
    const ligne = panneau.getByText('Épique').first();
    await ligne.waitFor();
    await panneau.getByText('2 sons').first().waitFor();

    // nominal: the dialog reads the count before removing
    await ligne.locator('xpath=ancestor::*[.//button[normalize-space()="Retirer"]][1]').getByRole('button', { name: 'Retirer' }).click();
    const dialogue = ad.page.getByRole('alertdialog');
    await dialogue.getByText('Retirer la valeur « Épique » de la catégorie « Genre » ?', { exact: false }).waitFor();
    await dialogue.getByText('2 sons la portent ; ils la perdent, rien d’autre ne change.', { exact: false }).waitFor();
    await ad.page.screenshot({ path: '/tmp/e37-dialogue.png' }).catch(() => undefined);
    const reponse = ad.page.waitForResponse((r: Any) => r.request().method() === 'DELETE' && /\/api\/instance\/sons\/valeurs\//.test(r.url()));
    await dialogue.getByRole('button', { name: 'Retirer' }).click();
    assert.equal((await reponse).status(), 204);
    await panneau.getByText('Épique').waitFor({ state: 'detached' });
    await panneau.getByText('Genre').first().waitFor();

    // the sounds keep their names, only the tag is gone
    for (const [cle, nom] of [[a, 'Tonnerre'], [b, 'Chant']]) {
      const s = await (await gm.page.request.get(`/api/univers/${universId}/sons/${cle}`)).json();
      assert.equal(s.nom, nom);
      assert.deepEqual(s.etiquettes, {});
    }
    await gm.ctx.close();
    await ad.ctx.close();
  });

  it('E-37_un_nom_pris_se_lit_sous_le_champ_et_la_saisie_reste', async () => {
    const ad = await connecte(browser, srv.base, 'Admin');
    await ad.page.goto('/administration');
    await attendre(ad.page);
    const panneau = ad.page.getByRole('region', { name: /Tags de sons/ });
    await panneau.getByText('Genre').first().waitFor();
    const champ = panneau.getByLabel('Nouvelle catégorie');
    await champ.fill('genre');
    await panneau.getByRole('button', { name: 'Ajouter une catégorie' }).click();
    await panneau.getByText('Ce nom existe déjà.').waitFor();
    assert.equal(await champ.inputValue(), 'genre');
    await ad.ctx.close();
  });

  it('E-38_coche_un_son_et_un_fichier_inutilise_les_efface_sans_toucher_aux_autres', async () => {
    const gm = await connecte(browser, srv.base, 'Antor');
    const ad = await connecte(browser, srv.base, 'Admin');
    // three orphan sounds and one unused file (a replaced file), the box of each unticked at the start
    const cles: string[] = [];
    for (const [nom, g] of [['Orage', 11], ['Vent', 12], ['Brume', 13]] as const) {
      const cle = await depose(gm.page, nom, g);
      const r = await gm.page.request.delete(`/api/univers/${universId}/sons/${cle}`, { data: { vu: [] } });
      assert.equal(r.status(), 204);
      cles.push(cle);
    }
    const vivant = await depose(gm.page, 'Reste', 14);
    const v = (await (await gm.page.request.get(`/api/univers/${universId}/sons/${vivant}`)).json()).version;
    const rp = await gm.page.request.put(`/api/univers/${universId}/sons/${vivant}/fichier?version=${v}`, { headers: { 'content-type': 'application/octet-stream' }, data: audio(500, 15) });
    assert.equal(rp.status(), 200, await rp.text());

    await ad.page.goto('/administration');
    await attendre(ad.page);
    const panneau = ad.page.getByRole('region', { name: /Purge des sons/ });
    await panneau.waitFor();
    await panneau.getByText('Sons sans bibliothèque').first().waitFor();
    await panneau.getByText('Fichiers inutilisés').first().waitFor();
    await panneau.getByText('Fichier inutilisé').first().waitFor();
    const cases = panneau.getByRole('checkbox');
    assert.equal(await cases.count(), 4);
    for (let i = 0; i < 4; i += 1) assert.equal(await cases.nth(i).isChecked(), false, `la case ${i} part décochée`);
    await panneau.getByText('Rien de coché').waitFor();
    assert.equal(await panneau.getByRole('button', { name: 'Effacer les sons cochés' }).isDisabled(), true);
    assert.equal(await panneau.getByRole('button', { name: /Tout cocher/i }).count(), 0, 'jamais « tout »');

    // tick "Orage" and the unused file
    await panneau.getByRole('checkbox', { name: /Orage/ }).check();
    await cases.last().check();
    await panneau.getByText('1 son et 1 fichier cochés', { exact: false }).waitFor();
    await panneau.getByRole('button', { name: 'Effacer les sons cochés' }).click();
    const dialogue = ad.page.getByRole('alertdialog');
    await dialogue.getByText('Effacer 1 son et 1 fichier', { exact: false }).waitFor();
    await dialogue.getByText('Un fichier effacé ne se rattrape pas.', { exact: false }).waitFor();
    await ad.page.screenshot({ path: '/tmp/e38-confirmation.png' }).catch(() => undefined);
    const reponse = ad.page.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/api\/instance\/sons\/purge/.test(r.url()));
    await dialogue.getByRole('button', { name: 'Effacer', exact: true }).click();
    assert.equal((await reponse).status(), 200);
    await panneau.getByText('1 son et 1 fichier effacés.').waitFor();
    // Orage is gone, the two others are still listed, unticked
    await panneau.getByText('Orage').waitFor({ state: 'detached' });
    await panneau.getByText('Vent').waitFor();
    await panneau.getByText('Brume').waitFor();
    const reste = await ad.page.request.get('/api/instance/sons/purge');
    assert.deepEqual(((await reste.json()).lignes as Any[]).map((l) => l.nom).filter(Boolean).sort(), ['Brume', 'Vent']);
    assert.equal(((await reste.json()).lignes as Any[]).filter((l) => l.genre === 'octets').length, 0);
    const lu = await gm.page.request.get(`/api/univers/${universId}/sons/${vivant}/fichier`);
    assert.equal(lu.status(), 200, 'le son conservé garde son fichier courant');
    await gm.ctx.close();
    await ad.ctx.close();
  });

  it('E-5_un_compte_qui_nest_pas_administrateur_ne_voit_ni_Tags_de_sons_ni_Purge_des_sons', async () => {
    const gm = await connecte(browser, srv.base, 'Antor');
    await gm.page.goto('/administration');
    await attendre(gm.page);
    await gm.page.getByText('Page introuvable.').waitFor();
    assert.equal(await gm.page.getByRole('region', { name: /Tags de sons|Purge des sons/ }).count(), 0);
    await gm.ctx.close();
  });

  it('E-23_le_segment_Administrateur_nest_offert_quau_compte_administrateur_et_se_lit_dans_la_liste', async () => {
    const gm = await connecte(browser, srv.base, 'Antor');
    await gm.page.goto('/compte/jetons');
    await attendre(gm.page);
    await gm.page.getByRole('button', { name: /Nouveau jeton|Créer un jeton/ }).first().click().catch(() => undefined);
    await gm.page.getByRole('radio', { name: 'Écriture' }).first().waitFor();
    assert.equal(await gm.page.getByRole('radio', { name: 'Administrateur' }).count(), 0);
    await gm.ctx.close();

    const ad = await connecte(browser, srv.base, 'Admin');
    await ad.page.goto('/compte/jetons');
    await attendre(ad.page);
    await ad.page.getByRole('button', { name: /Nouveau jeton|Créer un jeton/ }).first().click().catch(() => undefined);
    const admin = ad.page.getByRole('radio', { name: 'Administrateur' });
    await admin.waitFor();
    await admin.check();
    await ad.page.getByText('Écriture sur tout ce que vous lisez, plus les tags et la purge des sons.', { exact: false }).waitFor();
    await ad.page.screenshot({ path: '/tmp/e23-niveau.png' }).catch(() => undefined);
    await ad.ctx.close();
  });
});
