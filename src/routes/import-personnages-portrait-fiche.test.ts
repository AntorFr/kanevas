// Review of kanevas-personnage-import-portrait-jeton (B-186, P-56, AD-import-portrait-1): `portrait` and `fiche` of a character
// element by the import door, against the screen's gestures. Expectations are literals, from personnages-import.md.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'import-portrait-'));
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { poserActivation } = await import('../services/outils.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = 'swn/personnages';
const ex = (nom: string) => JSON.parse(readFileSync(new URL(`../outils/swn/exemples/${nom}`, import.meta.url), 'utf8'));
const png = (n: number) => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n, n, n]);

const GARDE_PORTRAIT = "Portrait gardé : il a été choisi à l'écran.";
const VIDE_PORTRAIT = "Portrait laissé vide : il a été retiré à l'écran.";
const GARDE_FICHE = "Fiche de la base gardée : elle a été reliée à l'écran.";
const VIDE_FICHE = "Fiche de la base laissée vide : elle a été déliée à l'écran.";

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const antor = trouverCompte(app.db, 'antor')!.id;
  const lea = trouverCompte(app.db, 'lea')!.id;
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  poserActivation(app.db, antor, { niveau: 'univers', id: E }, T, true);
  const tok = (outils?: string[]) => creerJeton(app.db, antor, E, { nom: 'T', dureeJours: 30, outils }, app.horloge()).valeur;
  const outil = tok([T]);
  const contenu = tok();
  const api = `/api/v1/univers/${E}`;
  const jeton = (valeur: string, method: any, url: string, payload?: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method, url: api + url, headers: { authorization: `Bearer ${valeur}`, ...headers }, ...(payload === undefined ? {} : { payload: payload as any }) });

  const fichier = async (cle: string, octets: Buffer, visibilite = 'joueurs') => {
    const B = 'XB';
    const corps = Buffer.concat([
      Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="nom"\r\n\r\n${cle.replace(/\W/g, '-')}\r\n`),
      Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="visibilite"\r\n\r\n${visibilite}\r\n`),
      Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="x"\r\nContent-Type: application/octet-stream\r\n\r\n`),
      octets, Buffer.from(`\r\n--${B}--\r\n`),
    ]);
    const r = await jeton(contenu, 'PUT', `/fichiers/${encodeURIComponent(cle)}`, corps, { 'content-type': `multipart/form-data; boundary=${B}` });
    assert.equal(r.statusCode, 200, r.body);
    return un('SELECT id FROM fichiers WHERE univers_id = ? AND cle_origine = ?', E, cle).id as number;
  };
  const fiche = async (cle: string, type = 'personnage') => {
    const r = await jeton(contenu, 'PUT', `/fiches/${cle}`, { titre: `Fiche ${cle}`, type });
    assert.equal(r.statusCode, 200, r.body);
    return un('SELECT id FROM fiches WHERE univers_id = ? AND cle = ?', E, cle).id as number;
  };

  const lot = async () => (await jeton(outil, 'POST', `/lots?outil=${T}`)).json().lotId as number;
  const put = async (elements: unknown[], l?: number) => {
    const r = await jeton(outil, 'PUT', `/outils/${T}/personnages${l ? `?lot=${l}` : ''}`, { personnages: elements });
    assert.equal(r.statusCode, 200, r.body);
    return r.json();
  };
  const clore = async (l: number) => assert.equal((await jeton(outil, 'POST', `/lots/${l}/clore`)).statusCode, 200);
  const rapport = async (l: number) => (await jeton(outil, 'GET', `/lots/${l}`)).json();

  const cat = await jeton(outil, 'PUT', `/outils/${T}/catalogue?niveau=univers`, ex('catalogue-essai-personnages.json'));
  assert.equal(cat.statusCode, 200, cat.body);
  const [maelle, second] = ex('personnages-essai.json').personnages as any[];
  assert.equal((await put([maelle])).natures.personnages.creees, 1);
  const pid = un("SELECT id FROM swn_personnages WHERE univers_id = ? AND cle = 'maelle-d-essai'", E).id as number;

  const h = { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: antor, groups: [] }))}` };
  const ecran = async (method: any, url: string, payload?: unknown, statut = [200, 204]) => {
    const r = await app.inject({ method, url: `/api/univers/${E}${url}`, headers: h, ...(payload === undefined ? {} : { payload: payload as any }) });
    assert.ok(statut.includes(r.statusCode), `${method} ${url} → ${r.statusCode} ${r.body}`);
    return r;
  };
  const P = `/outils/swn/personnages/${pid}`;
  const vue = async () => (await ecran('GET', P)).json();
  const identite = async (portrait: number | null) => ecran('PATCH', `${P}/identite`, { portrait, version: (await vue()).version });
  const relier = async (ficheId: number | null) => ecran('PUT', `${P}/fiche`, { ficheId });
  const ligne = () => un('SELECT * FROM swn_personnages WHERE id = ?', pid);
  const nb = (table: string) => un(`SELECT COUNT(*) n FROM ${table}`).n as number;
  const elem = (plus: Record<string, unknown> = {}) => ({ ...maelle, ...plus });
  return { app, E, lea, P, pid, un, jeton, contenu, fichier, fiche, lot, put, rapport, clore, ecran, vue, identite, relier, ligne, nb, elem, maelle, second };
}

const compte = (r: any) => r.natures.personnages;
const C = (creees: number, mises_a_jour: number, inchangees: number, refusees: number) => ({ creees, mises_a_jour, inchangees, refusees });
const av = (champ: string, raison: string) => ({ cle: 'maelle-d-essai', champ, raison });
const avertissementsDuLot = (l: any) => l.rapport.filter((e: any) => e.gravite === 'avertissement').map((e: any) => [e.cle, e.objet, e.raison]);

test('rejeu d’un personnage en jeu, joueur relié : portrait et fiche posés, rien d’autre ne bouge ; même fichier → inchangées sans ligne de journal', async () => {
  const w = await monde();
  const img = await w.fichier('img:a.png', png(1));
  const f = await w.fiche('maelle');
  await w.ecran('PUT', `${w.P}/joueur`, { compteId: w.lea });
  const depart = await w.vue();
  await w.ecran('PUT', `${w.P}/jeu`, { version_jeu: depart.version_jeu, etat_jeu: { ...depart.etat_jeu, pv_actuels: 2 } });
  const avant = w.ligne();
  const n = w.nb('swn_personnages'), h0 = w.nb('historique');
  assert.equal(avant.version_jeu, depart.version_jeu + 1);

  const r = await w.put([w.elem({ portrait: 'img:a.png', fiche: 'maelle' })]);
  assert.deepEqual(compte(r), C(0, 1, 0, 0));
  assert.deepEqual(r.avertissements, []);
  const v = await w.vue();
  assert.equal(v.portrait.id, img);
  assert.equal(v.ficheDeLaBase.id, f);
  const apres = w.ligne();
  assert.equal(apres.etat_jeu, avant.etat_jeu);
  assert.equal(apres.version_jeu, avant.version_jeu);
  assert.equal(apres.compte_id, w.lea);
  assert.equal(w.nb('swn_personnages'), n);
  assert.equal(w.nb('historique'), h0 + 1, 'une seule ligne de journal pour l’élément');
  assert.equal(w.un('SELECT geste FROM historique ORDER BY id DESC LIMIT 1').geste, 'import');

  const r2 = await w.put([w.elem({ portrait: 'img:a.png', fiche: 'maelle' })]);
  assert.deepEqual(compte(r2), C(0, 0, 1, 0));
  assert.equal(w.nb('historique'), h0 + 1);
  assert.deepEqual(w.ligne(), apres);
});

test('histoire qui change et portrait, fiche ensemble : une seule écriture, une seule ligne de journal ; l’id et l’ancienne clé de fiche sont résolus', async () => {
  const w = await monde();
  const img = await w.fichier('img:a.png', png(1));
  const f = await w.fiche('maelle');
  const h0 = w.nb('historique'), version = w.ligne().version;
  const r = await w.put([w.elem({ credits: (w.maelle.credits ?? 0) + 7, portrait: 'img:a.png', fiche: String(f) })]);
  assert.deepEqual(compte(r), C(0, 1, 0, 0));
  assert.equal(w.ligne().version, version + 1);
  assert.equal(w.nb('historique'), h0 + 1);
  assert.equal((await w.vue()).portrait.id, img);
  assert.equal(w.ligne().fiche_id, f);
});

test('création avec portrait et fiche ; la même fiche dans un second élément du même fichier est refusée', async () => {
  const w = await monde();
  const img = await w.fichier('img:a.png', png(1));
  const f = await w.fiche('maelle');
  const n = w.nb('swn_personnages');
  const r = await w.put([
    { ...w.second, cle: 'neuf-un', portrait: 'img:a.png', fiche: 'maelle' },
    { ...w.second, cle: 'neuf-deux', fiche: 'maelle' },
  ]);
  assert.deepEqual(compte(r), C(1, 0, 0, 1));
  assert.deepEqual(r.refus, [{ cle: 'neuf-deux', champ: 'fiche', raison: 'Cette fiche de la base est déjà reliée à un autre personnage : « maelle ».' }]);
  const l = w.un("SELECT * FROM swn_personnages WHERE cle = 'neuf-un'");
  assert.equal(l.fiche_id, f);
  assert.equal(JSON.parse(l.histoire).identite.portrait, img);
  assert.equal(w.nb('swn_personnages'), n + 1);
  // Laid down by the creation, so the file may still correct it.
  const autre = await w.fichier('img:b.png', png(2));
  const r2 = await w.put([{ ...w.second, cle: 'neuf-un', portrait: 'img:b.png' }]);
  assert.deepEqual(compte(r2), C(0, 1, 0, 0));
  assert.equal(JSON.parse(w.un("SELECT histoire FROM swn_personnages WHERE cle = 'neuf-un'").histoire).identite.portrait, autre);
});

test('refus : clés inconnues, fichier non image, fiche d’un autre type, valeurs vides — la clé dans la réponse et le lot, rien d’écrit', async () => {
  const w = await monde();
  await w.fichier('img:a.png', png(1));
  await w.fichier('doc:tarifs.pdf', Buffer.from('%PDF-1.4 tarifs'));
  await w.fiche('un-lieu', 'lieu');
  const lot = await w.lot();
  const avant = w.ligne(), n = w.nb('swn_personnages'), h0 = w.nb('historique');
  const cas: [Record<string, unknown>, string, string][] = [
    [{ portrait: 'img:absent.png' }, 'portrait', 'Fichier inconnu : « img:absent.png ».'],
    [{ fiche: 'absente' }, 'fiche', 'Fiche de la base inconnue : « absente ».'],
    [{ portrait: 'doc:tarifs.pdf' }, 'portrait', "Ce fichier n'est pas une image : « doc:tarifs.pdf »."],
    [{ fiche: 'un-lieu' }, 'fiche', "Cette fiche de la base n'est pas un personnage : « un-lieu »."],
    [{ portrait: null }, 'portrait', 'Une clé de fichier est attendue.'],
    [{ portrait: '' }, 'portrait', 'Une clé de fichier est attendue.'],
    [{ fiche: 12 }, 'fiche', 'Une clé de fiche de la base est attendue.'],
    // A good portrait beside an unknown sheet: nothing of the element is written.
    [{ portrait: 'img:a.png', fiche: 'absente', credits: 999 }, 'fiche', 'Fiche de la base inconnue : « absente ».'],
  ];
  for (const [plus, champ, raison] of cas) {
    const r = await w.put([w.elem(plus)], lot);
    assert.deepEqual(compte(r), C(0, 0, 0, 1), raison);
    assert.deepEqual(r.refus, [{ cle: 'maelle-d-essai', champ, raison }]);
  }
  const neuf = await w.put([{ ...w.second, cle: 'jamais', portrait: 'img:absent.png' }], lot);
  assert.deepEqual(compte(neuf), C(0, 0, 0, 1));
  assert.deepEqual(w.ligne(), avant);
  assert.equal(w.nb('swn_personnages'), n);
  assert.equal(w.nb('historique'), h0);
  const l = await w.rapport(lot);
  assert.equal(l.compteurs.personnages.refusees, 9);
  const raisons = l.rapport.map((e: any) => e.raison);
  assert.ok(raisons.includes('champ `portrait` : Fichier inconnu : « img:absent.png ».'), JSON.stringify(raisons));
  assert.ok(raisons.includes('champ `fiche` : Fiche de la base inconnue : « absente ».'), JSON.stringify(raisons));
});

test('choix de l’écran : portrait changé, puis retiré, puis fiche reliée autrement, puis déliée — gardés avec avertissement à chaque rejeu', async () => {
  const w = await monde();
  await w.fichier('img:a.png', png(1));
  const choisi = await w.fichier('img:b.png', png(2));
  const s1 = await w.fiche('maelle');
  const s2 = await w.fiche('autre');
  const fichierDuScript = w.elem({ portrait: 'img:a.png', fiche: 'maelle' });
  await w.put([fichierDuScript]);

  const attendre = async (portrait: number | null, ficheId: number | null, avertissements: unknown[]) => {
    const lot = await w.lot();
    const h0 = w.nb('historique');
    for (let i = 0; i < 2; i++) {
      const r = await w.put([fichierDuScript], lot);
      assert.deepEqual(compte(r), C(0, 0, 1, 0));
      assert.deepEqual(r.avertissements, avertissements);
      assert.deepEqual(r.refus, []);
    }
    assert.equal((await w.vue()).portrait?.id ?? null, portrait);
    assert.equal(w.ligne().fiche_id, ficheId);
    assert.equal(w.nb('historique'), h0);
    const l = await w.rapport(lot);
    await w.clore(lot);
    assert.deepEqual(l.compteurs.personnages, C(0, 0, 2, 0));
    const attendus = (avertissements as any[]).map((a) => [a.cle, 'personnages', `champ \`${a.champ}\` : ${a.raison}`]);
    assert.deepEqual(avertissementsDuLot(l), [...attendus, ...attendus]);
  };

  await w.identite(choisi);
  await attendre(choisi, s1, [av('portrait', GARDE_PORTRAIT)]);
  await w.identite(null);
  await attendre(null, s1, [av('portrait', VIDE_PORTRAIT)]);
  await w.relier(s2);
  await attendre(null, s2, [av('portrait', VIDE_PORTRAIT), av('fiche', GARDE_FICHE)]);
  await w.relier(null);
  await attendre(null, null, [av('portrait', VIDE_PORTRAIT), av('fiche', VIDE_FICHE)]);

  // A warning does not stop the rest of the element.
  const r = await w.put([{ ...fichierDuScript, credits: 4321 }]);
  assert.deepEqual(compte(r), C(0, 1, 0, 0));
  assert.equal(r.avertissements.length, 2);
  assert.equal(w.ligne().credits, 4321);
  assert.equal((await w.vue()).portrait, null);
});

test('rendre la main au script : remettre à l’écran l’image du fichier, puis le fichier qui en nomme une autre la remplace', async () => {
  const w = await monde();
  const a = await w.fichier('img:a.png', png(1));
  const b = await w.fichier('img:b.png', png(2));
  const c = await w.fichier('img:c.png', png(3));
  await w.put([w.elem({ portrait: 'img:a.png' })]);
  // Untouched: the file that names another one is followed.
  assert.deepEqual(compte(await w.put([w.elem({ portrait: 'img:b.png' })])), C(0, 1, 0, 0));
  assert.equal((await w.vue()).portrait.id, b);
  await w.identite(c);
  assert.deepEqual((await w.put([w.elem({ portrait: 'img:b.png' })])).avertissements, [av('portrait', GARDE_PORTRAIT)]);
  // Absent from the element: kept, without a word.
  const sans = await w.put([w.elem()]);
  assert.deepEqual(sans.avertissements, []);
  assert.equal((await w.vue()).portrait.id, c);
  await w.identite(a);
  const h0 = w.nb('historique');
  const rendu = await w.put([w.elem({ portrait: 'img:a.png' })]);
  assert.deepEqual([compte(rendu), rendu.avertissements], [C(0, 0, 1, 0), []]);
  assert.equal(w.nb('historique'), h0);
  assert.deepEqual(compte(await w.put([w.elem({ portrait: 'img:b.png' })])), C(0, 1, 0, 0));
  assert.equal((await w.vue()).portrait.id, b);
});

test('portrait ou fiche choisis à l’écran avant tout import : gardés ; posé puis retiré sans que l’import ait rien posé : le script remplit', async () => {
  const w = await monde();
  const a = await w.fichier('img:a.png', png(1));
  const b = await w.fichier('img:b.png', png(2));
  const s1 = await w.fiche('maelle');
  const s2 = await w.fiche('autre');
  await w.identite(b);
  await w.relier(s2);
  const r = await w.put([w.elem({ portrait: 'img:a.png', fiche: 'maelle' })]);
  assert.deepEqual(compte(r), C(0, 0, 1, 0));
  assert.deepEqual(r.avertissements, [av('portrait', GARDE_PORTRAIT), av('fiche', GARDE_FICHE)]);
  await w.identite(null);
  await w.relier(null);
  const r2 = await w.put([w.elem({ portrait: 'img:a.png', fiche: 'maelle' })]);
  assert.deepEqual([compte(r2), r2.avertissements], [C(0, 1, 0, 0), []]);
  assert.equal((await w.vue()).portrait.id, a);
  assert.equal(w.ligne().fiche_id, s1);
});

test('fichier et fiche que l’import a posés puis supprimés de l’univers : le rejeu en pose d’autres sans avertissement', async () => {
  const w = await monde();
  const a = await w.fichier('img:a.png', png(1));
  const s1 = await w.fiche('maelle');
  await w.put([w.elem({ portrait: 'img:a.png', fiche: 'maelle' })]);
  await w.ecran('DELETE', `/fichiers/${a}`);
  await w.ecran('DELETE', `/fiches/${s1}`);
  const b = await w.fichier('img:b.png', png(2));
  const s2 = await w.fiche('autre');
  const r = await w.put([w.elem({ portrait: 'img:b.png', fiche: 'autre' })]);
  assert.deepEqual([compte(r), r.avertissements], [C(0, 1, 0, 0), []]);
  assert.equal((await w.vue()).portrait.id, b);
  assert.equal(w.ligne().fiche_id, s2);
});

test('une histoire refusée (niveau gagné que le fichier n’a pas) ne pose ni portrait ni fiche', async () => {
  const w = await monde();
  await w.fichier('img:a.png', png(1));
  await w.fiche('maelle');
  const avant = w.ligne();
  const r = await w.put([w.elem({ histoire: { ...w.maelle.histoire, niveaux: [] }, portrait: 'img:a.png', fiche: 'maelle' })]);
  assert.deepEqual(compte(r), C(0, 0, 0, 1));
  assert.equal(r.refus[0].champ, 'histoire.niveaux');
  assert.deepEqual(w.ligne(), avant);
});
