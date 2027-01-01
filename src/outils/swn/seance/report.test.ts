// The report of a character (session model § 4.4, § 4.5), pure: played by the module itself on an invented character, and a
// sheet held here as the tool holds it (its state of play normalised, a line at zero gone).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { schemaLigneReport, schemaResultatReport, type ChoixReport, type Commande, type Lecture, type LigneReport, type ParticipantAReporter } from '../../table/seance/contrat.js';
import { appliquerEcart, type Ecart } from '../../table/seance/ecarts.js';
import { calculer, normaliserJeu, type Catalogue, type LigneEquipement } from '../personnages/index.js';
import { ecartsRafraichir, inventaireDe, LIEUX, modulePj, resteDe, schemaEtatPj, type AmorcePj, type ContextePj, type EtatPj, type Lieu } from './pj.js';
import { conclureReportPj, preparerReportPj, proposerReportPj } from './report.js';

const { catalogue: _nom, version, ...natures } = JSON.parse(readFileSync('src/outils/swn/exemples/catalogue-essai-personnages.json', 'utf8'));
const CATALOGUE: Catalogue = { version, natures };
const CTX: ContextePj = { personnages: { catalogue: CATALOGUE, reglages: { version: '1' } } };
const [MAELLE] = JSON.parse(readFileSync('src/outils/swn/exemples/personnages-essai.json', 'utf8')).personnages;
const E = 'entite:pj.maelle';

interface Entree { id: string; ecarts: Ecart[]; durables: { n: number; action: Record<string, unknown> }[]; annulee: boolean }
type Sort = { statut: ParticipantAReporter['durables'][number]['statut']; resultat: Record<string, unknown> | null };

/** One session of one character and their sheet: the journal is folded from its start each time, as the core does. */
class Table {
  fiche: AmorcePj = {
    source: { outil: 'swn/personnages', cle: 'maelle-d-essai', id: 41, version: 3, version_jeu: 5, catalogue: '1.0', reglages: '1' },
    histoire: structuredClone(MAELLE.histoire), xp: MAELLE.xp, credits: MAELLE.credits, libre: false, jeu: structuredClone(MAELLE.etat_jeu),
  };
  readonly depart: EtatPj = modulePj.vide(this.fiche, CTX);
  readonly entrees: Entree[] = [];
  readonly sorts = new Map<string, Sort>();
  private noms = 0;

  get etat(): EtatPj {
    const e = this.entrees.filter((x) => !x.annulee).flatMap((x) => x.ecarts).reduce<unknown>((doc, ecart) => {
      const r = appliquerEcart(doc, ecart);
      return 'doc' in r ? r.doc : doc;
    }, this.depart);
    return schemaEtatPj.parse(e) as unknown as EtatPj;
  }
  jouer(nom: string, donnees: Record<string, unknown>): string {
    const etat = this.etat;
    const lecture = { etat: (espace: string) => (espace === E ? etat : { scene: null }), participant: () => ({ pid: 'p-maelle', genre: 'swn/pj' }), systeme: CTX } as unknown as Lecture<ContextePj>;
    const commande = { sorte: `swn/pj:${nom}`, forme: 1, donnees, espace: E, acteur: { compte: 1, role: 'mj', porte: 'ecran' } } as unknown as Commande;
    const d = modulePj.decider(lecture, commande, { reel: () => 0.5, cle: () => `essai${String(this.noms += 1).padStart(7, '0')}` });
    assert.ok('entrees' in d, JSON.stringify(d));
    const id = `se.${this.entrees.length + 1}`;
    const durables = (d.entrees[0]!.durables ?? []).map(({ n, action }) => ({ n, action }));
    this.entrees.push({ id, ecarts: [...d.entrees[0]!.ecarts], durables, annulee: false });
    for (const x of durables) this.sorts.set(`${id}/${x.n}`, { statut: 'a_faire', resultat: null });
    return id;
  }
  /** Undoes an entry: what it asked of the sheet is no longer to do, or is to take back (`rapprocherDurables`). */
  annuler(id: string): void {
    this.entrees.find((e) => e.id === id)!.annulee = true;
    for (const [cle, s] of this.sorts) if (cle.startsWith(`${id}/`) && s.statut === 'fait') s.statut = 'a_defaire';
  }
  get durables(): ParticipantAReporter['durables'] {
    return this.entrees.flatMap((e) => e.durables.map((d) => ({ entree: e.id, n: d.n, forme: 1, action: d.action, ...this.sorts.get(`${e.id}/${d.n}`)!, annulee: e.annulee })))
      .filter((d) => !d.annulee || d.statut === 'a_defaire').map(({ annulee: _a, ...d }) => d);
  }
  /** What the GM is shown: nothing that did not move. */
  proposer(): LigneReport[] {
    const lignes = proposerReportPj(this.etat, this.fiche, CTX, this.durables);
    for (const l of lignes) schemaLigneReport.parse(l);
    return lignes.filter((l) => l.sorte === 'durable' || l.proposition !== 'rien');
  }
  /** Writes choices as the service does: the inventory, the state of play, then the entry. */
  reporter(choix: ChoixReport[]): void {
    const { etat, durables } = this;
    const r = preparerReportPj(etat, this.fiche, CTX, durables, choix);
    if ('refus' in r) throw new Error(`${r.refus.code} ${r.refus.champ ?? ''}: ${r.refus.raison}`);
    const f = structuredClone(this.fiche);
    if (r.inventaire) Object.assign(f, structuredClone(r.inventaire), { source: { ...f.source, version: f.source.version + 1 } });
    if (r.jeu) {
      const jeu = normaliserJeu(calculer({ ...f.histoire, xp: f.xp, credits: f.credits, libre: false }, CATALOGUE, CTX.personnages.reglages, f.jeu).fiche, r.jeu);
      if (JSON.stringify(jeu) !== JSON.stringify(f.jeu)) Object.assign(f, { jeu, source: { ...f.source, version_jeu: f.source.version_jeu + 1 } });
    }
    this.fiche = f;
    const ecarts = conclureReportPj(etat, E, f, CTX, r);
    schemaResultatReport.parse({ ecarts, durables: r.durables });
    // Fresh, every delta means something: one that did not would make the core refuse the whole entry.
    ecarts.reduce<unknown>((doc, e) => { const p = appliquerEcart(doc, e); assert.ok('doc' in p, `${JSON.stringify(e)} ${JSON.stringify(p)}`); return p.doc; }, etat);
    this.entrees.push({ id: `se.${this.entrees.length + 1}`, ecarts, durables: [], annulee: false });
    for (const d of r.durables) this.sorts.set(`${d.entree}/${d.n}`, { statut: d.statut, resultat: structuredClone(d.resultat) });
  }
  /** The choice the page makes by itself: the session where it moved, the sheet where only the sheet did, every action. */
  toutReporter(conflit: 'seance' | 'fiche' | 'difference' = 'seance'): void {
    this.reporter(this.proposer().map((l) => choisir(l, conflit)));
  }
  /** How many of each object, by catalogue key, on the sheet and at the table. */
  get surFiche(): Record<string, number> { return compte((this.fiche.histoire.equipement ?? []).map((l: LigneEquipement) => [l.id, l.qte || 1])); }
  get aTable(): Record<string, number> { return compte(Object.values(inventaireDe(this.etat, CTX)).flat().map((o) => [o.id ?? o.nom, o.qte])); }
}
const compte = (paires: [string, number][]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [k, n] of paires) if (n > 0) out[k] = (out[k] ?? 0) + n;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
};
const choisir = (l: LigneReport, conflit: 'seance' | 'fiche' | 'difference' = 'seance'): ChoixReport => (l.sorte === 'champ'
  ? { v: 1, sorte: 'champ', chemin: l.chemin, choix: l.proposition === 'conflit' ? conflit : l.proposition === 'garder' ? 'fiche' : 'seance' }
  : { v: 1, sorte: 'durable', entree: l.entree, n: l.n, statut: l.statut === 'a_defaire' ? 'defait' : 'fait' });
const champ = (chemin: string, choix: 'seance' | 'fiche' | 'difference'): ChoixReport => ({ v: 1, sorte: 'champ', chemin, choix });
const action = (entree: string, statut: 'fait' | 'ecarte' | 'defait'): ChoixReport => ({ v: 1, sorte: 'durable', entree, n: 1, statut });
const DEPART = { 'cuirasse-d-essai': 1, 'grenade-d-essai': 3, 'lame-d-essai': 1, 'pistolet-d-essai': 1, 'targe-d-essai': 1 };
const libelles = (t: Table): string[] => t.proposer().map((l) => l.libelle);

test('rien n\'a bougé : rien n\'est proposé', () => {
  assert.deepEqual(new Table().proposer(), []);
});

for (const choix of ['seance', 'fiche', 'difference'] as const) {
  test(`un champ qui a bougé des deux côtés, choix « ${choix} » : la fiche prend sa valeur, et le report d'après ne propose rien`, () => {
    const t = new Table();
    t.jouer('pv', { delta: -4 });
    // Meanwhile the player gave themselves one point back on the sheet: 9 became 10.
    t.fiche = { ...t.fiche, jeu: { ...t.fiche.jeu, pv_actuels: 10 } };
    const [l] = t.proposer();
    assert.deepEqual(l, { sorte: 'champ', chemin: '/jeu/pv_actuels', libelle: 'Points de vie', repere: { seance: 9, fiche: 9 }, seance: 5, fiche: 10, proposition: 'conflit', difference: 6 });
    t.reporter([champ('/jeu/pv_actuels', choix)]);
    const voulu = { seance: 5, fiche: 10, difference: 6 }[choix];
    assert.equal(t.fiche.jeu.pv_actuels, voulu);
    assert.equal(t.etat.jeu.pv_actuels, 5, 'la table garde ses points de vie');
    assert.deepEqual(t.etat.reperes['/jeu/pv_actuels'], { seance: 5, fiche: voulu });
    assert.deepEqual(t.proposer(), []);
    // The next wound is worth what it is worth, whatever was chosen before.
    t.jouer('pv', { delta: -2 });
    assert.deepEqual(t.proposer().map((x) => x.sorte === 'champ' && [x.proposition, x.difference]), [['ecrire', voulu - 2]]);
  });
}

test('les quatre rangs du tableau, et la différence ne passe jamais le maximum', () => {
  const t = new Table();
  t.fiche = { ...t.fiche, jeu: { ...t.fiche.jeu, pv_actuels: 11 } };
  assert.deepEqual(t.proposer().map((l) => l.sorte === 'champ' && [l.chemin, l.proposition, l.seance, l.fiche]), [['/jeu/pv_actuels', 'garder', 9, 11]]);
  t.jouer('pv', { delta: 6 });
  const [l] = t.proposer();
  const { pv_max } = t.depart.derive;
  assert.ok(l?.sorte === 'champ' && l.proposition === 'conflit' && l.difference === Math.min(pv_max, 11 + (Math.min(pv_max, 15) - 9)));
  t.jouer('charges', { ligne: '1', delta: -2 });
  t.jouer('objet_deplacer', { ligne: '3', vers: 'bord' });
  assert.deepEqual(t.proposer().map((x) => [x.libelle, x.sorte === 'champ' && x.proposition]), [
    ['Points de vie', 'conflit'], ['Charges de « Pistolet d\'essai »', 'ecrire'], ['Place de « Cuirasse d\'essai »', 'ecrire'],
  ]);
  t.toutReporter();
  assert.deepEqual([t.fiche.jeu.lignes!['1']!.charges_restantes, t.fiche.jeu.lignes!['3']!.etat], [4, 'bord']);
  assert.deepEqual(t.proposer(), []);
});

test('l\'inventaire modifié en séance revient à la fiche, et la table ne le voit pas changer', () => {
  const t = new Table();
  t.jouer('objet_quantite', { ligne: '5', delta: -2 });
  t.jouer('objet_ajouter', { id: 'besace', qte: 2, lieu: 'bord' });
  t.jouer('objet_retirer', { ligne: '4' });
  t.jouer('credits', { delta: -20 });
  const avant = t.aTable;
  assert.deepEqual(libelles(t), ['Retirer 2 « Grenade d\'essai »', 'Ajouter 2 « Besace », laissé à bord', 'Enlever « Targe d\'essai » de l’équipement', 'Retirer 20 crédits']);
  assert.ok(t.proposer().every((l) => l.sorte === 'durable' && l.jouable));
  t.toutReporter();
  assert.deepEqual(t.surFiche, { besace: 2, 'cuirasse-d-essai': 1, 'grenade-d-essai': 1, 'lame-d-essai': 1, 'pistolet-d-essai': 1 });
  assert.deepEqual([t.fiche.credits, t.etat.credits, t.etat.credits_delta], [100, 100, 0]);
  assert.deepEqual(t.fiche.histoire.equipement!.at(-1), { ligne: 6, id: 'besace', qte: 2 });
  assert.equal(t.fiche.histoire.ligne_suivante, 7, 'un numéro de ligne ne sert qu\'une fois');
  assert.equal(t.fiche.jeu.lignes!['6']!.etat, 'bord');
  assert.deepEqual(t.aTable, avant);
  assert.deepEqual(Object.keys(t.etat.stock).filter((k) => k.startsWith('s-')), [], 'une ligne née en séance devient celle de la fiche');
  assert.deepEqual(t.proposer(), []);
});

test('un objet au nom libre ne se reporte pas tout seul : la ligne le dit, et le cocher n\'écrit rien sur la fiche', () => {
  const t = new Table();
  const ajout = t.jouer('objet_ajouter', { nom: 'Médaillon terni', qte: 1, lieu: 'range' });
  const [l] = t.proposer();
  assert.ok(l?.sorte === 'durable' && !l.jouable);
  assert.equal(l.libelle, '« Médaillon terni » (nom libre) : à noter à la main sur la fiche');
  t.reporter([action(ajout, 'fait')]);
  assert.deepEqual(t.surFiche, DEPART);
  assert.deepEqual(t.sorts.get(`${ajout}/1`), { statut: 'fait', resultat: null });
  assert.equal(t.aTable['Médaillon terni'], 1, 'il reste dans la séance');
  assert.deepEqual(t.proposer(), []);
  const jete = t.jouer('objet_retirer', { ligne: Object.keys(t.etat.stock).find((k) => k.startsWith('s-'))! });
  assert.ok(t.proposer().every((x) => x.sorte === 'durable' && x.entree === jete && !x.jouable));
});

test('une pile séparée puis déplacée : la fiche a deux lignes, et la seconde suit la première', () => {
  const t = new Table();
  t.jouer('objet_deplacer', { ligne: '5', vers: 'bord', n: 2 });
  const nee = Object.keys(t.etat.stock).find((k) => k.startsWith('s-'))!;
  t.jouer('objet_quantite', { ligne: nee, delta: -1 });
  t.jouer('objet_deplacer', { ligne: nee, vers: 'pret' });
  const avant = t.aTable;
  t.toutReporter();
  assert.deepEqual(t.fiche.histoire.equipement!.filter((l) => l.id === 'grenade-d-essai').map((l) => [l.ligne, l.qte || 1]), [[5, 1], [6, 1]]);
  assert.equal(t.fiche.jeu.lignes!['6']!.etat, 'pret', 'la place est celle d\'aujourd\'hui');
  assert.deepEqual(t.aTable, avant);
  assert.deepEqual(t.proposer(), []);
});

test('deux achats faits entre deux soirées s\'ajoutent à l\'objet utilisé, avant comme après le report', () => {
  const t = new Table();
  t.jouer('objet_quantite', { ligne: '5', delta: -1 });
  const equipement = t.fiche.histoire.equipement!.map((l) => (l.ligne === 5 ? { ...l, qte: 5 } : l));
  t.fiche = { ...t.fiche, histoire: { ...t.fiche.histoire, equipement } };
  t.toutReporter();
  assert.equal(t.surFiche['grenade-d-essai'], 4);
  assert.equal(resteDe(t.etat, '5'), 4);
  assert.deepEqual(t.proposer(), []);
});

test('annulée après le report, une action est à défaire ; défaite, la fiche et la table se retrouvent', () => {
  const t = new Table();
  const tir = t.jouer('objet_quantite', { ligne: '5', delta: -3 });
  const achat = t.jouer('credits', { delta: -50 });
  t.toutReporter();
  assert.equal(t.surFiche['grenade-d-essai'], undefined, 'une ligne vide sort de la fiche');
  t.annuler(tir);
  t.annuler(achat);
  assert.deepEqual(libelles(t), ['Annulé dans la séance : « Grenade d\'essai » +3', 'Annulé dans la séance : +50 crédits']);
  t.toutReporter();
  assert.deepEqual(t.surFiche, DEPART);
  assert.deepEqual(t.fiche.histoire.equipement!.find((l) => l.id === 'grenade-d-essai'), { ligne: 5, id: 'grenade-d-essai', qte: 3 }, 'sous son numéro');
  assert.deepEqual([t.fiche.credits, t.etat.credits + t.etat.credits_delta], [120, 120]);
  assert.deepEqual(t.aTable, DEPART);
  assert.deepEqual(t.proposer(), []);
});

test('annulée avant le report, une action ne se propose pas', () => {
  const t = new Table();
  t.annuler(t.jouer('objet_quantite', { ligne: '5', delta: -3 }));
  assert.deepEqual(t.proposer(), []);
});

test('laisser de côté : la fiche ne suit pas, la table garde sa différence, et ce n\'est plus proposé', () => {
  const t = new Table();
  const tir = t.jouer('objet_quantite', { ligne: '5', delta: -2 });
  t.reporter([action(tir, 'ecarte')]);
  assert.deepEqual([t.surFiche['grenade-d-essai'], t.aTable['grenade-d-essai']], [3, 1]);
  assert.deepEqual(t.proposer(), []);
  t.jouer('objet_quantite', { ligne: '5', delta: -1 });
  t.toutReporter();
  assert.deepEqual([t.surFiche['grenade-d-essai'], t.aTable['grenade-d-essai']], [2, undefined]);
});

test('un choix qui dépend d\'un autre l\'attend ; un choix qui ne nomme rien est refusé', () => {
  const t = new Table();
  const ajout = t.jouer('objet_ajouter', { id: 'besace', qte: 3, lieu: 'range' });
  const usage = t.jouer('objet_quantite', { ligne: Object.keys(t.etat.stock).find((k) => k.startsWith('s-'))!, delta: -1 });
  assert.throws(() => t.reporter([action(usage, 'fait')]), /choix_incomplet.*Ajouter 3 « Besace »/);
  t.reporter([action(ajout, 'fait')]);
  assert.deepEqual([t.surFiche.besace, t.aTable.besace], [3, 2]);
  t.toutReporter();
  assert.deepEqual([t.surFiche.besace, t.aTable.besace], [2, 2]);
  const encore = t.jouer('objet_ajouter', { id: 'besace', qte: 1, lieu: 'range' });
  const parti = t.jouer('objet_retirer', { ligne: Object.keys(t.etat.stock).find((k) => k.startsWith('s-'))! });
  t.reporter([action(encore, 'ecarte'), action(parti, 'fait')]);
  assert.equal(t.surFiche.besace, 2, 'ce qui part d\'un objet laissé de côté ne prend rien à la fiche');
  for (const faux of [champ('/jeu/lignes/99/etat', 'seance'), champ('/jeu/lignes/3/etat', 'difference'), action('se.99', 'fait'), action(ajout, 'fait'), action(ajout, 'defait')]) {
    assert.throws(() => t.reporter([faux]), /choix_invalide/);
  }
  t.jouer('pv', { delta: -1 });
  assert.throws(() => t.reporter([champ('/jeu/pv_actuels', 'seance'), champ('/jeu/pv_actuels', 'fiche')]), /choix_invalide/, 'deux fois la même ligne');
});

test('retirer un objet ne déplace pas les autres : une place que la fiche calculait est écrite', () => {
  const t = new Table();
  // Nothing says where the last lines are: they are where there is room.
  const equipement = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((ligne) => ({ ligne, id: 'cuirasse-d-essai' }));
  t.fiche = { ...t.fiche, histoire: { ...t.fiche.histoire, equipement, ligne_suivante: 10 }, jeu: {} };
  const u = new Table();
  u.fiche = t.fiche;
  (u as { depart: EtatPj }).depart = modulePj.vide(t.fiche, CTX);
  const places = (): (Lieu | undefined)[] => Object.values(modulePj.vide(u.fiche, CTX).jeu.lignes).map((l) => l.etat);
  assert.equal(new Set(places()).size, 2, 'des prêtes et des rangées');
  const avant = places();
  u.jouer('objet_retirer', { ligne: '1' });
  u.toutReporter();
  assert.deepEqual(places(), avant.slice(1));
  assert.deepEqual(u.proposer(), []);
});

test('sans mot sur l\'inventaire, la fiche n\'est pas relue pour la table ; seules ses versions suivent, si rien d\'autre n\'a changé', () => {
  const t = new Table();
  t.jouer('pv', { delta: -1 });
  t.toutReporter();
  assert.equal(t.etat.source.version_jeu, 6);
  assert.deepEqual(ecartsRafraichir(E, t.etat, t.fiche, CTX), [], 'personne n\'est averti que la fiche a changé');
  t.fiche = { ...t.fiche, xp: 12, source: { ...t.fiche.source, version: 9 } };
  t.jouer('pv', { delta: -1 });
  t.toutReporter();
  assert.deepEqual([t.etat.xp, t.etat.source.version], [7, 3], 'l\'expérience donnée au site attend qu\'on relise la fiche');
});

/** A small chance that can be played again: the same seed, the same evening. */
const tirage = (graine: number) => { let s = graine; return (n: number): number => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); }; };

test('trois cents soirées tirées : reporté en entier, la fiche a ce que la table a, la table n\'a pas bougé, et rien ne reste à proposer', () => {
  for (let graine = 1; graine <= 300; graine += 1) {
    const h = tirage(graine);
    const t = new Table();
    const dit = `graine ${graine}`;
    for (let tour = 0; tour < 3; tour += 1) {
      for (let i = 0; i < 6; i += 1) {
        const objets = Object.values(inventaireDe(t.etat, CTX)).flat().filter((o) => o.qte > 0);
        const o = objets[h(objets.length)];
        const quoi = h(7);
        if (quoi === 0 || !o) t.jouer('objet_ajouter', { id: ['besace', 'grenade-d-essai', 'pistolet-d-essai'][h(3)]!, qte: 1 + h(3), lieu: LIEUX[h(3)]! });
        else if (quoi === 1) t.jouer('objet_quantite', { ligne: o.ligne, delta: -1 - h(o.qte) });
        else if (quoi === 2) t.jouer('objet_quantite', { ligne: o.ligne, delta: 1 + h(2) });
        else if (quoi === 3) t.jouer('objet_retirer', { ligne: o.ligne });
        else if (quoi === 4) t.jouer('objet_deplacer', { ligne: o.ligne, vers: LIEUX.filter((l) => l !== o.lieu)[h(2)]!, n: 1 + h(o.qte) });
        else if (quoi === 5) t.jouer('credits', { delta: 1 + h(40) });
        else if (t.etat.jeu.pv_actuels > 0) t.jouer('pv', { delta: -1 });
      }
      const avant = t.aTable;
      const places = Object.fromEntries(LIEUX.map((l) => [l, compte(inventaireDe(t.etat, CTX)[l].map((o) => [o.id!, o.qte]))]));
      t.toutReporter((['seance', 'fiche', 'difference'] as const)[h(3)]!);
      assert.deepEqual(t.aTable, avant, dit);
      assert.deepEqual(t.surFiche, avant, dit);
      const relue = modulePj.vide(t.fiche, CTX);
      assert.deepEqual(Object.fromEntries(LIEUX.map((l) => [l, compte(inventaireDe(relue, CTX)[l].map((o) => [o.id!, o.qte]))])), places, dit);
      assert.equal(t.fiche.credits, t.etat.credits + t.etat.credits_delta, dit);
      assert.deepEqual(t.proposer(), [], dit);
      assert.deepEqual(ecartsRafraichir(E, t.etat, t.fiche, CTX), [], dit);
    }
  }
});
