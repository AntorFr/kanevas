import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// B-92, rewritten for AD-image-astre-4: illustrerFiche records the live image of a linked body on its sheet — it renders nothing and
// adds no file; its guards stay: non_liee, introuvable (hidden system), refuse (a player, a GM in player mode).
process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { migrate, openDb } = await import('../../db/db.js');
const { semerMondeOutilsSwn } = await import('../../outils/swn/monde-carte-spatiale.js');
const { viderCacheBlocs } = await import('./cache-blocs.js');
const { illustrerFiche } = await import('./illustration.js');

const erreur = (f: () => unknown) => { try { f(); } catch (e: any) { return e; } return null; };
const q0 = JSON.parse(readFileSync(fileURLToPath(new URL('../../../rust/modules/coeur/tests/fixtures/generation-systemes.json', import.meta.url)), 'utf8')).systemes[0].entree as { q: number; r: number };

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  assert.equal(semerMondeOutilsSwn(db), true);
  viderCacheBlocs();
  const q = (sql: string, ...a: unknown[]) => db.prepare(sql).all(...a) as any[];
  const cid = (u: string) => q('SELECT id FROM comptes WHERE username=?', u)[0].id as number;
  const univers = q('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai")[0].id as number;
  const g = q('SELECT id FROM swn_galaxies WHERE univers_id = ?', univers)[0].id as number;
  const a = (u: string, modeJoueur = false) => ({ compteId: cid(u), modeJoueur });
  const { q: hq, r: hr } = q0;
  const sid = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'s','S',?,?,0.75,'#8b9bf0','',0,0)")
    .run(g, univers, hq, hr).lastInsertRowid as number;
  const astre = (cle: string, nom: string | null, fiche: number | null) =>
    db.prepare("INSERT INTO swn_astres (systeme_id, cle, genre, type, orbite, heure, taille, aspect, nom, fiche_id) VALUES (?,?,'planete','rocheux',1,3,0.1,'{}',?,?)").run(sid, cle, nom, fiche);
  const fiche = (titre: string, joueursLisent: boolean) => {
    const id = db.prepare("INSERT INTO fiches (cle, creee_via, univers_id, type, titre, charge, cree_le, modifie_le) VALUES ('k' || hex(randomblob(6)), 'ecran', ?, 'lieu', ?, '{}', 1, 1)").run(univers, titre).lastInsertRowid as number;
    db.prepare("INSERT INTO sections (cle, fiche_id, titre, ordre, contenu, modifie_le, joueurs_lisent) VALUES ('texte', ?, 'Texte', 1, '', '2026-01-01', ?)").run(id, joueursLisent ? 1 : 0);
    return id;
  };
  const illu = (id: number) => q('SELECT f.* FROM fiches x JOIN fichiers f ON f.id = x.illustration_fichier_id WHERE x.id = ?', id)[0];
  const compte = (t: string) => q(`SELECT count(*) n FROM ${t}`)[0].n as number;
  const swn = () => ['swn_astres', 'swn_formations', 'swn_systemes', 'swn_zones'].map((t) => JSON.stringify(q(`SELECT * FROM ${t}`)));
  return { db, univers, g, a, astre, fiche, illu, compte, swn, q };
}

test('corps lié à une fiche : la paire est posée, aucun fichier, aucune ligne swn_* ne bouge ; la réponse est {ficheId, titre}', () => {
  const w = monde();
  const f = w.fiche('Port', true);
  const id = w.astre('p1', 'Bellone', f).lastInsertRowid;
  const avant = w.swn();
  const fichiers = w.compte('fichiers');
  const res = illustrerFiche(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1');
  assert.deepEqual(res, { ficheId: f, titre: 'Port' });
  assert.equal(w.compte('fichiers'), fichiers);
  assert.equal(w.illu(f), undefined);
  assert.deepEqual(w.q('SELECT illustration_outil o, illustration_ref r FROM fiches WHERE id = ?', f)[0], { o: 'swn/galaxie', r: String(id) });
  assert.deepEqual(w.swn(), avant);
});

test('fiche non lue des joueurs ou corps sans nom : même résultat, la paire est posée', () => {
  const w = monde();
  const f = w.fiche('Secret', false);
  w.astre('p9', null, f);
  assert.deepEqual(illustrerFiche(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p9'), { ficheId: f, titre: 'Secret' });
  assert.equal(w.q('SELECT illustration_outil o FROM fiches WHERE id = ?', f)[0].o, 'swn/galaxie');
});

test('non_liee : corps sans fiche, invalide, message fixe, rien d\'écrit ; clé inconnue : introuvable', () => {
  const w = monde();
  w.astre('p1', 'Libre', null);
  const avant = JSON.stringify(w.q('SELECT * FROM fiches'));
  const e = erreur(() => illustrerFiche(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'p1'));
  assert.equal(e.code, 'invalide');
  assert.equal(e.detail, 'non_liee');
  assert.equal(e.message, "Ce corps n'est lié à aucune fiche.");
  assert.equal(erreur(() => illustrerFiche(w.db, w.a('antor'), w.univers, w.g, q0.q, q0.r, 'zz'))?.code, 'introuvable');
  assert.equal(JSON.stringify(w.q('SELECT * FROM fiches')), avant);
});

test('joueuse et MJ en mode joueur : refuse, la fiche est inchangée', () => {
  const w = monde();
  const f = w.fiche('Port', true);
  w.astre('p1', 'Bellone', f);
  for (const acteur of [w.a('lea'), w.a('antor', true)]) {
    assert.equal(erreur(() => illustrerFiche(w.db, acteur, w.univers, w.g, q0.q, q0.r, 'p1'))?.code, 'refuse');
  }
  assert.equal(w.q('SELECT illustration_outil o FROM fiches WHERE id = ?', f)[0].o, null);
});

test('système secret et joueuse : introuvable (pas refuse)', () => {
  const w = monde();
  const f = w.fiche('Port', true);
  w.astre('p1', 'B', f);
  w.db.prepare('UPDATE swn_systemes SET secret = 1').run();
  assert.equal(erreur(() => illustrerFiche(w.db, w.a('lea'), w.univers, w.g, q0.q, q0.r, 'p1'))?.code, 'introuvable');
});

test("balayage : ajouterFichier n'est appelé par aucun fichier de services/swn ni d'outils/swn", () => {
  // The two folders the walk stays under, by literal (AD-sous-systeme-5); `racine` only cuts the reported paths short.
  const DOSSIERS = ['src/services/swn', 'src/outils/swn'];
  const racine = fileURLToPath(new URL('../../../', import.meta.url));
  const trouves: string[] = [];
  const parcourir = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) parcourir(p);
      else if (/\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name) && /\bajouterFichier\b/.test(readFileSync(p, 'utf8'))) trouves.push(p.slice(racine.length));
    }
  };
  for (const d of DOSSIERS) if (existsSync(join(racine, d))) parcourir(join(racine, d));
  assert.deepEqual(trouves, []);
});
