import assert from 'node:assert/strict';
import { test } from 'node:test';

// Verification (written from the need, not from the code) of kanevas-carte-rendu-atlas-format: B-122, B-115, P-30, AD-rendu-8.
// The door is the atlas import route (PUT /api/import/v1/.../atlas), real routes and database, stub login only. Neutral fixture (AD-131).
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { SEMIS_CARTE_SPATIALE, avecCarteSpatiale } = await import('../outils/swn/monde-carte-spatiale.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerGalaxie } = await import('../services/swn/galaxies.js');

const G = 'swn/galaxie';

async function monde() {
  const app = await monterApi(avecCarteSpatiale());
  assert.equal(semerMondeApi(app.db, SEMIS_CARTE_SPATIALE), true);
  const antor = trouverCompte(app.db, 'antor')!.id;
  const E = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as any).id as number;
  const gal = creerGalaxie(app.db, antor, E, { titre: 'Galaxie de vérification' }).id;
  const t = creerJeton(app.db, antor, E, { nom: 'T', dureeJours: 30, outils: [G] }, app.horloge()).valeur;
  const req = (url: string, payload: unknown) =>
    app.inject({ method: 'PUT', url: `/api/import/v1/univers/${E}${url}`, headers: { authorization: `Bearer ${t}` }, payload: payload as any });
  const g = await req(`/outils/swn/galaxie/galaxies/${gal}`, { systemes: [{ cle: 'vael', nom: 'Vael', q: 0, r: 0 }] });
  assert.equal(g.statusCode, 200, g.body);
  const put = (doc: unknown) => req(`/outils/swn/galaxie/galaxies/${gal}/systemes/vael/atlas`, doc);
  const astre = (cle: string) => app.db.prepare('SELECT * FROM swn_astres WHERE cle = ?').get(cle) as any;
  const formation = (cle: string) => app.db.prepare('SELECT * FROM swn_formations WHERE cle = ?').get(cle) as any;
  const systeme = () => app.db.prepare("SELECT * FROM swn_systemes WHERE cle = 'vael' AND galaxie_id = ?").get(gal) as any;
  const rien = () => (app.db.prepare('SELECT count(*) AS n FROM swn_astres').get() as any).n + (app.db.prepare('SELECT count(*) AS n FROM swn_formations').get() as any).n;
  return { put, astre, formation, systeme, rien, app };
}

const deuxEtoiles = () => [
  { cle: 'a', type: 'jaune', nom: 'A', taille: 1 },
  { cle: 'b', type: 'orange', nom: 'B', taille: 1, orbite: 8, heure: 6 },
];
const planete = (extra: object = {}, cle = 'p1') => ({ cle, type: 'tellurique', nom: cle, orbite: 3, heure: 2, taille: 1, etoile: 'a', ...extra });
const lune = (extra: object = {}, cle = 'l1') => ({ cle, type: 'rocheux', nom: cle, orbite: 1, heure: 3, taille: 0.3, ...extra });

// Panne attrapée : un champ ajouté devenu obligatoire, ou l'écriture de l'ancien format qui change (rapport ou lignes).
test('un atlas de l\'ancien format est appliqué, puis rejoué sans rien changer : tout « inchangée »', async () => {
  const w = await monde();
  const doc = {
    transition: 9.75,
    etoiles: [{ cle: 'astre-ref', type: 'jaune', nom: 'Astre de référence', taille: 1 }],
    corps: [{ cle: 'monde-a', type: 'tellurique', nom: 'Monde A', orbite: 2.5, heure: 3.5, taille: 1.2,
      lunes: [{ cle: 'sat-a', type: 'glace', nom: 'Sat A', orbite: 0.5, heure: 9, taille: 0.25 }] }],
    zones: [{ cle: 'ceinture-x', forme: 'anneau', nom: 'Ceinture X', parametres: { de: 4, a: 5 } }],
    points: [{ cle: 'comete-x', type: 'comete', nom: 'Comète X', orbite: 10, heure: 1, taille: 0.2 }],
  };
  const r1 = await w.put(doc);
  assert.equal(r1.statusCode, 200, r1.body);
  assert.equal(r1.json().appliquee, true, r1.body);
  assert.equal(w.formation('ceinture-x').etoile_rang, 0);
  assert.equal(w.astre('comete-x').etoile_rang, 0);
  assert.equal(w.astre('sat-a').type, 'glace');
  assert.equal(w.astre('sat-a').heure, 9);
  assert.equal(w.systeme().voile, null);
  const avant = JSON.stringify([w.astre('monde-a'), w.astre('sat-a'), w.formation('ceinture-x'), w.systeme()]);
  const r2 = await w.put(doc);
  assert.equal(r2.json().appliquee, true, r2.body);
  assert.equal(JSON.stringify([w.astre('monde-a'), w.astre('sat-a'), w.formation('ceinture-x'), w.systeme()]), avant);
  assert.equal(JSON.stringify(r2.json()).includes('"creee"') || JSON.stringify(r2.json()).includes('"cree"'), false, r2.body);
});

// Panne attrapée : la liste des types de lune reste celle des trois anciens (rocheux/glace/lave).
test('chaque type du cœur est accepté pour une lune et écrit dans swn_astres.type', async () => {
  const w = await monde();
  const types = ['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse'];
  const r = await w.put({ etoiles: deuxEtoiles(), corps: [planete({ lunes: types.map((t, i) => lune({ type: t, orbite: 1 + i * 0.1 }, `l-${t}`)) })] });
  assert.equal(r.json().appliquee, true, r.body);
  for (const t of types) assert.equal(w.astre(`l-${t}`).type, t);
});

// Panne attrapée : un type inconnu accepté, ou refusé sans chemin, ou le reste du document écrit malgré le refus.
test('un type de lune inconnu refuse tout, avec son chemin, rien d\'écrit', async () => {
  const w = await monde();
  const r = await w.put({ etoiles: deuxEtoiles(), corps: [planete({ lunes: [lune({ type: 'cristal-x' })] })] });
  const j = r.json();
  assert.equal(j.appliquee, false, r.body);
  assert.ok(j.refus.some((x: any) => /^corps\[0\]\.lunes\[0\]\.type$/.test(String(x.chemin))), r.body);
  assert.equal(w.rien(), 0);
});

// Panne attrapée : l'heure d'une lune non écrite (ou arrondie), ou le bord 12 accepté.
test('l\'heure d\'une lune est écrite telle quelle (3 et 9,5), 12 est refusé', async () => {
  const w = await monde();
  const r = await w.put({ etoiles: deuxEtoiles(), corps: [planete({ lunes: [lune({ heure: 3 }, 'l3'), lune({ heure: 9.5, orbite: 2 }, 'l9')] })] });
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(w.astre('l3').heure, 3);
  assert.equal(w.astre('l9').heure, 9.5);
  const w2 = await monde();
  const r2 = await w2.put({ etoiles: deuxEtoiles(), corps: [planete({ lunes: [lune({ heure: 12 })] })] });
  assert.equal(r2.json().appliquee, false, r2.body);
  assert.equal(w2.rien(), 0);
});

// Panne attrapée : etoile d'une formation ignorée (toujours rang 0), ou l'étoile par défaut qui n'est plus la principale.
test('zones[].etoile est écrit dans swn_formations.etoile_rang (rang 1 pour la seconde étoile, 0 par défaut)', async () => {
  const w = await monde();
  const r = await w.put({
    etoiles: deuxEtoiles(),
    corps: [planete()],
    zones: [
      { cle: 'z-b', forme: 'anneau', nom: 'ZB', etoile: 'b', parametres: { de: 4, a: 5 } },
      { cle: 'z-a', forme: 'anneau', nom: 'ZA', etoile: 'a', parametres: { de: 6, a: 7 } },
      { cle: 'z-def', forme: 'anneau', nom: 'ZD', parametres: { de: 8, a: 9 } },
    ],
  });
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(w.formation('z-b').etoile_rang, 1);
  assert.equal(w.formation('z-a').etoile_rang, 0);
  assert.equal(w.formation('z-def').etoile_rang, 0);
});

// Panne attrapée : etoile d'un point écrit dans la mauvaise table ou ignoré.
test('points[].etoile est écrit dans swn_astres.etoile_rang', async () => {
  const w = await monde();
  const r = await w.put({
    etoiles: deuxEtoiles(),
    corps: [planete()],
    points: [
      { cle: 'c-b', type: 'comete', nom: 'CB', orbite: 10, heure: 1, taille: 0.2, etoile: 'b' },
      { cle: 'c-def', type: 'comete', nom: 'CD', orbite: 11, heure: 2, taille: 0.2 },
    ],
  });
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(w.astre('c-b').etoile_rang, 1);
  assert.equal(w.astre('c-def').etoile_rang, 0);
});

// Panne attrapée : une étoile inconnue acceptée (rang par défaut) ou refusée sans le chemin, ou le reste écrit.
test('une etoile inconnue d\'une zone ou d\'un point est refusée « invalide » avec son chemin, rien d\'écrit', async () => {
  const w = await monde();
  const r = await w.put({ etoiles: deuxEtoiles(), corps: [planete()], zones: [{ cle: 'z', forme: 'anneau', nom: 'Z', etoile: 'inconnue', parametres: { de: 4, a: 5 } }] });
  const j = r.json();
  assert.equal(j.appliquee, false, r.body);
  assert.ok(j.refus.some((x: any) => x.chemin === 'zones[0].etoile'), r.body);
  assert.equal(w.rien(), 0);
  const w2 = await monde();
  const r2 = await w2.put({ etoiles: deuxEtoiles(), corps: [planete()], points: [{ cle: 'c', type: 'comete', nom: 'C', orbite: 10, heure: 1, taille: 0.2, etoile: 'inconnue' }] });
  assert.equal(r2.json().appliquee, false, r2.body);
  assert.ok(r2.json().refus.some((x: any) => x.chemin === 'points[0].etoile'), r2.body);
  assert.equal(w2.rien(), 0);
});

// Panne attrapée : etat « disparue » non écrit en aspect.disparue, ou accepté sur un corps qui n'est pas une étoile.
test('etat « disparue » d\'une étoile est écrit en aspect.disparue ; sur une planète, ou une autre valeur, tout est refusé', async () => {
  const w = await monde();
  const r = await w.put({ etoiles: [{ cle: 'a', type: 'jaune', nom: 'A', taille: 1 }, { cle: 'b', type: 'orange', nom: 'B', taille: 1, orbite: 8, heure: 6, etat: 'disparue' }], corps: [planete()] });
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(JSON.parse(w.astre('b').aspect).disparue, true);
  assert.notEqual(JSON.parse(w.astre('a').aspect).disparue, true);
  const w2 = await monde();
  const r2 = await w2.put({ etoiles: deuxEtoiles(), corps: [planete({ etat: 'disparue' })] });
  assert.equal(r2.json().appliquee, false, r2.body);
  assert.ok(r2.json().refus.some((x: any) => String(x.chemin).startsWith('corps[0]')), r2.body);
  assert.equal(w2.rien(), 0);
  const w3 = await monde();
  const r3 = await w3.put({ etoiles: [{ cle: 'a', type: 'jaune', nom: 'A', taille: 1, etat: 'eteinte' }], corps: [] });
  assert.equal(r3.json().appliquee, false, r3.body);
  assert.ok(r3.json().refus.some((x: any) => String(x.chemin).startsWith('etoiles[0]')), r3.body);
  assert.equal(w3.rien(), 0);
});

// Panne attrapée : contradiction etat/aspect.disparue acceptée.
test('etat « disparue » avec aspect.disparue false est une contradiction refusée', async () => {
  const w = await monde();
  const r = await w.put({ etoiles: [{ cle: 'a', type: 'jaune', nom: 'A', taille: 1, etat: 'disparue', aspect: { disparue: false } }], corps: [] });
  assert.equal(r.json().appliquee, false, r.body);
  assert.equal(w.rien(), 0);
});

// Panne attrapée : la teinte non écrite, non mise en minuscules (le rejeu dirait « modifiée »), ou une couleur invalide acceptée.
test('voile du système : #AABBCC est stocké #aabbcc, rejoué inchangé ; absent le laisse ; null l\'efface ; « violet » est refusé', async () => {
  const w = await monde();
  const base = { etoiles: deuxEtoiles(), corps: [planete()] };
  const r = await w.put({ ...base, voile: '#AABBCC' });
  assert.equal(r.json().appliquee, true, r.body);
  assert.equal(w.systeme().voile, '#aabbcc');
  const r2 = await w.put({ ...base, voile: '#AABBCC' });
  assert.equal(r2.json().appliquee, true, r2.body);
  assert.equal(JSON.stringify(r2.json()).includes('"modifiee"'), false, r2.body);
  const r3 = await w.put(base);
  assert.equal(r3.json().appliquee, true, r3.body);
  assert.equal(w.systeme().voile, '#aabbcc');
  const r4 = await w.put({ ...base, voile: null });
  assert.equal(r4.json().appliquee, true, r4.body);
  assert.equal(w.systeme().voile, null);
  const r5 = await w.put({ ...base, voile: 'violet' });
  assert.equal(r5.json().appliquee, false, r5.body);
  assert.ok(r5.json().refus.some((x: any) => x.champ === 'voile' || x.chemin === 'voile'), r5.body);
  assert.equal(w.systeme().voile, null);
});

// Panne attrapée : voile/lentille d'un nuage non écrits dans parametres, défauts absents, bornes non tenues.
// Les clés sont lues dans `parametres` de la zone (la table de docs/donnees.md les dit sur « zones[] », refus « parametres » : voir le rapport).
const nuage = (cle: string, extra: object) => ({ cle, forme: 'nuage', nom: cle, parametres: { orbite: 5, heure: 2, ...extra } });
test('zone nuage : voile {couleur, force} et lentille {force, couleur} écrits dans parametres, et une entrée sans force acceptée', async () => {
  const w = await monde();
  const r = await w.put({
    etoiles: deuxEtoiles(), corps: [planete()],
    zones: [
      nuage('n1', { voile: { couleur: '#112233', force: 0.8 }, lentille: { force: 1.5, couleur: '#ff0000' } }),
      nuage('n2', { voile: { couleur: '#112233' }, lentille: {} }),
    ],
  });
  assert.equal(r.json().appliquee, true, r.body);
  const p1 = JSON.parse(w.formation('n1').parametres);
  assert.deepEqual(p1.voile, { couleur: '#112233', force: 0.8 });
  assert.deepEqual(p1.lentille, { force: 1.5, couleur: '#ff0000' });
  const p2 = JSON.parse(w.formation('n2').parametres);
  // Les défauts (force 0,5 ; lentille 1 / #ffffff) ne sont pas attendus ici : écrits ou appliqués à la lecture, la table ne le dit pas (trou).
  assert.equal(p2.voile.couleur, '#112233');
});

// Panne attrapée : bornes (force du voile dans [0,1], lentille dans [0,2]) non tenues ; anneau portant un voile.
test('voile force 1,01, lentille force 2,01, voile sans couleur et voile sur un anneau sont refusés, rien d\'écrit', async () => {
  const cas: object[] = [
    nuage('n', { voile: { couleur: '#112233', force: 1.01 } }),
    nuage('n', { lentille: { force: 2.01 } }),
    nuage('n', { voile: { force: 0.5 } }),
    { cle: 'a', forme: 'anneau', nom: 'A', parametres: { de: 4, a: 5, voile: { couleur: '#112233' } } },
    { cle: 'a', forme: 'anneau', nom: 'A', parametres: { de: 4, a: 5, lentille: { force: 1 } } },
  ];
  for (const z of cas) {
    const w = await monde();
    const r = await w.put({ etoiles: deuxEtoiles(), corps: [planete()], zones: [z] });
    assert.equal(r.json().appliquee, false, `${JSON.stringify(z)} → ${r.body}`);
    assert.ok(r.json().refus.some((x: any) => x.chemin === 'zones[0].parametres'), r.body);
    assert.equal(w.rien(), 0, JSON.stringify(z));
  }
});

// Panne attrapée : les bords exacts refusés à tort.
test('voile force 0 et 1, lentille force 0 et 2 sont acceptés', async () => {
  const w = await monde();
  const r = await w.put({
    etoiles: deuxEtoiles(), corps: [planete()],
    zones: [
      nuage('n1', { voile: { couleur: '#000000', force: 0 }, lentille: { force: 0 } }),
      nuage('n2', { voile: { couleur: '#ffffff', force: 1 }, lentille: { force: 2 } }),
    ],
  });
  assert.equal(r.json().appliquee, true, r.body);
});
