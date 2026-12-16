import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';

import { lecteur, LIMITE_DECODAGE_OCTETS, type EtatLecteur, type Lecteur } from '../../sons/lecteur';
import type { TypeSon } from '../../sons/regles';
import { Bouton, Curseur, EntreeSon, EtatVide } from '../../ui';
import { idLecture } from '../sons/commun';
import './table.css';

/** What `GET …/fiches/:fid/table` sends (AD-table-1). */
export interface EntreeTable {
  position: number;
  libelle: string;
  lecture: TypeSon | null;
  boucle: boolean;
  gainDb: number;
  consigne: string;
  son?: { cle: string; nom: string; type: TypeSon; duree: number | null; octets: number; gainMesure: number };
  manquant?: { nom: string; description: string; ou: string };
}
export interface SectionTable {
  id: number;
  titre: string;
  entrees: EntreeTable[];
}
export interface Table {
  sections: SectionTable[];
}

/** After this long without a sound, the click is given up as « Fichier introuvable » (E-35). */
export const DELAI_DEMARRAGE_MS = 10_000;
/** The fade a stopped button stays « on » for (B-137). */
export const FONDU_MS = 1500;

const fichierDe = (universId: string, cle: string) => `/api/univers/${universId}/sons/${encodeURIComponent(cle)}/fichier`;

/** The player's state, read from the given player (a fake one in tests). */
export function useEtatLecteur(moteur: Lecteur): EtatLecteur {
  return useSyncExternalStore(moteur.abonner, moteur.etat, moteur.etat);
}

/**
 * What changes between two states of the player: `partent` are the ids that were there, are gone and had sounded (they fade out),
 * `reviennent` the ids present now (the caller cancels the fade of those it still holds a timer for). Pure: it changes nothing.
 */
export function transitionFondu(
  precedents: ReadonlySet<string>,
  entrees: readonly { id: string; statut: string }[],
  ayantJoue: ReadonlySet<string>,
): { partent: string[]; reviennent: string[] } {
  const maintenant = new Set(entrees.map((e) => e.id));
  const joue = new Set(ayantJoue);
  for (const e of entrees) if (e.statut === 'joue') joue.add(e.id);
  const partent = [...precedents].filter((id) => !maintenant.has(id) && joue.has(id));
  return { partent, reviennent: [...maintenant] };
}

/** The ids that are « on »: playing, or just stopped and still fading out. */
export function useAllumes(etat: EtatLecteur): ReadonlySet<string> {
  const [partants, setPartants] = useState<ReadonlySet<string>>(new Set());
  const precedents = useRef<Set<string>>(new Set());
  const minuteurs = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // Ids that sounded at least once since they appeared: an entry that never reached « joue » (failed start) fades out of nothing.
  const aJoue = useRef(new Set<string>());
  // Layout effect: the `setPartants` below is rendered synchronously, so no committed render shows a stopped sound in neither set.
  useLayoutEffect(() => {
    const { partent, reviennent } = transitionFondu(precedents.current, etat.entrees, aJoue.current);
    for (const e of etat.entrees) if (e.statut === 'joue') aJoue.current.add(e.id);
    for (const id of reviennent) {
      const m = minuteurs.current.get(id);
      if (m) {
        clearTimeout(m);
        minuteurs.current.delete(id);
        setPartants((p) => {
          const s = new Set(p);
          s.delete(id);
          return s;
        });
      }
    }
    for (const id of partent) {
      aJoue.current.delete(id);
      setPartants((p) => new Set(p).add(id));
      minuteurs.current.set(
        id,
        setTimeout(() => {
          minuteurs.current.delete(id);
          setPartants((p) => {
            const s = new Set(p);
            s.delete(id);
            return s;
          });
        }, FONDU_MS),
      );
    }
    precedents.current = new Set(etat.entrees.map((e) => e.id));
  }, [etat.entrees]);
  useEffect(() => () => minuteurs.current.forEach((m) => clearTimeout(m)), []);
  const tous = new Set(partants);
  for (const e of etat.entrees) tous.add(e.id);
  return tous;
}

const pourcent = (v: number) => `${Math.round(v * 100)} %`;
const VOLUMES: { cible: 'general' | TypeSon; etiquette: string }[] = [
  { cible: 'general', etiquette: 'Général' },
  { cible: 'fond', etiquette: 'Fonds' },
  { cible: 'musique', etiquette: 'Musiques' },
  { cible: 'bruitage', etiquette: 'Bruitages' },
];

/**
 * E-35 body: one group per section that carries sounds, the volumes, the states of the clicks. `universId` is the numeric
 * id (the player knows a sound by `<univers>:<clé>`, so another table or the library shows the same sound « on »).
 */
export function VueTable({
  universId,
  adresseFiche,
  adresseAjout,
  table,
  moteur = lecteur(),
}: {
  universId: string;
  /** E-9 of the sheet; the section anchor is added to it. */
  adresseFiche: string;
  adresseAjout?: string;
  table: Table;
  moteur?: Lecteur;
}) {
  const etat = useEtatLecteur(moteur);
  const allumes = useAllumes(etat);
  const [occupes, setOccupes] = useState<ReadonlySet<string>>(new Set());
  const [echecs, setEchecs] = useState<ReadonlySet<string>>(new Set());
  const jetons = useRef(new Map<string, number>());
  const delais = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const monte = useRef(true);
  useEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
      delais.current.forEach((d) => clearTimeout(d));
    };
  }, []);

  // Preload on opening; leaving releases what was decoded and stops nothing.
  const aPrecharger = new Map<string, string>();
  for (const s of table.sections) {
    for (const e of s.entrees) {
      if (e.son && e.son.octets <= LIMITE_DECODAGE_OCTETS) aPrecharger.set(idLecture(universId, e.son.cle), fichierDe(universId, e.son.cle));
    }
  }
  const signature = [...aPrecharger.entries()].map(([id, url]) => `${id}=${url}`).join('\n');
  useEffect(() => {
    void moteur.precharger([...aPrecharger.entries()].map(([id, url]) => ({ id, url })));
    return () => moteur.libererPrecharge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, moteur]);

  // Functional updates: several clicks may settle together.
  const occuper = (id: string, oui: boolean) =>
    monte.current && setOccupes((p) => { const s = new Set(p); if (oui) s.add(id); else s.delete(id); return s; });
  const echouer = (id: string, oui: boolean) =>
    monte.current && setEchecs((p) => { const s = new Set(p); if (oui) s.add(id); else s.delete(id); return s; });

  async function cliquer(e: EntreeTable) {
    const son = e.son!;
    const id = idLecture(universId, son.cle);
    if (occupes.has(id)) return; // « Démarrage… »: a second click is ignored
    const joue = moteur.etat().entrees.some((x) => x.id === id && x.statut !== 'interrompue');
    echouer(id, false);
    const jeton = (jetons.current.get(id) ?? 0) + 1;
    jetons.current.set(id, jeton);
    const courant = () => jetons.current.get(id) === jeton;
    const demande = {
      id,
      nom: e.libelle !== '' ? e.libelle : son.nom,
      type: son.type,
      mode: e.lecture ?? son.type,
      url: fichierDe(universId, son.cle),
      boucle: e.boucle,
      gain: e.gainDb,
      gainMesure: son.gainMesure,
    };
    if (joue) {
      void moteur.jouer(demande); // the rules stop it, with its fade
      return;
    }
    occuper(id, true);
    const delai = setTimeout(() => {
      if (!courant()) return;
      jetons.current.set(id, jeton + 1);
      moteur.arreter(id);
      occuper(id, false);
      echouer(id, true);
    }, DELAI_DEMARRAGE_MS);
    delais.current.set(id, delai);
    let reussi = false;
    try {
      await moteur.jouer(demande);
      const entree = moteur.etat().entrees.find((x) => x.id === id);
      reussi = entree !== undefined && entree.statut !== 'interrompue' && !moteur.etat().bloque;
      if (entree?.statut === 'interrompue') moteur.arreter(id);
    } catch {
      reussi = false;
    }
    clearTimeout(delai);
    if (!courant()) return;
    occuper(id, false);
    if (!reussi) echouer(id, true);
  }

  if (table.sections.length === 0) {
    return (
      <EtatVide titre="Aucun son sur cette fiche.">
        <Link className="bouton neutre" to={adresseAjout ?? adresseFiche}>
          Ajouter des sons à une section
        </Link>
      </EtatVide>
    );
  }
  return (
    <>
      <div className="table-groupes">
        {table.sections.map((s) => (
          <section key={s.id} className="table-groupe" aria-labelledby={`table-sec-${s.id}`}>
            <h2 id={`table-sec-${s.id}`}>{s.titre}</h2>
            <ul className="table-entrees">
              {s.entrees.map((e) => {
                if (!e.son) {
                  const m = e.manquant!;
                  return (
                    <li key={e.position} className="table-manquant">
                      <Bouton disabled aria-disabled="true">
                        Son manquant : {m.nom}
                      </Bouton>
                      {m.description !== '' && <small>{m.description}</small>}
                      {m.ou !== '' && <small>{m.ou}</small>}
                      <Link className="bouton neutre petit" to={`${adresseFiche}#section-${s.id}`}>
                        Placer le son
                      </Link>
                    </li>
                  );
                }
                const id = idLecture(universId, e.son.cle);
                return (
                  <li key={e.position}>
                    <EntreeSon
                      libelle={e.libelle !== '' ? e.libelle : e.son.nom}
                      mode={e.lecture ?? e.son.type}
                      boucle={e.boucle}
                      consigne={e.consigne}
                      actif={allumes.has(id)}
                      occupe={occupes.has(id)}
                      echec={echecs.has(id)}
                      onClick={() => void cliquer(e)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <section className="table-volumes" aria-labelledby="table-volumes">
        <h2 id="table-volumes">Volumes</h2>
        <div className="table-curseurs">
          {VOLUMES.map((v) => (
            <Curseur key={v.cible} etiquette={v.etiquette} valeur={etat.volumes[v.cible]} min={0} max={1} pas={0.05} affichage={pourcent} onChange={(x) => moteur.regler(v.cible, x)} />
          ))}
        </div>
      </section>
    </>
  );
}
