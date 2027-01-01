// The links of a profile or of a ship to the lore: the sheet it IS (one at most) and those it belongs to. A link is the key of
// a sheet; the page shows its title and never the key alone, unless no sheet answers to it any more.
import { Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { Bouton, BoutonIcone, Champ } from '../../../../ui';
import { ListeLiens, classerParTitre, type FicheLien, type RechercheLiens } from '../../../../ui/liste-liens';
import type { AccesCatalogues, FicheNommee } from './acces';

/** The sheets behind keys, as they are read: absent while asked, `null` for a key that names none. */
export function useFiches(acces: AccesCatalogues, cles: readonly string[]): [ReadonlyMap<string, FicheNommee | null>, (f: FicheNommee) => void] {
  const [lues, setLues] = useState<ReadonlyMap<string, FicheNommee | null>>(new Map());
  const demandees = useRef(new Set<string>());
  const poser = (cle: string, f: FicheNommee | null) => setLues((m) => new Map(m).set(cle, f));
  const voulues = [...new Set(cles)].join('\n');
  useEffect(() => {
    for (const cle of voulues.split('\n')) {
      if (cle === '' || demandees.current.has(cle)) continue;
      demandees.current.add(cle);
      // A read that fails says nothing of the sheet: it is asked again at the next change.
      acces.lireFiche(cle).then((f) => poser(cle, f), () => { demandees.current.delete(cle); });
    }
  }, [acces, voulues]);
  return [lues, (f) => { demandees.current.add(f.cle); poser(f.cle, f); }];
}

/** The title of a linked sheet, as a link to it. */
export function NomFiche({ univers, cle, fiches }: { univers: number; cle: string; fiches: ReadonlyMap<string, FicheNommee | null> }) {
  const f = fiches.get(cle);
  if (f) return <Link to={`/univers/${univers}/fiche/${f.id}`}>{f.titre}</Link>;
  return <span className="cat-perdu">{f === null ? `${cle} (fiche introuvable)` : cle}</span>;
}

/** The search of a sheet by title, opened by a button and closed by a choice. */
function ChoixFiche({ acces, ajout, exclues, onChoisir }: { acces: AccesCatalogues; ajout: string; exclues: readonly string[]; onChoisir: (f: FicheNommee) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState('');
  const [courant, setCourant] = useState(0);
  const [etat, setEtat] = useState<RechercheLiens>({ etat: 'cours' });
  const [essai, setEssai] = useState(0);
  const id = useId();
  const exclu = exclues.join('\n');
  useEffect(() => {
    if (!ouvert) return;
    let actif = true;
    setEtat({ etat: 'cours' });
    // Typing asks once it rests, as the list opened by `[[`.
    const minuteur = setTimeout(() => {
      acces.chercherFiches(texte).then(
        (p) => { if (actif) { setCourant(0); setEtat({ etat: 'ok', fiches: classerParTitre(p.fiches.filter((f) => !exclu.split('\n').includes(f.cle)), texte), plus: p.plus }); } },
        () => { if (actif) setEtat({ etat: 'erreur' }); },
      );
    }, 120);
    return () => { actif = false; clearTimeout(minuteur); };
  }, [acces, ouvert, texte, exclu, essai]);
  if (!ouvert) return <Bouton petit variante="fantome" icone={Plus} onClick={() => { setTexte(''); setOuvert(true); }}>{ajout}</Bouton>;
  const fiches = etat.etat === 'ok' ? etat.fiches : [];
  // The list hands back the very object it was given: the key came with it.
  const choisir = (f: FicheLien | undefined) => { if (f) { setOuvert(false); onChoisir(f as FicheNommee); } };
  return (
    <div className="cat-choix-fiche">
      <Champ
        etiquette="Chercher une fiche" autoFocus value={texte} role="combobox" aria-expanded aria-controls={id} aria-activedescendant={fiches[courant] ? `${id}-${courant}` : undefined} autoComplete="off"
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTexte(e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Escape') setOuvert(false);
          else if (e.key === 'Enter') choisir(fiches[courant]);
          else if (e.key === 'ArrowDown') setCourant((c) => Math.min(fiches.length - 1, c + 1));
          else if (e.key === 'ArrowUp') setCourant((c) => Math.max(0, c - 1));
          else return;
          e.preventDefault();
        }}
      />
      <ListeLiens id={id} recherche={etat} courant={courant} onCourant={setCourant} onChoisir={choisir} onReessayer={() => setEssai((n) => n + 1)} />
      <Bouton petit variante="fantome" onClick={() => setOuvert(false)}>Fermer</Bouton>
    </div>
  );
}

/** One link, or several. */
export function ChampFiches({ univers, acces, titre, aide, cles, unique, fiches, retenir, onChange, erreur }: {
  univers: number; acces: AccesCatalogues; titre: string; aide: string; cles: readonly string[]; unique?: boolean;
  fiches: ReadonlyMap<string, FicheNommee | null>; retenir: (f: FicheNommee) => void; onChange: (cles: string[]) => void; erreur?: string;
}) {
  const id = useId();
  return (
    <div className="cat-liens" role="group" aria-labelledby={id}>
      <p className="cat-cadre-titre" id={id}>{titre}</p>
      <p className="cat-aide">{aide}</p>
      {cles.length > 0 && (
        <ul>
          {cles.map((cle) => (
            <li key={cle}>
              <NomFiche univers={univers} cle={cle} fiches={fiches} />
              <BoutonIcone icone={X} etiquette={`Retirer le lien vers « ${fiches.get(cle)?.titre ?? cle} »`} infobulle="Retirer le lien" onClick={() => onChange(cles.filter((c) => c !== cle))} />
            </li>
          ))}
        </ul>
      )}
      {erreur !== undefined && <p className="cat-faute" role="alert">Erreur : {erreur}</p>}
      {(!unique || cles.length === 0) && <ChoixFiche acces={acces} ajout={unique ? 'Choisir la fiche' : 'Rattacher à une fiche'} exclues={cles} onChoisir={(f) => { retenir(f); onChange([...cles, f.cle]); }} />}
    </div>
  );
}
