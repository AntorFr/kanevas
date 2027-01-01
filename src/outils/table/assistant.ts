import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import type { Db } from '../../db/db.js';
import type { Evenement, Outil, Resultat } from '../../services/assistant/types.js';
import { vueMJ } from '../../services/droits.js';
import { ErreurService, introuvable } from '../../services/erreurs.js';
import { chargerFiche } from '../../services/fiches.js';
import { listerArtefacts, retirerArtefact } from '../../services/table/artefacts.js';
import { listerMembres } from '../../services/membres.js';
import { ficheScenario, genresConnus, lireElements, poserElements, retirerElement, type PorteurElements } from '../../services/table/elements.js';
import { signaler } from '../../services/table/flux.js';
import { contributionsActives, seanceAEcrire } from '../../services/table/gardes.js';
import { moteurDesOutils } from '../../services/table/jouer.js';
import { lireJournalMj, listerAnnexes, reglerAnnexe } from '../../services/table/journal.js';
import { moteurSeance } from '../../services/table/moteur.js';
import { lireManques } from '../../services/table/manques.js';
import { lirePreparation } from '../../services/table/preparation.js';
import { ecrireReport, lireReport } from '../../services/table/report.js';
import {
  confierParticipant, lireSeance, listerSeances, poserParticipants, poserScenarios, poserScenes, poserSeance, supprimerSeance,
} from '../../services/table/seances.js';
import type { Acteur } from '../../services/types.js';
import type { ContexteOutil } from '../declaration.js';
import { phrase } from './seance/dire.js';
import { moduleFil } from './seance/fil.js';
import type { ElementPaquet } from './seance/paquet.js';
import { schemaReportEcrire } from './seance/report.js';
import {
  schemaArtefactPoser, schemaElementPose, schemaJournalDemande, schemaParticipantsPoser, schemaScenariosPoser, schemaScenesPoser,
  schemaSeancePoser, sectionEnSeance, type schemaArtefactLu,
} from './seance/portes.js';

/**
 * The tools of the session for the in-app assistant and the MCP door (session model § 7.8): an agent PREPARES a session and
 * reads it back, it never leads one. No tool here sends a command of the play. One writes an entry: `seance_report_ecrire`, on a
 * CLOSED session only, gives back to the sheets what the GM chose.
 *
 * Thin over `src/services/table/`, the same functions as the screens and the token routes; no SQL here (AD-27). Account,
 * universe and role are closed over, never a parameter. Offered to a GM alone: for anyone else the preparation does not
 * exist. A refusal is `{ok:false, erreur, code, champ}` and carries no event; only a write that changed something does (AD-76).
 * A write that passed tells the open screens, as the routes do (`signaler`).
 */

// ───────────────────────────────────────────────────────────── the displays

/**
 * How an animated display is filed: the body of `PUT /artefacts/:cle`. The service of the displays is not written yet: it
 * plugs itself here, and `seance_artefact_poser` is offered from that moment only.
 */
export type DeposerArtefact = (
  db: Db, acteur: Acteur, universId: number, cle: string, corps: z.infer<typeof schemaArtefactPoser>,
) => z.infer<typeof schemaArtefactLu>;

let deposerArtefact: DeposerArtefact | null = null;

/** Plugs the service of the displays, or takes it away (`null`). */
export function brancherDepotArtefact(deposer: DeposerArtefact | null): void {
  deposerArtefact = deposer;
}

// ───────────────────────────────────────────────────────────── the frame of a tool

/** Lines of one page of the lists whose service has none (AD-mcp-3); the sessions and the journal keep their service's page. */
export const PAGE_OUTILS_SEANCE = 50;

const refus = (code: string, champ: string, erreur: string): ErreurService => new ErreurService('invalide', erreur, code, champ);

/** A refusal as the agent reads it: the interface's words, the code and the field it can act on. Anything else is a fault. */
function echec(e: unknown): Resultat {
  if (!(e instanceof ErreurService)) throw e;
  if (e.code === 'introuvable') return { ok: false, erreur: 'Introuvable.', code: 'introuvable' };
  return { ok: false, erreur: e.message, code: e.detail ?? e.code, ...(e.champ ? { champ: e.champ } : {}) };
}

function invalides(erreur: z.ZodError): Resultat {
  const i = erreur.issues[0] as { path: PropertyKey[]; keys?: string[] } | undefined;
  const champ = (i?.path.length ? i.path : i?.keys?.slice(0, 1) ?? []).map(String).join('.');
  return { ok: false, erreur: 'Paramètres invalides.', code: 'invalide', ...(champ ? { champ } : {}) };
}

function outil<S extends z.ZodObject>(nom: string, description: string, schema: S, run: (a: z.infer<S>) => Resultat): Outil {
  return {
    nom,
    description,
    schema,
    portes: ['assistant', 'mcp'],
    executer(args) {
      const p = schema.safeParse(args ?? {});
      if (!p.success) return invalides(p.error);
      try {
        return run(p.data as z.infer<S>);
      } catch (e) {
        return echec(e);
      }
    },
  };
}

const ecrit = (libelle: string, cible: Evenement['cible']): Evenement => ({ type: 'seance_ecrite', libelle, cible });

// ───────────────────────────────────────────────────────────── parameters

const seance = z.string().min(1).max(64);
const reference = z.string().min(1).max(200);
const version = z.int().min(1);
const curseur = z.string().min(1).max(200);
/** Who carries an element: exactly one of the two, checked when the tool runs. */
const PORTEUR = { seance: seance.optional(), scenario: reference.optional() };

function porteurDe(a: { seance?: string; scenario?: string }): PorteurElements {
  if (a.seance !== undefined && a.scenario === undefined) return { seance: a.seance };
  if (a.scenario !== undefined && a.seance === undefined) return { scenario: a.scenario };
  throw refus('invalide', 'seance', 'Donnez `seance` ou `scenario`, un seul des deux.');
}

/** The JSON Schema of the data of a genre; absent when the schema of a tool cannot be said in JSON Schema. */
function formeDe(schema: z.ZodType): Record<string, unknown> | undefined {
  try {
    return z.toJSONSchema(schema) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

/**
 * The engine a journal is read with: the rules of the active tools, for the sentences of their modules. Reading needs no
 * preparation, so the module of the thread is built over an empty one; nothing is played with it.
 */
const moteurDeLecture = () => moteurDesOutils({
  preparer: () => ({ fil: moduleFil({ elements: [], scenes: [] }), element: () => undefined }),
  phrase: (entree, noms, regles) => phrase(entree, noms, (nom) => {
    const module = regles.modules.get(nom);
    return module && ((dit, n) => module.dire(dit, n));
  }),
});

// ───────────────────────────────────────────────────────────── the tools

/** The tools of `table/seance` for one request; `outilsAssistant` of its declaration. */
export function outilsSeance(ctx: ContexteOutil): Outil[] {
  const { db, acteur, universId } = ctx;
  if (!vueMJ(ctx.role, acteur)) return [];

  const lectures: Outil[] = [
    outil(
      'seance_lister',
      'Liste les séances de jeu de l’univers, la dernière créée d’abord : clé, titre, série, statut (preparee, ouverte, close), `version`, bail (l’appareil qui l’a emportée), `image` (l’adresse de son image) et `arret` (la dernière scène jouée). Paginée : `curseur` pour la page suivante (`null` à la dernière).',
      z.strictObject({ curseur: curseur.optional() }),
      (a) => ({ ok: true, donnees: listerSeances(db, acteur, universId, a.curseur) }),
    ),
    outil(
      'seance_lire',
      'Lit une séance (`seance` : sa clé) telle qu’elle sera jouée : en-tête et `version`, scénarios, scènes (fiche, section, sons, fichiers), participants (genre et source, à redonner à seance_composer ; `confie` : le membre qui le tient), `membres` de l’univers, réserve (qui peut encore être ajouté) et nombre de manques. Avec `scene` (la clé d’une scène), cette scène seule et son texte rendu en HTML. La `section` d’une scène est celle que seance_composer attend ; `section_seance`, quand elle diffère, celle d’un élément posé sur la séance.',
      z.strictObject({ seance, scene: seance.optional() }),
      (a) => {
        const p = lirePreparation(db, acteur, universId, a.seance);
        const scenes = p.scenes.map((s) => {
          const enSeance = sectionEnSeance(p.scenarios, s);
          return {
            cle: s.cle, titre: s.titre, fiche: s.fiche, section: s.section, ...(enSeance === s.section ? {} : { section_seance: enSeance }),
            sons: s.sons.map(({ adresse: _adresse, ...son }) => son),
            fichiers: s.fichiers.map(({ cle, nom }) => ({ cle, nom })),
            html: s.html,
          };
        });
        if (a.scene !== undefined) {
          const scene = scenes.find((s) => s.cle === a.scene);
          if (!scene) throw introuvable();
          return { ok: true, donnees: { seance: p.seance, scene } };
        }
        const membres = listerMembres(db, acteur.compteId, universId);
        return {
          ok: true,
          donnees: {
            seance: p.seance,
            scenarios: p.scenarios,
            scenes: scenes.map(({ html: _html, ...s }) => s),
            participants: p.participants.map(({ cle, genre, source, nom, confie }) => ({ cle, genre, source, nom, confie: membres.find((m) => m.compteId === confie)?.username ?? null })),
            membres: membres.map(({ username, role }) => ({ membre: username, role })),
            reserve: p.reserve.map(({ genre, source, nom }) => ({ genre, source, nom })),
            manques: p.manques.length,
          },
        };
      },
    ),
    outil(
      'seance_elements_lire',
      'Lit les éléments de préparation d’un scénario (`scenario` : la clé de sa fiche) ou ceux qui sont propres à une séance (`seance`), un seul des deux, avec leur `version`. `genres` liste les genres connus ; avec `genre`, seuls les éléments de ce genre sont rendus et `genres` donne le schéma JSON de ses `donnees` : lisez-le avant d’écrire un élément. Paginé : `curseur`.',
      z.strictObject({ ...PORTEUR, genre: z.string().min(1).max(64).optional(), curseur: curseur.optional() }),
      (a) => {
        const { elements } = lireElements(db, acteur, universId, porteurDe(a));
        const connus = [...genresConnus(contributionsActives(db, universId)).values()];
        const voulu = a.genre === undefined ? undefined : connus.find((g) => g.genre === a.genre);
        if (a.genre !== undefined && !voulu) throw refus('genre_inconnu', 'genre', `Le genre « ${a.genre} » est inconnu dans cet univers.`);
        const retenus = voulu ? elements.filter((e) => e.genre === voulu.genre) : elements;
        const debut = a.curseur === undefined ? 0 : retenus.findIndex((e) => e.cle === a.curseur) + 1;
        if (a.curseur !== undefined && debut === 0) throw refus('curseur_invalide', 'curseur', 'Le curseur est invalide.');
        const page = retenus.slice(debut, debut + PAGE_OUTILS_SEANCE);
        return {
          ok: true,
          donnees: {
            elements: page,
            genres: (voulu ? [voulu] : connus).map((g) => ({
              genre: g.genre, libelle: g.libelle, forme: g.forme, ...(voulu ? { schema: formeDe(g.schema) } : {}),
            })),
            curseur: debut + PAGE_OUTILS_SEANCE < retenus.length ? page.at(-1)!.cle : null,
          },
        };
      },
    ),
    outil(
      'seance_manques',
      'Dit ce qui empêcherait de jouer une séance (`seance`) : son, image, fiche, jet, action, profil, participant ou section introuvable, avec où c’est cité. Liste vide : la séance est prête. Paginée : `curseur`.',
      z.strictObject({ seance, curseur: z.string().regex(/^[0-9]{1,6}$/).optional() }),
      (a) => {
        const { manques } = lireManques(db, acteur, universId, a.seance);
        const debut = Number(a.curseur ?? 0);
        const fin = debut + PAGE_OUTILS_SEANCE;
        return { ok: true, donnees: { manques: manques.slice(debut, fin), curseur: fin < manques.length ? String(fin) : null } };
      },
    ),
    outil(
      'seance_journal_lire',
      'Lit le journal d’une séance (`seance`), du début vers la fin, pour en faire le compte rendu : chaque ligne donne sa `phrase`, les noms cités, l’entrée, et si elle compte (sinon pourquoi : annulée, remplacée, remise à zéro). Filtres : `soiree` (numéro), `scene`, `episode`, `sorte`. La première page sans `journal` liste dans `journaux` les branches et orphelins remontés d’un appareil ; `journal` (leur `id`) lit l’un d’eux. Paginé : `curseur`.',
      z.strictObject({
        seance,
        curseur: z.string().regex(/^[0-9]{1,15}$/).optional(),
        soiree: z.int().min(1).max(999999).optional(),
        scene: schemaJournalDemande.shape.scene,
        episode: schemaJournalDemande.shape.episode,
        sorte: schemaJournalDemande.shape.sorte,
        journal: z.int().min(1).optional(),
      }),
      (a) => {
        const moteur = moteurDeLecture();
        const { seance: cle, curseur: apres, soiree, journal, ...filtres } = a;
        const page = lireJournalMj(db, moteur, acteur, universId, cle, {
          ...filtres,
          ...(apres === undefined ? {} : { apres }),
          ...(soiree === undefined ? {} : { soiree: String(soiree) }),
          ...(journal === undefined ? {} : { journal: String(journal) }),
        });
        const annexes = journal === undefined && apres === undefined ? listerAnnexes(db, moteur, acteur, universId, cle) : {};
        return { ok: true, donnees: { ...page, ...annexes } };
      },
    ),
    outil(
      'seance_artefacts_lister',
      'Liste les affichages animés de l’univers : clé, `fichier` (la clé de son archive dans la médiathèque), `manifeste` (ce qu’il attend et ses gestes), nombre de fichiers de l’archive et `version`. Paginée : `curseur`.',
      z.strictObject({ curseur: curseur.optional() }),
      (a) => {
        const { artefacts } = listerArtefacts(db, acteur, universId);
        const debut = a.curseur === undefined ? 0 : artefacts.findIndex((x) => x.cle === a.curseur) + 1;
        if (a.curseur !== undefined && debut === 0) throw refus('curseur_invalide', 'curseur', 'Le curseur est invalide.');
        const page = artefacts.slice(debut, debut + PAGE_OUTILS_SEANCE);
        return {
          ok: true,
          donnees: {
            artefacts: page.map(({ contenu, ...x }) => ({ ...x, fichiers: contenu.length })),
            curseur: debut + PAGE_OUTILS_SEANCE < artefacts.length ? page.at(-1)!.cle : null,
          },
        };
      },
    ),
    outil(
      'seance_report_lire',
      'Lit ce qu’une séance (`seance`) propose de rendre aux fiches durables, participant par participant : `lignes`, chacune avec ce que vaut la fiche, ce que vaut la séance et une `proposition` (`conflit` : les deux ont changé) ou une action (`durable`), et l’`empreinte` à redonner à seance_report_ecrire. `illisible` dit pourquoi une fiche ne se compare pas ; `emportee` nomme l’appareil qui tient la séance : rien n’est alors proposé. `participant` : lui seul. N’écrit rien. Paginé : `curseur`.',
      z.strictObject({ seance, participant: schemaReportEcrire.shape.participant.optional(), curseur: curseur.optional() }),
      (a) => {
        const { statut, emportee, participants } = lireReport(db, acteur, universId, a.seance);
        const retenus = a.participant === undefined ? participants : participants.filter((p) => p.cle === a.participant);
        if (a.participant !== undefined && emportee === null && retenus.length === 0) throw introuvable();
        const debut = a.curseur === undefined ? 0 : retenus.findIndex((p) => p.cle === a.curseur) + 1;
        if (a.curseur !== undefined && debut === 0) throw refus('curseur_invalide', 'curseur', 'Le curseur est invalide.');
        const page = retenus.slice(debut, debut + PAGE_OUTILS_SEANCE);
        return { ok: true, donnees: { statut, emportee, participants: page, curseur: debut + PAGE_OUTILS_SEANCE < retenus.length ? page.at(-1)!.cle : null } };
      },
    ),
  ];
  // The MCP door lists a write tool only for a token that writes (AD-mcp-2).
  if (ctx.porte === 'mcp' && ctx.niveau !== 'ecriture') return lectures;

  const titreDe = (cle: string): string => lireSeance(db, acteur, universId, cle).titre;
  /** What an element write names, and where its event leads. */
  const lieuDe = (porteur: PorteurElements): { mot: string; cible: Evenement['cible'] } => {
    if ('seance' in porteur) return { mot: `séance « ${titreDe(porteur.seance)} »`, cible: { type: 'seance', cle: porteur.seance } };
    const fiche = ficheScenario(db, universId, porteur.scenario);
    return { mot: `scénario « ${chargerFiche(db, universId, fiche.id).titre} »`, cible: { type: 'fiche', ficheId: fiche.id } };
  };
  const elementLu = (porteur: PorteurElements, cle: string): ElementPaquet | undefined =>
    lireElements(db, acteur, universId, porteur).elements.find((e) => e.cle === cle);

  const ecritures: Outil[] = [
    outil(
      'seance_poser',
      'Crée une séance ou change son en-tête. `seance` : sa clé (minuscules, chiffres, tirets), choisie à la création. Sans `version_lue` elle est créée ; avec la `version` lue par seance_lire elle est modifiée. `titre` toujours ; `serie` ; `ouverture` : qui la voit parmi les joueurs (personne par défaut, participants, membres).',
      z.strictObject({ seance, ...schemaSeancePoser.shape }),
      (a) => {
        const { seance: cle, ...corps } = a;
        const lue = poserSeance(db, acteur, universId, cle, corps);
        const inchangee = lue.version === corps.version_lue;
        const verbe = corps.version_lue === undefined ? 'créée' : 'modifiée';
        return { ok: true, donnees: { seance: lue, inchangee }, ...(inchangee ? {} : { evenement: ecrit(`Séance « ${lue.titre} » ${verbe}`, { type: 'seance', cle }) }) };
      },
    ),
    outil(
      'seance_composer',
      'Compose une séance : `scenarios` (le premier est le principal, sans `prefixe` ; chaque autre en a un), `scenes` (dans l’ordre ; `fiche` et `section` d’un scénario de la séance, ou aucune des deux), `participants` (avant l’ouverture ; `genre` et `source`, pris dans la réserve de seance_lire). Chaque liste donnée REMPLACE la liste entière ; une liste absente reste. Elles s’appliquent dans cet ordre, ensemble ou pas du tout : pour retirer un scénario, retirez d’abord ses scènes par un premier appel. `version_lue` : la `version` de la séance lue.',
      z.strictObject({
        seance,
        version_lue: version,
        scenarios: schemaScenariosPoser.shape.scenarios.optional(),
        scenes: schemaScenesPoser.shape.scenes.optional(),
        participants: schemaParticipantsPoser.shape.participants.optional(),
      }),
      (a) => {
        const { seance: cle, version_lue, scenarios, scenes, participants } = a;
        if (!scenarios && !scenes && !participants) throw refus('invalide', 'scenes', 'Donnez `scenarios`, `scenes` ou `participants`.');
        const lue = db.transaction(() => {
          let v = version_lue;
          if (scenarios) v = poserScenarios(db, acteur, universId, cle, { version_lue: v, scenarios }).version;
          if (scenes) v = poserScenes(db, acteur, universId, cle, { version_lue: v, scenes }).version;
          if (participants) poserParticipants(db, acteur, universId, cle, { version_lue: v, participants });
          return lireSeance(db, acteur, universId, cle);
        })();
        const inchangee = lue.version === version_lue;
        return { ok: true, donnees: { seance: lue, inchangee }, ...(inchangee ? {} : { evenement: ecrit(`Séance « ${lue.titre} » composée`, { type: 'seance', cle }) }) };
      },
    ),
    outil(
      'seance_element_poser',
      'Crée ou remplace UN élément de préparation, sur un scénario (`scenario`, rejouable d’une séance à l’autre) ou sur une séance (`seance`), un seul des deux. `element` : sa clé (minuscules, chiffres, tirets) ; `genre` et `donnees` : voir seance_elements_lire avec `genre`. `section` : la section qui le porte, comme seance_lire la dit (`section` sur un scénario, `section_seance` sur une séance quand elle diffère ; absente, l’élément n’a plus de scène) ; `position` : son rang (absent, il le garde) ; `forme` : celle du genre par défaut. Modifier un élément existant demande sa `version_lue`. Rien d’autre n’est touché.',
      z.strictObject({
        ...PORTEUR,
        element: schemaElementPose.shape.cle,
        genre: schemaElementPose.shape.genre,
        donnees: schemaElementPose.shape.donnees,
        section: schemaElementPose.shape.section,
        position: schemaElementPose.shape.position,
        forme: schemaElementPose.shape.forme.optional(),
        version_lue: schemaElementPose.shape.version_lue,
      }),
      (a) => {
        const { seance: s, scenario, element: cle, forme, ...pose } = a;
        const porteur = porteurDe({ seance: s, scenario });
        const lu = db.transaction(() => {
          const actuelle = forme ?? genresConnus(contributionsActives(db, universId)).get(pose.genre)?.forme ?? 1;
          const rapport = poserElements(db, acteur, universId, porteur, { elements: [{ ...pose, cle, forme: actuelle }] });
          const perime = rapport.refus[0];
          if (perime) throw refus(perime.code, perime.champ ?? 'version_lue', perime.message);
          // Thrown inside the transaction: the replacement of an element nobody read is taken back.
          if (rapport.mises_a_jour > 0 && pose.version_lue === undefined) {
            throw refus('version_requise', 'version_lue', `L’élément « ${cle} » existe déjà : lisez-le et donnez sa \`version_lue\`.`);
          }
          return { element: elementLu(porteur, cle)!, inchangee: rapport.inchangees > 0 };
        })();
        if (lu.inchangee) return { ok: true, donnees: lu };
        const lieu = lieuDe(porteur);
        return { ok: true, donnees: lu, evenement: ecrit(`Élément « ${cle} » écrit (${lieu.mot})`, lieu.cible) };
      },
    ),
    outil(
      'seance_element_retirer',
      'Retire un élément de préparation d’un scénario (`scenario`) ou d’une séance (`seance`), un seul des deux. `element` : sa clé ; `version_lue` : sa `version` lue. Un élément qui a déjà servi en séance ne se retire plus.',
      z.strictObject({ ...PORTEUR, element: schemaElementPose.shape.cle, version_lue: version }),
      (a) => {
        const porteur = porteurDe(a);
        db.transaction(() => {
          const l = elementLu(porteur, a.element);
          if (!l) throw introuvable();
          if (l.version !== a.version_lue) throw refus('element_perime', 'version_lue', `« ${a.element} » a changé depuis que vous l’avez lu.`);
          retirerElement(db, acteur, universId, porteur, a.element);
        })();
        const lieu = lieuDe(porteur);
        return { ok: true, donnees: { retire: a.element }, evenement: ecrit(`Élément « ${a.element} » retiré (${lieu.mot})`, lieu.cible) };
      },
    ),
    outil(
      'seance_confier',
      'Confie un participant d’une séance à un membre de l’univers, qui le tiendra pour cette séance, ou le reprend. `seance` : la séance ; `participant` : sa clé ; `membre` : son identifiant, lu dans `membres` de seance_lire, ou `null` pour ne le confier à personne.',
      z.strictObject({ seance, participant: schemaReportEcrire.shape.participant, membre: z.string().min(1).max(200).nullable() }),
      (a) => {
        const { inchangee, nom } = db.transaction(() => {
          const membre = a.membre === null ? undefined : listerMembres(db, acteur.compteId, universId).find((m) => m.username === a.membre);
          if (a.membre !== null && !membre) throw refus('membre_inconnu', 'membre', 'Ce membre n’est pas dans l’univers.');
          const p = lirePreparation(db, acteur, universId, a.seance).participants.find((x) => x.cle === a.participant);
          if (!p) throw introuvable();
          const compteId = membre?.compteId ?? null;
          if (p.confie !== compteId) confierParticipant(db, acteur, universId, a.seance, a.participant, { compteId });
          return { inchangee: p.confie === compteId, nom: p.nom };
        })();
        const dit = a.membre === null ? 'n’est plus confié' : `confié à ${a.membre}`;
        return {
          ok: true, donnees: { participant: a.participant, confie: a.membre, inchangee },
          ...(inchangee ? {} : { evenement: ecrit(`« ${nom} » ${dit} (séance « ${titreDe(a.seance)} »)`, { type: 'seance', cle: a.seance }) }),
        };
      },
    ),
    outil(
      'seance_report_ecrire',
      'Écrit sur la fiche d’UN participant ce que le MJ a choisi de rendre d’une séance CLOSE ; refusé (`seance_non_close`) tant qu’elle ne l’est pas. Montrez-lui d’abord seance_report_lire et n’envoyez que les lignes qu’il a nommées, jamais toutes d’office, surtout celles marquées `attend` ; une ligne non envoyée reste proposée. `empreinte` : celle lue pour ce participant. `choix` : pour un champ `{v:1, sorte:"champ", chemin, choix}` (`seance` : la fiche prend la valeur de la séance ; `fiche` : elle garde la sienne ; `difference` : le changement s’ajoute à la sienne, si la ligne en donne une) ; pour une action `{v:1, sorte:"durable", entree, n, statut}` (`fait`, `ecarte`, `defait`). Rend ce qu’il reste à reporter.',
      z.strictObject({ seance, participant: schemaReportEcrire.shape.participant, empreinte: schemaReportEcrire.shape.empreinte, choix: schemaReportEcrire.shape.choix }),
      (a) => {
        const { seance: cle, ...corps } = a;
        // The entry says « jeton »: an agent has no door of its own in the journal, it plays nothing (`PORTES_ACTEUR`).
        ecrireReport(db, moteurSeance, acteur, universId, cle, { ...corps, geste: randomUUID() }, { porte: 'jeton' });
        const reste = lireReport(db, acteur, universId, cle).participants.find((p) => p.cle === a.participant)!;
        return { ok: true, donnees: { reste }, evenement: ecrit(`Report de « ${reste.nom} » écrit (séance « ${titreDe(cle)} »)`, { type: 'seance', cle }) };
      },
    ),
    outil(
      'seance_supprimer',
      'Supprime une séance (`seance`) avec sa composition, ses propres éléments et TOUT ce qui y a été joué : rien ne la ramène, demandez l’accord du MJ avant. Ses scénarios et leurs éléments restent. `version_lue` : sa `version` lue par seance_lire. Refusée tant qu’un appareil l’a emportée ou qu’une branche n’est pas réglée (seance_branche_regler).',
      z.strictObject({ seance, version_lue: version }),
      (a) => {
        const titre = db.transaction(() => {
          const l = seanceAEcrire(db, acteur, universId, a.seance, a.version_lue);
          supprimerSeance(db, acteur, universId, a.seance);
          return l.titre;
        })();
        return { ok: true, donnees: { supprimee: a.seance }, evenement: ecrit(`Séance « ${titre} » supprimée`, { type: 'seance' }) };
      },
    ),
    outil(
      'seance_branche_regler',
      'Marque réglée une partie jouée à part (branche ou orphelin remonté d’un appareil), une fois son contenu repris où il faut, ou enlève cette marque (`regle` : false). `seance` : la séance ; `journal` : son `id`, donné par `journaux` de seance_journal_lire. La partie elle-même n’est pas ajoutée à la séance et reste lisible.',
      z.strictObject({ seance, journal: z.int().min(1), regle: z.boolean() }),
      (a) => {
        const moteur = moteurDeLecture();
        const { avant, journal } = db.transaction(() => ({
          avant: listerAnnexes(db, moteur, acteur, universId, a.seance).journaux.find((j) => j.id === a.journal)?.regle_le ?? null,
          journal: reglerAnnexe(db, moteur, acteur, universId, a.seance, a.journal, a.regle),
        }))();
        const inchangee = (avant !== null) === a.regle;
        const dit = a.regle ? 'réglée' : 'à régler de nouveau';
        return {
          ok: true, donnees: { journal, inchangee },
          ...(inchangee ? {} : { evenement: ecrit(`Partie jouée à part ${dit} (séance « ${titreDe(a.seance)} »)`, { type: 'seance', cle: a.seance }) }),
        };
      },
    ),
    outil(
      'seance_artefact_retirer',
      'Retire un affichage animé de l’univers. `artefact` : sa clé ; `version_lue` : sa `version` lue par seance_artefacts_lister. Son archive reste dans la médiathèque ; un élément qui le cite encore apparaît dans seance_manques.',
      z.strictObject({ artefact: seance, version_lue: version }),
      (a) => {
        db.transaction(() => {
          const l = listerArtefacts(db, acteur, universId).artefacts.find((x) => x.cle === a.artefact);
          if (!l) throw introuvable();
          if (l.version !== a.version_lue) throw refus('artefact_perime', 'version_lue', `L’affichage « ${a.artefact} » a changé depuis que vous l’avez lu.`);
          retirerArtefact(db, acteur, universId, a.artefact);
        })();
        return { ok: true, donnees: { retire: a.artefact }, evenement: ecrit(`Affichage « ${a.artefact} » retiré`, { type: 'seance' }) };
      },
    ),
  ];

  const deposer = deposerArtefact;
  if (deposer) {
    ecritures.push(outil(
      'seance_artefact_poser',
      'Dépose ou remplace un affichage animé de l’univers. `artefact` : sa clé ; `fichier` : la clé, dans la médiathèque, de son archive avec `manifeste.json` à la racine. Remplacer un affichage demande sa `version_lue`.',
      z.strictObject({ artefact: seance, ...schemaArtefactPoser.shape }),
      (a) => {
        const { artefact: cle, ...corps } = a;
        const { contenu: _contenu, ...lu } = deposer(db, acteur, universId, cle, corps);
        const inchangee = lu.version === corps.version_lue;
        return { ok: true, donnees: { artefact: lu, inchangee }, ...(inchangee ? {} : { evenement: ecrit(`Affichage « ${cle} » déposé`, { type: 'seance' }) }) };
      },
    ));
  }

  // Any followed session of the universe: an element of a scenario and a display serve several.
  const signalee = (o: Outil): Outil => ({
    ...o,
    async executer(args) {
      const r = await o.executer(args);
      if (r.ok && r.evenement) signaler(universId);
      return r;
    },
  });
  return [...lectures, ...ecritures.map(signalee)];
}
