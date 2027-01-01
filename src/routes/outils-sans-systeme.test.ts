// AD-sans-systeme-1 and 2 (B-sans-systeme-1), by the doors: tools in « Brume », a universe without a game system.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { battlemap } = await import('../outils/battlemap/index.js');
type Any = Record<string, any>;
type H = { cookie: string };
type Methode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const EXEMPLE = JSON.parse(readFileSync(new URL('../outils/essai/exemples/catalogue-essai.json', import.meta.url), 'utf8'));
const BIB = 'battlemap/assets';
const GEN = 'battlemap/generation';
const CARTES = 'battlemap/cartes';
const SWN = ['swn/galaxie', 'swn/vaisseaux'];

async function monde() {
  const app = await monterApi(avecCarteSpatiale({ modules: [battlemap] }));
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const connecter = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
      headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const [antor, lea, teo, admin] = await Promise.all(['antor', 'lea', 'teo', 'admin'].map(connecter)) as [H, H, H, H];
  const appel = (h: H, method: Methode, url: string, payload?: object) => app.inject({ method, url, headers: h, payload });
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const idC = (nom: string) => un('SELECT id FROM comptes WHERE username = ?', nom).id as number;
  const cree = await appel(antor, 'POST', '/api/univers', { nom: 'Brume' });
  assert.equal(cree.statusCode, 201, cree.body);
  const B = cree.json().id as number;
  const membre = await appel(antor, 'POST', `/api/univers/${B}/membres`, { username: 'lea', role: 'joueur' });
  assert.equal(membre.statusCode, 201, membre.body);
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const S = un('SELECT id FROM systemes_jeu WHERE nom = ?', "Système d'essai").id as number;
  const base = (u: number) => `/api/univers/${u}/outils`;
  const ok = async (h: H, method: Methode, url: string, statut: number, payload?: object) => {
    const r = await appel(h, method, url, payload);
    assert.equal(r.statusCode, statut, `${method} ${url} → ${r.statusCode} ${r.body}`);
    return r;
  };
  const activer = (cle: string, active: boolean | null, u = B) => appel(antor, 'PUT', `${base(u)}/${cle}/activation`, { active });
  const lire = async (u = B) => (await ok(antor, 'GET', base(u), 200)).json() as Any;
  const entrees = async (h = antor, u = B) => ((await ok(h, 'GET', `${base(u)}/entrees`, 200)).json() as Any[]).map((e) => e.cle);
  const rattacher = (systemeId: number | null, u = B) => ok(antor, 'PUT', `/api/univers/${u}/systeme`, 204, { systemeId });
  const creer = (h: H, payload: object) => appel(h, 'POST', '/api/compte/jetons', payload);
  const porteur = (valeur: string, method: Methode, url: string, payload?: object) =>
    app.inject({ method, url, headers: { authorization: `Bearer ${valeur}` }, payload });
  const sur = (...u: number[]) => ({ tous: false, univers: u.map((universId) => ({ universId, niveau: 'ecriture' })) });
  return { app, antor, lea, teo, admin, appel, ok, un, idC, B, E, S, base, activer, lire, entrees, rattacher, creer, porteur, sur };
}

test('sans système : E-20 rend les outils de battle map avec systeme null, et rien de swn', async () => {
  const w = await monde();
  const v = await w.lire();
  const cles = v.outils.map((o: Any) => o.cle);
  for (const cle of [BIB, GEN, CARTES, 'essai/g']) assert.ok(cles.includes(cle), cle);
  assert.deepEqual(cles.filter((c: string) => c.startsWith('swn/')), []);
  assert.deepEqual(v.communs.filter((c: Any) => c.module === 'swn'), []);
  for (const o of v.outils) {
    assert.equal(o.systeme, null, o.cle);
    assert.equal(o.effectif.active, false, o.cle);
    if (o.catalogue) assert.equal(o.catalogue.systeme, null, o.cle);
  }
  for (const c of v.communs) assert.equal(c.systeme, null, c.module);
});

test('sans système : activer, dépendance refusée avec ses mots, barre, retour à null', async () => {
  const w = await monde();
  const avant = await w.activer(GEN, true);
  assert.equal(avant.statusCode, 409, avant.body);
  assert.equal(avant.json().message, "Génération demande Bibliothèque : activez-le d'abord.");
  assert.deepEqual(await w.entrees(), []);
  for (const cle of [BIB, GEN, CARTES]) assert.equal((await w.activer(cle, true)).statusCode, 204, cle);
  assert.deepEqual((await w.entrees()).sort(), [BIB, CARTES, GEN].sort());
  const dependant = await w.activer(BIB, false);
  assert.equal(dependant.statusCode, 409);
  assert.equal(dependant.json().message, "Génération demande Bibliothèque : désactivez-le d'abord.");
  for (const cle of [GEN, BIB, CARTES]) assert.equal((await w.activer(cle, null)).statusCode, 204, cle);
  assert.deepEqual(await w.entrees(), []);
  for (const o of (await w.lire()).outils) assert.equal(o.effectif.active, false, o.cle);
});

test('sans système : visibilité, réglage et catalogue d’univers s’écrivent et se relisent', async () => {
  const w = await monde();
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/${CARTES}/activation`, 204, { active: true });
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/${CARTES}/visibilite`, 204, { joueur: false });
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/${CARTES}/reglages`, 204, { version: 0, valeurs: { tailleCase: 100 } });
  const c = (await w.lire()).outils.find((o: Any) => o.cle === CARTES);
  assert.deepEqual(c.effectif.visibilite, { mj: true, joueur: false });
  assert.deepEqual(c.effectif.reglages.tailleCase, { valeur: 100, origine: 'univers' });
  assert.deepEqual(await w.entrees(w.lea), []);

  await w.ok(w.antor, 'POST', `${w.base(w.B)}/essai/g/catalogue/apercu`, 200, EXEMPLE);
  const applique = await w.ok(w.antor, 'POST', `${w.base(w.B)}/essai/g/catalogue/application`, 200, EXEMPLE);
  assert.equal(applique.json().remplacements, 0);
  const resume = (await w.lire()).outils.find((o: Any) => o.cle === 'essai/g').catalogue;
  assert.equal(resume.systeme, null);
  assert.equal(resume.univers.version, '2026-11-essai');
  const gestion = await w.ok(w.antor, 'GET', `${w.base(w.B)}/essai/g/catalogue/gestion`, 200);
  assert.match(gestion.body, /corvette/);
  // a system key has no object here: neither withdrawn nor hidden
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/essai/g/catalogue/coques/absente/retrait`, 404, { retire: true });
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/essai/g/catalogue/coques/absente/masque`, 404, { masque: true, version: 1 });
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/essai/g/activation`, 204, { active: true });
  const lu = await w.ok(w.antor, 'GET', `${w.base(w.B)}/essai/g/catalogue`, 200);
  assert.match(lu.body, /corvette/);

  // the token door: the universe level works, the system level is 404
  const j = await w.creer(w.antor, { nom: 'G', dureeJours: 30, acces: w.sur(w.B), contenu: false, outils: ['essai/g'] });
  assert.equal(j.statusCode, 201, j.body);
  const url = `/api/v1/univers/${w.B}/outils/essai/g/catalogue`;
  assert.equal((await w.porteur(j.json().valeur, 'PUT', url, EXEMPLE)).statusCode, 200);
  assert.equal((await w.porteur(j.json().valeur, 'PUT', `${url}?niveau=systeme`, EXEMPLE)).statusCode, 404);
  assert.equal((await w.porteur(j.json().valeur, 'POST', `${url}/apercu?niveau=systeme`, EXEMPLE)).statusCode, 404);

  // the data of a tool can be deleted there too
  const vu = await w.ok(w.antor, 'GET', `${w.base(w.B)}/essai/g/suppression`, 200);
  await w.ok(w.antor, 'POST', `${w.base(w.B)}/essai/g/suppression`, 200, { vu: vu.json().efface.map((l: Any) => ({ cle: l.cle, nombre: l.nombre })) });
});

test('sans système : une joueuse et un étranger reçoivent ce qu’ils recevaient', async () => {
  const w = await monde();
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/${CARTES}/activation`, 204, { active: true });
  assert.deepEqual(await w.entrees(w.lea), [CARTES]);
  await w.ok(w.lea, 'GET', w.base(w.B), 404);
  await w.ok(w.lea, 'PUT', `${w.base(w.B)}/${CARTES}/activation`, 404, { active: false });
  await w.ok(w.lea, 'PUT', `${w.base(w.B)}/${CARTES}/reglages`, 404, { version: 0, valeurs: {} });
  await w.ok(w.lea, 'POST', `${w.base(w.B)}/essai/g/catalogue/application`, 404, EXEMPLE);
  await w.ok(w.teo, 'GET', w.base(w.B), 404);
  await w.ok(w.teo, 'GET', `${w.base(w.B)}/entrees`, 404);
  await w.ok(w.teo, 'GET', `${w.base(w.B)}/${CARTES}/description`, 404);
  await w.ok(w.teo, 'PUT', `${w.base(w.B)}/${CARTES}/activation`, 404, { active: false });
});

test('chaque outil swn est refusé sans système, même activé avant le détachement', async () => {
  const w = await monde();
  await w.rattacher(w.S);
  for (const cle of SWN) assert.equal((await w.activer(cle, true)).statusCode, 204, cle);
  const g = await w.ok(w.antor, 'POST', `${w.base(w.B)}/swn/galaxie/cartes`, 201, { titre: 'Voile' });
  const gid = g.json().id as number;
  const galaxie = `${w.base(w.B)}/swn/galaxie/galaxies/${gid}`;
  const jeton = await w.creer(w.antor, { nom: 'S', dureeJours: 30, acces: w.sur(w.B), contenu: false, outils: SWN });
  assert.equal(jeton.statusCode, 201, jeton.body);
  const v1 = `/api/v1/univers/${w.B}/outils/swn`;
  await w.ok(w.antor, 'GET', `${w.base(w.B)}/swn/galaxie/description`, 200);
  assert.equal((await w.porteur(jeton.json().valeur, 'GET', `${v1}/galaxie/galaxies`)).statusCode, 200);

  await w.rattacher(null);
  assert.deepEqual(await w.entrees(), []);
  assert.deepEqual((await w.lire()).outils.filter((o: Any) => o.cle.startsWith('swn/')), []);
  for (const cle of SWN) {
    const o = `${w.base(w.B)}/${cle}`;
    await w.ok(w.antor, 'PUT', `${o}/activation`, 404, { active: true });
    await w.ok(w.antor, 'PUT', `${o}/visibilite`, 404, { mj: true });
    await w.ok(w.antor, 'PUT', `${o}/reglages`, 404, { version: 0, valeurs: {} });
    await w.ok(w.antor, 'GET', `${o}/description`, 404);
    await w.ok(w.antor, 'GET', `${o}/suppression`, 404);
  }
  await w.ok(w.antor, 'PUT', `${w.base(w.B)}/swn/reglages`, 404, { version: 0, valeurs: {} });
  await w.ok(w.antor, 'GET', galaxie, 404);
  await w.ok(w.antor, 'POST', `${w.base(w.B)}/swn/galaxie/cartes`, 404, { titre: 'Autre' });
  await w.ok(w.antor, 'GET', `${w.base(w.B)}/swn/vaisseaux/conceptions`, 404);
  await w.ok(w.antor, 'GET', `${w.base(w.B)}/swn/vaisseaux/catalogue`, 404);
  await w.ok(w.antor, 'POST', `${w.base(w.B)}/swn/vaisseaux/catalogue/apercu`, 404, {});
  const valeur = jeton.json().valeur as string;
  assert.equal((await w.porteur(valeur, 'GET', `${v1}/galaxie/galaxies`)).statusCode, 404);
  assert.equal((await w.porteur(valeur, 'PUT', `${v1}/galaxie/galaxies/${gid}`, { systemes: [] })).statusCode, 404);
  assert.equal((await w.porteur(valeur, 'PUT', `${v1}/vaisseaux/conceptions`, { conceptions: [] })).statusCode, 404);
  assert.equal((await w.porteur(valeur, 'PUT', `${v1}/vaisseaux/catalogue`, {})).statusCode, 404);
});

test('rattacher garde les choix de l’univers, détacher rend le défaut ; le nom du système ne compte pas', async () => {
  const w = await monde();
  const cree = await w.ok(w.antor, 'POST', '/api/systemes', 201, { nom: 'Zorglub' });
  const Z = cree.json().id as number;
  assert.equal((await w.activer(CARTES, true)).statusCode, 204);
  await w.rattacher(Z);
  // every swn tool is offered under a system of any name, disabled by default
  let v = await w.lire();
  for (const cle of SWN) {
    const o = v.outils.find((x: Any) => x.cle === cle);
    assert.ok(o, cle);
    assert.equal(o.effectif.active, false, cle);
  }
  assert.equal(v.outils.find((x: Any) => x.cle === CARTES).effectif.active, true);
  // the system enables the library and sets a field: the universe, which chose nothing there, follows
  const sys = `/api/systemes/${Z}/outils`;
  await w.ok(w.antor, 'PUT', `${sys}/${BIB}/activation`, 204, { active: true });
  await w.ok(w.antor, 'PUT', `${sys}/${CARTES}/reglages`, 204, { version: 0, valeurs: { tailleCase: 90 } });
  v = await w.lire();
  assert.equal(v.outils.find((x: Any) => x.cle === BIB).effectif.active, true);
  assert.deepEqual(v.outils.find((x: Any) => x.cle === CARTES).effectif.reglages.tailleCase, { valeur: 90, origine: 'systeme' });
  await w.rattacher(null);
  v = await w.lire();
  assert.equal(v.outils.find((x: Any) => x.cle === BIB).effectif.active, false);
  assert.equal(v.outils.find((x: Any) => x.cle === CARTES).effectif.active, true);
  assert.deepEqual(v.outils.find((x: Any) => x.cle === CARTES).effectif.reglages.tailleCase, { valeur: 70, origine: 'defaut' });
});

test('l’espace d’un système est 404 aux routes d’outils, pour un MJ du système aussi', async () => {
  const w = await monde();
  const espace = w.un('SELECT id FROM univers WHERE espace_systeme_id = ?', w.S).id as number;
  w.app.db.prepare("INSERT OR REPLACE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')")
    .run(espace, w.idC('antor'));
  const b = w.base(espace);
  await w.ok(w.antor, 'GET', b, 404);
  await w.ok(w.antor, 'GET', `${b}/entrees`, 404);
  await w.ok(w.antor, 'GET', `${b}/${BIB}/description`, 404);
  await w.ok(w.antor, 'PUT', `${b}/${BIB}/activation`, 404, { active: true });
  await w.ok(w.antor, 'PUT', `${b}/${BIB}/visibilite`, 404, { mj: true });
  await w.ok(w.antor, 'PUT', `${b}/${CARTES}/reglages`, 404, { version: 0, valeurs: { tailleCase: 100 } });
  await w.ok(w.antor, 'GET', `${b}/essai/g/catalogue`, 404);
  await w.ok(w.antor, 'GET', `${b}/essai/g/catalogue/gestion`, 404);
  await w.ok(w.antor, 'POST', `${b}/essai/g/catalogue/application`, 404, EXEMPLE);
  await w.ok(w.antor, 'GET', `${b}/essai/g/suppression`, 404);
  const j = await w.creer(w.antor, { nom: 'x', dureeJours: 30, acces: w.sur(espace), outils: [BIB] });
  assert.equal(j.statusCode, 400, j.body);
  const offres = (await w.ok(w.antor, 'GET', '/api/compte/jetons', 200)).json().outilsOffrables as Any[];
  for (const o of offres) assert.ok(!o.univers.includes(espace), o.cle);
});

test('jeton limité à un univers sans système : créé, sert dans cet univers ; un outil swn est refusé et nommé', async () => {
  const w = await monde();
  for (const cle of [BIB, GEN, CARTES]) assert.equal((await w.activer(cle, true)).statusCode, 204, cle);
  const r = await w.creer(w.antor, { nom: 'Script battle map', dureeJours: 30, acces: w.sur(w.B), contenu: false, outils: [GEN, CARTES] });
  assert.equal(r.statusCode, 201, r.body);
  const { valeur, jeton } = r.json();
  const bm = `/api/v1/univers/${w.B}/outils/battlemap`;
  for (const route of ['lots', 'cartes']) {
    const x = await w.porteur(valeur, 'GET', `${bm}/${route}`);
    assert.equal(x.statusCode, 200, `${route} ${x.body}`);
  }

  const nb = () => w.un('SELECT COUNT(*) n FROM jetons_api').n as number;
  const avant = nb();
  const refus = async (outils: string[], message: string) => {
    const x = await w.creer(w.antor, { nom: 'non', dureeJours: 30, acces: w.sur(w.B), outils });
    assert.equal(x.statusCode, 400, x.body);
    assert.equal(x.json().champ, 'outils');
    assert.equal(x.json().message, message);
  };
  await refus(['swn/galaxie'], 'Indisponible dans les univers choisis : Galaxie.');
  await refus([CARTES, 'swn/vaisseaux', 'swn/galaxie'], 'Indisponible dans les univers choisis : Galaxie, Concepteur de vaisseaux.');
  assert.equal(nb(), avant);
  const modif = await w.appel(w.antor, 'PATCH', `/api/compte/jetons/${jeton.id}`,
    { acces: w.sur(w.B), contenu: false, outils: [GEN, 'swn/galaxie'] });
  assert.equal(modif.statusCode, 400, modif.body);
  assert.equal(modif.json().message, 'Indisponible dans les univers choisis : Galaxie.');

  // « Tous mes univers » reaches a universe with a system: available; every universe with one excepted: not
  const tous = await w.creer(w.antor, { nom: 't', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' }, outils: ['swn/galaxie'] });
  assert.equal(tous.statusCode, 201, tous.body);
});

test('un outil déjà porté reste à la modification, par le propriétaire et par l’administrateur', async () => {
  const w = await monde();
  await w.rattacher(w.S);
  const r = await w.creer(w.antor, { nom: 'S', dureeJours: 30, acces: w.sur(w.B), contenu: false, outils: ['swn/galaxie'] });
  assert.equal(r.statusCode, 201, r.body);
  await w.rattacher(null);
  const corps = { acces: w.sur(w.B), contenu: false, outils: ['swn/galaxie', CARTES] };
  for (const [h, url] of [[w.antor, '/api/compte/jetons'], [w.admin, '/api/instance/jetons']] as const) {
    const x = await w.appel(h, 'PATCH', `${url}/${r.json().jeton.id}`, corps);
    assert.equal(x.statusCode, 200, x.body);
    assert.deepEqual([...x.json().jeton.outils].sort(), [CARTES, 'swn/galaxie'].sort());
  }
  const refus = await w.appel(w.admin, 'PATCH', `/api/instance/jetons/${r.json().jeton.id}`,
    { ...corps, outils: ['swn/galaxie', 'swn/vaisseaux'] });
  assert.equal(refus.statusCode, 400);
  assert.equal(refus.json().message, 'Indisponible dans les univers choisis : Concepteur de vaisseaux.');
});

test('outilsOffrables : univers et demande ; un compte MJ de rien ne voit que les outils de ses jetons', async () => {
  const w = await monde();
  const lireOffres = async () => (await w.ok(w.antor, 'GET', '/api/compte/jetons', 200)).json().outilsOffrables as Any[];
  let o = await lireOffres();
  const par = (cle: string) => o.find((x) => x.cle === cle)!;
  assert.equal(par(GEN).demande, null);
  assert.ok(par(GEN).univers.includes(w.B));
  assert.deepEqual(par('swn/galaxie').demande, []);
  assert.ok(!par('swn/galaxie').univers.includes(w.B));
  assert.deepEqual(Object.keys(par(GEN)).sort(), ['cle', 'demande', 'libelle', 'libelleModule', 'module', 'type', 'univers']);

  const jeton = async (nom: string, outil: string) => {
    const r = await w.creer(w.antor, { nom, dureeJours: 30, acces: w.sur(w.B), contenu: false, outils: [outil] });
    assert.equal(r.statusCode, 201, r.body);
    return r.json().jeton.id as number;
  };
  const antor = w.idC('antor');
  await jeton('actif', GEN);
  const revoque = await jeton('revoque', CARTES);
  const expire = await jeton('expire', BIB);
  await w.ok(w.antor, 'DELETE', `/api/compte/jetons/${revoque}`, 200);
  w.app.db.prepare("UPDATE jetons_api SET cree_le = '1999-01-01T00:00:00.000Z', expire_le = '2000-01-01T00:00:00.000Z' WHERE id = ?").run(expire);
  w.app.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ?").run(antor);
  o = await lireOffres();
  assert.deepEqual(o.map((x) => x.cle).sort(), [BIB, CARTES, GEN].sort());
  assert.deepEqual(o.map((x) => x.libelle).sort(), ['Bibliothèque', 'Cartes', 'Génération']);
  for (const x of o) assert.deepEqual(x.univers, [], x.cle);
  const inst = (await w.ok(w.admin, 'GET', '/api/instance/jetons', 200)).json();
  assert.deepEqual(inst.outilsOffrables[String(antor)].map((x: Any) => x.cle).sort(), [BIB, CARTES, GEN].sort());

  w.app.db.prepare('DELETE FROM jetons_outils WHERE jeton_id IN (SELECT id FROM jetons_api WHERE compte_id = ?)').run(antor);
  assert.deepEqual(await lireOffres(), []);
});

test('l’espace d’un système n’est pas un univers sans système : les services le refusent comme cible', async () => {
  const w = await monde();
  const o = await import('../services/outils.js');
  const c = await import('../services/catalogues.js');
  const espace = w.un('SELECT id FROM univers WHERE espace_systeme_id = ?', w.S).id as number;
  w.app.db.prepare("INSERT OR REPLACE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')")
    .run(espace, w.idC('antor'));
  const antor = { compteId: w.idC('antor') };
  const cible = { niveau: 'univers' as const, id: espace };
  const introuvable = (nom: string, f: () => unknown) => assert.throws(f, { code: 'introuvable' }, nom);
  introuvable('résolution', () => o.resoudreOutil(w.app.db, espace, BIB));
  introuvable('lireOutils', () => o.lireOutils(w.app.db, antor, cible));
  introuvable('entrées', () => o.entreesOutils(w.app.db, antor, espace));
  introuvable('activation', () => o.poserActivation(w.app.db, antor, cible, BIB, true));
  introuvable('visibilité', () => o.poserVisibilite(w.app.db, antor, cible, BIB, { mj: true }));
  introuvable('réglages', () => o.poserReglages(w.app.db, antor, cible, CARTES, { version: 0, valeurs: { tailleCase: 100 } }));
  introuvable('catalogue', () => c.appliquerCatalogue(w.app.db, antor, cible, 'essai/g', EXEMPLE));
  assert.equal(o.accessible(w.app.db, antor, espace, BIB), false);
});

test('portée : « avec-systeme » demande un système, quel qu’il soit ; « tous » non ; des noms, l’un d’eux', async () => {
  const { applicable } = await import('../outils/declaration.js');
  const { modulesActifs } = await import('../outils/registre.js');
  await monde();
  const outil = (portee: unknown) => ({ portee }) as never;
  assert.equal(applicable(outil('tous'), null), true);
  assert.equal(applicable(outil('avec-systeme'), null), false);
  assert.equal(applicable(outil('avec-systeme'), 'Zorglub'), true);
  assert.equal(applicable(outil({ noms: ['Zorglub'] }), null), false);
  const swn = modulesActifs().find((m) => m.nom === 'swn')!.outils;
  assert.ok(swn.length > 0);
  for (const o of swn) assert.equal(applicable(o, null), false, o.cle);
});
