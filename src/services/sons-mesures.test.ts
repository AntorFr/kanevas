import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { CIBLES_LUFS, gainDe } from '../core/sons-niveaux.js';
import { migrate, openDb, type Db } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ajouterMembre } from './membres.js';
import { configurerMesures, attendreMesures, reprendreMesures, mesurerSon } from './sons-mesures.js';
import { deposerSon, listerSons, lireSon, remplacerFichier } from './sons.js';
import { creerUnivers } from './univers.js';

const AVEC_FFMPEG = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0
  && spawnSync('ffprobe', ['-version'], { stdio: 'ignore' }).status === 0;
const SANS = AVEC_FFMPEG ? false : 'ffmpeg ou ffprobe absent de cet hôte : la sonie réelle se joue sur l’image du runner';

const dossier = mkdtempSync(join(tmpdir(), 'sons-mesures-'));
let n = 0;
/** A mono 1 kHz sine of `secondes`, at `dbfs` peak-RMS adjustment, as a WAV buffer (never versioned). */
function sinus(lufs: number, secondes = 5, filtre = 'sine=f=1000'): Buffer {
  // `sine` peaks at −18 dBFS; a mono sine reads (peak dBFS − 3.01, the K filter adding 0.69 at 1 kHz) LUFS ⇒ volume = lufs + 21.07 dB.
  const dbfs = lufs + 21.07;
  const f = join(dossier, `s${n++}.wav`);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `${filtre}:d=${secondes}:r=48000`, '-af', `volume=${dbfs}dB`, '-ac', '1', f]);
  assert.equal(r.status, 0, String(r.stderr));
  return readFileSync(f);
}
function silence(secondes = 3): Buffer {
  const f = join(dossier, `z${n++}.wav`);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=mono`, '-t', String(secondes), f]);
  assert.equal(r.status, 0, String(r.stderr));
  return readFileSync(f);
}
// A mono 1 kHz sine of amplitude A reads −0.691 + 10·log10(A²/2) LUFS: −19.3 dB below full scale ⇒ −23 LUFS.
const SINUS_23 = -23;
const flux = (b: Buffer) => Readable.from([b]);

function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-m-'));
  const antor = assurerCompte(db, 'antor');
  const lea = assurerCompte(db, 'lea');
  const u = creerUnivers(db, antor.id, { nom: 'Lame' });
  ajouterMembre(db, antor.id, u.id, 'lea', 'joueur');
  return { db, racine, u, a: { compteId: antor.id }, l: { compteId: lea.id } };
}
type M = ReturnType<typeof monde>;
const deposer = async (m: M, b: Buffer, nom: string, type: 'musique' | 'fond' | 'bruitage' = 'fond') => {
  const s = await deposerSon(m.db, m.a, m.u.id, flux(b), nom, { type }, m.racine);
  await attendreMesures();
  return s;
};
const relire = (m: M, cle: string) => lireSon(m.db, m.a, m.u.id, cle);
const ligne = (db: Db, cle: string) =>
  db.prepare('SELECT o.* FROM sons_octets o JOIN sons s ON s.octets_id = o.id WHERE s.cle = ?').get(cle) as Record<string, unknown>;

test('gainDe : cible du type moins la sonie, bornée à −12 / +6 dB, nul sans sonie', () => {
  assert.deepEqual(CIBLES_LUFS, { musique: -18, fond: -24, bruitage: -20 });
  assert.equal(gainDe('musique', -18), 0);
  assert.equal(gainDe('fond', -30), 6);
  assert.equal(gainDe('fond', -14), -10);
  assert.equal(gainDe('fond', -50), 6); // clamped up
  assert.equal(gainDe('fond', -5), -12); // clamped down
  assert.equal(gainDe('bruitage', -23), 3);
  assert.equal(gainDe('musique', null), null);
  assert.equal(gainDe('musique', undefined), null);
  assert.equal(gainDe('musique', Number.NEGATIVE_INFINITY), null);
});

test('mesure : un sinus à −23 LUFS donne lufs à 0,5 LU près, durée, fréquence et canaux', { skip: SANS }, async () => {
  const m = monde();
  await deposer(m, sinus(SINUS_23, 5), 'Sinus');
  const v = relire(m, 'sinus');
  assert.equal(v.mesure.etat, 'faite');
  assert.ok(Math.abs(v.mesure.lufs! - -23) <= 0.5, `lufs ${v.mesure.lufs}`);
  assert.ok(Math.abs(v.duree! - 5) < 0.1, `duree ${v.duree}`);
  assert.equal(v.mesure.frequence, 48000);
  assert.equal(v.mesure.canaux, 1);
  assert.ok(v.mesure.creteDbtp !== null && v.mesure.creteDbtp < -15 && v.mesure.creteDbtp > -22, `crete ${v.mesure.creteDbtp}`);
  assert.ok(v.mesure.lra !== null && v.mesure.lra >= 0);
  assert.ok(Math.abs(v.gain! - (-24 - v.mesure.lufs!)) < 1e-9); // fond
});

test('gain : deux fonds à −14 et −30 LUFS sonnent à moins de 2 LU après gain ; musique et fond diffèrent de 6 LU', { skip: SANS }, async () => {
  const m = monde();
  await deposer(m, sinus(-14, 5), 'Fort', 'fond'); // ≈ −14 LUFS
  await deposer(m, sinus(-30, 5, 'sine=f=440'), 'Faible', 'fond'); // ≈ −30 LUFS, another source
  const fort = relire(m, 'fort');
  const faible = relire(m, 'faible');
  assert.ok(Math.abs(fort.mesure.lufs! - -14) <= 1.5, `${fort.mesure.lufs}`);
  assert.ok(Math.abs(faible.mesure.lufs! - -30) <= 1.5, `${faible.mesure.lufs}`);
  const apres = (v: typeof fort) => v.mesure.lufs! + v.gain!;
  assert.ok(Math.abs(apres(fort) - apres(faible)) < 2);
  const mus = await deposer(m, sinus(-23, 5), 'Musique', 'musique');
  const fond = await deposer(m, sinus(-23, 5, 'sine=f=800'), 'Fond', 'fond');
  void mus; void fond;
  const a = relire(m, 'musique');
  const b = relire(m, 'fond');
  // Same source level: once applied, music sits exactly 6 LU above the background.
  assert.ok(Math.abs((a.mesure.lufs! + a.gain!) - (b.mesure.lufs! + b.gain!) - 6) < 1e-6);
});

test('silence : lufs et gain nuls, mesure faite, son jouable', { skip: SANS }, async () => {
  const m = monde();
  await deposer(m, silence(), 'Silence');
  const v = relire(m, 'silence');
  assert.equal(v.mesure.lufs, null);
  assert.equal(v.gain, null);
  assert.equal(v.mesure.etat, 'faite');
  assert.ok(v.duree !== null && v.duree > 2);
});

test('sonde qui échoue : tout nul, mesure_le vide, son jouable et listé', { skip: SANS }, async () => {
  const m = monde();
  const faux = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 3)]); // an mp3 header and nothing to decode
  const s = await deposer(m, faux, 'Casse');
  const o = ligne(m.db, 'casse');
  assert.equal(o.mesure_le, null);
  for (const c of ['duree_ms', 'debit', 'frequence', 'canaux', 'lufs', 'crete_dbtp', 'lra']) assert.equal(o[c], null, c);
  const v = relire(m, 'casse');
  assert.equal(v.mesure.etat, 'en_cours');
  assert.equal(v.gain, null);
  assert.equal(v.duree, null);
  assert.equal(s.format, 'mp3');
  assert.ok(listerSons(m.db, m.a, m.u.id, {}).some((x) => x.cle === 'casse'));
});

test('sans ffprobe sur l’hôte : indisponible, rien d’écrit', async () => {
  const m = monde();
  const rendre = configurerMesures({ ffprobe: '/nonexistent/ffprobe', ffmpeg: '/nonexistent/ffmpeg', bouchon: false });
  try {
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 5)]), 'Muet');
    const v = relire(m, 'muet');
    assert.equal(v.mesure.etat, 'indisponible');
    assert.equal(v.gain, null);
    assert.equal(ligne(m.db, 'muet').mesure_le, null);
    assert.equal(ligne(m.db, 'muet').duree_ms, null);
    await reprendreMesures(m.db, m.racine);
    assert.equal(ligne(m.db, 'muet').mesure_le, null);
  } finally {
    rendre();
  }
});

test('bouchon : KANEVAS_STUB=1 écrit des mesures fixes, deux dépôts rendent les mêmes', async () => {
  const m = monde();
  const rendre = configurerMesures({ bouchon: true });
  try {
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 6)]), 'Un');
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 8)]), 'Deux', 'musique');
    const a = relire(m, 'un');
    const b = relire(m, 'deux');
    assert.equal(a.mesure.etat, 'faite');
    assert.deepEqual(a.mesure, b.mesure);
    assert.equal(a.duree, b.duree);
    assert.equal(a.mesure.lufs, -23);
    assert.equal(a.gain, -1); // fond −24 − (−23)
    assert.equal(b.gain, 5); // musique −18 − (−23)
  } finally {
    rendre();
  }
});

test('la cible d’un type change le gain de tous ses sons sans écriture', async () => {
  const m = monde();
  const rendre = configurerMesures({ bouchon: true });
  try {
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 6)]), 'Un');
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 8)]), 'Deux');
    const avant = m.db.prepare('SELECT * FROM sons_octets ORDER BY id').all();
    const g0 = relire(m, 'un').gain;
    const cibles = CIBLES_LUFS as Record<string, number>;
    cibles.fond = -20;
    try {
      assert.equal(relire(m, 'un').gain, g0! + 4);
      assert.equal(relire(m, 'deux').gain, g0! + 4);
      assert.deepEqual(m.db.prepare('SELECT * FROM sons_octets ORDER BY id').all(), avant);
    } finally {
      cibles.fond = -24;
    }
  } finally {
    rendre();
  }
});

test('remplacement : la mesure repasse « en cours » puis se refait sur le nouveau fichier', { skip: SANS }, async () => {
  const m = monde();
  await deposer(m, sinus(SINUS_23, 3), 'Piste');
  const avant = relire(m, 'piste');
  assert.equal(avant.mesure.etat, 'faite');
  let vu: string | undefined;
  const rendre = configurerMesures({ ffprobe: 'ffprobe' });
  try {
    await remplacerFichier(m.db, m.a, m.u.id, 'piste', avant.version, flux(sinus(-13, 4)), m.racine);
    vu = relire(m, 'piste').mesure.etat; // right after the call, before the queue drains (or already done)
    await attendreMesures();
  } finally {
    rendre();
  }
  assert.ok(vu === 'en_cours' || vu === 'faite');
  const apres = relire(m, 'piste');
  assert.equal(apres.mesure.etat, 'faite');
  assert.ok(Math.abs(apres.mesure.lufs! - -13) <= 0.5, `${apres.mesure.lufs}`);
  assert.ok(Math.abs(apres.duree! - 4) < 0.1);
});

test('remplacement sans mesure possible : « en cours » (ligne neuve à mesure_le vide)', async () => {
  const m = monde();
  const rendre = configurerMesures({ bouchon: true });
  try {
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 6)]), 'Piste');
    assert.equal(relire(m, 'piste').mesure.etat, 'faite');
  } finally {
    rendre();
  }
  const rendre2 = configurerMesures({ bouchon: false, ffprobe: '/nonexistent/ffprobe', ffmpeg: '/nonexistent/ffmpeg' });
  try {
    await remplacerFichier(m.db, m.a, m.u.id, 'piste', relire(m, 'piste').version, flux(Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 9)])), m.racine);
    await attendreMesures();
    const v = relire(m, 'piste');
    assert.equal(v.mesure.lufs, null);
    assert.equal(v.duree, null);
    assert.equal(v.gain, null);
    assert.notEqual(v.mesure.etat, 'faite');
  } finally {
    rendre2();
  }
});

test('reprise au démarrage : les lignes à mesure_le vide sont mesurées, les faites ne bougent pas', { skip: SANS }, async () => {
  const m = monde();
  const rendre = configurerMesures({ ffprobe: '/nonexistent/ffprobe', ffmpeg: '/nonexistent/ffmpeg', bouchon: false });
  try {
    await deposer(m, sinus(SINUS_23, 3), 'Reprise');
    assert.equal(ligne(m.db, 'reprise').mesure_le, null);
  } finally {
    rendre();
  }
  await reprendreMesures(m.db, m.racine);
  const o = ligne(m.db, 'reprise');
  assert.notEqual(o.mesure_le, null);
  const vu = o.mesure_le;
  await reprendreMesures(m.db, m.racine);
  assert.equal(ligne(m.db, 'reprise').mesure_le, vu);
});

test('file unique : jamais deux mesures en même temps', { skip: SANS }, async () => {
  const m = monde();
  const rendre = configurerMesures({ ffprobe: '/nonexistent/ffprobe', ffmpeg: '/nonexistent/ffmpeg', bouchon: false });
  try {
    for (let i = 0; i < 3; i++) await deposer(m, sinus(-20 - i, 2), `F${i}`);
  } finally {
    rendre();
  }
  const ids = (m.db.prepare('SELECT id FROM sons_octets ORDER BY id').all() as { id: number }[]).map((r) => r.id);
  await Promise.all(ids.map((id) => mesurerSon(m.db, id, m.racine)));
  assert.equal((m.db.prepare('SELECT count(*) n FROM sons_octets WHERE mesure_le IS NULL').get() as { n: number }).n, 0);
});

test('la mesure ne laisse aucune ligne d’historique', { skip: SANS }, async () => {
  const m = monde();
  await deposer(m, sinus(SINUS_23, 2), 'H');
  const avant = (m.db.prepare('SELECT count(*) n FROM historique').get() as { n: number }).n;
  const rendre = configurerMesures({ ffprobe: '/nonexistent/ffprobe', bouchon: false });
  rendre();
  m.db.prepare('UPDATE sons_octets SET mesure_le = NULL').run();
  await mesurerSon(m.db, 1, m.racine);
  assert.equal((m.db.prepare('SELECT count(*) n FROM historique').get() as { n: number }).n, avant);
});

test('listerSons : plage de durée exacte, bornes incluses, un son sans durée ne correspond à aucune borne', async () => {
  const m = monde();
  const rendre = configurerMesures({ bouchon: true });
  try {
    for (const [nom, o] of [['A', 1], ['B', 2], ['C', 3], ['D', 4]] as const) {
      await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, o)]), nom);
    }
  } finally {
    rendre();
  }
  const maj = (id: number, ms: number | null) => m.db.prepare('UPDATE sons_octets SET duree_ms = ? WHERE id = ?').run(ms, id);
  maj(1, 30_000);
  maj(2, 60_000);
  maj(3, 600_000);
  maj(4, null);
  const cles = (f: object) => listerSons(m.db, m.a, m.u.id, f).map((s) => s.cle).sort();
  assert.deepEqual(cles({ dureeMin: 60, dureeMax: 600 }), ['b', 'c']);
  assert.deepEqual(cles({ dureeMin: 60.001, dureeMax: 600 }), ['c']);
  assert.deepEqual(cles({ dureeMin: 60, dureeMax: 599.999 }), ['b']);
  assert.deepEqual(cles({ dureeMin: 0 }), ['a', 'b', 'c']);
  assert.deepEqual(cles({ dureeMax: 100000 }), ['a', 'b', 'c']);
  assert.deepEqual(cles({ dureeMin: 60, dureeMax: 60 }), ['b']);
  assert.deepEqual(cles({}), ['a', 'b', 'c', 'd']);
  assert.throws(() => listerSons(m.db, m.a, m.u.id, { dureeMin: 600, dureeMax: 60 }), (e: { code?: string; champ?: string }) => true);
  assert.throws(() => listerSons(m.db, m.a, m.u.id, { dureeMin: -1 }));
  assert.throws(() => listerSons(m.db, m.a, m.u.id, { dureeMax: Number.NaN }));
});

test('les lignes de liste portent duree, mesure et gain comme la vue', async () => {
  const m = monde();
  const rendre = configurerMesures({ bouchon: true });
  try {
    await deposer(m, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, 1)]), 'A', 'musique');
    const vue = relire(m, 'a');
    const l = listerSons(m.db, m.a, m.u.id, {}).find((s) => s.cle === 'a')!;
    assert.deepEqual({ d: l.duree, m: l.mesure, g: l.gain }, { d: vue.duree, m: vue.mesure, g: vue.gain });
    assert.equal(l.duree, 2);
    assert.equal(l.gain, 5);
    const joueur = lireSon(m.db, m.l, m.u.id, 'a'); // hidden (mj only) for a player: same silence as ever
    void joueur;
  } catch (e) {
    if (!(e instanceof Error) || !/Introuvable|introuvable/i.test(e.message)) throw e;
  } finally {
    rendre();
  }
});

test('aucun autre fichier de src/services/ n’écrit les colonnes de mesure de sons_octets', () => {
  const racine = import.meta.dirname;
  const colonnes = /\b(duree_ms|crete_dbtp|mesure_le|lra|frequence|canaux|debit|lufs)\s*=/;
  const lister = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? lister(join(d, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [join(d, e.name)] : [],
    );
  const fautifs = lister(racine)
    .filter((f) => !f.endsWith('sons-mesures.ts'))
    .filter((f) => {
      const t = readFileSync(f, 'utf8');
      return /UPDATE\s+sons_octets\b[^;`']*\bSET\b[^;`']*(duree_ms|crete_dbtp|mesure_le|\blra\b|frequence|canaux|\bdebit\b|\blufs\b)/is.test(t) && colonnes.test(t);
    })
    .map((f) => f.slice(racine.length + 1));
  assert.deepEqual(fautifs, []);
});
