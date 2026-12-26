// Ensemble tests of kanevas-sons-mesures, second pass, written from the card and docs/parcours.md (B-126, B-139) without
// reading the diff: real routes, base and rights; the real ffprobe/ffmpeg on files synthesized here (never versioned).
// Gaps taken: a stereo 44.1 kHz FLAC (other format, rate and channel count than the WAV sines), a file that is not audio
// (the sound stays playable, nothing is invented), a file far above the target (the gain stays bounded).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { lireOctetsTmp } from './fichiers-temporaires.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const RACINE = mkdtempSync(join(tmpdir(), 'sons-mesures-formats-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = RACINE;
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');

let ffmpegPresent = true;
try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
} catch {
  ffmpegPresent = false;
}
const avecFfmpeg = { skip: ffmpegPresent ? false : 'ffmpeg absent de cet hôte : la mesure de vraies sonies se joue sur l’image du runner' };

type H = Record<string, string>;
type Son = { cle: string; duree: number | null; gain: number | null; format: string | null; mesure: { etat: string; lufs: number | null; frequence: number | null; canaux: number | null; debit: number | null; creteDbtp: number | null } };

function synthese(nom: string, amplitude: number, secondes: number, frequence: number, canaux: 1 | 2, codec: string, extension: string): Buffer {
  const chemin = join(RACINE, `${nom}.${extension}`);
  const voie = `${amplitude}*sin(2*PI*1000*t)`;
  const expr = canaux === 2 ? `${voie}|${voie}` : voie;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${expr}:s=${frequence}:d=${secondes}`, '-c:a', codec, chemin]);
  return lireOctetsTmp(chemin);
}

async function monter() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=antor' });
  const antor: H = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  const u = app.db.prepare("SELECT id FROM univers WHERE nom = 'Lame d''Ébène'").get() as { id: number };
  const base = `/api/univers/${u.id}/sons`;
  const depose = async (nom: string, type: string, corps: Buffer) => {
    const r = await app.inject({ method: 'POST', url: `${base}?nom=${encodeURIComponent(nom)}&type=${type}`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: corps });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string };
  };
  const lire = async (cle: string) => {
    const r = await app.inject({ method: 'GET', url: `${base}/${cle}`, headers: antor });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as Son;
  };
  const mesuree = async (cle: string): Promise<Son> => {
    for (let i = 0; i < 300; i++) {
      const s = await lire(cle);
      if (s.mesure.etat !== 'en_cours') return s;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`le son ${cle} reste « en_cours » après 30 s`);
  };
  return { app, antor, base, depose, lire, mesuree };
}

test('B-126 : un FLAC stéréo 44,1 kHz de 2 s se mesure flac, 44 100 Hz, 2 canaux, 2 s, −20 LUFS à 0,5 LU près, et son gain de musique est +2 dB', avecFfmpeg, async () => {
  const m = await monter();
  delete process.env.KANEVAS_STUB;
  try {
    // Hand-computed: each channel A = 0.1 reads −23.0 LUFS ; two equal channels add 3.01 LU → −19.99 LUFS ; musique target −18 → +2 dB.
    const s = await m.depose('Stéréo', 'musique', synthese('stereo', 0.1, 2, 44100, 2, 'flac', 'flac'));
    const l = await m.mesuree(s.cle);
    assert.equal(l.mesure.etat, 'faite');
    assert.equal(l.format, 'flac');
    assert.equal(l.mesure.frequence, 44100);
    assert.equal(l.mesure.canaux, 2);
    assert.ok(Math.abs(l.duree! - 2) <= 0.1, `durée ${l.duree}`);
    assert.ok(Math.abs(l.mesure.lufs! - -20) <= 0.5, `lufs ${l.mesure.lufs}`);
    assert.ok(l.mesure.debit! > 0, `débit ${l.mesure.debit}`);
    assert.ok(Math.abs(l.gain! - 2) <= 0.5, `gain ${l.gain}`);
  } finally {
    process.env.KANEVAS_STUB = '1';
  }
});

test('B-139 : un bruitage très fort (−6 LUFS) n’est pas réduit au-delà de −12 dB, un bruitage très faible (−63 LUFS) n’est pas relevé au-delà de +6 dB', avecFfmpeg, async () => {
  const m = await monter();
  delete process.env.KANEVAS_STUB;
  try {
    // Hand-computed: A = 0.7 → 20·log10(0.7/√2) = −6.1 LUFS (cible −20 → −13.9, borné à −12) ; A = 0.001 → −63.0 LUFS (cible −20 → +43, borné à +6).
    const fort = await m.mesuree((await m.depose('Fort', 'bruitage', synthese('fort', 0.7, 2, 48000, 1, 'pcm_s16le', 'wav'))).cle);
    const faible = await m.mesuree((await m.depose('Faible', 'bruitage', synthese('faible', 0.001, 2, 48000, 1, 'pcm_s16le', 'wav'))).cle);
    assert.ok(Math.abs(fort.mesure.lufs! - -6.1) <= 0.5, `lufs fort ${fort.mesure.lufs}`);
    assert.equal(fort.gain, -12);
    assert.ok(Math.abs(faible.mesure.lufs! - -63) <= 0.5, `lufs faible ${faible.mesure.lufs}`);
    assert.equal(faible.gain, 6);
  } finally {
    process.env.KANEVAS_STUB = '1';
  }
});

test('B-126 échec : un fichier qui n’est pas de l’audio reste déposé et lisible, sans durée, sonie ni gain inventés, et le dépôt suivant se mesure', avecFfmpeg, async () => {
  const m = await monter();
  delete process.env.KANEVAS_STUB;
  try {
    const corps = Buffer.from('RIFF....WAVEfmt ' + 'x'.repeat(300));
    const casse = await m.depose('Cassé', 'fond', corps);
    const bon = await m.depose('Bon', 'fond', synthese('bon', 0.1, 2, 48000, 1, 'pcm_s16le', 'wav'));
    const l = await m.mesuree(bon.cle);
    assert.ok(Math.abs(l.mesure.lufs! - -23) <= 0.5, `lufs du suivant ${l.mesure.lufs}`);
    const c = await m.lire(casse.cle);
    assert.equal(c.mesure.lufs, null);
    assert.equal(c.mesure.canaux, null);
    assert.equal(c.duree, null);
    assert.equal(c.gain, null);
    const f = await m.app.inject({ method: 'GET', url: `${m.base}/${casse.cle}/fichier`, headers: m.antor });
    assert.equal(f.statusCode, 200);
    assert.equal(f.rawPayload.length, corps.length);
  } finally {
    process.env.KANEVAS_STUB = '1';
  }
});
