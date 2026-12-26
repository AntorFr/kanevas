import { config as loadEnv } from 'dotenv';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

loadEnv({
  path: fileURLToPath(new URL('../../.env', import.meta.url)),
});

const envSchema = z.object({
  APP_NAME: z.string().min(1).default('kanevas'),
  // Single source of truth for the version shown by /healthz and published
  // by the CI: the Docker build-arg `APP_VERSION` (see Dockerfile), never
  // `package.json` — two unsynchronised sources otherwise.
  APP_VERSION: z.string().min(1).default('0.0.0-dev'),
  // SQLite file (AD-5). Defaults: the /data volume in production, memory in tests.
  DB_PATH: z.string().min(1).optional(),
  // Attachment directory (AD-7); defaults to <db dir>/attachments.
  ATTACHMENTS_DIR: z.string().min(1).optional(),
  // Stub mode (AD-55): sign in by picking a test account, no Authelia. Never in production.
  KANEVAS_STUB: z.enum(['1']).optional(),
  // Stub mode only: `1` skips the starting-world seeding (e2e servers that build their own world).
  KANEVAS_SANS_SEMIS: z.enum(['1']).optional(),
  // Stub mode only: `1` keeps the starting world but not the asset library and art direction of the `battlemap` module
  // (e2e servers that start from an empty library with the tool off).
  KANEVAS_SANS_SEMIS_BATTLEMAP: z.enum(['1']).optional(),
  // Session cookie signing secret (AD-56); absent, one is created once in <data dir>/session.key.
  SESSION_SECRET: z.string().min(16).optional(),
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // All four go together: setting only some leaves OIDC unconfigured (routes
  // return 404 — services/oidc.ts); an empty or invalid value fails here.
  OIDC_ISSUER: z.string().url().optional(),
  OIDC_CLIENT_ID: z.string().min(1).optional(),
  OIDC_CLIENT_SECRET: z.string().min(1).optional(),
  OIDC_REDIRECT_URI: z.string().url().optional(),
  // Per provider (AD-connexion-1): scopes (default `openid profile email groups`, must hold `openid`), the key
  // `claim:login|mail` (default `preferred_username:login`) and the label of the button of the sign-in page.
  OIDC_SCOPES: z.string().min(1).optional(),
  OIDC_CLE: z.string().min(1).optional(),
  OIDC_LIBELLE: z.string().min(1).optional(),
  // The second provider (guests): the same four identity variables, all or nothing, then the same three options
  // (default key `email:mail`). It never works without the main provider.
  OIDC_SECOND_ISSUER: z.string().url().optional(),
  OIDC_SECOND_CLIENT_ID: z.string().min(1).optional(),
  OIDC_SECOND_CLIENT_SECRET: z.string().min(1).optional(),
  OIDC_SECOND_REDIRECT_URI: z.string().url().optional(),
  OIDC_SECOND_SCOPES: z.string().min(1).optional(),
  OIDC_SECOND_CLE: z.string().min(1).optional(),
  OIDC_SECOND_LIBELLE: z.string().min(1).optional(),
  // Assistant (AD-54, AD-77): Claude subscription token, set by the operator; empty or absent =
  // no assistant outside the stub. Read through services/assistant/jeton.ts only, never logged.
  CLAUDE_CODE_OAUTH_TOKEN: z.string().optional(),
  // Directory of the token file posed from the administration (AD-112); defaults to <data dir>/claude.
  CLAUDE_DIR: z.string().min(1).optional(),
  // Codex image engine (AD-50, AD-88): directory holding `auth.json` (put there by the operator, never
  // logged). Empty or absent = `<db dir>/codex`, i.e. `/data/codex` in production.
  CODEX_HOME: z.string().optional(),
  // Stub mode only (AD-codex-5): `connexion` makes the stub engine depend on `<CODEX_HOME>/auth.json` like the real one.
  // Set by the tests of the Codex connection only; refused outside the stub.
  KANEVAS_STUB_CODEX: z.enum(['connexion']).optional(),
  // LLM transports reused from Antre-du-maitre (AD-10): no route calls them; only
  // ANTHROPIC_MODEL is read, by the assistant's claude-agent adapter (AD-73).
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().min(1).default('claude-sonnet-4-6'),
  // Wasm modules directory (AD-rust-4), tests: `<dir>/<module>/<module>_bg.wasm`. Absent = dist/wasm, then rust/pkg.
  LLM_PROVIDER: z.enum(['mock', 'anthropic', 'claude-agent']).default('mock'),
});

export const env = envSchema.parse(process.env);

// AD-55: the stub lets anyone pick any account, so it must never coexist with a
// real OIDC configuration. Any OIDC_* variable counts, even an empty one.
if (env.KANEVAS_STUB) {
  const posees = Object.keys(process.env).filter((k) => k.startsWith('OIDC_'));
  if (posees.length > 0) {
    throw new Error(
      `KANEVAS_STUB=1 refuses to start with OIDC variables set (${posees.join(', ')}).`,
    );
  }
}

// Providers (AD-connexion-1): shapes checked at start-up, values never quoted in a message.
const SCOPES_PAR_DEFAUT = 'openid profile email groups';
const FORME_CLE = /^([^\s:]+):(login|mail)$/;
const CHEMIN_RAPPEL_SECOND = '/api/auth/oidc/second/callback';

function verifierOptions(prefixe: string, scopes: string | undefined, cle: string | undefined) {
  if (scopes !== undefined && !scopes.split(/\s+/).includes('openid')) {
    throw new Error(`${prefixe}SCOPES must contain « openid ».`);
  }
  if (cle !== undefined && !FORME_CLE.test(cle)) {
    throw new Error(`${prefixe}CLE must read « <claim>:login » or « <claim>:mail ».`);
  }
}

function manquantes(noms: Array<[string, unknown]>): string[] {
  return noms.filter(([, v]) => !v).map(([n]) => n);
}

verifierOptions('OIDC_', env.OIDC_SCOPES, env.OIDC_CLE);
verifierOptions('OIDC_SECOND_', env.OIDC_SECOND_SCOPES, env.OIDC_SECOND_CLE);

const absentesPrincipal = manquantes([
  ['OIDC_ISSUER', env.OIDC_ISSUER],
  ['OIDC_CLIENT_ID', env.OIDC_CLIENT_ID],
  ['OIDC_CLIENT_SECRET', env.OIDC_CLIENT_SECRET],
  ['OIDC_REDIRECT_URI', env.OIDC_REDIRECT_URI],
]);
const absentesSecond = manquantes([
  ['OIDC_SECOND_ISSUER', env.OIDC_SECOND_ISSUER],
  ['OIDC_SECOND_CLIENT_ID', env.OIDC_SECOND_CLIENT_ID],
  ['OIDC_SECOND_CLIENT_SECRET', env.OIDC_SECOND_CLIENT_SECRET],
  ['OIDC_SECOND_REDIRECT_URI', env.OIDC_SECOND_REDIRECT_URI],
]);

/** The second provider's identity set is complete (all four variables). */
export const secondComplet = absentesSecond.length === 0;

if (absentesSecond.length > 0 && absentesSecond.length < 4) {
  console.warn(
    `Second OIDC provider ignored: missing ${absentesSecond.join(', ')}.`,
  );
}
if (secondComplet) {
  if (absentesPrincipal.length > 0) {
    throw new Error('The second OIDC provider requires the main one (OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_REDIRECT_URI).');
  }
  if (new URL(env.OIDC_SECOND_REDIRECT_URI!).pathname !== CHEMIN_RAPPEL_SECOND) {
    throw new Error(`OIDC_SECOND_REDIRECT_URI must end with ${CHEMIN_RAPPEL_SECOND}.`);
  }
}

export { SCOPES_PAR_DEFAUT };

if (env.KANEVAS_STUB_CODEX && !env.KANEVAS_STUB) {
  throw new Error('KANEVAS_STUB_CODEX requires KANEVAS_STUB=1.');
}

// Production writes to the /data volume (the image creates it). Without that
// directory nothing durable can be written: fall back to memory and say so
// (app.ts) rather than refuse to start — /healthz must answer on a bare host.
export const dbPath =
  env.DB_PATH ??
  (env.NODE_ENV === 'production'
    ? existsSync('/data')
      ? '/data/kanevas.db'
      : ':memory:'
    : env.NODE_ENV === 'test'
      ? ':memory:'
      : './data/kanevas.db');

// Attachment bytes (AD-7) live next to the database, on the same volume. In
// memory (tests, bare host) they go under the OS temp dir.
export const attachmentsDir =
  env.ATTACHMENTS_DIR ??
  (dbPath === ':memory:' ? join(tmpdir(), 'kanevas-attachments') : join(dirname(dbPath), 'attachments'));

// Codex credentials and generated images (AD-50, AD-88, AD-90) live on the volume too.
export const codexHome = env.CODEX_HOME?.trim() || (dbPath === ':memory:' ? join(tmpdir(), 'kanevas-codex') : join(dirname(dbPath), 'codex'));

// Disposable working directories of the image engine: `<racine>/<uuid>` (AD-90).
export const imagesTmpDir =
  dbPath === ':memory:' ? join(tmpdir(), 'kanevas-images') : join(dirname(dbPath), 'tmp', 'images');

// Wasm modules directory (AD-rust-4), tests: `<dir>/<module>/<module>_bg.wasm`. Absent = dist/wasm, then rust/pkg.
// Read at each call (not frozen at import) so a test can point the loader elsewhere.
export const wasmDir = (): string | undefined => process.env.WASM_DIR?.trim() || undefined;

// Derived cache of the body illustrations (AD-carte-2): `<db dir>/cache/astres/<hash>.webp`, deletable at any time.
export const cacheAstresDir =
  dbPath === ':memory:' ? join(tmpdir(), 'kanevas-cache', 'astres') : join(dirname(dbPath), 'cache', 'astres');
