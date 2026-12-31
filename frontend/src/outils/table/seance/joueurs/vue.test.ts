// The drawing of the players' screen, rendered without a browser: each genre of view and of layer, on the views of the example session.
// What it holds: ONE drawing for the television, the preview and the enlarged view; and nothing of the GM in the page.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer, type ViteDevServer } from 'vite';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { CalqueRendu, VueRendue, VueTable } from '../../../../../../src/outils/table/seance/types-fil';
import { seanceJouable } from './essai-joueurs';

const VUES = S.vues as Record<'attente' | 'quai' | 'combat' | 'course' | 'fin' | 'suite', VueTable>;
let vite: ViteDevServer;
let dessin: typeof import('./vue-joueurs');
let ordre: typeof import('./ordre');
let ecran: typeof import('./affichage');
let apercu: typeof import('./apercu');
let bloc: typeof import('./bloc-ecran');
let panneau: typeof import('./panneau-ecran');
let tenue: typeof import('./tenue-vue');
let contexte: typeof import('../donnees/contexte');
let coquille: typeof import('../coquille/etat');

before(async () => {
  vite = await createServer({ configFile: false, root: `${import.meta.dirname}/../../../../..`, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true, include: [] } });
  const lire = <T>(chemin: string) => vite.ssrLoadModule(`/src/outils/table/seance/${chemin}`) as Promise<T>;
  [dessin, ordre, ecran, apercu, bloc, panneau, tenue, contexte, coquille] = await Promise.all([
    lire<typeof dessin>('joueurs/vue-joueurs.tsx'), lire<typeof ordre>('joueurs/ordre.tsx'), lire<typeof ecran>('joueurs/affichage.tsx'), lire<typeof apercu>('joueurs/apercu.tsx'),
    lire<typeof bloc>('joueurs/bloc-ecran.tsx'), lire<typeof panneau>('joueurs/panneau-ecran.tsx'), lire<typeof tenue>('joueurs/tenue-vue.ts'),
    lire<typeof contexte>('donnees/contexte.tsx'), lire<typeof coquille>('coquille/etat.ts'),
  ]);
});
after(() => vite.close());

const vueAvec = (vue: VueRendue, calques: VueTable['calques'] = {}, plus: Partial<VueTable> = {}): VueTable => ({ v: 1, vue, calques, annuaire: {}, efface: [], calme: false, ...plus });
const rendre = (vue: VueTable, plus: Partial<import('./vue-joueurs').PropsVueTable> = {}): string =>
  renderToStaticMarkup(h(dessin.VueJoueurs, { vue, adresseMedia: (j) => `/m/${j}`, adresseArtefact: (c, f) => `/a/${c}/${f}`, ...plus }));
/** What is written, without the marks. */
const texte = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '’').replace(/\s+/g, ' ').trim();
const rien: VueRendue = { genre: 'rien' };

test('chaque genre de vue a son dessin : rien, une image, un portrait, un titre, un compteur, une carte, un épisode, un écran animé', () => {
  const attente = rendre(vueAvec(rien));
  assert.match(attente, /class="tsj-ciel"/);
  assert.equal(texte(attente), '');
  assert.equal(rendre(vueAvec({ genre: 'carte', carte: 'plan-du-relais' })), attente);

  // The waiting screen, once the preparation names the universe: over the sky, or over the picture the GM chose.
  const nommee = rendre(vueAvec({ genre: 'rien', attente: { titre: 'Les Marches', sous_titre: 'La nuit des balises', media: null } }));
  assert.equal(texte(nommee), 'Les Marches La nuit des balises');
  assert.match(nommee, /class="tsj-ciel"/);
  const choisie = rendre(vueAvec({ genre: 'rien', attente: { titre: null, sous_titre: null, media: 'j9' } }));
  assert.match(choisie, /<div class="tsj-attente"><img src="\/m\/j9" alt=""\/><\/div>/);

  const image = rendre(vueAvec({ genre: 'image', media: 'j1', titre: 'Le quai 9' }));
  assert.equal(image.match(/src="\/m\/j1"/g)?.length, 2);
  assert.match(image, /class="tsj-nette" src="\/m\/j1" alt="Le quai 9"/);
  assert.equal(texte(image), '');
  assert.match(rendre(vueAvec({ genre: 'portrait', media: 'j2' })), /class="tsj-portrait">.*class="tsj-nette" src="\/m\/j2"/);

  assert.equal(texte(rendre(vueAvec({ genre: 'titre', texte: 'Trois jours plus tard', sous_titre: 'Au large' }))), 'Trois jours plus tard Au large');

  const annuaire = { p1: { nom: 'Ilse Varn', media: 'j3' }, p2: { nom: null, media: null } };
  const compteur = (presentation: 'jauge' | 'compteur' | 'case' | 'texte', par?: Record<string, number>) => rendre(vueAvec({ genre: 'compteur', nom: 'Réserve', presentation, valeur: 4, ...(par ? { par } : {}) }, {}, { annuaire }));
  assert.equal(texte(compteur('compteur')), 'Réserve 4');
  assert.equal(texte(compteur('texte')), 'Réserve 4');
  for (const p of ['jauge', 'case'] as const) {
    assert.equal(compteur(p).match(/ts-brique-joueurs/g)?.length, 4);
    assert.equal(texte(compteur(p)), 'Réserve');
  }
  // Someone the directory does not name is left out, their figure too.
  assert.equal(texte(compteur('compteur', { p1: 6, p2: 3, p9: 1 })), 'Réserve Ilse Varn 6');
});

test('un épisode est dessiné par son module, qui reçoit ses données, l’annuaire et sa place ; un module sans dessin ne montre rien', async () => {
  const recus: unknown[] = [];
  const module = { vueJoueurs: async () => ({ default: ((p: Record<string, unknown>) => { recus.push([p.place, p.donnees, p.calme]); return h('b', null, 'dessiné'); }) as unknown as ComponentType<never> }) };
  const ecrans = (cle: string) => (cle === 'swn/course' || cle === 'swn/sol' ? (module as never) : undefined);
  rendre(VUES.course, { ecrans });
  // The drawing is loaded on demand: the first render waits for it, nothing breaks meanwhile.
  await new Promise<void>((r) => setImmediate(r));
  assert.match(rendre(VUES.course, { ecrans }), /<b>dessiné<\/b>/);
  assert.match(rendre(VUES.combat, { ecrans }), /<b>dessiné<\/b>/);
  const donnees = (c: CalqueRendu | VueRendue): unknown => (c as { donnees: unknown }).donnees;
  assert.deepEqual(recus, [['vue', donnees(VUES.course.vue), false], ['calque', donnees(VUES.combat.calques.ordre!), false]]);
  assert.equal(texte(rendre(VUES.course)), '');
});

test('les calques : un suivi, une jauge sans chiffre, un relevé, l’alerte, une annonce ; ce qui s’efface n’est pas dans la page', () => {
  const quai = rendre(VUES.quai);
  assert.equal(texte(quai), 'Au loin Méfiance du quai');
  assert.equal(quai.match(/ts-brique-joueurs/g)?.length, 1);
  const calques: VueTable['calques'] = {
    s: { genre: 'suivi', nom: 'Proche', media: null }, j: { genre: 'compteur', nom: 'Méfiance', presentation: 'jauge', valeur: 3 },
    c: { genre: 'compteur', nom: 'Échéance', presentation: 'case', valeur: 2 }, a: { genre: 'alerte', teinte: 'rouge', clignote: true }, n: { genre: 'annonce', texte: 'Le quai ferme.' },
  };
  const tout = rendre(vueAvec({ genre: 'image', media: 'j1', titre: null }, calques));
  assert.equal(texte(tout), 'Proche Alerte Échéance Méfiance Le quai ferme.');
  assert.match(tout, /tsj-jauges tsj-rouges/);
  const sans = rendre(vueAvec({ genre: 'image', media: 'j1', titre: null }, calques, { efface: ['s', 'j'] }));
  assert.equal(texte(sans), 'Alerte Échéance Le quai ferme.');
  assert.ok(!sans.includes('Proche') && !sans.includes('Méfiance'));
  // A gauge at zero shows nothing, not even its name.
  assert.equal(texte(rendre(vueAvec(rien, { j: { genre: 'compteur', nom: 'Méfiance', presentation: 'jauge', valeur: 0 } }))), '');
  assert.match(rendre({ ...VUES.quai, calme: true }), /class="ts-vue-joueurs ts-joueurs tsj-calme"/);
});

test('l’ordre d’un combat : qui joue en grand, les suivants à la file, une coupure avant le tour suivant, un inconnu sans nom', () => {
  const donnees = (VUES.combat.calques.ordre as { donnees: { round: number; tour: number; liste: { qui: string; a_nous?: boolean }[] } }).donnees;
  const tetes = ordre.tetesDe(donnees.liste, VUES.combat.annuaire, (j) => `/m/${j}`);
  const html = renderToStaticMarkup(h(ordre.OrdreJoueurs, { tetes, tour: donnees.tour, round: donnees.round, calme: false }));
  const joue = tetes[donnees.tour]!;
  assert.match(html, new RegExp(`tsj-visage tsj-tete tsj-nous" data-tsj-cle="${joue.cle}"`));
  assert.ok(texte(html).startsWith(`${joue.nom} Round 1`));
  assert.equal(html.match(/<li[ >]/g)?.length, tetes.length - 1 + 1);
  assert.equal(html.match(/tsj-reprise/g)?.length, 1);
  // The order goes round: after the last of the round, the first of the next.
  const cles = [...html.matchAll(/data-tsj-cle="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cles, tetes.map((_, i) => tetes[(donnees.tour + i) % tetes.length]!.cle));

  // Someone hidden plays: nothing says who, nor where the round stands.
  const cache = renderToStaticMarkup(h(ordre.OrdreJoueurs, { tetes, tour: null, round: 2, calme: false }));
  assert.ok(texte(cache).startsWith('À suivre Round 2'));
  assert.ok(!cache.includes('tsj-tete') && !cache.includes('tsj-reprise'));
  assert.match(renderToStaticMarkup(h(ordre.OrdreJoueurs, { tetes: [{ cle: 'x', nom: 'Le Colibri', image: null, aNous: true, hors: true }, tetes[0]!], tour: 1, round: 1, forme: 'vaisseaux', calme: true })), /tsj-ordre-large.*tsj-hors.*<b>Colibri<\/b>/);
});

test('la file d’un combat spatial : une escadrille numérotée se lit à ses numéros, deux escadrilles gardent leurs noms', () => {
  assert.deepEqual(ordre.nomsDeFile(['Chasseur 1', 'Le Colibri', 'Chasseur 2', null], 'vaisseaux'), ['1', 'Colibri', '2', '']);
  assert.deepEqual(ordre.nomsDeFile(['Chasseur 1', 'Drone 1', 'Chasseur 2'], 'vaisseaux'), ['Chasseur 1', 'Drone 1', 'Chasseur 2']);
  assert.deepEqual(ordre.nomsDeFile(['Relais 9', 'La Mante'], 'vaisseaux'), ['Relais 9', 'Mante']);
  assert.deepEqual(ordre.nomsDeFile(['Ilse Varn', 'Garde 2'], 'personnes'), ['Ilse', 'Garde']);
});

test('une alerte se pose sur un portrait : toute l’image rougit, et le mot se lit', () => {
  const html = rendre(vueAvec({ genre: 'portrait', media: 'j2' }, { a: { genre: 'alerte', teinte: 'rouge' } }));
  assert.match(html, /tsj-portrait.*tsj-alerte-rouge.*tsj-alerte-teinte.*Alerte/);
});

test('un écran animé est dans un cadre isolé : des scripts, jamais la même origine, sa page d’entrée dite par le MJ ou par défaut', () => {
  const html = rendre(VUES.fin);
  assert.match(html, /<iframe class="tsj-artefact"[^>]* sandbox="allow-scripts"/);
  assert.ok(!html.includes('allow-same-origin'));
  assert.match(html, /src="\/a\/tableau-de-course\/"/);
  assert.match(rendre(VUES.fin, { entree: () => 'pages/course.html' }), /src="\/a\/tableau-de-course\/pages\/course\.html"/);
});

/** The parts of the GM on the real session: the store of the view is read before they are drawn. */
async function coteMj(composant: ComponentType<never>, props: Record<string, unknown> = {}, montrable = false): Promise<{ html: string; vue: VueTable }> {
  const { acces } = seanceJouable({ univers: S.univers, paquet: S.paquet, bail: S.bail });
  const [seance, preparation, fil] = await Promise.all([acces.lireSeance(), acces.lirePreparation(), acces.lireFil()]);
  const t = tenue.tenueDe(acces);
  const arreter = t.abonner(() => {});
  while (t.lire().vue === null) await new Promise<void>((r) => setImmediate(r));
  const etat = { onglet: 'notes', onglets: ['notes'], allerA: () => {}, panneau: null, ouvrir: () => {}, fermer: () => {}, montrable, rendreMontrable: () => {} };
  const html = renderToStaticMarkup(h(contexte.FournisseurSeanceTenue, {
    tenue: contexte.tenueFixe({ etat: 'ouverte', acces, seance, preparation, fil } as never),
    children: h(coquille.ContexteCoquille.Provider, { value: etat as never }, h(composant as ComponentType, props as never)),
  }));
  arreter();
  return { html, vue: t.lire().vue! };
}
const dessinDans = (html: string): string => {
  const debut = html.indexOf('<div class="ts-vue-joueurs');
  assert.ok(debut >= 0, 'the drawing is not in the page');
  let profondeur = 0;
  for (const m of html.slice(debut).matchAll(/<(\/?)div\b/g)) {
    profondeur += m[1] ? -1 : 1;
    if (profondeur === 0) return html.slice(debut, debut + m.index + '</div>'.length);
  }
  throw new Error('the drawing is not closed');
};

test('un seul dessin : le téléviseur, l’aperçu de la colonne et l’écran agrandi rendent la même page, à l’octet', async () => {
  const colonne = await coteMj(bloc.BlocEcranJoueurs as never);
  const agrandi = await coteMj(panneau.default as never, { onFermer: () => {} });
  const seul = await coteMj(apercu.ApercuJoueurs as never);
  assert.equal(dessinDans(colonne.html), seul.html);
  assert.equal(dessinDans(agrandi.html), seul.html);
  // The tablet turned to the players: the same drawing in its frame, and nothing to touch.
  const tourne = await coteMj(apercu.ApercuEncadre as never, {}, true);
  assert.equal(dessinDans(tourne.html), seul.html);
  assert.match(tourne.html, /^<div class="ts-apercu ts-apercu-montre">/);
  assert.doesNotMatch(tourne.html, /<button/);
  // The television, on its own access, given the same view.
  const acces = { lireVue: async () => ({ vue: seul.vue }), suivre: () => () => {}, adresseMedia: (j: string) => `kanevas-local://media/${j}`, adresseArtefact: () => 'kanevas-local://artefact', etat: () => ({ mode: 'local', aRemonter: 0, bail: 'actif' }) as const, abonnerEtat: () => () => {}, fermer: () => {} };
  const etat = acces.etat();
  const t = tenue.tenueDe(acces);
  const arreter = t.abonner(() => {});
  while (t.lire().vue === null) await new Promise<void>((r) => setImmediate(r));
  const tele = renderToStaticMarkup(h(ecran.EcranDesJoueurs, { acces: { ...acces, etat: () => etat } }));
  arreter();
  // Another object, another store: nothing was read yet, the sky.
  assert.match(tele, /<main class="ts-affichage"[^>]*><div class="ts-vue-joueurs ts-joueurs">.*tsj-ciel/);
  const lue = renderToStaticMarkup(h(ecran.EcranDesJoueurs, { acces }));
  assert.equal(dessinDans(lue).replace(/ src="[^"]*"/g, ''), seul.html.replace(/ src="[^"]*"/g, ''));
});

test('aucune donnée du MJ dans ce que voient les joueurs : ni champ réservé, ni maximum, ni seuil, ni clé, ni raison de retrait', async () => {
  const { html, vue } = await coteMj(apercu.ApercuJoueurs as never);
  const secrets = ['note_mj', 'triche', 'On vous observe', 'Le quai est bouclé', 'S’efface', 'entite:', 'episode:', 'pj.', 'pnj.', 'pv_max'];
  const pages = [html, JSON.stringify(vue), ...Object.values(VUES).map((v) => rendre(v))];
  for (const p of pages) for (const s of secrets) assert.ok(!p.includes(s), s);
  // No hit points in any word of the screen, and a gauge says neither its value nor how far it goes.
  for (const v of Object.values(VUES)) assert.doesNotMatch(texte(rendre(v)), /\bPV\b|\bsur \d|\/\s*\d/);
  assert.doesNotMatch(texte(rendre(VUES.quai)), /\d/);
  // The panel of the GM does say them: the test above would not pass on an empty page.
  assert.ok((await coteMj(panneau.default as never, { onFermer: () => {} })).html.includes('triche'));
});
