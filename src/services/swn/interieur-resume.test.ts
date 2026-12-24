import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-carte-rendu-apercus-resume (AD-apercus-1, CS-24, CS-25): the `resume` of the sheet linked to a body, by
// the door `lireInterieur`: from `contenu_public` of the first section the reader reads, 280 characters at most, no GM block.
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { contenuPublic } = await import('../markdown.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { lireInterieur } = await import('./interieur.js');

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  for (const t of ['swn_routes', 'swn_zones', 'swn_systemes']) db.prepare(`DELETE FROM ${t} WHERE galaxie_id=?`).run(g);
  const sid = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0,NULL)")
    .run(g, univers, 's', 'Port', 3, 4).lastInsertRowid as number;
  const ins = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, description, orbite, heure, taille, aspect, fiche_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  ins.run(sid, 'e', 'etoile', null, 0, 'orange', null, null, 0, 0, 0.2, '{}', null);
  const lier = (cle: string, fiche: number | null, desc: string | null = 'Secret du MJ') => ins.run(sid, cle, 'planete', null, 0, 'rocheux', cle, desc, 2, 3, 0.1, '{}', fiche);
  const fiche = (titre: string, sections: { source: string; joueurs: number; ordre: number }[]) => {
    const f = db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES (?, 'ecran', ?, 'lieu', ?, '{}', 1, 1)")
      .run(`k${titre.replace(/\W/g, '')}`, univers, titre).lastInsertRowid as number;
    for (const [i, s] of sections.entries()) {
      db.prepare("INSERT INTO sections (cle, fiche_id, titre, contenu, contenu_public, joueurs_lisent, ordre, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?, '2026-01-01T00:00:00Z')")
        .run(`sec-${f}-${i}`, f, `S${i}`, s.source, contenuPublic(s.source), s.joueurs, s.ordre);
    }
    return f;
  };
  const a = (u: string, modeJoueur = false) => ({ compteId: cid(u), modeJoueur });
  const planete = (acteur: any, cle = 'p') => lireInterieur(db, acteur, univers, g, 3, 4).astres.find((x) => x.cle === cle)! as any;
  return { db, lier, fiche, a, planete };
}

const LONG = Array.from({ length: 70 }, (_, i) => `mot${i}`).join(' ');

test('joueuse : le résumé vient de contenu_public, sans bloc :::mj ni texte de la source, et la description reste absente', () => {
  const w = monde();
  const f = w.fiche('Port franc', [{ source: 'Un port **vivant**.\n\n:::mj\nLe gouverneur est vendu.\n:::\n\nOuvert à tous.', joueurs: 1, ordre: 1 }]);
  w.lier('p', f);
  for (const acteur of [w.a('lea'), w.a('antor', true)]) {
    const p = w.planete(acteur);
    assert.deepEqual(p.fiche, { id: f, titre: 'Port franc', resume: 'Un port vivant. Ouvert à tous.' });
    assert.ok(!JSON.stringify(p).includes('gouverneur') && !JSON.stringify(p).includes(':::'));
    assert.equal('description' in p, false);
  }
});

test("joueuse : le résumé vient de la première section qu'elle lit, jamais d'une section MJ seul plus haute", () => {
  const w = monde();
  const f = w.fiche('Dossier', [
    { source: 'Vérité cachée du MJ', joueurs: 0, ordre: 1 },
    { source: 'Rumeur publique', joueurs: 1, ordre: 2 },
    { source: 'Troisième', joueurs: 1, ordre: 3 },
  ]);
  w.lier('p', f);
  assert.equal(w.planete(w.a('lea')).fiche.resume, 'Rumeur publique');
  assert.ok(!JSON.stringify(w.planete(w.a('lea'))).includes('Vérité'));
  assert.equal(w.planete(w.a('antor')).fiche.resume, 'Vérité cachée du MJ'); // the GM reads the first one
});

test("joueuse : une section dont le public est vide (tout en :::mj) est sautée, pas résumée en vide", () => {
  const w = monde();
  const f = w.fiche('Trame', [
    { source: ':::mj\nTout est secret\n:::', joueurs: 1, ordre: 1 },
    { source: 'Le visible', joueurs: 1, ordre: 2 },
  ]);
  w.lier('p', f);
  const r = w.planete(w.a('lea')).fiche.resume;
  assert.equal(r, 'Le visible');
});

test('joueuse qui ne lit aucune section : fiche nulle, ni résumé ni titre, ni description', () => {
  const w = monde();
  const f = w.fiche('Dossier fermé', [{ source: 'Rien pour toi', joueurs: 0, ordre: 1 }]);
  w.lier('p', f);
  const p = w.planete(w.a('lea'));
  assert.equal(p.fiche, null);
  assert.ok(!JSON.stringify(p).includes('Rien pour toi') && !JSON.stringify(p).includes('Dossier fermé') && !JSON.stringify(p).includes('Secret du MJ'));
});

test('le résumé d\'un texte de plus de 280 caractères fait 280 au plus, coupé sur un mot, « … » compris', () => {
  const w = monde();
  assert.ok(LONG.length > 400);
  const f = w.fiche('Long', [{ source: LONG, joueurs: 1, ordre: 1 }]);
  w.lier('p', f);
  const r = w.planete(w.a('lea')).fiche.resume as string;
  assert.ok(r.length <= 280 && r.length > 250, `longueur ${r.length}`);
  assert.ok(r.endsWith('…'));
  assert.ok(LONG.startsWith(r.slice(0, -1)) && LONG[r.length - 1] === ' ');
});

test("une fiche lisible sans texte public n'a pas de clé resume ; un astre sans fiche reçoit fiche nulle", () => {
  const w = monde();
  const f = w.fiche('Vide', [{ source: '', joueurs: 1, ordre: 1 }]);
  w.lier('p', f);
  w.lier('q', null);
  // a sheet the player reads through an empty section only is not readable, GM sees it
  const mj = w.planete(w.a('antor'));
  assert.equal('resume' in (mj.fiche ?? {}), false);
  assert.equal(w.planete(w.a('lea'), 'q').fiche, null);
});
