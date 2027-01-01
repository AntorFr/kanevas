import { Ellipsis, Link2, Pencil, Shield, Sparkles, UserRound, UsersRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { appeler, lire, useConnexionPerdue } from '../../../api';
import { Avatar, BoiteDialogue, Bouton, Champ, ChargementListe, ErreurChargement, Fenetre, ListeChoix, Menu, useToasts, type EntreeMenu } from '../../../ui';
import { ListeLiens, classerParTitre, type FicheLien, type RechercheLiens } from '../../../ui/liste-liens';
import { EchecDialogue } from './EchecDialogue';
import { Identite } from './Identite';
import { sansProgression, useSoumission } from './soumission';
import type { VuePersonnage } from './types';

const adresseListe = (universId: number) => `/univers/${universId}/outils/swn/personnages`;

interface Contexte {
  universId: number;
  suffixe: string;
  vue: VuePersonnage;
  /** The character's view after a write: the page shows it at once. */
  onVue: (v: VuePersonnage) => void;
  /** An address that answers 404 now (the rights moved): the page says « Page introuvable. ». */
  onIntrouvable: () => void;
  /** A gesture refused for want of a level progression: the page reads the character again and says why. */
  onRelire: () => void;
}

type Dialogue = null | 'xp' | 'joueur' | 'fiche' | 'identite' | 'supprimer';

/** E-45 managed: the GM's menu and the « ⋯ » menu of the header, and the dialogs they open. */
export function Gestes(c: Contexte) {
  const { vue } = c;
  const perdue = useConnexionPerdue();
  const [ouvert, setOuvert] = useState<Dialogue>(null);
  const base = `/api/univers/${c.universId}/outils/swn/personnages/${vue.id}`;
  const d = vue.droits;
  const menuMj = d.xp || d.lier || d.libre;
  const menuPlus = d.identite || d.supprimer;
  if (!menuMj && !menuPlus) return null;

  const basculerLibre = (libre: boolean) => {
    appeler<VuePersonnage>('PUT', `${base}/libre`, { libre, version: vue.version }).then(c.onVue, (e: unknown) => (sansProgression(e) ? c.onRelire() : c.onIntrouvable()));
  };

  const entreesMj: EntreeMenu[] = [
    ...(d.xp ? [{ libelle: 'Donner de l’XP…', icone: Sparkles, onChoisir: () => setOuvert('xp') } as EntreeMenu] : []),
    ...(d.lier ? [{ libelle: 'Qui joue ce personnage ?', icone: UsersRound, valeur: vue.joueur?.nom ?? 'Sans joueur', onChoisir: () => setOuvert('joueur') } as EntreeMenu] : []),
    ...(d.libre ? [{ libelle: 'Modification libre', icone: Pencil, impossible: perdue, interrupteur: { actif: vue.libre, onBasculer: basculerLibre } } as EntreeMenu] : []),
    ...(d.lier ? [{ libelle: 'Relier à une fiche de la base…', ...(vue.ficheDeLaBase ? { valeur: vue.ficheDeLaBase.titre } : {}), icone: Link2, onChoisir: () => setOuvert('fiche') } as EntreeMenu] : []),
  ];
  const entreesPlus: EntreeMenu[] = [
    ...(d.identite ? [{ libelle: 'Modifier l’identité…', icone: UserRound, onChoisir: () => setOuvert('identite') } as EntreeMenu] : []),
    ...(d.supprimer ? [{ libelle: 'Supprimer le personnage…', danger: true, icone: X, onChoisir: () => setOuvert('supprimer') } as EntreeMenu] : []),
  ];
  const fermer = () => setOuvert(null);

  return (
    <div className="personnage-gestes">
      {menuMj && <Menu etiquette="Menu du MJ" declencheur="Menu du MJ" icone={Shield} varianteDeclencheur="mj" entrees={entreesMj} />}
      {menuPlus && <Menu etiquette="Plus d’actions" icone={Ellipsis} entrees={entreesPlus} />}
      {ouvert === 'xp' && <DialogueXp {...c} base={base} onFermer={fermer} />}
      {ouvert === 'joueur' && <DialogueJoueur {...c} base={base} onFermer={fermer} />}
      {ouvert === 'fiche' && <FenetreFiche {...c} base={base} onFermer={fermer} />}
      {ouvert === 'identite' && <Identite {...c} base={base} onFermer={fermer} />}
      {ouvert === 'supprimer' && <DialogueSupprimer {...c} base={base} onFermer={fermer} />}
    </div>
  );
}

type Props = Contexte & { base: string; onFermer: () => void };

/** Reloads the view under a dialog that met a conflict: the dialog stays, its values start again from the sheet. */
function useRecharger(c: Props) {
  return () => lire<VuePersonnage>(`${c.base}${c.suffixe}`).then(c.onVue, () => c.onIntrouvable());
}

function DialogueXp(c: Props) {
  const s = useSoumission(c.onIntrouvable, c.onRelire);
  const recharger = useRecharger(c);
  const [saisie, setSaisie] = useState('');
  const texte = saisie.trim().replace('−', '-');
  const entier = /^[+-]?\d{1,7}$/.test(texte) ? Number(texte) : null;
  const resultat = entier === null ? null : c.vue.xp + entier;
  let erreur: string | undefined;
  if (texte !== '' && (entier === null || entier === 0)) erreur = 'Saisissez un nombre entier.';
  else if (resultat !== null && resultat < 0) erreur = 'L’expérience ne peut pas descendre sous 0.';
  const valide = entier !== null && entier !== 0 && resultat !== null && resultat >= 0;
  const donner = () =>
    s.lancer(async () => {
      c.onVue(await appeler<VuePersonnage>('POST', `${c.base}/xp`, { ajout: entier, version: c.vue.version }));
      c.onFermer();
    });
  const refus = s.echec?.champ === 'ajout' ? s.echec.texte : undefined;
  return (
    <BoiteDialogue
      formulaire
      focusChamp
      variante="principale"
      icone={Shield}
      titre="Donner de l’XP"
      texte="Un nombre entier, négatif pour corriger."
      action="Donner"
      enCours={s.enCours}
      desactive={!valide}
      onConfirmer={() => void donner()}
      onFermer={c.onFermer}
    >
      <Champ
        etiquette="Expérience"
        inputMode="numeric"
        autoComplete="off"
        value={saisie}
        erreur={erreur ?? refus}
        placeholder="3"
        onChange={(e: { target: { value: string } }) => setSaisie(e.target.value)}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter' && valide && !s.enCours) void donner();
        }}
      />
      <p aria-live="polite" className="personnage-xp-resultat">{resultat !== null && !erreur ? `XP ${c.vue.xp} → ${resultat}` : ''}</p>
      <EchecDialogue echec={s.echec} onRecharger={() => void recharger()} onReessayer={() => void donner()} />
    </BoiteDialogue>
  );
}

interface MembreUnivers { compteId: number; username: string; role: 'mj' | 'joueur' }

function DialogueJoueur(c: Props) {
  const s = useSoumission(c.onIntrouvable, c.onRelire);
  const recharger = useRecharger(c);
  const [membres, setMembres] = useState<MembreUnivers[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const actuel = membres?.find((m) => m.username === c.vue.joueur?.nom);
  const [choix, setChoix] = useState<string | null>(null);

  useEffect(() => {
    let actif = true;
    setMembres(null);
    setErreur(false);
    lire<MembreUnivers[]>(`/api/univers/${c.universId}/membres`).then(
      (m) => actif && setMembres(m),
      () => actif && setErreur(true),
    );
    return () => {
      actif = false;
    };
  }, [c.universId, essai]);

  const selection = choix ?? (actuel ? String(actuel.compteId) : 'personne');
  const enregistrer = () =>
    s.lancer(async () => {
      c.onVue(await appeler<VuePersonnage>('PUT', `${c.base}/joueur`, { compteId: selection === 'personne' ? null : Number(selection) }));
      c.onFermer();
    });
  return (
    <BoiteDialogue
      formulaire
      variante="principale"
      icone={UserRound}
      titre="Qui joue ce personnage ?"
      texte="Le joueur lié le joue et en change l’identité ; les MJ y gardent la main."
      action="Enregistrer"
      enCours={s.enCours}
      desactive={membres === null}
      onConfirmer={() => void enregistrer()}
      onFermer={c.onFermer}
    >
      {erreur && <ErreurChargement texte="Impossible de charger les membres." onReessayer={() => setEssai((n) => n + 1)} />}
      {!erreur && membres === null && <ChargementListe texte="Chargement des membres…" />}
      {membres && (
        <ListeChoix
          etiquette="Joueur"
          selection={selection}
          onChoisir={setChoix}
          groupes={[
            {
              options: [
                ...membres.map((m) => ({
                  id: String(m.compteId),
                  libelle: m.username,
                  secondaire: m.role === 'mj' ? 'MJ de l’univers' : 'joueuse de l’univers',
                  vignette: <Avatar nom={m.username} taille="moyen" />,
                  ...(actuel?.compteId === m.compteId ? { pastille: { sens: 'neutre' as const, texte: 'actuel' } } : {}),
                })),
                {
                  id: 'personne',
                  libelle: 'Personne',
                  secondaire: 'le personnage sera « Sans joueur » : seuls les MJ le verront',
                  vignette: <Avatar nom="?" taille="moyen" />,
                  ...(c.vue.joueur === null ? { pastille: { sens: 'neutre' as const, texte: 'actuel' } } : {}),
                },
              ],
            },
          ]}
        />
      )}
      <EchecDialogue echec={s.echec} onRecharger={() => void recharger()} onReessayer={() => void enregistrer()} />
    </BoiteDialogue>
  );
}

function FenetreFiche(c: Props) {
  const s = useSoumission(c.onIntrouvable, c.onRelire);
  const [requete, setRequete] = useState('');
  const [recherche, setRecherche] = useState<RechercheLiens>({ etat: 'cours' });
  const [essai, setEssai] = useState(0);
  const [courant, setCourant] = useState(0);
  const [choisie, setChoisie] = useState<FicheLien | null>(null);
  const [aucune, setAucune] = useState(false);

  useEffect(() => {
    let actif = true;
    setRecherche({ etat: 'cours' });
    const q = requete.trim();
    const t = setTimeout(() => {
      lire<{ fiches: FicheLien[]; suivant: string | null }>(`/api/univers/${c.universId}/fiches?type=personnage${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(
        (p) => {
          if (!actif) return;
          setAucune(q === '' && p.fiches.length === 0);
          setRecherche({ etat: 'ok', fiches: classerParTitre(p.fiches, q).slice(0, 50), plus: p.suivant !== null });
        },
        () => actif && setRecherche({ etat: 'erreur' }),
      );
    }, 120);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [c.universId, requete, essai]);

  const poser = (ficheId: number | null) =>
    s.lancer(async () => {
      c.onVue(await appeler<VuePersonnage>('PUT', `${c.base}/fiche`, { ficheId }));
      c.onFermer();
    });
  return (
    <Fenetre titre="Relier à une fiche de la base" icone={Link2} onFermer={c.onFermer}>
      <div className="personnage-fenetre-corps">
        <Champ
          etiquette="Chercher une fiche"
          type="search"
          autoComplete="off"
          value={requete}
          onChange={(e: { target: { value: string } }) => setRequete(e.target.value)}
        />
        {aucune ? (
          <p role="status">Aucune fiche de type Personnages dans l’univers.</p>
        ) : (
          <ListeLiens
            id="liste-fiche-personnage"
            recherche={recherche}
            courant={courant}
            onCourant={setCourant}
            onChoisir={setChoisie}
            onReessayer={() => setEssai((n) => n + 1)}
            vide="Aucune fiche ne correspond."
          />
        )}
        {choisie && <p role="status" className="personnage-fiche-choisie">Fiche choisie : <strong>{choisie.titre}</strong></p>}
        <EchecDialogue echec={s.echec} onRecharger={() => undefined} onReessayer={() => choisie && void poser(choisie.id)} />
        <div className="boite-actions">
          {c.vue.ficheDeLaBase && (
            <Bouton ecrit disabled={s.enCours} onClick={() => void poser(null)}>Retirer le lien</Bouton>
          )}
          <Bouton onClick={c.onFermer}>Annuler</Bouton>
          <Bouton variante="principal" ecrit enCours={s.enCours} disabled={!choisie} onClick={() => choisie && void poser(choisie.id)}>Relier</Bouton>
        </div>
      </div>
    </Fenetre>
  );
}

function DialogueSupprimer(c: Props) {
  const s = useSoumission(c.onIntrouvable, c.onRelire);
  const { toast } = useToasts();
  const navigate = useNavigate();
  const recharger = useRecharger(c);
  const supprimer = () =>
    s.lancer(async () => {
      await appeler<unknown>('DELETE', c.base);
      toast(`${c.vue.nom} supprimé.`);
      c.onFermer();
      navigate(`${adresseListe(c.universId)}${c.suffixe}`);
    });
  return (
    <BoiteDialogue
      titre="Supprimer le personnage"
      texte={`Supprimer ${c.vue.nom} ? Le MJ pourra relire son contenu pendant 30 jours. La fiche de la base n’est pas touchée.`}
      action="Supprimer"
      enCours={s.enCours}
      onConfirmer={() => void supprimer()}
      onFermer={c.onFermer}
    >
      <EchecDialogue echec={s.echec} onRecharger={() => void recharger()} onReessayer={() => void supprimer()} />
    </BoiteDialogue>
  );
}
