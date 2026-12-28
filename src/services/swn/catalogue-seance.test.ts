// The catalogue of the combat profiles (session model § 6.1, § 6.2): import in two passes, inheritance, weapons, links to the
// lore, and what a reader of a sheet receives. Invented data only.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;

const { element, mondeSeance, NU, retraitsDEssai } = await import('./monde-seance.js');
const { composerCatalogue, natureProfils, OUTIL_SEANCE, partProfils, profilsDeFiche } = await import('./catalogue-seance.js');
const c = await import('../catalogues.js');
const { changerCleFiche } = await import('../cles.js');
const { supprimerFiche } = await import('../fiches.js');
const { PROFILS_EXEMPLE } = await import('../../outils/swn/seance/exemples/seance-exemple.js');
const { verifierDeclaration } = await import('../../outils/declaration.js');
const { swn } = await import('../../outils/swn/index.js');

const cles = (r: { refus: { cle: string }[] }) => r.refus.map((x) => x.cle);
const code = (fn: () => unknown) => { try { fn(); } catch (e) { return (e as { code: string }).code; } return assert.fail('aucune erreur levée'); };
const lireTout = (m: ReturnType<typeof mondeSeance>) => c.resoudreElements(m.db, m.u, OUTIL_SEANCE, 'profils').map((e) => e.cle).sort();

test('la déclaration tient, avec ce catalogue', () => {
  verifierDeclaration({ ...swn, outils: swn.outils.map((o) => (o.cle === OUTIL_SEANCE ? { ...o, catalogue: composerCatalogue([natureProfils], retraitsDEssai) } as never : o)) });
});

test('les profils de la séance d\'exemple entrent au catalogue, leurs armes connues', () => {
  const m = mondeSeance();
  const armes = ['fusil-du-relais', 'pistolet-court'].map((cle) => ({ cle, nom: cle, donnees: { categorie: 'arme_distance', degats: '1d8' } }));
  c.appliquerCatalogue(m.db, m.mj, m.systeme, 'swn/personnages', { catalogue: 'swn/personnages', version: 'e1', equipement: armes });
  const r = m.importer(Object.entries(PROFILS_EXEMPLE).map(([cle, e]) => ({ cle, ...e })));
  assert.deepEqual(r.refus, []);
  assert.equal(r.natures.profils!.ajoutes, 2);
  assert.equal(m.importer(Object.entries(PROFILS_EXEMPLE).map(([cle, e]) => ({ cle, ...e }))).natures.profils!.inchanges, 2);
});

test('l\'héritage dans un même lot vaut dans les deux sens : l\'héritier avant sa base, quatre profils de suite', () => {
  const m = mondeSeance();
  const r = m.importer([element('d', { base: 'c' }), element('c', { base: 'b' }), element('b', { base: 'a' }), element('a', NU)]);
  assert.deepEqual(r.refus, []);
  assert.deepEqual(lireTout(m), ['a', 'b', 'c', 'd']);
});

test('un profil refusé entraîne ceux qui s\'appuient sur lui, où qu\'ils soient, dans l\'ordre du fichier', () => {
  const m = mondeSeance();
  m.equiper();
  const r = m.importer([
    element('petit-fils', { base: 'fils' }), element('fils', { base: 'pere' }),
    element('pere', { ...NU, actions: [{ cle: 'x', nom: 'X', t: 'arme', arme: 'arme-fantome' }] }),
    element('seul', NU), element('forme', { ...NU, dv: 'beaucoup' as never }), element('neveu', { base: 'forme' }),
  ]);
  assert.deepEqual(cles(r), ['petit-fils', 'fils', 'pere', 'forme', 'neveu']);
  assert.deepEqual(r.refus.map((x) => [x.champ, x.raison]), [
    ['donnees.base', 'profil inconnu : pere'], ['donnees.base', 'profil inconnu : pere'],
    ['donnees.actions.0.arme', 'élément inconnu : equipement/arme-fantome'], ['donnees.dv', 'nombre attendu'], ['donnees.base', 'profil inconnu : forme'],
  ]);
  assert.deepEqual(lireTout(m), ['seul']);
});

test('une boucle dans le lot et une chaîne trop longue à cheval sur le stock sont refusées', () => {
  const m = mondeSeance();
  assert.deepEqual(cles(m.importer([element('a', { base: 'b' }), element('b', { base: 'a' })])), ['a', 'b']);
  assert.deepEqual(m.importer([element('a', NU), element('b', { base: 'a' }), element('c', { base: 'b' })]).refus, []);
  const r = m.importer([element('e', { base: 'd' }), element('d', { base: 'c' })]);
  assert.deepEqual(r.refus, [{ nature: 'profils', cle: 'e', champ: 'donnees.base', raison: 'héritage trop long : 4 profils au plus' }]);
});

test('un univers hérite d\'un profil du système ; retiré, il n\'est plus une base', () => {
  const m = mondeSeance();
  m.importer([element('soldat', NU)], m.systeme);
  assert.deepEqual(m.importer([element('garde', { base: 'soldat' })]).refus, []);
  c.retirerElement(m.db, m.mj, m.u, OUTIL_SEANCE, 'profils', 'soldat', { retire: true });
  assert.deepEqual(cles(m.importer([element('garde', { base: 'soldat', ca: 14 })])), ['garde']);
});

test('un profil sans formule dans un effet de dégâts est refusé, avec son chemin ; un champ d\'un autre genre aussi', () => {
  const m = mondeSeance();
  const r = m.importer([
    element('a', { ...NU, actions: [{ cle: 'x', nom: 'X', t: 'pouvoir', cible: 'une', effets: [{ t: 'degats' }] }] as never }),
    element('b', { ...NU, actions: [{ cle: 'x', nom: 'X', t: 'arme', arme: 'x', degats: '1d6' }] as never }),
  ]);
  assert.deepEqual(r.refus.map((x) => [x.cle, x.champ, x.raison]), [['a', 'donnees.actions.0.effets.0.formule', 'forme inattendue'], ['b', 'donnees.actions.0.degats', 'champ inconnu']]);
});

test('les armes et le butin se vérifient au catalogue des personnages ; catalogue vide, c\'est signalé et ça passe', () => {
  const m = mondeSeance();
  const p = element('g', { ...NU, actions: [{ cle: 'fusil', nom: 'Fusil', t: 'arme', arme: 'fusil-d-essai' }], butin: [{ nom: 'Corde', objet: 'corde-d-essai' }] });
  const vide = m.importer([p]);
  assert.deepEqual(vide.refus, []);
  assert.deepEqual(vide.signalements?.map((s) => s.champ), ['donnees.actions.0.arme', 'donnees.butin.0.objet']);
  m.equiper();
  const plein = m.importer([p]);
  assert.deepEqual([plein.refus, plein.signalements], [[], undefined]);
  c.retirerElement(m.db, m.mj, m.u, 'swn/personnages', 'equipement', 'corde-d-essai', { retire: true });
  assert.deepEqual(m.importer([p]).refus, [{ nature: 'profils', cle: 'g', champ: 'donnees.butin.0.objet', raison: 'élément inconnu : equipement/corde-d-essai' }]);
});

test('un second profil sur la même fiche est refusé : dans le lot, dans le stock, sous une ancienne clé', () => {
  const m = mondeSeance();
  const f = m.fiche('Rhea Maddox', true);
  const r = m.importer([element('rhea', { ...NU, fiche: f.cle }), element('rhea-bis', { ...NU, fiche: f.cle })]);
  assert.deepEqual(r.refus, [{ nature: 'profils', cle: 'rhea-bis', champ: 'donnees.fiche', raison: 'cette fiche a déjà un profil : rhea' }]);
  assert.deepEqual(cles(m.importer([element('rhea-ter', { ...NU, fiche: f.cle })])), ['rhea-ter']);
  assert.deepEqual(m.importer([element('rhea', { ...NU, ca: 14, fiche: f.cle })]).refus, [], 'le même profil se réimporte');
  changerCleFiche(m.db, m.mj, m.u, f.id, 'personnage:rhea-la-grande');
  assert.deepEqual(cles(m.importer([element('rhea-ter', { ...NU, fiche: 'personnage:rhea-la-grande' })])), ['rhea-ter']);
  assert.deepEqual(m.importer([element('rhea', NU), element('rhea-ter', { ...NU, fiche: f.cle })]).refus, [], 'le lot qui déplace le lien passe');
});

test('une clé de fiche absente est ignorée et signalée, sans rien casser ; supprimée ensuite, la lecture tient', () => {
  const m = mondeSeance();
  const f = m.fiche('Relais Kestrel', true, 'lieu');
  const r = m.importer([element('garde', { ...NU, appartient: ['faction:nulle-part', f.cle] }), element('chef', { ...NU, fiche: 'personnage:personne' })]);
  assert.deepEqual(r.refus, []);
  assert.deepEqual(r.signalements, [
    { nature: 'profils', cle: 'garde', champ: 'donnees.appartient.0', raison: 'fiche inconnue, lien ignoré : faction:nulle-part' },
    { nature: 'profils', cle: 'chef', champ: 'donnees.fiche', raison: 'fiche inconnue, lien ignoré : personnage:personne' },
  ]);
  assert.equal(r.natures.profils!.ajoutes, 2);
  assert.deepEqual(profilsDeFiche(m.db, m.mj, m.u, f.cle).rattaches.map((p) => p.cle), ['garde']);
  supprimerFiche(m.db, m.mj, m.u, f.id);
  assert.equal(code(() => profilsDeFiche(m.db, m.mj, m.u, f.cle)), 'introuvable');
  assert.deepEqual(lireTout(m), ['chef', 'garde']);
});

test('un lien nomme une fiche par sa clé, jamais par son numéro', () => {
  const m = mondeSeance();
  const f = m.fiche('Relais', true, 'lieu');
  assert.equal(m.importer([element('g', { ...NU, appartient: [String(f.id)] })]).signalements?.length, 1);
});

test('une fiche montre son profil et ceux qui s\'y rattachent ; le MJ lit les chiffres, une joueuse un nom et un résumé', () => {
  const m = mondeSeance();
  const rhea = m.fiche('Rhea Maddox', true);
  const relais = m.fiche('Relais Kestrel', true, 'lieu');
  m.importer([{ ...element('rhea', { ...NU, fiche: rhea.cle, appartient: [relais.cle] }, 'Rhea'), resume: 'Tient le relais' }, element('garde', { ...NU, appartient: [relais.cle] }, 'Garde')]);
  assert.equal(code(() => profilsDeFiche(m.db, m.joueuse, m.u, rhea.cle)), 'introuvable', 'l\'outil n\'est pas montré aux joueurs');
  m.montrerAuxJoueurs();
  const vu = profilsDeFiche(m.db, m.joueuse, m.u, rhea.cle);
  assert.deepEqual(vu, { fiche: { cle: 'rhea', nom: 'Rhea', resume: 'Tient le relais' }, rattaches: [] });
  assert.deepEqual(profilsDeFiche(m.db, m.joueuse, m.u, relais.cle).rattaches.map((p) => p.cle), ['garde', 'rhea']);
  const mj = profilsDeFiche(m.db, m.mj, m.u, String(rhea.id));
  assert.deepEqual([mj.fiche?.donnees?.ca, mj.fiche?.origine, mj.fiche?.version], [12, 'univers', 1]);
  assert.equal(code(() => profilsDeFiche(m.db, m.etranger, m.u, rhea.cle)), 'introuvable');
});

test('un lecteur ne reçoit pas un profil rattaché à une fiche qu\'il ne lit pas, ni leur nombre', () => {
  const m = mondeSeance();
  const relais = m.fiche('Relais Kestrel', true, 'lieu');
  const secrete = m.fiche('La Main grise', false, 'faction');
  const cache = m.fiche('L\'espion', false);
  m.importer([
    element('garde', { ...NU, appartient: [relais.cle] }), element('taupe', { ...NU, appartient: [relais.cle, secrete.cle] }),
    element('espion', { ...NU, fiche: cache.cle, appartient: [relais.cle] }), element('masque', { ...NU, appartient: [relais.cle] }),
  ]);
  const { version } = c.lireElement(m.db, m.u, OUTIL_SEANCE, 'profils', 'masque');
  c.masquerElement(m.db, m.mj, m.u, OUTIL_SEANCE, 'profils', 'masque', { masque: true, version });
  m.montrerAuxJoueurs();
  const octets = JSON.stringify(profilsDeFiche(m.db, m.joueuse, m.u, relais.cle));
  assert.equal(octets, '{"fiche":null,"rattaches":[{"cle":"garde","nom":"garde","resume":"garde"}]}');
  assert.equal(code(() => profilsDeFiche(m.db, m.joueuse, m.u, secrete.cle)), 'introuvable');
  assert.equal(profilsDeFiche(m.db, m.mj, m.u, relais.cle).rattaches.length, 4);
  assert.equal(profilsDeFiche(m.db, { ...m.mj, modeJoueur: true }, m.u, relais.cle).rattaches.length, 1, 'en mode joueur, un MJ lit comme un joueur');
});

test('la part du paquet : les profils tels qu\'ils sont rangés, la version du catalogue, les armes lues', () => {
  const m = mondeSeance();
  m.importer([element('soldat', NU)], m.systeme, 's1');
  assert.deepEqual(partProfils(m.db, m.u, m.sys), { catalogue: 's1', profils: { soldat: { nom: 'soldat', version: 1, donnees: { v: 1, espece: 'humain', ...NU } } } });
  m.equiper();
  m.importer([element('soldat', { ...NU, ca: 15 })], m.univers, 'u1');
  const p = partProfils(m.db, m.u, m.sys);
  assert.deepEqual([p.catalogue, p.profils.soldat!.donnees.ca], ['u1', 15]);
  assert.deepEqual(p.armes, { 'stylet-d-essai': { nom: 'Stylet d\'essai', degats: '1d4', portee: null }, 'fusil-d-essai': { nom: 'Fusil d\'essai', degats: '1d10', portee: '100/300' } });
});

test('compter, effacer un niveau : les profils et les retraits de l\'univers, pas ceux du système', () => {
  const m = mondeSeance();
  m.importer([element('soldat', NU)], m.systeme);
  m.importer([element('garde', NU)]);
  c.retirerElement(m.db, m.mj, m.u, OUTIL_SEANCE, 'profils', 'soldat', { retire: true });
  const { stockage } = composerCatalogue([natureProfils], retraitsDEssai);
  assert.deepEqual(stockage.compter(m.db, { universId: m.u }), [{ nature: 'profils', nombre: 1 }, { nature: 'retraits', nombre: 1 }]);
  stockage.effacer(m.db, { universId: m.u });
  assert.deepEqual(lireTout(m), ['soldat']);
  assert.equal(code(() => stockage.lirePar(m.db, { universId: m.u }, 'autre', 'x')), 'introuvable');
});

/** The files of `src/` that write this table, tests apart, by its name or by a constant that holds it. */
function ecrivains(table: string): string[] {
  const verbe = '(?:INSERT(?:\\s+OR\\s+\\w+)?\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+';
  const parNom = new RegExp(`${verbe}${table}\\b`);
  const parConstante = new RegExp(`${verbe}\\$\\{TABLE\\}`);
  return (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).filter((f) => {
    const s = readFileSync(join('src', f), 'utf8');
    return parNom.test(s) || (s.includes(`'${table}'`) && parConstante.test(s));
  });
}
test('un seul fichier écrit les profils, un seul l\'état gardé des PNJ', () => {
  assert.deepEqual(ecrivains('swn_catalogue_profils'), [join('services', 'swn', 'catalogue-seance.ts')]);
  assert.deepEqual(ecrivains('swn_pnj_etats'), [join('services', 'swn', 'table-pnj.ts')]);
});
