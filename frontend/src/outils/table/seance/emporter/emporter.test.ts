// The screen that takes sessions away and brings them back, drawn from states: each one says where it stands, what is missing and
// what can be done, in words; and it is a page of Kanevas, not of the table.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import type { CopieEmport, EtatEmport, GesteEmport, SeanceEmport } from '../donnees/emport';
import { aRemonterDit, empechementDit, etapeDite, etatDit, gesteDit, manquesDits, refusDuGeste, refusRetrait, resultatDit, siteDit } from './mots';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
  // The client of the API reads the state of the connection on the client only: drawn on the server, it is never lost.
  plugins: [{ name: 'connexion', enforce: 'pre', load: (id) => (/\/frontend\/src\/api\.ts$/.test(id) ? 'export const useConnexionPerdue = () => false; export class ErreurApi extends Error {}; export const appeler = async () => ({}); export const deconnecter = () => {};' : null) }],
});
const { Emporter } = (await vite.ssrLoadModule('./emporter.tsx')) as typeof import('./emporter');
const { RompreEmprunt } = (await vite.ssrLoadModule('./rompre.tsx')) as typeof import('./rompre');
test.after(() => vite.close());

const COPIE: CopieEmport = { empreinte: 'a'.repeat(32), descendu_le: '2027-03-06T21:32:38.000Z', etat: 'emportee', plume: 'b3', prise_le: '2027-03-06T21:32:40.000Z', manques: [], fichiersManquants: 0, aRemonter: 0, retirable: false };
const SEANCE: SeanceEmport = { univers: 7, seance: 'balise-muette-1', titre: 'La balise muette', serie: 'Les confins', courante: COPIE, autres: [], bailDuSite: null, rompueAuSite: false, empechement: 'deja_ici' };
const GESTE: GesteEmport = { geste: 'emporter', univers: 7, seance: 'balise-muette-1', titre: 'La balise muette', etape: 'medias', fait: 5242880, total: 11352064, fini: false, refus: null, retour: null };
const RETOUR = { bail: 'b3', rangees_en: 'seance', recues: 4, inchangees: 0, non_pliees: 0, dernier_n: 4, avertissements: [] } as const;
const ETAT: EtatEmport = { pret: true, echec: false, appareil: 'Tablette de la table', site: 'lu', seances: [SEANCE], geste: null };
const rien = (): void => {};
const dessin = (de: Partial<EtatEmport>): string => renderToStaticMarkup(h(Emporter, {
  etat: { ...ETAT, ...de }, onRetour: rien, onOuvrir: rien, onRelire: rien, onEmporter: rien, onRapporter: rien, onEnvoyer: rien, onCompleter: rien, onRetirer: async () => null, onOublier: rien,
}));
/** The names of the keys that work, and of those that are off. */
const touches = (html: string): { vives: string[]; eteintes: string[] } => {
  const out = { vives: [] as string[], eteintes: [] as string[] };
  for (const [, attributs, dedans] of html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) (attributs!.includes('aria-disabled') ? out.eteintes : out.vives).push(dedans!.replace(/<[^>]*>/g, ''));
  return out;
};

test('une séance prête se dit prête, s’ouvre et se rapporte ; rien ne propose de l’emporter deux fois', () => {
  const html = dessin({});
  assert.match(html, /<h1>Emporter et rapporter<\/h1>/);
  assert.match(html, /<h3>La balise muette<small>Les confins<\/small><\/h3>.*Prête à jouer/s);
  assert.deepEqual(touches(html), { vives: ['Les séances de l’appareil', 'Ouvrir la séance', 'Rapporter'], eteintes: [] });
  assert.match(html, /Le site a tout ce qui a été joué ici/);
});

test('ce qui manque à une séance emportée est nommé, une phrase chacun', () => {
  const c: CopieEmport = { ...COPIE, manques: ['regles', 'fichiers'], fichiersManquants: 2, aRemonter: 4 };
  assert.equal(etatDit(c), 'Emportée, pas encore prête');
  assert.deepEqual(manquesDits(c), ['L’application n’a pas toutes ses règles de jeu : mettez l’application à jour.', 'Il manque 2 fichiers (images ou sons).']);
  assert.equal(aRemonterDit(c), '4 lignes jouées ici, pas encore sur le site');
  assert.deepEqual(touches(dessin({ seances: [{ ...SEANCE, courante: c }] })).vives, ['Les séances de l’appareil', 'Ouvrir la séance', 'Descendre les fichiers manquants', 'Rapporter', 'Envoyer sans rapporter']);
  // One only downloaded has neither lease nor party: its state says it, not a list.
  assert.deepEqual([etatDit({ ...c, etat: 'descendue', manques: ['bail'] }), manquesDits({ ...c, etat: 'descendue', manques: ['bail'] })], ['Pas emportée', []]);
  const abimee: CopieEmport = { ...COPIE, manques: ['abimee'] };
  assert.equal(etatDit(abimee), 'Abîmée');
  assert.ok(!touches(dessin({ seances: [{ ...SEANCE, courante: abimee }] })).vives.includes('Ouvrir la séance'));
});

test('sur le site : une séance ouverte s’emporte ; les autres disent pourquoi non', () => {
  const s = (plus: Partial<SeanceEmport>): SeanceEmport => ({ ...SEANCE, courante: null, empechement: null, ...plus });
  const bail = { bail: 'b4', appareil: 'La tablette d’Antor', pris_le: '2027-03-06T21:32:40.000Z' };
  const html = dessin({ seances: [s({}), s({ seance: 'b', titre: 'Escale à Brume', empechement: 'non_ouverte' }), s({ seance: 'c', titre: 'Le retour', empechement: 'ailleurs', bailDuSite: bail })] });
  assert.match(html, /Aucune séance ici pour l’instant/);
  assert.deepEqual(touches(html), { vives: ['Les séances de l’appareil', 'Emporter'], eteintes: ['Emporter', 'Emporter'] });
  assert.match(html, /Pas encore ouverte : ouvrez-la d’abord sur le site\./);
  assert.match(empechementDit(s({ empechement: 'ailleurs', bailDuSite: bail }))!, /^Emportée par « La tablette d’Antor » depuis le \d+ mars/);
});

test('sans réseau : la séance prête s’ouvre toujours, et l’écran dit ce qui attend', () => {
  const html = dessin({ site: 'hors_reseau' });
  assert.match(html, /Pas de réseau\. Une séance prête se joue quand même/);
  assert.deepEqual(touches(html), { vives: ['Les séances de l’appareil', 'Réessayer', 'Ouvrir la séance'], eteintes: ['Rapporter'] });
  assert.doesNotMatch(html, /Sur le site/);
  assert.deepEqual([siteDit('lu'), siteDit('attente'), siteDit('echec')], [null, null, 'Le site n’a pas pu donner ses séances.']);
});

test('pendant un geste, l’avancée se lit et tout le reste attend ; la fin dit ce qui a été fait', () => {
  const html = dessin({ geste: GESTE });
  assert.match(html, /role="status"><b>« La balise muette » part avec cet appareil<\/b><span>Les images et les sons descendent : 5,0 sur 11 Mo\.<\/span>.*aria-valuenow="46"/s);
  assert.deepEqual(touches(html).vives, ['Les séances de l’appareil']);
  assert.equal(etapeDite({ ...GESTE, geste: 'rapporter', etape: 'envoi', fait: 3, total: 12 }), 'Ce qui a été joué part vers le site : 3 sur 12 lignes.');
  assert.equal(gesteDit({ ...GESTE, geste: 'autre' }), 'Une séance descend ou remonte déjà');
  const fini = { ...GESTE, fini: true };
  assert.deepEqual(resultatDit(fini, COPIE), ['« La balise muette » est emportée : elle se joue ici, même sans réseau.']);
  const rendue: CopieEmport = { ...COPIE, etat: 'rendue', retirable: true };
  assert.deepEqual(resultatDit({ ...fini, geste: 'rapporter', retour: { ...RETOUR, avertissements: [] } }, rendue), ['« La balise muette » est rapportée.']);
  assert.match(resultatDit({ ...fini, geste: 'rapporter', retour: { ...RETOUR, avertissements: [] } }, { ...COPIE, etat: 'retour' })[0]!, /pas encore tout reçu/);
  const apart = resultatDit({ ...fini, geste: 'rapporter', retour: { ...RETOUR, rangees_en: 'branche', non_pliees: 1, avertissements: [{ code: 'etat_divergent', detail: '' }] } }, rendue);
  assert.deepEqual(apart.map((p) => /rangé à part|1 ligne est gardée|1 écart/.exec(p)?.[0]), [undefined, 'rangé à part', '1 ligne est gardée', '1 écart']);
});

test('un geste arrêté dit pourquoi, et que rien de joué n’est perdu', () => {
  const arrete = (geste: GesteEmport['geste'], refus: string) => refusDuGeste({ ...GESTE, geste, fini: true, refus });
  assert.equal(arrete('emporter', 'page_perimee'), '« La balise muette » n’est pas emportée : l’application et le site n’ont pas les mêmes règles de jeu. Mettez l’application à jour.');
  assert.equal(arrete('rapporter', 'hors_reseau'), '« La balise muette » n’est pas rapportée : le site ne répond pas. Ce qui a été joué reste sur cet appareil.');
  assert.equal(arrete('emporter', 'un_code_neuf'), '« La balise muette » n’est pas emportée : l’appareil n’y est pas arrivé.');
  assert.match(arrete('emporter', 'partie_non_creee'), /est emportée, mais/);
  assert.match(refusRetrait('partie_existante'), /ne sait pas retirer une séance qui a été jouée/);
});

test('une fois rapportée, la copie se retire et la séance peut repartir ; une copie plus ancienne qui doit encore des lignes le dit', () => {
  const rendue: SeanceEmport = { ...SEANCE, empechement: null, courante: { ...COPIE, etat: 'rendue', manques: ['bail'], retirable: true } };
  assert.deepEqual(touches(dessin({ seances: [rendue] })).vives, ['Les séances de l’appareil', 'Emporter', 'Retirer de l’appareil']);
  const ancienne: CopieEmport = { ...COPIE, empreinte: 'b'.repeat(32), etat: 'rompue', manques: ['bail'], aRemonter: 3 };
  const html = dessin({ seances: [{ ...rendue, autres: [ancienne], empechement: 'a_rapporter' }] });
  assert.match(html, /Autre copie, descendue le .* : reprise par le site, 3 lignes jouées ici, pas encore sur le site/);
  assert.deepEqual(touches(html), { vives: ['Les séances de l’appareil', 'Retirer de l’appareil', 'Rapporter'], eteintes: ['Emporter'] });
  assert.match(dessin({ seances: [{ ...SEANCE, rompueAuSite: true }] }), /Le site a repris cette séance à cet appareil/);
});

test('sur le site, reprendre une séance sans son appareil ne s’offre que si un appareil la tient', () => {
  const seance = { cle: 'balise-muette-1', titre: 'La balise muette', bail: { bail: 'b3', appareil: 'Tablette de la table', statut: 'actif', depuis_rang: 0, dernier_n: 0, pris_le: '2027-03-06T21:32:40.000Z', rendu_le: null } } as const;
  const rompre = (bail: unknown): string => renderToStaticMarkup(h(RompreEmprunt, { univers: 7, seance: { ...seance, bail: bail as typeof seance.bail }, onRompue: rien }));
  assert.match(rompre(seance.bail), /Reprendre sans l’appareil<\/button>/);
  assert.equal(rompre(null) + rompre({ ...seance.bail, statut: 'rendu' }), '');
});

test('l’écran est au thème de Kanevas : aucune couleur nommée, aucun nom de la palette de la table', () => {
  const css = readFileSync(new URL('./emporter.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const connus = readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|color-mix)\(/i);
  for (const [, nom] of css.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(connus.includes(`${nom}:`), nom);
  assert.doesNotMatch(dessin({}), /\bts-/);
});
