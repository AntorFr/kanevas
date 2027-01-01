import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Review of kanevas-personnages-equiper-route, written from the exit criterion: the equipment actions of
// POST …/personnages/:pid/actions on the seed (Marta Venn: 10 credits, linked to Léa, lines 1 to 5; Orlan Pike: no player;
// Mira is the GM; Roxane a player with no link). Expected values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { poserPersonnage } = await import('../../services/swn/personnages.js');
const { appliquerCatalogue } = await import('../../services/catalogues.js');
const { purgerHistorique } = await import('../../services/historique.js');

const INCONNU = "Ce choix n'existe pas dans le catalogue.";
const EXEMPLE = () => JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const cid = (u: string) => one('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const U = `/api/univers/${E}`;
  const B = `${U}/outils/swn/personnages`;
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one("SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const ligne = (pid: number) => one('SELECT histoire, credits, etat_jeu, version, version_jeu FROM swn_personnages WHERE id = ?', pid);
  const inventaire = (pid: number) => (JSON.parse(ligne(pid).histoire).equipement ?? []) as any[];
  const post = (u: string, pid: number, payload: unknown, q = '') =>
    app.inject({ method: 'POST', url: `${B}/${pid}/actions${q}`, headers: cookie(u), payload: payload as any });
  const agir = (u: string, pid: number, action: unknown, q = '') => post(u, pid, { action, version: ligne(pid).version }, q);
  const get = async (u: string, url: string) => {
    const r = await app.inject({ method: 'GET', url, headers: cookie(u) });
    assert.equal(r.statusCode, 200, `${url} : ${r.body}`);
    return r.json() as any;
  };
  const journal = async (pid: number) => (await get('mira', `${B}/${pid}/journal`)).lignes as any[];
  /** Accepted: 200, the view of the character after the write, `version + 1`, one journal line named by the action. */
  const ok = async (u: string, pid: number, action: { geste: string; [k: string]: unknown }) => {
    const avant = ligne(pid);
    const n = (await journal(pid)).length;
    const r = await agir(u, pid, action);
    assert.equal(r.statusCode, 200, `${JSON.stringify(action)} : ${r.body}`);
    const vue = r.json() as any;
    assert.equal(vue.version, avant.version + 1, JSON.stringify(action));
    assert.equal(ligne(pid).version, avant.version + 1);
    assert.equal(ligne(pid).version_jeu, avant.version_jeu, 'version_jeu');
    assert.equal(ligne(pid).etat_jeu, avant.etat_jeu, 'etat_jeu');
    assert.equal(vue.credits, ligne(pid).credits);
    const lignes = await journal(pid);
    assert.equal(lignes.length, n + 1, `one journal line for ${action.geste}`);
    assert.equal(lignes[0].geste, action.geste);
    return vue;
  };
  /** Nothing written: row and journal as before. */
  const intact = async <T>(pid: number, f: () => Promise<T>) => {
    const avant = ligne(pid);
    const n = (await journal(pid)).length;
    const r = await f();
    assert.deepEqual(ligne(pid), avant);
    assert.equal((await journal(pid)).length, n);
    return r;
  };
  const refus = (u: string, pid: number, action: unknown, message: string, q = '') => intact(pid, async () => {
    const r = await agir(u, pid, action, q);
    assert.equal(r.statusCode, 400, `${JSON.stringify(action)} : ${r.body}`);
    assert.equal(r.json().message, message, r.body);
    return r;
  });
  const importer = (modifier: (c: any) => void) => {
    const c = EXEMPLE();
    modifier(c);
    appliquerCatalogue(app.db, { compteId: cid('antor') }, { niveau: 'univers', id: E }, 'swn/personnages', c);
  };
  const masquer = (cle: string) =>
    assert.equal(app.db.prepare('UPDATE swn_catalogue_equipement SET masque = 1 WHERE univers_id = ? AND cle = ?').run(E, cle).changes, 1);
  return { app, cid, E, U, B, marta, orlan, cookie, ligne, inventaire, post, agir, get, journal, ok, intact, refus, importer, masquer };
}

const acheter = (id: string) => ({ geste: 'ajouter_objet', id, payer: true });
const offrir = (id: string) => ({ geste: 'ajouter_objet', id, payer: false });
const GESTES = [
  offrir('besace'), acheter('lame-d-essai'), { geste: 'retirer_ligne', ligne: 1 }, { geste: 'changer_quantite', ligne: 5, qte: 6 },
  { geste: 'renommer_objet', ligne: 1, nom: 'X' }, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' },
  { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' }, { geste: 'changer_credits', credits: 999 },
];

test('achat : 350 posés par Mira, la carabine débitée par Léa, le second achat refusé, l’ajout gratuit ne débite rien', async () => {
  const w = await monde();
  assert.equal((await w.ok('mira', w.marta, { geste: 'changer_credits', credits: 350 })).credits, 350);
  const achat = await w.ok('lea', w.marta, acheter('carabine-d-essai'));
  assert.equal(achat.credits, 50);
  assert.equal(achat.fiche.equipement.length, 6);
  const l = achat.fiche.equipement[5];
  assert.deepEqual(
    [l.ligne, l.cle, l.nom, l.nom_fiche, l.nom_catalogue, l.qte, l.etat, l.raison_etat, l.sans_mod, l.inconnu],
    [6, 'carabine-d-essai', "Carabine d'essai", null, "Carabine d'essai", 1, 'range', 'rangé : plus de place prête (6 / 7)', false, false]);
  const r = await w.refus('lea', w.marta, acheter('carabine-d-essai'), 'Il vous manque 250 crédits.');
  assert.equal(r.json().code, 'action_refusee');
  assert.equal(r.json().detail, 'credits_insuffisants');
  const don = await w.ok('lea', w.marta, offrir('carabine-d-essai'));
  assert.equal(don.credits, 50);
  assert.deepEqual(w.inventaire(w.marta).map((x) => x.ligne), [1, 2, 3, 4, 5, 6, 7]);
});

test('quantité, nom, mod, retrait : écrits, dits au journal et en E-24 avec les mêmes mots, puis le geste seul une fois purgés', async () => {
  const w = await monde();
  await w.ok('mira', w.marta, { geste: 'changer_credits', credits: 350 });
  await w.ok('lea', w.marta, acheter('carabine-d-essai'));
  await w.ok('lea', w.marta, { geste: 'changer_quantite', ligne: 5, qte: 6 });
  await w.ok('lea', w.marta, { geste: 'renommer_objet', ligne: 1, nom: 'Vieux compagnon' });
  await w.ok('lea', w.marta, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' });
  assert.deepEqual(w.inventaire(w.marta)[0].mods, ['visee-d-essai']);
  await w.ok('lea', w.marta, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' });
  assert.equal(w.inventaire(w.marta)[0].mods, undefined);
  await w.ok('lea', w.marta, offrir('besace'));
  // the removed line has a state of play: `etat_jeu` keeps it (checked by `ok`)
  const jeu = await w.app.inject({
    method: 'PUT', url: `${w.B}/${w.marta}/jeu`, headers: w.cookie('lea'),
    payload: { version_jeu: w.ligne(w.marta).version_jeu, etat_jeu: { lignes: { 4: { etat: 'bord' } } } },
  });
  assert.equal(jeu.statusCode, 200, jeu.body);
  await w.ok('lea', w.marta, { geste: 'retirer_ligne', ligne: 4 });
  await w.ok('mira', w.marta, { geste: 'changer_credits', credits: 7 });

  assert.deepEqual(w.inventaire(w.marta).map((x) => [x.ligne, x.id, x.qte ?? 1, x.nom ?? null]), [
    [1, 'pistolet-d-essai', 1, 'Vieux compagnon'], [2, 'lame-d-essai', 1, null], [3, 'cuirasse-d-essai', 1, null],
    [5, 'grenade-d-essai', 6, null], [6, 'carabine-d-essai', 1, null], [7, 'besace', 1, null],
  ]);

  const MOTS: [string, string, string][] = [
    ['changer_credits', 'Crédits : 50 → 7', 'Crédits changés'],
    ['retirer_ligne', "Objet retiré : Targe d'essai", 'Objet retiré'],
    ['ajouter_objet', 'Objet ajouté : Besace', 'Objet ajouté'],
    ['retirer_mod', "Mod retiré : Visée d'essai sur Vieux compagnon", 'Mod retiré'],
    ['ajouter_mod', "Mod installé : Visée d'essai sur Vieux compagnon", 'Mod installé'],
    ['renommer_objet', "Objet renommé : Pistolet d'essai → Vieux compagnon", 'Objet renommé'],
    ['changer_quantite', "Quantité : Grenade d'essai 3 → 6", 'Quantité changée'],
    ['ajouter_objet', "Objet acheté : Carabine d'essai (−300 cr)", 'Objet ajouté'],
    ['changer_credits', 'Crédits : 10 → 350', 'Crédits changés'],
  ];
  const lire = async () => (await w.journal(w.marta)).filter((l) => l.geste !== 'jeu').slice(0, MOTS.length);
  const detail = async (id: number) => (await w.get('mira', `${w.U}/historique/${id}`)).resume;

  const lignes = await lire();
  assert.deepEqual(lignes.map((l) => [l.geste, l.resume]), MOTS.map(([g, mots]) => [g, mots]));
  for (const l of lignes) assert.equal(await detail(l.id), l.resume, `E-24, ${l.geste}`);

  assert.ok(purgerHistorique(w.app.db, new Date(Date.now() + 31 * 86_400_000)).videes > 0);
  const purgees = await lire();
  assert.deepEqual(purgees.map((l) => [l.geste, l.resume]), MOTS.map(([g, , seul]) => [g, seul]));
  for (const l of purgees) {
    assert.equal(l.valeurAvant, undefined);
    assert.equal(await detail(l.id), l.resume, `E-24 purgé, ${l.geste}`);
  }
});

test('Mira équipe Orlan, « sans joueur »', async () => {
  const w = await monde();
  await w.ok('mira', w.orlan, { geste: 'changer_credits', credits: 300 });
  const vue = await w.ok('mira', w.orlan, acheter('carabine-d-essai'));
  assert.equal(vue.joueur, null);
  assert.equal(vue.credits, 0);
  assert.equal(vue.fiche.equipement.at(-1).cle, 'carabine-d-essai');
});

test('Roxane, un non-membre et Mira en mode joueur sur Orlan : 404 à chacun des gestes, rien d’écrit', async () => {
  const w = await monde();
  w.app.db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('etranger', 'x')").run();
  for (const [u, pid, q] of [['roxane', w.marta, ''], ['etranger', w.marta, ''], ['mira', w.orlan, '?mode=joueur'], ['lea', w.orlan, '']] as const) {
    await w.intact(pid, async () => {
      for (const action of GESTES) {
        const r = await w.agir(u, pid, action, q);
        assert.equal(r.statusCode, 404, `${u} ${JSON.stringify(action)} : ${r.body}`);
      }
    });
  }
});

test('version périmée : 409 à chacun des gestes, rien d’écrit', async () => {
  const w = await monde();
  const vieille = w.ligne(w.marta).version;
  await w.ok('lea', w.marta, { geste: 'changer_credits', credits: 400 });
  await w.intact(w.marta, async () => {
    for (const action of GESTES) {
      const r = await w.post('lea', w.marta, { action, version: vieille });
      assert.equal(r.statusCode, 409, `${JSON.stringify(action)} : ${r.body}`);
      assert.equal(r.json().code, 'personnage_modifie');
    }
  });
});

test('un geste qui ne change rien : 200 et la vue, ni version ni ligne de journal', async () => {
  const w = await monde();
  await w.intact(w.marta, async () => {
    for (const action of [
      { geste: 'changer_credits', credits: 10 },
      { geste: 'changer_quantite', ligne: 5, qte: 3 },
      { geste: 'changer_quantite', ligne: 1, qte: 1 }, // the line has no stored quantity
      { geste: 'renommer_objet', ligne: 1, nom: '' },
      { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' },
    ]) {
      const r = await w.agir('lea', w.marta, action);
      assert.equal(r.statusCode, 200, `${JSON.stringify(action)} : ${r.body}`);
      assert.equal(r.json().version, w.ligne(w.marta).version);
      assert.equal(r.json().fiche.equipement.length, 5);
    }
  });
});

test('un corps mal formé : jamais une erreur du serveur, rien d’écrit', async () => {
  const w = await monde();
  await w.intact(w.marta, async () => {
    for (const action of [
      { geste: 'ajouter_objet' }, { geste: 'ajouter_objet', id: 'besace' }, { geste: 'ajouter_objet', id: 'besace', payer: 'false' },
      { geste: 'ajouter_objet', id: '__proto__', payer: false }, { geste: 'ajouter_objet', id: 'besace', payer: false, qte: '2' },
      { geste: 'retirer_ligne', ligne: '1' }, { geste: 'changer_quantite', ligne: 1, qte: 0 }, { geste: 'renommer_objet', ligne: 1 },
      { geste: 'ajouter_mod', ligne: 1, mod: 7 }, { geste: 'changer_credits', credits: '5' },
    ]) {
      for (const u of ['lea', 'mira']) {
        const r = await w.agir(u, w.marta, action);
        assert.equal(r.statusCode, 400, `${u} ${JSON.stringify(action)} : ${r.body}`);
      }
    }
  });
});

test('objet et mod masqués : inconnus de Léa, acceptés de Mira ; Léa garde et retire ce que sa ligne tient', async () => {
  const w = await monde();
  await w.ok('mira', w.marta, { geste: 'changer_credits', credits: 1000 });
  w.masquer('carabine-d-essai');
  w.masquer('visee-d-essai');
  for (const action of [acheter('carabine-d-essai'), offrir('carabine-d-essai'), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }]) {
    const masque = await w.refus('lea', w.marta, action, INCONNU);
    assert.equal(masque.json().code, 'action_refusee');
    const cle = 'id' in action ? { ...action, id: 'nulle-part' } : { ...action, mod: 'nulle-part' };
    assert.equal(masque.body, (await w.refus('lea', w.marta, cle, INCONNU)).body, 'hidden answers as unknown');
  }
  assert.equal((await w.ok('mira', w.marta, acheter('carabine-d-essai'))).credits, 700);
  await w.ok('mira', w.marta, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' });
  // what the lines hold stays hers to change
  await w.ok('lea', w.marta, { geste: 'renommer_objet', ligne: 6, nom: 'Trouvaille' });
  await w.ok('lea', w.marta, { geste: 'changer_quantite', ligne: 6, qte: 2 });
  await w.ok('lea', w.marta, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' });
  assert.equal(w.inventaire(w.marta)[0].mods, undefined);
  await w.ok('lea', w.marta, { geste: 'retirer_ligne', ligne: 6 });
  // a GM linked to the character, in Player mode, is a player
  w.app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(w.cid('mira'), w.marta);
  await w.refus('mira', w.marta, offrir('carabine-d-essai'), INCONNU, '?mode=joueur');
});

test('version_catalogue de la vue est la version de GET /catalogue, et bouge avec un import', async () => {
  const w = await monde();
  const vue = () => w.get('lea', `${w.B}/${w.marta}`);
  const catalogue = () => w.get('lea', `${w.B}/catalogue`);
  const avant = (await vue()).version_catalogue;
  assert.equal(typeof avant, 'string');
  assert.equal(avant, (await catalogue()).version);
  w.importer((c) => { c.version = 'essai-suivant'; c.equipement.find((o: any) => o.cle === 'besace').nom = 'Grande besace'; });
  const apres = (await vue()).version_catalogue;
  assert.notEqual(apres, avant);
  assert.equal(apres, (await catalogue()).version);
  assert.equal((await w.ok('lea', w.marta, { geste: 'changer_credits', credits: 11 })).version_catalogue, apres);
});

test('le personnage rompu de monter n’accepte que les crédits', async () => {
  const w = await monde();
  const marta = JSON.parse(w.ligne(w.marta).histoire);
  const { id } = poserPersonnage(w.app.db, { compteId: w.cid('antor') }, w.E, {
    nom: 'Sile Varo', xp: 7, credits: 500, compteId: w.cid('lea'),
    histoire: {
      ...marta,
      niveaux: [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
      ],
    },
  });
  w.importer((c) => { c.competences.find((x: any) => x.cle === 'bagarre').donnees.psychique = true; });
  for (const action of GESTES.filter((a) => a.geste !== 'changer_credits')) {
    await w.refus('lea', id, action, "Le niveau 3 achète Bagarre-0, qui n'est plus possible.");
  }
  assert.equal((await w.ok('lea', id, { geste: 'changer_credits', credits: 12 })).credits, 12);
  assert.equal((await w.journal(id))[0].resume, 'Crédits : 500 → 12');
});

test('un personnage supprimé : le détail d’E-24 d’un achat garde ses mots', async () => {
  const w = await monde();
  await w.ok('mira', w.orlan, { geste: 'changer_credits', credits: 300 });
  await w.ok('mira', w.orlan, acheter('carabine-d-essai'));
  const achat = (await w.journal(w.orlan))[0];
  const r = await w.app.inject({ method: 'DELETE', url: `${w.B}/${w.orlan}`, headers: w.cookie('mira'), payload: { version: w.ligne(w.orlan).version } });
  assert.ok(r.statusCode < 300, r.body);
  assert.equal((await w.get('mira', `${w.U}/historique/${achat.id}`)).resume, "Objet acheté : Carabine d'essai (−300 cr)");
});

test('sans progression au catalogue : chaque geste, crédits compris, est refusé progression_absente, rien d’écrit', async () => {
  const w = await monde();
  w.app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  await w.intact(w.marta, async () => {
    for (const action of GESTES) {
      const r = await w.agir('mira', w.marta, action);
      assert.equal(r.statusCode, 400, `${JSON.stringify(action)} : ${r.body}`);
      assert.equal(r.json().code, 'progression_absente', `${JSON.stringify(action)} : ${r.body}`);
    }
  });
});
