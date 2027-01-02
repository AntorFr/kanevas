import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-personnages-creer-brouillon, by the routes on the seed (AD-personnages-creer-4, 5, 6, 10): the draft, « Créer »,
// the house rule, hidden elements, the progression gone. Mira GM, Léa and Roxane players, `teo` outside. Values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { appliquerCreation, choixVides } = await import('./personnages/index.js');
const { catalogueDe } = await import('../../services/swn/personnages.js');

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const cid = (u: string) => one('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const appel = async (u: string, method: 'GET' | 'PUT' | 'POST' | 'DELETE', url: string, payload?: unknown) => {
    const r = await app.inject({ method, url: url.startsWith('/api') ? url : B + url, payload: payload as any,
      headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` } });
    return { statut: r.statusCode, corps: (r.body.startsWith('{') ? r.json() : null) as any, brut: r.body };
  };
  const enregistrer = (u: string, choix: unknown, etape = 'finitions') => appel(u, 'PUT', '/brouillon', { choix, etape });
  const brouillon = async (u: string) => (await appel(u, 'GET', '/brouillon')).corps.brouillon;
  const nb = () => [one('SELECT COUNT(*) n FROM fiches').n, one('SELECT COUNT(*) n FROM sections').n, one('SELECT COUNT(*) n FROM swn_personnages').n];
  const masquer = (table: string, cle: string) => assert.ok(app.db.prepare(`UPDATE swn_catalogue_${table} SET masque = 1 WHERE univers_id = ? AND cle = ?`).run(E, cle).changes > 0, `${table}/${cle}`);
  /** Builds choices with the module (an input, never an expectation). */
  const composer = (editions: any[]) => {
    let c: any = choixVides();
    for (const e of editions) {
      const r: any = appliquerCreation(c, e, { catalogue: catalogueDe(app.db, { compteId: cid('mira') }, E), reglages: { version: 'x', report_au_dela_de_18: "N'importe quel attribut" } });
      assert.ok(!r.refus, `${JSON.stringify(e)} : ${r.refus?.raison}`);
      c = r.choix;
    }
    return c;
  };
  return { app, one, cid, E, B, appel, enregistrer, brouillon, nb, masquer, composer };
}

const GUERRIER = (plus: Record<string, unknown> = {}, nom: string | null = 'Iris Kade') => ({
  identite: nom ? { nom } : {}, classe: 'lame', partielles: [],
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, espece: 'humain', historique: 'vagabond',
    mode_historique: 'rapide', gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
    talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }],
    loisir: 'visee', de_pv: 4, paquetage: { type: 'paquetage', cle: 'paquetage-d-essai' }, ...plus,
  },
});
const ABSENTE = "La progression n'est pas au catalogue.";

test('Léa enregistre : Roxane et Mira lisent null, la liste ne le dit qu’à elle, le journal porte ses mots pour elle seule', async () => {
  const w = await monde();
  const put = await w.enregistrer('lea', GUERRIER(), 'talents');
  assert.equal(put.statut, 200, put.brut);
  const mien = await w.appel('lea', 'GET', '/brouillon');
  assert.deepEqual(mien.corps.brouillon.choix, GUERRIER());
  assert.equal(mien.corps.brouillon.etape, 'talents');
  assert.deepEqual(mien.corps.droits, { choisirJoueur: false, relancer: false, poserBase: false });
  assert.deepEqual(mien.corps.elements_tenus, {});
  for (const u of ['roxane', 'mira']) assert.equal(await w.brouillon(u), null, u);
  assert.deepEqual((await w.appel('mira', 'GET', '/brouillon')).corps.droits, { choisirJoueur: true, relancer: true, poserBase: true });
  assert.equal((await w.appel('lea', 'GET', '')).corps.brouillon, true);
  for (const u of ['roxane', 'mira']) assert.equal((await w.appel(u, 'GET', '')).corps.brouillon, false, u);

  assert.equal((await w.enregistrer('lea', GUERRIER({ loisir: 'furtivite' }, 'Iris Kade'), 'finitions')).statut, 200);
  // A write that moves the step alone says nothing
  assert.equal((await w.enregistrer('lea', GUERRIER({ loisir: 'furtivite' }), 'classe')).statut, 200);
  const lignes = (await w.appel('lea', 'GET', '/brouillon/journal')).corps.lignes;
  assert.equal(lignes.length, 2);
  assert.equal(lignes[0].mots, 'Passe-temps : Furtivité');
  for (const mot of [/^Brouillon commencé · Méthode : 14, 12, 11, 10, 9, 7/, /Historique : Vagabond/, /Classe : Lame/]) assert.match(lignes[1].mots ?? '', mot, 'la ligne du premier enregistrement');
  for (const u of ['roxane', 'mira']) assert.deepEqual((await w.appel(u, 'GET', '/brouillon/journal')).corps, { lignes: [] }, u);

  assert.equal((await w.appel('lea', 'DELETE', '/brouillon')).statut, 204);
  assert.equal((await w.appel('lea', 'DELETE', '/brouillon')).statut, 204);
  assert.equal(await w.brouillon('lea'), null);
  assert.equal((await w.appel('lea', 'GET', '/brouillon/journal')).corps.lignes[0].mots, 'Brouillon abandonné');
});

test('brouillon fautif ou illisible : les mots du module, rien d’écrit, le précédent reste', async () => {
  const w = await monde();
  const faux = await w.enregistrer('lea', GUERRIER({ talents: [{ id: 'nexiste' }] }));
  assert.equal(faux.statut, 400, faux.brut);
  assert.equal(faux.corps.code, 'action_refusee');
  assert.match(faux.brut, /nexiste/);
  assert.equal(await w.brouillon('lea'), null);
  assert.equal((await w.enregistrer('lea', GUERRIER())).statut, 200);
  assert.equal((await w.enregistrer('lea', GUERRIER({ pv: 40 }))).corps.code, 'action_refusee');
  assert.equal((await w.enregistrer('lea', GUERRIER(), 'nexiste')).statut, 400);
  assert.equal((await w.enregistrer('lea', GUERRIER({ inconnu: 1 }))).statut, 400);
  assert.equal((await w.enregistrer('lea', null)).statut, 400);
  assert.equal((await w.appel('lea', 'PUT', '/brouillon', { choix: GUERRIER(), etape: 'talents', compte_id: w.cid('roxane') })).statut, 400);
  assert.deepEqual((await w.brouillon('lea')).choix, GUERRIER());
});

test('non-membre : chaque route du brouillon et « Créer » répondent comme une adresse inconnue', async () => {
  const w = await monde();
  const ref = await w.appel('teo', 'GET', '/nexiste/rien');
  assert.equal(ref.statut, 404);
  const essais: [string, 'GET' | 'PUT' | 'POST' | 'DELETE', string, unknown?][] = [
    ['lire', 'GET', '/brouillon'], ['journal', 'GET', '/brouillon/journal'], ['enregistrer', 'PUT', '/brouillon', { choix: GUERRIER(), etape: 'talents' }],
    ['abandonner', 'DELETE', '/brouillon'], ['créer', 'POST', '', {}],
  ];
  for (const [q, m, url, corps] of essais) {
    const r = await w.appel('teo', m, url, corps);
    assert.deepEqual([r.statut, r.brut], [404, ref.brut], q);
  }
  assert.equal(w.one('SELECT COUNT(*) n FROM swn_personnages_brouillons').n, 0);
});

test('base importée : refusée à Léa, acceptée de Mira ; Mira demi-joueuse ne la crée pas ; créée sans objets ni crédits', async () => {
  const w = await monde();
  const base = {
    identite: { nom: 'Vieille Fiche' }, classe: 'lame', partielles: [],
    creation: { methode: 'import', instantane: { niveau: 4, attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, competences: { visee: 2 }, talents: [{ id: 'coriace' }], techniques: [], pv_max: 24 } },
  };
  const lea = await w.enregistrer('lea', base, 'base');
  assert.equal(lea.statut, 403, lea.brut);
  assert.equal(await w.brouillon('lea'), null);
  assert.equal((await w.enregistrer('mira', base, 'base')).statut, 200);
  assert.equal((await w.appel('mira', 'POST', '?mode=joueur', {})).statut, 403);
  const cree = await w.appel('mira', 'POST', '', { joueur: null });
  assert.equal(cree.statut, 201, cree.brut);
  const p = (await w.appel('mira', 'GET', `/${cree.corps.id}`)).corps;
  assert.equal(p.fiche.niveau, 4);
  assert.equal(p.credits, 0);
  assert.equal(p.xp, 0);
  assert.deepEqual(p.problemes, []);
});

test('« Créer » : brouillon absent, étape à finir, puis le personnage avec son départ ; ni fiche ni section', async () => {
  const w = await monde();
  const avant = w.nb();
  const absent = await w.appel('lea', 'POST', '', {});
  assert.deepEqual([absent.statut, absent.corps.code], [400, 'brouillon_absent']);
  assert.equal((await w.enregistrer('lea', GUERRIER({ paquetage: undefined }, null))).statut, 200);
  const inacheve = await w.appel('lea', 'POST', '', {});
  assert.deepEqual([inacheve.statut, inacheve.corps.code, inacheve.corps.champ], [400, 'creation_incomplete', 'finitions']);
  assert.deepEqual(w.nb(), avant);

  assert.equal((await w.enregistrer('lea', GUERRIER())).statut, 200);
  const pourAutre = await w.appel('lea', 'POST', '', { joueur: w.cid('roxane') });
  assert.equal(pourAutre.statut, 403, pourAutre.brut);
  assert.equal((await w.appel('lea', 'POST', '', { joueur: null })).statut, 403);
  assert.deepEqual(w.nb(), avant);
  assert.notEqual(await w.brouillon('lea'), null);

  const cree = await w.appel('lea', 'POST', '', {});
  assert.equal(cree.statut, 201, cree.brut);
  assert.deepEqual(w.nb(), [avant[0], avant[1], avant[2]! + 1]);
  assert.equal(await w.brouillon('lea'), null);
  const p = (await w.appel('lea', 'GET', `/${cree.corps.id}`)).corps;
  assert.equal(p.nom, 'Iris Kade');
  assert.deepEqual(p.joueur, { nom: 'lea' });
  assert.equal(p.credits, 50);
  assert.deepEqual(p.problemes, []);
  const histoire = JSON.parse(w.one('SELECT histoire FROM swn_personnages WHERE id = ?', cree.corps.id).histoire);
  assert.deepEqual(histoire.equipement, [{ ligne: 1, id: 'lame-d-essai', qte: 1 }, { ligne: 2, id: 'besace', qte: 2 }]);
  assert.equal((await w.appel('lea', 'GET', '/brouillon/journal')).corps.lignes[0].mots, 'Personnage créé');
});

test('« Créer » par Mira : pour Roxane, pour « Personne » (2d6 × 100 : 800), jamais pour un non-membre', async () => {
  const w = await monde();
  assert.equal((await w.enregistrer('mira', GUERRIER())).statut, 200);
  const hors = await w.appel('mira', 'POST', '', { joueur: w.cid('teo') });
  assert.deepEqual([hors.statut, hors.corps.champ], [400, 'joueur']);
  assert.equal((await w.appel('mira', 'POST', '', { joueur: 'roxane' })).statut, 400);
  const pourRoxane = await w.appel('mira', 'POST', '', { joueur: w.cid('roxane') });
  assert.equal(pourRoxane.statut, 201, pourRoxane.brut);
  assert.equal(w.one('SELECT compte_id c FROM swn_personnages WHERE id = ?', pourRoxane.corps.id).c, w.cid('roxane'));
  assert.equal((await w.enregistrer('mira', GUERRIER({ paquetage: { type: 'credits', des: [3, 5] } }))).statut, 200);
  const personne = await w.appel('mira', 'POST', '', { joueur: null });
  assert.equal(personne.statut, 201, personne.brut);
  const p = (await w.appel('mira', 'GET', `/${personne.corps.id}`)).corps;
  assert.equal(p.joueur, null);
  assert.equal(p.credits, 800);
});

test('un élément masqué nommé par Léa est refusé comme un inconnu ; choisi avant, il reste au brouillon et dans elements_tenus', async () => {
  const w = await monde();
  w.masquer('talents', 'beau-parleur');
  const masque = await w.enregistrer('lea', GUERRIER({ talents: [{ id: 'beau-parleur' }] }));
  const inconnu = await w.enregistrer('lea', GUERRIER({ talents: [{ id: 'nexiste' }] }));
  assert.equal(masque.statut, 400, masque.brut);
  assert.deepEqual({ ...masque.corps, message: String(masque.corps.message).replaceAll('beau-parleur', 'nexiste') }, inconnu.corps);
  assert.doesNotMatch(masque.brut, /Beau parleur/);

  assert.equal((await w.enregistrer('lea', GUERRIER())).statut, 200);
  w.masquer('talents', 'coriace');
  const vue = (await w.appel('lea', 'GET', '/brouillon')).corps;
  assert.deepEqual(vue.brouillon.choix, GUERRIER());
  assert.deepEqual(vue.elements_tenus.talents.map((t: any) => t.cle), ['coriace']);
  const encore = await w.enregistrer('lea', GUERRIER({ loisir: 'furtivite' }));
  assert.equal(encore.statut, 200, encore.brut);
});

test('la compétence bonus d’un talent tenu, masquée après coup : le brouillon s’enregistre toujours', async () => {
  const w = await monde();
  assert.equal((await w.enregistrer('lea', GUERRIER())).statut, 200);
  w.masquer('competences', 'visee');
  const vue = (await w.appel('lea', 'GET', '/brouillon')).corps;
  assert.deepEqual(vue.brouillon.choix, GUERRIER());
  const encore = await w.enregistrer('lea', GUERRIER(), 'talents');
  assert.equal(encore.statut, 200, `le même brouillon renvoyé : ${encore.brut}`);
});

const MEDIUM = [
  { type: 'methode', methode: 'repartition' },
  ...['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'].map((attribut, i) => ({ type: 'attribut', attribut, valeur: [14, 12, 11, 10, 9, 7][i] })),
  { type: 'espece', espece: 'humain' }, { type: 'historique', historique: 'vagabond' }, { type: 'mode_historique', mode: 'rapide' },
  { type: 'classe', classe: 'medium' }, { type: 'discipline', rang: 0, discipline: 'resonance' }, { type: 'discipline', rang: 1, discipline: 'resonance' },
  { type: 'technique', id: 'lecture-de-surface' },
];

test('la discipline d’une technique tenue, masquée après coup : le brouillon s’enregistre toujours', async () => {
  const w = await monde();
  const choix = w.composer(MEDIUM);
  assert.equal((await w.enregistrer('lea', choix, 'talents')).statut, 200);
  w.masquer('competences', 'resonance');
  w.masquer('disciplines', 'resonance');
  const vue = (await w.appel('lea', 'GET', '/brouillon')).corps;
  assert.deepEqual(vue.brouillon.choix.creation.techniques, ['lecture-de-surface']);
  const encore = await w.enregistrer('lea', choix, 'finitions');
  assert.equal(encore.statut, 200, `le même brouillon renvoyé : ${encore.brut}`);
});

test('la règle maison : Léa ne la pose pas, Mira si ; report mental accepté, puis refusé, et le personnage créé porte le problème', async () => {
  const w = await monde();
  const dix = [4, 3, 3];
  const report = w.composer([
    { type: 'methode', methode: 'tirage' }, { type: 'des_attributs', des: { FOR: [6, 6, 6], DEX: dix, CON: dix, INT: dix, SAG: dix, CHA: dix } },
    { type: 'espece', espece: 'humain' }, { type: 'historique', historique: 'mecano' }, { type: 'mode_historique', mode: 'tirage' },
    { type: 'gain', rang: 0, table: 'croissance', de: 2, attributs: { INT: 2 }, report: ['INT'] },
    { type: 'gain', rang: 1, table: 'croissance', de: 6 }, { type: 'gain', rang: 2, table: 'apprentissage', de: 2 },
    { type: 'classe', classe: 'lame' }, { type: 'talent', place: 'libre', id: 'coriace' },
    { type: 'talent', place: 'guerrier', id: 'tireur-d-elite' }, { type: 'loisir', competence: 'furtivite' }, { type: 'de_pv', de: 4 },
    { type: 'paquetage', paquetage: { type: 'paquetage', cle: 'paquetage-d-essai' } }, { type: 'nom', nom: 'Iris Kade' },
  ]);
  const refusDefaut = await w.enregistrer('lea', report);
  assert.deepEqual([refusDefaut.statut, refusDefaut.corps.code], [400, 'action_refusee']);
  assert.match(refusDefaut.brut, /Le report du bonus de FOR sur INT n'est plus permis par la règle maison\./);

  const regler = async (u: string, valeur: string) => {
    const version = (await w.appel('mira', 'GET', `/api/univers/${w.E}/outils`)).corps;
    const outil = JSON.stringify(version);
    assert.match(outil, /swn\/personnages/);
    const v = w.one("SELECT version_reglages v FROM outils_univers WHERE univers_id = ? AND outil = 'swn/personnages'", w.E)?.v ?? 0;
    return w.appel(u, 'PUT', `/api/univers/${w.E}/outils/swn/personnages/reglages`, { version: v, valeurs: { report_au_dela_de_18: valeur } });
  };
  const lea = await regler('lea', "N'importe quel attribut");
  assert.ok([403, 404].includes(lea.statut), `${lea.statut} ${lea.brut}`);
  const mira = await regler('mira', "N'importe quel attribut");
  assert.equal(mira.statut, 204, mira.brut);
  assert.equal((await w.appel('lea', 'GET', '/brouillon')).corps.reglages.report_au_dela_de_18, "N'importe quel attribut");
  assert.equal((await w.enregistrer('lea', report)).statut, 200);
  // Created while the rule allows it; a second identical draft is kept
  const cree = await w.appel('lea', 'POST', '', {});
  assert.equal(cree.statut, 201, cree.brut);
  assert.deepEqual((await w.appel('lea', 'GET', `/${cree.corps.id}`)).corps.problemes, []);
  assert.equal((await w.enregistrer('lea', report)).statut, 200);

  assert.equal((await regler('mira', "Même catégorie d'abord")).statut, 204);
  const avant = w.nb();
  for (const r of [await w.enregistrer('lea', report), await w.appel('lea', 'POST', '', {})]) {
    assert.deepEqual([r.statut, r.corps.code], [400, 'action_refusee'], r.brut);
    assert.match(r.brut, /Le report du bonus de FOR sur INT n'est plus permis par la règle maison\./);
  }
  assert.deepEqual(w.nb(), avant);
  const p = (await w.appel('lea', 'GET', `/${cree.corps.id}`)).corps;
  assert.ok(p.problemes.some((x: any) => JSON.stringify(x).includes("Le report du bonus de FOR sur INT n'est plus permis")), JSON.stringify(p.problemes));
});

test('sans progression : PUT et « Créer » en progression_absente, le brouillon gardé ; rétablie, il se crée ; sans brouillon, brouillon_absent', async () => {
  const w = await monde();
  assert.equal((await w.enregistrer('lea', GUERRIER())).statut, 200);
  const lignes = w.app.db.prepare('SELECT * FROM swn_catalogue_progression').all() as Record<string, unknown>[];
  assert.ok(lignes.length > 0);
  w.app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  const avant = w.nb();
  for (const r of [await w.enregistrer('lea', GUERRIER({ loisir: 'furtivite' })), await w.appel('lea', 'POST', '', {})]) {
    assert.deepEqual([r.statut, r.corps.code, r.corps.message], [400, 'progression_absente', ABSENTE], r.brut);
  }
  assert.deepEqual(w.nb(), avant);
  assert.deepEqual((await w.brouillon('lea')).choix, GUERRIER());
  assert.equal((await w.appel('roxane', 'POST', '', {})).corps.code, 'brouillon_absent');

  for (const l of lignes) {
    const c = Object.keys(l);
    w.app.db.prepare(`INSERT INTO swn_catalogue_progression (${c.join(',')}) VALUES (${c.map(() => '?').join(',')})`).run(...c.map((k) => l[k]));
  }
  assert.equal((await w.appel('lea', 'POST', '', {})).statut, 201);
});
