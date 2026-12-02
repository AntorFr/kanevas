import { useEffect, useId, useRef, useState } from 'react';

import { lire } from '../api';
import { Champ } from './composants';
import './liste-liens.css';
import './champ-compte.css';

const DELAI_MS = 200;
const MAX_LIGNES = 8;

/**
 * The account identifier field (B-121). With `urlSuggestions` it is a combobox over the accounts that route
 * proposes for the typed prefix; without it, the plain `Champ`. The text stays free: a suggestion only fills it.
 */
export function ChampCompte({
  etiquette,
  value,
  onChange,
  urlSuggestions,
  ...reste
}: {
  etiquette: string;
  value: string;
  onChange: (valeur: string) => void;
  urlSuggestions?: string;
} & Record<string, unknown>) {
  const idListe = useId();
  const [propositions, setPropositions] = useState<string[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const dernier = useRef(0);
  const choisi = useRef<string | null>(null);

  useEffect(() => {
    if (!urlSuggestions) return;
    const n = ++dernier.current;
    const q = value.trim();
    if (q === '' || choisi.current === value) {
      setPropositions([]);
      return;
    }
    const minuteur = setTimeout(() => {
      lire<{ comptes: { username: string }[] }>(`${urlSuggestions}?q=${encodeURIComponent(q)}`).then(
        (r) => {
          // The last request sent wins: an older answer arriving late is dropped.
          if (n !== dernier.current) return;
          setPropositions(r.comptes.slice(0, MAX_LIGNES).map((c) => c.username));
          setActif(-1);
        },
        () => {
          if (n === dernier.current) setPropositions([]); // silent failure: the field stays free
        },
      );
    }, DELAI_MS);
    return () => clearTimeout(minuteur);
  }, [value, urlSuggestions]);

  if (!urlSuggestions) {
    return <Champ etiquette={etiquette} value={value} onChange={(e: { target: { value: string } }) => onChange(e.target.value)} {...reste} />;
  }

  const affiche = ouvert && propositions.length > 0;
  function choisir(v: string) {
    choisi.current = v;
    onChange(v);
    setPropositions([]);
    setActif(-1);
  }

  return (
    <div className="champ champ-compte">
      <Champ
        etiquette={etiquette}
        value={value}
        {...reste}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={affiche ? true : undefined}
        aria-controls={affiche ? idListe : undefined}
        aria-activedescendant={affiche && actif >= 0 ? `${idListe}-${actif}` : undefined}
        autoComplete="off"
        onChange={(e: { target: { value: string } }) => {
          choisi.current = null;
          setOuvert(true);
          onChange(e.target.value);
        }}
        onFocus={() => setOuvert(true)}
        onBlur={() => setOuvert(false)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (propositions.length === 0) return;
            e.preventDefault();
            if (!affiche) {
              setOuvert(true);
              return;
            }
            const pas = e.key === 'ArrowDown' ? 1 : -1;
            setActif(actif < 0 ? (pas > 0 ? 0 : propositions.length - 1) : (actif + pas + propositions.length) % propositions.length);
          } else if (e.key === 'Enter' && affiche && actif >= 0) {
            e.preventDefault();
            choisir(propositions[actif]!);
          } else if (e.key === 'Escape' && affiche) {
            e.preventDefault();
            setOuvert(false);
          }
        }}
      />
      {affiche && (
        <div className="liste-liens liste-comptes" id={idListe} role="listbox" aria-label="Comptes proposés">
          {propositions.map((nom, i) => (
            <div
              key={nom}
              id={`${idListe}-${i}`}
              role="option"
              className="option"
              aria-selected={i === actif}
              onMouseDown={(e) => {
                e.preventDefault();
                choisir(nom);
              }}
            >
              <span className="titre-option" title={nom}>{nom}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
