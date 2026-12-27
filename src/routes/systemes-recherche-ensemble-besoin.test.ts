// Tests d'ensemble de kanevas-systemes-jeu-recherche, écrits depuis le besoin (B-117, B-116 côté liste, P-27 étape 5, critère de la
// fiche) à la porte de l'effet : GET /api/univers/:id/fiches?origine=…, routes réelles, base réelle, mode bouchon. Les attendus
// sont des littéraux tirés de la doc du produit (docs/parcours.md, docs/ecrans.md), jamais de ce que le code rend.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
type App = Awaited<ReturnType<typeof monterInstance>>;
type H = { cookie: string };
type Verbe = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST',
    url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c, `connexion de ${compte}`);
  return { cookie: `kanevas_session=${c.value}` };
}

const appel = (app: App, h: H, method: Verbe, url: string, payload?: object) => app.inject({ method, url, headers: h, payload });
const lignes = (j: Any): Any[] => j.fiches;
const titres = (j: Any): string[] => lignes(j).map((l) => l.titre).sort();

// Antor est MJ de Lame (Léa y est joueuse) et de Brume, rattachés au système « Zeta » dont Mira est MJ ; Téo est MJ d'« Ailleurs »,
// sans système. Zeta porte « Pistolet laser » (laissé à l'original) et « Pistolet à plasma » (personnalisé dans Lame) ;
// Lame a aussi sa fiche « Le Pistolero ».
async function monde() {
  const app = await monterInstance();
  const h = {
    antor: await connecter(app, 'antor'),
    lea: await connecter(app, 'lea'),
    mira: await connecter(app, 'mira'),
    teo: await connecter(app, 'teo'),
    admin: await connecter(app, 'admin'),
  };
  const lame = (await appel(app, h.antor, 'POST', '/api/univers', { nom: 'Lame' })).json();
  const sys = (await appel(app, h.antor, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'Zeta' })).json();
  const brume = (await appel(app, h.antor, 'POST', '/api/univers', { nom: 'Brume' })).json();
  assert.equal((await appel(app, h.antor, 'PUT', `/api/univers/${brume.id}/systeme`, { systemeId: sys.id })).statusCode, 204);
  assert.equal((await appel(app, h.antor, 'POST', `/api/univers/${lame.id}/membres`, { username: 'lea' })).statusCode, 201);
  assert.equal((await appel(app, h.admin, 'POST', `/api/instance/systemes/${sys.id}/membres`, { username: 'mira' })).statusCode, 201);
  const ailleurs = (await appel(app, h.teo, 'POST', '/api/univers', { nom: 'Ailleurs' })).json();
  const base = `/api/systemes/${sys.id}`;
  const element = async (titre: string) => {
    const r = await appel(app, h.mira, 'POST', `${base}/fiches`, { type: 'objet', titre, sections: [{ titre: 'Description', joueursLisent: true }] });
    assert.equal(r.statusCode, 201, r.body);
    return r.json();
  };
  const laser = await element('Pistolet laser');
  const plasma = await element('Pistolet à plasma');
  const u = (univers: { id: number }) => `/api/univers/${univers.id}/fiches`;
  const own = await appel(app, h.antor, 'POST', u(lame), { type: 'objet', titre: 'Le Pistolero', sections: [{ titre: 'Description', joueursLisent: true }] });
  assert.equal(own.statusCode, 201, own.body);
  const copie = await appel(app, h.antor, 'POST', `${u(lame)}/${plasma.id}/personnaliser`);
  assert.equal(copie.statusCode, 201, copie.body);
  return { app, h, lame, brume, ailleurs, sys, base, laser, plasma, copie: copie.json(), own: own.json(), u, element };
}
type Monde = Awaited<ReturnType<typeof monde>>;
const liste = async (w: Monde, h: H, univers: { id: number }, requete: string) => {
  const r = await appel(w.app, h, 'GET', `${w.u(univers)}${requete}`);
  assert.equal(r.statusCode, 200, r.body);
  return r.json();
};
const ligne = (j: Any, titre: string) => lignes(j).find((l) => l.titre === titre);

test('B-117 critère : la recherche « pisto » rend trois lignes, la pastille de système sur l’élément resté à l’original, « surcharge » sur la copie, rien sur la fiche de l’univers', async () => {
  const w = await monde();
  const j = await liste(w, w.h.antor, w.lame, '?q=pisto');
  assert.deepEqual(titres(j), ['Le Pistolero', 'Pistolet laser', 'Pistolet à plasma']);
  assert.equal(ligne(j, 'Pistolet laser').origine, 'systeme');
  assert.equal(ligne(j, 'Pistolet laser').systeme.nom, 'Zeta');
  assert.equal(ligne(j, 'Pistolet laser').systeme.id, w.sys.id);
  assert.equal(ligne(j, 'Pistolet à plasma').origine, 'surcharge');
  assert.equal(ligne(j, 'Pistolet à plasma').systeme.nom, 'Zeta');
  assert.equal(ligne(j, 'Pistolet à plasma').id, w.copie.id, 'la ligne est la copie, pas l’original');
  assert.equal(ligne(j, 'Le Pistolero').origine, 'univers');
  assert.equal(ligne(j, 'Le Pistolero').systeme, undefined, 'la fiche de l’univers ne porte pas de système');
  await w.app.close();
});

test('B-117 critère : ?origine=univers ne rend aucun élément resté à l’original, garde la copie (fiche de l’univers) et la fiche propre', async () => {
  const w = await monde();
  const j = await liste(w, w.h.antor, w.lame, '?q=pisto&origine=univers');
  assert.deepEqual(titres(j), ['Le Pistolero', 'Pistolet à plasma']);
  assert.equal(ligne(j, 'Pistolet à plasma').id, w.copie.id);
  assert.equal(ligne(j, 'Pistolet à plasma').origine, 'surcharge');
  for (const l of lignes(j)) assert.notEqual(l.origine, 'systeme');
  await w.app.close();
});

test('B-117 / B-116 critère : ?origine=tous rend une seule entrée par élément, l’original personnalisé n’est jamais listé en double', async () => {
  const w = await monde();
  const j = await liste(w, w.h.antor, w.lame, '?origine=tous');
  assert.equal(lignes(j).length, 3);
  assert.equal(lignes(j).filter((l) => l.titre === 'Pistolet à plasma').length, 1);
  assert.equal(lignes(j).filter((l) => l.id === w.plasma.id).length, 0, 'l’original personnalisé est remplacé par sa copie');
  await w.app.close();
});

test('B-117 bord : sans paramètre, la liste vaut « tous » (éléments du système compris)', async () => {
  const w = await monde();
  const sans = await liste(w, w.h.antor, w.lame, '');
  const tous = await liste(w, w.h.antor, w.lame, '?origine=tous');
  assert.deepEqual(titres(sans), ['Le Pistolero', 'Pistolet laser', 'Pistolet à plasma']);
  assert.deepEqual(titres(tous), titres(sans));
  await w.app.close();
});

test('B-117 bord : dans un univers rattaché dont les seuls objets sont des éléments, origine=univers rend une liste vide et tous les rend', async () => {
  const w = await monde();
  assert.deepEqual(titres(await liste(w, w.h.antor, w.brume, '?origine=tous')), ['Pistolet laser', 'Pistolet à plasma']);
  for (const l of lignes(await liste(w, w.h.antor, w.brume, '?origine=tous'))) assert.equal(l.origine, 'systeme', 'Brume n’a rien personnalisé');
  const j = await liste(w, w.h.antor, w.brume, '?origine=univers');
  assert.deepEqual(lignes(j), []);
  assert.equal(j.suivant, null);
  await w.app.close();
});

test('B-117 bord : le filtre se combine avec le filtre de type et avec le mot cherché', async () => {
  const w = await monde();
  assert.deepEqual(titres(await liste(w, w.h.antor, w.lame, '?type=objet&origine=univers')), ['Le Pistolero', 'Pistolet à plasma']);
  assert.deepEqual(titres(await liste(w, w.h.antor, w.lame, '?q=laser&origine=univers')), []);
  assert.deepEqual(titres(await liste(w, w.h.antor, w.lame, '?q=laser&origine=tous')), ['Pistolet laser']);
  await w.app.close();
});

test('B-117 bord : le filtre est une condition de la requête, pas un tri de la page lue : 101 éléments devant une fiche de l’univers, la page filtrée la rend et n’a pas de suite', async () => {
  const w = await monde();
  for (let i = 0; i < 100; i++) await w.element(`Arme ${String(i).padStart(3, '0')}`);
  const zebre = await appel(w.app, w.h.antor, 'POST', w.u(w.lame), { type: 'objet', titre: 'Zèbre de métal' });
  assert.equal(zebre.statusCode, 201, zebre.body);
  const tous = await liste(w, w.h.antor, w.lame, '?origine=tous');
  assert.equal(lignes(tous).length, 100, 'une page pleine');
  assert.notEqual(tous.suivant, null, 'il y a une suite');
  const j = await liste(w, w.h.antor, w.lame, '?origine=univers');
  assert.deepEqual(titres(j), ['Le Pistolero', 'Pistolet à plasma', 'Zèbre de métal']);
  assert.equal(j.suivant, null);
  await w.app.close();
});

test('B-117 bord : un univers sans système ne porte ni origine « systeme » ni système sur ses lignes, et origine=univers ne change rien', async () => {
  const w = await monde();
  const r = await appel(w.app, w.h.teo, 'POST', w.u(w.ailleurs), { type: 'objet', titre: 'Pistolet de Téo' });
  assert.equal(r.statusCode, 201, r.body);
  for (const requete of ['?q=pisto', '?q=pisto&origine=univers']) {
    const j = await liste(w, w.h.teo, w.ailleurs, requete);
    assert.deepEqual(titres(j), ['Pistolet de Téo']);
    assert.equal(lignes(j)[0].origine, 'univers');
    assert.equal(lignes(j)[0].systeme, undefined);
  }
  await w.app.close();
});

test('B-117 bord : la joueuse et le MJ en mode joueur voient les mêmes lignes, la même origine et le même système que le MJ', async () => {
  const w = await monde();
  const lecteurs: Array<[H, string]> = [[w.h.lea, ''], [w.h.antor, '&mode=joueur']];
  for (const [h, suffixe] of lecteurs) {
    const j = await liste(w, h, w.lame, `?q=pisto${suffixe}`);
    assert.deepEqual(titres(j), ['Le Pistolero', 'Pistolet laser', 'Pistolet à plasma']);
    assert.deepEqual(
      lignes(j).map((l) => [l.titre, l.origine, l.systeme?.nom ?? null]).sort(),
      [['Le Pistolero', 'univers', null], ['Pistolet laser', 'systeme', 'Zeta'], ['Pistolet à plasma', 'surcharge', 'Zeta']],
    );
    assert.deepEqual(titres(await liste(w, h, w.lame, `?q=pisto&origine=univers${suffixe}`)), ['Le Pistolero', 'Pistolet à plasma']);
  }
  await w.app.close();
});

test('B-117 exclusion : le filtre ne compte rien — la réponse filtrée a les mêmes champs de tête que la réponse complète, sans « N masqués »', async () => {
  const w = await monde();
  const tous = await liste(w, w.h.lea, w.lame, '?origine=tous');
  const univers = await liste(w, w.h.lea, w.lame, '?origine=univers');
  assert.deepEqual(Object.keys(univers).sort(), Object.keys(tous).sort());
  await w.app.close();
});

test('B-117 échec : une valeur d’origine autre que « tous » ou « univers » est refusée en 400 « Requête invalide. »', async () => {
  const w = await monde();
  for (const v of ['systeme', 'surcharge', 'fantome', 'TOUS']) {
    const r = await appel(w.app, w.h.antor, 'GET', `${w.u(w.lame)}?origine=${v}`);
    assert.equal(r.statusCode, 400, `origine=${v} : ${r.body}`);
    assert.match(r.body, /Requête invalide\./);
  }
  await w.app.close();
});

test('B-117 / B-116 bord : en revenant à l’élément du système, la ligne redevient un élément du système, de nouveau retiré par le filtre', async () => {
  const w = await monde();
  const r = await appel(w.app, w.h.antor, 'DELETE', `${w.u(w.lame)}/${w.copie.id}/personnalisation`);
  assert.equal(r.statusCode, 204, r.body);
  const tous = await liste(w, w.h.antor, w.lame, '?q=plasma&origine=tous');
  assert.equal(lignes(tous).length, 1);
  assert.equal(lignes(tous)[0].origine, 'systeme');
  assert.equal(lignes(tous)[0].id, w.plasma.id);
  assert.deepEqual(lignes(await liste(w, w.h.antor, w.lame, '?q=plasma&origine=univers')), []);
  await w.app.close();
});

test('B-117 bord : un élément qui vient d’être créé dans le système apparaît aussitôt dans la recherche de l’univers rattaché, avec le picto, et n’est pas dans Ailleurs', async () => {
  const w = await monde();
  await w.element('Pistolet gauss');
  const j = await liste(w, w.h.lea, w.lame, '?q=gauss');
  assert.equal(lignes(j).length, 1);
  assert.equal(lignes(j)[0].origine, 'systeme');
  assert.deepEqual(lignes(await liste(w, w.h.teo, w.ailleurs, '?q=gauss')), []);
  await w.app.close();
});
