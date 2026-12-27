// Ensemble tests of kanevas-sons-mesures, written from the card (« Livre », exit criterion), docs/parcours.md (B-126,
// B-127 duration, B-139) and docs/ecrans.md (E-31, E-32) without reading the diff: real routes, base and rights; the
// login is the stub's, the measure is the bouchon's (KANEVAS_STUB=1, fixed values) or the real ffprobe/ffmpeg on
// synthesized sines (KANEVAS_STUB unset after the login). The files are synthesized here, never versioned.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { lireOctetsTmp } from './fichiers-temporaires.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-mesures-ensemble-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { CIBLES_LUFS } = await import('../core/sons-niveaux.js');

let ffmpegPresent = true;
try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
} catch {
  ffmpegPresent = false;
}
const avecFfmpeg = { skip: ffmpegPresent ? false : 'ffmpeg absent de cet hôte : la mesure de vraies sonies se joue sur l’image du runner' };

type H = Record<string, string>;

/** A mono 1 kHz sine of peak amplitude `amplitude` (RMS = amplitude/√2), `secondes` long, 16-bit WAV. */
function sinus(nom: string, amplitude: number, secondes: number, frequence = 48000): Buffer {
  const chemin = join(RACINE, `${nom}.wav`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${amplitude}*sin(2*PI*1000*t):s=${frequence}:d=${secondes}`, '-c:a', 'pcm_s16le', chemin]);
  return lireOctetsTmp(chemin);
}
// Hand-computed: a mono 1 kHz sine of peak A reads 20·log10(A/√2) LUFS (a full-scale sine reads −3.01 LUFS; the K-weighting
// gain at 1 kHz cancels the −0.691 offset). A = 0.1 → −23.0 LUFS (peak −20 dBFS); A = 0.05 → −29.0 LUFS.
const A_MOINS_23 = 0.1;
const A_MOINS_29 = 0.05;

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  const lea = await co('lea');
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  const depose = async (nom: string, type: string, corps: Buffer, h: H = antor) => {
    const r = await app.inject({ method: 'POST', url: `${base}?nom=${encodeURIComponent(nom)}&type=${type}`, headers: { ...h, 'content-type': 'application/octet-stream' }, payload: corps });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string; version: number };
  };
  type Son = { cle: string; nom: string; duree: number | null; gain: number | null; format: string | null; taille: number; mesure: { etat: string; debit: number | null; frequence: number | null; canaux: number | null; lufs: number | null; creteDbtp: number | null; lra: number | null } };
  const lire = async (h: H, cle: string) => {
    const r = await app.inject({ method: 'GET', url: `${base}/${cle}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as Son;
  };
  /** Waits (polling the door) until the sound is no longer « en_cours ». */
  const mesuree = async (cle: string): Promise<Son> => {
    for (let i = 0; i < 300; i++) {
      const s = await lire(antor, cle);
      if (s.mesure.etat !== 'en_cours') return s;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`le son ${cle} reste « en_cours » après 30 s`);
  };
  const noms = async (h: H, requete: string) => {
    const r = await app.inject({ method: 'GET', url: `${base}${requete}`, headers: h });
    assert.equal(r.statusCode, 200, r.body);
    return (r.json().sons as { nom: string }[]).map((s) => s.nom).sort();
  };
  return { app, antor, lea, base, depose, lire, mesuree, noms };
}

const bouchon = () => {
  process.env.KANEVAS_STUB = '1';
};
const reel = () => {
  delete process.env.KANEVAS_STUB;
};

// ---------- B-126 : le bouchon rend des mesures fixes ----------

test('B-126 bouchon : un dépôt sous KANEVAS_STUB=1 rend wav, 2 s, 48 000 Hz, 2 canaux, −23 LUFS, −3 dBTP, 4 LU', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Orage', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  const l = await m.mesuree(s.cle);
  assert.equal(l.mesure.etat, 'faite');
  assert.equal(l.format, 'wav');
  assert.equal(l.duree, 2);
  assert.equal(l.mesure.frequence, 48000);
  assert.equal(l.mesure.canaux, 2);
  assert.equal(l.mesure.lufs, -23);
  assert.equal(l.mesure.creteDbtp, -3);
  assert.equal(l.mesure.lra, 4);
});

test('B-126 : le MJ ne peut pas saisir une mesure, un PATCH de la partie commune n’écrit ni durée ni sonie', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Orage', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  await m.mesuree(s.cle);
  const r = await m.app.inject({ method: 'PATCH', url: `${m.base}/${s.cle}`, headers: m.antor, payload: { version: s.version, lufs: -5, duree: 999, gain: 6, mesure: { lufs: -5 } } });
  assert.ok(r.statusCode === 200 || r.statusCode === 400, r.body);
  const l = await m.lire(m.antor, s.cle);
  assert.equal(l.mesure.lufs, -23);
  assert.equal(l.duree, 2);
  assert.equal(l.gain, -1);
});

// ---------- B-126 : « Mesure en cours » tant que la mesure n'est pas faite, le son reste jouable ----------

test('B-126 en cours : tant que la mesure est vide, l’état est en_cours, rien n’est mesuré, le fichier se lit encore', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Orage', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  await m.mesuree(s.cle);
  m.app.db.prepare('UPDATE sons_octets SET mesure_le = NULL, duree_ms = NULL, lufs = NULL, crete_dbtp = NULL, lra = NULL, debit = NULL, frequence = NULL, canaux = NULL').run();
  const l = await m.lire(m.antor, s.cle);
  assert.equal(l.mesure.etat, 'en_cours');
  assert.equal(l.mesure.lufs, null);
  assert.equal(l.duree, null);
  assert.equal(l.gain, null, 'sans sonie, pas de gain : le lecteur joue à 0 dB');
  const f = await m.app.inject({ method: 'GET', url: `${m.base}/${s.cle}/fichier`, headers: m.antor });
  assert.equal(f.statusCode, 200);
  assert.equal(f.rawPayload.length, 316);
});

// ---------- B-126 + B-139 : vraies sonies ----------

test('B-126 : un sinus de −23 LUFS (mono, 3 s, 48 kHz) se mesure −23 à 0,5 LU près, 3 s, 48 000 Hz, 1 canal, wav', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    const s = await m.depose('Sinus -23', 'fond', sinus('m23', A_MOINS_23, 3));
    const l = await m.mesuree(s.cle);
    assert.equal(l.mesure.etat, 'faite');
    assert.ok(Math.abs(l.mesure.lufs! - -23) <= 0.5, `lufs ${l.mesure.lufs}`);
    assert.equal(l.format, 'wav');
    assert.equal(l.mesure.frequence, 48000);
    assert.equal(l.mesure.canaux, 1);
    assert.ok(Math.abs(l.duree! - 3) <= 0.1, `duree ${l.duree}`);
    assert.ok(l.mesure.creteDbtp! > -20.5 && l.mesure.creteDbtp! < -19.5, `crête ${l.mesure.creteDbtp}`); // peak 0.1 → −20 dBFS
  } finally {
    bouchon();
  }
});

test('B-126 : un sinus deux fois plus faible (−29 LUFS) se mesure −29 à 0,5 LU près', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    const s = await m.depose('Sinus -29', 'fond', sinus('m29', A_MOINS_29, 3));
    const l = await m.mesuree(s.cle);
    assert.ok(Math.abs(l.mesure.lufs! - -29) <= 0.5, `lufs ${l.mesure.lufs}`);
  } finally {
    bouchon();
  }
});

test('B-139 : deux fonds de sources et de niveaux différents (−23 et −29 LUFS) diffèrent de moins de 2 LU une fois leur gain appliqué', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    const a = await m.mesuree((await m.depose('Fond fort', 'fond', sinus('f23', A_MOINS_23, 3))).cle);
    const b = await m.mesuree((await m.depose('Fond faible', 'fond', sinus('f29', A_MOINS_29, 3))).cle);
    assert.notEqual(a.gain, null);
    assert.notEqual(b.gain, null);
    const niveauA = a.mesure.lufs! + a.gain!;
    const niveauB = b.mesure.lufs! + b.gain!;
    assert.ok(Math.abs(niveauA - niveauB) < 2, `${niveauA} contre ${niveauB}`);
    assert.ok(b.gain! > a.gain!, 'le fond faible est relevé plus que le fort');
    // Hand-computed: target fond −24 LUFS → gains −1 dB and +5 dB (±0.5).
    assert.ok(Math.abs(a.gain! - -1) <= 0.5, `gain A ${a.gain}`);
    assert.ok(Math.abs(b.gain! - 5) <= 0.5, `gain B ${b.gain}`);
  } finally {
    bouchon();
  }
});

test('B-139 : une musique et un fond du même niveau (−23 LUFS) diffèrent de l’écart des cibles, 6 dB, pas de 0', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    const f = await m.mesuree((await m.depose('Même niveau fond', 'fond', sinus('t23a', A_MOINS_23, 3))).cle);
    const mu = await m.mesuree((await m.depose('Même niveau musique', 'musique', sinus('t23b', A_MOINS_23, 4))).cle);
    // fond −24, musique −18 : gains −1 and +5.
    assert.ok(Math.abs(mu.gain! - f.gain! - 6) <= 0.5, `${mu.gain} contre ${f.gain}`);
  } finally {
    bouchon();
  }
});

test('B-139 : le gain n’est pas stocké, changer la cible d’un type change le gain de tous ses sons sans migration ni réécriture', async () => {
  bouchon();
  const m = await monter();
  const a = await m.depose('Pluie', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  const b = await m.depose('Vent', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'y'.repeat(300)));
  const mus = await m.depose('Thème', 'musique', Buffer.from('RIFF....WAVEfmt ' + 'z'.repeat(300)));
  for (const s of [a, b, mus]) await m.mesuree(s.cle);
  // Fixed measure −23 LUFS: fond −24 → −1, musique −18 → +5.
  assert.equal((await m.lire(m.antor, a.cle)).gain, -1);
  assert.equal((await m.lire(m.antor, b.cle)).gain, -1);
  assert.equal((await m.lire(m.antor, mus.cle)).gain, 5);
  const avant = JSON.stringify(m.app.db.prepare('SELECT * FROM sons_octets ORDER BY id').all());
  const cibles = CIBLES_LUFS as Record<string, number>;
  const ancienne = cibles.fond;
  cibles.fond = -20;
  try {
    assert.equal((await m.lire(m.antor, a.cle)).gain, 3);
    assert.equal((await m.lire(m.antor, b.cle)).gain, 3);
    assert.equal((await m.lire(m.antor, mus.cle)).gain, 5, 'un autre type ne bouge pas');
    const liste = (await m.app.inject({ method: 'GET', url: m.base, headers: m.antor })).json().sons as { cle: string; gain: number }[];
    assert.deepEqual(liste.filter((s) => s.cle === a.cle || s.cle === b.cle).map((s) => s.gain), [3, 3]);
  } finally {
    cibles.fond = ancienne;
  }
  assert.equal(JSON.stringify(m.app.db.prepare('SELECT * FROM sons_octets ORDER BY id').all()), avant, 'aucune écriture');
  assert.equal((await m.lire(m.antor, a.cle)).gain, -1);
});

test('B-139 : le joueur qui lit un son ouvert reçoit le même gain que le MJ', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Pluie', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  await m.mesuree(s.cle);
  const r = await m.app.inject({ method: 'PATCH', url: `${m.base}/${s.cle}/bibliotheque`, headers: m.antor, payload: { visibilite: 'joueurs' } });
  assert.equal(r.statusCode, 200, r.body);
  const l = await m.lire(m.lea, s.cle);
  assert.equal(l.gain, -1);
  assert.equal(l.mesure.lufs, -23);
});

// ---------- B-126 : fichier remplacé → nouvelle mesure ----------

test('B-126 : remplacer le fichier repasse « en cours » puis donne la mesure du nouveau fichier', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    const s = await m.depose('Sinus', 'fond', sinus('r1', A_MOINS_23, 3));
    const l1 = await m.mesuree(s.cle);
    assert.ok(Math.abs(l1.mesure.lufs! - -23) <= 0.5);
    const r = await m.app.inject({ method: 'PUT', url: `${m.base}/${s.cle}/fichier?version=${s.version}`, headers: { ...m.antor, 'content-type': 'application/octet-stream' }, payload: sinus('r2', A_MOINS_29, 6) });
    assert.equal(r.statusCode, 200, r.body);
    const l2 = await m.mesuree(s.cle);
    assert.ok(Math.abs(l2.mesure.lufs! - -29) <= 0.5, `lufs ${l2.mesure.lufs}`);
    assert.ok(Math.abs(l2.duree! - 6) <= 0.1, `duree ${l2.duree}`);
  } finally {
    bouchon();
  }
});

// ---------- B-127 : filtre de durée ----------

test('B-127 durée : dureeMin et dureeMax, en secondes, sélectionnent la plage', avecFfmpeg, async () => {
  const m = await monter();
  reel();
  try {
    for (const [nom, sec] of [['Bref', 1], ['Moyen', 6], ['Long', 40]] as const) {
      await m.mesuree((await m.depose(nom, 'bruitage', sinus(`d${sec}`, A_MOINS_23, sec, 8000))).cle);
    }
  } finally {
    bouchon();
  }
  assert.deepEqual(await m.noms(m.antor, ''), ['Bref', 'Long', 'Moyen']);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=3'), ['Long', 'Moyen']);
  assert.deepEqual(await m.noms(m.antor, '?dureeMax=10'), ['Bref', 'Moyen']);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=3&dureeMax=10'), ['Moyen']);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=100'), []);
  assert.deepEqual(await m.noms(m.antor, '?dureeMax=0.5'), []);
});

test('B-127 durée : un son sans durée (mesure en cours) ne correspond à aucune borne mais reste dans la liste sans filtre', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Orage', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  await m.mesuree(s.cle);
  m.app.db.prepare('UPDATE sons_octets SET mesure_le = NULL, duree_ms = NULL').run();
  assert.deepEqual(await m.noms(m.antor, ''), ['Orage']);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=0'), []);
  assert.deepEqual(await m.noms(m.antor, '?dureeMax=9999'), []);
});

test('B-127 durée : le filtre s’ajoute aux droits, la joueuse ne voit jamais un son « MJ seul » même dans la plage', async () => {
  bouchon();
  const m = await monter();
  const s = await m.depose('Secret', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  await m.mesuree(s.cle);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=1&dureeMax=3'), ['Secret']); // le bouchon : 2 s
  assert.deepEqual(await m.noms(m.lea, '?dureeMin=1&dureeMax=3'), []);
});

test('B-127 durée : le filtre se combine au type', async () => {
  bouchon();
  const m = await monter();
  const a = await m.depose('Fond', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  const b = await m.depose('Musique', 'musique', Buffer.from('RIFF....WAVEfmt ' + 'y'.repeat(300)));
  await m.mesuree(a.cle);
  await m.mesuree(b.cle);
  assert.deepEqual(await m.noms(m.antor, '?dureeMin=1&dureeMax=3&type=musique'), ['Musique']);
});

test('B-127 durée : une durée qui n’est pas un nombre est refusée (4xx) et ne rend pas la liste entière', async () => {
  bouchon();
  const m = await monter();
  await m.depose('Orage', 'fond', Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300)));
  for (const q of ['?dureeMin=abc', '?dureeMax=abc', '?dureeMin=-5']) {
    const r = await m.app.inject({ method: 'GET', url: `${m.base}${q}`, headers: m.antor });
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${q} : ${r.statusCode} ${r.body}`);
  }
});
