// ecrans: accueil
// Harness shared by the black-box tests of kanevas-premiere-fiche (no test of its own).
// It starts the real server in stub mode (AD-55) on a throw-away SQLite file and drives it
// with a real Chromium through Playwright. Playwright is not a dependency of the repo: it is
// taken from the image (global install) and, when it or Chromium is missing, importing this
// file throws (AD-harnais-4): the suite fails, it never skips. Every browser it launches carries the request
// counter `attendre` reads, and `waitForLoadState('networkidle')` of its pages runs `attendre` (AD-harnais-1).
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import Database from 'better-sqlite3';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

/** Where Playwright is looked for; `HARNAIS_RACINES_PLAYWRIGHT` (colon-separated) replaces the list, which lets a test run the harness without it. */
function racinesPlaywright(): string[] {
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT;
  if (forcees !== undefined) return forcees.split(':').filter(Boolean).map((r) => r.replace(/\/?$/, '/'));
  return [process.cwd() + '/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/'];
}

export function loadPlaywright(): Any | null {
  for (const r of racinesPlaywright()) {
    try {
      return createRequire(r)('playwright');
    } catch {
      /* next */
    }
  }
  return null;
}

function chargerPlaywright(): Any {
  const pw = loadPlaywright();
  if (!pw) {
    throw new Error(
      'Playwright cannot be loaded (looked in ' + racinesPlaywright().join(', ') + '): the browser tests cannot run. Install it (npm i -g playwright) — they are never skipped.',
    );
  }
  let chemin = '';
  try {
    chemin = pw.chromium.executablePath();
  } catch {
    /* reported below */
  }
  if (!chemin || !existsSync(chemin)) {
    throw new Error('Playwright is loaded but its Chromium is missing (' + (chemin || 'no path') + '): run `npx playwright install chromium`.');
  }
  return pw;
}

export const playwright = chargerPlaywright();
/** Kept for the guards of the test files; always `false` now (AD-harnais-4). */
export const skipBrowser: string | false = false;

export async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

const SOURCES_BUILD = ['src', 'frontend/src', 'frontend/index.html', 'package.json', 'tsconfig.json', 'frontend/tsconfig.json', 'frontend/vite.config.ts'];
const PRODUITS_BUILD = ['dist/server.js', 'dist/public/index.html'];

function plusRecent(chemin: string): number {
  let st;
  try {
    st = statSync(chemin);
  } catch {
    return 0;
  }
  if (!st.isDirectory()) return st.mtimeMs;
  let max = 0; // a directory's own mtime moves with a rename, only files count
  for (const e of readdirSync(chemin)) {
    if (e === 'node_modules') continue;
    max = Math.max(max, plusRecent(join(chemin, e)));
  }
  return max;
}

/** Pure decision (AD-harnais-5): rebuild when a product of the build is missing or older than the newest source under `racine`. */
export function doitReconstruire(racine: string): boolean {
  let produit = Infinity;
  for (const p of PRODUITS_BUILD) {
    const f = join(racine, p);
    if (!existsSync(f)) return true;
    produit = Math.min(produit, statSync(f).mtimeMs);
  }
  return SOURCES_BUILD.some((s) => plusRecent(join(racine, s)) > produit);
}

/** How long a file waits for the build another one is running, ms. */
const ATTENTE_BUILD_MS = 300_000;

/**
 * Runs `npm run build` when `dist/` is missing or older than its sources; a failure carries the build output.
 * One build at a time per clone: two builds side by side empty `dist/public` under each other's server. The decision
 * is taken under the lock, never before: during a build `dist/` may look fresh. The lock is a SQLite one, held by the
 * system, so a killed process releases it.
 */
export function ensureBuilt(): void {
  const verrou = new Database(resolve('node_modules/.kanevas-build.lock'), { timeout: ATTENTE_BUILD_MS });
  try {
    verrou.exec('BEGIN EXCLUSIVE');
    if (!doitReconstruire(resolve('.'))) return;
    try {
      execFileSync('npm', ['run', 'build'], { stdio: 'pipe', encoding: 'utf8' });
    } catch (e) {
      const err = e as { stdout?: string; stderr?: string; message: string };
      throw new Error('npm run build failed:\n' + [err.stdout, err.stderr].filter(Boolean).join('\n').slice(-4000) || err.message);
    }
  } finally {
    verrou.close();
  }
}

export interface Server {
  base: string;
  pid: number;
  stop: () => void;
  /** How the server ended (« signal SIGKILL », « code 1 »), null while it runs or once stopped by `stop`. */
  sorti: () => string | null;
  /** The tail of the server output. */
  sortie: () => string;
  /**
   * A token of an account with its tools (K-6), made by the service on the server's own database file: the session route of the
   * account has no tool choice yet (E-23 will), and nothing but a test needs one here. Returns the value.
   */
  jetonOutils: (compte: string, universId: number, nom: string, outils: string[]) => Promise<string>;
  /** Rejects as soon as the server dies by itself (never when `stop` ends it), with `diagnostic`. */
  surveille: () => Promise<never>;
}

/** Runs a test body; if the server dies meanwhile, fails at once with its exit and output tail instead of a mute page timeout. */
export async function avecServeur<T>(srv: Server, corps: () => Promise<T>): Promise<T> {
  const mort = srv.surveille();
  mort.catch(() => {});
  try {
    return await Promise.race([corps(), mort]);
  } catch (e) {
    const fin = srv.sorti();
    if (fin === null || (e as Error).message?.includes('server died')) throw e;
    throw new Error(`${(e as Error).message}\nserver died (${fin})\n--- server output (tail) ---\n${srv.sortie()}`, { cause: e });
  }
}

/** Startup window without server CPU progress, ms (elapsed time without /proc);
 * total readiness wait is capped by PLAFOND_DEMARRAGE_MS. */
export const DELAI_DEMARRAGE_MS = 30_000;
/** Absolute ceiling of a startup that keeps making CPU progress (a starved pod), ms. */
export const PLAFOND_DEMARRAGE_MS = 180_000;
/** The tail of the server output kept for the failure message. */
const MAX_SORTIE_SERVEUR = 4096;

let startupQueue: Promise<void> = Promise.resolve();

/** Serialize startup bursts, not the lifetime of servers or browsers. The attested
 * runner supplies a shared POSIX lock path for its isolated test-file processes.
 * The local queue also covers concurrent calls within a file, or a standalone run.
 */
export async function withStartupLock<T>(run: () => Promise<T>): Promise<T> {
  const previous = startupQueue;
  let releaseQueue!: () => void;
  startupQueue = new Promise<void>((resolve) => (releaseQueue = resolve));
  await previous;
  const lock = process.env.KANEVAS_E2E_STARTUP_LOCK;
  let releaseLock = () => {};
  try {
    if (lock) {
      for (;;) {
        try {
          // An atomic, dangling symlink publishes both ownership and the PID at once.
          symlinkSync(String(process.pid), lock);
          break;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
          try {
            const owner = Number(readlinkSync(lock));
            if (!Number.isSafeInteger(owner) || owner < 1) throw new Error('Invalid harness startup lock owner');
            try {
              process.kill(owner, 0);
            } catch (error) {
              if ((error as NodeJS.ErrnoException).code === 'ESRCH') {
                // Never hang behind a killed worker, or steal a live worker's lock.
                throw new Error(`Harness startup lock owner ${owner} exited before releasing it`);
              }
              if ((error as NodeJS.ErrnoException).code !== 'EPERM') throw error;
            }
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
            throw error;
          }
          await delay(50);
        }
      }
      releaseLock = () => {
        try {
          unlinkSync(lock);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      };
      process.once('exit', releaseLock);
    }
    return await run();
  } finally {
    process.off('exit', releaseLock);
    try {
      releaseLock();
    } finally {
      releaseQueue();
    }
  }
}

/** CPU ticks (user + system) consumed by a process, null when /proc does not tell. */
function cpuTicks(pid: number | undefined): number | null {
  if (pid === undefined) return null;
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const champs = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    const total = Number(champs[11]) + Number(champs[12]);
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

export function startServer(extraEnv: Record<string, string> = {}): Promise<Server> {
  return withStartupLock(() => startServerUnlocked(extraEnv));
}

async function startServerUnlocked(extraEnv: Record<string, string>): Promise<Server> {
  ensureBuilt();
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-e2e-'));
  const port = await freePort();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(port),
    NODE_ENV: 'production',
    KANEVAS_STUB: '1',
    // The e2e suites build their own world: no starting data (docs/ecrans.md).
    KANEVAS_SANS_SEMIS: '1',
    DB_PATH: join(dir, 'k.db'),
    SESSION_SECRET: 'e2e-secret-e2e-secret-e2e',
  };
  for (const k of Object.keys(env)) if (k.startsWith('OIDC_')) delete env[k];
  Object.assign(env, extraEnv);
  for (const k of Object.keys(env)) if (env[k] === '') delete env[k];
  const child: ChildProcess = spawn('node', ['dist/server.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let sortie = '';
  const garder = (d: Buffer) => {
    sortie = (sortie + String(d)).slice(-MAX_SORTIE_SERVEUR);
  };
  child.stdout?.on('data', garder);
  child.stderr?.on('data', garder);
  const base = `http://127.0.0.1:${port}`;
  let arrete = false;
  let fin: string | null = null;
  const dejaSorti = new Promise<void>((resolve) => {
    child.on('exit', (code, signal) => {
      if (!arrete) fin = signal ? `signal ${signal}` : `code ${code}`;
      resolve();
    });
  });
  const stop = () => {
    arrete = true;
    child.kill('SIGKILL');
    rmSync(dir, { recursive: true, force: true });
  };
  try {
    await attendreServeurPret(child, base, () => sortie);
  } catch (e) {
    stop();
    throw e;
  }
  const surveille = async (): Promise<never> => {
    await dejaSorti;
    if (fin === null) return new Promise<never>(() => {});
    throw new Error(`server died (${fin})\n--- server output (tail) ---\n${sortie}`);
  };
  const jetonOutils = async (compte: string, universId: number, nom: string, outils: string[]): Promise<string> => {
    // Not `creerJeton` with `outils`: the tool registry of this process is empty (the stub is the server's, not the test's), so the
    // service would find no tool to offer. The token is made as the stub world makes its own, then its tool rows are written.
    const { openDb } = await import('../db/db.js');
    const { creerJetonDeValeur } = await import('../services/jetons.js');
    const { trouverCompte } = await import('../services/comptes.js');
    const { randomBytes } = await import('node:crypto');
    const db = openDb(join(dir, 'k.db'));
    try {
      const valeur = `kvs_${randomBytes(32).toString('base64url')}`;
      const jeton = creerJetonDeValeur(db, trouverCompte(db, compte)!.id, universId, { nom, dureeJours: 30, valeur });
      for (const outil of outils) db.prepare('INSERT INTO jetons_outils (jeton_id, outil) VALUES (?, ?)').run(jeton.id, outil);
      return valeur;
    } finally {
      db.close();
    }
  };
  return { base, pid: child.pid!, stop, sorti: () => fin, sortie: () => sortie, surveille, jetonOutils };
}

/**
 * The one readiness wait of every e2e server started by a test file: resolves when `/healthz`
 * answers 200, rejects (without stopping the child: the caller owns it) when the server exits
 * or makes no progress.
 *
 * The queue wait consumes no startup budget. Once spawned, readiness means a successful health
 * response, not an elapsed sleep or merely any HTTP answer. The watchdog still catches a
 * genuinely stuck server, including a hung fetch. A server starved of CPU by the other test
 * files is not stuck: it only fires after DELAI_DEMARRAGE_MS without any CPU time consumed by
 * the server (no /proc: plain elapsed time), and never past PLAFOND_DEMARRAGE_MS.
 * Call it right after the spawn; `sortie` gives the server output for the failure message.
 */
export async function attendreServeurPret(child: ChildProcess, base: string, sortie: () => string): Promise<void> {
  let sorti: string | null = null;
  let ferme = false;
  const flux = new Promise<void>((resolve) => child.once('close', () => { ferme = true; resolve(); }));
  const startup = new AbortController();
  child.on('exit', (code, signal) => {
    sorti = signal ? `signal ${signal}` : `code ${code}`;
    startup.abort();
  });
  child.on('error', (e) => {
    sorti = `spawn error: ${e.message}`;
    startup.abort();
  });
  const debutDemarrage = Date.now();
  let dernierTicks = cpuTicks(child.pid);
  let dernierProgres = debutDemarrage;
  const watchdog = setInterval(() => {
    const maintenant = Date.now();
    const ticks = cpuTicks(child.pid);
    if (ticks !== null && ticks !== dernierTicks) {
      dernierTicks = ticks;
      dernierProgres = maintenant;
    }
    if (maintenant - dernierProgres >= DELAI_DEMARRAGE_MS || maintenant - debutDemarrage >= PLAFOND_DEMARRAGE_MS)
      startup.abort();
  }, 250);
  let lastStatus: number | null = null;
  try {
    while (!startup.signal.aborted) {
      try {
        const response = await fetch(`${base}/healthz`, { signal: startup.signal });
        lastStatus = response.status;
        await response.body?.cancel();
        if (response.status === 200 && sorti === null) return;
      } catch {
        // Connection refused while starting, or aborted by exit/the watchdog.
      }
      await delay(100, undefined, { signal: startup.signal }).catch(() => {});
    }
  } finally {
    clearInterval(watchdog);
  }
  // `exit` can precede the last chunks of stdout/stderr: wait for the streams to close (2 s at most)
  // so that the end of the output, the reason of the exit, is in the message.
  if (sorti !== null && !ferme && !sorti.startsWith('spawn error')) await Promise.race([flux, delay(2000)]);
  const cause = sorti !== null ? `the server exited (${sorti})`
    : `/healthz not ready after ${Date.now() - debutDemarrage} ms${lastStatus === null ? '' : ` (HTTP ${lastStatus})`}`;
  throw new Error(`server did not start: ${cause}\n--- server output (tail) ---\n${sortie()}`);
}

/** Runs the server process and reports whether it exits by itself, and its stderr. */
export function startExpectingExit(
  extraEnv: Record<string, string>,
): Promise<{ exited: boolean; code: number | null; stderr: string }> {
  return withStartupLock(() => startExpectingExitUnlocked(extraEnv));
}

async function startExpectingExitUnlocked(
  extraEnv: Record<string, string>,
): Promise<{ exited: boolean; code: number | null; stderr: string }> {
  ensureBuilt();
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-e2e-'));
  const port = await freePort();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(port),
    NODE_ENV: 'production',
    DB_PATH: join(dir, 'k.db'),
    SESSION_SECRET: 'e2e-secret-e2e-secret-e2e',
  };
  for (const k of Object.keys(env)) if (k.startsWith('OIDC_') || k === 'KANEVAS_STUB') delete env[k];
  Object.assign(env, extraEnv);
  const child = spawn('node', ['dist/server.js'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr?.on('data', (d) => (stderr += String(d)));
  const result = await new Promise<{ exited: boolean; code: number | null }>((resolve) => {
    const t = setTimeout(() => resolve({ exited: false, code: null }), 6000);
    child.on('exit', (code) => {
      clearTimeout(t);
      resolve({ exited: true, code });
    });
  });
  child.kill('SIGKILL');
  rmSync(dir, { recursive: true, force: true });
  return { ...result, stderr };
}

/** Counts the same-origin fetch/XHR in flight (fonts and other origins are not the application's). Runs in every frame, before the page's scripts. */
function compteurRequetes(): void {
  const w = window as Any;
  if (w.__kvEnVol !== undefined) return;
  w.__kvEnVol = 0;
  const memeOrigine = (u: Any): boolean => {
    try {
      return new URL(String(u && u.url ? u.url : u), location.href).origin === location.origin;
    } catch {
      return false;
    }
  };
  const fetchOrigine = w.fetch;
  w.fetch = function (this: Any, ...args: Any[]) {
    if (!memeOrigine(args[0])) return fetchOrigine.apply(this, args);
    w.__kvEnVol++;
    return fetchOrigine.apply(this, args).finally(() => {
      w.__kvEnVol--;
    });
  };
  const ouvrir = XMLHttpRequest.prototype.open;
  const envoyer = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (this: Any, ...args: Any[]) {
    this.__kvMeme = memeOrigine(args[1]);
    return (ouvrir as Any).apply(this, args);
  };
  XMLHttpRequest.prototype.send = function (this: Any, ...args: Any[]) {
    if (this.__kvMeme) {
      w.__kvEnVol++;
      let fini = false;
      const fin = () => {
        if (!fini) {
          fini = true;
          w.__kvEnVol--;
        }
      };
      this.addEventListener('loadend', fin);
    }
    return (envoyer as Any).apply(this, args);
  };
}

/** Time `attendre` gives the page to settle: under the 30 s default timeout, so the message below reaches the test. */
const DELAI_ATTENTE_MS = 25_000;

/** In-page wait: no request in flight, no loading sign, DOM unmutated for two frames. Returns the unsettled sign on timeout, else null. */
async function attendreDansLaPage(delai: number): Promise<string | null> {
  const w = window as Any;
  const signe = (): string | null => {
    const n = w.__kvEnVol ?? 0;
    if (n > 0) return `${n} requête(s) fetch/XHR en vol`;
    // A demo showcase (`.demo-etat`, page /demo) shows loading states for good: not a page that is still settling.
    const vitrine = (el: Element) => el.closest('.demo-etat') !== null;
    const occupe = Array.from(document.querySelectorAll('[aria-busy="true"]')).find((el) => !vitrine(el));
    if (occupe) return `élément occupé <${occupe.tagName.toLowerCase()} aria-busy="true">${occupe.id ? '#' + occupe.id : ''}`;
    for (const el of Array.from(document.querySelectorAll('[role="status"]'))) {
      const t = (el.textContent ?? '').trim();
      if (!vitrine(el) && /^Chargement/.test(t) && (el as HTMLElement).getClientRects().length > 0) return `chargement visible (role=status « ${t.slice(0, 40)} »)`;
    }
    return null;
  };
  let mute = true;
  const obs = new MutationObserver(() => {
    mute = true;
  });
  obs.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const fin = Date.now() + delai;
  const image = () => new Promise<void>((r) => {
    let fait = false;
    const f = () => {
      if (!fait) {
        fait = true;
        r();
      }
    };
    requestAnimationFrame(f);
    setTimeout(f, 50);
  });
  let calmes = 0;
  let dernier: string | null = null;
  try {
    for (;;) {
      mute = false;
      await image();
      dernier = signe();
      if (!dernier && !mute) {
        if (++calmes >= 2) return null;
      } else {
        calmes = 0;
        if (!dernier) dernier = 'le DOM change encore (mutations)';
      }
      if (Date.now() > fin) return dernier;
    }
  } finally {
    obs.disconnect();
  }
}

/** Source of a function run in the page: the loader (tsx) wraps named functions in `__name`, which the page does not have. */
function enSource(fn: (...a: Any[]) => unknown, args: unknown[] = []): string {
  return `var __name = function (f) { return f; };(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;
}

/** Equips a context of the harness: request counter, and `waitForLoadState('networkidle')` of its pages runs `attendre`. */
function equiperContexte(ctx: Any): Any {
  if (ctx.__kvEquipe) return ctx;
  ctx.__kvEquipe = true;
  void ctx.addInitScript({ content: enSource(compteurRequetes) });
  const rediriger = (page: Any): void => {
    if (page.__kvOrigine) return;
    const origine = page.waitForLoadState.bind(page);
    page.__kvOrigine = origine;
    page.waitForLoadState = (etat?: string, opts?: Any) => (etat === 'networkidle' ? attendre(page) : origine(etat, opts));
  };
  ctx.pages().forEach(rediriger);
  ctx.on('page', rediriger);
  return ctx;
}

let navigateurEquipe = false;
function equiperNavigateur(browser: Any): Any {
  if (browser.__kvEquipe) return browser;
  browser.__kvEquipe = true;
  const nouveau = browser.newContext.bind(browser);
  browser.newContext = async (...args: Any[]) => equiperContexte(await nouveau(...args));
  const nouvellePage = browser.newPage.bind(browser);
  browser.newPage = async (...args: Any[]) => {
    const page = await nouvellePage(...args);
    equiperContexte(page.context());
    return page;
  };
  return browser;
}
/** Every browser the harness's Playwright launches, `launch()` or a file's own `chromium.launch`, carries the equipment. */
function equiperPlaywright(): void {
  if (navigateurEquipe || !playwright) return;
  navigateurEquipe = true;
  const lancer = playwright.chromium.launch.bind(playwright.chromium);
  playwright.chromium.launch = async (...args: Any[]) => equiperNavigateur(await lancer(...args));
}
equiperPlaywright();

export async function launch(): Promise<Any> {
  return withStartupLock(() => playwright.chromium.launch({ args: ['--no-sandbox'] }));
}

/** The form's navigation may not have started when `click` returns: `attendre` would settle on the sign-in page, and the next `goto` would abort the POST. */
async function quitterConnexion(page: Any): Promise<void> {
  await page.waitForURL((u: URL) => u.pathname !== '/connexion-bouchon', { waitUntil: 'commit' });
}

/** A fresh browser context signed in as the given stub account (antor, lea, teo, mira, admin). */
export async function connecte(browser: Any, base: string, compte: string): Promise<{ ctx: Any; page: Any }> {
  const ctx = await browser.newContext({ baseURL: base });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  await page.goto('/connexion-bouchon');
  await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${compte}$`, 'i') }).click();
  await quitterConnexion(page);
  await attendre(page);
  return { ctx, page };
}

/** Remembers « Créer / modifier » in the context's browser storage (the memory of AD-modes-1), unless the page already chose: the writes of E-21 and E-23 exist only in that mode (AD-modes-4). A role that is not offered the mode (a player, a GM in Player mode) falls back on « Consulter ». */
export async function modeEdition(ctx: Any): Promise<void> {
  await ctx.addInitScript(() => {
    try {
      if (window.localStorage.getItem('kanevas.carte') === null) {
        window.localStorage.setItem('kanevas.carte', JSON.stringify({ mode: 'edition', noms: true, orbites: true, heures: true, zones: 'defaut' }));
      }
    } catch { /* storage refused: the page stays in « Consulter » */ }
  });
}

/** `connecte`, with « Créer / modifier » remembered for the pages the context opens. */
export async function connecteEdition(browser: Any, base: string, compte: string): Promise<{ ctx: Any; page: Any }> {
  const ctx = await browser.newContext({ baseURL: base });
  await modeEdition(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  await page.goto('/connexion-bouchon');
  await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${compte}$`, 'i') }).click();
  await quitterConnexion(page);
  await attendre(page);
  return { ctx, page };
}

/** Regex matching `s` literally, tolerant to the typographic apostrophe (’ for '). */
export function rx(s: string, flags = ''): RegExp {
  const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
  return new RegExp(esc, flags);
}
export function rxExact(s: string): RegExp {
  return new RegExp('^' + rx(s).source + '$');
}

/** Visible text of the page, apostrophes normalised to ' . */
export async function texte(page: Any): Promise<string> {
  return ((await page.locator('body').innerText()) as string).replace(/’/g, "'");
}

/** Waits until the page is settled (AD-harnais-1): no application request in flight, no loading sign, DOM still for two frames. Never network silence. */
export async function attendre(page: Any): Promise<void> {
  const fin = Date.now() + DELAI_ATTENTE_MS;
  const origine = page.__kvOrigine ?? page.waitForLoadState.bind(page);
  await origine('domcontentloaded');
  for (;;) {
    try {
      const reste = Math.max(fin - Date.now(), 100);
      const signe = await page.evaluate(enSource(attendreDansLaPage, [reste]));
      if (signe === null) return;
      throw new Error(`attendre: la page ne se pose pas, signe restant : ${signe}`);
    } catch (e) {
      // A navigation destroyed the context mid-wait: the new document is waited for in turn.
      if (/Execution context was destroyed|navigat|Target page, context or browser has been closed/i.test(String((e as Error).message)) && !/ne se pose pas/.test(String((e as Error).message)) && Date.now() < fin && !page.isClosed()) {
        await origine('domcontentloaded').catch(() => undefined);
        continue;
      }
      throw e;
    }
  }
}

/** Waits for a locator to show (the visible result of an action). */
export async function attendreVisible(cible: Any): Promise<void> {
  await cible.first().waitFor({ state: 'visible' });
}

/** Waits for a locator to be gone (the vanished control, the closed dialog). */
export async function attendreAbsent(cible: Any): Promise<void> {
  await cible.first().waitFor({ state: 'hidden' });
}

/** Waits for a text (string, tolerant to the typographic apostrophe, or RegExp) to show on the page. */
export async function attendreTexte(page: Any, texte: string | RegExp): Promise<void> {
  await page.getByText(typeof texte === 'string' ? rx(texte) : texte).first().waitFor({ state: 'visible' });
}

/** Waits until no finite CSS transition or animation is running (a fade, a dialog opening): the result of a hover or an opening, not a delay. */
export async function attendreTransitions(page: Any): Promise<void> {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
  );
}

// --- user gestures, after docs/ecrans.md (the doc's labels) ---

export async function ouvrirFormulaireUnivers(page: Any): Promise<void> {
  await page.goto('/');
  await page.getByRole('heading', { name: 'Mes univers', level: 1 }).waitFor();
  await attendre(page);
  await page.getByRole('link', { name: rxExact('Créer un univers') }).or(page.getByRole('button', { name: rxExact('Créer un univers') })).first().click();
  await page.getByLabel('Nom', { exact: true }).waitFor();
}

export async function creerUnivers(page: Any, nom: string, description = ''): Promise<void> {
  await ouvrirFormulaireUnivers(page);
  await page.getByLabel('Nom', { exact: true }).fill(nom);
  if (description) await page.getByLabel('Description').fill(description);
  await page.getByRole('button', { name: rxExact("Créer l'univers") }).click();
  await attendre(page);
}

export async function ouvrirUniversDepuisAccueil(page: Any, nom: string): Promise<void> {
  await page.goto('/');
  await attendre(page);
  await page.getByRole('link', { name: rx(nom) }).first().click();
  await attendre(page);
}

/** Opens the universe menu (E-42) from the button of the top bar, unless it is already open; returns the dialog. */
export async function ouvrirMenuUnivers(page: Any): Promise<Any> {
  const menu = page.getByRole('dialog', { name: /^Menu de l.univers$/ });
  if (!(await menu.isVisible())) {
    await page.locator('.bouton-univers').click();
    await menu.waitFor({ state: 'visible' });
  }
  return menu;
}

/** Goes to a line of the universe menu (« Membres », « Paramètres », « Cartes »…): menu, then the line, the way a user does. */
export async function allerMenu(page: Any, ligne: string | RegExp): Promise<void> {
  const menu = await ouvrirMenuUnivers(page);
  await menu.getByRole('link', { name: typeof ligne === 'string' ? new RegExp('^' + ligne.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'u') : ligne }).first().click();
  await attendre(page);
}

export async function allerMembres(page: Any): Promise<void> {
  await allerMenu(page, 'Membres');
  await page.getByRole('heading', { name: 'Membres', level: 1 }).waitFor();
  await attendre(page);
}

/** The tree of the documents frame (E-43): a column from 760 px, a drawer below; opens the drawer when it is closed. */
export async function ouvrirArbre(page: Any): Promise<Any> {
  const arbre = page.getByRole('complementary', { name: 'Arbre', exact: true });
  const bouton = page.getByRole('button', { name: 'Arbre de la base de connaissance' });
  if (!(await arbre.count())) {
    // A screen without a tree (a gallery, a settings page): the knowledge base is one menu line away.
    await allerMenu(page, 'Base de connaissance');
    await arbre.waitFor({ state: 'attached' });
  }
  if ((await bouton.count()) && (await bouton.isVisible()) && (await bouton.getAttribute('aria-expanded')) === 'false') await bouton.click();
  await arbre.waitFor({ state: 'visible' });
  return arbre;
}

export async function ajouterMembre(page: Any, identifiant: string, role: 'MJ' | 'Joueur' = 'Joueur'): Promise<void> {
  await page.getByLabel('Identifiant du compte').fill(identifiant);
  await page.getByLabel('Rôle', { exact: true }).selectOption({ label: role });
  await page.getByRole('button', { name: rxExact('Ajouter') }).click();
  await attendre(page);
}

export const TYPES: Record<string, { nav: string; nouveau: string }> = {
  personnage: { nav: 'Personnages', nouveau: 'Nouveau personnage' },
  lieu: { nav: 'Lieux', nouveau: 'Nouveau lieu' },
  faction: { nav: 'Factions', nouveau: 'Nouvelle faction' },
  objet: { nav: 'Objets', nouveau: 'Nouvel objet' },
  evenement: { nav: 'Événements', nouveau: 'Nouvel événement' },
  quete: { nav: 'Quêtes', nouveau: 'Nouvelle quête' },
};

export async function allerListe(page: Any, type: keyof typeof TYPES): Promise<void> {
  await (await ouvrirArbre(page)).getByRole('link', { name: rxExact(TYPES[type]!.nav) }).click();
  await attendre(page);
}

export async function creerFiche(page: Any, type: keyof typeof TYPES, titre: string, pj = false): Promise<void> {
  await allerListe(page, type);
  await page.getByRole('button', { name: rxExact(TYPES[type]!.nouveau) }).first().click();
  const fenetre = page.getByRole('dialog');
  await fenetre.getByLabel('Titre').fill(titre);
  if (type === 'personnage' && pj) await fenetre.getByLabel('PJ', { exact: true }).check();
  await fenetre.getByRole('button', { name: rxExact('Créer la fiche') }).click();
  await attendre(page);
}

export async function ajouterSection(page: Any, titre: string): Promise<void> {
  // The footer button is folded: it opens the form (on an empty fiche it is the empty state's main button).
  const ouvrir = page.getByRole('button', { name: /^Ajouter une section/ });
  if ((await page.getByLabel('Titre de la section').count()) === 0) await ouvrir.first().click();
  await page.getByLabel('Titre de la section').fill(titre);
  await page.getByRole('button', { name: rxExact('Ajouter la section') }).click();
  await section(page, titre).waitFor();
}

/** The panel of a section, found by its title. */
export function section(page: Any, titre: string): Any {
  return page.getByRole('region', { name: rx(titre) });
}

/** Waits until `s` is visible somewhere on the page (apostrophe-tolerant). */
export async function voit(page: Any, s: string): Promise<void> {
  await page.getByText(rx(s)).first().waitFor();
}

/**
 * Sets one audience setting of a section and waits for the saved state to come back. On the fiche the
 * settings live in the « Qui voit « <section> » » dialog opened by the audience badge (switches and an
 * « Auteur » list); elsewhere (suivi screens) they are still checkboxes of the panel.
 */
export async function regler(page: Any, titre: string, reglage: string, actif: boolean): Promise<void> {
  const s = section(page, titre);
  const pastille = s.getByRole('button', { name: /régler l['’]audience de/ });
  if ((await pastille.count()) === 0) {
    const case_ = s.getByLabel(rx(reglage));
    if ((await case_.isChecked()) === actif) return;
    await case_.click({ noWaitAfter: true });
    await page
      .waitForFunction(({ el, actif }: Any) => el.checked === actif, { el: await case_.elementHandle(), actif }, { timeout: 5000 })
      .catch(() => { throw new Error(`audience "${reglage}" of "${titre}" did not become ${actif}`); });
    return;
  }
  await pastille.click();
  const boite = page.getByRole('dialog', { name: /^Qui voit/ });
  await boite.waitFor();
  const interrupteur = boite.getByRole('switch', { name: rx(reglage) });
  if ((await interrupteur.getAttribute('aria-checked')) !== String(actif)) {
    await interrupteur.click({ noWaitAfter: true });
    await page
      .waitForFunction(({ el, actif }: Any) => el.getAttribute('aria-checked') === String(actif), { el: await interrupteur.elementHandle(), actif }, { timeout: 5000 })
      .catch(() => { throw new Error(`audience "${reglage}" of "${titre}" did not become ${actif}`); });
  }
  await page.keyboard.press('Escape');
  await boite.waitFor({ state: 'detached' });
}

/** Picks the author of a section in the audience dialog (GM), waits for the save, and closes the dialog. */
export async function choisirAuteur(page: Any, titre: string, identifiant: string): Promise<void> {
  await section(page, titre).getByRole('button', { name: /régler l['’]audience de/ }).click();
  const boite = page.getByRole('dialog', { name: /^Qui voit/ });
  const liste = boite.getByRole('combobox', { name: /Auteur/ });
  await liste.selectOption({ label: identifiant });
  const lit = boite.getByRole('switch', { name: rx('L’auteur la lit') });
  await lit.waitFor();
  await page.waitForFunction((el: Any) => !el.disabled && el.getAttribute('aria-disabled') !== 'true', await lit.elementHandle(), { timeout: 5000 });
  await liste.focus();
  await page.keyboard.press('Escape');
  await boite.waitFor({ state: 'detached' });
}

/**
 * The row of a relation « <lien> → <cible> »: the type, an arrow (an icon, not text) and a link to the target.
 * Several rows when several sections carry it.
 */
export function ligneRelation(page: Any, lien: string, cible: string): Any {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByText(lien, { exact: true }) })
    .filter({ has: page.getByRole('link', { name: rx(cible) }) });
}

/** Opens the « ⋯ » menu of a section (GM only) and returns the menu. */
export async function ouvrirMenuSection(page: Any, titre: string): Promise<Any> {
  await section(page, titre).getByRole('button', { name: /^Autres actions sur « / }).click();
  const menu = page.getByRole('menu');
  await menu.waitFor();
  return menu;
}

/** Chooses an entry (« Monter », « Descendre », « Retirer la section ») in the « ⋯ » menu of a section. */
export async function choisirDansMenuSection(page: Any, titre: string, entree: string): Promise<void> {
  const menu = await ouvrirMenuSection(page, titre);
  await menu.getByRole('menuitem', { name: rxExact(entree) }).click();
}

/** Confirms the removal dialog opened by « Retirer la section ». */
export async function confirmerRetraitSection(page: Any): Promise<void> {
  await page.getByRole('alertdialog').getByRole('button', { name: rxExact('Retirer la section') }).click();
}

export async function ecrireSection(page: Any, titre: string, contenu: string): Promise<void> {
  const s = section(page, titre);
  await s.getByRole('button', { name: rxExact('Modifier') }).click();
  await s.getByRole('textbox').fill(contenu);
  await s.getByRole('button', { name: rxExact('Enregistrer') }).click();
}

/** Sections of the open fiche, in display order (content sections only, not the « Contient » block; title text without the "MJ seul" pill). */
export async function titresSections(page: Any): Promise<string[]> {
  const hs: string[] = await page
    .locator('main section.sec h2')
    .evaluateAll((els: Element[]) => els.map((e) => e.firstChild?.textContent ?? ''));
  return hs.map((h) => h.replace(/’/g, "'").trim());
}
