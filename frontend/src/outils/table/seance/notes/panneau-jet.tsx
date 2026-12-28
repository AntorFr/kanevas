import { useEffect, useState } from 'react';

import type { Jet } from '../../../../../../src/outils/table/seance/entree';
import type { PropsPanneauSeance } from '../coquille/registre';
import { useSeance } from '../donnees/contexte';
import { OUTILS_SEANCE, type CandidatsLus } from '../modules';
import { ClavierNombre, JetTable, PanneauTable, Portrait, SegmentsTable, ToucheTable } from '../ui';
import { AvisGeste } from './avis';
import { commandeFil, useGestesNotes } from './gestes';
import { useMemoireNotes } from './memoire';
import { direJet, marqueDe, nomDuJet, nomParticipant, portraitDe, presents, signe } from './modele';
import { faconDuJet } from './suite-jet';
import './notes.css';

/** The key of the panel of a cited roll in the registry of the shell. */
export const PANNEAU_JET = 'notes-jet';

const LANCEURS = [{ valeur: 'app', libelle: 'L’app lance' }, { valeur: 'table', libelle: 'À la table' }] as const;

/**
 * A roll the notes ask for: who rolls, then the roll itself, filed in the journal by one command. The threshold is SHOWN beside
 * the total. Asked by a way through, the total also marks that way passed or failed (`suite-jet.ts`), and the panel says it;
 * a roll asked from anywhere else says neither.
 *
 * « Changer le total » says anew the total of a roll already filed, which stays in the journal; the result of its way follows.
 *
 * « À la table » the player rolls real dice: their total is typed, or waited for (the notes keep it in sight until it is said).
 */
export default function PanneauJet({ onFermer }: PropsPanneauSeance) {
  const { acces, preparation, fil } = useSeance();
  const { jet: voulu, lance, tenue, avis } = useMemoireNotes();
  const { ouvert, faireUneFois } = useGestesNotes();
  const [qui, setQui] = useState<string | null>(null);
  const [tous, setTous] = useState(false);
  const [fait, setFait] = useState<{ cle: string; nom: string; tire?: string; inscritSous?: string; jet: Jet; attribut?: { id: string; mod: number; entree: string } } | null>(null);
  const [change, setChange] = useState(voulu?.change ?? null);
  // Without an answer (no tool gives one, or it failed), everyone is listed, without figures.
  const [lus, setLus] = useState<CandidatsLus | null>(null);
  const cle = voulu?.jet.cle;
  useEffect(() => {
    if (cle === undefined) return;
    let vivant = true;
    setLus(null);
    for (const o of OUTILS_SEANCE) o.candidats?.(acces, cle).then((r) => { if (vivant && r.candidats.length + r.sans_fiche.length > 0) setLus(r); }, () => {});
    return () => { vivant = false; };
  }, [acces, cle]);
  // An undo made here takes back the attribute or the roll: what was shown of it is no longer true.
  useEffect(() => { if (avis && avis.cible === null && !avis.echec) setFait(null); }, [avis]);
  if (!voulu) return <PanneauTable titre="Un jet" largeur={480} onFermer={onFermer}><p className="ts-note-vide">Aucun jet demandé.</p></PanneauTable>;
  const { jet, attente } = voulu;
  const attendu = attente === undefined ? undefined : fil.etat.jets_attente[attente];
  const nom = (cle: string) => nomParticipant(preparation, fil.etat, cle);
  const facon = faconDuJet(jet.sys);
  const issue = facon && typeof fait?.jet.total === 'number' ? marqueDe(fil.etat, facon.element, facon.approche) : null;
  const inscrit = issue === null ? 'Inscrit au journal' : `${issue === 'reussi' ? 'Réussi' : 'Raté'}, inscrit au journal`;

  const inscrire = async (sujet: string, total?: number) => {
    const phrase = `${nom(sujet)}, ${direJet(jet)}`;
    const deja = change?.nom ?? attente;
    const r = deja !== undefined
      ? await faireUneFois(change ? `${phrase} : total changé, ${total}.` : `${phrase} : ${total}.`, commandeFil('jet_completer', { jet: deja, total }))
      : await faireUneFois(lance === 'app' ? `${phrase}.` : `${phrase} : ${total ?? 'total attendu'}.`, commandeFil('jet_cite', { jet, sujet, lance, ...(total === undefined ? {} : { total }) }));
    // A total said later: there is nothing to show yet, the notes keep the roll in sight.
    if (r && lance === 'table' && total === undefined) return onFermer();
    if (r) setChange(null);
    const lu = r?.entrees[0]?.entree.jets?.[0];
    const tire = r?.entrees[0]?.entree.cles?.[0];
    const inscritSous = deja ?? tire;
    // A total typed counts everything: no attribute is asked for after it.
    if (lu) setFait({ cle: sujet, nom: nom(sujet), jet: lu, ...(inscritSous === undefined ? {} : { inscritSous }), ...(total === undefined && tire !== undefined ? { tire } : {}) });
    else if (r) onFermer();
  };

  /** The attribute, once the dice are seen: added to the roll in the journal; another choice takes the place of the first. */
  const ajouter = async (id: string, mod: number) => {
    if (!fait?.tire || fait.attribut?.id === id) return;
    const r = await faireUneFois(`${fait.nom}, ${direJet(jet)} : ${id}.`, {
      ...commandeFil('jet_completer', { jet: fait.tire, bonus: mod, sys: { attribut: id } }), ...(fait.attribut ? { remplace: fait.attribut.entree } : {}),
    });
    const entree = r?.entrees[0]?.entree.id;
    if (entree !== undefined) setFait({ ...fait, attribut: { id, mod, entree } });
  };

  const personnes: { cle: string; nom: string; attendu: boolean; bonus?: number }[] = lus
    ? [...lus.candidats.map((c) => ({ cle: c.participant, nom: c.nom, attendu: true, bonus: c.bonus })), ...(lance === 'table' ? lus.sans_fiche.map((c) => ({ cle: c.participant, nom: c.nom, attendu: true })) : [])]
    : presents(preparation, fil.etat);
  const attributs = lus?.candidats.find((c) => c.participant === fait?.cle)?.attributs ?? [];
  const montrees = personnes.filter((x) => tous || x.attendu);
  const image = (n: string): string | null => { const media = portraitDe(preparation, n); return media === null ? null : acces.adresseMedia(media); };
  const saisi = change ? change.sujet : attente !== undefined ? attendu?.sujet ?? null : lance === 'table' ? qui : null;
  return (
    <PanneauTable titre={direJet(jet)} sousTitre={change ? `${nom(change.sujet)} : quel est le bon total ?` : fait ? inscrit : saisi ? `${nom(saisi)} : quel total ?` : 'Qui lance ?'} largeur={480} onFermer={onFermer}>
      {fait && !change ? (
        <>
          <ul className="ts-note-lance">
            <JetTable
              famille="comp" titre={fait.nom} detail={nomDuJet(jet)} recent des={(fait.jet.des ?? []).map((d) => ({ valeur: d.valeur, faces: d.faces, garde: d.garde }))}
              bonus={[...(fait.jet.bonus ? [signe(fait.jet.bonus)] : []), ...(fait.attribut ? [`${signe(fait.attribut.mod)} ${fait.attribut.id}`] : [])]} total={(fait.jet.total ?? 0) + (fait.attribut?.mod ?? 0)} dit={`seuil ${jet.seuil}`}
            />
          </ul>
          {fait.tire !== undefined && attributs.length > 0 && (
            <div className="ts-note-attributs">
              <span className="ts-petit">Avec quel attribut ?</span>
              <SegmentsTable
                large nom="Attribut ajouté au jet" disabled={!ouvert} valeur={fait.attribut?.id ?? ''} onChange={(id) => void ajouter(id, attributs.find((a) => a.id === id)!.mod)}
                options={attributs.map((a) => ({ valeur: a.id, libelle: `${a.id} ${signe(a.mod)}` }))}
              />
            </div>
          )}
          <div className="ts-actions">
            {fait.inscritSous !== undefined && <ToucheTable disabled={!ouvert} onClick={() => setChange({ nom: fait.inscritSous!, sujet: fait.cle })}>Changer le total</ToucheTable>}
            {attente === undefined && voulu.change === undefined && <ToucheTable onClick={() => { setFait(null); setQui(null); }}>Un autre lance</ToucheTable>}
            <ToucheTable onClick={onFermer}>Fermer</ToucheTable>
          </div>
        </>
      ) : saisi ? (
        <>
          <ClavierNombre nom={`Total de ${nom(saisi)}`} de={2} a={21} autre={99} disabled={!ouvert} dit={(n) => `Total ${n}`} onChoisir={(n) => void inscrire(saisi, n)} />
          {change && fait && <div className="ts-actions"><ToucheTable onClick={() => setChange(null)}>Garder ce total</ToucheTable></div>}
          {attente === undefined && !change && (
            <div className="ts-actions">
              <ToucheTable onClick={() => setQui(null)}>Quelqu’un d’autre</ToucheTable>
              <ToucheTable disabled={!ouvert} onClick={() => void inscrire(saisi)}>Le total plus tard</ToucheTable>
            </div>
          )}
        </>
      ) : attente !== undefined ? <p className="ts-note-vide">Ce jet n’attend plus de total.</p> : (
        <>
          <SegmentsTable nom="Les dés" options={LANCEURS} valeur={lance} large onChange={(l) => tenue.changer({ lance: l })} />
          <div className="ts-note-qui">
            {montrees.map((x) => (
              <ToucheTable key={x.cle} forme="libre" className="ts-note-personne" disabled={!ouvert} onClick={() => (lance === 'app' ? void inscrire(x.cle) : setQui(x.cle))}>
                <Portrait nom={x.nom} src={image(x.nom)} taille="s" /><span>{x.nom}</span>{x.bonus !== undefined && <b className="ts-note-bonus">{signe(x.bonus)}</b>}
              </ToucheTable>
            ))}
          </div>
          {montrees.length < personnes.length && <div className="ts-actions"><ToucheTable variante="fantome" onClick={() => setTous(true)}>Quelqu’un d’autre</ToucheTable></div>}
        </>
      )}
      {avis && (avis.echec || fait) && <AvisGeste />}
    </PanneauTable>
  );
}
