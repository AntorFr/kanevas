import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { fichierExemple, fichierSysteme, mondeCatalogues } = await import('../monde-catalogues-seance.js');
const { FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE } = await import('./exemples/seance-exemple.js');
const { OUTILS_SEANCE_SWN_ECRITURE, OUTILS_SEANCE_SWN_LECTURE } = await import('./assistant.js');
const { catalogueDe } = await import('../../../services/assistant/catalogue.js');
const { appliquerCatalogue } = await import('../../../services/catalogues.js');

type Monde = Awaited<ReturnType<typeof mondeCatalogues>>;
/** Un vrai client MCP, sur un vrai port, avec un vrai jeton du compte. */
async function client(m: Monde, valeur: string) {
  if (!m.app.server.listening) await m.app.listen({ port: 0, host: '127.0.0.1' });
  const c = new Client({ name: 'essai', version: '1' });
  const url = new URL(`http://127.0.0.1:${(m.app.server.address() as { port: number }).port}/mcp/${m.cle}`);
  await c.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
  const appel = async (name: string, args: Record<string, unknown> = {}) => {
    const r = await c.callTool({ name, arguments: args }) as { isError?: boolean; structuredContent?: { code: string; champ?: string }; content: { text: string }[] };
    return { erreur: r.isError === true, texte: r.content[0]!.text, refus: r.structuredContent };
  };
  const lu = async (name: string, args: Record<string, unknown> = {}): Promise<any> => {
    const r = await appel(name, args);
    assert.equal(r.erreur, false, `${name} : ${r.texte}`);
    return JSON.parse(r.texte);
  };
  return { appel, lu, outils: async () => (await c.listTools()).tools, fermer: () => c.close() };
}
/** Le monde, son catalogue du système, et un agent qui écrit. */
async function avecAgent(faire: (m: Monde, a: Awaited<ReturnType<typeof client>>) => Promise<void>): Promise<void> {
  const m = await mondeCatalogues();
  try {
    await m.equiper();
    appliquerCatalogue(m.db, m.mj, { niveau: 'systeme', id: m.sys }, 'swn/seance', fichierSysteme());
    const a = await client(m, m.jeton('antor', 'ecriture', [], true));
    try { await faire(m, a); } finally { await a.fermer(); }
  } finally { await m.app.close(); }
}
const des = (noms: readonly string[]) => [...noms].sort();
const deCesCatalogues = (noms: string[]) => noms.filter((n) => /^swn_(profil|vaisseau_combat)_/.test(n)).sort();

test('la porte MCP offre lire et écrire à un jeton d’écriture du MJ, lire seulement à un jeton de lecture, rien à une joueuse', async () => {
  const m = await mondeCatalogues();
  try {
    const noms = async (valeur: string) => {
      const c = await client(m, valeur);
      try { return deCesCatalogues((await c.outils()).map((o) => o.name)); } finally { await c.fermer(); }
    };
    assert.deepEqual(await noms(m.jeton('antor', 'ecriture', [], true)), des([...OUTILS_SEANCE_SWN_LECTURE, ...OUTILS_SEANCE_SWN_ECRITURE]));
    assert.deepEqual(await noms(m.jeton('antor', 'lecture', [], true)), des(OUTILS_SEANCE_SWN_LECTURE));
    assert.deepEqual(await noms(m.jeton('lea', 'lecture', [], true)), []);
    m.montrerAuxJoueurs();
    assert.deepEqual(await noms(m.jeton('lea', 'lecture', [], true)), [], 'même l’outil ouvert aux joueurs');
    m.eteindre();
    assert.deepEqual(await noms(m.jeton('antor', 'ecriture', [], true)), [], 'l’outil éteint');
  } finally { await m.app.close(); }
});

test('l’assistant de l’application a les mêmes outils ; aucun paramètre ne nomme un compte, un univers, un rôle ou un niveau', async () => {
  const m = await mondeCatalogues();
  const outils = catalogueDe(m.db, m.mj.compteId, m.u).outils.filter((o) => deCesCatalogues([o.nom]).length > 0);
  assert.deepEqual(des(outils.map((o) => o.nom)), des([...OUTILS_SEANCE_SWN_LECTURE, ...OUTILS_SEANCE_SWN_ECRITURE]));
  for (const o of outils) {
    for (const k of Object.keys(o.schema.shape)) assert.ok(!/compte|univers|role|rôle|niveau|jeton|porte\b/i.test(k), `${o.nom}.${k}`);
    const r = await o.executer({ univers: 1 });
    assert.equal(r.ok, false, o.nom);
    assert.ok(!('evenement' in r), o.nom);
  }
  await m.app.close();
});

test('un profil : créer, lire, retoucher sur la version lue, et rejouer sans rien changer', () => avecAgent(async (_m, a) => {
  const { nom, resume, donnees } = PROFILS_EXEMPLE['rhea-maddox']!;
  const cree = await a.lu('swn_profil_poser', { cle: 'rhea-maddox', nom, resume, description: 'Une page de notes.', donnees });
  assert.deepEqual([cree.issue, cree.signalements, cree.element.version, cree.element.origine], ['cree', [], 1, 'univers']);
  assert.deepEqual([cree.element.donnees, cree.element.resolu.actions.pistolet.degats], [donnees, '1d6']);

  const lu = await a.lu('swn_profil_lire', { cle: 'rhea-maddox' });
  assert.deepEqual(lu, cree.element);
  const modifie = await a.lu('swn_profil_poser', { cle: 'rhea-maddox', nom, donnees: { ...lu.donnees, ca: 16 }, version_lue: 1 });
  assert.deepEqual([modifie.issue, modifie.element.version, modifie.element.resolu.ca, modifie.element.resume], ['modifie', 2, 16, resume], 'le résumé tu ne change pas');
  const rejoue = await a.lu('swn_profil_poser', { cle: 'rhea-maddox', nom, donnees: modifie.element.donnees, version_lue: 2 });
  assert.deepEqual([rejoue.issue, rejoue.element.version], ['inchange', 2]);
  assert.equal((await a.lu('swn_profil_poser', { cle: 'rhea-maddox', nom, resume: null, donnees: modifie.element.donnees, version_lue: 2 })).element.resume, null);
}));

test('écrire sur une clé qui existe demande la version lue ; une version passée ou une clé absente est refusée, sans rien écrire', () => avecAgent(async (m, a) => {
  const { nom, donnees } = PROFILS_EXEMPLE['gardes-du-relais']!;
  const pose = (plus: Record<string, unknown> = {}) => a.appel('swn_profil_poser', { cle: 'gardes-du-relais', nom, donnees, ...plus });
  assert.deepEqual((await pose({ version_lue: 1 })).refus, { code: 'introuvable' });
  await a.lu('swn_profil_poser', { cle: 'gardes-du-relais', nom, donnees });
  assert.deepEqual((await pose()).refus, { code: 'element_existant', champ: 'cle' });
  assert.deepEqual((await pose({ version_lue: 7, donnees: { ...donnees, ca: 20 } })).refus, { code: 'donnee_modifiee' });
  assert.equal((await a.lu('swn_profil_lire', { cle: 'gardes-du-relais' })).donnees.ca, 13);

  // Un profil du système se réécrit pour l'univers seul, et il faut aussi l'avoir lu.
  const rodeur = await a.lu('swn_profil_lire', { cle: 'rodeur' });
  assert.equal((await a.appel('swn_profil_poser', { cle: 'rodeur', nom: 'Rôdeur', donnees: rodeur.donnees })).refus!.code, 'element_existant');
  const r = await a.lu('swn_profil_poser', { cle: 'rodeur', nom: 'Rôdeur gris', donnees: { ...rodeur.donnees, dv: 3 }, version_lue: rodeur.version });
  assert.deepEqual([r.issue, r.element.origine, r.element.resolu.dv], ['cree', 'remplace', 3]);
  const systeme = await m.parJeton(m.jeton('antor', 'lecture'), 'GET', '/catalogue?niveau=systeme&nature=profils');
  assert.deepEqual(systeme.json().elements.map((e: any) => [e.nom, e.donnees.donnees.dv]), [['Rôdeur', 2]]);
}));

test('un refus nomme le champ et la raison ; un lien vers une fiche inconnue est signalé, pas refusé', () => avecAgent(async (_m, a) => {
  const nu = { v: 1, espece: 'humain', dv: 1, ca: 12, attaque: 1, sauvegarde: 15 };
  const pose = (donnees: Record<string, unknown>) => a.appel('swn_profil_poser', { cle: 'essai', nom: 'Essai', donnees });
  const texte = await pose({ ...nu, ca: 'douze' });
  assert.deepEqual([texte.erreur, texte.refus, texte.texte], [true, { code: 'element_refuse', champ: 'donnees.ca' }, 'Champ « donnees.ca » : nombre attendu. [element_refuse, champ : donnees.ca]']);
  assert.equal((await pose({ ...nu, base: 'personne' })).refus!.champ, 'donnees.base');
  assert.equal((await a.appel('swn_profil_lire', { cle: 'essai' })).refus!.code, 'introuvable');
  assert.deepEqual((await a.appel('swn_profil_poser', { cle: 'essai', nom: 'Essai', donnees: nu, univers: 3 })).refus, { code: 'invalide', champ: 'univers' });

  const r = JSON.parse((await pose({ ...nu, appartient: ['fiche-inconnue'] })).texte);
  assert.deepEqual([r.issue, r.signalements.map((s: any) => s.champ)], ['cree', ['donnees.appartient.0']]);
}));

test('la forme d’un profil se demande ; celle d’une fiche de combat est dans l’outil qui l’écrit', () => avecAgent(async (_m, a) => {
  const { schema } = await a.lu('swn_profil_forme');
  assert.deepEqual([schema.$id, schema.required], ['kanevas:swn/seance/profil/1', ['v', 'espece']]);
  const outils = await a.outils();
  const donnees = (nom: string) => (outils.find((o) => o.name === nom)!.inputSchema.properties as any).donnees;
  assert.deepEqual(donnees('swn_vaisseau_combat_poser').required, ['v', 'coque', 'equipage']);
  assert.equal(donnees('swn_profil_poser').required, undefined);
}));

test('une fiche de combat : créer, lire ses chiffres, passer à une conception sans changer de clé', () => avecAgent(async (m, a) => {
  const { nom, donnees } = FICHES_COMBAT_EXEMPLE['la-mante']!;
  const cree = await a.lu('swn_vaisseau_combat_poser', { cle: 'la-mante', nom, donnees });
  assert.deepEqual([cree.issue, cree.element.combat.pv, cree.element.combat.origine], ['cree', 25, 'saisie']);
  const conception = await a.lu('swn_vaisseau_combat_poser', { cle: 'la-mante', nom, version_lue: 1, donnees: { ...donnees, coque: { source: 'conception', conception: m.orak } } });
  assert.deepEqual([conception.issue, conception.element.cle, conception.element.combat.origine], ['modifie', 'la-mante', 'conception']);
  assert.deepEqual(await a.lu('swn_vaisseau_combat_lire', { cle: 'la-mante' }), conception.element);

  // Les chiffres d'une conception ne se redisent pas ; une fiche de lore a une fiche de combat au plus.
  const enPlus = await a.appel('swn_vaisseau_combat_poser', { cle: 'double', nom: 'Double', donnees: { ...donnees, coque: { source: 'conception', conception: m.orak, pv: 40 } } });
  assert.deepEqual(enPlus.refus, { code: 'element_refuse', champ: 'donnees.coque.pv' });
  assert.equal((await a.appel('swn_vaisseau_combat_poser', { cle: 'double', nom: 'Double', donnees })).refus!.code, 'fiche_deja_liee');
}));

test('lister : tout le catalogue de l’univers, ou ce qui est lié à une fiche ; les chiffres n’y sont pas', () => avecAgent(async (m, a) => {
  appliquerCatalogue(m.db, m.mj, { niveau: 'univers', id: m.u }, 'swn/seance', fichierExemple());
  const tout = await a.lu('swn_profil_lister');
  assert.deepEqual([tout.elements.map((e: any) => [e.cle, e.origine]), tout.curseur], [[['gardes-du-relais', 'univers'], ['rhea-maddox', 'univers'], ['rodeur', 'systeme']], null]);
  assert.deepEqual(Object.keys(tout.elements[0]).sort(), ['cle', 'masque', 'nom', 'origine', 'resume', 'version']);
  assert.deepEqual((await a.lu('swn_vaisseau_combat_lister')).elements.map((e: any) => e.cle), ['la-mante', 'le-butor', 'vedette']);

  const lies = async (outil: string, fiche: string) => (await a.lu(outil, { fiche })).elements.map((e: any) => [e.cle, e.lien]);
  assert.deepEqual(await lies('swn_profil_lister', 'relais-kestrel'), [['gardes-du-relais', 'appartient'], ['rhea-maddox', 'appartient']]);
  assert.deepEqual(await lies('swn_profil_lister', 'rhea-maddox'), [['rhea-maddox', 'fiche']]);
  assert.deepEqual(await lies('swn_vaisseau_combat_lister', 'la-mante'), [['la-mante', 'fiche']]);
  assert.deepEqual(await lies('swn_vaisseau_combat_lister', 'relais-kestrel'), [['la-mante', 'appartient']]);
  for (const outil of ['swn_profil_lister', 'swn_vaisseau_combat_lister']) assert.equal((await a.appel(outil, { fiche: 'fiche-inconnue' })).refus!.code, 'introuvable');
}));

test('lister : cinquante par page, puis la suite par le curseur, chaque profil une fois', () => avecAgent(async (m, a) => {
  const profils = Array.from({ length: 60 }, (_, i) => ({ cle: `garde-${i}`, nom: `Garde ${i}`, donnees: { v: 1, espece: 'humain', dv: 1, ca: 12, attaque: 1, sauvegarde: 15 } }));
  appliquerCatalogue(m.db, m.mj, { niveau: 'univers', id: m.u }, 'swn/seance', { catalogue: 'swn/seance', version: 'n', profils });
  const un = await a.lu('swn_profil_lister');
  const deux = await a.lu('swn_profil_lister', { curseur: un.curseur });
  assert.deepEqual([un.elements.length, deux.elements.length, deux.curseur], [50, 11, null]);
  assert.equal(new Set([...un.elements, ...deux.elements].map((e: any) => e.cle)).size, 61);
}));

test('masquer un élément de l’univers, retirer un élément du système et le reprendre', () => avecAgent(async (_m, a) => {
  for (const [prefixe, cle, du, source] of [
    ['swn_profil', 'gardes-du-relais', 'rodeur', PROFILS_EXEMPLE['gardes-du-relais']!],
    ['swn_vaisseau_combat', 'le-butor', 'vedette', FICHES_COMBAT_EXEMPLE['le-butor']!],
  ] as const) {
    await a.lu(`${prefixe}_poser`, { cle, nom: source.nom, donnees: source.donnees });
    assert.deepEqual(await a.lu(`${prefixe}_masquer`, { cle, masque: true, version_lue: 1 }), { cle, nom: source.nom, masque: true, version: 2 });
    assert.equal((await a.appel(`${prefixe}_masquer`, { cle, masque: false, version_lue: 1 })).refus!.code, 'donnee_modifiee');
    assert.equal((await a.lu(`${prefixe}_lire`, { cle })).masque, true);
    assert.equal((await a.appel(`${prefixe}_masquer`, { cle: du, masque: true, version_lue: 1 })).refus!.code, 'element_systeme');

    assert.deepEqual(await a.lu(`${prefixe}_retirer`, { cle: du }), { cle: du, retire: true });
    assert.equal((await a.appel(`${prefixe}_lire`, { cle: du })).refus!.code, 'introuvable');
    assert.equal((await a.lu(`${prefixe}_lister`)).elements.find((e: any) => e.cle === du).origine, 'retire');
    await a.lu(`${prefixe}_retirer`, { cle: du, retire: false });
    await a.lu(`${prefixe}_lire`, { cle: du });

    const propre = await a.appel(`${prefixe}_retirer`, { cle });
    assert.equal(propre.refus!.code, 'element_remplace');
    assert.match(propre.texte, /il se masque/);
  }
}));

test('supprimer un élément de l’univers et revenir à l’original : l’agent apprend d’abord ce qui s’en sert', () => avecAgent(async (m, a) => {
  for (const [prefixe, cle, du, source] of [
    ['swn_profil', 'gardes-du-relais', 'rodeur', PROFILS_EXEMPLE['gardes-du-relais']!],
    ['swn_vaisseau_combat', 'le-butor', 'vedette', FICHES_COMBAT_EXEMPLE['le-butor']!],
  ] as const) {
    await a.lu(`${prefixe}_poser`, { cle, nom: source.nom, donnees: source.donnees });
    assert.equal((await a.appel(`${prefixe}_supprimer`, { cle, version_lue: 4 })).refus!.code, 'donnee_modifiee');
    assert.equal((await a.appel(`${prefixe}_original`, { cle, version_lue: 1 })).refus!.code, 'sans_original');
    assert.equal((await a.appel(`${prefixe}_supprimer`, { cle: du, version_lue: 1 })).refus!.code, 'element_systeme');
    assert.deepEqual(await a.lu(`${prefixe}_supprimer`, { cle, version_lue: 1 }), { cle, supprime: true });
    assert.equal((await a.appel(`${prefixe}_lire`, { cle })).refus!.code, 'introuvable');

    const systeme = await a.lu(`${prefixe}_lire`, { cle: du });
    await a.lu(`${prefixe}_poser`, { cle: du, nom: 'Le nôtre', donnees: systeme.donnees, version_lue: systeme.version });
    assert.equal((await a.appel(`${prefixe}_supprimer`, { cle: du, version_lue: 1 })).refus!.code, 'element_remplace');
    assert.deepEqual(await a.lu(`${prefixe}_original`, { cle: du, version_lue: 1 }), { cle: du, original: true });
    assert.deepEqual(await a.lu(`${prefixe}_lire`, { cle: du }), systeme);
  }

  const nu = { v: 1, espece: 'humain' };
  await a.lu('swn_profil_poser', { cle: 'base', nom: 'Base', donnees: { ...nu, dv: 1, ca: 12, attaque: 1, sauvegarde: 15 } });
  await a.lu('swn_profil_poser', { cle: 'heritier', nom: 'Héritier', donnees: { ...nu, base: 'base' } });
  const refus = await a.appel('swn_profil_supprimer', { cle: 'base', version_lue: 1 });
  assert.equal(refus.refus!.code, 'element_utilise');
  assert.match(refus.texte, /« Héritier »/);
  await a.lu('swn_profil_supprimer', { cle: 'base', version_lue: 1, confirme: true });
  assert.match((await a.lu('swn_profil_lire', { cle: 'heritier' })).faute.raison, /base/);
  assert.equal(m.db.prepare("SELECT COUNT(*) AS n FROM swn_catalogue_profils WHERE cle = 'base'").pluck().get(), 0);
}));
