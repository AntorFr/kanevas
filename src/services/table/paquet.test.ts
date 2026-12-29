// The package of a session: what the app plays from without the server.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const racine = mkdtempSync(join(tmpdir(), 'kanevas-paquet-'));
process.env.ATTACHMENTS_DIR = racine;
const { emporter, erreur, monde, poserFil } = await import('./monde-essai.js');
const { ADRESSE_MEDIA_LOCALE, avecHachages, construirePaquet, lirePaquet } = await import('./paquet.js');
const { contributionsActives } = await import('./gardes.js');
const { MondeJournal } = await import('./monde-journal.js');
const { ouvrirJournal, rangerAnnexe } = await import('./journal.js');
const { poserElements } = await import('./elements.js');
const S = await import('./seances.js');
const { schemaPaquet } = await import('../../outils/table/seance/paquet.js');
const { empreinte } = await import('../../outils/table/seance/empreinte.js');
const { reglesEssai } = await import('../../outils/table/seance/monde-noyau.js');
const { adresseMediaLocale } = await import('../../../frontend/src/outils/table/seance/donnees/contrat.js');
const { deposerSon, poserSonsDeSection } = await import('../sons.js');
const { ajouterFichier, choisirIllustration } = await import('../fichiers.js');
const { ecrireContenu } = await import('../sections.js');

const PERDU = { code: 'introuvable', detail: undefined, champ: undefined, index: undefined, message: 'Page introuvable.' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const octets = (nom: string): Buffer => Buffer.concat([PNG, Buffer.from(nom)]);
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const moteur = { regles: () => reglesEssai() };

/** A session with two scenes: a text that shows an image and plays a sound, an element of no scene that shows another one. */
async function prepare() {
  const m = monde();
  const corpsSon = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
  const son = (n: number, nom: string, type: 'fond' | 'bruitage') => deposerSon(m.db, m.mj, m.u, Readable.from([corpsSon(n)]), nom, { type, visibilite: 'mj' }, racine);
  const [foule, sirene] = [await son(1, 'Foule', 'fond'), await son(2, 'Sirène', 'bruitage')];
  const [quai] = m.balise.sections;
  const image = (nom: string) => ajouterFichier(m.db, m.mj, m.u, Readable.from([octets(nom)]), nom, { ou: 'mediatheque' }, racine);
  const [plan, garde, visage, lieu] = [await image('plan.png'), await image('garde.png'), await image('visage.png'), await image('lieu.png')];
  // Laid by the import, so with a key; the others have none and are named by their id.
  m.db.prepare("UPDATE fichiers SET cle_origine = 'img:visage' WHERE id = ?").run(visage.id);
  choisirIllustration(m.db, m.mj, m.u, m.lieu.id, lieu.id);
  poserSonsDeSection(m.db, m.mj, m.u, m.balise.id, quai!.id, [{ son: foule.cle, gainDb: -6, boucle: true }]);
  const { version } = m.db.prepare('SELECT version FROM sections WHERE id = ?').get(quai!.id) as { version: number };
  ecrireContenu(m.db, m.mj.compteId, m.u, m.balise.id, quai!.id, `Le quai.\n\n![Le plan](fichier:${plan.id})\n\n[La sirène](son:cle:${sirene.cle})\n\n[Forcer](jet:adresse:8)`, version);
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Le soir' });
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios: [{ fiche: m.balise.cle }] });
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 2, scenes: [{ cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'pause', titre: 'Une pause' }] });
  S.poserParticipants(m.db, m.mj, m.u, 'soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }] });
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: [
    { cle: 'alerte', genre: 'action', section: 'le-relais', forme: 1, donnees: { libelle: 'L’alerte', effets: [{ effet: 'montrer', vue: { genre: 'image', image: String(garde.id) } }, { effet: 'montrer', vue: { genre: 'portrait', fiche: m.lieu.cle } }] } },
    { cle: 'renfort', genre: 'jeu/duel', section: 'le-quai', forme: 2, donnees: { titre: 'Le renfort', lignes: [{ cle: 'a', profil: 'vigile' }] } },
  ] });
  return { m, foule, sirene, plan, garde, visage, lieu, corpsSon, lire: () => lirePaquet(m.db, moteur, m.mj, m.u, 'soir', racine) };
}

test('le paquet porte tout ce qu’il faut pour jouer, et passe son schéma', async () => {
  const { m, foule, sirene, plan, garde, lieu, corpsSon, lire } = await prepare();
  const p = schemaPaquet.parse(await lire());
  assert.deepEqual([p.version_format, p.seance.cle, p.seance.statut, p.scenes.map((s) => s.cle), p.elements.map((e) => e.cle)], [1, 'soir', 'preparee', ['quai', 'pause'], ['alerte', 'renfort']]);
  assert.deepEqual(p.participants.map((x) => Object.keys(x).sort()), [['cle', 'genre', 'nom', 'pid']], 'ni source ni compte');
  assert.deepEqual(p.portraits, { [m.lieu.cle]: String(lieu.id) }, 'la fiche citée, et personne sans portrait');
  assert.deepEqual(p.univers, m.db.prepare('SELECT nom FROM univers WHERE id = ?').get(m.u), 'l’écran d’attente le dit');
  assert.ok(schemaPaquet.safeParse({ ...p, univers: undefined }).success, 'un paquet d’avant se lit encore');
  assert.deepEqual(p.reserve.map((r) => r.source), ['noor-castellan']);
  assert.deepEqual(p.contributions, { 'jeu/regles': { jets: ['adresse'] } });
  assert.deepEqual(p.modules[0], { cle: 'table/socle', regles: 1, forme: 1 });
  assert.ok(p.modules.some((x) => x.cle === 'table/fil'));
  assert.deepEqual(p.journal, { dernier_rang: 0, entrees: [] });

  const [quai] = p.scenes;
  const media = (s: string) => p.medias.find((x) => x.sha256 === s);
  assert.deepEqual(quai!.sons, [
    { cle: foule.cle, nom: 'Foule', media: sha(corpsSon(1)), lecture: 'fond', boucle: true, gain_db: -6 },
    { cle: sirene.cle, nom: 'Sirène', media: sha(corpsSon(2)), lecture: 'bruitage', boucle: false, gain_db: 0 },
  ], 'un son joué par le texte part avec la scène');
  assert.deepEqual(media(sha(corpsSon(1))), { sha256: sha(corpsSon(1)), taille: 43, type: 'audio/mpeg', extension: 'mp3', adresse: `/api/v1/univers/${m.u}/sons/${foule.cle}/fichier` });
  assert.ok(quai!.html.includes(`src="${ADRESSE_MEDIA_LOCALE}${sha(octets('plan.png'))}"`), quai!.html);
  assert.ok(!quai!.html.includes('/api/'), 'plus aucune adresse du site');
  assert.match(quai!.html, /data-lien="jet" data-cle="adresse"/);
  assert.deepEqual(media(sha(octets('plan.png'))), { sha256: sha(octets('plan.png')), taille: octets('plan.png').length, type: 'image/png', extension: 'png', adresse: `/api/v1/univers/${m.u}/fichiers/${plan.id}/contenu` });
  // Cited by an element of a section no scene shows, and the picture of a sheet: no scene lists them.
  assert.deepEqual(p.fichiers.map((f) => [f.cle, f.media]), [[String(garde.id), sha(octets('garde.png'))], [String(lieu.id), sha(octets('lieu.png'))]]);
  for (const f of p.fichiers) assert.ok(media(f.media), f.cle);
  assert.equal(new Set(p.medias.map((x) => x.sha256)).size, p.medias.length);
});

test('l’adresse d’un média dans le texte est celle que l’app sert', () => {
  assert.equal(`${ADRESSE_MEDIA_LOCALE}${'a'.repeat(64)}`, adresseMediaLocale('a'.repeat(64)));
});

test('les portraits de ceux que la séance peut voir partent avec elle, pas ceux du reste du catalogue', async () => {
  const { m, visage, plan, lire } = await prepare();
  const outil = contributionsActives(m.db, m.u)[0]!.seance;
  const avant = outil.descendre;
  try {
    outil.descendre = () => ({ jets: ['adresse'], profils: { vigile: { nom: 'Vigile', donnees: { portrait: 'img:visage' } }, inconnu: { donnees: { portrait: String(plan.id) } } } });
    const p = await lire();
    assert.deepEqual(p.fichiers.filter((f) => f.cle === 'img:visage'), [{ cle: 'img:visage', media: sha(octets('visage.png')), nom: visage.nom }]);
    assert.ok(!Object.hasOwn(p.portraits!, 'heros.ilse-varn'));
    assert.ok(!p.fichiers.some((f) => f.cle === String(plan.id)), 'personne ne nomme cet autre profil');
    // The picture a character carries is named by its id in its own history.
    poserFil(m, 'soir', {});
    m.db.prepare("INSERT INTO seance_etats (seance_id, espace, module, forme, etat, pli, depart, modifie_le) SELECT id, 'entite:heros.ilse-varn', 'jeu/heros', 1, ?, '{}', '{}', '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = 'soir'")
      .run(JSON.stringify({ histoire: { identite: { portrait: plan.id } } }));
    const jouee = await lire();
    assert.ok(jouee.fichiers.some((f) => f.cle === String(plan.id)));
    assert.equal(jouee.portraits!['heros.ilse-varn'], String(plan.id), 'le portrait dit de qui il est');
    for (const cle of Object.values(jouee.portraits!)) assert.ok(jouee.fichiers.some((f) => f.cle === cle), cle);
  } finally { outil.descendre = avant; }
});

test('une scène d’un scénario annexe porte dans le paquet la section que nomment ses éléments', async () => {
  const { m, lire } = await prepare();
  S.poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 4, scenarios: [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }] });
  S.poserScenes(m.db, m.mj, m.u, 'soir', { version_lue: 5, scenes: [{ cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'comptoir', titre: 'Le comptoir', fiche: m.dette.cle, section: 'le-comptoir' }] });
  poserElements(m.db, m.mj, m.u, { scenario: m.dette.cle }, { elements: [{ cle: 'creancier', genre: 'hote', section: 'le-comptoir', forme: 1, donnees: { fiche: m.lieu.cle } }] });
  const p = schemaPaquet.parse(await lire());
  assert.deepEqual(p.scenes.map((s) => s.section), ['le-quai', 'dette.le-comptoir']);
  assert.equal(p.elements.find((e) => e.cle === 'dette.creancier')!.section, p.scenes[1]!.section);
  assert.ok(p.scenes.every((s) => s.sons.every((x) => x.nom !== undefined && x.nom !== x.cle)), 'chaque son porte son nom');
});

test('l’empreinte est celle du paquet sans elle-même ni la version du site, la même tant que rien ne change', async () => {
  const { m, lire } = await prepare();
  const p = await lire();
  const { empreinte: dite, version_kanevas: _v, ...reste } = p;
  assert.equal(dite, empreinte(reste), 'la page la recalcule avec sa propre fonction');
  assert.deepEqual(await lire(), p);
  S.poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Un autre soir', version_lue: 4 });
  assert.notEqual((await lire()).empreinte, dite);
});

test('un fichier sans empreinte en colonne est haché, un fichier disparu du disque est dans les manques', async () => {
  const { m, garde, lire } = await prepare();
  const p = await lire();
  m.db.prepare('UPDATE fichiers SET empreinte = NULL').run();
  assert.ok('aHacher' in construirePaquet(m.db, moteur, m.mj, m.u, 'soir', new Map()));
  assert.deepEqual(await lire(), p, 'le même paquet');
  const { disque } = m.db.prepare('SELECT disque FROM fichiers WHERE id = ?').get(garde.id) as { disque: string };
  rmSync(join(racine, disque));
  const autre = mkdtempSync(join(tmpdir(), 'kanevas-paquet-vide-'));
  const sans = await avecHachages<{ paquet: typeof p }>((connus) => construirePaquet(m.db, moteur, m.mj, m.u, 'soir', connus), autre);
  assert.ok(sans.paquet.manques.some((x) => x.quoi === 'image' && x.cle === String(garde.id)));
  assert.ok(!sans.paquet.fichiers.some((f) => f.cle === String(garde.id)));
  assert.ok(schemaPaquet.safeParse(sans.paquet).success);
});

test('un affichage cité part avec son archive et son manifeste', async () => {
  const { m, plan, lire } = await prepare();
  m.db.prepare("INSERT INTO seance_artefacts (univers_id, cle, fichier_id, manifeste, contenu, modifie_le) VALUES (?, 'portique', ?, ?, '[]', '2031-01-01T00:00:00.000Z')").run(m.u, plan.id, JSON.stringify({ v: 1 }));
  assert.deepEqual((await lire()).artefacts, [], 'personne ne le cite');
  poserFil(m, 'soir', { artefacts: { portique: { etat: {}, branches: {} } } });
  assert.deepEqual((await lire()).artefacts, [{ cle: 'portique', media: sha(octets('plan.png')), manifeste: { v: 1 }, contenu: [] }]);
});

test('le journal entier et les états partent tels qu’ils sont rangés, entrées illisibles comprises', async () => {
  const m = new MondeJournal().enDuel();
  m.coup('j.lise');
  rangerAnnexe(m.db, ouvrirJournal(m.db, m.seance, '2030-01-10T00:00:00.000Z').id, [{ bail: 'b1', n: 1, texte: 'du bruit', public: null, recuLe: '2030-01-10T00:00:00.000Z' }], { compteId: m.antor });
  const avant = m.photo();
  const p = schemaPaquet.parse(await lirePaquet(m.db, m.moteur, { compteId: m.antor }, m.u, m.cle, racine));
  assert.equal(p.journal.dernier_rang, p.journal.entrees.length);
  assert.deepEqual(p.journal.entrees.at(-1), { rang: p.journal.dernier_rang, entree: 'du bruit', public: null, pliee: false, sorte: 'table/socle:illisible' });
  assert.ok(!('pliee' in p.journal.entrees[0]!));
  assert.deepEqual(Object.keys(p.etats).sort(), m.lignes<{ espace: string }>('SELECT espace FROM seance_etats ORDER BY espace').map((l) => l.espace));
  assert.deepEqual(m.photo(), avant, 'descendre n’écrit rien');
});

test('le paquet n’existe que pour un MJ hors mode joueur, emportée ou non', async () => {
  const { m, lire } = await prepare();
  poserFil(m, 'soir', {});
  emporter(m, 'soir');
  assert.equal((await lire()).seance.statut, 'ouverte');
  for (const a of [m.joueuse, m.etranger, m.enJoueur]) assert.deepEqual(erreur(() => construirePaquet(m.db, moteur, a, m.u, 'soir', new Map())), PERDU);
  assert.deepEqual(erreur(() => construirePaquet(m.db, moteur, m.mj, m.u, 'inconnue', new Map())), PERDU);
});
