import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import { Bouton, Champ } from './composants';
import './bloc-categorie.css';

export interface ValeurBloc {
  id: number;
  nom: string;
  sons: number;
}

export interface CategorieBloc {
  id: number;
  nom: string;
  valeurs: ValeurBloc[];
}

/** An action that answers with the text of its refusal (shown under the field), or nothing when it went through. */
type Action = (nom: string) => Promise<string | undefined>;

export const compteSons = (n: number) => (n > 1 ? `${n} sons` : `${n} son`);
const compteValeurs = (n: number) => (n > 1 ? `${n} valeurs` : `${n} valeur`);

/** The name of a row; « Renommer » swaps it for a field in place (Enter saves, Escape cancels, the focus comes back). */
function NomRenommable({
  nom,
  objet,
  desactive,
  onRenommer,
  onRetirer,
  detail,
  titre,
}: {
  nom: string;
  objet: string;
  desactive: boolean;
  onRenommer: Action;
  onRetirer: () => void;
  detail: string;
  titre?: boolean;
}) {
  const [edition, setEdition] = useState(false);
  const [saisie, setSaisie] = useState(nom);
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);
  const renommer = useRef<HTMLButtonElement>(null);
  const champ = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (edition) champ.current?.querySelector('input')?.focus();
  }, [edition]);

  const fermer = () => {
    setEdition(false);
    setErreur(undefined);
    queueMicrotask(() => renommer.current?.focus());
  };
  const valider = async () => {
    if (envoi) return;
    setEnvoi(true);
    const refus = await onRenommer(saisie);
    setEnvoi(false);
    if (refus) setErreur(refus);
    else fermer();
  };
  const touche = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void valider();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setSaisie(nom);
      fermer();
    }
  };

  return (
    <>
      {edition ? (
        <div className="bloc-nom-edition" ref={champ} onKeyDown={touche}>
          <Champ
            etiquette={`Nouveau nom de ${objet}`}
            value={saisie}
            maxLength={80}
            erreur={erreur}
            onChange={(e: { target: { value: string } }) => setSaisie(e.target.value)}
          />
        </div>
      ) : (
        <span className={titre ? 'bloc-nom bloc-titre' : 'bloc-nom'} title={nom} role={titre ? 'heading' : undefined} aria-level={titre ? 3 : undefined} tabIndex={titre ? -1 : undefined} data-titre={titre ? 'oui' : undefined}>
          {nom}
        </span>
      )}
      {!titre && <span className="bloc-detail">{detail}</span>}
      <span className="bloc-actions">
        {edition ? (
          <>
            <Bouton petit variante="principal" ecrit enCours={envoi} disabled={desactive} onClick={() => void valider()}>
              Enregistrer
            </Bouton>
            <Bouton
              petit
              onClick={() => {
                setSaisie(nom);
                fermer();
              }}
            >
              Annuler
            </Bouton>
          </>
        ) : (
          <>
            <button
              type="button"
              ref={renommer}
              className="bouton neutre petit"
              aria-label={`Renommer ${objet}`}
              aria-disabled={desactive || undefined}
              onClick={() => {
                if (desactive) return;
                setSaisie(nom);
                setEdition(true);
              }}
            >
              Renommer
            </button>
            <Bouton petit variante="danger" ecrit disabled={desactive} aria-label={`Retirer ${objet}`} onClick={onRetirer}>
              Retirer
            </Bouton>
          </>
        )}
      </span>
    </>
  );
}

/** A field with its button, used for « Ajouter une valeur » and « Ajouter une catégorie »; the entry stays on a refusal. */
export function AjoutNom({ etiquette, bouton, desactive, onAjouter }: { etiquette: string; bouton: string; desactive: boolean; onAjouter: Action }) {
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);
  const valider = async () => {
    if (envoi) return;
    setEnvoi(true);
    const refus = await onAjouter(saisie);
    setEnvoi(false);
    setErreur(refus);
    if (!refus) setSaisie('');
  };
  return (
    <form
      className="bloc-ajout"
      noValidate
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setErreur(undefined);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void valider();
      }}
    >
      <Champ etiquette={etiquette} placeholder={etiquette} value={saisie} maxLength={80} erreur={erreur} onChange={(e: { target: { value: string } }) => { setSaisie(e.target.value); setErreur(undefined); }} />
      <Bouton variante="principal" petit ecrit enCours={envoi} disabled={desactive} onClick={() => void valider()}>
        {bouton}
      </Bouton>
    </form>
  );
}

/**
 * Category block of the sound tags (E-37): a header (name, number of values, « Renommer », « Retirer »), the values as
 * rows, and « Ajouter une valeur » at the foot. A `section` titled by the category; the values in a `ul`.
 */
export function BlocCategorie({
  categorie,
  desactive,
  onRenommerCategorie,
  onRetirerCategorie,
  onRenommerValeur,
  onRetirerValeur,
  onAjouterValeur,
}: {
  categorie: CategorieBloc;
  desactive: boolean;
  onRenommerCategorie: Action;
  onRetirerCategorie: () => void;
  onRenommerValeur: (valeur: ValeurBloc, nom: string) => Promise<string | undefined>;
  onRetirerValeur: (valeur: ValeurBloc) => void;
  onAjouterValeur: Action;
}) {
  const { valeurs } = categorie;
  return (
    <section className="bloc-categorie" aria-label={categorie.nom} data-categorie={categorie.id}>
      <header className="bloc-entete">
        <NomRenommable
          titre
          nom={categorie.nom}
          objet={`la catégorie ${categorie.nom}`}
          desactive={desactive}
          onRenommer={onRenommerCategorie}
          onRetirer={onRetirerCategorie}
          detail=""
        />
        <span className="bloc-detail bloc-entete-compte">{compteValeurs(valeurs.length)}</span>
      </header>
      {valeurs.length === 0 ? (
        <p className="bloc-categorie-vide">Aucune valeur.</p>
      ) : (
        <ul className="bloc-valeurs">
          {valeurs.map((v) => (
            <li key={v.id} className="bloc-valeur">
              <NomRenommable
                nom={v.nom}
                objet={`la valeur ${v.nom}`}
                desactive={desactive}
                onRenommer={(nom) => onRenommerValeur(v, nom)}
                onRetirer={() => onRetirerValeur(v)}
                detail={compteSons(v.sons)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="bloc-pied">
        <AjoutNom etiquette="Nouvelle valeur" bouton="Ajouter" desactive={desactive} onAjouter={onAjouterValeur} />
      </div>
    </section>
  );
}
