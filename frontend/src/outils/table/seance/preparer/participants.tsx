import { Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Alerte, BoiteDialogue, Bouton, BoutonIcone, Champ } from '../../../../ui';
import type { Membre } from '../donnees/entourage';
import type { ParticipantAttendu } from '../donnees/port';
import { OUTILS_SEANCE } from '../modules';
import { participantsAPoser, type ParticipantAPoser } from './composition';
import { useGeste, usePage } from './contexte';

type Saisie = React.ChangeEvent<HTMLInputElement>;
type Choix = React.ChangeEvent<HTMLSelectElement>;

/** The kinds of participant the tools bring, once their rules are read; until then, or without them, a kind is named by its key. */
function useGenres(): ReadonlyMap<string, string> {
  const [genres, setGenres] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    let actif = true;
    void Promise.all(OUTILS_SEANCE.map((o) => o.regles?.().then((r) => r.genresParticipant, () => []) ?? []))
      .then((lus) => { if (actif) setGenres(new Map(lus.flat().map((g) => [g.genre, g.libelle]))); });
    return () => { actif = false; };
  }, []);
  return genres;
}
/** A kind named by the last word of its key: an acronym when it is as short as one. */
export function nomDuGenre(genre: string, genres: ReadonlyMap<string, string> = new Map()): string {
  const mot = genre.split('/').at(-1)!.replaceAll('-', ' ');
  return genres.get(genre) ?? (mot.length <= 3 ? mot.toUpperCase() : mot.charAt(0).toUpperCase() + mot.slice(1));
}

/** Who is expected at the table, and who holds whom on their own screen. */
export function Participants() {
  const { acces, entourage, lecture, emportee, relire, sources } = usePage();
  const geste = useGeste();
  const confier = useGeste();
  const genres = useGenres();
  const [membres, setMembres] = useState<Membre[]>([]);
  const [ajout, setAjout] = useState(false);
  const [renomme, setRenomme] = useState<ParticipantAttendu | null>(null);
  const [avis, setAvis] = useState<string | null>(null);
  const { seance, preparation: { participants, reserve } } = lecture;
  const ouverts = !emportee && seance.statut === 'preparee';

  useEffect(() => {
    let actif = true;
    entourage.listerMembres().then((m) => { if (actif) setMembres([...m].sort((a, b) => Number(a.mj) - Number(b.mj))); }, () => {});
    return () => { actif = false; };
  }, [entourage]);

  const poser = (changer: (liste: ParticipantAPoser[]) => ParticipantAPoser[], dit: string): Promise<boolean> => {
    setAvis(null);
    const lus = participantsAPoser(participants, sources);
    if ('inconnus' in lus) {
      setAvis(`La liste ne peut pas être changée d’ici : Kanevas ne dit pas de quelle fiche vient ${lus.inconnus.map((n) => `« ${n} »`).join(', ')}. Rien n’a été écrit.`);
      return Promise.resolve(false);
    }
    return geste.faire(async () => {
      const liste = changer(lus.participants);
      await acces.poserParticipants(seance.cle, { version_lue: seance.version, participants: liste });
      const apres = (await relire()).preparation.participants;
      if (apres.length === liste.length) apres.forEach((p, i) => sources.set(p.cle, liste[i]!.source));
    }, dit, relire);
  };

  return (
    <section className="sp-section" aria-labelledby="sp-participants">
      <div className="sp-section-tete">
        <h2 id="sp-participants">Participants attendus</h2>
        {ouverts && <Bouton petit icone={Plus} ecrit onClick={() => { geste.oublier(); setAjout(true); }}>Ajouter quelqu’un</Bouton>}
      </div>
      {seance.statut !== 'preparee' && <Alerte sens="avertissement">La séance a commencé : quelqu’un entre ou sort maintenant depuis la table.</Alerte>}
      {geste.erreur && !ajout && !renomme && <Alerte>{geste.erreur}</Alerte>}
      {confier.erreur && <Alerte>{confier.erreur}</Alerte>}
      {avis && <Alerte>{avis}</Alerte>}
      {participants.length === 0 ? <p className="sp-vide">Personne. Ajoutez les personnages, leurs vaisseaux, et ceux qu’ils rencontreront.</p> : (
        <ul className="sp-liste">
          {participants.map((p, i) => (
            <li key={p.cle}>
              <span className="sp-nom">{p.nom}<small>{nomDuGenre(p.genre, genres)}</small></span>
              <span className="sp-confie">
                <Champ etiquette={`« ${p.nom} » est tenu par`} liste value={p.confie ?? ''} disabled={confier.enCours}
                  onChange={(e: Choix) => void confier.faire(async () => {
                    await acces.confier(seance.cle, p.cle, e.target.value === '' ? null : Number(e.target.value));
                    await relire();
                  }, e.target.value === '' ? `« ${p.nom} » repris` : `« ${p.nom} » confié`)}>
                  <option value="">Confié à personne</option>
                  {membres.map((m) => <option key={m.compteId} value={m.compteId}>Confié à {m.nom}{m.mj ? ' (MJ)' : ''}</option>)}
                  {p.confie && !membres.some((m) => m.compteId === p.confie) && <option value={p.confie}>Confié à quelqu’un qui n’est plus membre</option>}
                </Champ>
              </span>
              {ouverts && (
                <span className="sp-gestes">
                  <BoutonIcone icone={Pencil} etiquette={`Renommer « ${p.nom} »`} ecrit onClick={() => { geste.oublier(); setRenomme(p); }} />
                  <BoutonIcone icone={Trash2} etiquette={`Retirer « ${p.nom} » de la séance`} ecrit disabled={geste.enCours} onClick={() => void poser((l) => l.filter((_, j) => j !== i), `« ${p.nom} » retiré`)} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {reserve.length > 0 && (
        <div className="sp-reserve">
          <h3>En réserve</h3>
          <p className="sp-aide">Prêts à entrer sans être attendus.</p>
          <ul className="sp-liste">
            {reserve.map((r) => (
              <li key={`${r.genre} ${r.source}`}>
                <span className="sp-nom">{r.nom}<small>{nomDuGenre(r.genre, genres)}</small></span>
                {ouverts && <Bouton petit variante="fantome" icone={UserPlus} ecrit disabled={geste.enCours} onClick={() => void poser((l) => [...l, { genre: r.genre, source: r.source, nom: r.nom }], `« ${r.nom} » attendu`)}>Attendre</Bouton>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ajout && <AjoutParticipant genres={genres} enCours={geste.enCours} erreur={geste.erreur ?? avis} onFermer={() => setAjout(false)}
        onAjouter={(p) => void poser((l) => [...l, p], 'Participant ajouté').then((ok) => { if (ok) setAjout(false); })} />}
      {renomme && <Renommage nom={renomme.nom} enCours={geste.enCours} erreur={geste.erreur ?? avis} onFermer={() => setRenomme(null)}
        onRenommer={(nom) => void poser((l) => l.map((x, j) => (participants[j]!.cle === renomme.cle ? { ...x, nom } : x)), 'Nom changé').then((ok) => { if (ok) setRenomme(null); })} />}
    </section>
  );
}

/** Adds someone by the kind and the key their tool knows them by: a character, a profile, a combat sheet. Those in reserve are one click away on the page. */
function AjoutParticipant({ genres, enCours, erreur, onAjouter, onFermer }: { genres: ReadonlyMap<string, string>; enCours: boolean; erreur: string | null; onAjouter: (p: ParticipantAPoser) => void; onFermer: () => void }) {
  const { lecture: { preparation: { participants, reserve } } } = usePage();
  const connus = [...new Set([...genres.keys(), ...participants.map((p) => p.genre), ...reserve.map((r) => r.genre)])];
  const [genre, setGenre] = useState(connus[0] ?? '');
  const [source, setSource] = useState('');
  const [nom, setNom] = useState('');
  return (
    <BoiteDialogue variante="principale" icone={UserPlus} formulaire focusChamp titre="Ajouter quelqu’un" texte="Par la clé de sa fiche, de son profil ou de sa fiche de combat. Ceux de la réserve s’ajoutent d’un clic, sous la liste."
      action="Ajouter" enCours={enCours} desactive={genre.trim() === '' || source.trim() === ''} onFermer={onFermer}
      onConfirmer={() => onAjouter({ genre: genre.trim(), source: source.trim(), ...(nom.trim() === '' ? {} : { nom: nom.trim() }) })}>
      {connus.length > 0
        ? <Champ etiquette="Genre" liste value={genre} onChange={(e: Choix) => setGenre(e.target.value)}>{connus.map((g) => <option key={g} value={g}>{nomDuGenre(g, genres)}</option>)}</Champ>
        : <Champ etiquette="Genre (clé donnée par l’outil)" value={genre} maxLength={64} onChange={(e: Saisie) => setGenre(e.target.value)} />}
      <Champ etiquette="Clé" value={source} maxLength={200} autoComplete="off" onChange={(e: Saisie) => setSource(e.target.value)} />
      <Champ etiquette="Nom à la table (facultatif)" value={nom} maxLength={200} onChange={(e: Saisie) => setNom(e.target.value)} />
      {erreur && <Alerte>{erreur}</Alerte>}
    </BoiteDialogue>
  );
}

function Renommage({ nom: depart, enCours, erreur, onRenommer, onFermer }: { nom: string; enCours: boolean; erreur: string | null; onRenommer: (nom: string) => void; onFermer: () => void }) {
  const [nom, setNom] = useState(depart);
  return (
    <BoiteDialogue variante="principale" icone={Pencil} formulaire focusChamp titre={`Renommer « ${depart} »`} texte="Dans cette séance seulement : sa fiche garde son nom."
      action="Renommer" enCours={enCours} desactive={nom.trim() === ''} onConfirmer={() => onRenommer(nom.trim())} onFermer={onFermer}>
      <Champ etiquette="Nom" value={nom} maxLength={200} onChange={(e: Saisie) => setNom(e.target.value)} />
      {erreur && <Alerte>{erreur}</Alerte>}
    </BoiteDialogue>
  );
}
