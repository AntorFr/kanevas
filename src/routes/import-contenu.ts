import { assurerRelations, modifierRelationImport, retirerRelationImport } from '../services/import-relations.js';
import { ecrireSectionImport, retirerSectionImport } from '../services/import-sections.js';
import { LIMITE_RELATIONS } from '../services/relations.js';
import { LONGUEUR_ALIAS, LONGUEUR_ETIQUETTE, MAX_ALIAS, MAX_ETIQUETTES } from '../services/etiquettes.js';
import { MAX_CONTENU_SECTION } from '../services/sections.js';
import { ErreurService, introuvable } from '../services/erreurs.js';
import { optionsListe } from './import-systemes.js';
import { cloreLot, lireLot, MAX_RAPPORT, ouvrirLot } from '../services/lots.js';
import { lireContexteImport } from '../services/import.js';
import { modifierEnTete } from '../services/import-entete.js';
import { assurerFiche, lotDeRequete, supprimerFicheImport } from '../services/import-fiches.js';
import { listerHistorique } from '../services/historique.js';
import { assurerFichier, supprimerFichierImport, listerFichiersApi, MAX_FICHIERS_JOINTS, ouvrirFichierParReference } from '../services/fichiers.js';
import { lireFicheApi, listerFichesApi } from '../services/lecture-api.js';
import { estId } from '../services/cles-forme.js';
import { listerCartesApi } from '../services/cartes.js';
import { exporterUnivers, type LigneExport, type OptionsExport } from '../services/export.js';
import { Readable } from 'node:stream';
import { assurerCarte } from '../services/import-cartes.js';
import { dispositionAttachement } from './fichiers.js';
import { STATUT_AVENTURE, TYPES_FICHE, typeActif } from '../services/types-fiche.js';
import type { FastifyInstance } from 'fastify';
import { entier, jetonDe, PREFIXES } from './import.js';

/** The content routes of a universe by token (AD-103/104): one registration, two prefixes (`/api/v1` and its alias). */
export async function enregistrerImportContenu(scope: FastifyInstance, app: FastifyInstance): Promise<void> {
  // One registration, two prefixes: the alias keeps the existing import script running.
  for (const prefixe of PREFIXES) {
    const base = `${prefixe}/univers/:id`;

    scope.get(`${base}`, { config: { portee: 'contenu' } }, async (request) => {
      const ctx = lireContexteImport(app.db, jetonDe(request));
      return {
        univers: ctx.univers,
        compte: ctx.compte,
        // The product list with its activation (AD-102): no universe or system decision means active (origin `defaut`).
        types: TYPES_FICHE.map((type) => ({
          type,
          active: typeActif(app.db, ctx.univers.id, type),
        })),
        statuts: STATUT_AVENTURE.options,
        limites: {
          relationsParSection: LIMITE_RELATIONS,
          contenuSection: MAX_CONTENU_SECTION,
          entreesRapport: MAX_RAPPORT,
          aliasParFiche: MAX_ALIAS,
          longueurAlias: LONGUEUR_ALIAS,
          etiquettesParFiche: MAX_ETIQUETTES,
          longueurEtiquette: LONGUEUR_ETIQUETTE,
          fichiersJointsParSection: MAX_FICHIERS_JOINTS,
        },
      };
    });

    // The history of the universe (B-96, B-102, AD-149): the screen's service, for a token of a GM.
    scope.get(`${base}/historique`, { config: { portee: 'contenu' } }, async (request) => {
      const q = request.query as Record<string, unknown>;
      const f: Record<string, string> = {};
      for (const nom of ['fiche', 'compte', 'jeton', 'action', 'depuis', 'apres']) {
        const v = q[nom];
        if (v === undefined) continue;
        if (typeof v !== 'string' || v === '') throw new ErreurService('invalide', 'Requête invalide.');
        f[nom] = v;
      }
      const j = jetonDe(request);
      return listerHistorique(app.db, { compteId: j.compteId }, j.universId, f, app.horloge());
    });

    scope.post(`${base}/lots`, { config: { portee: 'ouverture' } }, async (request, reply) => {
      const { outil } = request.query as { outil?: string };
      const { lot, repris } = ouvrirLot(app.db, jetonDe(request), app.horloge(), outil ?? null);
      return reply.code(repris ? 200 : 201).send(lot);
    });

    scope.get(`${base}/lots/:lid`, { config: { portee: 'lot' } }, async (request) => {
      const { lid } = request.params as { lid: string };
      return lireLot(app.db, jetonDe(request), entier(lid), app.horloge());
    });

    scope.put(`${base}/fiches/:cle`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle } = request.params as { cle: string };
      const { lot } = request.query as { lot?: unknown };
      return assurerFiche(app.db, jetonDe(request), lotDeRequete(lot), cle, request.body, app.horloge(), request.headers);
    });

    // Targeted write of the header (B-82, AD-ecriture-1): only the fields sent move; a former key reaches the sheet (AD-146).
    scope.patch(`${base}/fiches/:cle`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle } = request.params as { cle: string };
      const { lot } = request.query as { lot?: unknown };
      return modifierEnTete(app.db, jetonDe(request), lotDeRequete(lot), cle, request.body, request.headers, app.horloge());
    });

    // Targeted write of one section (B-83, AD-ecriture-1): the key is read on the addressed sheet only.
    scope.put(`${base}/fiches/:cle/sections/:scle`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle, scle } = request.params as { cle: string; scle: string };
      const { lot } = request.query as { lot?: unknown };
      return ecrireSectionImport(app.db, jetonDe(request), lotDeRequete(lot), cle, scle, request.body, request.headers, app.horloge());
    });

    scope.delete(`${base}/fiches/:cle/sections/:scle`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const { cle, scle } = request.params as { cle: string; scle: string };
      const { lot } = request.query as { lot?: unknown };
      retirerSectionImport(app.db, jetonDe(request), lotDeRequete(lot), cle, scle, request.headers, app.horloge());
      return reply.code(204).send();
    });

    // One relation (B-84): nature and qualifier; both guards of AD-64 hold.
    scope.patch(`${base}/relations/:rid`, { config: { portee: 'contenu' } }, async (request) => {
      const { rid } = request.params as { rid: string };
      const { lot } = request.query as { lot?: unknown };
      return modifierRelationImport(app.db, jetonDe(request), lotDeRequete(lot), rid, request.body, request.headers, app.horloge());
    });

    scope.delete(`${base}/relations/:rid`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const { rid } = request.params as { rid: string };
      const { lot } = request.query as { lot?: unknown };
      retirerRelationImport(app.db, jetonDe(request), lotDeRequete(lot), rid, request.headers, app.horloge());
      return reply.code(204).send();
    });

    scope.post(`${base}/fiches/:cle/relations`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle } = request.params as { cle: string };
      const { lot } = request.query as { lot?: unknown };
      return assurerRelations(app.db, jetonDe(request), lotDeRequete(lot), cle, request.body, app.horloge());
    });

    // Reads of the sheets (B-80, B-81, AD-149): the account's rights; unreadable, unknown or foreign is one 404.
    scope.get(`${base}/fiches`, { config: { portee: 'contenu' } }, async (request) => {
      const j = jetonDe(request);
      const options = optionsListe(request.query as Record<string, unknown>);
      return listerFichesApi(app.db, { compteId: j.compteId }, j.universId, options);
    });

    // Static `id/` wins over `:cle`: only this route reads by id.
    scope.get(`${base}/fiches/id/:fid`, { config: { portee: 'contenu' } }, async (request) => {
      const j = jetonDe(request);
      const { fid } = request.params as { fid: string };
      if (!estId(fid)) throw introuvable();
      return lireFicheApi(app.db, { compteId: j.compteId }, j.universId, fid);
    });

    // A key or a former key; digits only is never a key, so an id is never read here.
    scope.get(`${base}/fiches/:cle`, { config: { portee: 'contenu' } }, async (request) => {
      const j = jetonDe(request);
      const { cle } = request.params as { cle: string };
      if (estId(cle)) throw introuvable();
      return lireFicheApi(app.db, { compteId: j.compteId }, j.universId, cle);
    });

    // Reads of the library and of the maps (B-90, AD-149): the account's rights, a closed object is a 404.
    scope.get(`${base}/fichiers`, { config: { portee: 'contenu' } }, async (request) => {
      const j = jetonDe(request);
      return listerFichiersApi(app.db, { compteId: j.compteId }, j.universId, (request.query as { apres?: unknown }).apres);
    });

    scope.get(`${base}/fichiers/:cle/contenu`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const j = jetonDe(request);
      const { cle } = request.params as { cle: string };
      const f = await ouvrirFichierParReference(app.db, { compteId: j.compteId }, j.universId, cle);
      reply
        .header('X-Content-Type-Options', 'nosniff')
        .header('Content-Security-Policy', "default-src 'none'; sandbox")
        .header('Cache-Control', 'private, no-store')
        .header('Content-Length', f.taille);
      if (f.type.startsWith('image/')) return reply.type(f.type).header('Content-Disposition', 'inline').send(f.flux);
      return reply
        .type('application/octet-stream')
        .header('Content-Disposition', dispositionAttachement(f.nom))
        .send(f.flux);
    });

    // The whole universe in one call (B-92, AD-149): NDJSON, one line per object, streamed with back-pressure.
    // The first line is pulled before any byte goes out, so a refusal (`depuis`) is still a JSON error.
    scope.get(`${base}/export`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const j = jetonDe(request);
      const q = request.query as { depuis?: unknown; empreintes?: unknown };
      const options: OptionsExport = {};
      if (q.depuis !== undefined) {
        if (typeof q.depuis !== 'string') throw new ErreurService('invalide', '« depuis » doit être une date ISO 8601.', undefined, 'depuis');
        options.depuis = q.depuis;
      }
      if (q.empreintes === '1') options.empreintes = true;
      const lignes = exporterUnivers(app.db, { compteId: j.compteId }, j.universId, options);
      let premiere: IteratorResult<LigneExport, void>;
      try {
        premiere = await lignes.next();
      } catch (e) {
        await lignes.return();
        throw e;
      }
      const corps = Readable.from(
        (async function* () {
          if (premiere.done) return;
          yield `${JSON.stringify(premiere.value)}\n`;
          for await (const ligne of lignes) yield `${JSON.stringify(ligne)}\n`;
        })(),
        { objectMode: false },
      );
      // The client leaving or the response ending closes the generator (and its read connection).
      reply.raw.on('close', () => corps.destroy());
      return reply
        .header('Cache-Control', 'private, no-store')
        .type('application/x-ndjson; charset=utf-8')
        .send(corps);
    });

    scope.get(`${base}/cartes`, { config: { portee: 'contenu' } }, async (request) => {
      const j = jetonDe(request);
      return listerCartesApi(app.db, j.compteId, j.universId, (request.query as { apres?: unknown }).apres);
    });

    // The script sends its fields (`titre`, `visible`, `fiche`, `texte`) before the streamed `fond` part (B-87).
    scope.put(`${base}/cartes/:cle`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle } = request.params as { cle: string };
      const lot = lotDeRequete((request.query as { lot?: unknown }).lot);
      const champs: Record<string, unknown> = {};
      let flux: AsyncIterable<Buffer> | null = null;
      let suite: (() => Promise<void>) | null = null;
      if (request.isMultipart()) {
        const parties = request.parts();
        const it = parties[Symbol.asyncIterator]();
        for (;;) {
          const { value, done } = await it.next();
          if (done) break;
          if (value.type === 'field') { champs[value.fieldname] = value.value; continue; }
          if (value.fieldname !== 'fond') { value.file.resume(); continue; }
          const fichier = value.file;
          flux = (async function* () {
            for await (const morceau of fichier) yield morceau as Buffer;
            if (fichier.truncated) throw new ErreurService('invalide', 'Envoi interrompu.', undefined, 'fond');
          })();
          suite = async () => { for await (const _ of parties) { /* drain */ } };
          break;
        }
      }
      const resultat = await assurerCarte(app.db, jetonDe(request), lot, cle, { ...champs, titre: champs.titre, flux },
        app.horloge(), undefined, request.headers);
      if (suite) await suite();
      return resultat;
    });

    // The script sends `nom` and optional `visibilite` before the streamed `fichier` part.
    scope.put(`${base}/fichiers/:cle`, { config: { portee: 'contenu' } }, async (request) => {
      const { cle } = request.params as { cle: string };
      const lot = lotDeRequete((request.query as { lot?: unknown }).lot);
      const part = request.isMultipart() ? await request.file() : undefined;
      const champ = (nom: string): unknown => {
        const field = part?.fields[nom];
        return field && !Array.isArray(field) && field.type === 'field' ? field.value : undefined;
      };
      async function* flux() {
        for await (const morceau of part!.file) yield morceau as Buffer;
        if (part!.file.truncated) {
          throw new ErreurService('invalide', 'Envoi interrompu.', undefined, 'fichier');
        }
      }
      return assurerFichier(app.db, jetonDe(request), lot, cle, {
        nom: champ('nom'),
        visibilite: champ('visibilite'),
        flux: part?.fieldname === 'fichier' ? flux() : null,
      }, app.horloge(), undefined, request.headers);
    });

    scope.delete(`${base}/fichiers/:cle`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const { cle } = request.params as { cle: string };
      const { lot } = request.query as { lot?: unknown };
      supprimerFichierImport(app.db, jetonDe(request), lotDeRequete(lot), cle, app.horloge());
      return reply.code(204).send();
    });

    scope.delete(`${base}/fiches/:cle`, { config: { portee: 'contenu' } }, async (request, reply) => {
      const { cle } = request.params as { cle: string };
      const { lot } = request.query as { lot?: unknown };
      supprimerFicheImport(app.db, jetonDe(request), lotDeRequete(lot), cle, app.horloge());
      return reply.code(204).send();
    });

    scope.post(`${base}/lots/:lid/clore`, { config: { portee: 'lot' } }, async (request) => {
      const { lid } = request.params as { lid: string };
      return cloreLot(app.db, jetonDe(request), entier(lid), app.horloge());
    });
  }
}
