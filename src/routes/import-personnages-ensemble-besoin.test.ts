// Feature-level black-box tests of kanevas-personnages-import (B-186, P-56): a GM's script brings a catalogue and characters
// through the import API. Written from the feature sheet (« Livre », exit criterion), docs/parcours.md (B-186, P-56) and
// the documented routes; run through the real app (inject), real SQLite, real tokens, stub mode. Every expected figure is
// a literal counted by hand from the data below; none is read back from the code.
//
// TEST PLAN (world « Éneria d'essai » #5, Antor GM; token of Antor with the tool swn/personnages)
//   B-186 nominal : catalogue (8 natures; the stub already holds 7 competences, 2 origines, 7 classes, 5 talents, 1 discipline,
//                   2 techniques, 7 equipement, 1 espece: one invented element per nature -> 1 ajoute, the rest inchanges) then Lyra + Tomas -> 2 creees, +2 rows, no player, no sheet,
//                   the lot counts 2 creees
//   rejeu         : same files -> 0 ajoute / 0 modifie everywhere, 2 inchangees, no new row, etat_jeu untouched
//   avancement    : play state, player and `libre` set in Kanevas survive a replay; XP higher in file -> 1 mise a jour,
//                   state untouched; XP lower -> refused on `xp`, stored XP kept; a level removed -> refused `histoire.niveaux`
//   joueur        : the account is no longer a GM -> 403 refuse on the characters PUT, the universe catalogue PUT refused too, nothing written, nothing counted
//   échec         : unknown skill -> refused with cle and a path under `histoire`, counted by the lot, the other passes
//   bords         : 101 elements -> 400 and nothing written; unknown key of the body -> 400; 100 elements go through
//   exclusions    : no fiche, no section written (counts before/after); prototype's identite.joueur ignored, not refused;
//                   content token and swn/vaisseaux token -> 401 and no lot opened; no ?lot= leaves the lot untouched
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { poserActivation } = await import('../services/outils.js');

const T = 'swn/personnages';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
// The stub universe already holds the trial catalogue; one invented element per nature is added so the first push has
// something to add: 1 « ajouté » per nature, the rest « inchangé ».
const catalogueEssai = (): Any => {
  const c = JSON.parse(readFileSync(new URL('../outils/swn/exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));
  for (const nature of ['competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes']) {
    const modele = c[nature][0];
    c[nature].push({ ...JSON.parse(JSON.stringify(modele)), cle: 'ajout-besoin', nom: 'Ajout besoin' });
  }
  return c;
};

const lyra = (): Any => ({
  cle: 'lyra-besoin', xp: 9, credits: 40,
  histoire: {
    version: 1,
    identite: { nom: 'Lyra Besoin', notes: 'inventée', joueur: 'Quelqu’un', monde: 'Nulle part', employeur: 'Personne' },
    classe: 'lame',
    creation: {
      methode: 'repartition',
      attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
      espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
      talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }],
      loisir: 'visee', de_pv: 4, pv: 7,
    },
    niveaux: [{ niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'corps-a-corps' }, { type: 'competence', id: 'conduite' }], des: [3, 4] }],
    equipement: [{ ligne: 1, id: 'pistolet-d-essai' }, { ligne: 2, id: 'lame-d-essai' }],
    ligne_suivante: 3,
  },
  etat_jeu: { pv_actuels: 9 },
});
const tomas = (cle = 'tomas-besoin'): Any => ({
  cle, xp: 12, credits: 30,
  histoire: {
    version: 1,
    identite: { nom: 'Tomas Besoin' },
    classe: 'ingenieux',
    creation: {
      methode: 'import',
      instantane: {
        niveau: 2,
        attributs: { FOR: 9, DEX: 12, CON: 10, INT: 14, SAG: 11, CHA: 8 },
        competences: { bricolage: 1, conduite: 0, furtivite: 0 },
        talents: [{ id: 'beau-parleur' }], techniques: [], pv_max: 10, ameliorations_attributs: 0, points_gardes: 0,
      },
    },
    niveaux: [{ niveau: 3, achats: [{ type: 'competence', id: 'bricolage' }], des: [2, 5, 6] }],
    equipement: [{ ligne: 1, id: 'besace' }],
    ligne_suivante: 2,
  },
});

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const antor = trouverCompte(app.db, 'antor')!.id;
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as Any;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  poserActivation(app.db, antor, { niveau: 'univers', id: E }, T, true);
  const jeton = (outils?: string[]) => creerJeton(app.db, antor, E, { nom: 'T', dureeJours: 30, outils }, app.horloge()).valeur;
  const t = jeton([T]);
  const req = (v: string, m: 'GET' | 'POST' | 'PUT', u: string, payload?: unknown) =>
    app.inject({ method: m, url: `/api/v1/univers/${E}${u}`, headers: { authorization: `Bearer ${v}` }, payload: payload as Any });
  const ouvrir = async (v = t) => (await req(v, 'POST', `/lots?outil=${T}`)).json().lotId as number;
  const lot = async (n: number, v = t) => (await req(v, 'GET', `/lots/${n}`)).json();
  const cat = (n?: number, corps: unknown = catalogueEssai(), v = t) =>
    req(v, 'PUT', `/outils/${T}/catalogue?niveau=univers${n ? `&lot=${n}` : ''}`, corps);
  const pers = (corps: unknown, n?: number, v = t) => req(v, 'PUT', `/outils/${T}/personnages${n ? `?lot=${n}` : ''}`, corps);
  const nb = (table: string) => un(`SELECT COUNT(*) n FROM ${table}`).n as number;
  const ligne = (cle: string) => un('SELECT * FROM swn_personnages WHERE univers_id = ? AND cle = ?', E, cle);
  return { app, antor, E, t, jeton, req, ouvrir, lot, cat, pers, nb, ligne, un };
}

test('B-186 nominal : un MJ importe le catalogue puis deux personnages, sans fiche ni section, sans joueur', async () => {
  const w = await monde();
  const [fiches, sections, base] = [w.nb('fiches'), w.nb('sections'), w.nb('swn_personnages')];
  const n = await w.ouvrir();
  const c = await w.cat(n);
  assert.equal(c.statusCode, 200, c.body);
  const nat = c.json().natures;
  const attendu: Record<string, number> = { competences: 7, origines: 2, classes: 7, talents: 5, disciplines: 1, techniques: 2, equipement: 7, especes: 1 };
  for (const [nom, k] of Object.entries(attendu)) {
    assert.deepEqual(nat[nom], { ajoutes: 1, modifies: 0, inchanges: k, refuses: 0 }, nom);
  }
  const r = await w.pers({ personnages: [lyra(), tomas()] }, n);
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().natures.personnages, { creees: 2, mises_a_jour: 0, inchangees: 0, refusees: 0 });
  assert.deepEqual(r.json().refus, []);
  assert.equal(w.nb('swn_personnages'), base + 2);
  for (const cle of ['lyra-besoin', 'tomas-besoin']) {
    const l = w.ligne(cle);
    assert.ok(l, cle);
    assert.equal(l.compte_id, null);
    assert.equal(l.fiche_id, null);
  }
  assert.equal(w.ligne('lyra-besoin').xp, 9);
  assert.equal(w.ligne('lyra-besoin').credits, 40);
  assert.equal(w.ligne('tomas-besoin').xp, 12);
  assert.equal(w.ligne('tomas-besoin').credits, 30);
  assert.equal(JSON.parse(w.ligne('lyra-besoin').etat_jeu).pv_actuels, 9);
  assert.equal(w.nb('fiches'), fiches);
  assert.equal(w.nb('sections'), sections);
  assert.equal((await w.lot(n)).compteurs.personnages.creees, 2);
  await w.app.close();
});

test('B-186 rejeu : le même lot rejoué ne double rien et ne touche ni la ligne ni l’état de jeu', async () => {
  const w = await monde();
  const n1 = await w.ouvrir();
  await w.cat(n1);
  await w.pers({ personnages: [lyra(), tomas()] }, n1);
  await w.req(w.t, 'POST', `/lots/${n1}/clore`);
  const avant = [w.ligne('lyra-besoin'), w.ligne('tomas-besoin')];
  const total = w.nb('swn_personnages');
  const n2 = await w.ouvrir();
  const c = await w.cat(n2);
  for (const nom of ['competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes']) {
    assert.equal(c.json().natures[nom].ajoutes, 0, nom);
    assert.equal(c.json().natures[nom].modifies, 0, nom);
  }
  const r = await w.pers({ personnages: [lyra(), tomas()] }, n2);
  assert.deepEqual(r.json().refus, []);
  assert.deepEqual(r.json().natures.personnages, { creees: 0, mises_a_jour: 0, inchangees: 2, refusees: 0 });
  assert.equal(w.nb('swn_personnages'), total);
  assert.deepEqual([w.ligne('lyra-besoin'), w.ligne('tomas-besoin')], avant);
  await w.app.close();
});

test('B-186 avancement : un rejeu n’écrase ni l’état de jeu, ni le joueur, ni « libre » ; l’XP ne baisse pas, les niveaux ne se retirent pas', async () => {
  const w = await monde();
  const n = await w.ouvrir();
  await w.cat(n);
  await w.pers({ personnages: [lyra(), tomas()] }, n);
  // play happens in Kanevas: state of play, the linked player, « modification libre »
  w.app.db.prepare('UPDATE swn_personnages SET etat_jeu = ?, compte_id = ?, libre = 1 WHERE cle = ?').run('{"pv_actuels":2}', w.antor, 'lyra-besoin');
  const joue = w.ligne('lyra-besoin').etat_jeu;
  assert.equal(joue, '{"pv_actuels":2}');
  // the file has more XP and another state of play: updated, but the state stays
  const plus = lyra(); plus.xp = 20; plus.etat_jeu = { pv_actuels: 9 };
  const r = await w.pers({ personnages: [plus] }, n);
  assert.deepEqual(r.json().natures.personnages, { creees: 0, mises_a_jour: 1, inchangees: 0, refusees: 0 });
  let l = w.ligne('lyra-besoin');
  assert.equal(l.xp, 20);
  assert.equal(l.etat_jeu, '{"pv_actuels":2}');
  assert.equal(l.compte_id, w.antor);
  assert.equal(l.libre, 1);
  // the file has less XP than Kanevas: refused on xp, the stored value stays
  const moins = lyra(); moins.xp = 3;
  const r2 = await w.pers({ personnages: [moins] }, n);
  assert.deepEqual(r2.json().natures.personnages, { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(r2.json().refus[0].cle, 'lyra-besoin');
  assert.equal(r2.json().refus[0].champ, 'xp');
  assert.equal(w.ligne('lyra-besoin').xp, 20);
  // the file drops the level gained in Kanevas: refused on histoire.niveaux
  const sans = lyra(); sans.xp = 20; sans.histoire.niveaux = [];
  const r3 = await w.pers({ personnages: [sans] }, n);
  assert.equal(r3.json().natures.personnages.refusees, 1);
  assert.equal(r3.json().refus[0].champ, 'histoire.niveaux');
  assert.equal(JSON.parse(w.ligne('lyra-besoin').histoire).niveaux.length, 1);
  l = w.ligne('lyra-besoin');
  assert.equal(l.xp, 20);
  await w.app.close();
});

test('B-186 jeton de joueur : le compte n’est plus MJ → 403 refuse, rien n’est écrit ni compté', async () => {
  const w = await monde();
  const n = await w.ouvrir();
  const base = w.nb('swn_personnages');
  w.app.db.prepare('UPDATE membres SET role = ? WHERE univers_id = ? AND compte_id = ?').run('joueur', w.E, w.antor);
  const r = await w.pers({ personnages: [lyra()] }, n);
  assert.equal(r.statusCode, 403, r.body);
  assert.equal(r.json().code ?? r.json().erreur, 'refuse');
  const c = await w.cat(n);
  assert.ok([403, 404].includes(c.statusCode), c.body); // the catalogue of the universe: a refusal, its status is not specified
  assert.equal(w.nb('swn_personnages'), base);
  assert.equal(w.ligne('lyra-besoin'), undefined);
  const l = await w.req(w.t, 'GET', `/lots/${n}`);
  if (l.statusCode === 200) assert.deepEqual(l.json().compteurs.personnages, { creees: 0, mises_a_jour: 0, inchangees: 0, refusees: 0 });
  await w.app.close();
});

test('B-186 échec : une compétence inconnue du catalogue est refusée avec sa ligne, le lot la compte, l’autre personnage passe', async () => {
  const w = await monde();
  const n = await w.ouvrir();
  await w.cat(n);
  const mauvais = tomas('tomas-fautif');
  mauvais.histoire.niveaux = [{ niveau: 3, achats: [{ type: 'competence', id: 'telepathie-inconnue' }], des: [2, 5, 6] }];
  const base = w.nb('swn_personnages');
  const r = await w.pers({ personnages: [mauvais, lyra()] }, n);
  assert.equal(r.statusCode, 200, r.body);
  assert.deepEqual(r.json().natures.personnages, { creees: 1, mises_a_jour: 0, inchangees: 0, refusees: 1 });
  assert.equal(r.json().refus.length, 1);
  assert.equal(r.json().refus[0].cle, 'tomas-fautif');
  assert.ok(String(r.json().refus[0].champ).startsWith('histoire'), r.json().refus[0].champ);
  assert.equal(w.ligne('tomas-fautif'), undefined);
  assert.ok(w.ligne('lyra-besoin'));
  assert.equal(w.nb('swn_personnages'), base + 1);
  const l = await w.lot(n);
  assert.equal(l.compteurs.personnages.refusees, 1);
  assert.equal(l.compteurs.personnages.creees, 1);
  assert.ok(JSON.stringify(l.rapport).includes('tomas-fautif'), JSON.stringify(l.rapport));
  await w.app.close();
});

test('B-186 bords : 101 éléments → 400 sans écriture ; 100 passent ; une clé inconnue du corps → 400', async () => {
  const w = await monde();
  const n = await w.ouvrir();
  await w.cat(n);
  const base = w.nb('swn_personnages');
  const lot = (k: number) => Array.from({ length: k }, (_, i) => tomas(`bord-${i}`));
  const trop = await w.pers({ personnages: lot(101) }, n);
  assert.equal(trop.statusCode, 400, trop.body);
  assert.equal(w.nb('swn_personnages'), base);
  const inconnue = await w.pers({ personnages: [tomas('bord-x')], surprise: true }, n);
  assert.equal(inconnue.statusCode, 400, inconnue.body);
  assert.equal(w.nb('swn_personnages'), base);
  const cent = await w.pers({ personnages: lot(100) }, n);
  assert.equal(cent.statusCode, 200, cent.body);
  assert.equal(cent.json().natures.personnages.creees, 100);
  assert.equal(w.nb('swn_personnages'), base + 100);
  await w.app.close();
});

test('B-186 exclusions : jeton de contenu ou d’un autre outil → 401 sans lot ; sans ?lot= le lot reste intact ; identite.joueur est ignoré', async () => {
  const w = await monde();
  const contenu = w.jeton(undefined);
  const autre = w.jeton(['swn/vaisseaux']);
  const base = w.nb('swn_personnages');
  for (const v of [contenu, autre]) {
    const o = await w.req(v, 'POST', `/lots?outil=${T}`);
    assert.equal(o.statusCode, 401, o.body);
    assert.equal(o.json().code ?? o.json().erreur, 'jeton_invalide');
    const p = await w.pers({ personnages: [lyra()] }, undefined, v);
    assert.equal(p.statusCode, 401, p.body);
  }
  assert.equal(w.nb('swn_personnages'), base);
  const n = await w.ouvrir();
  await w.cat(n);
  const fautif = tomas('sans-lot');
  fautif.histoire.niveaux = [{ niveau: 3, achats: [{ type: 'competence', id: 'inconnue' }], des: [1, 2, 3] }];
  const r = await w.pers({ personnages: [fautif] });
  assert.equal(r.json().natures.personnages.refusees, 1);
  assert.equal((await w.lot(n)).compteurs.personnages.refusees, 0);
  // the prototype's identite.joueur / monde / employeur are ignored, not refused
  const ok = await w.pers({ personnages: [lyra()] }, n);
  assert.deepEqual(ok.json().refus, []);
  assert.equal(ok.json().natures.personnages.creees, 1);
  await w.app.close();
});
