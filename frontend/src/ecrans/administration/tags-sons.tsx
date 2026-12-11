import { useCallback, useEffect, useRef, useState } from 'react';

import { appeler, ErreurApi, lire, useConnexionPerdue } from '../../api';
import { AjoutNom, BlocCategorie, BoiteDialogue, Bouton, ChargementListe, ErreurChargement, EtatVide, PageIntrouvable, type CategorieBloc, type ValeurBloc } from '../../ui';

const BASE = '/api/instance/sons';
const NOM_PRIS = 'Ce nom existe déjà.';
const NOM_INVALIDE = 'Entre 1 et 40 caractères.';

type Cible =
  | { genre: 'valeur'; id: number; nom: string; categorie: string }
  | { genre: 'categorie'; id: number; nom: string; valeurs: number };

interface Retrait {
  cible: Cible;
  etat: 'comptage' | 'ok' | 'illisible' | 'disparu';
  /** The count the window shows (and sends back as `?compte=N`). */
  compte?: number;
  note?: string;
  envoi?: boolean;
}

const urlCompte = (c: Cible) => `${BASE}/${c.genre === 'valeur' ? 'valeurs' : 'categories'}/${c.id}/compte`;
const urlCible = (c: Cible) => `${BASE}/${c.genre === 'valeur' ? 'valeurs' : 'categories'}/${c.id}`;

async function lireCompte(c: Cible): Promise<number> {
  return (await lire<{ sons: number }>(urlCompte(c))).sons;
}

function phrase(c: Cible, n: number): string {
  if (n === 0) return c.genre === 'valeur' ? 'Aucun son ne la porte.' : 'Aucun son ne porte une de ses valeurs.';
  if (c.genre === 'valeur') return n === 1 ? '1 son la porte ; il la perd, rien d’autre ne change.' : `${n} sons la portent ; ils la perdent, rien d’autre ne change.`;
  return n === 1
    ? '1 son porte au moins une de ses valeurs ; il les perd, rien d’autre ne change.'
    : `${n} sons portent au moins une de ses valeurs ; ils les perdent, rien d’autre ne change.`;
}

function titre(c: Cible): string {
  if (c.genre === 'valeur') return `Retirer la valeur « ${c.nom} » de la catégorie « ${c.categorie} » ?`;
  return `Retirer la catégorie « ${c.nom} » et ${c.valeurs === 1 ? 'sa valeur' : `ses ${c.valeurs} valeurs`} ?`;
}

/** Reads a refusal of a name (409 taken, 400 length) as the text under the field; anything else is thrown back. */
function refusDeNom(e: unknown): string | undefined {
  if (e instanceof ErreurApi && (e.code === 'nom_existant' || e.statut === 409)) return NOM_PRIS;
  if (e instanceof ErreurApi && e.statut === 400) return NOM_INVALIDE;
  return undefined;
}

/** E-5 panel « Tags de sons » (E-37, B-125): categories and values of the generic sound tags. Instance admin only. */
export function TagsSons() {
  const perdue = useConnexionPerdue();
  const [categories, setCategories] = useState<CategorieBloc[] | null>(null);
  const [lecture, setLecture] = useState<'chargement' | 'ok' | 'erreur' | 'introuvable'>('chargement');
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState(false);
  const [retrait, setRetrait] = useState<Retrait | null>(null);
  const racine = useRef<HTMLElement>(null);

  const charger = useCallback(async () => {
    setOccupe(true);
    try {
      const r = await lire<{ categories: CategorieBloc[] }>(`${BASE}/tags`);
      setCategories(r.categories);
      setLecture('ok');
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) setLecture('introuvable');
      else setLecture((l) => (l === 'ok' ? l : 'erreur'));
    } finally {
      setOccupe(false);
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  /** A write: reloads on success; a name refusal becomes the text under the field; the rest is « L'action n'a pas abouti ». */
  const ecrire = async (methode: string, chemin: string, corps: unknown): Promise<string | undefined> => {
    setEchec(false);
    try {
      await appeler(methode, chemin, corps);
    } catch (e) {
      const refus = refusDeNom(e);
      if (refus) return refus;
      if (e instanceof ErreurApi && e.statut === 404) await charger();
      else if (!(e instanceof ErreurApi && e.statut === 0)) setEchec(true);
      return e instanceof ErreurApi && e.statut === 0 ? 'Connexion perdue.' : e instanceof ErreurApi && e.statut === 404 ? 'Cet élément n’existe plus.' : 'L’action n’a pas abouti. Réessayez.';
    }
    await charger();
    return undefined;
  };

  const ouvrir = async (cible: Cible) => {
    setRetrait({ cible, etat: 'comptage' });
    try {
      const compte = await lireCompte(cible);
      setRetrait((r) => (r && r.cible === cible ? { cible, etat: 'ok', compte } : r));
    } catch (e) {
      const disparu = e instanceof ErreurApi && e.statut === 404;
      setRetrait((r) => (r && r.cible === cible ? { cible, etat: disparu ? 'disparu' : 'illisible' } : r));
      if (disparu) void charger();
    }
  };

  const confirmer = async () => {
    if (!retrait || retrait.etat !== 'ok' || retrait.compte === undefined) return;
    const { cible, compte } = retrait;
    setRetrait({ ...retrait, envoi: true });
    try {
      // The count is read again at the click: if it moved, the window shows the new one and asks again.
      const frais = await lireCompte(cible);
      if (frais !== compte) {
        setRetrait({ cible, etat: 'ok', compte: frais, note: `Le compte a changé : ${frais === 1 ? '1 son' : `${frais} sons`}.` });
        return;
      }
      await appeler('DELETE', `${urlCible(cible)}?compte=${compte}`);
      setRetrait(null);
      await charger();
      racine.current?.querySelector<HTMLElement>('[data-titre="oui"]')?.focus();
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 409 && e.code === 'compte_change' && typeof e.details?.compte === 'number') {
        const n = e.details.compte;
        setRetrait({ cible, etat: 'ok', compte: n, note: `Le compte a changé : ${n === 1 ? '1 son' : `${n} sons`}.` });
      } else if (e instanceof ErreurApi && e.statut === 404) {
        setRetrait({ cible, etat: 'disparu' });
        void charger();
      } else if (e instanceof ErreurApi && e.statut === 0) {
        setRetrait({ cible, etat: 'ok', compte });
      } else {
        setRetrait({ cible, etat: 'illisible', note: 'L’action n’a pas abouti. Réessayez.' });
      }
    }
  };

  if (lecture === 'introuvable') return <PageIntrouvable />;

  let corps;
  if (lecture === 'chargement') corps = <ChargementListe texte="Chargement des tags…" />;
  else if (lecture === 'erreur') corps = <ErreurChargement texte="Impossible de charger les tags." onReessayer={() => void charger()} />;
  else {
    const liste = categories ?? [];
    const inactif = occupe || perdue;
    corps = (
      <div aria-busy={occupe || undefined}>
        {liste.length === 0 ? (
          <EtatVide titre="Aucune catégorie. Les sons n’ont pas de tags génériques." />
        ) : (
          liste.map((c) => (
            <BlocCategorie
              key={c.id}
              categorie={c}
              desactive={inactif}
              onRenommerCategorie={(nom) => ecrire('PATCH', `${BASE}/categories/${c.id}`, { nom })}
              onRetirerCategorie={() => void ouvrir({ genre: 'categorie', id: c.id, nom: c.nom, valeurs: c.valeurs.length })}
              onRenommerValeur={(v: ValeurBloc, nom) => ecrire('PATCH', `${BASE}/valeurs/${v.id}`, { nom })}
              onRetirerValeur={(v) => void ouvrir({ genre: 'valeur', id: v.id, nom: v.nom, categorie: c.nom })}
              onAjouterValeur={(nom) => ecrire('POST', `${BASE}/valeurs`, { categorieId: c.id, nom })}
            />
          ))
        )}
        <AjoutNom etiquette="Nouvelle catégorie" bouton="Ajouter une catégorie" desactive={inactif} onAjouter={(nom) => ecrire('POST', `${BASE}/categories`, { nom })} />
        {echec && <p role="alert" className="note-admin">L’action n’a pas abouti. Réessayez.</p>}
      </div>
    );
  }

  const fenetre = retrait && fenetreRetrait(retrait, setRetrait, ouvrir, confirmer);

  return (
    <section className="panneau tags-sons" aria-labelledby="tags-sons-titre" ref={racine}>
      <h2 id="tags-sons-titre">Tags de sons</h2>
      <p className="note-admin">Les tags génériques des sons : ceux des filtres de la bibliothèque et de la bibliothèque globale.</p>
      {corps}
      {fenetre}
    </section>
  );
}

function fenetreRetrait(
  r: Retrait,
  set: (r: Retrait | null) => void,
  rouvrir: (c: Cible) => Promise<void>,
  confirmer: () => Promise<void>,
) {
  const fermer = () => set(null);
  if (r.etat === 'disparu') {
    return <BoiteDialogue titre={titre(r.cible)} texte={r.cible.genre === 'valeur' ? 'Cette valeur n’existe plus.' : 'Cette catégorie n’existe plus.'} onConfirmer={fermer} onFermer={fermer} />;
  }
  if (r.etat === 'illisible') {
    return (
      <BoiteDialogue titre={titre(r.cible)} texte={r.note ?? 'Impossible de compter les sons touchés.'} action="Retirer" desactive onConfirmer={() => undefined} onFermer={fermer}>
        <Bouton onClick={() => void rouvrir(r.cible)}>Réessayer</Bouton>
      </BoiteDialogue>
    );
  }
  const compte = r.etat === 'ok' && r.compte !== undefined ? r.compte : undefined;
  return (
    <BoiteDialogue
      titre={titre(r.cible)}
      texte={compte === undefined ? 'Comptage…' : `${r.note ? `${r.note} ` : ''}${phrase(r.cible, compte)}`}
      action="Retirer"
      desactive={compte === undefined}
      enCours={r.envoi}
      onConfirmer={() => void confirmer()}
      onFermer={fermer}
    />
  );
}
