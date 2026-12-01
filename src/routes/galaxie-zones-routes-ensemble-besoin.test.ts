// Door tests (no browser, the app in-process, real routes, base and rights) of kanevas-carte-rendu-zones-routes (B-118): the field
// « Affichée à l'ouverture de la carte » (`affichage_defaut`) written by the zone routes and the zone import, read back, never leaked.
// Written from the sheet (« Livre », exit criterion), docs/parcours.md and docs/donnees.md, not from the code. The starting world is
// « Éneria d'essai », « Galaxie d'essai »: Port-Sel (0,0), Vael (7,0), Hesper (1,5), « Station fantôme » (−4,2) secret; 3 routes, one
// non public; 1 secret zone. Zone names are invented; expected values are literals.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { appel, monde, type Any, type Monde, type Rep } from './monde-lot-cartes.js';

const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');

let m: Monde;
let G = '';
let jeton = '';

const api = (compte: string, methode: string, suite: string, corps?: unknown): Promise<Rep> => appel(m, compte, methode, `${G}${suite}`, corps);
async function importer(corps: unknown): Promise<Rep> {
  const r = await m.app.inject({ method: 'PUT', url: `/api/import/v1/univers/${m.uid}/outils/swn/galaxie/galaxies/${m.gid}`, headers: { authorization: `Bearer ${jeton}` }, payload: corps as object });
  let json: Any = null;
  try { json = JSON.parse(r.body); } catch { /* not JSON */ }
  return { status: r.statusCode, texte: r.body, json };
}
const blocs = async (compte: string) => (await api(compte, 'GET', '/blocs?de=-3,-3&a=3,3')).json;
const zoneLue = async (compte: string, nom: string) => ((await blocs(compte)).zones as Any[]).find((z) => z.nom === nom);
const carre = (q: number, r: number) => [[q, r], [q + 3, r], [q + 3, r + 2], [q, r + 2]];

before(async () => {
  m = await monde();
  G = `/api/univers/${m.uid}/outils/swn/galaxie/galaxies/${m.gid}`;
  jeton = creerJeton(m.app.db, trouverCompte(m.app.db, 'antor')!.id, m.uid, { nom: 'Script zones', dureeJours: 30, outils: ['swn/galaxie'] }, m.app.horloge()).valeur;
});

describe('B-118 · les routes de zone écrivent, relisent et rejouent « Affichée à l\'ouverture de la carte »', () => {
  it('nominal : sans la clé la zone est affichée à l\'ouverture ; avec faux, elle ne l\'est pas ; la couleur est gardée', async () => {
    const a = await api('antor', 'POST', `/zones`, { nom: 'Bande des Sentinelles', contour: carre(10, 0) });
    assert.equal(a.status, 201, a.texte);
    const b = await api('antor', 'POST', `/zones`, { nom: 'Friche des Hérons', contour: carre(10, 4), affichage_defaut: false, couleur: 'table' });
    assert.equal(b.status, 201, b.texte);
    assert.equal(b.json.affichage_defaut, false);
    assert.equal((await zoneLue('antor', 'Bande des Sentinelles')).affichage_defaut, true);
    const h = await zoneLue('antor', 'Friche des Hérons');
    assert.equal(h.affichage_defaut, false);
    assert.equal(h.couleur, 'table');
  });

  it('PATCH change la valeur, la relecture la porte, la version avance ; un PATCH d\'un autre champ la laisse', async () => {
    const avant = await zoneLue('antor', 'Friche des Hérons');
    const p = await api('antor', 'PATCH', `/zones/${avant.cle}`, { affichage_defaut: true, version: avant.version });
    assert.equal(p.status, 200, p.texte);
    const apres = await zoneLue('antor', 'Friche des Hérons');
    assert.equal(apres.affichage_defaut, true);
    assert.ok(apres.version > avant.version, 'la version avance');
    const q = await api('antor', 'PATCH', `/zones/${avant.cle}`, { nom: 'Friche des Hérons gris', version: apres.version });
    assert.equal(q.status, 200, q.texte);
    assert.equal((await zoneLue('antor', 'Friche des Hérons gris')).affichage_defaut, true, 'renommer ne touche pas l\'interrupteur');
    const r = await api('antor', 'PATCH', `/zones/${avant.cle}`, { affichage_defaut: false, version: (await zoneLue('antor', 'Friche des Hérons gris')).version });
    assert.equal(r.status, 200, r.texte);
    await api('antor', 'PATCH', `/zones/${avant.cle}`, { nom: 'Friche des Hérons', version: (await zoneLue('antor', 'Friche des Hérons gris')).version });
    assert.equal((await zoneLue('antor', 'Friche des Hérons')).affichage_defaut, false);
  });

  it('échec : une valeur qui n\'est pas un booléen est refusée, à la création comme à la modification, et ne change rien', async () => {
    for (const mauvaise of ['oui', 0, 'false']) {
      const c = await api('antor', 'POST', `/zones`, { nom: 'Zone refusée', contour: carre(20, 0), affichage_defaut: mauvaise });
      assert.equal(c.status, 400, `${JSON.stringify(mauvaise)} : ${c.texte}`);
      assert.equal(c.json.champ, 'affichage_defaut');
    }
    assert.equal(await zoneLue('antor', 'Zone refusée'), undefined);
    const z = await zoneLue('antor', 'Friche des Hérons');
    const m = await api('antor', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: 'oui', version: z.version });
    assert.equal(m.status, 400, m.texte);
    assert.equal(m.json.champ, 'affichage_defaut');
    assert.deepEqual([(await zoneLue('antor', 'Friche des Hérons')).affichage_defaut, (await zoneLue('antor', 'Friche des Hérons')).version], [false, z.version]);
  });

  it('exclusion : un joueur reçoit le même refus qu\'aujourd\'hui pour une zone, avec ou sans la clé, et rien n\'est écrit', async () => {
    const sans = await api('lea', 'POST', `/zones`, { nom: 'Zone de Léa', contour: carre(20, 4) });
    const avec = await api('lea', 'POST', `/zones`, { nom: 'Zone de Léa', contour: carre(20, 4), affichage_defaut: false });
    assert.ok(sans.status === 403 || sans.status === 404, sans.texte);
    assert.equal(avec.status, sans.status);
    assert.equal(avec.texte, sans.texte);
    const z = await zoneLue('antor', 'Friche des Hérons');
    const p = await api('lea', 'PATCH', `/zones/${z.cle}`, { affichage_defaut: true, version: z.version });
    assert.equal(p.status, sans.status, p.texte);
    assert.equal((await zoneLue('antor', 'Friche des Hérons')).affichage_defaut, false);
    assert.equal(await zoneLue('antor', 'Zone de Léa'), undefined);
  });

  it('lecture : la joueuse lit la valeur d\'une zone publique ; une zone secrète n\'est pas rendue, ni son nom, ni sa valeur', async () => {
    const s = await api('antor', 'POST', `/zones`, { nom: 'Citadelle des Voiles', contour: carre(-14, 6), secret: true, affichage_defaut: false });
    assert.equal(s.status, 201, s.texte);
    const lea = await blocs('lea');
    const h = (lea.zones as Any[]).find((z) => z.nom === 'Friche des Hérons');
    assert.ok(h, 'la zone publique est lue');
    assert.equal(h.affichage_defaut, false);
    assert.equal(h.secret, undefined, 'la joueuse ne reçoit pas le drapeau MJ');
    assert.equal((lea.zones as Any[]).some((z) => z.nom === 'Citadelle des Voiles'), false);
    assert.equal(JSON.stringify(lea).includes('Citadelle'), false);
    const mj = await zoneLue('antor', 'Citadelle des Voiles');
    assert.equal(mj.affichage_defaut, false);
  });

  it('import : rejouer la zone avec l\'autre valeur la remet ; sans la clé, une zone existante la garde, une nouvelle est affichée ; un non-booléen est refusé', async () => {
    const corps = (extra: Any) => ({ zones: [{ cle: 'marais-brumes', nom: 'Marais des Brumes', contour: [[-9, -9], [-6, -9], [-6, -7], [-9, -7]], ...extra }] });
    const i1 = await importer(corps({ affichage_defaut: false }));
    assert.equal(i1.status, 200, i1.texte);
    assert.equal((await zoneLue('antor', 'Marais des Brumes')).affichage_defaut, false);
    const i2 = await importer(corps({ affichage_defaut: true }));
    assert.equal(i2.status, 200, i2.texte);
    assert.equal(i2.json.natures.zones.mises_a_jour, 1, i2.texte);
    assert.equal((await zoneLue('antor', 'Marais des Brumes')).affichage_defaut, true, 'le rejeu pose la valeur du fichier');
    const i3 = await importer(corps({ affichage_defaut: true }));
    assert.equal(i3.json.natures.zones.inchangees, 1, i3.texte);
    const i4 = await importer(corps({ affichage_defaut: false }));
    assert.equal((await zoneLue('antor', 'Marais des Brumes')).affichage_defaut, false, 'et la remet à faux');
    const i5 = await importer(corps({}));
    assert.equal(i5.status, 200, i5.texte);
    assert.equal((await zoneLue('antor', 'Marais des Brumes')).affichage_defaut, false, 'absente : la zone existante garde sa valeur');
    const i6 = await importer({ zones: [{ cle: 'dunes-neuves', nom: 'Dunes Neuves', contour: [[-9, -4], [-6, -4], [-6, -2], [-9, -2]] }] });
    assert.equal(i6.status, 200, i6.texte);
    assert.equal((await zoneLue('antor', 'Dunes Neuves')).affichage_defaut, true, 'absente : une zone nouvelle est affichée');
    const i7 = await importer(corps({ affichage_defaut: 'non' }));
    assert.ok(i7.status === 400 || i7.json?.natures?.zones?.refusees === 1, i7.texte);
    assert.equal((await zoneLue('antor', 'Marais des Brumes')).affichage_defaut, false);
    assert.ok(i4.status === 200);
  });

  it('exclusion : une zone cachée à l\'ouverture ne cache ni route ni système aux listes ni à la recherche', async () => {
    const avant = await blocs('antor');
    const cle = (await zoneLue('antor', 'Friche des Hérons')).cle;
    // a hidden zone laid over Port-Sel and Vael
    const c = await api('antor', 'POST', `/zones`, { nom: 'Voile des Marges', contour: [[-2, -2], [9, -2], [9, 3], [-2, 3]], affichage_defaut: false });
    assert.equal(c.status, 201, c.texte);
    const apres = await blocs('antor');
    const noms = (x: Any, k: string) => (x[k] as Any[]).map((e) => e.nom ?? `${e.depuis.cle}-${e.vers.cle}`).sort();
    assert.deepEqual(noms(apres, 'systemes'), noms(avant, 'systemes'));
    assert.deepEqual(noms(apres, 'routes'), noms(avant, 'routes'));
    const rech = await api('lea', 'GET', `/recherche?q=Vael`);
    assert.deepEqual((rech.json as Any[]).map((s) => s.nom), ['Vael']);
    const sys = await api('lea', 'GET', `/systemes/vael`);
    assert.equal(sys.json.routes.length, 2, 'Vael garde ses deux routes lisibles');
    assert.ok(cle);
  });
});
