import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { gainDe, type TypeNiveau } from '../core/sons-niveaux.js';
import { attachmentsDir } from '../config/env.js';
import type { Db } from '../db/db.js';
import { ecrireSysteme } from './historique.js';

/**
 * The measure of the sounds (AD-sons-3, AD-sons-mesures-1): the only writer of the measure columns of
 * `sons_octets` (`duree_ms`, `debit`, `frequence`, `canaux`, `lufs`, `crete_dbtp`, `lra`, `mesure_le`) and the
 * only place that turns them, with the type, into what a reader sees (`duree`, `mesure`, `gain`).
 * Children are started without a shell, their output is parsed and never stored nor logged.
 */

export type EtatMesure = 'en_cours' | 'faite' | 'indisponible';

export interface MesureVue {
  etat: EtatMesure;
  debit: number | null;
  frequence: number | null;
  canaux: number | null;
  /** Integrated loudness, LUFS. */
  lufs: number | null;
  /** True peak, dBTP. */
  creteDbtp: number | null;
  /** Loudness range, LU. */
  lra: number | null;
}

export interface MesuresDeSon {
  /** Duration in seconds, null until measured. */
  duree: number | null;
  mesure: MesureVue;
  /** Playback gain in dB, computed here at each read, never stored. */
  gain: number | null;
}

interface Outils {
  ffprobe: string;
  ffmpeg: string;
  /** Fixed measures instead of children; `undefined` follows `KANEVAS_STUB`. */
  bouchon?: boolean;
}

let outils: Outils = { ffprobe: 'ffprobe', ffmpeg: 'ffmpeg' };
let hote: boolean | null = null;

/** Changes the programs (or forces the stub) and forgets the host probe; returns the function that restores them. */
export function configurerMesures(partiel: Partial<Outils>): () => void {
  const avant = outils;
  outils = { ...outils, ...partiel };
  hote = null;
  return () => {
    outils = avant;
    hote = null;
  };
}

function enBouchon(): boolean {
  return outils.bouchon ?? process.env.KANEVAS_STUB === '1';
}

/** One probe of the host, memoized: is `ffprobe` there? */
function hoteAvecFfmpeg(): boolean {
  if (hote === null) {
    const r = spawnSync(outils.ffprobe, ['-version'], { stdio: 'ignore', timeout: 10_000 });
    hote = r.error === undefined;
  }
  return hote;
}

interface LigneMesure {
  taille: number;
  disque: string;
  duree_ms: number | null;
  debit: number | null;
  frequence: number | null;
  canaux: number | null;
  lufs: number | null;
  crete_dbtp: number | null;
  lra: number | null;
  mesure_le: string | null;
}

/** `duree`, `mesure` and `gain` of a sound: the one function that computes them, for the view and for the list. */
export function mesuresDe(db: Db, type: TypeNiveau, octetsId: number): MesuresDeSon {
  const o = db.prepare('SELECT * FROM sons_octets WHERE id = ?').get(octetsId) as LigneMesure | undefined;
  const faite = !!o && o.mesure_le !== null;
  const etat: EtatMesure = faite ? 'faite' : enBouchon() || hoteAvecFfmpeg() ? 'en_cours' : 'indisponible';
  return {
    duree: o?.duree_ms == null ? null : o.duree_ms / 1000,
    mesure: {
      etat,
      debit: o?.debit ?? null,
      frequence: o?.frequence ?? null,
      canaux: o?.canaux ?? null,
      lufs: o?.lufs ?? null,
      creteDbtp: o?.crete_dbtp ?? null,
      lra: o?.lra ?? null,
    },
    gain: gainDe(type, o?.lufs),
  };
}

const SORTIE_MAX = 4 * 1024 * 1024;
const QUEUE_STDERR = 16 * 1024;

/** Deadline: 60 s plus 3 s per MB beyond 20 MB. */
function echeance(taille: number): number {
  return 60_000 + Math.max(0, Math.ceil(taille / 1_048_576) - 20) * 3_000;
}

interface Fini {
  ok: boolean;
  stdout: string;
  stderr: string;
}

/** Runs a child (no shell, arguments as an array, piped stdio) with a deadline; never throws. */
function lancer(programme: string, args: string[], delai: number, garderStdout: boolean): Promise<Fini> {
  return new Promise((resolve) => {
    let fini = false;
    const sortir = (r: Fini) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuteur);
      resolve(r);
    };
    let stdout = '';
    let stderr = '';
    let enfant;
    try {
      enfant = spawn(programme, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    } catch {
      resolve({ ok: false, stdout: '', stderr: '' });
      return;
    }
    const minuteur = setTimeout(() => {
      enfant.kill('SIGKILL');
      sortir({ ok: false, stdout, stderr });
    }, delai);
    enfant.stdout.on('data', (d: Buffer) => {
      if (garderStdout && stdout.length < SORTIE_MAX) stdout += d.toString('utf8');
    });
    // Only the tail of stderr matters (the summary comes last): the frame lines are dropped as they come.
    enfant.stderr.on('data', (d: Buffer) => {
      stderr = (stderr + d.toString('utf8')).slice(-QUEUE_STDERR);
    });
    enfant.on('error', () => sortir({ ok: false, stdout, stderr }));
    enfant.on('close', (code) => sortir({ ok: code === 0 && !(garderStdout && stdout.length >= SORTIE_MAX), stdout, stderr }));
  });
}

const entier = (v: unknown): number | null => {
  const n = typeof v === 'string' || typeof v === 'number' ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

interface Sonde {
  dureeMs: number | null;
  debit: number | null;
  frequence: number | null;
  canaux: number | null;
}

function lireSonde(texte: string): Sonde | null {
  try {
    const j = JSON.parse(texte) as {
      format?: { duration?: unknown; bit_rate?: unknown };
      streams?: { codec_type?: string; sample_rate?: unknown; channels?: unknown; duration?: unknown; bit_rate?: unknown }[];
    };
    const audio = j.streams?.find((s) => s.codec_type === 'audio');
    if (!audio) return null;
    const secondes = Number(j.format?.duration ?? audio.duration);
    return {
      dureeMs: Number.isFinite(secondes) && secondes >= 0 ? Math.round(secondes * 1000) : null,
      debit: entier(j.format?.bit_rate ?? audio.bit_rate),
      frequence: entier(audio.sample_rate),
      canaux: entier(audio.channels),
    };
  } catch {
    return null;
  }
}

interface Sonie {
  lufs: number | null;
  creteDbtp: number | null;
  lra: number | null;
}

/** The summary `ebur128` prints last; `-inf` (silence) is no number and stays null. */
function lireSonie(stderr: string): Sonie | null {
  const i = stderr.lastIndexOf('Summary:');
  if (i < 0) return null;
  const resume = stderr.slice(i);
  const nombre = (re: RegExp): number | null => {
    const m = re.exec(resume);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  };
  const integree = nombre(/\bI:\s+(-?\d+(?:\.\d+)?)\s+LUFS/);
  return {
    // −70 LUFS or less is silence, no level at all: null (AD-sons-mesures-1)
    lufs: integree === null || integree <= -70 ? null : integree,
    lra: nombre(/\bLRA:\s+(-?\d+(?:\.\d+)?)\s+LU\b/),
    creteDbtp: nombre(/\bPeak:\s+(-?\d+(?:\.\d+)?)\s+dBFS/),
  };
}

const BOUCHON = { dureeMs: 2000, debit: 1_536_000, frequence: 48_000, canaux: 2, lufs: -23, creteDbtp: -3, lra: 4 };

function ecrireMesure(
  db: Db,
  octetsId: number,
  m: Sonde & Sonie,
): void {
  ecrireSysteme(db, () => {
    db.prepare(
      `UPDATE sons_octets SET duree_ms = ?, debit = ?, frequence = ?, canaux = ?, lufs = ?, crete_dbtp = ?, lra = ?,
         mesure_le = ? WHERE id = ? AND mesure_le IS NULL`,
    ).run(m.dureeMs, m.debit, m.frequence, m.canaux, m.lufs, m.creteDbtp, m.lra, new Date().toISOString(), octetsId);
  });
}

async function mesurer(db: Db, octetsId: number, racine: string): Promise<void> {
  const o = db.prepare('SELECT disque, taille, mesure_le FROM sons_octets WHERE id = ?').get(octetsId) as
    | { disque: string; taille: number; mesure_le: string | null }
    | undefined;
  if (!o || o.mesure_le !== null) return;
  if (enBouchon()) {
    ecrireMesure(db, octetsId, { dureeMs: BOUCHON.dureeMs, debit: BOUCHON.debit, frequence: BOUCHON.frequence, canaux: BOUCHON.canaux, lufs: BOUCHON.lufs, creteDbtp: BOUCHON.creteDbtp, lra: BOUCHON.lra });
    return;
  }
  if (!hoteAvecFfmpeg()) return;
  const chemin = join(racine, o.disque);
  const delai = echeance(o.taille);
  const sonde = await lancer(
    outils.ffprobe,
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', chemin],
    delai,
    true,
  );
  const lue = sonde.ok ? lireSonde(sonde.stdout) : null;
  if (!lue) return; // everything stays null, `mesure_le` too: the startup scan tries again
  const pass = await lancer(
    outils.ffmpeg,
    ['-nostats', '-i', chemin, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    delai,
    false,
  );
  const sonie = (pass.ok ? lireSonie(pass.stderr) : null) ?? { lufs: null, creteDbtp: null, lra: null };
  ecrireMesure(db, octetsId, { ...lue, ...sonie });
}

// One queue for the process: one child at a time, in the order of the requests.
let file: Promise<void> = Promise.resolve();
let enAttente = 0;

/**
 * Measures the file of a `sons_octets` row, outside any transaction: queued behind the others, it resolves when
 * done. It never throws: a failure leaves the sound playable and the row as it was.
 */
export function mesurerSon(db: Db, octetsId: number, racine: string = attachmentsDir): Promise<void> {
  enAttente += 1;
  const tache = file.then(async () => {
    try {
      await mesurer(db, octetsId, racine);
    } catch {
      // nothing of the cause is kept: the output may quote the file
    }
  });
  file = tache.finally(() => {
    enAttente -= 1;
  });
  return tache;
}

/** Resolves when the queue is empty (tests, shutdown). */
export async function attendreMesures(): Promise<void> {
  while (enAttente > 0) await file;
}

/** Startup: every row with `mesure_le` empty is queued again, once (a restart loses nothing). */
export function reprendreMesures(db: Db, racine: string = attachmentsDir): Promise<void> {
  if (!enBouchon() && !hoteAvecFfmpeg()) return Promise.resolve();
  const ids = db.prepare('SELECT id FROM sons_octets WHERE mesure_le IS NULL ORDER BY id').all() as { id: number }[];
  return Promise.all(ids.map((r) => mesurerSon(db, r.id, racine))).then(() => undefined);
}
