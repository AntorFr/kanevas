import { Fragment, useEffect, useState } from 'react';

import { lire } from '../../../api';
import { dateLisible, origineDe } from '../../../ecrans/historique/format';
import { Bouton, ChargementListe, Comparaison, ErreurChargement, EtatVide, LigneHistorique, ListeHistorique } from '../../../ui';
import { auteurDe, motDeLigne, texteErreur } from './format';
import { changementsJeu, motsJeu } from './gestes-jeu';
import type { FichePersonnage, Jeu, LigneJournal } from './types';

const PAGE = 100;

/** The character's lines, newest first, 100 per page: « Charger la suite » asks for the lines before the last one read. */
export function Journal({ universId, id, suffixe, fiche, jeuActuel }: { universId: number; id: number; suffixe: string; fiche?: FichePersonnage; jeuActuel?: Jeu }) {
  const [lignes, setLignes] = useState<LigneJournal[] | null>(null);
  const [reste, setReste] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [essai, setEssai] = useState(0);
  const base = `/api/univers/${universId}/outils/swn/personnages/${id}/journal`;
  const requete = (avant?: number) => {
    const q = new URLSearchParams(suffixe.replace(/^\?/, ''));
    if (avant !== undefined) q.set('avant', String(avant));
    const s = q.toString();
    return `${base}${s ? `?${s}` : ''}`;
  };

  useEffect(() => {
    let actif = true;
    setLignes(null);
    setErreur(null);
    lire<{ lignes: LigneJournal[] }>(requete()).then(
      (r) => {
        if (!actif) return;
        setLignes(r.lignes);
        setReste(r.lignes.length >= PAGE);
      },
      (e: unknown) => actif && setErreur(texteErreur(e, 'Impossible de charger le journal.')),
    );
    return () => {
      actif = false;
    };
  }, [base, suffixe, essai]); // eslint-disable-line react-hooks/exhaustive-deps

  async function suite() {
    const derniere = lignes?.[lignes.length - 1];
    if (!derniere || enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await lire<{ lignes: LigneJournal[] }>(requete(derniere.id));
      setLignes((l) => [...(l ?? []), ...r.lignes]);
      setReste(r.lignes.length >= PAGE);
    } catch (e) {
      setErreur(texteErreur(e, 'Impossible de charger le journal.'));
    } finally {
      setEnCours(false);
    }
  }

  // The first page failed: nothing to keep, the error replaces the tab's content.
  if (lignes === null && erreur === null) return <ChargementListe texte="Chargement du journal…" />;
  if (lignes === null) return <ErreurChargement texte={erreur!} onReessayer={() => setEssai((n) => n + 1)} />;
  return (
    <div className="personnages-journal">
      {lignes.length === 0 ? (
        <EtatVide titre="Aucune ligne." />
      ) : (
        <ListeHistorique etiquette="Journal du personnage">
          {lignes.map((l, i) => {
            const a = auteurDe(l.auteur);
            const o = origineDe(a.origine);
            const c = l.geste === 'jeu' ? changeDe(lignes, i, fiche ?? null, jeuActuel) : [];
            return (
              <Fragment key={l.id}>
                <LigneHistorique date={l.date} dateLisible={dateLisible(l.date)} contributeur={a.contributeur} origine={o} libelle={c.length > 0 ? motsJeu(c) : l.resume ?? motDeLigne(l.geste, l.detail)} />
                {c.length > 0 && (
                  <li className="personnages-journal-detail">
                    {c.map((x, k) => <Comparaison key={k} avant={`${nomCourt(x.mot)} : ${x.avant}`} courante={`${nomCourt(x.mot)} : ${x.apres}`} />)}
                  </li>
                )}
              </Fragment>
            );
          })}
        </ListeHistorique>
      )}
      {erreur !== null && <ErreurChargement texte={erreur} onReessayer={() => void suite()} />}
      {reste && erreur === null && (
        <div className="personnages-suite">
          <Bouton enCours={enCours} onClick={() => void suite()}>
            Charger la suite
          </Bouton>
        </div>
      )}
    </div>
  );
}

/**
 * What a `jeu` line changed: its state before (`valeurAvant`, kept 30 days) against the state after, which is the state before of
 * the next newer `jeu` line, or the character's current state of play for the newest one (AD-personnages-jouer-6).
 */
function changeDe(lignes: LigneJournal[], i: number, fiche: FichePersonnage | null, actuel: Jeu | undefined) {
  const avant = etatDe(lignes[i]!.valeurAvant);
  if (avant === null) return [];
  let apres: unknown = actuel;
  for (let k = i - 1; k >= 0; k--) {
    if (lignes[k]!.geste === 'jeu') {
      apres = etatDe(lignes[k]!.valeurAvant);
      break;
    }
  }
  if (apres === undefined || apres === null || typeof apres !== 'object') return [];
  return changementsJeu(fiche, avant, apres as Jeu);
}

/** The state of play a `jeu` line kept: the journal wraps it as `{etat_jeu}` (JSON text or object); a bare state is read as is. */
function etatDe(v: unknown): Jeu | null {
  if (v === undefined || v === null || typeof v !== 'object') return null;
  const e = (v as { etat_jeu?: unknown }).etat_jeu;
  if (e === undefined) return v as Jeu;
  if (typeof e === 'string') {
    try {
      const p: unknown = JSON.parse(e);
      return p !== null && typeof p === 'object' ? (p as Jeu) : null;
    } catch {
      return null;
    }
  }
  return e !== null && typeof e === 'object' ? (e as Jeu) : null;
}

/** « Points de vie changés » → « Points de vie »: the name of what changed, for the before → after lines. */
const nomCourt = (mot: string) => mot.replace(/ chang\S+$/, '');
