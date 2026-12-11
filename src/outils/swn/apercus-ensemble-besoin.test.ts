import assert from 'node:assert/strict';
import { test } from 'node:test';

// Whole-feature tests of kanevas-carte-rendu-apercus (B-119, P-28, P-29, E-21, E-23) at the doors the screens call:
// `GET …/interieur/:q/:r` (the portrait's source and the body's summary), `…/interieur/:q/:r/sorties` (jump points),
// `…/blocs` and `…/systemes/:cle` (the galaxy panel). Written from the sheet's exit criterion and docs/ecrans.md
// (« What kanevas-carte-rendu-apercus builds »), not from the code. Real routes, real database, stub login. Expected values are literals.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;
const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');

type App = Awaited<ReturnType<typeof buildApp>>;
async function connecter(app: App, compte: string) {
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
  return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
}
const one = (app: App, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const h: Record<string, { cookie: string }> = {};
  for (const c of ['antor', 'lea']) h[c] = await connecter(app, c);
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const g = one(app, 'SELECT id FROM swn_galaxies WHERE univers_id = ?', E).id as number;
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) app.db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  const base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${g}`;
  const sys = (cle: string, q: number, r: number, nom: string, secret = 0) =>
    app.db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.5,NULL,'',?,0)")
      .run(g, E, cle, nom, q, r, secret).lastInsertRowid as number;
  const route = (de: number, vers: number, publique: number, longueur: number, type: string | null) =>
    app.db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,?,?,?)')
      .run(g, E, de, vers, publique, longueur, type);
  const astre = (sid: number, cle: string, genre: string, nom: string, type: string, orbite: number, heure: number, desc: string | null = null, fiche: number | null = null) =>
    app.db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, description, orbite, heure, taille, aspect, fiche_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(sid, cle, genre, null, 0, type, nom, desc, orbite, heure, 0.2, '{}', fiche);
  const fiche = (titre: string, sections: Array<{ source: string; joueurs: number }>) => {
    const f = app.db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES (?, 'ecran', ?, 'lieu', ?, '{}', 1, 1)")
      .run(`ap-${titre.replace(/\W/g, '')}`, E, titre).lastInsertRowid as number;
    sections.forEach((s, i) => {
      // contenu_public is the source with the :::mj blocks removed, as the product stores it.
      const pub = s.source.replace(/:::mj[\s\S]*?:::/g, '').replace(/\n{3,}/g, '\n\n').trim();
      app.db.prepare("INSERT INTO sections (cle, fiche_id, titre, contenu, contenu_public, joueurs_lisent, ordre, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?, '2026-01-01T00:00:00Z')")
        .run(`ap-sec-${f}-${i}`, f, `S${i}`, s.source, pub, s.joueurs, i + 1);
    });
    return f;
  };
  const get = (who: string | null, chemin: string) => app.inject({ method: 'GET', url: `${base}${chemin}`, headers: who ? h[who] : {} });
  return { app, E, g, sys, route, astre, fiche, get };
}
const sorties = (r: { json(): any }) => r.json() as Array<{ q: number; r: number; nom: string | null; distance: number; type_lien: string | null }>;

test('B-119 nominal : Léa lit le système de Port-Sel, ses astres dans l’ordre de l’orbite, source du portrait', async () => {
  const w = await monde();
  const s = w.sys('port', 300, 300, 'Port-Sel');
  w.astre(s, 'e', 'etoile', 'Sel', 'orange', 0, 0);
  w.astre(s, 'p1', 'planete', 'Brume', 'rocheux', 2, 3);
  w.astre(s, 'p2', 'planete', 'Cendre', 'lave', 4, 6);
  const r = await w.get('lea', '/interieur/300/300');
  assert.equal(r.statusCode, 200, r.body);
  const v = r.json();
  assert.deepEqual(v.astres.map((a: any) => [a.genre, a.nom]), [['etoile', 'Sel'], ['planete', 'Brume'], ['planete', 'Cendre']]);
});

test('B-119 bord : un système sans astre se lit sans erreur (le portrait montre le bord de l’étoile seul)', async () => {
  const w = await monde();
  w.sys('vide', 301, 301, 'Désert');
  const r = await w.get('lea', '/interieur/301/301');
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().astres, []);
});

test('critère : un voisin caché à Léa répond comme un id inconnu, et n’a ni point de saut ni nom dans les lectures de son voisin', async () => {
  const w = await monde();
  const a = w.sys('a', 310, 310, 'Origine');
  w.astre(a, 'ea', 'etoile', 'Soleil visible', 'jaune', 0, 0);
  const visible = w.sys('v', 311, 310, 'Voisin lisible');
  w.route(a, visible, 1, 3, 'pirate');
  const sans = await w.get('lea', '/interieur/310/310/sorties');
  const sansInterieur = await w.get('lea', '/interieur/310/310');
  const c = w.sys('c', 309, 310, 'Zorglub caché', 1);
  w.astre(c, 'ec', 'etoile', 'Étoile Zorglub', 'rouge', 0, 0);
  w.astre(c, 'pc', 'planete', 'Planète Zorglub', 'lave', 2, 4);
  w.route(a, c, 1, 2, 'public');
  const cachee = await w.get('lea', '/interieur/309/310');
  const inconnue = await w.get('lea', '/interieur/390/390');
  assert.equal(cachee.statusCode, 404);
  assert.equal(cachee.statusCode, inconnue.statusCode);
  assert.equal(cachee.body, inconnue.body);
  const apres = await w.get('lea', '/interieur/310/310/sorties');
  assert.equal(apres.body, sans.body, 'le voisin caché ajoute un point de saut');
  assert.deepEqual(sorties(apres).map((s) => s.nom), ['Voisin lisible']);
  assert.equal((await w.get('lea', '/interieur/310/310')).body, sansInterieur.body, 'le voisin caché change la lecture de l’origine');
  for (const chemin of ['/interieur/310/310', '/interieur/310/310/sorties', '/blocs', '/systemes/c', '/systemes/a'])
    for (const motif of ['Zorglub', '"c"'])
      assert.ok(!(await w.get('lea', chemin)).body.includes(motif), `${chemin} laisse voir « ${motif} »`);
});

test('critère : le MJ lit le voisin caché avec ses astres ; en mode joueur il le lit comme Léa (introuvable)', async () => {
  const w = await monde();
  const a = w.sys('a', 320, 320, 'Origine');
  const c = w.sys('c', 321, 320, 'Zorglub caché', 1);
  w.astre(c, 'ec', 'etoile', 'Étoile Zorglub', 'rouge', 0, 0);
  w.route(a, c, 1, 2, 'public');
  const mj = await w.get('antor', '/interieur/321/320');
  assert.equal(mj.statusCode, 200);
  assert.deepEqual(mj.json().astres.map((x: any) => x.nom), ['Étoile Zorglub']);
  assert.deepEqual(sorties(await w.get('antor', '/interieur/320/320/sorties')).map((s) => s.nom), ['Zorglub caché']);
  const modeJoueur = await w.get('antor', '/interieur/321/320?mode=joueur');
  assert.equal(modeJoueur.statusCode, 404);
  assert.equal(modeJoueur.body, (await w.get('lea', '/interieur/321/320')).body);
  assert.deepEqual(sorties(await w.get('antor', '/interieur/320/320/sorties?mode=joueur')), []);
});

test('critère : sans session, ni portrait ni point de saut', async () => {
  const w = await monde();
  const a = w.sys('a', 330, 330, 'Origine');
  w.astre(a, 'ea', 'etoile', 'Soleil', 'jaune', 0, 0);
  for (const chemin of ['/interieur/330/330', '/interieur/330/330/sorties']) {
    const r = await w.get(null, chemin);
    assert.notEqual(r.statusCode, 200, chemin);
    assert.ok(!r.body.includes('Soleil'), chemin);
  }
});

test('B-119 distance : depuis chaque système ouvert, la distance de la route est celle de l’autre bout, 3 cases dans les deux sens', async () => {
  const w = await monde();
  const a = w.sys('a', 340, 340, 'Alpha');
  const b = w.sys('b', 343, 340, 'Bêta');
  w.route(a, b, 1, 3, 'pirate');
  assert.deepEqual(sorties(await w.get('lea', '/interieur/340/340/sorties')).map((s) => [s.nom, s.distance, s.type_lien]), [['Bêta', 3, 'pirate']]);
  assert.deepEqual(sorties(await w.get('lea', '/interieur/343/340/sorties')).map((s) => [s.nom, s.distance, s.type_lien]), [['Alpha', 3, 'pirate']]);
});

test('CS-24 nominal : Léa lit le résumé public de la fiche d’un astre qu’elle lit, jamais le texte du MJ ni un bloc :::mj ; le MJ a la description', async () => {
  const w = await monde();
  const s = w.sys('p', 350, 350, 'Port');
  const f = w.fiche('Comptoir', [{ source: 'Un comptoir animé.\n\n:::mj\nLe gouverneur est vendu.\n:::', joueurs: 1 }]);
  w.astre(s, 'pl', 'planete', 'Brume', 'rocheux', 2, 3, 'Texte réservé au MJ : base pirate.', f);
  const lea = await w.get('lea', '/interieur/350/350');
  const pl = lea.json().astres.find((x: any) => x.cle === 'pl');
  assert.deepEqual(pl.fiche, { id: f, titre: 'Comptoir', resume: 'Un comptoir animé.' });
  for (const motif of ['gouverneur', 'base pirate', ':::']) assert.ok(!lea.body.includes(motif), `Léa lit « ${motif} »`);
  const mj = await w.get('antor', '/interieur/350/350');
  const plMj = mj.json().astres.find((x: any) => x.cle === 'pl');
  assert.equal(plMj.description, 'Texte réservé au MJ : base pirate.');
  assert.ok(!mj.body.includes('gouverneur'), 'le bloc :::mj ne sort jamais, MJ compris');
  const modeJoueur = await w.get('antor', '/interieur/350/350?mode=joueur');
  assert.ok(!modeJoueur.body.includes('base pirate'));
  assert.equal(modeJoueur.json().astres.find((x: any) => x.cle === 'pl').fiche.resume, 'Un comptoir animé.');
});

test('CS-24 bords : un résumé de 280 caractères reste entier, un texte plus long est borné à 280', async () => {
  const w = await monde();
  const s = w.sys('p', 360, 360, 'Port');
  const exact = 'a'.repeat(280);
  const long = 'b'.repeat(300);
  w.astre(s, 'exact', 'planete', 'Exacte', 'rocheux', 2, 3, null, w.fiche('Exacte', [{ source: exact, joueurs: 1 }]));
  w.astre(s, 'long', 'planete', 'Longue', 'rocheux', 3, 4, null, w.fiche('Longue', [{ source: long, joueurs: 1 }]));
  const v = (await w.get('lea', '/interieur/360/360')).json();
  assert.equal(v.astres.find((x: any) => x.cle === 'exact').fiche.resume, exact);
  const r = v.astres.find((x: any) => x.cle === 'long').fiche.resume as string;
  assert.ok(r.length <= 280, `longueur ${r.length}`);
  assert.ok(r.length >= 270 && r.startsWith('b'.repeat(270)), 'le résumé garde le début du texte');
});

test('CS-24 exclusion : une fiche dont aucune section n’est lisible par Léa ne donne ni titre ni résumé ; le MJ la lit', async () => {
  const w = await monde();
  const s = w.sys('p', 370, 370, 'Port');
  const f = w.fiche('Dossier noir', [{ source: 'Vérité du MJ', joueurs: 0 }]);
  w.astre(s, 'pl', 'planete', 'Brume', 'rocheux', 2, 3, null, f);
  const lea = await w.get('lea', '/interieur/370/370');
  assert.equal(lea.statusCode, 200);
  assert.equal(lea.json().astres.find((x: any) => x.cle === 'pl').fiche ?? null, null);
  for (const motif of ['Dossier noir', 'Vérité du MJ']) assert.ok(!lea.body.includes(motif), `Léa lit « ${motif} »`);
  const mj = await w.get('antor', '/interieur/370/370');
  assert.equal(mj.json().astres.find((x: any) => x.cle === 'pl').fiche.titre, 'Dossier noir');
});

test('CS-24 bord : Léa lit la première section qu’elle lit, pas une section MJ seul placée plus haut', async () => {
  const w = await monde();
  const s = w.sys('p', 380, 380, 'Port');
  const f = w.fiche('Dossier', [{ source: 'Secret du MJ', joueurs: 0 }, { source: 'Rumeur de quai', joueurs: 1 }]);
  w.astre(s, 'pl', 'planete', 'Brume', 'rocheux', 2, 3, null, f);
  const r = await w.get('lea', '/interieur/380/380');
  assert.equal(r.json().astres.find((x: any) => x.cle === 'pl').fiche.resume, 'Rumeur de quai');
  assert.ok(!r.body.includes('Secret du MJ'));
});

test('critère : un astre d’un système secret n’apparaît dans aucune lecture de Léa (blocs de la galaxie, panneau, intérieur)', async () => {
  const w = await monde();
  const s = w.sys('s', 390, 390, 'Citadelle secrète', 1);
  w.astre(s, 'ex', 'etoile', 'Soleil interdit', 'rouge', 0, 0);
  w.astre(s, 'px', 'planete', 'Monde interdit', 'lave', 2, 3, null, w.fiche('Fiche interdite', [{ source: 'Public', joueurs: 1 }]));
  w.sys('v', 391, 390, 'Visible');
  for (const chemin of ['/interieur/390/390', '/interieur/391/390', '/interieur/390/390/sorties', '/systemes/s', '/blocs', '', '/recherche?q=interdit'])
    for (const motif of ['interdit', 'Citadelle', 'Fiche interdite'])
      assert.ok(!(await w.get('lea', chemin)).body.includes(motif), `${chemin} laisse voir « ${motif} »`);
  assert.equal((await w.get('lea', '/systemes/s')).statusCode, (await w.get('lea', '/systemes/inconnu')).statusCode);
});
