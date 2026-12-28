// The deposit of an animated display: what an archive must be, what its manifest must say, the version, and an archive replaced.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { after, test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const racine = mkdtempSync(join(tmpdir(), 'kanevas-artefacts-'));
process.env.ATTACHMENTS_DIR = racine;
after(() => rmSync(racine, { recursive: true, force: true }));
const { erreur, monde } = await import('./monde-essai.js');
const { deposerArtefact, lireFichierArtefact, listerArtefacts, retirerArtefact } = await import('./artefacts.js');
const { affichageTient } = await import('./archive-artefact.js');
const { lireManques } = await import('./manques.js');
const { poserElements } = await import('./elements.js');
const { ajouterFichier } = await import('../fichiers.js');
const { archiveEssai, FICHIERS_ESSAI, zipEssai } = await import('../../outils/table/archive-essai.js');
const { MANIFESTE_EXEMPLE } = await import('../../outils/table/seance/exemples/seance-exemple.js');
const { schemaArtefactLu } = await import('../../outils/table/seance/portes.js');
const { reglerArtefact } = await import('../../outils/table/seance/effets.js');
const { poserSeance, poserScenarios } = await import('./seances.js');

type Monde = ReturnType<typeof monde>;
/** An archive in the library, under its id. */
async function ranger(m: Monde, octets: Buffer, nom = 'tableau.zip'): Promise<string> {
  return String((await ajouterFichier(m.db, m.mj, m.u, Readable.from([octets]), nom, { ou: 'mediatheque' })).id);
}
const M = MANIFESTE_EXEMPLE;
const etat = (props: object, plus: object = {}) => ({ type: 'object', additionalProperties: false, properties: props, ...plus });

test('déposer : le manifeste, les fichiers et leur empreinte ; un dépôt rejoué ne change rien, un autre fait monter la version', async () => {
  const m = monde();
  const fichier = await ranger(m, archiveEssai());
  const lu = deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier });
  assert.ok(schemaArtefactLu.safeParse(lu).success);
  assert.deepEqual([lu.cle, lu.fichier, lu.version, lu.manifeste.nom], ['tableau', fichier, 1, 'Tableau de course']);
  assert.deepEqual(lu.contenu.map((f) => [f.chemin, f.type]), [
    ['index.html', 'text/html'], ['manifeste.json', 'application/json'], ['style/tableau.css', 'text/css'], ['tableau.js', 'text/javascript'],
  ]);
  assert.deepEqual(listerArtefacts(m.db, m.mj, m.u).artefacts, [lu]);
  assert.deepEqual(deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier, version_lue: 1 }), lu);
  const autre = await ranger(m, archiveEssai({ ...M, nom: 'Tableau d’honneur' }));
  assert.deepEqual([erreur(() => deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier: autre }))].map((e) => [e.code, e.detail]), [['conflit', 'artefact_existant']]);
  const change = deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier: autre, version_lue: 1 });
  assert.deepEqual([change.version, change.manifeste.nom], [2, 'Tableau d’honneur']);
  assert.equal(erreur(() => deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier, version_lue: 1 })).detail, 'artefact_perime');
  assert.equal(erreur(() => deposerArtefact(m.db, m.mj, m.u, 'inconnu', { fichier, version_lue: 1 })).code, 'introuvable');
  retirerArtefact(m.db, m.mj, m.u, 'tableau');
  assert.deepEqual(listerArtefacts(m.db, m.mj, m.u).artefacts, []);
});

test('l’ordre des champs est une liste : celui du manifeste, ou celui que l’auteur écrit, complété', async () => {
  const m = monde();
  const ordre = async (e: object) => {
    const fichier = await ranger(m, archiveEssai({ v: 1, nom: 'T', entree: 'index.html', etat: e }));
    return (deposerArtefact(m.db, m.mj, m.u, `t${fichier}`, { fichier }).manifeste.etat as { ordre: string[] }).ordre;
  };
  const props = { zone: { type: 'string' }, alerte: { type: 'boolean' }, manche: { type: 'integer' } };
  assert.deepEqual(await ordre(etat(props)), ['zone', 'alerte', 'manche']);
  assert.deepEqual(await ordre(etat(props, { ordre: ['manche'] })), ['manche', 'zone', 'alerte']);
  await assert.rejects(ordre(etat(props, { ordre: ['manche', 'autre'] })), /etat\.ordre doit être la liste des champs/);
});

test('ce qui ne va pas dans une archive ou dans son manifeste est refusé au dépôt, en disant quoi, et rien n’est écrit', async () => {
  const m = monde();
  const refus = async (octets: Buffer): Promise<string[]> => {
    const fichier = await ranger(m, octets);
    const e = erreur(() => deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier }));
    assert.deepEqual([e.code, e.champ], ['invalide', 'fichier'], e.message);
    return [e.detail!, e.message];
  };
  const archive = async (octets: Buffer, motif: RegExp) => { const [code, message] = await refus(octets); assert.equal(code, 'archive_refusee'); assert.match(message!, motif); };
  const manifeste = async (brut: object, motif: RegExp) => { const [code, message] = await refus(archiveEssai(brut)); assert.equal(code, 'manifeste_refuse', message); assert.match(message!, motif); };

  await archive(Buffer.from('pas une archive'), /« tableau\.zip » ne peut pas être un affichage : ce fichier n’est pas une archive ZIP/);
  await archive(zipEssai([{ chemin: 'index.html', octets: 'x' }]), /il n’y a pas de « manifeste\.json » à la racine/);
  await archive(zipEssai([{ chemin: 'tableau/manifeste.json', octets: JSON.stringify(M) }, { chemin: 'tableau/index.html', octets: 'x' }]), /« tableau\/manifeste\.json » doit être à la racine/);
  await archive(archiveEssai(M, { ...FICHIERS_ESSAI, 'sirene.mp3': 'x' }), /« sirene\.mp3 » n’est pas d’un genre/);
  const [code, message] = await refus(zipEssai([{ chemin: 'manifeste.json', octets: '{ v: 1' }]));
  assert.deepEqual([code, /JSON/.test(message!)], ['manifeste_refuse', true]);

  await manifeste({ ...M, sons: [] }, /champ inconnu : sons/);
  await manifeste({ ...M, v: 2 }, /v:/);
  await manifeste({ ...M, entree: 'autre.html' }, /« autre\.html » n’est pas dans l’archive/);
  await manifeste({ ...M, entree: 'tableau.js' }, /n’est pas une page HTML/);
  await manifeste({ ...M, reserve_mj: ['tricheur'] }, /reserve_mj/);
  await manifeste({ ...M, etat_depart: { classement: [], tour: -1 } }, /etat_depart ne suit pas le schéma/);
  await manifeste({ ...M, etat_depart: { classement: [] } }, /etat_depart ne suit pas le schéma/);
  await manifeste({ ...M, reglages: etat({ titre: { type: 'phrase' } }) }, /reglages\.titre ne se lit pas/);
  await manifeste({ ...M, reglages: etat({ titre: { type: 'string' } }, { required: ['sous_titre'] }) }, /reglages\.required cite « sous_titre »/);

  const fichier = await ranger(m, archiveEssai());
  assert.equal(erreur(() => deposerArtefact(m.db, m.mj, m.u, 'Tableau.Un', { fichier })).detail, 'cle_invalide');
  assert.equal(erreur(() => deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier: 'absent' })).detail, 'fichier_inconnu');
  assert.equal(erreur(() => deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier, nom: 'x' })).champ, 'nom');
  for (const qui of [m.joueuse, m.etranger, m.enJoueur]) assert.equal(erreur(() => deposerArtefact(m.db, qui, m.u, 'tableau', {})).code, 'introuvable');
  assert.deepEqual(listerArtefacts(m.db, m.mj, m.u).artefacts, []);
});

test('un manifeste déposé se joue : le noyau écrit son état, et refuse ce qui sort du schéma', async () => {
  const m = monde();
  const { manifeste } = deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier: await ranger(m, archiveEssai()) });
  const p = { elements: [], scenes: [], artefacts: [{ cle: 'tableau', manifeste: manifeste as unknown as typeof M }] } as unknown as Parameters<typeof reglerArtefact>[0];
  const fil = { artefacts: {} } as unknown as Parameters<typeof reglerArtefact>[1];
  assert.ok('ecarts' in reglerArtefact(p, fil, { artefact: 'tableau', etat: { tour: 2 } }));
  assert.ok('refus' in reglerArtefact(p, fil, { artefact: 'tableau', etat: { tour: 'deux' } }));
});

test('une archive remplacée dans la médiathèque ne sert plus rien tant qu’elle n’est pas redéposée, et la préparation le dit', async () => {
  const m = monde();
  const fichier = await ranger(m, archiveEssai());
  deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier });
  poserSeance(m.db, m.mj, m.u, 'soir', { titre: 'Soir' });
  poserScenarios(m.db, m.mj, m.u, 'soir', { version_lue: 1, scenarios: [{ fiche: m.balise.cle }] });
  poserElements(m.db, m.mj, m.u, { scenario: m.balise.cle }, { elements: [
    { cle: 'montrer-tableau', genre: 'action', forme: 1, donnees: { libelle: 'Le tableau', effets: [{ effet: 'montrer', vue: { genre: 'artefact', artefact: 'tableau', reglages: {} } }] } },
  ] });
  const manques = () => lireManques(m.db, m.mj, m.u, 'soir').manques.filter((x) => x.quoi === 'artefact').map((x) => x.cle);
  assert.deepEqual([affichageTient(m.db, m.u, 'tableau'), manques()], [true, []]);
  const script = () => lireFichierArtefact(m.db, m.mj, m.u, { cle: 'tableau' }, 'tableau.js').octets.toString();
  assert.equal(script(), FICHIERS_ESSAI['tableau.js']);

  // The library gives the same file other bytes: the row stays, the stored name changes.
  const neuf = await ranger(m, archiveEssai(M, { ...FICHIERS_ESSAI, 'tableau.js': '// neuf' }));
  const disque = m.db.prepare('SELECT disque FROM fichiers WHERE id = ?').pluck().get(Number(neuf)) as string;
  m.db.prepare("UPDATE fichiers SET disque = 'x' WHERE id = ?").run(Number(neuf));
  m.db.prepare('UPDATE fichiers SET disque = ? WHERE id = ?').run(disque, Number(fichier));
  assert.equal(erreur(script).code, 'introuvable');
  assert.deepEqual([affichageTient(m.db, m.u, 'tableau'), manques()], [false, ['tableau']]);
  assert.equal(deposerArtefact(m.db, m.mj, m.u, 'tableau', { fichier, version_lue: 1 }).version, 2);
  assert.deepEqual([script(), manques()], ['// neuf', []]);
});
