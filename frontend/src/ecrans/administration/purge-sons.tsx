import { useCallback, useEffect, useState } from 'react';

import { appeler, ErreurApi, lire, useConnexionPerdue } from '../../api';
import { BoiteDialogue, Bouton, ChargementListe, ErreurChargement, ListeCochable, PageIntrouvable, Pastille, type GroupeCochable } from '../../ui';
import { tailleLisible } from '../sons/commun';

const BASE = '/api/instance/sons/purge';

interface LigneSon {
  id: string;
  genre: 'son';
  nom: string;
  type: string;
  prive: boolean;
  libere: number;
  partage: boolean;
  sections: number;
}
interface LigneOctets {
  id: string;
  genre: 'octets';
  libere: number;
}
type Ligne = LigneSon | LigneOctets;
interface Page {
  lignes: Ligne[];
  suivant: string | null;
}
interface Resultat {
  effaces: string[];
  absents: string[];
  echecs: string[];
}

const taille = (octets: number) => (octets === 0 ? '0 Mo' : tailleLisible(octets));
const sons = (n: number) => (n === 1 ? '1 son' : `${n} sons`);
const fichiers = (n: number) => (n === 1 ? '1 fichier' : `${n} fichiers`);

/** « 2 sons et 1 fichier », each part only when it is not zero. */
function decompte(s: number, f: number): string {
  return [s > 0 ? sons(s) : '', f > 0 ? fichiers(f) : ''].filter(Boolean).join(' et ');
}

/** E-5 panel « Purge des sons » (E-38, B-131): orphan sounds and unused files, a box each, erased by named ids. Instance admin only. */
export function PurgeSons() {
  const perdue = useConnexionPerdue();
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [suivant, setSuivant] = useState<string | null>(null);
  const [lecture, setLecture] = useState<'chargement' | 'ok' | 'erreur' | 'introuvable'>('chargement');
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  const [confirmation, setConfirmation] = useState(false);
  const [efface, setEfface] = useState(false);
  const [etat, setEtat] = useState<string>();
  const [suite, setSuite] = useState(false);

  const charger = useCallback(async (): Promise<Ligne[] | undefined> => {
    try {
      const r = await lire<Page>(BASE);
      setLignes(r.lignes);
      setSuivant(r.suivant);
      setLecture('ok');
      return r.lignes;
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) setLecture('introuvable');
      else setLecture((l) => (l === 'ok' ? l : 'erreur'));
      return undefined;
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  const chargerSuite = async () => {
    if (!suivant) return;
    setSuite(true);
    try {
      const r = await lire<Page>(`${BASE}?apres=${encodeURIComponent(suivant)}`);
      setLignes((l) => [...l, ...r.lignes.filter((n) => !l.some((x) => x.id === n.id))]);
      setSuivant(r.suivant);
    } catch {
      setEtat('Impossible de charger la suite.');
    } finally {
      setSuite(false);
    }
  };

  const bascule = (id: string) =>
    setCoches((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const choisies = lignes.filter((l) => coches.has(l.id));
  const nSons = choisies.filter((l) => l.genre === 'son').length;
  const nFichiers = choisies.length - nSons;
  const libere = choisies.reduce((t, l) => t + l.libere, 0);
  const sections = choisies.reduce((t, l) => t + (l.genre === 'son' ? l.sections : 0), 0);

  const effacer = async () => {
    setConfirmation(false);
    setEfface(true);
    setEtat(undefined);
    const demandes = lignes.filter((l) => coches.has(l.id)).map((l) => l.id);
    try {
      const r = await appeler<Resultat>('POST', BASE, { ids: demandes });
      const reste = new Set(r.echecs);
      const nouvelles = await charger();
      setCoches(new Set(demandes.filter((id) => reste.has(id) && (nouvelles ?? []).some((l) => l.id === id))));
      const faits = r.effaces;
      const s = faits.filter((i) => i.startsWith('son:')).length;
      const f = faits.length - s;
      if (r.echecs.length > 0 && faits.length === 0) {
        setEtat('L’effacement n’a pas abouti. Réessayez.');
      } else if (r.echecs.length > 0) {
        setEtat(`${faits.length} ${faits.length === 1 ? 'effacé' : 'effacés'}, ${r.echecs.length} n’${r.echecs.length === 1 ? 'a' : 'ont'} pas pu l’être.`);
      } else {
        const parts = [];
        if (faits.length > 0) parts.push(`${decompte(s, f)} ${faits.length === 1 ? 'effacé' : 'effacés'}.`);
        if (r.absents.length > 0) parts.push(`${r.absents.length} déjà ${r.absents.length === 1 ? 'effacé' : 'effacés'}.`);
        setEtat(parts.join(' '));
      }
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) setLecture('introuvable');
      else setEtat('L’effacement n’a pas abouti. Réessayez.');
    } finally {
      setEfface(false);
    }
  };

  if (lecture === 'introuvable') return <PageIntrouvable />;

  const lignesSons = lignes.filter((l): l is LigneSon => l.genre === 'son');
  const lignesFichiers = lignes.filter((l): l is LigneOctets => l.genre === 'octets');
  const groupes: GroupeCochable[] = [
    {
      id: 'sons',
      titre: 'Sons sans bibliothèque',
      entetes: { marques: 'Type', taille: 'Libère', detail: 'Sections' },
      vide: 'Aucun son sans bibliothèque.',
      lignes: lignesSons.map((l) => ({
        id: l.id,
        nom: l.nom,
        etiquette: l.prive ? <Pastille sens="neutre">Privé</Pastille> : undefined,
        marques: l.type,
        taille: taille(l.libere),
        tailleNote: l.partage ? 'fichier partagé avec un son conservé' : undefined,
        attenue: l.partage,
        detail: l.sections === 0 ? '—' : l.sections === 1 ? 'Portée par 1 section' : `Portée par ${l.sections} sections`,
      })),
    },
    {
      id: 'fichiers',
      titre: 'Fichiers inutilisés',
      entetes: { taille: 'Libère' },
      vide: 'Aucun fichier inutilisé.',
      lignes: lignesFichiers.map((l, i) => ({
        id: l.id,
        nom: `Fichier inutilisé ${i + 1}`,
        sansNom: true,
        taille: taille(l.libere),
      })),
    },
  ];

  let corps;
  if (lecture === 'chargement') corps = <ChargementListe texte="Chargement de la purge…" />;
  else if (lecture === 'erreur') corps = <ErreurChargement texte="Impossible de charger la purge." onReessayer={() => void charger()} />;
  else if (lignes.length === 0) corps = <p className="note-admin">Aucun son à purger</p>;
  else {
    corps = (
      <ListeCochable
        groupes={groupes}
        coches={coches}
        onBascule={bascule}
        verrouille={efface || perdue}
        resume={choisies.length === 0 ? 'Rien de coché' : `${decompte(nSons, nFichiers)} ${choisies.length === 1 ? 'coché' : 'cochés'} — ${taille(libere)} libérés`}
        bouton="Effacer les sons cochés"
        onAction={() => setConfirmation(true)}
        pied={
          suivant ? (
            <div className="lc-suite">
              <Bouton petit enCours={suite} onClick={() => void chargerSuite()}>
                Charger la suite
              </Bouton>
            </div>
          ) : undefined
        }
      />
    );
  }

  return (
    <section className="panneau purge-sons" aria-labelledby="purge-sons-titre">
      <h2 id="purge-sons-titre">Purge des sons</h2>
      <p className="note-admin">Ce qui n’est plus dans aucune bibliothèque. Chaque case part décochée : cochez ce que vous effacez.</p>
      {corps}
      <p className="note-admin" role="status" aria-live="polite">
        {etat}
      </p>
      {confirmation && (
        <BoiteDialogue
          titre={`Effacer ${decompte(nSons, nFichiers)}, ${taille(libere)} ?`}
          texte={`${nSons > 0 && sections > 0 ? `Les sons restent sous leur nom comme « son manquant » dans les ${sections} ${sections === 1 ? 'section qui les porte' : 'sections qui les portent'}. ` : ''}Un fichier effacé ne se rattrape pas.`}
          action="Effacer"
          onConfirmer={() => void effacer()}
          onFermer={() => setConfirmation(false)}
        />
      )}
    </section>
  );
}
