import { MonitorPlay, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Alerte, BoiteDialogue, Bouton, BoutonIcone, Champ, Chargement, ErreurChargement } from '../../../../ui';
import type { Archive } from '../donnees/entourage';
import type { ArtefactLu } from '../donnees/port';
import { cleDepuis } from './composition';
import { useGeste, usePage } from './contexte';
import { direErreur } from './textes';

type Saisie = React.ChangeEvent<HTMLInputElement>;
type Choix = React.ChangeEvent<HTMLSelectElement>;
const nomDe = (a: ArtefactLu): string => (typeof a.manifeste.nom === 'string' ? a.manifeste.nom : a.cle);

/** The animated displays of the universe: declare one from an archive of the media library, change its archive, take it away. */
export function Affichages() {
  const { acces, relire } = usePage();
  const [liste, setListe] = useState<ArtefactLu[] | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState<ArtefactLu | 'neuf' | null>(null);
  const [retrait, setRetrait] = useState<ArtefactLu | null>(null);
  const geste = useGeste();
  const charger = useCallback(async (): Promise<void> => {
    try { setListe(await acces.listerArtefacts()); setEchec(null); } catch (e) { setEchec(direErreur(e)); }
  }, [acces]);
  useEffect(() => { void charger(); }, [charger]);
  const tout = async (): Promise<void> => { await Promise.all([charger(), relire()]); };

  if (echec && !liste) return <ErreurChargement texte={echec} onReessayer={() => void charger()} />;
  if (!liste) return <Chargement texte="Chargement des affichages…" />;
  return (
    <section className="sp-section" aria-labelledby="sp-affichages">
      <div className="sp-section-tete">
        <h2 id="sp-affichages">Affichages animés</h2>
        <Bouton petit icone={Plus} ecrit onClick={() => { geste.oublier(); setOuvert('neuf'); }}>Déclarer un affichage</Bouton>
      </div>
      <p className="sp-aide">Ils servent à toutes les séances de l’univers. Chacun est une archive de la médiathèque, montrée à l’écran des joueurs par une action.</p>
      {liste.length === 0 ? <p className="sp-vide">Aucun affichage animé.</p> : (
        <ul className="sp-liste">
          {liste.map((a) => (
            <li key={a.cle}>
              <MonitorPlay size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="sp-nom">{nomDe(a)}<small><code>{a.cle}</code>{typeof a.manifeste.description === 'string' ? ` · ${a.manifeste.description}` : ''}</small></span>
              <span className="sp-gestes">
                <BoutonIcone icone={Pencil} etiquette={`Changer l’archive de « ${nomDe(a)} »`} ecrit onClick={() => { geste.oublier(); setOuvert(a); }} />
                <BoutonIcone icone={Trash2} etiquette={`Retirer « ${nomDe(a)} »`} ecrit onClick={() => { geste.oublier(); setRetrait(a); }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {ouvert && <DialogueAffichage artefact={ouvert === 'neuf' ? null : ouvert} prises={new Set(liste.map((a) => a.cle))} enCours={geste.enCours} erreur={geste.erreur} onFermer={() => setOuvert(null)}
        onEcrire={(cle, fichier) => void geste.faire(async () => { await acces.poserArtefact(cle, fichier, ouvert === 'neuf' ? undefined : ouvert.version); await tout(); }, ouvert === 'neuf' ? 'Affichage déclaré' : 'Archive changée', charger).then((ok) => { if (ok) setOuvert(null); })} />}
      {retrait && (
        <BoiteDialogue titre={`Retirer « ${nomDe(retrait)} » ?`} texte="Les actions qui le montrent ne le trouveront plus, dans toutes les séances. Son archive reste dans la médiathèque." action="Retirer l’affichage" enCours={geste.enCours}
          onFermer={() => setRetrait(null)} onConfirmer={() => void geste.faire(async () => { await acces.retirerArtefact(retrait.cle); await tout(); }, 'Affichage retiré', charger).then((ok) => { if (ok) setRetrait(null); })}>
          {geste.erreur && <Alerte>{geste.erreur}</Alerte>}
        </BoiteDialogue>
      )}
    </section>
  );
}

/** Which archive: chosen by its name among those of the media library, never typed. */
function DialogueAffichage({ artefact, prises, enCours, erreur, onEcrire, onFermer }: { artefact: ArtefactLu | null; prises: ReadonlySet<string>; enCours: boolean; erreur: string | null; onEcrire: (cle: string, fichier: string) => void; onFermer: () => void }) {
  const { entourage } = usePage();
  const [archives, setArchives] = useState<Archive[] | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  useEffect(() => {
    let actif = true;
    entourage.listerArchives().then((l) => { if (actif) setArchives(l); }, (e: unknown) => { if (actif) setEchec(direErreur(e)); });
    return () => { actif = false; };
  }, [entourage]);
  const [fichier, setFichier] = useState('');
  const [cleEcrite, setCleEcrite] = useState<string | null>(null);
  const cle = artefact?.cle ?? cleEcrite ?? cleDepuis(archives?.find((a) => a.cle === fichier)?.nom.replace(/\.zip$/i, '') ?? '', prises);
  const bonne = /^[a-z0-9][a-z0-9-]{0,63}$/.test(cle) && (artefact !== null || !prises.has(cle));
  return (
    <BoiteDialogue variante="principale" icone={MonitorPlay} formulaire focusChamp titre={artefact ? `Archive de « ${nomDe(artefact)} »` : 'Déclarer un affichage animé'} texte="L’archive se dépose d’abord dans la médiathèque, avec son manifeste."
      action={artefact ? 'Changer l’archive' : 'Déclarer l’affichage'} enCours={enCours} desactive={fichier === '' || !bonne} onConfirmer={() => onEcrire(cle, fichier)} onFermer={onFermer}>
      <Champ etiquette="Archive" liste value={fichier} disabled={!archives?.length} onChange={(e: Choix) => setFichier(e.target.value)}>
        <option value="">{archives === null && echec === null ? 'Lecture de la médiathèque…' : 'Choisis une archive'}</option>
        {(archives ?? []).map((a) => <option key={a.cle} value={a.cle}>{a.nom}</option>)}
      </Champ>
      {archives?.length === 0 && <p className="sp-aide">Aucune archive .zip dans la médiathèque.</p>}
      {echec && <Alerte>{echec}</Alerte>}
      {!artefact && <Champ etiquette="Clé de l’affichage" value={cle} maxLength={64} erreur={cle !== '' && !bonne ? (prises.has(cle) ? 'cette clé est déjà prise' : 'lettres minuscules, chiffres et tirets') : undefined} onChange={(e: Saisie) => setCleEcrite(e.target.value)} />}
      {erreur && <Alerte>{erreur}</Alerte>}
    </BoiteDialogue>
  );
}
