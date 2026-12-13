import { randomUUID } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { codexHome as codexHomeEnv, env } from '../../config/env.js';

/** A session lives 15 minutes at most: the code's own validity (AD-codex-3). */
export const DUREE_SESSION_MS = 15 * 60 * 1000;
/** Longest wait for the address and the code (production default). */
export const DELAI_ADRESSE_MS = 30_000;
/** Deadline of `codex logout` (AD-codex-4). */
export const DELAI_LOGOUT_MS = 15_000;
/** The output is only scanned, never kept whole (AD-codex-2). */
const MAX_SORTIE = 64 * 1024;

export type CodeConnexionCodex = 'connexion_impossible' | 'connexion_expiree';

/** Fixed messages: never the cause, never the output of the program. */
const MESSAGES: Record<CodeConnexionCodex, string> = {
  connexion_impossible: 'La connexion du moteur n’a pas pu démarrer.',
  connexion_expiree: 'La connexion a expiré. Recommencez-la.',
};

export class ErreurConnexionCodex extends Error {
  /** Exit code or « délai dépassé »: for the log only, never for the client. */
  readonly diagnostic: string | undefined;

  constructor(
    readonly code: CodeConnexionCodex,
    diagnostic?: string,
  ) {
    super(MESSAGES[code]);
    this.diagnostic = diagnostic;
    this.name = 'ErreurConnexionCodex';
  }
}

export interface ProgrammeCodex {
  commande: string;
  args: string[];
}

export interface OptionsConnexionCodex {
  /** Replaces the default program (tests). */
  programme?: ProgrammeCodex | undefined;
  /** Wait for the address and the code, ms. */
  delaiAdresse?: number | undefined;
  /** Injectable clock, ms since epoch. */
  maintenant?: (() => number) | undefined;
  /** Read at each call: the stub switch. */
  config?: (() => { KANEVAS_STUB?: string | undefined }) | undefined;
  /** `CODEX_HOME`; default: the configured one. */
  codexHome?: string | undefined;
  /** Replaces the `codex logout` program (tests). */
  programmeLogout?: ProgrammeCodex | undefined;
}

export interface ConnexionCodexDemarree {
  connexionId: string;
  adresse: string;
  code: string;
  expireLe: string;
}

export type EtatSession = 'attente' | 'connectee' | 'echouee';

export interface EtatCodex {
  connecte: boolean;
  connecteLe: string | null;
}

interface Session {
  id: string;
  proc: ChildProcess;
  fin: Promise<void>;
  home: string;
  expireMs: number;
  minuteur: NodeJS.Timeout;
  /** Real time of the start, to judge the freshness of `auth.json`. */
  debutReel: number;
  etat: EtatSession | 'expiree';
  /** Set when we kill the program ourselves: its exit then says nothing. */
  arretee: boolean;
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[@-Z\\-_])/g;
const nettoyer = (s: string) => s.replace(ANSI, '').replace(/\r/g, '\n');

const HOTES = ['openai.com', 'chatgpt.com'];

/** The first https address on an openai.com or chatgpt.com host (or subdomain), with where it ends in the text. */
function adresseDans(texte: string): { adresse: string; fin: number } | null {
  for (const m of texte.matchAll(/https:\/\/[^\s"'<>]+/g)) {
    try {
      const u = new URL(m[0]);
      const h = u.hostname;
      if (u.protocol === 'https:' && HOTES.some((d) => h === d || h.endsWith(`.${d}`))) {
        return { adresse: u.href, fin: (m.index ?? 0) + m[0].length };
      }
    } catch {
      /* not an address */
    }
  }
  return null;
}

/** The address and the code printed after it, from the cleaned output; either may still be missing. */
export function tirerAdresseEtCode(sortie: string): { adresse: string | null; code: string | null } {
  const texte = nettoyer(sortie);
  const a = adresseDans(texte);
  if (!a) return { adresse: null, code: null };
  const code = /(?<![A-Z0-9-])[A-Z0-9]{4}-[A-Z0-9]{4,6}(?![A-Z0-9-])/.exec(texte.slice(a.fin))?.[0] ?? null;
  return { adresse: a.adresse, code };
}

export function programmeBouchonCodex(): ProgrammeCodex {
  return {
    commande: process.execPath,
    args: [fileURLToPath(new URL('../../../scripts/faux-codex-login.mjs', import.meta.url))],
  };
}

/** `auth.json`'s date: the file's `mtime`; its content is never read (AD-codex-2). */
export function etatCodex(codexHome: string = codexHomeEnv): EtatCodex {
  try {
    const st = statSync(join(codexHome, 'auth.json'));
    if (!st.isFile()) return { connecte: false, connecteLe: null };
    return { connecte: true, connecteLe: st.mtime.toISOString() };
  } catch {
    return { connecte: false, connecteLe: null };
  }
}

/**
 * One connection session at a time (AD-5, AD-codex-1). Starting replaces the previous one; the
 * program's group is killed on expiry, cancellation, replacement and `fermer()`.
 */
export class ConnexionCodex {
  private session: Session | null = null;
  /** The cause of the last `connexion_impossible`: exit code or « délai dépassé » only. */
  derniereCause: string | null = null;

  constructor(readonly options: OptionsConnexionCodex = {}) {}

  private get maintenant() {
    return (this.options.maintenant ?? Date.now)();
  }

  private get home(): string {
    return this.options.codexHome ?? codexHomeEnv;
  }

  private get stub(): boolean {
    return (this.options.config?.() ?? env).KANEVAS_STUB === '1';
  }

  private tuer(s: Session): void {
    s.arretee = true;
    clearTimeout(s.minuteur);
    // The program leads its group: whatever it started dies with it.
    try {
      if (s.proc.pid && s.proc.exitCode === null && s.proc.signalCode === null) process.kill(-s.proc.pid, 'SIGKILL');
    } catch {
      /* already gone */
    }
  }

  private async arreter(s: Session | null): Promise<void> {
    if (!s) return;
    if (this.session === s) this.session = null;
    this.tuer(s);
    await s.fin;
    rmSync(s.home, { recursive: true, force: true });
  }

  private environnement(home: string): NodeJS.ProcessEnv {
    return { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: home, CODEX_HOME: this.home };
  }

  async demarrer(): Promise<ConnexionCodexDemarree> {
    await this.arreter(this.session);
    const programme = this.options.programme ?? (this.stub ? programmeBouchonCodex() : { commande: 'codex', args: ['login', '--device-auth'] });
    const delai = this.options.delaiAdresse ?? DELAI_ADRESSE_MS;
    const home = mkdtempSync(join(tmpdir(), 'kanevas-codex-session-'));
    try {
      mkdirSync(this.home, { recursive: true, mode: 0o700 });
    } catch {
      rmSync(home, { recursive: true, force: true });
      throw this.impossible('dossier du moteur inaccessible');
    }
    const debutReel = Date.now();

    let proc: ChildProcess;
    try {
      proc = spawn(programme.commande, programme.args, {
        shell: false,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: this.environnement(home),
      });
    } catch {
      rmSync(home, { recursive: true, force: true });
      throw this.impossible('lancement impossible');
    }

    let sorti = false;
    let codeSortie: number | string | null = null;
    let lancementEchoue = false;
    let session!: Session;
    const fin = new Promise<void>((resolve) => {
      proc.once('close', (code, signal) => {
        sorti = true;
        codeSortie = code ?? signal;
        if (session && !session.arretee && session.etat === 'attente') {
          session.etat = code === 0 && this.frais(debutReel) ? 'connectee' : 'echouee';
          clearTimeout(session.minuteur);
        }
        resolve();
      });
      proc.once('error', () => {
        sorti = true;
        lancementEchoue = true;
        resolve();
      });
    });
    const sortie = { texte: '' };
    const lire = (morceau: Buffer) => {
      sortie.texte = (sortie.texte + morceau.toString('utf8')).slice(-MAX_SORTIE);
    };
    proc.stdout?.on('data', lire);
    proc.stderr?.on('data', lire);

    const minuteur = setTimeout(() => {
      session.etat = 'expiree';
      void this.arreter(session);
    }, DUREE_SESSION_MS);
    minuteur.unref();
    session = { id: randomUUID(), proc, fin, home, expireMs: this.maintenant + DUREE_SESSION_MS, minuteur, debutReel, etat: 'attente', arretee: false };

    const limite = Date.now() + delai;
    let trouve = tirerAdresseEtCode(sortie.texte);
    while ((!trouve.adresse || !trouve.code) && !sorti && Date.now() < limite) {
      await new Promise((r) => setTimeout(r, 20));
      trouve = tirerAdresseEtCode(sortie.texte);
    }
    if (!trouve.adresse || !trouve.code) {
      const cause = lancementEchoue ? 'lancement impossible' : sorti ? `sorti avec le code ${codeSortie}` : 'délai dépassé';
      await this.arreter(session);
      throw this.impossible(cause);
    }
    this.derniereCause = null;
    this.session = session;
    return { connexionId: session.id, adresse: trouve.adresse, code: trouve.code, expireLe: new Date(session.expireMs).toISOString() };
  }

  private impossible(cause: string): ErreurConnexionCodex {
    this.derniereCause = cause;
    return new ErreurConnexionCodex('connexion_impossible', cause);
  }

  /** `auth.json` exists and is not older than the start of the session. */
  private frais(debutReel: number): boolean {
    try {
      const st = statSync(join(this.home, 'auth.json'));
      return st.isFile() && st.mtimeMs >= debutReel - 20;
    } catch {
      return false;
    }
  }

  /** The state of the session `connexionId`; `connexion_expiree` for an unknown, replaced, cancelled or expired one. */
  etatSession(connexionId: string): EtatSession {
    const s = this.session;
    if (!s || s.id !== connexionId || s.etat === 'expiree') throw new ErreurConnexionCodex('connexion_expiree');
    if (s.etat === 'attente' && this.maintenant >= s.expireMs) {
      s.etat = 'expiree';
      void this.arreter(s);
      throw new ErreurConnexionCodex('connexion_expiree');
    }
    return s.etat;
  }

  /** Connected or not, from `auth.json`'s date. */
  etat(): EtatCodex {
    return etatCodex(this.home);
  }

  async annuler(): Promise<void> {
    await this.arreter(this.session);
  }

  /** `codex logout` (output ignored, 15 s), then `auth.json` removed; the result is the state read afterwards (AD-codex-4). */
  async deconnecter(): Promise<EtatCodex> {
    await this.annuler();
    if (!this.stub) await this.logout();
    try {
      rmSync(join(this.home, 'auth.json'), { force: true });
    } catch {
      /* the state read below says what remains */
    }
    return etatCodex(this.home);
  }

  private logout(): Promise<void> {
    const programme = this.options.programmeLogout ?? { commande: 'codex', args: ['logout'] };
    const home = mkdtempSync(join(tmpdir(), 'kanevas-codex-logout-'));
    return new Promise<void>((resolve) => {
      let proc: ChildProcess;
      try {
        proc = spawn(programme.commande, programme.args, {
          shell: false,
          detached: true,
          stdio: 'ignore',
          env: this.environnement(home),
        });
      } catch {
        rmSync(home, { recursive: true, force: true });
        return resolve();
      }
      const fini = () => {
        clearTimeout(delai);
        rmSync(home, { recursive: true, force: true });
        resolve();
      };
      const delai = setTimeout(() => {
        try {
          if (proc.pid) process.kill(-proc.pid, 'SIGKILL');
        } catch {
          /* already gone */
        }
        fini();
      }, DELAI_LOGOUT_MS);
      proc.once('close', fini);
      proc.once('error', fini);
    });
  }

  /** Server shutdown. */
  async fermer(): Promise<void> {
    await this.annuler();
  }
}
