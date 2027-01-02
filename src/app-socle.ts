import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';

import { cacheAstresDir, dbPath, env } from './config/env.js';
import { comptesDuPivot, migrate, openDb, type Db } from './db/db.js';
import { brancherExecuteur } from './services/battlemap-generation.js';
import { interrompreLotsEnCours } from './services/battlemap-lots.js';
import { reprendreMesures } from './services/sons-mesures.js';
import { viderTemporaires, viderTmp } from './services/stockage.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerImportRoutes, type EnregistreurApi } from './routes/import.js';
import { registerSessionRoutes, type EnregistreurGarde } from './routes/session.js';
import { ConnexionClaude } from './services/assistant/connexion-claude.js';
import { ConnexionCodex } from './services/images/connexion-codex.js';
import type { ConfigAssistant } from './services/assistant/disponibilite.js';
import type { DepsRepondre } from './services/assistant/repondre.js';
import { purgerClesConnexion } from './services/comptes.js';
import { purgerHistorique } from './services/historique.js';
import { chargerCleSession } from './services/session.js';
import { poserModules, verifierRegistre } from './outils/registre.js';
import type { DeclarationModule } from './outils/declaration.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Db;
    /** Config/transport/deadline overrides of the assistant; empty in production, set by tests. */
    assistantDeps: DepsRepondre;
    /** The single token connection session (AD-112); tests set its `options`. */
    connexionClaude: ConnexionClaude;
    /** The single Codex connection session (AD-codex-1); tests set its `options`. */
    connexionCodex: ConnexionCodex;
    /** The one configuration the assistant reads: the test override if any, else the environment. */
    configAssistant: () => ConfigAssistant;
  }
}

/** A registrar outside both guards (sign-in, stub choice, `/mcp`, token routes of the instance): gets the application. */
export type EnregistreurOuvert = (app: FastifyInstance) => void | Promise<void>;
/** A registrar of the instance routes: gets the guarded scope of `/api/v1/instance/…` and the application. */
export type EnregistreurInstance = (scope: FastifyInstance, app: FastifyInstance) => void;

/**
 * What an application mounts besides its base (AD-sous-systeme-3): only the registrars received, each list in order.
 * `buildApp` gives every one; a test gives those of the subsystem it exercises.
 */
export interface PartiesApp {
  /** Posed in the tool registry before anything else (AD-sous-systeme-2). */
  modules?: DeclarationModule[];
  /** Outside the guards, after the token scope and the instance routes. */
  ouvertes?: EnregistreurOuvert[];
  /** The token scope `/api/v1` (and its alias): guarded by the token. */
  api?: EnregistreurApi[];
  /** The administrator's routes `/api/v1/instance/…`, through `routesInstance` (AD-jeton-admin-1). */
  instance?: EnregistreurInstance[];
  /** The scope guarded by the session (AD-15). */
  gardees?: EnregistreurGarde[];
}

/**
 * The base of every application: the database (opened, migrated, interrupted work taken up again), the decorations, the
 * signed cookie, the error handler, the health route, the session scope and the token scope, with the registrars received.
 */
export async function monterApp(parties: PartiesApp = {}) {
  poserModules(parties.modules ?? []);
  verifierRegistre();
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
    // An origin key may hold 200 characters (B-47), up to 12 bytes each once percent-encoded; the
    // default (100) would answer 414 before the service could validate the key.
    routerOptions: { maxParamLength: 2400 },
  });

  // The only connection to the SQLite file; migrations are applied at startup (AD-14).
  const db = openDb(dbPath);
  const aConvertir = comptesDuPivot(db);
  migrate(db);
  // Lines the last run left `attente` / `en_cours` are `interrompu`: nothing starts by itself (AD-battlemap-generation-7).
  interrompreLotsEnCours(db);
  brancherExecuteur();
  if (aConvertir) app.log.info(aConvertir, 'Migration 0017: campaigns and scenarios converted to adventure sheets.');
  // Uploads cut short by a restart leave files in tmp/ (AD-65); in memory (tests) the dir is shared, leave it.
  if (dbPath !== ':memory:') await viderTmp();
  // Same for the derived illustration cache: a render cut short leaves `*.tmp` (AD-carte-2).
  if (dbPath !== ':memory:') await viderTemporaires(cacheAstresDir);
  if (dbPath === ':memory:' && env.NODE_ENV !== 'test') {
    app.log.warn('No /data volume: the database lives in memory and is lost at shutdown.');
  }
  app.decorate('db', db);
  // The clock of the token guard and the batches; tests move it (token expiry).
  app.decorate('horloge', () => new Date());
  // Sounds whose measure never ended (a restart, a failed probe) are queued once more (AD-sons-mesures-1).
  void reprendreMesures(db);
  app.decorate('assistantDeps', {});
  app.decorate('configAssistant', () => app.assistantDeps.config ?? env);
  app.decorate('connexionClaude', new ConnexionClaude({ config: () => app.configAssistant() }));
  app.decorate('connexionCodex', new ConnexionCodex({ config: () => app.configAssistant() }));
  app.addHook('onClose', async () => {
    await app.connexionClaude.fermer();
    await app.connexionCodex.fermer();
    db.close();
  });

  // Signed cookies: the session (AD-56) and the OIDC transaction (state + PKCE).
  // The secret persists in <data dir>/session.key so sessions survive a restart.
  await app.register(cookie, {
    secret: chargerCleSession(env.SESSION_SECRET, dbPath),
  });

  await registerHealthRoutes(app);
  await registerImportRoutes(app, parties.api ?? []);
  // AD-portes-2: the administrator's routes under `/api/v1/instance`, in the scope the administrator-token guard already covers.
  for (const enregistrer of parties.instance ?? []) app.routesInstance((scope) => enregistrer(scope, app));
  for (const enregistrer of parties.ouvertes ?? []) await enregistrer(app);

  // The history keeps 30 days of values and 90 of lines (B-93), a left login or mail stays reserved 30 days
  // (AD-connexion-10): purged at mount, then every 24 hours.
  const purger = () => {
    purgerHistorique(db, app.horloge());
    purgerClesConnexion(db, app.horloge());
  };
  purger();
  const minuterie = setInterval(purger, 24 * 60 * 60 * 1000);
  minuterie.unref();
  app.addHook('onClose', async () => clearInterval(minuterie));
  await registerSessionRoutes(app, parties.gardees ?? []);

  return app;
}
