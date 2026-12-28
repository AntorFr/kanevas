// The components of structure of the session table (D3): each one in each state on a server render, the measures of the design
// (a column of 344 px, 44 px for a finger, 14 px for a text), what a player must never find in the page, and the small
// computations behind a row that is pulled or that scrolls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const charger = async (f: string) => (await vite.ssrLoadModule(f)) as Any;
const { RegieTable, LARGEUR_REGIE } = await charger('./regie.tsx');
const { ApercuEcran, RegieEcran } = await charger('./regie-ecran.tsx');
const { RegieTour, RegieSuite, RegieSuiteFaite } = await charger('./regie-tour.tsx');
const { RegieSons } = await charger('./regie-sons.tsx');
const { RegieJournal, DernierJet } = await charger('./regie-journal.tsx');
const { SelecteurScene } = await charger('./selecteur-scene.tsx');
const { RubanTable, enDeux } = await charger('./ruban.tsx');
const { defilement } = await charger('./garder-visible.ts');
const { OrdreCombat, OrdreMini } = await charger('./ordre-combat.tsx');
const { OrdreEgalites, deplacer, rangVise } = await charger('./ordre-egalites.tsx');
const { JournalSeance } = await charger('./journal-seance.tsx');
const { CheminEtapes, ReperesEtape } = await charger('./chemin-etapes.tsx');
const { FaconDeFaire } = await charger('./facon-de-faire.tsx');
const { MoitiesTable, EncadreMj } = await charger('./moities.tsx');
const { ALire } = await charger('./a-lire.tsx');
const { ActionPoste, ActionsPostes } = await charger('./action-poste.tsx');
const { LignePropre, PropreSeance } = await charger('./propre-seance.tsx');
const { Structure, EcranExemple } = await charger('./planche-structure.tsx');
test.after(() => vite.close());

const css = readFileSync(new URL('./structure.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const SOURCES: [string, string][] = [
  ['a-lire', readFileSync(new URL('./a-lire.tsx', import.meta.url), 'utf8')],
  ['action-poste', readFileSync(new URL('./action-poste.tsx', import.meta.url), 'utf8')],
  ['bloc-table', readFileSync(new URL('./bloc-table.tsx', import.meta.url), 'utf8')],
  ['chemin-etapes', readFileSync(new URL('./chemin-etapes.tsx', import.meta.url), 'utf8')],
  ['facon-de-faire', readFileSync(new URL('./facon-de-faire.tsx', import.meta.url), 'utf8')],
  ['garder-visible', readFileSync(new URL('./garder-visible.ts', import.meta.url), 'utf8')],
  ['journal-seance', readFileSync(new URL('./journal-seance.tsx', import.meta.url), 'utf8')],
  ['moities', readFileSync(new URL('./moities.tsx', import.meta.url), 'utf8')],
  ['ordre-combat', readFileSync(new URL('./ordre-combat.tsx', import.meta.url), 'utf8')],
  ['ordre-egalites', readFileSync(new URL('./ordre-egalites.tsx', import.meta.url), 'utf8')],
  ['propre-seance', readFileSync(new URL('./propre-seance.tsx', import.meta.url), 'utf8')],
  ['regie', readFileSync(new URL('./regie.tsx', import.meta.url), 'utf8')],
  ['regie-ecran', readFileSync(new URL('./regie-ecran.tsx', import.meta.url), 'utf8')],
  ['regie-journal', readFileSync(new URL('./regie-journal.tsx', import.meta.url), 'utf8')],
  ['regie-sons', readFileSync(new URL('./regie-sons.tsx', import.meta.url), 'utf8')],
  ['regie-tour', readFileSync(new URL('./regie-tour.tsx', import.meta.url), 'utf8')],
  ['remplacants', readFileSync(new URL('./remplacants.tsx', import.meta.url), 'utf8')],
  ['ruban', readFileSync(new URL('./ruban.tsx', import.meta.url), 'utf8')],
  ['selecteur-scene', readFileSync(new URL('./selecteur-scene.tsx', import.meta.url), 'utf8')],
  ['planche-structure', readFileSync(new URL('./planche-structure.tsx', import.meta.url), 'utf8')],
];
const rien = () => {};
const r = (C: Any, p: Any, ...e: Any[]): string => rendre(h(C, p, ...e));
/** The declarations of the rule whose selector is exactly `selecteur`. */
const regle = (selecteur: string): string => {
  const m = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, s]) => s!.trim() === selecteur);
  return m ? m[2]! : assert.fail(`pas de règle ${selecteur}`);
};
const nombre = (selecteur: string, propriete: string): number => {
  const v = regle(selecteur).match(new RegExp(`(?:^|[;\\s])${propriete}: ([^;]+)`))?.[1] ?? assert.fail(`${selecteur} : pas de ${propriete}`);
  return v === 'var(--cible)' ? 44 : parseFloat(v);
};
/** The buttons whose text or name contains `mots`. */
const boutons = (html: string, mots: string): string[] => (html.match(/<button[\s\S]*?<\/button>/g) ?? []).filter((b) => b.includes(mots));
const bouton = (html: string, mots: string): string => boutons(html, mots)[0] ?? assert.fail(`pas de touche « ${mots} »`);

test('colonne de droite : 344 px, marges comprises, et elle ne défile pas', () => {
  assert.equal(LARGEUR_REGIE, 344);
  const corps = regle('.ts-regie');
  assert.match(corps, /width: 344px/);
  assert.match(corps, /box-sizing: border-box/);
  assert.match(corps, /flex: none/);
  assert.doesNotMatch(corps, /overflow/);
  assert.match(regle('.ts-regie-sons'), /margin-top: auto/);
});

test('colonne de droite : ses blocs dans l’ordre, chacun à sa place', () => {
  const html = r(RegieTable, { sons: h('i', null, 'SONS'), journal: h('i', null, 'JETS'), tour: h('i', null, 'TOUR'), ecran: h('i', null, 'ECRAN') });
  assert.match(html, /^<aside class="ts-regie" aria-label="Régie"><i>ECRAN<\/i><i>TOUR<\/i><i>JETS<\/i><i>SONS<\/i><\/aside>$/);
});

test('mode joueur : l’aperçu, une phrase et une touche ; rien de ce qui est au MJ n’est dans la page', () => {
  const html = r(RegieTable, { modeJoueur: true, apercu: h(ApercuEcran, { etat: 'montre' }, 'vue'), onRevenir: rien, tour: 'SECRET', sons: 'SECRET', ecran: 'SECRET', journal: 'SECRET' });
  assert.doesNotMatch(html, /SECRET/);
  assert.equal((html.match(/<button/g) ?? []).length, 1);
  assert.match(html, /Revenir à mon écran/);
  const moities = r(MoitiesTable, { modeJoueur: true, joueurs: 'À DIRE', mj: 'SECRET' });
  assert.match(moities, /À DIRE/);
  assert.doesNotMatch(moities, /SECRET|<h2|Pour toi/);
});

test('écran joueurs : quatre états, l’aperçu porte les couleurs de leur écran, une seule touche masque ou remet', () => {
  const base = { onAgrandir: rien, onImages: rien, imagesOuvertes: false, masque: false, onMasquer: rien, onRemettre: rien, apercu: 'vue' };
  for (const etat of ['montre', 'rien', 'alerte', 'debranche']) assert.match(r(RegieEcran, { ...base, etat }), new RegExp(`class="ts-apercu ts-apercu-${etat}"`));
  const montre = r(RegieEcran, { ...base, etat: 'montre', phrase: 'Le quai 9' });
  assert.match(montre, /<button type="button" class="ts-apercu[^>]*aria-label="Agrandir l’écran joueurs et le régler"[^>]*><span class="ts-apercu-vue ts-joueurs" aria-hidden="true">vue/);
  assert.match(montre, /ts-regie-voient[^>]*>.*Le quai 9/);
  assert.match(bouton(montre, 'Images'), /aria-expanded="false"/);
  assert.equal(boutons(montre, 'Remettre').length, 0);
  const masque = r(RegieEcran, { ...base, etat: 'rien', masque: true });
  assert.equal(boutons(masque, 'Tout masquer').length, 0);
  assert.doesNotMatch(bouton(masque, 'Remettre'), /disabled/);
  assert.match(bouton(r(RegieEcran, { ...base, etat: 'rien' }), 'Tout masquer'), / disabled=""/);
  assert.match(r(RegieEcran, { ...base, etat: 'debranche' }), /Aucun écran joueur connecté/);
  assert.match(regle('.ts-apercu-vue'), /aspect-ratio: 16 \/ 9/);
});

test('bloc du moment : absent quand il n’a rien à offrir ; l’initiative dit pourquoi elle est éteinte ; l’alerte se finit', () => {
  assert.equal(r(RegieTour, {}), '');
  const deux = r(RegieTour, { initiative: { montree: true, onBasculer: rien }, alerte: { sonne: false, onBasculer: rien } });
  assert.match(deux, /class="ts-regie-deux"/);
  assert.match(bouton(deux, 'Initiative'), /ts-table[^>]*aria-pressed="true"/);
  assert.match(bouton(deux, 'Alerte'), /ts-danger[^>]*aria-pressed="false"/);
  assert.match(r(RegieTour, { alerte: { sonne: true, onBasculer: rien } }), /class="ts-regie-pile">.*aria-pressed="true".*Fin de l’alerte/);
  const eteinte = r(RegieTour, { initiative: { montree: false, onBasculer: rien, raison: 'Pas encore commencé' } });
  assert.match(bouton(eteinte, 'Initiative'), / disabled="".*<small>Pas encore commencé<\/small>/);
  assert.match(r(RegieTour, { children: 'propre à la séance' }), /propre à la séance/);
});

test('la suite : une seule touche pleine par écran, et de quoi revenir juste après', () => {
  const p = { rang: 'Ensuite · Scène 2', titre: 'Le relais Kestrel', details: ['Image : surprise, à confirmer'], onEnchainer: rien };
  assert.match(bouton(r(RegieSuite, { ...p, principale: true }), 'Enchaîner'), /ts-grande[^"]* ts-principal/);
  assert.doesNotMatch(r(RegieSuite, { ...p, principale: false }), /ts-principal/);
  assert.match(r(RegieSuite, { ...p, principale: true, raison: 'Un combat est en cours' }), / disabled="".*Un combat est en cours/);
  const faite = r(RegieSuiteFaite, { rang: 'C’est parti · Scène 2', titre: 'Le relais Kestrel', onAnnuler: rien });
  assert.match(faite, /role="status"/);
  assert.match(faite, /Annuler/);
  assert.match(faite, /--ts-secondes:6s/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.ts-suite-barre \{ display: none; \}/);
});

test('les sons : ce qui joue, de quoi tout couper seulement si ça joue, un son allumé quand il joue', () => {
  const p = { onVolume: rien, volumeOuvert: false, onToutCouper: rien, onSon: rien, onTous: rien, tousOuverts: false, favoris: [{ cle: 'a', nom: 'L’alarme', joue: true }, { cle: 'b', nom: 'Un tir', joue: false, raison: 'pas sur cet iPad' }] };
  const joue = r(RegieSons, { ...p, enCours: ['Le bruit du quai', 'L’alarme'] });
  assert.match(joue, /Le bruit du quai · L’alarme/);
  assert.match(joue, /Tout couper/);
  assert.match(boutons(joue, 'L’alarme')[0]!, /ts-son[^>]*aria-pressed="true"/);
  assert.match(bouton(joue, 'Un tir'), / disabled="".*<small>pas sur cet iPad<\/small>/);
  const calme = r(RegieSons, { ...p, enCours: [], muet: true, favoris: [] });
  assert.match(calme, /Rien ne joue/);
  assert.doesNotMatch(calme, /Tout couper|ts-regie-deux/);
  assert.match(calme, /aria-label="Régler le volume, à zéro"/);
});

test('les jets : cinq au plus, le plus récent d’abord ; le verdict est celui qu’on lui donne', () => {
  const jets = [1, 2, 3, 4, 5, 6].map((n) => ({ cle: `j${n}`, nom: `Jet ${n}`, famille: 'comp', total: n }));
  const html = r(RegieJournal, { jets });
  assert.equal((html.match(/<li>/g) ?? []).length, 5);
  assert.doesNotMatch(html, /Jet 6|réussi|raté/i);
  assert.match(r(RegieJournal, { jets: [] }), /Rien encore\./);
  const dernier = r(DernierJet, { jet: { ...jets[0], verdict: 'réussi' }, onFermer: rien });
  assert.match(dernier, /role="status"/);
  assert.match(dernier, /réussi/);
  assert.match(dernier, /aria-label="Fermer le dernier jet"/);
});

test('scène en cours : son sceau, ou un drapeau sans numéro ; elle dit si sa liste est ouverte', () => {
  assert.match(r(SelecteurScene, { sceau: 2, statut: 'Scène 2 en cours', titre: 'Le relais', ouvert: true, onToucher: rien }), /aria-expanded="true".*ts-sceau" aria-hidden="true">2</);
  assert.match(r(SelecteurScene, { statut: 'Épilogue', titre: 'Le retour', ouvert: false, onToucher: rien }), /ts-sceau" aria-hidden="true"><svg/);
});

test('ruban : la personne courante est marquée, ce qui est montré se dit, un trait entre deux groupes', () => {
  const v = (nom: string, plus = {}) => ({ cle: nom, nom, image: 'I', ...plus });
  const html = r(RubanTable, { groupes: [[v('Ilse Varn'), v('Teo Brandt')], [], [v('Tallow', { montre: true })]], courant: 'Teo Brandt', onChoisir: rien, retour: { icone: () => null, nom: 'Tous les personnages', onToucher: rien } });
  assert.equal((html.match(/ts-ruban-trait/g) ?? []).length, 1);
  assert.equal((html.match(/aria-current="true"/g) ?? []).length, 1);
  assert.match(bouton(html, 'Brandt'), /aria-current="true" data-courant="true"/);
  assert.match(html, /aria-label="Tallow, montré aux joueurs"/);
  assert.deepEqual([enDeux('Tallow'), enDeux('Ilse Varn'), enDeux('Chef de la sécurité')], [['Tallow'], ['Ilse', 'Varn'], ['Chef de la', 'sécurité']]);
});

test('une file ne défile que si ce qu’on cherche n’y est pas en entier', () => {
  const vue = { gauche: 100, largeur: 300 };
  assert.equal(defilement(vue, { debut: 200, fin: 250 }, 20), 100);
  assert.equal(defilement(vue, { debut: 90, fin: 140 }, 20), 70);
  assert.equal(defilement(vue, { debut: 5, fin: 55 }, 20), 0);
  assert.equal(defilement(vue, { debut: 390, fin: 440 }, 20), 160);
});

const tete = (nom: string, plus = {}) => ({ cle: nom, nom, image: 'I', chiffre: h('i', null, `${nom}-points`), ...plus });
const ordre = { titre: 'Embuscade', round: 2, tour: 'Ilse', onRegarder: rien, suivant: { precision: 'Dorian', onToucher: rien } };

test('ordre du combat : qui joue, qui est regardé, ce qui est dit d’une tête, la coupure du round', () => {
  const html = r(OrdreCombat, {
    ...ordre, regardee: 'Dorian', onTous: rien, onAjouter: rien, onFinir: rien,
    tetes: [tete('Ilse'), tete('Dorian', { groupe: { debout: 2, effectif: 3 } }), tete('Rhea', { marque: { icone: 'o', dit: 'cachée aux joueurs' } }), { cle: 's', separateur: 'R3', dit: 'Round 3' }, tete('La Mante', { phrase: 'Détruit', hors: true })],
  });
  assert.equal((html.match(/aria-current="step"/g) ?? []).length, 1);
  assert.match(html, /<li class="ts-ordre-tete ts-ordre-tour" aria-current="step" data-courant="true"><button[^>]*aria-label="Ilse, à son tour"/);
  assert.match(bouton(html, 'Dorian'), /aria-pressed="true"/);
  assert.match(html, /aria-label="2 debout sur 3"/);
  assert.match(html, /aria-label="Rhea, cachée aux joueurs"/);
  assert.match(html, /<span class="ts-lu">Round 3<\/span>/);
  assert.match(html, /aria-label="La Mante, hors de combat"/);
  assert.match(html, /Détruit/);
  assert.doesNotMatch(html, /La Mante-points/);
  assert.match(bouton(html, 'Tour suivant'), /ts-principal.*<small>Dorian<\/small>/);
  assert.equal((html.match(/ts-principal/g) ?? []).length, 1);
  for (const t of ['Tous les combats', 'Ajouter', 'Finir']) assert.equal(boutons(html, t).length, 1, t);
});

test('ordre du combat : « Tour suivant » dit pourquoi il est éteint ; sans rappel, pas de touche', () => {
  const html = r(OrdreCombat, { ...ordre, tetes: [tete('Ilse')], format: 'vaisseaux', suivant: { precision: 'Dorian', raison: 'Un tir à régler', onToucher: rien } });
  assert.match(bouton(html, 'Tour suivant'), / disabled="".*<small>Un tir à régler<\/small>/);
  assert.match(html, /ts-ordre-vaisseaux/);
  for (const t of ['Tous les combats', 'Ajouter', 'Finir']) assert.equal(boutons(html, t).length, 0, t);
  const mini = r(OrdreMini, { round: 2, nom: 'Ilse', puis: 'Dorian', tour: 'Ilse', tetes: [tete('Ilse'), tete('Dorian')], onRegarder: rien });
  assert.match(mini, /Round 2.*puis Dorian/);
  assert.doesNotMatch(mini, /-points/);
});

test('égalités : déplacer garde tout le monde, une ligne prend la place d’une autre passé son milieu', () => {
  assert.deepEqual(deplacer(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(deplacer(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(deplacer(['a', 'b', 'c'], 1, 1), ['a', 'b', 'c']);
  assert.deepEqual(deplacer(['a', 'b'], 0, 9), ['b', 'a']);
  assert.deepEqual(deplacer(['a', 'b'], 5, 0), ['a', 'b']);
  const milieux = [26, 84, 142];
  assert.deepEqual([rangVise(milieux, 0, 57), rangVise(milieux, 0, 59), rangVise(milieux, 0, 900)], [0, 1, 2]);
  assert.deepEqual([rangVise(milieux, 2, -57), rangVise(milieux, 2, -59), rangVise(milieux, 2, -900)], [2, 1, 0]);
});

test('égalités : chaque ligne passe devant la précédente sans glisser, sauf la première', () => {
  const html = r(OrdreEgalites, { titre: 'Égalité à 6, à départager', lignes: [{ cle: 'a', nom: 'Ilse' }, { cle: 'b', nom: 'Dorian', detail: 'relance 3' }], relance: { libelle: '1d8', onToucher: rien }, onOrdre: rien });
  assert.deepEqual(html.match(/aria-label="[^"]*passe devant[^"]*"/g), ['aria-label="Dorian passe devant Ilse"']);
  assert.match(bouton(html, '1d8'), /ts-jet ts-fam-comp/);
  assert.match(regle('.ts-egalite'), /touch-action: none/);
});

test('journal : à régler d’abord, un retour par ligne, une ligne annulée reste, barrée et sans menu', () => {
  const e = (cle: string, plus = {}) => ({ cle, titre: `titre-${cle}`, ...plus });
  const p = { menu: 'b', onMenu: rien, onRetour: rien, annuler: { onToucher: rien, raison: 'Rien à reprendre' } };
  const html = r(JournalSeance, {
    ...p, attente: [e('a', { suite: 'SUR QUI' })],
    rounds: [{ titre: 'Round 1', entrees: [e('b', { acteur: { nom: 'Ilse', camp: 'joueur' }, retour: 'Rend 4 points.' }), e('c', { annulee: 'annulé', retour: 'x', suite: 'PLUS RIEN' }), e('d', { acteur: { nom: 'Docker', camp: 'neutre' } })] }, { titre: 'Round 0', entrees: [] }],
  });
  assert.ok(html.indexOf('SUR QUI') < html.indexOf('Round 1'));
  assert.doesNotMatch(html, /Round 0|PLUS RIEN|Rien encore/);
  assert.equal((html.match(/aria-label="Menu : /g) ?? []).length, 1);
  assert.match(html, /aria-label="Menu : Ilse titre-b" aria-expanded="true"/);
  assert.match(html, /Rend 4 points\..*Annuler l’action/);
  assert.match(html, /<s>titre-c<\/s>.*annulé/);
  assert.match(html, /ts-acteur-joueur">Ilse.*ts-acteur-neutre">Docker/);
  assert.match(regle('.ts-acteur-neutre'), /dashed/);
  assert.match(html, / disabled=""[^>]*>.*Rien à reprendre/);
  assert.match(html, /MJ seul/);
  assert.match(r(JournalSeance, { ...p, menu: null, rounds: [] }), /Rien encore\./);
});

test('chemin : une étape courante, une étape faite se dit, les repères disent s’ils sont acquis', () => {
  const html = r(CheminEtapes, { nom: 'Chemin', courante: 'b', onChoisir: rien, etapes: [{ cle: 'a', nom: 'Le sas', etat: 'faite' }, { cle: 'b', nom: 'La grille', etat: 'libre', precision: 'sans jet' }, { cle: 'c', nom: 'Le relais', etat: 'a-venir' }] });
  assert.match(html, /--ts-colonnes:3/);
  assert.equal((html.match(/aria-current="step"/g) ?? []).length, 1);
  assert.match(html, /<span class="ts-lu">1, fait<\/span>/);
  assert.doesNotMatch(html, /disabled/);
  assert.match(r(ReperesEtape, { onBasculer: rien, reperes: [{ cle: 'a', nom: 'Badge', acquis: true }, { cle: 'b', nom: 'Code', acquis: false }] }), /aria-pressed="true".*acquis.*aria-pressed="false".*pas encore/);
});

test('façon de faire : un jet, sans jet, fermée puis expliquée, ou seulement racontée', () => {
  assert.match(bouton(r(FaconDeFaire, { titre: 'Crocheter', moyen: { type: 'jet', libelle: 'Réparation 8', onLancer: rien } }), 'Réparation 8'), /ts-jet ts-fam-comp/);
  const ouverte = r(FaconDeFaire, { titre: 'Badge', moyen: { type: 'sans-jet' } });
  assert.match(ouverte, /ts-facon-ouverte.*sans jet/);
  assert.doesNotMatch(ouverte, /<button/);
  const fermee = (o: boolean) => r(FaconDeFaire, { titre: 'Relève', moyen: { type: 'fermee', ouverte: o, onBasculer: rien, reponse: 'LA RÉPONSE' } });
  assert.match(fermee(true), /ts-facon-fermee.*aria-expanded="true".*LA RÉPONSE/);
  assert.doesNotMatch(fermee(false), /LA RÉPONSE/);
  assert.doesNotMatch(r(FaconDeFaire, { titre: 'Forcer' }), /<button|ts-facon-acquis/);
});

test('notes : deux moitiés nommées, un encadré ambre ou rouge, un texte à lire en paragraphes et ses paroles en italique', () => {
  const html = r(MoitiesTable, { joueurs: 'À DIRE', mj: 'À TOI' });
  assert.match(html, /Aux joueurs<\/h2>.*À DIRE.*Pour toi<\/h2>.*À TOI/);
  assert.match(r(EncadreMj, { action: h('button') }, 'texte'), /class="ts-encadre" role="note"/);
  assert.match(r(EncadreMj, { forte: true }, 'texte'), /ts-encadre-forte/);
  const lire = r(ALire, {}, 'Un quai.\n\n« Entrez », dit-elle. « Oubli');
  assert.equal((lire.match(/<p>/g) ?? []).length, 2);
  assert.match(lire, /<p><em>« Entrez »<\/em>, dit-elle\. « Oubli<\/p>/);
  assert.match(lire, /aria-label="À lire"/);
  assert.match(r(ALire, { place: 'moitie', grand: true }, 'Un quai.'), /^<div class="ts-lire ts-lire-moitie ts-lire-grand">/);
});

test('action de poste : le nom, le prix et le jet ; impossible, elle reste là, éteinte, et sa raison prend la place du jet', () => {
  const possible = r(ActionPoste, { nom: 'Virer de bord', prix: '2 PC', jet: '2d6 +4 ≥ 9', onToucher: rien });
  assert.match(possible, /<span class="ts-acte-nom">Virer de bord<\/span><b class="ts-acte-prix">2 PC<\/b><small class="ts-acte-dessous">2d6 \+4 ≥ 9<\/small>/);
  assert.doesNotMatch(possible, /disabled/);
  const impossible = r(ActionPoste, { nom: 'Colmater', prix: '3 PC', jet: '2d6 +4 ≥ 8', raison: 'Il manque 1 PC', onToucher: rien });
  assert.match(impossible, / disabled=""/);
  assert.match(impossible, /3 PC.*Il manque 1 PC/);
  assert.doesNotMatch(impossible, /2d6/);
  assert.doesNotMatch(r(ActionPoste, { nom: 'Passer', onToucher: rien }), /<b[ >]|<small/);
  assert.match(r(ActionPoste, { nom: 'Rompre', choisie: true, onToucher: rien }), /aria-pressed="true"/);
  const poste = (n: number) => r(ActionsPostes, { postes: Array.from({ length: n }, (_, i) => ({ cle: `${i}`, titre: `Poste ${i}`, actions: 'A' })) });
  assert.match(poste(2), /--ts-colonnes:2/);
  assert.match(poste(5), /--ts-colonnes:3/);
  assert.match(r(ActionsPostes, { postes: [{ cle: 'a', titre: 'Passerelle', actions: 'ACTIONS', vide: 'Personne à ce poste' }] }), /Personne à ce poste/);
});

test('propre à la séance : les quatre formes, arrêtées à leurs bouts ; serré, ni jauge ni aide ; rien à dire, pas de bloc', () => {
  const e = (forme: Any, plus = {}) => ({ cle: 'x', nom: 'Méfiance', famille: 'psy', aide: 'AIDE', forme, ...plus });
  const jauge = (valeur: number, serree?: boolean) => r(LignePropre, { serree, element: e({ type: 'jauge', valeur, max: 6, onFixer: rien }, { jet: { nom: 'Lancer', possible: valeur > 0, onLancer: rien }, onRegle: rien }) });
  assert.match(bouton(jauge(0), 'un de moins'), / disabled=""/);
  assert.match(bouton(jauge(0), 'aria-label="Lancer"'), / disabled=""/);
  assert.doesNotMatch(bouton(jauge(0), 'un de plus'), /disabled/);
  assert.match(bouton(jauge(6), 'un de plus'), / disabled=""/);
  assert.equal((jauge(2).match(/ts-jauge-cran/g) ?? []).length, 6);
  assert.equal((jauge(2).match(/ts-jauge-plein/g) ?? []).length, 2);
  assert.match(jauge(2), /aria-label="Méfiance : 2 sur 6"/);
  assert.match(jauge(2), /AIDE/);
  assert.doesNotMatch(jauge(2, true), /ts-jauge|AIDE/);
  const sansMax = r(LignePropre, { element: e({ type: 'compteur', valeur: 40, onFixer: rien }) });
  assert.doesNotMatch(sansMax, /disabled|<small>/);
  assert.match(r(LignePropre, { element: e({ type: 'case', oui: true, onBasculer: rien }) }), /aria-label="Méfiance : oui" aria-pressed="true"/);
  assert.match(r(LignePropre, { element: e({ type: 'texte', texte: 'Pistolet court' }) }), /Pistolet court/);
  assert.equal(r(PropreSeance, { seance: 'Le quai 9', elements: [] }), '');
  assert.match(r(PropreSeance, { seance: 'Le quai 9', elements: [e({ type: 'texte', texte: 'x' })] }), /Propre à la séance · Le quai 9<\/h2>.*MJ seul/);
});

test('mesures : 44 px au moins sous le doigt, 14 px au moins pour un texte, ni opacité ni position fixe', () => {
  for (const [s, p] of [['.ts-selecteur', 'height'], ['.ts-ordre-qui', 'height'], ['.ts-ordre-mini-tete', 'height'], ['.ts-ordre-mini-tete', 'width'], ['.ts-ruban-image', 'height'], ['.ts-ruban-image', 'width'], ['.ts-etape', 'min-height'], ['.ts-jauge-cran', 'height'], ['.ts-jauge-cran', 'width'], ['.ts-case-prov', 'height'], ['.ts-son', 'min-height'], ['.ts-acte', 'min-height'], ['.ts-propre-de', 'height'], ['.ts-egalite', 'min-height']] as const)
    assert.ok(nombre(s, p) >= 44, `${s} ${p}`);
  // Two small pieces of text whose zone is larger than what is seen: 8 px above and below 28, 12 px above and below a line of 20.
  assert.ok(nombre('.ts-ordre-tous', 'min-height') + 2 * 8 >= 44 && /inset: -8px 0/.test(regle('.ts-ordre-tous::after')));
  assert.ok(16 * 1.25 + 2 * 12 >= 44 && /inset: -12px -4px/.test(regle('.ts-propre-regle::after')));
  const tailles = [...css.matchAll(/font-size:\s*([^;}]+)/g), ...css.matchAll(/font:\s*(?:\d+ )?([^/;]+)\//g)].map((m) => m[1]!);
  assert.ok(tailles.length >= 35);
  for (const t of tailles) assert.ok(parseFloat(t.replace(/^var\(--t-(\d+)\)$/, '$1')) >= 14, t);
  assert.doesNotMatch(css, /opacity|position: fixed/);
});

test('aucun composant de structure ne lit une donnée ni une règle : tout arrive par propriétés', () => {
  for (const [nom, texte] of SOURCES) {
    const imports = [...texte.matchAll(/^import[\s\S]*?from '([^']+)';|^import '([^']+)';/gm)].map((m) => m[1] ?? m[2]!);
    for (const i of imports) assert.match(i, /^(react|lucide-react|\.\/[a-z-]+(\.css)?)$/, `${nom} : ${i}`);
    assert.doesNotMatch(texte, /\bfetch\(|import\(|localStorage/, nom);
  }
});

test('planche : ses quatre parties se rendent, et les écrans d’exemple aux couleurs de la table', () => {
  const html = r(Structure, {});
  assert.equal((html.match(/<h1>/g) ?? []).length, 4);
  for (const c of ['ts-regie', 'ts-selecteur', 'ts-dernier-jet', 'ts-ruban', 'ts-ordre-rang', 'ts-ordre-mini', 'ts-egalites', 'ts-journal', 'ts-chemin', 'ts-facon', 'ts-moities', 'ts-lire-seul', 'ts-acte', 'ts-propre', 'ts-encadre'])
    assert.match(html, new RegExp(`class="${c}[" ]|class="[^"]* ${c}[" ]`), c);
  for (const ecran of ['combat', 'vaisseaux', 'notes', 'fiche']) {
    const e = r(EcranExemple, { ecran });
    assert.match(e, /^<div class="ts-racine ps-ecran">/);
    assert.equal((e.match(/class="[^"]*ts-principal/g) ?? []).length, 1, `${ecran} : une seule touche pleine`);
  }
});
