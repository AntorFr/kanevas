import { useEffect, useId, useRef, useState } from 'react';

import { lire } from '../api';
import { Champ } from './composants';
import './liste-liens.css';
import './champ-compte.css';

const DELAI_MS = 200;
const MAX_LIGNES = 8;

/** A proposed account; an add sends both back as received (AD-connexion-7). */
export type CompteChoisi = { compteId: number; nom: string };

/**
 * The account identifier field (B-156). With `urlSuggestions` it is a combobox over the accounts that route
 * proposes for the typed prefix; without it, the plain `Champ`. The text stays free: a suggestion only fills it.
 */
export function ChampCompte({
  etiquette,
  value,
  onChange,
  urlSuggestions,
  onChoix,
  aide,
  ...reste
}: {
  etiquette: string;
  value: string;
  onChange: (valeur: string) => void;
  urlSuggestions?: string;
  /** The suggestion picked, `null` as soon as the text is typed again. */
  onChoix?: (compte: CompteChoisi | null) => void;
  /** Help text under the field. */
  aide?: string;
} & Record<string, unknown>) {
  const idListe = useId();
  const [propositions, setPropositions] = useState<CompteChoisi[]>([]);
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
      lire<{ comptes: CompteChoisi[] }>(`${urlSuggestions}?q=${encodeURIComponent(q)}`).then(
        (r) => {
          // The last request sent wins: an older answer arriving late is dropped.
          if (n !== dernier.current) return;
          setPropositions(r.comptes.slice(0, MAX_LIGNES));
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
    return (
      <div className="champ champ-compte">
        <Champ etiquette={etiquette} value={value} onChange={(e: { target: { value: string } }) => onChange(e.target.value)} {...reste} />
        {aide && <p className="aide-champ">{aide}</p>}
      </div>
    );
  }

  const affiche = ouvert && propositions.length > 0;
  function choisir(c: CompteChoisi) {
    choisi.current = c.nom;
    onChange(c.nom);
    onChoix?.(c);
    setPropositions([]);
    setActif(-1);
  }

  return (
    <div className="champ champ-compte">
      {/* The panel hangs from the field, above the help text. */}
      <div className="ancre-comptes">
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
            onChoix?.(null);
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
            {propositions.map(({ compteId, nom }, i) => (
              <div
                key={compteId}
                id={`${idListe}-${i}`}
                role="option"
                className="option"
                aria-selected={i === actif}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choisir({ compteId, nom });
                }}
              >
                <span className="titre-option" title={nom}>{nom}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {aide && <p className="aide-champ">{aide}</p>}
    </div>
  );
}
