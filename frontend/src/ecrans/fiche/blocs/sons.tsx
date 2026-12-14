import { ChevronDown, ChevronUp, Music, Pencil, Plus, Trash2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ErreurApi, appeler, lire, useConnexionPerdue } from '../../../api';
import { lecteur, useLecteur } from '../../../sons/lecteur';
import type { TypeSon } from '../../../sons/regles';
import { Alerte, BlocSection as BlocUi, Bouton, BoutonIcone, Champ, ChoixSegmente, LigneSon, ListeSons, Pastille } from '../../../ui';
import { LIBELLE_TYPE, apiSons, idLecture, suffixeMode as suffixeDe, type Son } from '../../sons/commun';
import type { BlocSection } from '../registre';
import {
  GAIN_MAX,
  GAIN_MIN,
  MAX_CONSIGNE,
  MAX_LIBELLE,
  MAX_MANQUANT_DESCRIPTION,
  MAX_MANQUANT_NOM,
  MAX_MANQUANT_OU,
  MAX_SONS,
  estRetire,
  lireGain,
  nomDeEntree,
  regleDeLecture,
  reglagesDe,
  saisieDe,
  type EntreeSaisie,
} from '../sons-section';
import type { EntreeSonSection, PropsBlocSection } from '../types';
import './sons.css';

const ECHEC_ENREGISTRER = 'Impossible d’enregistrer la liste. Réessayez.';
const SON_PARTI = 'Le son n’est plus disponible.';
const IMPORT_ECHOUE = 'Le son global n’a pas pu être importé.';
const LIMITE = `Cette section a déjà ${MAX_SONS} sons.`;

/** A sound of the choice list, whichever library it comes from. */
interface Choix {
  cle: string;
  nom: string;
  type: TypeSon;
  groupe: 'univers' | 'systeme' | 'globale';
  mj: boolean;
  gain: number | null;
}

type Formulaire =
  | { genre: 'ajout' }
  | { genre: 'manquant' }
  | { genre: 'modifier'; index: number }
  | { genre: 'placer'; index: number };

const MODES = [
  { valeur: 'auto', libelle: 'Selon le type du son' },
  { valeur: 'fond', libelle: 'Fond' },
  { valeur: 'musique', libelle: 'Musique' },
  { valeur: 'bruitage', libelle: 'Bruitage' },
] as const;
const BOUCLES = [
  { valeur: 'auto', libelle: 'Selon le mode' },
  { valeur: 'oui', libelle: 'Oui' },
] as const;

/** E-36 « Sons »: the ordered list of sounds of a section, after its text and files (AD-sons-7). */
function BlocSons({ universId, fiche, section, role, rafraichir, suffixeMode, systeme }: PropsBlocSection) {
  // Where the list is written, where the sounds are read and played, and what the player knows an entry by.
  const racine = systeme ? `/api/systemes/${systeme.id}` : `/api/univers/${universId}`;
  const lecture = systeme ? systeme.lecture : apiSons(universId);
  const espace: Espace = { racine, lecture, id: systeme ? `systeme-${systeme.id}` : universId, systeme: systeme !== undefined };
  const perdue = useConnexionPerdue();
  const mj = role === 'mj';
  const entrees = section.sons ?? [];
  const [form, setForm] = useState<Formulaire>();
  const [echec, setEchec] = useState<string>();
  const [enCours, setEnCours] = useState(false);
  // Bumped when a sound left between the choice and the save: the choice list is read again.
  const [rechargement, setRechargement] = useState(0);

  if (!mj && entrees.length === 0) return null;

  /** The one write: the whole list, replaced. `global` tells the import of a global sound happens in this save. */
  async function enregistrer(liste: EntreeSaisie[], global = false): Promise<boolean> {
    if (enCours) return false;
    setEnCours(true);
    setEchec(undefined);
    try {
      await appeler('PUT', `${racine}/fiches/${fiche.id}/sections/${section.id}/sons`, { sons: liste });
      await rafraichir();
      return true;
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 404) {
        setEchec(SON_PARTI);
        setRechargement((n) => n + 1);
      } else if (e instanceof ErreurApi && e.code === 'limite_sons') setEchec(LIMITE);
      else if (global && e instanceof ErreurApi && e.statut < 500 && e.statut !== 0) setEchec(e.message || IMPORT_ECHOUE);
      else setEchec(ECHEC_ENREGISTRER);
      return false;
    } finally {
      setEnCours(false);
    }
  }

  const brutes = entrees.map(saisieDe);
  const remplacer = (i: number, e: EntreeSaisie) => brutes.map((x, k) => (k === i ? e : x));
  const echanger = (i: number, j: number) => {
    const l = [...brutes];
    [l[i], l[j]] = [l[j]!, l[i]!];
    return l;
  };

  return (
    <BlocUi libelle="Sons" icone={Music} vide={mj && entrees.length === 0 ? 'Aucun son sur cette section.' : undefined}>
      {entrees.length > 0 && (
        <ListeSons etiquette="Sons de la section">
          {entrees.map((e, i) => (
            <EntreeLigne
              key={`${e.position}-${e.son?.cle ?? e.manquant?.nom ?? ''}`}
              entree={e}
              espace={espace}
              suffixeMode={suffixeMode ?? ''}
              mj={mj}
              premiere={i === 0}
              derniere={i === entrees.length - 1}
              inactif={enCours || perdue}
              onMonter={() => void enregistrer(echanger(i, i - 1))}
              onDescendre={() => void enregistrer(echanger(i, i + 1))}
              onModifier={() => {
                setEchec(undefined);
                setForm({ genre: 'modifier', index: i });
              }}
              onPlacer={() => {
                setEchec(undefined);
                setForm({ genre: 'placer', index: i });
              }}
              onRetirer={() => void enregistrer(brutes.filter((_, k) => k !== i))}
            />
          ))}
        </ListeSons>
      )}

      {mj && !form && (
        <div className="sons-ajouts">
          <Bouton petit ecrit variante="principal" icone={Plus} disabled={enCours || entrees.length >= MAX_SONS} onClick={() => setForm({ genre: 'ajout' })}>
            Ajouter un son
          </Bouton>
          <Bouton petit ecrit disabled={enCours || entrees.length >= MAX_SONS} onClick={() => setForm({ genre: 'manquant' })}>
            Ajouter un son manquant
          </Bouton>
        </div>
      )}
      {mj && !form && entrees.length >= MAX_SONS && <p className="sons-note">{LIMITE}</p>}
      {mj && !form && echec && <Alerte>{echec}</Alerte>}

      {mj && form && (
        <FormulaireSon
          key={`${form.genre}-${'index' in form ? form.index : ''}`}
          form={form}
          entrees={entrees}
          espace={espace}
          suffixeMode={suffixeMode ?? ''}
          echec={echec}
          enCours={enCours}
          perdue={perdue}
          rechargement={rechargement}
          onAnnuler={() => {
            setForm(undefined);
            setEchec(undefined);
          }}
          onEnregistrer={async (liste, global) => {
            if (await enregistrer(liste, global)) setForm(undefined);
          }}
          brutes={brutes}
          remplacer={remplacer}
        />
      )}
    </BlocUi>
  );
}

/** The space of the block: a universe's, or a system's (E-36 on an element of a system). */
interface Espace {
  racine: string;
  /** The door that serves the sounds: `…/sons` of a universe or of the system. */
  lecture: string;
  id: string | number;
  systeme: boolean;
}

const fichierDe = (api: string, cle: string, modeJoueur: boolean) => `${api}/${encodeURIComponent(cle)}/fichier${modeJoueur ? '?mode=joueur' : ''}`;

function EntreeLigne(p: {
  entree: EntreeSonSection;
  espace: Espace;
  suffixeMode: string;
  mj: boolean;
  premiere: boolean;
  derniere: boolean;
  inactif: boolean;
  onMonter: () => void;
  onDescendre: () => void;
  onModifier: () => void;
  onPlacer: () => void;
  onRetirer: () => void;
}) {
  const { entree: e, mj } = p;
  const etat = useLecteur();
  const nom = nomDeEntree(e);
  const id = e.son ? idLecture(p.espace.id, e.son.cle) : '';
  const vivante = etat.entrees.find((x) => x.id === id);
  const joue = vivante !== undefined && vivante.statut !== 'interrompue';
  const illisible = vivante?.statut === 'interrompue';
  const absent = e.son === null;
  const retire = estRetire(e);

  async function basculer() {
    if (!e.son) return;
    if (vivante) return lecteur().arreter(id);
    const regle = regleDeLecture(e)!;
    let gain = 0;
    try {
      const s = await lire<Son>(`${p.espace.lecture}/${encodeURIComponent(e.son.cle)}${p.espace.systeme ? '' : suffixeDe(p.suffixeMode !== '')}`);
      gain = s.gain ?? 0;
    } catch {
      /* the player reports the unreadable file itself */
    }
    await lecteur().jouer({
      id,
      nom: e.son.nom,
      type: regle.type,
      url: fichierDe(p.espace.lecture, e.son.cle, !p.espace.systeme && p.suffixeMode !== ''),
      boucle: regle.boucle,
      gain: gain + e.gainDb,
    });
  }

  const aPastilles = (absent) || (mj && e.son?.visibilite === 'mj');
  const pastilles = !aPastilles ? undefined : (
    <>
      {absent && !retire && (
        <Pastille sens="neutre" icone={VolumeX}>
          Son manquant
        </Pastille>
      )}
      {absent && retire && (
        <Pastille sens="neutre" icone={VolumeX}>
          Son retiré de la bibliothèque : {e.manquant!.nom}
        </Pastille>
      )}
      {mj && e.son?.visibilite === 'mj' && <Pastille sens="mj">MJ seul</Pastille>}
    </>
  );

  const detailsManquant = e.manquant && !retire && (e.manquant.description !== '' || e.manquant.ou !== '');
  const pied = (
    <>
      {detailsManquant && e.manquant!.description !== '' && <div>Description : {e.manquant!.description}</div>}
      {detailsManquant && e.manquant!.ou !== '' && <div>À trouver : {e.manquant!.ou}</div>}
      {retire && <div>Rien ne joue ; « Placer le son » en choisit un autre.</div>}
      {e.consigne !== '' && <div>{e.consigne}</div>}
      {illisible && <div role="status">Le son n’est pas lisible.</div>}
    </>
  );
  const aPied = detailsManquant || retire || e.consigne !== '' || illisible;

  return (
    <LigneSon
      nom={nom}
      meta={reglagesDe(e)}
      joue={joue}
      absent={absent}
      onBasculer={e.son ? () => void basculer() : undefined}
      pastilles={pastilles}
      pied={aPied ? pied : undefined}
      commandes={
        mj ? (
          <>
            {absent && (
              <Bouton petit ecrit variante="principal" disabled={p.inactif} onClick={p.onPlacer}>
                Placer le son
              </Bouton>
            )}
            {!p.premiere && <BoutonIcone etiquette={`Monter ${nom}`} infobulle="Monter" icone={ChevronUp} ecrit disabled={p.inactif} onClick={p.onMonter} />}
            {!p.derniere && <BoutonIcone etiquette={`Descendre ${nom}`} infobulle="Descendre" icone={ChevronDown} ecrit disabled={p.inactif} onClick={p.onDescendre} />}
            <Bouton petit ecrit icone={Pencil} aria-label={`Modifier ${nom}`} disabled={p.inactif} onClick={p.onModifier}>
              Modifier
            </Bouton>
            <Bouton petit ecrit icone={Trash2} aria-label={`Retirer ${nom} de la section`} disabled={p.inactif} onClick={p.onRetirer}>
              Retirer
            </Bouton>
          </>
        ) : undefined
      }
    />
  );
}

/** The form of the block: the choice then the settings (add, place), or the settings alone (edit), or a missing sound. */
function FormulaireSon(p: {
  form: Formulaire;
  entrees: EntreeSonSection[];
  brutes: EntreeSaisie[];
  remplacer: (i: number, e: EntreeSaisie) => EntreeSaisie[];
  espace: Espace;
  suffixeMode: string;
  echec?: string;
  enCours: boolean;
  perdue: boolean;
  rechargement: number;
  onAnnuler: () => void;
  onEnregistrer: (liste: EntreeSaisie[], global: boolean) => Promise<void>;
}) {
  const { form } = p;
  const courante = 'index' in form ? p.entrees[form.index] : undefined;
  const choisit = form.genre === 'ajout' || form.genre === 'placer';
  const manquant = form.genre === 'manquant' || (form.genre === 'modifier' && courante?.manquant !== null && !estRetire(courante!) && courante?.son === null);

  const [choix, setChoix] = useState<Choix>();
  const [libelle, setLibelle] = useState(courante?.libelle ?? '');
  const [mode, setMode] = useState<'auto' | TypeSon>(courante?.lecture ?? 'auto');
  const [gain, setGain] = useState(courante ? String(courante.gainDb) : '0');
  const [boucle, setBoucle] = useState<'auto' | 'oui'>(courante?.boucle ? 'oui' : 'auto');
  const [consigne, setConsigne] = useState(courante?.consigne ?? '');
  const [nomM, setNomM] = useState(courante?.manquant?.nom ?? '');
  const [descM, setDescM] = useState(courante?.manquant?.description ?? '');
  const [ouM, setOuM] = useState(courante?.manquant?.ou ?? '');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  function valider(): EntreeSaisie | null {
    const e: Record<string, string> = {};
    const g = lireGain(gain);
    if (g === null) e.gain = `Le gain va de −${-GAIN_MIN} à +${GAIN_MAX} dB.`;
    if (consigne.length > MAX_CONSIGNE) e.consigne = `${MAX_CONSIGNE} caractères au plus.`;
    if (libelle.length > MAX_LIBELLE) e.libelle = `${MAX_LIBELLE} caractères au plus.`;
    if (manquant) {
      if (nomM.trim() === '') e.nom = 'Le nom est obligatoire.';
      else if (nomM.length > MAX_MANQUANT_NOM) e.nom = `${MAX_MANQUANT_NOM} caractères au plus.`;
      if (descM.length > MAX_MANQUANT_DESCRIPTION) e.description = `${MAX_MANQUANT_DESCRIPTION} caractères au plus.`;
      if (ouM.length > MAX_MANQUANT_OU) e.ou = `${MAX_MANQUANT_OU} caractères au plus.`;
    } else if (form.genre === 'ajout' && !choix) e.choix = 'Choisissez un son.';
    setErreurs(e);
    if (Object.keys(e).length > 0 || g === null) return null;
    const reglages = { libelle: libelle.trim(), lecture: mode === 'auto' ? null : mode, gainDb: g, boucle: boucle === 'oui', consigne };
    if (manquant) return { manquant: { nom: nomM.trim(), description: descM, ou: ouM }, ...reglages };
    if (form.genre === 'ajout') return { son: choix!.cle, ...reglages };
    const base = saisieDe(courante!);
    return { ...base, ...reglages };
  }

  async function soumettre() {
    const e = valider();
    if (!e) return;
    if (form.genre === 'ajout') return p.onEnregistrer([...p.brutes, e], choix?.groupe === 'globale');
    if (form.genre === 'manquant') return p.onEnregistrer([...p.brutes, e], false);
    return p.onEnregistrer(p.remplacer(form.index, e), false);
  }

  /** « Placer le son »: the chosen sound takes the entry's place, with its label, mode, gain, loop and instruction. */
  async function placer(c: Choix) {
    if (form.genre !== 'placer') return;
    const b = saisieDe(courante!);
    const { manquant: _m, ...reste } = b;
    await p.onEnregistrer(p.remplacer(form.index, { ...reste, son: c.cle }), c.groupe === 'globale');
  }

  const titre =
    form.genre === 'ajout' ? 'Ajouter un son' : form.genre === 'manquant' ? 'Ajouter un son manquant' : form.genre === 'placer' ? 'Placer le son' : 'Modifier le son';
  const reglagesVisibles = form.genre === 'modifier' || form.genre === 'manquant' || (form.genre === 'ajout' && choix !== undefined);

  return (
    <form
      className="sons-form"
      aria-label={titre}
      onSubmit={(ev) => {
        ev.preventDefault();
        void soumettre();
      }}
    >
      <h4 className="sons-form-titre">{titre}</h4>
      {choisit && !choix && (
        <ChoixDeSon
          espace={p.espace}
          suffixeMode={p.suffixeMode}
          rechargement={p.rechargement}
          existantes={p.entrees.flatMap((e) => (e.son ? [e.son.cle] : []))}
          inactif={p.enCours}
          onChoisir={(c) => (form.genre === 'placer' ? void placer(c) : setChoix(c))}
        />
      )}
      {choisit && erreurs.choix && <p className="sons-erreur">{erreurs.choix}</p>}
      {choisit && choix && (
        <p className="sons-choisi">
          Son choisi : <b>{choix.nom}</b>
          {choix.groupe === 'globale' && ' — sera importé dans l’univers, MJ seul'}{' '}
          <Bouton petit variante="fantome" onClick={() => setChoix(undefined)}>
            Changer
          </Bouton>
        </p>
      )}

      {manquant && (
        <>
          <Champ etiquette="Nom du son" value={nomM} maxLength={MAX_MANQUANT_NOM + 20} erreur={erreurs.nom} onChange={(ev: { target: { value: string } }) => setNomM(ev.target.value)} />
          <Champ etiquette="Description" zone facultative value={descM} erreur={erreurs.description} onChange={(ev: { target: { value: string } }) => setDescM(ev.target.value)} />
          <Champ etiquette="Où le trouver" facultative value={ouM} erreur={erreurs.ou} onChange={(ev: { target: { value: string } }) => setOuM(ev.target.value)} />
        </>
      )}

      {reglagesVisibles && (
        <>
          <Champ etiquette="Libellé" facultative value={libelle} erreur={erreurs.libelle} onChange={(ev: { target: { value: string } }) => setLibelle(ev.target.value)} />
          <ChoixSegmente legende="Mode" options={MODES} valeur={mode} onChange={setMode} petit />
          <Champ
            etiquette="Gain (dB)"
            inputMode="numeric"
            value={gain}
            erreur={erreurs.gain}
            onChange={(ev: { target: { value: string } }) => setGain(ev.target.value)}
          />
          <ChoixSegmente legende="Boucle" options={BOUCLES} valeur={boucle} onChange={setBoucle} petit />
          <Champ
            etiquette="Consigne"
            zone
            facultative
            value={consigne}
            erreur={erreurs.consigne}
            compteur={`${consigne.length} / ${MAX_CONSIGNE}`}
            trop={consigne.length > MAX_CONSIGNE}
            onChange={(ev: { target: { value: string } }) => setConsigne(ev.target.value)}
          />
        </>
      )}

      {p.echec && <Alerte>{p.echec}</Alerte>}
      <div className="sons-form-actions">
        {(reglagesVisibles || manquant) && (
          <Bouton type="submit" variante="principal" ecrit enCours={p.enCours} disabled={p.perdue}>
            {form.genre === 'modifier' ? 'Enregistrer' : 'Ajouter'}
          </Bouton>
        )}
        <Bouton disabled={p.enCours} onClick={p.onAnnuler}>
          Annuler
        </Bouton>
      </div>
    </form>
  );
}

interface LigneGlobale {
  cle: string;
  nom: string;
  type: TypeSon;
  dejaDans: { id: number; nom: string; systeme: boolean }[];
}

/** The choice list: the universe's library, its system's, the global one (E-36), with a search field. */
function ChoixDeSon(p: {
  espace: Espace;
  suffixeMode: string;
  rechargement: number;
  existantes: string[];
  inactif: boolean;
  onChoisir: (c: Choix) => void;
}) {
  const [requete, setRequete] = useState('');
  const [locaux, setLocaux] = useState<Son[]>();
  const [globaux, setGlobaux] = useState<LigneGlobale[]>();
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const etat = useLecteur();

  useEffect(() => {
    let vivant = true;
    setLocaux(undefined);
    lire<{ sons: Son[] }>(p.espace.lecture).then(
      (r) => vivant && setLocaux(r.sons),
      () => vivant && setErreur(true),
    );
    return () => {
      vivant = false;
    };
  }, [p.espace.lecture, p.rechargement, essai]);

  useEffect(() => {
    // A system's space offers its own library alone: a global sound is imported there first (E-33).
    if (p.espace.systeme) return;
    let vivant = true;
    const t = setTimeout(() => {
      const q = requete.trim() === '' ? '' : `?q=${encodeURIComponent(requete.trim())}`;
      lire<{ sons: LigneGlobale[] }>(`/api/sons${q}`).then(
        (r) => vivant && setGlobaux(r.sons),
        () => vivant && setGlobaux([]),
      );
    }, requete === '' ? 0 : 250);
    return () => {
      vivant = false;
      clearTimeout(t);
    };
  }, [requete, p.rechargement, p.espace.systeme]);

  if (erreur) {
    return (
      <Alerte
        action={
          <Bouton petit onClick={() => { setErreur(false); setEssai((n) => n + 1); }}>
            Réessayer
          </Bouton>
        }
      >
        Impossible de charger les sons.
      </Alerte>
    );
  }
  const charge = locaux === undefined || (!p.espace.systeme && globaux === undefined);
  const q = requete.trim().toLocaleLowerCase('fr');
  const filtres = (locaux ?? []).filter((s) => q === '' || s.nom.toLocaleLowerCase('fr').includes(q) || s.description.toLocaleLowerCase('fr').includes(q));
  const tenus = new Set((locaux ?? []).map((s) => s.cle));
  const groupes: { cle: Choix['groupe']; titre: string; lignes: Choix[] }[] = p.espace.systeme
    ? [{ cle: 'systeme', titre: 'Bibliothèque du système', lignes: filtres.map((s) => versChoix(s, 'systeme')) }]
    : [
    { cle: 'univers', titre: 'Bibliothèque de l’univers', lignes: filtres.filter((s) => s.propre).map((s) => versChoix(s, 'univers')) },
    { cle: 'systeme', titre: 'Bibliothèque du système', lignes: filtres.filter((s) => !s.propre).map((s) => versChoix(s, 'systeme')) },
    {
      cle: 'globale',
      titre: 'Bibliothèque globale',
      lignes: (globaux ?? [])
        .filter((g) => !tenus.has(g.cle) && !g.dejaDans.some((d) => !d.systeme && d.id === p.espace.id))
        .map((g) => ({ cle: g.cle, nom: g.nom, type: g.type, groupe: 'globale' as const, mj: true, gain: null })),
    },
  ];
  const visibles = groupes.filter((g) => g.lignes.length > 0);

  async function ecouter(c: Choix) {
    const id = idLecture(p.espace.id, c.cle);
    if (etat.entrees.some((e) => e.id === id)) return lecteur().arreter(id);
    const url = c.groupe === 'globale' ? `/api/sons/${encodeURIComponent(c.cle)}/fichier` : fichierDe(p.espace.lecture, c.cle, !p.espace.systeme && p.suffixeMode !== '');
    await lecteur().jouer({ id, nom: c.nom, type: c.type, url, gain: c.gain });
  }

  return (
    <div className="sons-choix">
      <Champ etiquette="Chercher un son" type="search" value={requete} onChange={(ev: { target: { value: string } }) => setRequete(ev.target.value)} />
      {charge && <p className="sons-note" role="status">Chargement…</p>}
      {!charge && visibles.length === 0 && (
        <p className="sons-note">{p.espace.systeme && q === '' ? 'Aucun son dans la bibliothèque du système.' : 'Aucun son ne correspond.'}</p>
      )}
      {p.espace.systeme && (
        <p className="sons-note">Un son de la bibliothèque globale s’importe d’abord dans le système (E-33, « Importer dans… »).</p>
      )}
      {visibles.map((g) => (
        <div className="sons-groupe" key={g.cle}>
          <h5>
            {g.titre} {g.cle === 'systeme' && !p.espace.systeme && <Pastille sens="neutre">Système</Pastille>}
          </h5>
          <ListeSons etiquette={g.titre}>
            {g.lignes.map((c) => (
              <LigneSon
                key={`${g.cle}-${c.cle}`}
                nom={c.nom}
                meta={[LIBELLE_TYPE[c.type].toLocaleLowerCase('fr'), ...(c.groupe === 'globale' ? ['sera importé dans l’univers, MJ seul'] : [])]}
                joue={etat.entrees.some((e) => e.id === idLecture(p.espace.id, c.cle))}
                onBasculer={() => void ecouter(c)}
                pastilles={c.groupe !== 'globale' && c.mj ? <Pastille sens="mj">MJ seul</Pastille> : undefined}
                commandes={
                  <Bouton petit aria-label={`Choisir ${c.nom}`} disabled={p.inactif} onClick={() => p.onChoisir(c)}>
                    Choisir
                  </Bouton>
                }
              />
            ))}
          </ListeSons>
        </div>
      ))}
    </div>
  );
}

function versChoix(s: Son, groupe: Choix['groupe']): Choix {
  return { cle: s.cle, nom: s.nom, type: s.type, groupe, mj: s.visibilite === 'mj', gain: s.gain };
}

export default { id: 'sons', roles: ['mj', 'joueur'], rang: 30, composant: BlocSons } satisfies BlocSection;
