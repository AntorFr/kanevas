// Feature-level black-box tests of kanevas-personnage-import-portrait (B-186, B-import-portrait-1, P-56 step 2, P-55), written from
// the request (« Livre » and exit criterion) and the product docs (personnages-import.md, personnages-ecrans.md « The character's
// picture », AD-import-portrait-1 to 3). Through the real doors: the import by token, the screen's routes and the session table,
// in stub mode, on « Les Confins d'essai » (Antor GM, Léa a player). Every expected value is a literal.
//
// TEST PLAN
//   nominal    : a script brings a character with a `fiche` whose sheet is illustrated and no `portrait` -> the illustration in the
//                list, on the page, in the preparation and on the players' screen
//   nominal 2  : a character already in play (state of play started, player linked) is replayed with `portrait` and `fiche`;
//                the same file again writes nothing
//   bords      : the screen's three gestes (portrait changed, portrait removed, sheet relinked or unlinked) each survive the
//                replay; an untouched portrait follows the file; a former key and an id name the sheet
//                no right on the sheet or on its file (player, GM in player mode): no illustration on the routes nor at the table;
//                a session opened before the link shows it after
//   échec      : unknown keys, not an image, wrong type of sheet, a value that is no key: refused, named in the answer and the
//                batch, nothing written
//   bords      : a portrait file reserved to the GM: the linked player gets no picture (never the sheet's), the GM does, the file's
//                visibility is unchanged, the table shows it to everyone
//                a replay without `portrait` / `fiche` keeps the screen's choices without a word; with them, the element counts
//                `inchangees` and the warnings leave the four counters alone
//   échec      : a sheet held by another character refuses the element even when the link would have been kept; keys that exist only
//                in another universe are unknown; a key of a deleted file or sheet refuses the whole element
//   exclusions : no sheet, section or file is created by the characters' import; a demoted GM's token writes nothing
//   bord (B-55) : the GM in player mode who added the illustration himself still gets it once the file is reserved (not once the
//                sheet is hidden); the player does not, and the table shows none
//   exclusion  : an NPC or a ship without a picture of its own, under the same source key as a character, takes none of the
//                character's (preparation, package, players' screen); the character keeps its own
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'portrait-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterApi, semerMondeApi } = await import('./monde-routes-api.js');
const { avecCarteSpatiale, SEMIS_CARTE_SPATIALE } = await import('../outils/swn/monde-carte-spatiale.js');
const { table } = await import('../outils/table/index.js');
const { enregistrerImportPersonnages } = await import('./import-personnages.js');
const { semerSeance, SEANCE_PRETE, UNIVERS_SEANCE_ESSAI } = await import('../bouchon/semis/seance.js');
const { creerJeton } = await import('../services/jetons.js');
const { ajouterMembre, changerRole } = await import('../services/membres.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const T = 'swn/personnages';
const exemple = (nom: string): Any => JSON.parse(readFileSync(new URL(`../outils/swn/exemples/${nom}`, import.meta.url), 'utf8'));
const png = (n: number) => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n, n, n, n]);
const C = (creees: number, mises_a_jour: number, inchangees: number, refusees: number) => ({ creees, mises_a_jour, inchangees, refusees });

async function monde() {
  const app = await monterApi(avecCarteSpatiale({ modules: [table], api: [enregistrerImportPersonnages] }));
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  await semerSeance(app.db, RACINE);
  const un = (q: string, ...a: unknown[]) => app.db.prepare(q).get(...a) as Any;
  const cid = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = un('SELECT id FROM univers WHERE nom = ?', UNIVERS_SEANCE_ESSAI).id as number;
  const AUTRE = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;

  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const req = (u: string, method: Any, url: string, payload?: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method, url, headers: { ...h(u), ...headers }, ...(payload === undefined ? {} : { payload: payload as Any }) });
  const ok = async (u: string, method: Any, url: string, payload?: unknown, headers?: Record<string, string>) => {
    const r = await req(u, method, url, payload, headers);
    assert.ok(r.statusCode < 300, `${u} ${method} ${url} -> ${r.statusCode} ${r.body}`);
    return r.statusCode === 204 ? null : r.json();
  };
  const U = `/api/univers/${E}`;
  const P = `${U}/outils/swn/personnages`;
  const S = `${U}/outils/table/seance/seances/${SEANCE_PRETE}`;

  const jeton = (universId: number, contenu: boolean, outils: string[] = [T], compte = 'antor') => creerJeton(app.db, cid(compte), {
    nom: 'Script', dureeJours: 30, contenu, outils, acces: { tous: false, univers: [{ universId, niveau: 'ecriture' }] },
  }, app.horloge()).valeur;
  const script = jeton(E, true);
  const parJeton = (valeur: string, method: Any, universId: number, url: string, payload?: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method, url: `/api/v1/univers/${universId}${url}`, headers: { authorization: `Bearer ${valeur}`, ...headers }, ...(payload === undefined ? {} : { payload: payload as Any }) });

  const multipart = (champs: Record<string, string>, octets: Buffer) => {
    const B = 'XB';
    return {
      headers: { 'content-type': `multipart/form-data; boundary=${B}` },
      corps: Buffer.concat([
        ...Object.entries(champs).map(([k, v]) => Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)),
        Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="x.png"\r\nContent-Type: image/png\r\n\r\n`),
        octets, Buffer.from(`\r\n--${B}--\r\n`),
      ]),
    };
  };
  /** The script pushes an image under its key, as the request names it. */
  const fichier = async (cle: string, visibilite: 'joueurs' | 'mj' = 'joueurs', universId = E, valeur = script) => {
    const m = multipart({ nom: cle.replace(/\W/g, '-'), visibilite }, png(cle.length));
    const r = await parJeton(valeur, 'PUT', universId, `/fichiers/${encodeURIComponent(cle)}`, m.corps, m.headers);
    assert.equal(r.statusCode, 200, r.body);
    return un('SELECT id FROM fichiers WHERE univers_id = ? AND cle_origine = ?', universId, cle).id as number;
  };
  /** A sheet of the base, pushed by the script. */
  const fiche = async (cle: string, universId = E, valeur = script) => {
    const r = await parJeton(valeur, 'PUT', universId, `/fiches/${cle}`, { titre: `Fiche ${cle}`, type: 'personnage' });
    assert.equal(r.statusCode, 200, r.body);
    return un('SELECT id FROM fiches WHERE univers_id = ? AND cle = ?', universId, cle).id as number;
  };
  /** The GM illustrates the sheet and opens a section of it to the players, on the screen. */
  const illustrer = async (ficheId: number) => {
    const section = await ok('antor', 'POST', `${U}/fiches/${ficheId}/sections`, { titre: 'Allure' });
    await ok('antor', 'PATCH', `${U}/fiches/${ficheId}/sections/${section.id ?? section.section.id}`, { joueursLisent: true });
    const m = multipart({}, png(7));
    const r = await ok('antor', 'PUT', `${U}/fiches/${ficheId}/illustration`, m.corps, m.headers);
    return r.illustration.id as number;
  };

  const catalogue = await parJeton(script, 'PUT', E, `/outils/${T}/catalogue?niveau=univers`, exemple('catalogue-essai-personnages.json'));
  assert.equal(catalogue.statusCode, 200, catalogue.body);
  const [maelle, orsolya] = exemple('personnages-essai.json').personnages as Any[];

  const lot = async () => (await parJeton(script, 'POST', E, `/lots?outil=${T}`)).json().lotId as number;
  const importer = async (elements: unknown[], l?: number) => {
    const r = await parJeton(script, 'PUT', E, `/outils/${T}/personnages${l ? `?lot=${l}` : ''}`, { personnages: elements });
    assert.equal(r.statusCode, 200, r.body);
    return r.json();
  };
  const rapport = async (l: number) => (await parJeton(script, 'GET', E, `/lots/${l}`)).json();

  const pid = (cle: string) => un('SELECT id FROM swn_personnages WHERE univers_id = ? AND cle = ?', E, cle).id as number;
  const vue = (u: string, cle: string) => ok(u, 'GET', `${P}/${pid(cle)}`);
  const enListe = async (u: string, cle: string) => (await ok(u, 'GET', P)).personnages.find((p: Any) => p.cle === cle);
  const lierJoueur = (cle: string, u: string) => ok('antor', 'PUT', `${P}/${pid(cle)}/joueur`, { compteId: cid(u) });
  const identite = async (cle: string, portrait: number | null) => ok('antor', 'PATCH', `${P}/${pid(cle)}/identite`, { portrait, version: (await vue('antor', cle)).version });
  const relier = (cle: string, ficheId: number | null) => ok('antor', 'PUT', `${P}/${pid(cle)}/fiche`, { ficheId });
  const ligne = (cle: string) => un('SELECT * FROM swn_personnages WHERE univers_id = ? AND cle = ?', E, cle);
  const nb = (tableSql: string) => un(`SELECT COUNT(*) n FROM ${tableSql}`).n as number;

  /** The character joins the ready session before it opens. */
  const inviter = async (cle: string) => {
    const seance = await ok('antor', 'GET', S);
    await ok('antor', 'PUT', `${S}/participants`, { version_lue: seance.version, participants: [{ genre: T.replace('personnages', 'pj'), source: cle }] });
  };
  const preparation = async (cle: string) => (await ok('antor', 'GET', `${S}/preparation`)).participants.find((p: Any) => p.source === cle);
  const paquet = () => ok('antor', 'GET', `${S}/paquet`);

  const image = (octets: Buffer) => multipart({}, octets);

  return { app, multipart: image, E, AUTRE, U, P, S, un, cid, req, ok, jeton, parJeton, fichier, fiche, illustrer, maelle, orsolya, lot, importer, rapport, pid, vue, enListe, lierJoueur, identite, relier, ligne, nb, inviter, preparation, paquet };
}

const CLE = 'maelle-d-essai';

test('un personnage apporté par le script avec sa seule fiche illustrée montre l’illustration à la liste, sur sa page, à la préparation et sur l’écran des joueurs', async () => {
  const w = await monde();
  const f = await w.fiche('maelle-base');
  const illu = await w.illustrer(f);
  const r = await w.importer([{ ...w.maelle, fiche: 'maelle-base' }]);
  assert.deepEqual([r.natures.personnages, r.refus, r.avertissements], [C(1, 0, 0, 0), [], []]);
  await w.lierJoueur(CLE, 'lea');

  for (const u of ['antor', 'lea']) {
    assert.equal((await w.enListe(u, CLE)).portrait.id, illu, `liste ${u}`);
    const v = await w.vue(u, CLE);
    assert.deepEqual([v.portrait.id, v.ficheDeLaBase.id], [illu, f], `page ${u}`);
    assert.equal((await w.req(u, 'GET', v.portrait.url)).statusCode, 200, `octets ${u}`);
  }

  await w.inviter(CLE);
  const participant = await w.preparation(CLE);
  assert.match(participant.portrait, new RegExp(`/fichiers/${illu}\\b`), 'préparation');
  assert.equal((await w.paquet()).portraits[participant.cle], String(illu), 'paquet emporté');

  const commande = (sorte: string, donnees: object, n: number) => w.ok('antor', 'POST', `${w.S}/commandes`, { geste: `geste-00000${n}`, commandes: [{ sorte, forme: 1, donnees }] });
  await commande('table/socle:ouvrir', {}, 1);
  await commande('table/fil:montrer', { vue: { genre: 'portrait', participant: participant.cle } }, 2);
  const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
  assert.equal(vue.genre, 'portrait');
  const octets = await w.req('antor', 'GET', `${w.S}/vue/medias/${vue.media}`);
  assert.deepEqual([octets.statusCode, octets.rawPayload.equals(png(7))], [200, true], 'écran des joueurs');
});

test('un portrait importé depuis un fichier réservé au MJ : rien pour le joueur, jamais l’illustration à sa place ; montré à tous à la table', async () => {
  const w = await monde();
  const secret = await w.fichier('img:secret.png', 'mj');
  const f = await w.fiche('maelle-base');
  await w.illustrer(f);
  const r = await w.importer([{ ...w.maelle, portrait: 'img:secret.png', fiche: 'maelle-base' }]);
  assert.deepEqual([r.natures.personnages, r.refus], [C(1, 0, 0, 0), []]);
  await w.lierJoueur(CLE, 'lea');

  assert.equal((await w.enListe('lea', CLE)).portrait, null);
  assert.equal((await w.vue('lea', CLE)).portrait, null);
  assert.equal((await w.vue('antor', CLE)).portrait.id, secret);
  assert.equal(w.un('SELECT visibilite FROM fichiers WHERE id = ?', secret).visibilite, 'mj', 'l’import ne change pas la visibilité du fichier');

  await w.inviter(CLE);
  const participant = await w.preparation(CLE);
  assert.equal((await w.paquet()).portraits[participant.cle], String(secret));
});

test('rejeu sans portrait ni fiche : les choix de l’écran restent sans un mot ; avec eux : inchangée, avertie, les quatre compteurs intacts', async () => {
  const w = await monde();
  await w.fichier('img:script.png');
  const choisi = await w.fichier('img:ecran.png');
  await w.fiche('du-script');
  const autre = await w.fiche('de-l-ecran');
  await w.importer([{ ...w.maelle, portrait: 'img:script.png', fiche: 'du-script' }]);
  await w.identite(CLE, choisi);
  await w.relier(CLE, autre);
  const avant = w.ligne(CLE);

  const sans = await w.importer([w.maelle]);
  assert.deepEqual([sans.natures.personnages, sans.refus, sans.avertissements], [C(0, 0, 1, 0), [], []]);
  assert.deepEqual(w.ligne(CLE), avant);

  const l = await w.lot();
  const avec = await w.importer([{ ...w.maelle, portrait: 'img:script.png', fiche: 'du-script' }], l);
  assert.deepEqual([avec.natures.personnages, avec.refus], [C(0, 0, 1, 0), []]);
  assert.deepEqual(avec.avertissements, [
    { cle: CLE, champ: 'portrait', raison: "Portrait gardé : il a été choisi à l'écran." },
    { cle: CLE, champ: 'fiche', raison: "Fiche de la base gardée : elle a été reliée à l'écran." },
  ]);
  assert.deepEqual(w.ligne(CLE), avant);
  assert.equal((await w.ok('antor', 'GET', `${w.U}/lots`))[0].avertissements, 2, 'la ligne du lot, telle que E-18 la lit');
  const rapport = await w.rapport(l);
  assert.deepEqual(rapport.rapport.map((e: Any) => [e.gravite, e.cle]), [['avertissement', CLE], ['avertissement', CLE]]);
});

test('une fiche tenue par un autre personnage refuse l’élément, même si le lien de l’écran aurait été gardé : rien de l’élément n’est écrit', async () => {
  const w = await monde();
  await w.fichier('img:a.png');
  const prise = await w.fiche('prise');
  const libre = await w.fiche('libre');
  await w.importer([w.maelle, { ...w.orsolya, fiche: 'prise' }]);
  await w.relier(CLE, libre);
  const avant = w.ligne(CLE);
  const l = await w.lot();
  const r = await w.importer([{ ...w.maelle, portrait: 'img:a.png', fiche: 'prise' }], l);
  assert.deepEqual(r.natures.personnages, C(0, 0, 0, 1));
  assert.deepEqual(r.refus, [{ cle: CLE, champ: 'fiche', raison: 'Cette fiche de la base est déjà reliée à un autre personnage : « prise ».' }]);
  assert.match(JSON.stringify((await w.rapport(l)).rapport), /déjà reliée à un autre personnage : « prise »/);
  assert.deepEqual(w.ligne(CLE), avant);
  assert.equal(w.ligne('orsolya-d-essai').fiche_id, prise);
});

test('une clé qui n’existe que dans un autre univers est inconnue, nommée ; l’import ne crée ni fiche, ni section, ni fichier', async () => {
  const w = await monde();
  const ailleurs = w.jeton(w.AUTRE, true);
  await w.fichier('img:ailleurs.png', 'joueurs', w.AUTRE, ailleurs);
  await w.fiche('fiche-d-ailleurs', w.AUTRE, ailleurs);
  const avant = [w.nb('fiches'), w.nb('sections'), w.nb('fichiers'), w.nb('swn_personnages')];
  const r = await w.importer([{ ...w.maelle, portrait: 'img:ailleurs.png' }, { ...w.orsolya, fiche: 'fiche-d-ailleurs' }]);
  assert.deepEqual(r.natures.personnages, C(0, 0, 0, 2));
  assert.deepEqual(r.refus, [
    { cle: CLE, champ: 'portrait', raison: 'Fichier inconnu : « img:ailleurs.png ».' },
    { cle: 'orsolya-d-essai', champ: 'fiche', raison: 'Fiche de la base inconnue : « fiche-d-ailleurs ».' },
  ]);
  assert.deepEqual([w.nb('fiches'), w.nb('sections'), w.nb('fichiers'), w.nb('swn_personnages')], avant);
});

test('la clé d’un fichier ou d’une fiche supprimés refuse tout l’élément, les autres valeurs avec', async () => {
  const w = await monde();
  const img = await w.fichier('img:a.png');
  const f = await w.fiche('effacee');
  await w.importer([{ ...w.maelle, portrait: 'img:a.png', fiche: 'effacee' }]);
  await w.ok('antor', 'DELETE', `${w.U}/fichiers/${img}`);
  const credits = w.ligne(CLE).credits as number;
  const r = await w.importer([{ ...w.maelle, credits: credits + 5, portrait: 'img:a.png' }]);
  assert.deepEqual([r.natures.personnages, r.refus], [C(0, 0, 0, 1), [{ cle: CLE, champ: 'portrait', raison: 'Fichier inconnu : « img:a.png ».' }]]);
  await w.ok('antor', 'DELETE', `${w.U}/fiches/${f}`);
  const s = await w.importer([{ ...w.maelle, credits: credits + 5, fiche: 'effacee' }]);
  assert.deepEqual([s.natures.personnages, s.refus], [C(0, 0, 0, 1), [{ cle: CLE, champ: 'fiche', raison: 'Fiche de la base inconnue : « effacee ».' }]]);
  assert.equal(w.ligne(CLE).credits, credits);
});

test('le portrait choisi à l’écran par-dessus celui de l’import, puis supprimé de la médiathèque : laissé vide, le lot le dit', async () => {
  const w = await monde();
  await w.fichier('img:script.png');
  const choisi = await w.fichier('img:ecran.png');
  await w.importer([{ ...w.maelle, portrait: 'img:script.png' }]);
  await w.identite(CLE, choisi);
  await w.ok('antor', 'DELETE', `${w.U}/fichiers/${choisi}`);
  const r = await w.importer([{ ...w.maelle, portrait: 'img:script.png' }]);
  assert.deepEqual(r.avertissements, [{ cle: CLE, champ: 'portrait', raison: "Portrait laissé vide : il a été retiré à l'écran." }]);
  assert.equal((await w.vue('antor', CLE)).portrait, null);
});

test('le jeton d’un MJ redevenu joueur ne pose ni portrait ni fiche : tout est refusé, rien d’écrit', async () => {
  const w = await monde();
  await w.fichier('img:a.png');
  await w.fiche('maelle-base');
  await w.importer([w.maelle]);
  const avant = w.ligne(CLE);
  ajouterMembre(w.app.db, w.cid('antor'), w.E, 'mira', 'mj');
  const jeton = w.jeton(w.E, false, [T], 'mira');
  changerRole(w.app.db, w.cid('antor'), w.E, w.cid('mira'), 'joueur');
  const r = await w.parJeton(jeton, 'PUT', w.E, `/outils/${T}/personnages`, { personnages: [{ ...w.maelle, portrait: 'img:a.png', fiche: 'maelle-base' }] });
  assert.equal(r.statusCode, 403, r.body);
  assert.deepEqual(w.ligne(CLE), avant);
});

/** The ordinary gestures of the screen that several cases below need. */
type Monde = Awaited<ReturnType<typeof monde>>;
const sections = async (w: Monde, ficheId: number, joueursLisent: boolean) => {
  const lue = await w.ok('antor', 'GET', `${w.U}/fiches/${ficheId}`);
  for (const s of (lue.sections ?? lue.fiche.sections) as Any[]) await w.ok('antor', 'PATCH', `${w.U}/fiches/${ficheId}/sections/${s.id}`, { joueursLisent });
};
/** A batch of its own for one case: the report, then the batch closed (an open one would gather the next case too). */
const rapportPuisClore = async (w: Monde, l: number) => {
  const { rapport } = await w.rapport(l);
  assert.equal((await w.parJeton(w.jeton(w.E, false), 'POST', w.E, `/lots/${l}/clore`)).statusCode, 200);
  return rapport as Any[];
};
const commande = (w: Monde, sorte: string, donnees: object, n: number) =>
  w.ok('antor', 'POST', `${w.S}/commandes`, { geste: `geste-10000${n}`, commandes: [{ sorte, forme: 1, donnees }] });

test('un personnage en jeu, joueur relié, rejoué avec `portrait` et `fiche` : posés, rien d’autre ne bouge ; même fichier → inchangée, sans ligne de journal', async () => {
  const w = await monde();
  const img = await w.fichier('img:_images/maelle.png');
  const f = await w.fiche('maelle-base');
  await w.importer([w.maelle]);
  await w.lierJoueur(CLE, 'lea');
  const depart = await w.vue('antor', CLE);
  await w.ok('antor', 'PUT', `${w.P}/${w.pid(CLE)}/jeu`, { version_jeu: depart.version_jeu, etat_jeu: { ...depart.etat_jeu, pv_actuels: 2 } });
  const avant = w.ligne(CLE);
  assert.equal(avant.version_jeu, depart.version_jeu + 1);
  const n = w.nb('swn_personnages');

  const element = { ...w.maelle, portrait: 'img:_images/maelle.png', fiche: 'maelle-base' };
  const r = await w.importer([element], await w.lot());
  assert.deepEqual([r.natures.personnages, r.refus, r.avertissements], [C(0, 1, 0, 0), [], []]);
  const lu = await w.vue('antor', CLE);
  assert.deepEqual([lu.portrait.id, lu.ficheDeLaBase.id], [img, f]);
  const apres = w.ligne(CLE);
  assert.deepEqual([apres.etat_jeu, apres.version_jeu, apres.compte_id, w.nb('swn_personnages')], [avant.etat_jeu, avant.version_jeu, w.cid('lea'), n]);

  const lignes = w.nb('historique');
  const s = await w.importer([element], await w.lot());
  assert.deepEqual([s.natures.personnages, s.avertissements], [C(0, 0, 1, 0), []]);
  assert.deepEqual([w.nb('historique'), w.ligne(CLE)], [lignes, apres]);
});

test('clé inconnue, fichier non image, fiche d’un autre type, valeur qui n’est pas une clé : refus nommé dans la réponse et le lot, rien d’écrit', async () => {
  const w = await monde();
  await w.fichier('img:a.png');
  const lieu = await w.parJeton(w.jeton(w.E, true), 'PUT', w.E, '/fiches/un-lieu', { titre: 'Un lieu', type: 'lieu' });
  assert.equal(lieu.statusCode, 200, lieu.body);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF\n');
  const B = 'XB';
  const depose = await w.parJeton(w.jeton(w.E, true), 'PUT', w.E, `/fichiers/${encodeURIComponent('doc:regle.pdf')}`, Buffer.concat([
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="nom"\r\n\r\nregle\r\n--${B}\r\nContent-Disposition: form-data; name="visibilite"\r\n\r\njoueurs\r\n`),
    Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="fichier"; filename="r.pdf"\r\nContent-Type: application/pdf\r\n\r\n`), pdf, Buffer.from(`\r\n--${B}--\r\n`),
  ]), { 'content-type': `multipart/form-data; boundary=${B}` });
  assert.equal(depose.statusCode, 200, depose.body);
  await w.importer([w.maelle]);
  const avant = w.ligne(CLE);
  const lignes = w.nb('historique');
  const cas: Array<[object, string, string]> = [
    [{ portrait: 'img:absente.png' }, 'portrait', 'Fichier inconnu : « img:absente.png ».'],
    [{ fiche: 'personne' }, 'fiche', 'Fiche de la base inconnue : « personne ».'],
    [{ portrait: 'doc:regle.pdf' }, 'portrait', 'Ce fichier n\'est pas une image : « doc:regle.pdf ».'],
    [{ fiche: 'un-lieu' }, 'fiche', 'Cette fiche de la base n\'est pas un personnage : « un-lieu ».'],
    [{ portrait: null }, 'portrait', 'Une clé de fichier est attendue.'],
    [{ portrait: '' }, 'portrait', 'Une clé de fichier est attendue.'],
    [{ fiche: 12 }, 'fiche', 'Une clé de fiche de la base est attendue.'],
  ];
  for (const [valeurs, champ, raison] of cas) {
    const l = await w.lot();
    // The history also changes: a refused element writes nothing of itself.
    const r = await w.importer([{ ...w.maelle, credits: (w.maelle.credits ?? 0) + 9, ...valeurs }], l);
    assert.deepEqual([r.natures.personnages, r.refus], [C(0, 0, 0, 1), [{ cle: CLE, champ, raison }]], raison);
    const rapport = await rapportPuisClore(w, l);
    assert.deepEqual(rapport.map((e) => [e.cle, e.raison.includes(raison)]), [[CLE, true]], JSON.stringify(rapport));
  }
  assert.deepEqual([w.ligne(CLE), w.nb('historique')], [avant, lignes]);
});

test('portrait changé, puis retiré, puis fiche reliée autrement ou déliée : chacun survit au rejeu et le lot avertit ; un portrait intact suit le fichier', async () => {
  const w = await monde();
  const a = await w.fichier('img:a.png');
  const b = await w.fichier('img:bb.png');
  const ecran = await w.fichier('img:ecran.png');
  const du = await w.fiche('du-script');
  const autre = await w.fiche('de-l-ecran');
  const element = (portrait: string) => ({ ...w.maelle, portrait, fiche: 'du-script' });
  await w.importer([element('img:a.png')]);
  const suit = await w.importer([element('img:bb.png')]);
  assert.deepEqual([suit.natures.personnages, suit.avertissements, (await w.vue('antor', CLE)).portrait.id], [C(0, 1, 0, 0), [], b]);
  assert.notEqual(a, b);

  const rejeu = async (champ: string, raison: string) => {
    const l = await w.lot();
    const avant = w.ligne(CLE);
    const r = await w.importer([element('img:bb.png')], l);
    assert.deepEqual([r.natures.personnages, r.refus, r.avertissements], [C(0, 0, 1, 0), [], [{ cle: CLE, champ, raison }]], raison);
    assert.deepEqual(w.ligne(CLE), avant, raison);
    assert.deepEqual((await rapportPuisClore(w, l)).map((e) => [e.gravite, e.cle]), [['avertissement', CLE]], raison);
  };
  await w.identite(CLE, ecran);
  await rejeu('portrait', "Portrait gardé : il a été choisi à l'écran.");
  await w.identite(CLE, null);
  await rejeu('portrait', "Portrait laissé vide : il a été retiré à l'écran.");
  // The choice is handed back to the script by putting on the screen the image the file names.
  await w.identite(CLE, b);
  await w.relier(CLE, autre);
  await rejeu('fiche', "Fiche de la base gardée : elle a été reliée à l'écran.");
  await w.relier(CLE, null);
  await rejeu('fiche', "Fiche de la base laissée vide : elle a été déliée à l'écran.");
  await w.relier(CLE, du);
  const rendu = await w.importer([element('img:a.png')]);
  assert.deepEqual([rendu.natures.personnages, rendu.avertissements, (await w.vue('antor', CLE)).portrait.id], [C(0, 1, 0, 0), [], a]);
});

test('un portrait posé à l’écran avant tout import qui en nomme un est gardé et averti ; l’`identite.portrait` du prototype reste ignoré', async () => {
  const w = await monde();
  await w.fichier('img:a.png');
  const ecran = await w.fichier('img:ecran.png');
  const proto = { ...w.maelle, histoire: { ...w.maelle.histoire, identite: { ...w.maelle.histoire.identite, portrait: '_images/maelle.png' } } };
  const cree = await w.importer([proto]);
  assert.deepEqual([cree.natures.personnages, cree.refus, (await w.vue('antor', CLE)).portrait], [C(1, 0, 0, 0), [], null]);
  await w.identite(CLE, ecran);
  const r = await w.importer([{ ...proto, portrait: 'img:a.png' }]);
  assert.deepEqual([r.avertissements, (await w.vue('antor', CLE)).portrait.id], [[{ cle: CLE, champ: 'portrait', raison: "Portrait gardé : il a été choisi à l'écran." }], ecran]);
});

test('la fiche se nomme aussi par son identifiant ou une ancienne clé', async () => {
  const w = await monde();
  const f = await w.fiche('ancienne-cle');
  const g = await w.fiche('par-numero');
  await w.ok('antor', 'PATCH', `${w.U}/fiches/${f}`, { cle: 'nouvelle-cle' });
  const r = await w.importer([{ ...w.maelle, fiche: 'ancienne-cle' }, { ...w.orsolya, fiche: String(g) }]);
  assert.deepEqual([r.natures.personnages, r.refus], [C(2, 0, 0, 0), []]);
  assert.deepEqual([w.ligne(CLE).fiche_id, w.ligne('orsolya-d-essai').fiche_id], [f, g]);
});

test('sans droit sur la fiche ou sur son fichier, ni le joueur relié ni le MJ en mode joueur ne reçoivent l’illustration, et la table n’en montre aucune', async () => {
  const w = await monde();
  const f = await w.fiche('maelle-base');
  await w.illustrer(f);
  // Whoever added a file always sees it (B-55): another GM adds the illustration, so that Antor is judged on his role alone.
  ajouterMembre(w.app.db, w.cid('antor'), w.E, 'mira', 'mj');
  const m = w.multipart(png(9));
  const illu = (await w.ok('mira', 'PUT', `${w.U}/fiches/${f}/illustration`, m.corps, m.headers)).illustration.id as number;
  await w.importer([{ ...w.maelle, fiche: 'maelle-base' }]);
  await w.lierJoueur(CLE, 'lea');
  await w.inviter(CLE);
  const pid = w.pid(CLE);
  const images = async (u: string, mode = '') => [
    (await w.ok(u, 'GET', `${w.P}${mode}`)).personnages.find((p: Any) => p.cle === CLE).portrait?.id ?? null,
    (await w.ok(u, 'GET', `${w.P}/${pid}${mode}`)).portrait?.id ?? null,
    (await w.ok(u, 'GET', `${w.P}/${pid}${mode}`)).ficheDeLaBase?.illustration?.id ?? null,
  ];
  const table = async () => {
    const participant = await w.preparation(CLE);
    return [participant.portrait ?? null, (await w.paquet()).portraits[participant.cle] ?? null];
  };
  // In Player mode the GM reads only the character he plays: the two readers take turns as its linked player.
  const gmJoueur = async () => {
    await w.lierJoueur(CLE, 'antor');
    const lus = await images('antor', '?mode=joueur');
    await w.lierJoueur(CLE, 'lea');
    return lus;
  };
  assert.deepEqual(await images('lea'), [illu, illu, illu], 'Léa lit la fiche et le fichier');
  assert.deepEqual(await gmJoueur(), [illu, illu, illu], 'MJ en mode joueur, fiche et fichier lus');

  // The sheet has no section the players read.
  await sections(w, f, false);
  assert.deepEqual(await images('lea'), [null, null, null], 'Léa, fiche cachée');
  assert.deepEqual(await gmJoueur(), [null, null, null], 'MJ en mode joueur, fiche cachée');
  assert.deepEqual(await images('antor'), [illu, illu, illu], 'MJ, fiche cachée');
  assert.deepEqual(await table(), [null, null], 'table, fiche cachée');

  // The sheet is read again, its file is reserved to the GM.
  await sections(w, f, true);
  await w.ok('antor', 'PATCH', `${w.U}/fichiers/${illu}`, { visibilite: 'mj' });
  assert.deepEqual(await images('lea'), [null, null, null], 'Léa, fichier réservé');
  assert.deepEqual(await gmJoueur(), [null, null, null], 'MJ en mode joueur, fichier réservé');
  assert.deepEqual(await images('antor'), [illu, illu, illu], 'MJ, fichier réservé');
  assert.deepEqual(await table(), [null, null], 'table, fichier réservé');
  await commande(w, 'table/socle:ouvrir', {}, 1);
  await commande(w, 'table/fil:montrer', { vue: { genre: 'portrait', participant: (await w.preparation(CLE)).cle } }, 2);
  const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
  assert.equal(vue.media ?? null, null, 'écran des joueurs, fichier réservé');
});

test('une séance ouverte avant que la fiche soit reliée montre l’illustration après, à la préparation, au paquet et sur l’écran des joueurs', async () => {
  const w = await monde();
  await w.fiche('maelle-base');
  await w.importer([w.maelle]);
  await w.inviter(CLE);
  await commande(w, 'table/socle:ouvrir', {}, 1);
  const participant = (await w.preparation(CLE)).cle as string;
  assert.equal((await w.paquet()).portraits[participant] ?? null, null);

  const f = w.un('SELECT id FROM fiches WHERE univers_id = ? AND cle = ?', w.E, 'maelle-base').id as number;
  const illu = await w.illustrer(f);
  const r = await w.importer([{ ...w.maelle, fiche: 'maelle-base' }]);
  assert.deepEqual(r.natures.personnages, C(0, 1, 0, 0));

  assert.match((await w.preparation(CLE)).portrait, new RegExp(`/fichiers/${illu}\\b`), 'préparation');
  assert.equal((await w.paquet()).portraits[participant], String(illu), 'paquet');
  await commande(w, 'table/fil:montrer', { vue: { genre: 'portrait', participant } }, 2);
  const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
  const octets = await w.req('antor', 'GET', `${w.S}/vue/medias/${vue.media}`);
  assert.deepEqual([octets.statusCode, octets.rawPayload.equals(png(7))], [200, true], 'écran des joueurs');
});

test('fichier réservé : le MJ en mode joueur qui a lui-même ajouté l’illustration la reçoit encore ; ni le joueur ni la table', async () => {
  const w = await monde();
  const f = await w.fiche('maelle-base');
  const illu = await w.illustrer(f);
  await w.importer([{ ...w.maelle, fiche: 'maelle-base' }]);
  await w.ok('antor', 'PATCH', `${w.U}/fichiers/${illu}`, { visibilite: 'mj' });
  await w.inviter(CLE);
  const pid = w.pid(CLE);
  const images = async (u: string, mode = '') => [
    (await w.ok(u, 'GET', `${w.P}${mode}`)).personnages.find((p: Any) => p.cle === CLE).portrait?.id ?? null,
    (await w.ok(u, 'GET', `${w.P}/${pid}${mode}`)).portrait?.id ?? null,
    (await w.ok(u, 'GET', `${w.P}/${pid}${mode}`)).ficheDeLaBase?.illustration?.id ?? null,
  ];
  await w.lierJoueur(CLE, 'lea');
  assert.deepEqual(await images('lea'), [null, null, null], 'Léa, fichier réservé');
  await w.lierJoueur(CLE, 'antor');
  assert.deepEqual(await images('antor', '?mode=joueur'), [illu, illu, illu], 'MJ en mode joueur, auteur du fichier');
  assert.equal((await w.req('antor', 'GET', (await w.ok('antor', 'GET', `${w.P}/${pid}?mode=joueur`)).portrait.url)).statusCode, 200, 'octets');

  const participant = await w.preparation(CLE);
  assert.deepEqual([participant.portrait ?? null, (await w.paquet()).portraits[participant.cle] ?? null], [null, null], 'table');
  await commande(w, 'table/socle:ouvrir', {}, 1);
  await commande(w, 'table/fil:montrer', { vue: { genre: 'portrait', participant: participant.cle } }, 2);
  const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
  assert.equal(vue.media ?? null, null, 'écran des joueurs');

  // The exception is about the reserved file only: with the sheet hidden from the players, the author gets nothing either.
  await sections(w, f, false);
  assert.deepEqual(await images('antor', '?mode=joueur'), [null, null, null], 'MJ en mode joueur, fiche cachée');
});

// « Rhea Maddox » and « Le Butor » are a seeded NPC profile and a seeded combat ship of the stub's session, under those keys.
for (const avecPortrait of ['rhea-maddox', 'le-butor']) {
  test(`à la table, le PNJ et le vaisseau sans image ne prennent pas celle du personnage de même clé (portrait propre : ${avecPortrait})`, async () => {
    const w = await monde();
    const inviterTous = async (participants: Array<{ genre: string; source: string }>) => {
      const seance = await w.ok('antor', 'GET', w.S);
      await w.ok('antor', 'PUT', `${w.S}/participants`, { version_lue: seance.version, participants });
    };
    const de = async (genre: string, source: string) =>
      (await w.ok('antor', 'GET', `${w.S}/preparation`)).participants.find((p: Any) => p.genre === genre && p.source === source);
    const autres = [{ genre: 'swn/pnj', source: 'rhea-maddox' }, { genre: 'swn/vaisseau', source: 'le-butor' }];
    await inviterTous(autres);
    for (const a of autres) assert.ok((await de(a.genre, a.source)).portrait, `premise: ${a.source} has a picture before it is removed`);
    // The GM removes their pictures on the screen: both library files, and the illustration of the NPC's sheet.
    for (const cle of ['portrait-rhea-maddox', 'portrait-le-butor']) {
      await w.ok('antor', 'DELETE', `${w.U}/fichiers/${w.un('SELECT id FROM fichiers WHERE univers_id = ? AND cle_origine = ?', w.E, cle).id}`);
    }
    await w.ok('antor', 'DELETE', `${w.U}/fiches/${w.un('SELECT id FROM fiches WHERE univers_id = ? AND cle = ?', w.E, 'rhea-maddox').id}/illustration`);
    for (const a of autres) assert.equal((await de(a.genre, a.source)).portrait ?? null, null, `premise: ${a.source} has no picture`);

    // A script brings two characters under the very same keys, one with its own portrait, one with its sheet's illustration.
    const propre = await w.fichier('img:homonyme.png');
    const f = await w.fiche('base-homonyme');
    const illu = await w.illustrer(f);
    const nom: Record<string, string> = { 'rhea-maddox': 'Rhea Maddox', 'le-butor': 'Le Butor' };
    const r = await w.importer(Object.keys(nom).map((cle) => ({
      ...w.maelle, cle, histoire: { ...w.maelle.histoire, identite: { ...w.maelle.histoire.identite, nom: nom[cle] } },
      ...(cle === avecPortrait ? { portrait: 'img:homonyme.png' } : { fiche: 'base-homonyme' }),
    })));
    assert.deepEqual([r.natures.personnages, r.refus], [C(2, 0, 0, 0), []]);
    // The list is written whole: the NPC and the ship stay beside the two characters.
    await inviterTous([...Object.keys(nom).map((source) => ({ genre: 'swn/pj', source })), ...autres]);

    const attendus: Array<[string, string, number | null]> = [
      ['swn/pj', 'rhea-maddox', avecPortrait === 'rhea-maddox' ? propre : illu],
      ['swn/pj', 'le-butor', avecPortrait === 'le-butor' ? propre : illu],
      ['swn/pnj', 'rhea-maddox', null],
      ['swn/vaisseau', 'le-butor', null],
    ];
    const paquet = await w.paquet();
    const cles: string[] = [];
    for (const [genre, source, image] of attendus) {
      const p = await de(genre, source);
      cles.push(p.cle);
      const enPreparation = p.portrait ? Number(/\/fichiers\/(\d+)/.exec(p.portrait)![1]) : null;
      assert.deepEqual([enPreparation, paquet.portraits[p.cle] ?? null], [image, image === null ? null : String(image)], `${genre} ${source}`);
    }
    await commande(w, 'table/socle:ouvrir', {}, 1);
    let n = 1;
    for (const [i, [genre, source, image]] of attendus.entries()) {
      await commande(w, 'table/fil:montrer', { vue: { genre: 'portrait', participant: cles[i] } }, (n += 1));
      const { vue } = (await w.ok('antor', 'GET', `${w.S}/vue?role=affichage`)).vue;
      if (image === null) assert.equal(vue.media ?? null, null, `écran des joueurs ${genre} ${source}`);
      else {
        const octets = await w.req('antor', 'GET', `${w.S}/vue/medias/${vue.media}`);
        // The character's own file (png(16): the length of its key) or the sheet's illustration (png(7)).
        assert.deepEqual([octets.statusCode, octets.rawPayload.equals(png(image === propre ? 16 : 7))], [200, true], `écran des joueurs ${genre} ${source}`);
      }
    }
  });
}
