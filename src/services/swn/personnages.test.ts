// Tests of the characters service (kanevas-personnages-socle-service; AD-personnages-5, socle-2 to 5 and 7, R-1 to R-14).
// Values and rights are written by hand from the table of docs/donnees.md « Rights of a character »: no expectation is computed by the code under test.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PROGRESSION_ESSAI } from '../../outils/swn/exemples/progression-essai.js';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../comptes.js');
const { ajouterMembre } = await import('../membres.js');
const { creerEtRattacherSysteme } = await import('../systemes.js');
const { creerUnivers } = await import('../univers.js');
const { ecrire } = await import('../historique.js');
const { lireJournalPersonnage } = await import('./journal-personnages.js');
const P = await import('./personnages.js');
type Db = ReturnType<typeof openDb>;
type Histoire = Parameters<typeof P.poserPersonnage>[3]['histoire'];

const e = (cle: string, nom: string, donnees: Record<string, any> = {}, plus: Record<string, any> = {}) => ({ cle, nom, donnees, ...plus });
const CATALOGUE = {
  version: 'essai-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('melee', 'Mêlée', { combat: true }), e('bagarre', 'Bagarre', { combat: true, mains_nues: true }),
      e('reparation', 'Réparation', { entretien: true }), e('discretion', 'Discrétion'), e('pilotage', 'Pilotage'),
      e('telepathie', 'Télépathie', { psychique: true }, { resume: 'Lire les esprits' }),
    ],
    origines: [e('nomade', 'Nomade', {
      code_competence_gratuite: 'discretion', codes_croissance: ['+1 ATTR', 'pilotage'], codes_apprentissage: ['reparation', 'pilotage'],
      codes_competences_rapides: ['discretion', 'pilotage', 'reparation'],
    })],
    classes: [
      e('guerrier', 'Guerrier', { code: 'guerrier', traits: [{ nom: 'Aguerri', resume: 'Tient bon' }] }),
      e('expert', 'Expert', { code: 'expert' }), e('psychique', 'Psychique', { code: 'psychique', traits: [{ nom: 'Esprit ouvert' }] }),
      e('aventurier', 'Aventurier', { code: 'aventurier' }), e('av_guerrier', 'Guerrier partiel', { code: 'guerrier_partiel' }),
      e('av_expert', 'Expert partiel', { code: 'expert_partiel' }),
    ],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 }, niveau_1: 'Un PV de plus par niveau' }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir', effets_calc: { degats_competence: 'distance' } }),
      e('sociable', 'Sociable', { type: 'non_combat' }), e('athlete', 'Athlète', { type: 'non_combat' }),
      e('vif', 'Vif', { type: 'combat', effets_calc: { initiative: 2 } }),
    ],
    disciplines: [e('telepathie', 'Télépathie', { effort_seuils: [1] })],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Lecture de surface', { discipline: 'telepathie', niveau: 1 }),
    ],
    equipement: [
      e('pistolet', 'Pistolet', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'tir', enc: 1, charges: 10 }),
      e('epee', 'Épée', { categorie: 'arme_melee', degats: '1d8', attribut: 'FOR/DEX', competence: 'melee', enc: 1 }),
      e('grenade', 'Grenade', { categorie: 'arme_lourde', degats: '2d6', degats_fixes: true, sans_jet: true, enc: '1#' }),
      e('armure', 'Armure', { categorie: 'armure', ca: 14, enc: 2 }), e('bouclier', 'Bouclier', { categorie: 'armure', bouclier: true, ca: 12, enc: 1 }),
      e('sac', 'Sac', { categorie: 'divers', enc: 1 }),
    ],
    especes: [e('humain', 'Humaine', {}, { description: 'Sans effet' })],
  },
}
const HIST_1: Histoire = {
  classe: 'guerrier',
  identite: { nom: 'Aldara' },
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
    espece: 'humain', historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'robuste' }, { id: 'tireur', competence_bonus: 'tir', source: 'guerrier' }],
    loisir: 'tir', de_pv: 4, pv: 7,
  },
  equipement: [{ ligne: 1, id: 'pistolet' }, { ligne: 2, id: 'epee' }, { ligne: 3, id: 'armure' }, { ligne: 4, id: 'bouclier' }, { ligne: 5, id: 'grenade', qte: 3 }],
  xp: 1, credits: 10,
}

const A = (compteId: number, modeJoueur = false) => ({ compteId, modeJoueur });
const err = (fn: () => unknown) => {
  try { fn(); } catch (x: any) { return x as { code: string; message: string; detail?: string; champ?: string }; }
  return assert.fail('aucune erreur levée');
};
const nb = (db: Db, t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as any).n as number;

/** antor MJ of u1, lea player of u1 (linked), bob player of u1 (other), carl MJ of u2 (other universe), dan member of nothing. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const lea = assurerCompte(db, 'lea').id;
  const bob = assurerCompte(db, 'bob').id;
  const carl = assurerCompte(db, 'carl').id;
  const dan = assurerCompte(db, 'dan').id;
  const u1 = creerUnivers(db, antor, { nom: 'Essai un' }).id;
  ajouterMembre(db, antor, u1, 'lea', 'joueur');
  ajouterMembre(db, antor, u1, 'bob', 'joueur');
  const u2 = creerUnivers(db, carl, { nom: 'Essai deux' }).id;
  const semer = (mj: number, u: number) => {
    const sys = creerEtRattacherSysteme(db, mj, u, { nom: `Sys ${u}` }).id;
    for (const [nature, liste] of Object.entries(CATALOGUE.natures)) {
      for (const x of liste as any[]) {
        db.prepare(`INSERT INTO swn_catalogue_${nature} (proprietaire, systeme_id, cle, nom, resume, donnees, version_catalogue) VALUES ('systeme', ?, ?, ?, ?, ?, '1')`)
          .run(sys, x.cle, x.nom, x.resume ?? null, JSON.stringify({ ...x.donnees }));
      }
    }
    return sys;
  };
  const sys = semer(antor, u1);
  semer(carl, u2);
  return { db, antor, lea, bob, carl, dan, u1, u2, sys };
}
const poser = (m: ReturnType<typeof monde>, compteId: number | null, extra: Record<string, unknown> = {}) =>
  P.poserPersonnage(m.db, A(m.antor), m.u1, { nom: 'Aldara', histoire: HIST_1, xp: 1, credits: 10, compteId, ...extra });

// ---- la matrice de peut (AD-personnages-socle-4) ----
const TOUS = ['lire', 'jouer', 'equiper', 'monter', 'modifier_creation', 'identite', 'supprimer', 'creer', 'xp', 'lier', 'libre', 'relancer', 'importer'];
const DU_JOUEUR = ['lire', 'jouer', 'equiper', 'monter', 'modifier_creation', 'identite', 'supprimer', 'creer'];

describe('table des réponses', () => {
  test('les treize gestes, dans cet ordre', () => assert.deepEqual([...P.GESTES], TOUS));
  test('reponse(faits, geste) : chaque case, écrite à la main', () => {
    const cas: [string, { role: 'mj' | 'joueur' | null; modeJoueur: boolean; lie: boolean }, string[]][] = [
      ['joueur lié', { role: 'joueur', modeJoueur: false, lie: true }, DU_JOUEUR],
      ['joueur non lié', { role: 'joueur', modeJoueur: false, lie: false }, []],
      ['MJ', { role: 'mj', modeJoueur: false, lie: false }, TOUS],
      ['MJ lié', { role: 'mj', modeJoueur: false, lie: true }, TOUS],
      ['MJ en mode joueur lié', { role: 'mj', modeJoueur: true, lie: true }, DU_JOUEUR],
      ['MJ en mode joueur non lié', { role: 'mj', modeJoueur: true, lie: false }, []],
      ['sans rôle', { role: null, modeJoueur: false, lie: false }, []],
      ['sans rôle mais « lié » (ancien membre)', { role: null, modeJoueur: false, lie: true }, []],
    ];
    for (const [nom, faits, permis] of cas) {
      for (const g of TOUS) assert.equal(P.reponse(faits as any, g as any), permis.includes(g), `${nom} × ${g}`);
    }
  });
});

describe('peut : la matrice entière sur de vraies lignes de membres', () => {
  const m = monde();
  // profil → [acteur, compte du personnage « lié »] ; la case « sans joueur » est toujours compteId null
  const profils: [string, ReturnType<typeof A>, number, string[]][] = [
    ['joueur lié', A(m.lea), m.lea, DU_JOUEUR],
    ['MJ', A(m.antor), m.lea, TOUS],
    ['MJ en mode joueur lié', A(m.antor, true), m.antor, DU_JOUEUR],
    ['MJ en mode joueur non lié', A(m.antor, true), m.lea, []],
    ['autre membre', A(m.bob), m.lea, []],
    ['membre d’un autre univers', A(m.carl), m.lea, []],
    ['non-membre', A(m.dan), m.lea, []],
  ];
  for (const [nom, acteur, lieA, permis] of profils) {
    test(`${nom} × personnage lié`, () => {
      for (const g of TOUS) assert.equal(P.peut(m.db, acteur, { universId: m.u1, compteId: lieA }, g as any), permis.includes(g), `${nom} lié × ${g}`);
    });
    test(`${nom} × personnage sans joueur`, () => {
      const permisSans = nom === 'MJ' ? TOUS : [];
      for (const g of TOUS) assert.equal(P.peut(m.db, acteur, { universId: m.u1, compteId: null }, g as any), permisSans.includes(g), `${nom} sans joueur × ${g}`);
    });
  }
  test('un compte lié qui n’est plus membre de l’univers n’a rien', () => {
    for (const g of TOUS) assert.equal(P.peut(m.db, A(m.dan), { universId: m.u1, compteId: m.dan }, g as any), false, g);
  });
  test('le rôle est relu à chaque appel : un joueur promu MJ répond comme le MJ', () => {
    const ref = { universId: m.u1, compteId: m.lea };
    assert.equal(P.peut(m.db, A(m.bob), ref, 'xp'), false);
    m.db.prepare("UPDATE membres SET role = 'mj' WHERE univers_id = ? AND compte_id = ?").run(m.u1, m.bob);
    assert.equal(P.peut(m.db, A(m.bob), ref, 'xp'), true);
  });
});

// ---- la source : un seul fichier lit swn_personnages* (AD-personnages-5, socle-5) ----
describe('test de source', () => {
  const racine = fileURLToPath(new URL('../../', import.meta.url));
  const fichiers: string[] = [];
  (function parcourir(d: string) {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) { if (n !== 'e2e' && n !== 'node_modules') parcourir(p); } else if (/\.ts$/.test(n) && !/\.test\.ts$/.test(n)) fichiers.push(p);
    }
  })(racine);
  const lit = (p: string) => readFileSync(p, 'utf8');
  test('seul services/swn/personnages.ts nomme swn_personnages (hors retraits du catalogue)', () => {
    const hors = fichiers.filter((p) => /swn_personnages(?!_retraits)/.test(lit(p)) && !p.endsWith('services/swn/personnages.ts')).map((p) => p.slice(racine.length));
    assert.deepEqual(hors, []);
  });
  test('personnages.ts nomme bien la table (la garde ne scanne pas dans le vide)', () => {
    assert.ok(fichiers.some((p) => p.endsWith('services/swn/personnages.ts') && /swn_personnages/.test(lit(p))));
  });
  test('aucun autre fichier ne teste le compte lié d’un personnage', () => {
    const hors = fichiers.filter((p) => /compte_id\s*===?\s*acteur|personnage\.compteId\s*===?/.test(lit(p)) && !p.endsWith('services/swn/personnages.ts')).map((p) => p.slice(racine.length));
    assert.deepEqual(hors, []);
  });
});

// ---- poserPersonnage ----
describe('poserPersonnage', () => {
  test('MJ : pose, calcule resultat et les deux versions, une ligne de journal « creer »', () => {
    const m = monde();
    const r = poser(m, m.lea);
    assert.equal(r.cle, 'aldara');
    const { personnages } = P.listerPersonnages(m.db, A(m.antor), m.u1);
    assert.deepEqual(personnages.map((p) => [p.nom, p.niveau, p.classe, p.joueur, p.perime, p.portrait]), [['Aldara', 1, 'Guerrier', { nom: 'lea' }, false, null]]);
    const j = lireJournalPersonnage(m.db, A(m.antor), m.u1, r.id);
    assert.equal(j.length, 1);
    assert.equal(j[0]!.geste, 'creer');
    assert.deepEqual(j[0]!.auteur, { nom: 'antor' });
  });
  test('la clé se tire du nom, un doublon est suffixé, une clé donnée déjà prise est un conflit', () => {
    const m = monde();
    assert.equal(poser(m, null).cle, 'aldara');
    assert.notEqual(poser(m, null).cle, 'aldara');
    assert.equal(err(() => poser(m, null, { cle: 'aldara' })).code, 'conflit');
  });
  test('un joueur (même lié) et un non-membre ne posent rien : refuse / introuvable, zéro ligne', () => {
    const m = monde();
    assert.equal(err(() => P.poserPersonnage(m.db, A(m.lea), m.u1, { nom: 'X', histoire: HIST_1, compteId: m.lea })).code, 'refuse');
    assert.equal(err(() => P.poserPersonnage(m.db, A(m.dan), m.u1, { nom: 'X', histoire: HIST_1 })).code, 'introuvable');
    assert.equal(err(() => P.poserPersonnage(m.db, A(m.antor, true), m.u1, { nom: 'X', histoire: HIST_1 })).code, 'refuse', 'MJ en mode joueur');
    assert.equal(nb(m.db, 'swn_personnages'), 0);
    assert.equal(nb(m.db, 'historique WHERE personnage_id IS NOT NULL'), 0);
  });
  test('entrées fausses : refusées, rien d’écrit (nom vide, compte hors univers, xp négatif, histoire sans classe, classe inconnue)', () => {
    const m = monde();
    const essais: [Record<string, unknown>, string][] = [
      [{ nom: '   ' }, 'nom'], [{ nom: 'x'.repeat(121) }, 'nom'], [{ compteId: m.dan }, 'compteId'], [{ xp: -1 }, 'xp'], [{ xp: 1.5 }, 'xp'],
      [{ credits: -5 }, 'credits'], [{ histoire: { ...HIST_1, classe: undefined } }, 'histoire'], [{ histoire: { ...HIST_1, classe: 'inconnue' } }, 'histoire'],
      [{ cle: 'A B' }, 'cle'],
    ];
    for (const [extra, champ] of essais) {
      const x = err(() => P.poserPersonnage(m.db, A(m.antor), m.u1, { nom: 'Aldara', histoire: HIST_1, ...extra } as any));
      assert.ok(['invalide'].includes(x.code), `${JSON.stringify(extra).slice(0, 40)} → ${x.code}`);
      assert.equal(x.champ, champ);
    }
    assert.equal(nb(m.db, 'swn_personnages'), 0);
    assert.equal(nb(m.db, 'historique WHERE personnage_id IS NOT NULL'), 0);
  });
  test('un id d’autre univers : le MJ d’un autre univers ne pose pas ici', () => {
    const m = monde();
    assert.equal(err(() => P.poserPersonnage(m.db, A(m.carl), m.u1, { nom: 'X', histoire: HIST_1 })).code, 'introuvable');
  });
});

// ---- lectures ----
describe('lectures : introuvable, liste, vue', () => {
  test('inconnu, d’un autre univers, caché, non-membre : exactement la même erreur', () => {
    const m = monde();
    const p = poser(m, m.lea);
    const q = P.poserPersonnage(m.db, A(m.carl), m.u2, { nom: 'Autre', histoire: HIST_1 }) ;
    void q;
    const lire = (a: ReturnType<typeof A>, u: number, id: number) => err(() => P.lirePersonnage(m.db, a, u, id));
    const ref = lire(A(m.bob), m.u1, p.id);
    assert.equal(ref.code, 'introuvable');
    for (const x of [lire(A(m.antor), m.u1, 9999), lire(A(m.antor), m.u1, -1), lire(A(m.antor), m.u1, Number.NaN), lire(A(m.dan), m.u1, p.id),
      lire(A(m.carl), m.u1, p.id), lire(A(m.antor), m.u2, p.id), lire(A(m.antor, true), m.u1, p.id)]) {
      assert.deepEqual({ code: x.code, message: x.message, detail: x.detail, champ: x.champ }, { code: ref.code, message: ref.message, detail: ref.detail, champ: ref.champ });
    }
  });
  test('la liste d’un joueur ne contient que les siens, sans compte du reste ; le MJ voit tout, « sans joueur » nul', () => {
    const m = monde();
    poser(m, m.lea, { nom: 'Zed' });
    poser(m, m.bob, { nom: 'Bea' });
    poser(m, null, { nom: 'Orphelin' });
    const noms = (a: ReturnType<typeof A>) => P.listerPersonnages(m.db, a, m.u1).personnages.map((p) => p.nom);
    assert.deepEqual(noms(A(m.lea)), ['Zed']);
    assert.deepEqual(noms(A(m.bob)), ['Bea']);
    assert.deepEqual(noms(A(m.antor)), ['Bea', 'Orphelin', 'Zed']);
    assert.deepEqual(noms(A(m.antor, true)), [], 'MJ en mode joueur non lié');
    const res = P.listerPersonnages(m.db, A(m.lea), m.u1);
    assert.deepEqual(Object.keys(res), ['personnages', 'brouillon'], 'aucun total');
    assert.deepEqual(P.listerPersonnages(m.db, A(m.antor), m.u1).personnages.map((p) => p.joueur), [{ nom: 'bob' }, null, { nom: 'lea' }]);
    assert.equal(err(() => P.listerPersonnages(m.db, A(m.dan), m.u1)).code, 'introuvable');
    assert.equal(err(() => P.listerPersonnages(m.db, A(m.carl), m.u1)).code, 'introuvable');
  });
  test('la vue : fiche calculée, droits du lié, du MJ, du MJ en mode joueur', () => {
    const m = monde();
    const p = poser(m, m.lea);
    const v = P.lirePersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal(v.nom, 'Aldara');
    assert.equal((v.fiche as any).pv.max, 7);
    assert.equal((v.fiche as any).ca, 15);
    assert.equal(v.xp, 1); assert.equal(v.credits, 10); assert.equal(v.libre, false); assert.equal(v.perime, false);
    assert.equal(v.ficheDeLaBase, null); assert.equal(v.portrait, null);
    assert.deepEqual(v.joueur, { nom: 'lea' });
    assert.deepEqual(v.droits, { jouer: true, equiper: true, monter: true, modifier_creation: true, identite: true, supprimer: true, xp: false, lier: false, libre: false, relancer: false });
    const mj = P.lirePersonnage(m.db, A(m.antor), m.u1, p.id).droits;
    assert.ok(Object.values(mj).every((x) => x === true));
    assert.equal(err(() => P.lirePersonnage(m.db, A(m.antor, true), m.u1, p.id)).code, 'introuvable');
    const propre = poser(m, m.antor);
    const enJeu = P.lirePersonnage(m.db, A(m.antor, true), m.u1, propre.id).droits;
    assert.deepEqual(enJeu, { jouer: true, equiper: true, monter: true, modifier_creation: true, identite: true, supprimer: true, xp: false, lier: false, libre: false, relancer: false });
  });
  test('la vue recalcule à chaque lecture : un resultat périmé n’y paraît pas, la liste le lit', () => {
    const m = monde();
    const p = poser(m, m.lea);
    m.db.prepare("UPDATE swn_personnages SET resultat = ? WHERE id = ?").run(JSON.stringify({ fiche: { identite: { nom: 'Fantôme' }, niveau: 9, classe: { nom: 'Faux' }, pv: { max: 999 } } }), p.id);
    const v = P.lirePersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal(v.nom, 'Aldara');
    assert.equal((v.fiche as any).pv.max, 7);
    assert.equal(P.listerPersonnages(m.db, A(m.lea), m.u1).personnages[0]!.nom, 'Fantôme', 'la liste lit le cache');
    // le catalogue change : la vue suit, perime est vrai
    m.db.prepare("UPDATE swn_catalogue_classes SET version_catalogue = '2' WHERE cle = 'guerrier'").run();
    m.db.prepare("INSERT INTO outils_systeme (systeme_id, outil, version_catalogue) VALUES (?, 'swn/personnages', 5) ON CONFLICT DO UPDATE SET version_catalogue = 5").run(m.sys);
    assert.equal(P.lirePersonnage(m.db, A(m.lea), m.u1, p.id).perime, true);
    assert.equal(P.listerPersonnages(m.db, A(m.lea), m.u1).personnages[0]!.perime, true);
  });
  test('la vue d’un personnage dont le catalogue a perdu une entrée nomme l’erreur au lieu d’un défaut silencieux', () => {
    const m = monde();
    const p = poser(m, m.lea);
    m.db.prepare("DELETE FROM swn_catalogue_talents WHERE cle = 'robuste'").run();
    const v = P.lirePersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.ok(v.erreurs.length > 0 && v.erreurs.some((x) => /robuste/i.test(x)), JSON.stringify(v.erreurs));
  });
});

// ---- catalogue ----
describe('catalogueDe', () => {
  test('rend {version, natures} avec les neuf natures ; un non-membre : introuvable', () => {
    const m = monde();
    const c = P.catalogueDe(m.db, A(m.lea), m.u1);
    assert.deepEqual(Object.keys(c.natures).sort(), ['classes', 'competences', 'disciplines', 'equipement', 'especes', 'origines', 'progression', 'talents', 'techniques']);
    assert.equal(c.natures.especes!.length, 1);
    assert.equal(c.natures.classes!.length, 6);
    assert.equal(typeof c.version, 'string');
    assert.equal(err(() => P.catalogueDe(m.db, A(m.dan), m.u1)).code, 'introuvable');
    assert.equal(err(() => P.catalogueDe(m.db, A(m.carl), m.u1)).code, 'introuvable');
  });
  test('le niveau univers remplace celui du système, sans effet d’espèce (B-185)', () => {
    const m = monde();
    m.db.prepare(`INSERT INTO swn_catalogue_classes (proprietaire, univers_id, cle, nom, donnees, version_catalogue) VALUES ('univers', ?, 'guerrier', 'Soldat', '{"code":"guerrier"}', '1')`).run(m.u1);
    const c = P.catalogueDe(m.db, A(m.lea), m.u1);
    assert.equal(c.natures.classes!.find((x) => x.cle === 'guerrier')!.nom, 'Soldat');
    assert.equal(c.natures.classes!.length, 6);
    assert.deepEqual(c.natures.especes![0]!.donnees, {});
  });
  test('un élément masqué ne sort que pour le MJ hors mode joueur, et reste dans le calcul (V-3)', () => {
    const m = monde();
    m.db.prepare(`INSERT INTO swn_catalogue_classes (proprietaire, univers_id, cle, nom, description, donnees, masque, version_catalogue) VALUES ('univers', ?, 'secrete', 'Classe secrète', 'Texte du MJ', '{"code":"guerrier"}', 1, '1')`).run(m.u1);
    const cles = (acteur: ReturnType<typeof A>) => P.catalogueDe(m.db, acteur, m.u1).natures.classes!.map((x) => x.cle);
    assert.ok(!cles(A(m.lea)).includes('secrete'));
    assert.ok(!cles(A(m.bob)).includes('secrete'));
    assert.ok(!cles(A(m.antor, true)).includes('secrete'));
    assert.ok(!JSON.stringify(P.catalogueDe(m.db, A(m.lea), m.u1)).includes('Texte du MJ'));
    assert.ok(cles(A(m.antor)).includes('secrete'));
    // the calculation keeps it: a character of that class is still computed
    const p = poser(m, m.lea);
    m.db.prepare(`UPDATE swn_personnages SET histoire = json_set(histoire, '$.classe', 'secrete') WHERE id = ?`).run(p.id);
    const v = P.lirePersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal((v.fiche as any).classe.nom, 'Classe secrète');
  });
  test('le même objet nourrit le calcul : la vue suit le niveau univers', () => {
    const m = monde();
    const p = poser(m, m.lea);
    m.db.prepare(`INSERT INTO swn_catalogue_classes (proprietaire, univers_id, cle, nom, donnees, version_catalogue) VALUES ('univers', ?, 'guerrier', 'Soldat', '{"code":"guerrier"}', '1')`).run(m.u1);
    assert.equal((P.lirePersonnage(m.db, A(m.lea), m.u1, p.id).fiche as any).classe.nom, 'Soldat');
  });
});

// ---- journal (AD-personnages-socle-7) ----
describe('lireJournalPersonnage', () => {
  const jeu = (m: ReturnType<typeof monde>, id: number, n: number) => {
    for (let i = 0; i < n; i++) ecrire(m.db, m.antor, () => m.db.prepare('UPDATE swn_personnages SET etat_jeu = ? WHERE id = ?').run(JSON.stringify({ pv: i }), id), 'jeu');
  };
  test('la ligne de création : geste creer, auteur nommé, rien de plus', () => {
    const m = monde();
    const p = poser(m, m.lea);
    const j = lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal(j.length, 1);
    assert.deepEqual([j[0]!.geste, j[0]!.auteur], ['creer', { nom: 'antor' }]);
  });
  test('100 par page, du plus récent, curseur avant = id de la dernière ligne lue ; 101e et suivantes sur la page 2', () => {
    const m = monde();
    const p = poser(m, m.lea);
    jeu(m, p.id, 129);                       // 1 création + 129 écritures = 130 lignes
    const p1 = lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal(p1.length, 100);
    assert.ok(p1.every((l, i) => i === 0 || l.id < p1[i - 1]!.id), 'décroissant');
    assert.equal(p1[0]!.geste, 'jeu');
    const p2 = lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id, { avant: p1[99]!.id });
    assert.equal(p2.length, 30);
    assert.equal(p2[29]!.geste, 'creer');
    assert.equal(new Set([...p1, ...p2].map((l) => l.id)).size, 130);
    assert.deepEqual(lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id, { avant: p2[29]!.id }), []);
  });
  test('juste 100 lignes : une page pleine, la suivante vide', () => {
    const m = monde();
    const p = poser(m, m.lea);
    jeu(m, p.id, 99);
    const p1 = lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id);
    assert.equal(p1.length, 100);
    assert.deepEqual(lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id, { avant: p1[99]!.id }), []);
  });
  test('curseur faux : invalide ; personnage d’un autre : introuvable identique', () => {
    const m = monde();
    const p = poser(m, m.lea);
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id, { avant: 0 })).code, 'invalide');
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id, { avant: 1.5 })).code, 'invalide');
    const a = err(() => lireJournalPersonnage(m.db, A(m.bob), m.u1, p.id));
    const b = err(() => lireJournalPersonnage(m.db, A(m.bob), m.u1, 9999));
    assert.deepEqual([a.code, a.message], ['introuvable', b.message === a.message ? a.message : 'différent']);
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.dan), m.u1, p.id)).code, 'introuvable');
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.antor, true), m.u1, p.id)).code, 'introuvable');
  });
  test('un ancien joueur du lien est refusé ; un nouveau lit les lignes d’avant lui', () => {
    const m = monde();
    const p = poser(m, m.lea);
    jeu(m, p.id, 2);
    assert.equal(lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id).length, 3);
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.bob), m.u1, p.id)).code, 'introuvable');
    ecrire(m.db, m.antor, () => m.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(m.bob, p.id), 'joueur');
    assert.equal(err(() => lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id)).code, 'introuvable', 'ancien joueur');
    const j = lireJournalPersonnage(m.db, A(m.bob), m.u1, p.id);
    assert.equal(j.length, 4);
    assert.deepEqual(j.map((l) => l.geste), ['joueur', 'jeu', 'jeu', 'creer']);
  });
  test('la ligne d’un autre personnage ne paraît pas', () => {
    const m = monde();
    const p = poser(m, m.lea);
    const q = poser(m, m.lea, { nom: 'Autre' });
    jeu(m, q.id, 3);
    assert.equal(lireJournalPersonnage(m.db, A(m.lea), m.u1, p.id).length, 1);
  });
});
