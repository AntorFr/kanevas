import assert from 'node:assert/strict';
import { test } from 'node:test';

// The map read from a package gives what the server gives (session table, offline map): the same answer to every reading, at both
// levels, refusals included. The world is the invented galaxy of `src/outils/swn/carte/exemples/`, laid in the tables.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { CARTE_EXEMPLE, MOTS_CACHES } = await import('../../outils/swn/carte/exemples/carte-exemple.js');
const { lecteurCarte } = await import('../../outils/swn/carte/lecteur.js');
const { lirePaquetCarte } = await import('../../outils/swn/carte/paquet.js');
const { chargerModule } = await import('../../wasm/charger.js');
const { ErreurService } = await import('../erreurs.js');
const { contenuPublic } = await import('../markdown.js');
const { poserActivation } = await import('../outils.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { lireGalaxie } = await import('./galaxies.js');
const { lireInterieur } = await import('./interieur.js');
const { lireBlocs, lireSysteme, rechercherSystemes } = await import('./lecture-carte.js');
const { paquetCarte } = await import('./paquet-carte.js');
const { lireSorties } = await import('./sorties.js');
const { calculerTrajet } = await import('./trajet.js');

import type { CoeurCarte } from '../../outils/swn/carte/coeur.js';

const coeur = await chargerModule<CoeurCarte>('coeur');
const X = CARTE_EXEMPLE.galaxies[0]!;

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  viderCacheBlocs();
  const un = <T>(sql: string, ...a: unknown[]) => db.prepare(sql).get(...a) as T;
  const cid = (u: string) => un<{ id: number }>('SELECT id FROM comptes WHERE username=?', u).id;
  const univers = un<{ id: number }>('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id;
  const g = un<{ id: number }>('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers).id;
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  db.prepare('UPDATE swn_galaxies SET titre = ?, graine = ?, densite_defaut = ?, version = ? WHERE id = ?').run(X.galaxie.titre, X.galaxie.graine, X.galaxie.densite_defaut, X.galaxie.version, g);
  const inserer = (table: string, ligne: Record<string, unknown>): number =>
    Number(db.prepare(`INSERT INTO ${table} (${Object.keys(ligne).join(', ')}) VALUES (${Object.keys(ligne).map(() => '?').join(', ')})`).run(...Object.values(ligne)).lastInsertRowid);
  // A sheet: what the GM alone reads is a section the players do not.
  const fiches = new Map(X.fiches.map((f) => {
    const id = inserer('fiches', { cle: `carte-${f.id}`, creee_via: 'ecran', univers_id: univers, type: 'lieu', titre: f.mj!.titre, charge: '{}', cree_le: 1, modifie_le: 1 });
    const texte = f.mj!.resume ?? '';
    inserer('sections', { cle: `carte-s-${f.id}`, fiche_id: id, titre: 'Description', contenu: texte, contenu_public: contenuPublic(texte), joueurs_lisent: f.joueur ? 1 : 0, ordre: 1, modifie_le: '2026-01-01T00:00:00Z' });
    return [f.id, id] as const;
  }));
  const fiche = (id: number | null) => (id === null ? null : fiches.get(id)!);
  const systemes = new Map(X.systemes.map(({ id, ...s }) => [id, inserer('swn_systemes', { galaxie_id: g, univers_id: univers, ...s })] as const));
  for (const { id: _id, depuis_id, vers_id, ...r } of X.routes) inserer('swn_routes', { galaxie_id: g, univers_id: univers, depuis_id: systemes.get(depuis_id), vers_id: systemes.get(vers_id), ...r });
  for (const { id: _id, contour, plages, ...z } of X.zones) inserer('swn_zones', { galaxie_id: g, univers_id: univers, contour: JSON.stringify(contour), plages: plages && JSON.stringify(plages), ...z });
  const astres = new Map<string, number>();
  for (const { systeme_id, parent_cle, aspect, fiche_id, ...a } of X.astres) {
    astres.set(`${systeme_id}/${a.cle}`, inserer('swn_astres', { systeme_id: systemes.get(systeme_id), parent_id: parent_cle === null ? null : astres.get(`${systeme_id}/${parent_cle}`), aspect: JSON.stringify(aspect), fiche_id: fiche(fiche_id), ...a }));
  }
  for (const { systeme_id, parametres, fiche_id, ...f } of X.formations) inserer('swn_formations', { systeme_id: systemes.get(systeme_id), parametres: JSON.stringify(parametres), fiche_id: fiche(fiche_id), ...f });
  for (const { systeme_id, sur, orbite, heure, autour_rang, autour_heure, aspect, fiche_id, reserve, ...e } of X.elements) {
    inserer('swn_elements', {
      systeme_id: systemes.get(systeme_id), astre_id: sur === null ? null : astres.get(`${systeme_id}/${sur}`), orbite: sur === null ? orbite : autour_rang, heure: sur === null ? heure : autour_heure,
      aspect: JSON.stringify(aspect), fiche_id: fiche(fiche_id), secret: reserve, ...e,
    });
  }
  for (const [type, parametres] of X.aspects) inserer('swn_aspects', { galaxie_id: g, type, parametres: JSON.stringify(parametres), version: 1 });
  const a = (u: string, modeJoueur = false) => ({ compteId: cid(u), modeJoueur });
  return { db, univers, g, a, systemes, fiches };
}

/** The answer of the server, or the word of its refusal. */
const essayer = <T>(fn: () => T): T | { refus: string; message?: string } => {
  try { return fn(); } catch (e) {
    if (!(e instanceof ErreurService)) throw e;
    return e.code === 'invalide' ? { refus: e.code, message: e.message } : { refus: e.code };
  }
};
const INTROUVABLE = { refus: 'introuvable' };
/** As it travels: what JSON drops is not a difference. */
const nu = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

test('le paquet porte la galaxie entière, telle que les tables la tiennent, et rien de plus', () => {
  const w = monde();
  const p = paquetCarte(w.db, w.a('antor'), w.univers);
  assert.deepEqual(lirePaquetCarte(nu(p)), nu(p));
  const [g] = p.galaxies;
  assert.equal(p.galaxies.length, 1);
  assert.deepEqual(Object.keys(g!).sort(), Object.keys(X).sort());
  assert.deepEqual(g!.systemes.map(({ id: _i, ...s }) => s), X.systemes.map(({ id: _i, ...s }) => s));
  assert.deepEqual(g!.zones.map(({ id: _i, ...z }) => z), X.zones.map(({ id: _i, ...z }) => z));
  assert.deepEqual(g!.astres.map(({ systeme_id: _s, fiche_id: _f, ...x }) => x), X.astres.map(({ systeme_id: _s, fiche_id: _f, ...x }) => x));
  assert.deepEqual(g!.elements.map(({ systeme_id: _s, fiche_id: _f, ...x }) => x), X.elements.map(({ systeme_id: _s, fiche_id: _f, ...x }) => x));
  assert.deepEqual(new Map(g!.fiches.map(({ id, ...f }) => [id, f])), new Map(X.fiches.map(({ id, ...f }) => [w.fiches.get(id)!, f])));
  assert.deepEqual([g!.aspects, g!.outil], [X.aspects, X.outil]);
  assert.equal(lirePaquetCarte({ format: 2, galaxies: [] }), null);
  assert.equal(lirePaquetCarte(undefined), null);
});

for (const niveau of ['mj', 'joueur'] as const) {
  test(`niveau ${niveau} : le lecteur du paquet répond comme le serveur, à chaque lecture et à chaque refus`, () => {
    const w = monde();
    const lecteur = lecteurCarte(coeur, nu(paquetCarte(w.db, w.a('antor'), w.univers).galaxies[0]) as never, niveau)!;
    // The GM's tablet shown to the players is the GM in Player mode; a real player reads the same.
    for (const acteur of niveau === 'mj' ? [w.a('antor')] : [w.a('antor', true), w.a('lea')]) {
      assert.deepEqual(nu(lecteur.galaxie()), nu(lireGalaxie(w.db, acteur, w.univers, w.g)));
      const [de, a] = [{ bx: -5, by: -4 }, { bx: 4, by: 4 }];
      const vue = lireBlocs(w.db, acteur, w.univers, w.g, de, a);
      assert.deepEqual(nu(lecteur.blocs(de, a)), nu(vue));
      assert.ok(vue.blocs.some((b) => b.generes.length > 0) && vue.systemes.length >= 6 && vue.systemes.some((s) => s.disparue));
      // A rectangle that cuts the galaxy: routes out of it, zones across its edge.
      assert.deepEqual(nu(lecteur.blocs({ bx: 0, by: 0 }, { bx: 0, by: 0 })), nu(lireBlocs(w.db, acteur, w.univers, w.g, { bx: 0, by: 0 }, { bx: 0, by: 0 })));
      assert.equal(lecteur.blocs({ bx: 0, by: 0 }, { bx: 12, by: 0 }), null);
      const places = [...X.systemes.map((s) => [s.q, s.r]), ...vue.blocs.flatMap((b) => b.generes.map(([q, r]) => [q, r])), [1, 1], [0.5, 0]] as [number, number][];
      for (const [q, r] of places) {
        const [ici, serveur] = [lecteur.interieur(q, r), essayer(() => lireInterieur(w.db, acteur, w.univers, w.g, q, r))];
        assert.deepEqual(nu(ici ?? INTROUVABLE), nu(serveur), `interior ${q},${r}`);
        assert.deepEqual(nu(lecteur.sorties(q, r) ?? INTROUVABLE), nu(essayer(() => lireSorties(w.db, acteur, w.univers, w.g, q, r))), `exits ${q},${r}`);
      }
      const cles = [...X.systemes.map((s) => s.cle), 'inconnue'];
      for (const cle of cles) assert.deepEqual(nu(lecteur.systeme(cle) ?? INTROUVABLE), nu(essayer(() => lireSysteme(w.db, acteur, w.univers, w.g, cle))), cle);
      for (const mot of ['', 'a', 'VÉ', 'an', 'nasse', 'le ', 'zzz']) assert.deepEqual(lecteur.rechercher(mot), rechercherSystemes(w.db, acteur, w.univers, w.g, mot), mot);
      for (const depart of cles) for (const arrivee of cles) for (const plus of [{}, { moteur: 1, routes: 'publiques' as const }]) {
        const d = { depart, arrivee, ...plus };
        assert.deepEqual(nu(lecteur.trajet(d)), nu(essayer(() => calculerTrajet(w.db, acteur, w.univers, w.g, d))), `${depart} → ${arrivee}`);
      }
      assert.deepEqual(lecteur.trajet({ depart: 'kestrel', arrivee: 'veyre', moteur: 9 }), essayer(() => calculerTrajet(w.db, acteur, w.univers, w.g, { depart: 'kestrel', arrivee: 'veyre', moteur: 9 })));
    }
  });
}

test('le ciel des joueurs n’est pas celui du MJ élagué : la zone secrète vide le sien, pas le leur', () => {
  const w = monde();
  const p = paquetCarte(w.db, w.a('antor'), w.univers).galaxies[0]!;
  const etoiles = (niveau: 'mj' | 'joueur') => new Set(lecteurCarte(coeur, p, niveau)!.blocs({ bx: -3, by: 0 }, { bx: -2, by: 2 })!.blocs.flatMap((b) => b.generes.map(([q, r]) => `${q},${r}`)));
  const [mj, joueur] = [etoiles('mj'), etoiles('joueur')];
  assert.ok([...joueur].some((h) => !mj.has(h)), 'the players see stars the GM does not');
});

test('au niveau joueur, aucune lecture ne porte un mot caché', () => {
  const lecteur = lecteurCarte(coeur, X, 'joueur')!;
  const tout = JSON.stringify([
    lecteur.galaxie(), lecteur.blocs({ bx: -5, by: -4 }, { bx: 4, by: 4 }), X.systemes.map((s) => [lecteur.systeme(s.cle), lecteur.interieur(s.q, s.r), lecteur.sorties(s.q, s.r)]), lecteur.rechercher('a'), lecteur.rechercher('na'),
  ]);
  assert.deepEqual(MOTS_CACHES.filter((m) => tout.includes(m)), []);
  assert.equal(/fiche_id|"secret"|"reserve"|peutEcrire|graine":"essai/.test(tout), false);
  const mj = JSON.stringify(X.systemes.map((s) => lecteurCarte(coeur, X, 'mj')!.interieur(s.q, s.r)));
  assert.ok(mj.includes('créancier') && mj.includes('Cache de La Mante'));
});

test('galaxie non visible, ou outil fermé aux joueurs : rien au niveau joueur, tout au niveau MJ', () => {
  for (const p of [{ ...X, galaxie: { ...X.galaxie, visible: 0 } }, { ...X, outil: { ...X.outil, ouvert_joueurs: false } }]) {
    assert.equal(lecteurCarte(coeur, p, 'joueur'), null);
    assert.ok(lecteurCarte(coeur, p, 'mj'));
  }
});

test('le paquet est au MJ : une joueuse, un MJ en mode joueur et un étranger ont la réponse d’une adresse inconnue ; outil éteint, aucune galaxie', () => {
  const w = monde();
  for (const acteur of [w.a('lea'), w.a('antor', true), { compteId: 999_999 }]) assert.deepEqual(essayer(() => paquetCarte(w.db, acteur, w.univers)), INTROUVABLE);
  poserActivation(w.db, w.a('antor').compteId, { niveau: 'univers', id: w.univers }, 'swn/galaxie', false);
  assert.deepEqual(paquetCarte(w.db, w.a('antor'), w.univers), { format: 1, galaxies: [] });
});
