// Feature-level black-box tests of kanevas-vaisseaux-blindage-registre (reinforced armour: the cost of the book, 1 Power and 1 Mass, is the effect's),
// HTTP level: real server in stub mode, real SQLite. Written from the need only: the « Précision » of Monsieur (2026-11-29 20:30) which replaces the
// « Livre », and the exit criteria of the plan. Every expected value is a literal worked out by hand.
//
// TEST PLAN (world « Éneria d'essai »; hulls: Mini class 1, Frégate R class 2, Croiseur class 3, each power 20, mass 20, armour 5)
// B-calcul nominal    : Frégate R + blindage (valeur 0, row 0/0), repair 3 → armour 8, free power 19, free mass 19
//         bords       : class 1 and class 3 → 19 / 19 ; valeur 2 repair 0 → armour 7, still 19 / 19 ; repair 20 → armour 25 ; no modification → 20 / 20
//         exclusions  : two lines of the effect, or quantity 2 → paid once (19 / 19) ; x_puissance / x_masse true on the row → still 19 / 19 ;
//                       the cost is not multiplied by the class
//         ordre       : with optimise-l, free mass 17,5 in both orders of the lines (19 → ⌈19×1,8⌉/2) ; without the blindage, 18
// B-calcul ajuste     : the line reads { armure: 5, puissance: 1, masse: 1 } (valeur 2, repair 3)
// B-import   nominal  : row 0/0 and row without puissance / masse pass
//         échec       : puissance 1 → refused, champ « puissance » ; masse 1 → champ « masse » ; the other rows of the file pass
//         bords       : puissance −1, puissance 0,5, masse 2 refused ; another effect with puissance 1 / masse 1 still passes
//         exclusions  : a row at 1 / 1 is never stored (a re-read catalogue never makes a ship pay twice) ; a player does not import
// B-donnees  migration: rows of the system and of the universe at 1/1 → 0/0 ; other rows, catalogue version untouched ; foreign keys clean
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { migrate, openDb } from '../db/db.js';
import { startServer, type Any, type Server } from './serveur-lot-vaisseaux.ts';
import { PARTIES_CARTE_SPATIALE } from '../outils/swn/monde-carte-spatiale.ts';

const servers: Server[] = [];
after(() => servers.forEach((s) => s.stop()));

type Rep = { status: number; json: Any; texte: string };
type Client = (methode: string, chemin: string, corps?: unknown) => Promise<Rep>;

async function session(base: string, compte: string): Promise<Client> {
  const r = await fetch(`${base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}` });
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  assert.ok(cookie, `no session cookie for ${compte}`);
  return async (methode, chemin, corps) => {
    const rep = await fetch(base + chemin, { method: methode, headers: { cookie, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const texte = await rep.text();
    let json: Any = null;
    try { json = JSON.parse(texte); } catch { /* not json */ }
    return { status: rep.status, json, texte };
  };
}

const el = { cout: 0, puissance: 0, masse: 0, x_cout: false, x_puissance: false, x_masse: false, pv: 0, ca: 0, limite: 0 };
const coque = { cout: 300000, pv: 20, ca: 12, puissance: 20, masse: 20, emports: 3, facteur_cout: 1, facteur_puissance: 1, facteur_masse: 1, vitesse: 3, armure: 5 };
const mod = { ...el, limite: 1 };
const blind = { ...mod, effet: 'blindage_renforce' };

const catalogue = (version = 'br-1', modifications: Any[] = []): Any => ({
  catalogue: 'swn/vaisseaux', version,
  coques: [
    { cle: 'mini', nom: 'Mini', classe: 1, ...coque },
    { cle: 'fregate-r', nom: 'Frégate R', classe: 2, ...coque },
    { cle: 'croiseur', nom: 'Croiseur', classe: 3, ...coque },
  ],
  amenagements: [{ cle: 'cabine-z', nom: 'Cabine Z', ...el, masse: 2 }],
  armes: [],
  modifications: [
    { cle: 'blindage-0', nom: 'Blindage 0', ...blind, valeur: 0 },
    { cle: 'blindage-2', nom: 'Blindage 2', ...blind, valeur: 2 },
    { cle: 'blindage-bis', nom: 'Blindage bis', ...blind, valeur: 1 },
    { cle: 'blindage-x', nom: 'Blindage x', ...blind, valeur: 0, x_puissance: true, x_masse: true },
    { cle: 'optimise-l', nom: 'Optimise L', ...mod, effet: 'soutes_optimisees_livre' },
    ...modifications,
  ],
});

interface Monde { V: string; antor: Client; lea: Client; srv: Server; E: number }
async function monde(cat: Any | null = catalogue()): Promise<Monde> {
  const srv = await startServer(undefined, PARTIES_CARTE_SPATIALE);
  servers.push(srv);
  const antor = await session(srv.base, 'antor');
  const lea = await session(srv.base, 'lea');
  const E = ((await antor('GET', '/api/univers')).json as Any[]).find((u) => u.nom === "Éneria d'essai").id as number;
  const V = `/api/univers/${E}/outils/swn/vaisseaux`;
  if (cat) {
    const r = await antor('POST', `${V}/catalogue/application`, cat);
    assert.equal(r.status, 200, r.texte);
    assert.equal(r.json.refusTotal, 0, r.texte);
  }
  return { V, antor, lea, srv, E };
}

const l = (cle: string, quantite = 1) => ({ nature: 'modifications', cle, quantite });
const calc = (m: Monde, coqueCle: string, choix: Any[], reparation = 0) => m.lea('POST', `${m.V}/calcul`, { coque: coqueCle, choix, reparation });
const libres = async (m: Monde, coqueCle: string, choix: Any[], reparation = 0) => {
  const r = await calc(m, coqueCle, choix, reparation);
  assert.equal(r.status, 200, r.texte);
  const { armure, puissanceLibre, masseLibre } = r.json.resultat;
  return { armure, puissanceLibre, masseLibre };
};
const refus = (r: Rep) => Object.fromEntries((r.json.refus as Any[]).map((x) => [x.cle, x.champ]));

describe('blindage renforcé : le calcul retire 1 Puissance et 1 Masse (coût de l’effet)', () => {
  it('nominal : Frégate R, blindage valeur 0, réparation 3 → armure 8, puissance libre 19, masse libre 19', async () => {
    const m = await monde();
    assert.deepEqual(await libres(m, 'fregate-r', [l('blindage-0')], 3), { armure: 8, puissanceLibre: 19, masseLibre: 19 });
  });

  it('sans la modification : 20 / 20 et armure 5 (la référence)', async () => {
    const m = await monde();
    assert.deepEqual(await libres(m, 'fregate-r', []), { armure: 5, puissanceLibre: 20, masseLibre: 20 });
  });

  it('bords : coque de classe 1 et coque de classe 3, réparation 4 → armure 9, 19 / 19 (le coût ne dépend pas de la classe)', async () => {
    const m = await monde();
    assert.deepEqual(await libres(m, 'mini', [l('blindage-0')], 4), { armure: 9, puissanceLibre: 19, masseLibre: 19 });
    assert.deepEqual(await libres(m, 'croiseur', [l('blindage-0')], 4), { armure: 9, puissanceLibre: 19, masseLibre: 19 });
  });

  it('bords : valeur 2 réparation 0 → armure 7 ; réparation 20 → armure 27 ; toujours 19 / 19', async () => {
    const m = await monde();
    assert.deepEqual(await libres(m, 'fregate-r', [l('blindage-2')], 0), { armure: 7, puissanceLibre: 19, masseLibre: 19 });
    assert.deepEqual(await libres(m, 'fregate-r', [l('blindage-2')], 20), { armure: 27, puissanceLibre: 19, masseLibre: 19 });
  });

  it('exclusion : x_puissance et x_masse vrais sur la ligne ne multiplient pas le coût (19 / 19)', async () => {
    const m = await monde();
    assert.deepEqual(await libres(m, 'croiseur', [l('blindage-x')], 0), { armure: 5, puissanceLibre: 19, masseLibre: 19 });
  });

  it('exclusion : deux lignes de l’effet (deux modifications) paient une seule fois (19 / 19)', async () => {
    const m = await monde();
    const r = await libres(m, 'fregate-r', [l('blindage-0'), l('blindage-bis')], 0);
    assert.equal(r.puissanceLibre, 19);
    assert.equal(r.masseLibre, 19);
  });

  it('ajuste : la ligne dit { armure 5, puissance 1, masse 1 } (valeur 2, réparation 3)', async () => {
    const m = await monde();
    const r = await calc(m, 'fregate-r', [l('blindage-2')], 3);
    const ligne = r.json.resultat.lignes.find((x: Any) => x.cle === 'blindage-2');
    assert.deepEqual(ligne.ajuste, { armure: 5, puissance: 1, masse: 1 });
  });

  it('ordre : avec optimise-l, masse libre finale 17,5 dans les deux ordres des lignes ; sans blindage 18', async () => {
    const m = await monde();
    assert.equal((await libres(m, 'fregate-r', [l('blindage-0'), l('optimise-l')])).masseLibre, 17.5);
    assert.equal((await libres(m, 'fregate-r', [l('optimise-l'), l('blindage-0')])).masseLibre, 17.5);
    assert.equal((await libres(m, 'fregate-r', [l('optimise-l')])).masseLibre, 18);
  });
});

describe('blindage renforcé : l’import ne laisse que 0 et 0 sur la ligne', () => {
  it('nominal : une ligne à 0 et 0 passe', async () => {
    const m = await monde(null);
    const r = await m.antor('POST', `${m.V}/catalogue/application`, catalogue('i-1', [{ cle: 'b-zero', nom: 'B zero', ...blind, valeur: 1 }]));
    assert.equal(r.status, 200, r.texte);
    assert.equal(r.json.refusTotal, 0, r.texte);
  });

  it('bords (docs/donnees.md : « absent = 0 ») : une ligne sans puissance ni masse passe', async () => {
    const m = await monde(null);
    const sans = { ...blind, cle: 'b-sans', nom: 'B sans', valeur: 1 } as Any;
    delete sans.puissance; delete sans.masse;
    const r = await m.antor('POST', `${m.V}/catalogue/application`, catalogue('i-1b', [sans]));
    assert.equal(r.status, 200, r.texte);
    assert.equal(r.json.refusTotal, 0, r.texte);
  });

  it('échec : puissance 1 refusée avec champ puissance, masse 1 avec champ masse, les autres lignes passent', async () => {
    const m = await monde(null);
    const cat = catalogue('i-2', [
      { cle: 'b-p1', nom: 'B p1', ...blind, valeur: 1, puissance: 1 },
      { cle: 'b-m1', nom: 'B m1', ...blind, valeur: 1, masse: 1 },
      { cle: 'b-ok', nom: 'B ok', ...blind, valeur: 1 },
    ]);
    const r = await m.antor('POST', `${m.V}/catalogue/application`, cat);
    assert.equal(r.status, 200, r.texte);
    assert.deepEqual(refus(r), { 'b-p1': 'puissance', 'b-m1': 'masse' });
    assert.equal(r.json.refus.find((x: Any) => x.cle === 'b-p1').raison.includes('paramètre réservé à son effet'), true, r.texte);
    assert.equal(r.json.refus.find((x: Any) => x.cle === 'b-m1').raison.includes('paramètre réservé à son effet'), true, r.texte);
    assert.equal(r.json.natures.modifications.ajoutes, 6); // the five of the base catalogue and b-ok; the two refused rows are not stored
    assert.equal(r.json.natures.modifications.refuses, 2);
  });

  it('bords : puissance −1, puissance 0,5 et masse 2 sont refusées ; puissance 1 et masse 1 sur un autre effet passent', async () => {
    const m = await monde(null);
    const cat = catalogue('i-3', [
      { cle: 'b-pneg', nom: 'B pneg', ...blind, valeur: 1, puissance: -1 },
      { cle: 'b-pdec', nom: 'B pdec', ...blind, valeur: 1, puissance: 0.5 },
      { cle: 'b-m2', nom: 'B m2', ...blind, valeur: 1, masse: 2 },
      { cle: 'o-autre', nom: 'O autre', ...mod, puissance: 1, masse: 1, effet: 'soutes_optimisees_livre' },
    ]);
    const r = await m.antor('POST', `${m.V}/catalogue/application`, cat);
    assert.equal(r.status, 200, r.texte);
    assert.deepEqual(refus(r), { 'b-pneg': 'puissance', 'b-pdec': 'puissance', 'b-m2': 'masse' });
  });

  it('exclusion : une ligne refusée à 1 et 1 n’entre pas au catalogue, une conception ne peut pas la payer deux fois', async () => {
    const m = await monde(null);
    const r = await m.antor('POST', `${m.V}/catalogue/application`, catalogue('i-4', [{ cle: 'b-11', nom: 'B 11', ...blind, valeur: 0, puissance: 1, masse: 1 }]));
    assert.deepEqual(refus(r), { 'b-11': 'puissance' });
    assert.equal(r.json.natures.modifications.ajoutes, 5); // the five of the base catalogue only
  });

  it('exclusion : une joueuse n’importe pas', async () => {
    const m = await monde(null);
    const r = await m.lea('POST', `${m.V}/catalogue/application`, catalogue('i-5'));
    assert.ok(r.status === 403 || r.status === 404, `got ${r.status}`);
  });
});

describe('blindage renforcé : la migration remet à 0 les lignes enregistrées', () => {
  const SRC = new URL('../db/migrations/', import.meta.url).pathname;
  function dossierJusqua(max: number): string {
    const dir = join(mkdtempSync(join(tmpdir(), 'br-mig-')), 'm') + '/';
    mkdirSync(dir);
    for (const f of readdirSync(SRC)) if (/^\d{4}-.+\.sql$/.test(f) && Number(f.slice(0, 4)) <= max) copyFileSync(SRC + f, dir + f);
    return dir;
  }

  it('montée depuis 0058 : univers et système à 1/1 → 0/0 ; autre effet et ligne sans effet à 1/1 inchangés ; versions et clés étrangères intactes', () => {
    const db = openDb(':memory:');
    migrate(db, dossierJusqua(58));
    db.prepare("INSERT INTO systemes_jeu (id, nom, cree_le) VALUES (1, 'S', '2026-11-01T00:00:00.000Z')").run();
    db.prepare("INSERT INTO univers (id, nom, cle, cree_le, systeme_id) VALUES (1, 'U', 'univ-essai', '2026-11-01T00:00:00.000Z', 1)").run();
    const ins = (niveau: 'systeme' | 'univers', cle: string, extra: Record<string, unknown>) => {
      const cols: Record<string, unknown> = { proprietaire: niveau, ...(niveau === 'systeme' ? { systeme_id: 1 } : { univers_id: 1 }), cle, nom: `N ${cle}`, cout: 700,
        puissance: 1, masse: 1, pv: 0, ca: 0, limite: 1, x_cout: 0, x_puissance: 0, x_masse: 0, masque: niveau === 'univers' ? 1 : 0, version: 3, version_catalogue: 'v-42', ...extra };
      db.prepare(`INSERT INTO swn_catalogue_modifications (${Object.keys(cols).join(', ')}) VALUES (${Object.keys(cols).map(() => '?').join(', ')})`).run(...Object.values(cols) as Any[]);
    };
    ins('univers', 'blind-u', { effet: 'blindage_renforce', valeur: 2 });
    ins('systeme', 'blind-s', { effet: 'blindage_renforce', valeur: 0 });
    ins('univers', 'optimise', { effet: 'soutes_optimisees_livre' });
    ins('univers', 'simple', {});
    const lire = () => db.prepare('SELECT cle, puissance, masse, cout, valeur, version, version_catalogue FROM swn_catalogue_modifications ORDER BY cle').all();
    assert.deepEqual(migrate(db), [59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74]);
    assert.deepEqual(lire(), [
      { cle: 'blind-s', puissance: 0, masse: 0, cout: 700, valeur: 0, version: 3, version_catalogue: 'v-42' },
      { cle: 'blind-u', puissance: 0, masse: 0, cout: 700, valeur: 2, version: 3, version_catalogue: 'v-42' },
      { cle: 'optimise', puissance: 1, masse: 1, cout: 700, valeur: null, version: 3, version_catalogue: 'v-42' },
      { cle: 'simple', puissance: 1, masse: 1, cout: 700, valeur: null, version: 3, version_catalogue: 'v-42' },
    ]);
    assert.deepEqual(db.pragma('foreign_key_check'), []);
  });
});
