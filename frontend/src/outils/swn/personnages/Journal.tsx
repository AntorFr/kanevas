import { useEffect, useState } from 'react';

import { lire } from '../../../api';
import { dateLisible, origineDe } from '../../../ecrans/historique/format';
import { Bouton, ChargementListe, ErreurChargement, EtatVide, LigneHistorique, ListeHistorique } from '../../../ui';
import { auteurDe, motDuGeste, texteErreur } from './format';
import type { LigneJournal } from './types';

const PAGE = 100;

/** The character's lines, newest first, 100 per page: « Charger la suite » asks for the lines before the last one read. */
export function Journal({ universId, id, suffixe }: { universId: number; id: number; suffixe: string }) {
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
          {lignes.map((l) => {
            const a = auteurDe(l.auteur);
            const o = origineDe(a.origine);
            return <LigneHistorique key={l.id} date={l.date} dateLisible={dateLisible(l.date)} contributeur={a.contributeur} origine={o} libelle={motDuGeste(l.geste)} />;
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
