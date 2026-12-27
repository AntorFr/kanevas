import { Dices, FileQuestion, Library, Lock, Play, RotateCcw, Square, Upload } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { appeler, envoyerFichier, ErreurApi, lire } from '../../api';
import { useBasculeMode, useCharge, useMoi, useTitreAriane } from '../../cadre-contexte';
import { useSysteme } from '../../systeme-contexte';
import { lecteur, useLecteur } from '../../sons/lecteur';
import type { TypeSon } from '../../sons/regles';
import type { UniversListe } from '../../types';
import { Alerte, Bouton, BoiteDialogue, Champ, PageIntrouvable, ChampPastilles, ChargementListe, ErreurChargement, Interrupteur, Markdown, Panneau, Pastille, PuceFiltre, Chargement, LigneFicheLiee, useToasts } from '../../ui';
import '../ecrans.css';
import { adresseSon, ECHEC_LECTURE, espaceSons, LIBELLE_TYPE, useAccesSysteme, suffixeMode, TYPES, useCategories, ficheDeUtilisation, lignesMesures, type Son, type UtilisationSon } from './commun';
import { adresseGlobale, apiGlobale, fichierGlobal, ID_GLOBAL } from './globale-commun';
import { ImporterDans } from './importer';

const ECHEC_ENREGISTREMENT = 'Enregistrement impossible';
const MAX_NOTES = 100000;
const SEUIL_PROGRES = 5 * 1024 * 1024;

/** The text fields of the common part and the Notes, as typed. */
const CHAMPS = ['nom', 'cle', 'description', 'source', 'auteur', 'licence', 'adresse', 'referenceOrigine', 'notes'] as const;
type NomChamp = (typeof CHAMPS)[number];
type Saisie = Record<NomChamp, string>;

export function saisieDe(s: Son): Saisie {
  return {
    nom: s.nom,
    cle: s.cle,
    description: s.description,
    source: s.source,
    auteur: s.auteur,
    licence: s.licence,
    adresse: s.adresse,
    referenceOrigine: s.referenceOrigine ?? '',
    notes: s.notes ?? '',
  };
}

/** What a refused save tells the user, by the code of the refusal. */
export function messageDeRefus(e: unknown): { cle?: string; perime?: boolean; toast?: string } {
  if (e instanceof ErreurApi) {
    if (e.code === 'son_modifie') return { perime: true };
    if (e.code === 'cle_prise') return { cle: 'Cette clé est déjà prise' };
    if (e.details?.champ === 'cle') return { cle: 'Clé : lettres, chiffres et tirets seulement.' };
  }
  return { toast: ECHEC_ENREGISTREMENT };
}

/** The page of an unknown key, of a removed sound, of a « GM only » sound for a player and of an account with no role: one page. */
function SonIntrouvable({ vers, globale }: { vers: string; globale?: boolean }) {
  return (
    <div className="page-message" role="alert">
      <div className="ic-message">
        <FileQuestion size={20} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h1>Son introuvable</h1>
      <div className="actions">
        <Link className="bouton neutre" to={vers}>
          {globale ? 'Retour à la sonothèque' : 'Retour aux sons'}
        </Link>
      </div>
    </div>
  );
}

/**
 * E-32 Sound: the common part and the universe's library part for a GM; read-only text for a player. The same
 * component answers `/sons/:cle` (no universe in the address): the common part editable by a GM who sees the sound,
 * the library part replaced by the panel « Bibliothèques » (AD-sons-globale-1).
 */
export function FicheSon() {
  const { id: idAdresse, sid, cle = '' } = useParams();
  const sys = sid !== undefined;
  const globale = idAdresse === undefined && !sys;
  const id = idAdresse ?? '';
  const esp = espaceSons({ id: idAdresse, sid });
  const acces = useAccesSysteme(sys);
  const { recharger: rechargerSysteme } = useSysteme();
  const [paramsAdresse] = useSearchParams();
  // A system's door reads no player mode, but the bar reads it in the address: it stays there.
  const modeAdresse = sys && paramsAdresse.get('mode') === 'joueur';
  const moi = useMoi();
  const hors = globale && moi.etat === 'ok' && moi.valeur.mjQuelquePart !== true;
  const navigate = useNavigate();
  const { toast } = useToasts();
  const [univers] = useCharge<UniversListe>(globale || sys ? null : `/api/univers/${id}`);
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  const mode = useBasculeMode(role === 'mj');
  // Outside any universe no player mode applies: the role alone decides, and a GM somewhere writes the common part.
  const q = globale || sys ? '' : suffixeMode(mode === 'joueur');
  const ecrit = globale ? moi.etat === 'ok' : sys ? acces === 'ok' : role === 'mj' && mode === 'mj';
  const racineApi = globale ? apiGlobale : esp.api;
  const jouant = useLecteur().entrees.some((e) => e.id === (globale ? ID_GLOBAL + ':' + cle : esp.idLecture(cle)));
  const [importer, setImporter] = useState(false);
  const [echecPrive, setEchecPrive] = useState<string>();
  const dernierRefus = useRef<unknown>(undefined);

  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur' | 'introuvable'>('chargement');
  const [son, setSon] = useState<Son>();
  const sonRef = useRef<Son | undefined>(undefined);
  const [rev, setRev] = useState(0);
  const [saisie, setSaisie] = useState<Saisie>(saisieDe({ cle: '', nom: '' } as Son));
  const [erreurs, setErreurs] = useState<Partial<Record<NomChamp, string>>>({});
  const [perime, setPerime] = useState<string>();
  const [envoi, setEnvoi] = useState<{ pct: number; gros: boolean }>();
  const [avisFichier, setAvisFichier] = useState<{ texte: string; fichier?: File }>();
  const choixFichier = useRef<HTMLInputElement>(null);
  const cats = useCategories();
  const [boite, setBoite] = useState(false);
  const [retrait, setRetrait] = useState<{ enCours: boolean; echec: boolean }>({ enCours: false, echec: false });
  // « Utilisé dans »: the first page comes with the sound, the next ones on « Voir la suite ».
  const [suiteUtil, setSuiteUtil] = useState<{ lignes: UtilisationSon[]; page: number; suivante: boolean; etat: 'repos' | 'chargement' | 'echec' }>();
  // What the removal dialog shows (and sends back as `vu`): the sections read, loaded in full before it opens.
  const [vues, setVues] = useState<UtilisationSon[]>();
  const [ouverture, setOuverture] = useState(false);

  useTitreAriane(son?.nom, globale ? 'Sonothèque' : 'Sons');

  // The read depends on what allows it, not on each answer of the frame: a late `/api/moi` must not start it again.
  const pret = globale ? moi.etat === 'ok' && !hors : sys ? acces === 'ok' : univers.etat === 'ok';
  const sansUnivers = !globale && univers.etat === 'erreur' && univers.statut === 404;

  useEffect(() => {
    if (sansUnivers) setEtat('introuvable');
    if (!pret) return;
    let actif = true;
    setEtat((e) => (e === 'ok' ? e : 'chargement'));
    lire<Son>(`${racineApi}/${encodeURIComponent(cle)}${q}`).then(
      (s) => {
        if (!actif) return;
        sonRef.current = s;
        setSon(s);
        setSuiteUtil({ lignes: s.utilisations ?? [], page: 1, suivante: s.suivante === true, etat: 'repos' });
        setSaisie(saisieDe(s));
        setEtat('ok');
      },
      (e: unknown) => actif && setEtat(e instanceof ErreurApi && e.statut === 404 ? 'introuvable' : 'erreur'),
    );
    return () => {
      actif = false;
    };
  }, [cle, q, rev, pret, sansUnivers, racineApi]);

  const retour = globale ? '/sons' : esp.liste(sys ? modeAdresse : mode === 'joueur');

  /** Saves a patch at once; on a failure the typed text stays (it is not lost) and the refusal is told. */
  async function enregistrer(corps: unknown, champ?: NomChamp, sansToast = false): Promise<Son | undefined> {
    try {
      const s = await appeler<Son>('PATCH', `${racineApi}/${encodeURIComponent(cle)}`, corps);
      const avant = saisieDe(sonRef.current ?? s);
      sonRef.current = s;
      setSon(s);
      setPerime(undefined);
      setErreurs({});
      // The saved field takes the server's value; a field typed meanwhile keeps its text.
      setSaisie((x) => {
        const neuf = saisieDe(s);
        return Object.fromEntries(CHAMPS.map((c) => [c, c !== champ && x[c] !== avant[c] ? x[c] : neuf[c]])) as Saisie;
      });
      if (champ === 'cle' && s.cle !== cle) navigate(globale ? adresseGlobale(s.cle) : esp.fiche(s.cle, sys ? modeAdresse : mode === 'joueur'), { replace: true });
      return s;
    } catch (e) {
      dernierRefus.current = e;
      if (sansToast) return undefined;
      const m = messageDeRefus(e);
      if (m.perime) setPerime(champ ? saisie[champ] : undefined);
      if (m.cle) setErreurs({ cle: m.cle });
      if (m.toast) toast(m.toast);
      return undefined;
    }
  }

  // The global door takes the common part flat; a library's takes `{commun, bibliotheque}`.
  const commun = (champs: Record<string, unknown>, champ?: NomChamp, sansToast = false) =>
    enregistrer(globale ? { version: son!.version, ...champs } : { commun: { version: son!.version, ...champs } }, champ, sansToast);

  /** « Privé »: back to its place on a refusal, which says why. */
  async function changerPrive(v: boolean) {
    const avant = son!;
    setEchecPrive(undefined);
    setSon({ ...avant, prive: v });
    const r = await commun({ prive: v }, undefined, true);
    if (r) return;
    setSon(avant);
    const e = dernierRefus.current;
    if (e instanceof ErreurApi && e.code === 'son_modifie') return setPerime('');
    setEchecPrive(e instanceof ErreurApi && e.code === 'prive_reserve' ? 'Réservé aux MJ d’une bibliothèque qui tient ce son' : 'Changement impossible');
  }

  /** A text field saves when it loses focus, if it changed. */
  async function quitter(champ: NomChamp) {
    if (!son) return;
    const v = saisie[champ];
    if (champ === 'notes') {
      if (v === (son.notes ?? '')) return;
      if (Array.from(v).length > MAX_NOTES) {
        setErreurs({ notes: 'Notes : 100 000 caractères au plus' });
        return;
      }
      setErreurs({});
      await enregistrer({ bibliotheque: { notes: v } }, 'notes');
      return;
    }
    if (champ === 'referenceOrigine') {
      if (v === (son.referenceOrigine ?? '')) return;
      await commun({ referenceOrigine: v.trim() === '' ? null : v }, champ);
      return;
    }
    if (v === (son[champ] as string)) return;
    if (champ === 'nom' && v.trim() === '') {
      setErreurs({ nom: 'Le nom est obligatoire.' });
      setSaisie((x) => ({ ...x, nom: son.nom }));
      return;
    }
    if (champ === 'cle' && v.trim() === '') {
      setErreurs({ cle: 'Clé : lettres, chiffres et tirets seulement.' });
      setSaisie((x) => ({ ...x, cle: son.cle }));
      return;
    }
    setErreurs({});
    await commun({ [champ]: champ === 'nom' || champ === 'cle' ? v.trim() : v }, champ);
  }

  const champTexte = (champ: NomChamp, etiquette: string, extra: Record<string, unknown> = {}) => (
    <Champ
      etiquette={etiquette}
      value={saisie[champ]}
      erreur={erreurs[champ]}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSaisie((x) => ({ ...x, [champ]: e.target.value }))}
      onBlur={() => void quitter(champ)}
      {...extra}
    />
  );

  async function basculerEtiquette(categorie: string, valeur: string) {
    if (!son) return;
    const actuelles = son.etiquettes[categorie] ?? [];
    const suivantes = actuelles.includes(valeur) ? actuelles.filter((v) => v !== valeur) : [...actuelles, valeur];
    const etiquettes = { ...son.etiquettes, [categorie]: suivantes };
    if (suivantes.length === 0) delete etiquettes[categorie];
    await commun({ etiquettes });
  }

  function remplacer(fichier: File) {
    if (!son) return;
    setAvisFichier(undefined);
    const gros = fichier.size > SEUIL_PROGRES;
    setEnvoi({ pct: 0, gros });
    const { promesse } = envoyerFichier<Son & { inchange?: boolean }>(
      `${racineApi}/${encodeURIComponent(cle)}/fichier?version=${son.version}`,
      fichier,
      (pct) => setEnvoi({ pct, gros }),
      'PUT',
    );
    promesse.then(
      (r) => {
        setEnvoi(undefined);
        const { inchange, ...courant } = r;
        sonRef.current = courant as Son;
        setSon(courant as Son);
        setSaisie(saisieDe(courant as Son));
        toast(inchange ? 'Même fichier : rien n’a changé' : 'Fichier remplacé');
      },
      (e: unknown) => {
        setEnvoi(undefined);
        if (e instanceof ErreurApi && e.code === 'son_modifie') return setPerime('');
        if (e instanceof ErreurApi && (e.statut === 413 || e.code === 'fichier_trop_lourd')) {
          const limite = e.details?.limiteMo;
          return setAvisFichier({ texte: typeof limite === 'number' ? `Fichier trop lourd (limite ${limite} Mo)` : 'Fichier trop lourd' });
        }
        if (e instanceof ErreurApi && e.code === 'format_inconnu') {
          return setAvisFichier({ texte: 'Ce fichier n’est pas un son reconnu (mp3, ogg, flac, wav, m4a).' });
        }
        if (e instanceof ErreurApi && e.statut === 0) return setAvisFichier({ texte: 'Envoi interrompu', fichier });
        if (e instanceof ErreurApi && e.statut === 404) return setEtat('introuvable');
        setAvisFichier({ texte: 'L’action n’a pas abouti. Réessayez.' });
      },
    );
  }

  async function basculerLecture() {
    if (!son) return;
    try {
      await lecteur().jouer(
        globale
          ? { id: `${ID_GLOBAL}:${cle}`, nom: son.nom, type: son.type, url: fichierGlobal(cle), gain: son.gain }
          : { id: esp.idLecture(cle), nom: son.nom, type: son.type, url: esp.fichier(cle, !sys && mode === 'joueur'), gain: son.gain },
      );
    } catch {
      toast(ECHEC_LECTURE);
    }
  }

  const pageUtilisations = (p: number) =>
    lire<Son>(`${esp.api}/${encodeURIComponent(cle)}${q}${q ? '&' : '?'}page=${p}`);

  async function voirLaSuite() {
    if (!suiteUtil || suiteUtil.etat === 'chargement') return;
    setSuiteUtil({ ...suiteUtil, etat: 'chargement' });
    try {
      const s = await pageUtilisations(suiteUtil.page + 1);
      setSuiteUtil((x) => x && { lignes: [...x.lignes, ...(s.utilisations ?? [])], page: x.page + 1, suivante: s.suivante === true, etat: 'repos' });
    } catch {
      setSuiteUtil((x) => x && { ...x, etat: 'echec' });
    }
  }

  /** « Retirer de la bibliothèque »: a placed sound first shows every section the reader reads, all pages loaded. */
  async function demanderRetrait() {
    setRetrait({ enCours: false, echec: false });
    if (!suiteUtil || suiteUtil.lignes.length === 0) {
      setVues(undefined);
      setBoite(true);
      return;
    }
    setOuverture(true);
    try {
      let lignes = suiteUtil.lignes;
      let page = suiteUtil.page;
      let suivante = suiteUtil.suivante;
      while (suivante) {
        const s = await pageUtilisations(page + 1);
        lignes = [...lignes, ...(s.utilisations ?? [])];
        page += 1;
        suivante = s.suivante === true;
      }
      setSuiteUtil({ lignes, page, suivante: false, etat: 'repos' });
      setVues(lignes);
      setBoite(true);
    } catch {
      toast('L’action n’a pas abouti. Réessayez.');
    } finally {
      setOuverture(false);
    }
  }

  async function retirer() {
    setRetrait({ enCours: true, echec: false });
    try {
      await appeler('DELETE', `${esp.api}/${encodeURIComponent(cle)}`, vues ? { vu: vues.map((u) => u.sectionId) } : undefined);
    } catch (e) {
      if (e instanceof ErreurApi && e.code === 'son_utilise' && Array.isArray(e.details?.sections)) {
        // The sections moved since the dialog opened: show the new list and ask again, sending nothing unseen.
        setVues(e.details.sections as UtilisationSon[]);
        setRetrait({ enCours: false, echec: false });
        return;
      }
      if (e instanceof ErreurApi && e.statut === 404) {
        setBoite(false);
        setEtat('introuvable');
        return;
      }
      setRetrait({ enCours: false, echec: true });
      return;
    }
    setBoite(false);
    toast('Son retiré de la bibliothèque');
    navigate(retour);
  }

  if (hors) return <PageIntrouvable />;
  if (sys && acces === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (sys && acces === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={rechargerSysteme} />;
  if (sys && acces === 'chargement') return <Chargement texte="Chargement du son…" />;
  if (etat === 'introuvable' && sys) {
    return (
      <div className="son-page">
        <Alerte action={<Link className="bouton neutre" to={retour}>Retour à la liste</Link>}>Ce son n’est plus disponible.</Alerte>
      </div>
    );
  }
  if (etat === 'introuvable') return <SonIntrouvable vers={retour} globale={globale} />;
  if (etat === 'erreur') return <ErreurChargement texte={sys ? 'Impossible de charger le son.' : 'Impossible de charger ce son'} onReessayer={() => setRev((n) => n + 1)} />;
  if (etat === 'chargement' || !son) return <Chargement texte="Chargement du son…" />;

  const ecouter = (
    <Bouton icone={jouant ? Square : Play} aria-pressed={jouant} onClick={() => void basculerLecture()}>
      {jouant ? 'Arrêter' : 'Écouter'}
    </Bouton>
  );

  return (
    <div className="son-page">
      <header className="sons-tete">
        <h1 className="tronque" title={son.nom}>{son.nom}</h1>
        <Pastille sens="neutre">{LIBELLE_TYPE[son.type]}</Pastille>
        {!sys && !globale && son.origine === 'systeme' && <Pastille sens="accent" icone={Dices}>Système</Pastille>}
        {ecouter}
      </header>

      {perime !== undefined && (
        <Alerte
          sens="avertissement"
          action={
            <Bouton petit icone={RotateCcw} onClick={() => { setPerime(undefined); setRev((n) => n + 1); }}>Recharger</Bouton>
          }
        >
          Ce son a été modifié ailleurs
          {perime !== '' && <> — votre texte, non enregistré : <q>{perime}</q></>}
        </Alerte>
      )}

      <Panneau titre="Le son">
        {ecrit ? (
          <>
            {champTexte('nom', 'Nom', { maxLength: 200 })}
            {champTexte('cle', 'Clé', { maxLength: 80, autoComplete: 'off' })}
            <Champ
              etiquette="Type"
              liste
              value={son.type}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => void commun({ type: e.target.value as TypeSon })}
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>{LIBELLE_TYPE[t]}</option>
              ))}
            </Champ>
            <div className="son-groupe">
              <h3>Étiquettes génériques</h3>
              {cats.etat === 'chargement' && <ChargementListe texte="Chargement des étiquettes…" />}
              {cats.etat === 'erreur' && (
                <ErreurChargement texte="Étiquettes indisponibles" onReessayer={cats.relire} />
              )}
              {cats.etat === 'ok' &&
                cats.categories.map((c) => (
                  <div key={c.nom} className="son-groupe" role="group" aria-label={c.nom}>
                    <h3>{c.nom}</h3>
                    <div className="son-puces">
                      {c.valeurs.map((v) => (
                        <PuceFiltre key={v} actif={(son.etiquettes[c.nom] ?? []).includes(v)} onChange={() => void basculerEtiquette(c.nom, v)}>
                          {v}
                        </PuceFiltre>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
            {champTexte('description', 'Description', { zone: true, facultatif: true, placeholder: 'Où et quand l’utiliser' })}
            {champTexte('source', 'Source', { facultatif: true })}
            {champTexte('auteur', 'Auteur', { facultatif: true })}
            {champTexte('licence', 'Licence', { facultatif: true })}
            {champTexte('adresse', 'Adresse', { facultatif: true })}
            {champTexte('referenceOrigine', 'Référence d’origine', { facultatif: true })}
            <Interrupteur etiquette="Boucle sans coupure" ecrit coche={son.boucleSansCouture} onChange={(v) => void commun({ boucleSansCouture: v })} />
            <Interrupteur etiquette="Écouté" ecrit coche={son.ecoute} onChange={(v) => void commun({ ecoute: v })} />
            {globale && (son.dejaDans ?? []).length === 0 ? (
              <dl className="son-lecture">
                <dt>Privé</dt>
                <dd>{son.prive ? 'Privé' : 'Public'}</dd>
              </dl>
            ) : (
              <Interrupteur etiquette="Privé" ecrit coche={son.prive} onChange={(v) => void changerPrive(v)} />
            )}
            {echecPrive && <Alerte sens="avertissement">{echecPrive}</Alerte>}
            <p className="son-note">Caché aux MJ des bibliothèques qui ne tiennent pas ce son.</p>
            <div className="son-remplacer">
              <input
                ref={choixFichier}
                type="file"
                accept="audio/*,.mp3,.ogg,.flac,.wav,.m4a"
                aria-label="Fichier de remplacement"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) remplacer(f);
                }}
              />
              <Bouton icone={Upload} ecrit disabled={envoi !== undefined} onClick={() => choixFichier.current?.click()}>
                Remplacer le fichier
              </Bouton>
              {envoi && (
                <span role="status">
                  Envoi en cours{envoi.gros ? ` ${envoi.pct} %` : ''}
                  {envoi.gros && <progress max={100} value={envoi.pct} aria-label="Envoi du fichier" />}
                </span>
              )}
            </div>
            {avisFichier && (
              <Alerte
                action={
                  <span className="sons-avis-actions">
                    {avisFichier.fichier && <Bouton petit icone={RotateCcw} onClick={() => remplacer(avisFichier.fichier!)}>Réessayer</Bouton>}
                    <Bouton petit variante="fantome" onClick={() => setAvisFichier(undefined)}>Fermer</Bouton>
                  </span>
                }
              >
                {avisFichier.texte}
              </Alerte>
            )}
          </>
        ) : (
          <dl className="son-lecture">
            <dt>Nom</dt>
            <dd>{son.nom}</dd>
            <dt>Type</dt>
            <dd>{LIBELLE_TYPE[son.type]}</dd>
            {Object.keys(son.etiquettes).length > 0 && (
              <>
                <dt>Étiquettes</dt>
                <dd className="son-puces">
                  {Object.entries(son.etiquettes).flatMap(([c, vs]) => vs.map((v) => <Pastille key={`${c}${v}`} sens="neutre">{`${c} : ${v}`}</Pastille>))}
                </dd>
              </>
            )}
            {[
              ['Description', son.description],
              ['Source', son.source],
              ['Auteur', son.auteur],
              ['Licence', son.licence],
              ['Adresse', son.adresse],
              ['Référence d’origine', son.referenceOrigine ?? ''],
            ].map(([lib, v]) =>
              v === '' ? null : (
                <Fragment key={lib}>
                  <dt>{lib}</dt>
                  <dd>{v}</dd>
                </Fragment>
              ),
            )}
            {son.boucleSansCouture && (
              <>
                <dt>Boucle sans coupure</dt>
                <dd>Oui</dd>
              </>
            )}
          </dl>
        )}
      </Panneau>

      <Panneau titre="Mesures">
        <div className="son-mesures">
          {(() => {
            const l = lignesMesures(son);
            return (
              <>
                {l.fichier.length > 0 && <p>{l.fichier.map((x, i) => <span key={x}>{i > 0 && ' · '}<span className="mesure">{x}</span></span>)}</p>}
                {l.sonie.length > 0 && <p>{l.sonie.map((x, i) => <span key={x}>{i > 0 && ' · '}<span className="mesure">{x}</span></span>)}</p>}
                {l.gain && <p className="son-note">{l.gain}</p>}
                {l.etat && <p className="son-note" role="status">{l.etat}</p>}
              </>
            );
          })()}
        </div>
      </Panneau>

      {globale ? (
        <Panneau
          titre="Bibliothèques"
          actions={<Bouton icone={Library} onClick={() => setImporter(true)}>Importer dans…</Bouton>}
        >
          {(son.dejaDans ?? []).length === 0 ? (
            <p className="son-note">Aucune de vos bibliothèques ne tient ce son.</p>
          ) : (
            <ul className="son-bibliotheques">
              {(son.dejaDans ?? []).map((b) => (
                <li key={`${b.systeme ? 's' : 'u'}${b.id}`}>
                  <Link to={b.systeme ? `/systemes/${b.systemeId ?? b.id}/sons` : adresseSon(b.id, son.cle)}>Dans {b.nom}</Link>
                </li>
              ))}
            </ul>
          )}
        </Panneau>
      ) : null}

      {!globale && suiteUtil && suiteUtil.lignes.length > 0 && (
        <Panneau titre="Utilisé dans">
          <ul className="son-utilise">
            {suiteUtil.lignes.map((u) =>
              sys ? (
                <li key={u.sectionId}>
                  <Link to={`/systemes/${sid}/fiches/${u.ficheId}`}>{u.ficheTitre}</Link> — {u.sectionTitre}
                </li>
              ) : (
                <LigneFicheLiee key={u.sectionId} universId={id} fiche={ficheDeUtilisation(u, Number(id))} qualificatif={u.sectionTitre} />
              ),
            )}
          </ul>
          {suiteUtil.etat === 'echec' && (
            <Alerte action={<Bouton petit onClick={() => void voirLaSuite()}>Réessayer</Bouton>}>Impossible de charger la suite.</Alerte>
          )}
          {suiteUtil.suivante && (
            <div className="actions">
              <Bouton variante="fantome" disabled={suiteUtil.etat === 'chargement'} onClick={() => void voirLaSuite()}>
                {suiteUtil.etat === 'chargement' ? 'Chargement…' : 'Voir la suite'}
              </Bouton>
            </div>
          )}
        </Panneau>
      )}

      {globale ? null : ecrit && son.propre ? (
        <Panneau titre={sys ? 'Partie de la bibliothèque' : 'Dans cette bibliothèque'}>
          <Interrupteur
            etiquette="Ouvert aux joueurs"
            ecrit
            coche={son.visibilite === 'joueurs'}
            onChange={(v) => {
              const avant = son;
              setSon({ ...avant, visibilite: v ? 'joueurs' : 'mj' });
              void enregistrer({ bibliotheque: { visibilite: v ? 'joueurs' : 'mj' } }).then((r) => {
                if (!r) setSon(avant);
              });
            }}
          />
          {son.visibilite === 'mj' && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
          <ChampPastilles
            etiquette="Étiquettes de cette bibliothèque"
            valeurs={son.etiquettesPropres}
            max={Number.MAX_SAFE_INTEGER}
            longueurMax={40}
            quoi="étiquettes"
            onChange={(v) => void enregistrer({ bibliotheque: { etiquettesPropres: v } })}
          />
          <Champ
            etiquette="Notes"
            zone
            facultatif
            value={saisie.notes}
            erreur={erreurs.notes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setSaisie((x) => ({ ...x, notes: e.target.value }))}
            onBlur={() => void quitter('notes')}
          />
          {son.notesHtml.trim() !== '' && <Markdown className="son-notes" html={son.notesHtml} label="Notes rendues" />}
          <div className="actions">
            <Bouton variante="danger" ecrit disabled={ouverture} onClick={() => void demanderRetrait()}>
              {sys ? 'Retirer du système' : 'Retirer de la bibliothèque'}
            </Bouton>
          </div>
        </Panneau>
      ) : !sys && ecrit && !son.propre && son.origine === 'systeme' ? (
        // The library part of a system's sound is the system's GMs': text, no field, no button, no disabled control.
        <Panneau titre="Partie du système">
          <p className="son-note">Seuls les MJ du système la modifient.</p>
          <dl className="son-lecture">
            <dt>Ouvert aux joueurs</dt>
            <dd>{son.visibilite === 'joueurs' ? 'Oui' : 'Non (MJ seul)'}</dd>
            {son.etiquettesPropres.length > 0 && (
              <>
                <dt>Étiquettes du système</dt>
                <dd className="son-puces">{son.etiquettesPropres.map((t) => <Pastille key={t} sens="neutre">{t}</Pastille>)}</dd>
              </>
            )}
            {son.notesHtml.trim() !== '' && (
              <>
                <dt>Notes</dt>
                <dd><Markdown className="son-notes" html={son.notesHtml} label="Notes" /></dd>
              </>
            )}
          </dl>
        </Panneau>
      ) : (
        (son.etiquettesPropres.length > 0 || son.notesHtml.trim() !== '') && (
          <Panneau titre="Dans cette bibliothèque">
            {son.etiquettesPropres.length > 0 && (
              <div className="son-puces" aria-label="Étiquettes de cette bibliothèque">
                {son.etiquettesPropres.map((t) => <Pastille key={t} sens="neutre">{t}</Pastille>)}
              </div>
            )}
            {son.notesHtml.trim() !== '' && <Markdown className="son-notes" html={son.notesHtml} label="Notes" />}
          </Panneau>
        )
      )}

      {importer && (
        <ImporterDans
          son={{ cle: son.cle, nom: son.nom, dejaDans: son.dejaDans ?? [] }}
          onFermer={() => setImporter(false)}
          onImporte={() => setRev((n) => n + 1)}
        />
      )}

      {boite && (
        <BoiteDialogue
          titre={sys ? 'Retirer ce son du système ?' : `Retirer ${son.nom} de la bibliothèque de cet univers ?`}
          texte={
            sys
              ? vues
                ? 'Ces sections le perdront :'
                : 'Aucune section de l’espace du système ne l’utilise.'
              : vues
                ? 'Le son n’apparaîtra plus dans les sons de cet univers. Ces sections gardent une entrée « son manquant » :'
                : 'Le son n’apparaîtra plus dans les sons de cet univers.'
          }
          action={sys ? 'Retirer' : vues ? `Retirer « ${son.nom} »` : 'Retirer'}
          enCours={retrait.enCours}
          onConfirmer={() => void retirer()}
          onFermer={() => setBoite(false)}
        >
          {vues && (
            <ul className="son-utilise">
              {vues.map((u) => (
                <li key={u.sectionId}>
                  {sys ? <Link to={`/systemes/${sid}/fiches/${u.ficheId}`}>{u.ficheTitre}</Link> : u.ficheTitre} — {u.sectionTitre}
                </li>
              ))}
            </ul>
          )}
          {retrait.echec && <p role="alert" className="echec">L’action n’a pas abouti. Réessayez.</p>}
        </BoiteDialogue>
      )}
    </div>
  );
}
