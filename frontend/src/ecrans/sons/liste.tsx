import { Check, Dices, EyeOff, Lock, Music, RotateCcw, Tag, Tags, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { appeler, envoyerFichier, ErreurApi, lire, useConnexionPerdue } from '../../api';
import { useBasculeMode, useCharge } from '../../cadre-contexte';
import { useSysteme } from '../../systeme-contexte';
import { lecteur, useLecteur } from '../../sons/lecteur';
import type { UniversListe } from '../../types';
import { Alerte, Bouton, Champ, ChargementListe, ErreurChargement, LigneSon, ListeSons, Menu, PageIntrouvable, Pastille, PuceFiltre, useSurvolPage, useToasts, VideIcone, VoileDepot, ZoneDepot } from '../../ui';
import '../ecrans.css';
import {
  adresseDeFiltres,
  auPlus,
  dateValide,
  filtresDeAdresse,
  nbFiltres,
  requeteDeFiltres,
  TYPES,
  useCategories,
  type Filtres,
  espaceSons,
  useAccesSysteme,
  LIBELLE_TYPE,
  nomDuFichier,
  suffixeMode,
  tailleLisible,
  ECHEC_LECTURE,
  type Son,
  dureeDeLigne,
  minutesEnSecondes,
} from './commun';

const SANS = 'sans étiquette';
const MAX_CHIPS = 8;

/** The active filters in the user's words, in the order of the bar (chips and the empty-result line). */
export function puces(f: Filtres): { cle: string; libelle: string; retirer: (f: Filtres) => Filtres }[] {
  const l: { cle: string; libelle: string; retirer: (f: Filtres) => Filtres }[] = [];
  if (f.q.trim() !== '') l.push({ cle: 'q', libelle: `« ${f.q.trim()} »`, retirer: (x) => ({ ...x, q: '' }) });
  for (const t of f.types) l.push({ cle: `t:${t}`, libelle: `type ${LIBELLE_TYPE[t]}`, retirer: (x) => ({ ...x, types: x.types.filter((y) => y !== t) }) });
  for (const e of f.etiquettes) l.push({ cle: `e:${e}`, libelle: `étiquette ${e.replace(':', ' : ')}`, retirer: (x) => ({ ...x, etiquettes: x.etiquettes.filter((y) => y !== e) }) });
  for (const c of f.sans) l.push({ cle: `s:${c}`, libelle: `${SANS} dans ${c}`, retirer: (x) => ({ ...x, sans: x.sans.filter((y) => y !== c) }) });
  for (const e of f.propres) l.push({ cle: `p:${e}`, libelle: `étiquette propre ${e}`, retirer: (x) => ({ ...x, propres: x.propres.filter((y) => y !== e) }) });
  if (f.source.trim() !== '') l.push({ cle: 'source', libelle: `source ${f.source.trim()}`, retirer: (x) => ({ ...x, source: '' }) });
  if (f.boucle) l.push({ cle: 'boucle', libelle: 'boucle sans coupure', retirer: (x) => ({ ...x, boucle: false }) });
  if (f.nonEcoute) l.push({ cle: 'ne', libelle: 'non écouté', retirer: (x) => ({ ...x, nonEcoute: false }) });
  if (f.depuis !== '') l.push({ cle: 'depuis', libelle: `depuis le ${f.depuis}`, retirer: (x) => ({ ...x, depuis: '' }) });
  const minutes = (m: string) => `${m} min`;
  if (f.dureeMin !== '') l.push({ cle: 'dmin', libelle: `durée d’au moins ${minutes(f.dureeMin)}`, retirer: (x) => ({ ...x, dureeMin: '' }) });
  if (f.dureeMax !== '') l.push({ cle: 'dmax', libelle: `durée d’au plus ${minutes(f.dureeMax)}`, retirer: (x) => ({ ...x, dureeMax: '' }) });
  return l;
}

const SEUIL_PROGRES = 5 * 1024 * 1024;
const FORMATS = 'audio/*,.mp3,.ogg,.flac,.wav,.m4a';

interface Envoi {
  numero: number;
  fichier: File;
  pct: number;
}

/** What stays under the list for a file that did not go through: a danger alert, or the duplicate's notice. */
interface Avis {
  numero: number;
  nom: string;
  sens: 'danger' | 'avertissement';
  texte: string;
  /** The key of the sound already there (a duplicate). */
  existant?: string;
  /** « Réessayer »: the file is sent again from the start. */
  fichier?: File;
}

/** The refusal of a deposit as the alert says it. */
export function avisDeRefus(e: unknown, numero: number, fichier: File, existants: Son[]): Avis {
  const base = { numero, nom: fichier.name };
  if (e instanceof ErreurApi) {
    if (e.code === 'son_existant' && typeof e.details?.cle === 'string') {
      const cle = e.details.cle;
      const connu = existants.find((s) => s.cle === cle);
      return { ...base, sens: 'avertissement', texte: `Ce fichier existe déjà : ${connu?.nom ?? cle}`, existant: cle };
    }
    if (e.statut === 413 || e.code === 'fichier_trop_lourd') {
      const limite = e.details?.limiteMo;
      return { ...base, sens: 'danger', texte: typeof limite === 'number' ? `Fichier trop lourd (limite ${limite} Mo)` : 'Fichier trop lourd' };
    }
    if (e.code === 'format_inconnu') {
      return { ...base, sens: 'danger', texte: 'Ce fichier n’est pas un son reconnu (mp3, ogg, flac, wav, m4a).' };
    }
    if (e.statut === 0) return { ...base, sens: 'danger', texte: 'Envoi interrompu', fichier };
  }
  return { ...base, sens: 'danger', texte: 'L’action n’a pas abouti. Réessayez.' };
}

/** E-31 Sound library: the sounds of the universe the account reads; the GM deposits, anyone plays in one click. */
export function ListeDesSons() {
  const { id = '', sid } = useParams();
  const esp = espaceSons({ id, sid });
  const sys = esp.systeme;
  const navigate = useNavigate();
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const [univers] = useCharge<UniversListe>(sys ? null : `/api/univers/${id}`);
  const acces = useAccesSysteme(sys);
  const { recharger: rechargerSysteme } = useSysteme();
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  // A system's door knows no player mode: the account's own right decides.
  const mode = useBasculeMode(!sys && role === 'mj');
  const pret = sys ? acces === 'ok' : univers.etat === 'ok';
  const mj = sys ? acces === 'ok' : role === 'mj' && mode === 'mj';
  const q = sys ? '' : suffixeMode(mode === 'joueur');
  const jouant = useLecteur().entrees;

  const [params, setParams] = useSearchParams();
  // The bar reads the player mode of a system's page in the address: it stays there.
  const modeAdresse = sys && params.get('mode') === 'joueur';
  const filtres = filtresDeAdresse(params, mj);
  const requete = requeteDeFiltres(filtres, !sys && mode === 'joueur');
  const cats = useCategories();
  const [texte, setTexte] = useState(filtres.q);
  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur'>('chargement');
  const [sons, setSons] = useState<Son[]>([]);
  const [tous, setTous] = useState<Son[]>([]);
  const [rev, setRev] = useState(0);
  const [envois, setEnvois] = useState<Envoi[]>([]);
  const [avis, setAvis] = useState<Avis[]>([]);
  const sonsRef = useRef<Son[]>([]);
  sonsRef.current = sons;
  const prochain = useRef(1);

  useEffect(() => {
    if (!pret) return;
    let actif = true;
    // A refresh keeps the list already shown.
    if (sonsRef.current.length === 0) setEtat('chargement');
    lire<{ sons: Son[] }>(`${esp.api}${requete}`).then(
      (r) => {
        if (!actif) return;
        setSons(r.sons);
        setEtat('ok');
      },
      () => actif && setEtat('erreur'),
    );
    return () => {
      actif = false;
    };
  }, [id, sid, requete, rev, pret]);

  // The library's own tags and the sources offered by the menus come from the unfiltered list.
  useEffect(() => {
    if (!pret) return;
    let actif = true;
    lire<{ sons: Son[] }>(`${esp.api}${q}`).then((r) => actif && setTous(r.sons), () => undefined);
    return () => {
      actif = false;
    };
  }, [id, sid, q, rev, pret]);

  const changer = (f: Filtres) => {
    const p = adresseDeFiltres(f);
    if (modeAdresse) p.set('mode', 'joueur');
    setParams(p, { replace: true });
  };
  // The text is typed freely; the address (and the search) follows a moment after.
  useEffect(() => {
    if (texte === filtres.q) return;
    const t = setTimeout(() => changer({ ...filtres, q: texte }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texte]);
  useEffect(() => setTexte(filtres.q), [filtres.q]);

  const envoyer = useCallback(
    (fichier: File, numero: number) => {
      setAvis((a) => a.filter((x) => x.numero !== numero));
      setEnvois((e) => [...e.filter((x) => x.numero !== numero), { numero, fichier, pct: 0 }]);
      const { promesse } = envoyerFichier<Son>(
        esp.api,
        fichier,
        (pct) => setEnvois((e) => e.map((x) => (x.numero === numero ? { ...x, pct } : x))),
        'POST',
        { nom: nomDuFichier(fichier.name), type: 'musique', visibilite: 'mj' },
      );
      promesse.then(
        () => {
          setEnvois((e) => e.filter((x) => x.numero !== numero));
          setRev((n) => n + 1);
        },
        (e: unknown) => {
          setEnvois((l) => l.filter((x) => x.numero !== numero));
          setAvis((a) => [...a, avisDeRefus(e, numero, fichier, sonsRef.current)]);
        },
      );
    },
    [id, sid],
  );

  const deposer = useCallback(
    (fichiers: File[]) => {
      if (!mj) return;
      for (const f of fichiers) envoyer(f, prochain.current++);
    },
    [mj, envoyer],
  );

  const fermer = (numero: number) => setAvis((a) => a.filter((x) => x.numero !== numero));

  async function importer(a: Avis) {
    if (!a.existant) return;
    try {
      await appeler('POST', `${esp.api}/${encodeURIComponent(a.existant)}/importer`);
    } catch (e) {
      // Already in this library: the sound is there, open it all the same.
      if (!(e instanceof ErreurApi && e.code === 'son_existant')) {
        toast('Enregistrement impossible');
        return;
      }
    }
    navigate(esp.fiche(a.existant, modeAdresse));
  }

  async function basculer(s: Son) {
    const lid = esp.idLecture(s.cle);
    try {
      await lecteur().jouer({ id: lid, nom: s.nom, type: s.type, url: esp.fichier(s.cle, !sys && mode === 'joueur'), gain: s.gain });
    } catch {
      toast(ECHEC_LECTURE);
    }
  }

  const { survol, props } = useSurvolPage(mj, deposer);

  const visibles = filtres.types.length > 1 ? sons.filter((s) => filtres.types.includes(s.type)) : sons;
  const actifs = puces(filtres);
  const proprement = [...new Set(tous.flatMap((s) => s.etiquettesPropres))].sort((a, b) => a.localeCompare(b, 'fr'));
  const sources = [...new Set(tous.map((s) => s.source).filter((x) => x !== ''))].sort((a, b) => a.localeCompare(b, 'fr'));
  const bascule = (liste: string[], v: string) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);
  const bMin = minutesEnSecondes(filtres.dureeMin);
  const bMax = minutesEnSecondes(filtres.dureeMax);
  const dureeInvalide =
    (filtres.dureeMin !== '' && bMin === null) || (filtres.dureeMax !== '' && bMax === null) ||
    (bMin !== null && bMax !== null && bMin > bMax);
  const depuisInvalide = filtres.depuis !== '' && !dateValide(filtres.depuis);

  const entreesEtiquettes = cats.categories.flatMap((c) => [
    { titre: c.nom },
    {
      libelle: SANS,
      icone: filtres.sans.includes(c.nom) ? Check : undefined,
      onChoisir: () => changer({ ...filtres, sans: bascule(filtres.sans, c.nom) }),
    },
    ...c.valeurs.map((v) => ({
      libelle: v,
      icone: filtres.etiquettes.includes(`${c.nom}:${v}`) ? Check : undefined,
      onChoisir: () => changer({ ...filtres, etiquettes: bascule(filtres.etiquettes, `${c.nom}:${v}`) }),
    })),
  ]);

  if (sys && acces === 'introuvable') return <PageIntrouvable retour="systemes" />;
  if (sys && acces === 'erreur') return <ErreurChargement texte="Impossible de charger ce système." onReessayer={rechargerSysteme} />;
  if (sys ? acces === 'chargement' : univers.etat === 'chargement') return <ChargementListe texte="Chargement des sons…" />;

  return (
    <div className="sons-page" {...props}>
      {survol && <VoileDepot texte="Déposez les sons pour les ajouter." />}
      <header className="sons-tete">
        <h1>Sons</h1>
        {etat === 'ok' && <span className="sons-compte" role="status">{visibles.length} {visibles.length > 1 ? 'sons' : 'son'}</span>}
      </header>

      {mj && (
        <ZoneDepot
          onFichiers={deposer}
          libelle="Ajouter un son"
          texte="Déposez des sons ici"
          accept={FORMATS}
          desactive={perdue}
        />
      )}

      {envois.length > 0 && (
        <ul className="sons-envois" aria-label="Envois en cours">
          {envois.map((e) => (
            <li key={e.numero}>
              <span className="tronque" title={e.fichier.name}>{e.fichier.name}</span>
              <span role="status">
                Envoi en cours{e.fichier.size > SEUIL_PROGRES ? ` ${e.pct} %` : ''}
              </span>
              {e.fichier.size > SEUIL_PROGRES && <progress max={100} value={e.pct} aria-label={`Envoi de ${e.fichier.name}`} />}
            </li>
          ))}
        </ul>
      )}

      <div className="sons-filtres" role="search">
        <Champ
          etiquette="Chercher un son"
          type="search"
          value={texte}
          autoComplete="off"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTexte(e.target.value)}
        />
        <div className="sons-filtres-ligne">
          {TYPES.map((t) => (
            <PuceFiltre key={t} actif={filtres.types.includes(t)} onChange={() => changer({ ...filtres, types: bascule(filtres.types, t) as typeof filtres.types })}>
              {LIBELLE_TYPE[t]}
            </PuceFiltre>
          ))}
          {cats.etat === 'ok' && cats.categories.length > 0 && (
            <Menu etiquette="Étiquettes" varianteDeclencheur="fantome-petit" icone={Tags} declencheur="Étiquettes" aligne="debut" entrees={entreesEtiquettes} />
          )}
          {mj && (
            <Menu
              etiquette="Étiquettes propres"
              varianteDeclencheur="fantome-petit"
              icone={Tag}
              declencheur="Étiquettes propres"
              aligne="debut"
              entrees={
                proprement.length === 0
                  ? [{ contenu: <span>Aucune étiquette propre</span> }]
                  : proprement.map((t) => ({
                      libelle: t,
                      icone: filtres.propres.includes(t) ? Check : undefined,
                      onChoisir: () => changer({ ...filtres, propres: bascule(filtres.propres, t) }),
                    }))
              }
            />
          )}
          <PuceFiltre actif={filtres.boucle} onChange={(v) => changer({ ...filtres, boucle: v })}>Boucle sans coupure</PuceFiltre>
          {mj && <PuceFiltre actif={filtres.nonEcoute} onChange={(v) => changer({ ...filtres, nonEcoute: v })}>Non écouté</PuceFiltre>}
        </div>
        <div className="sons-filtres-ligne">
          <Champ
            etiquette="Source"
            list="sons-sources"
            value={filtres.source}
            autoComplete="off"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ ...filtres, source: e.target.value })}
          />
          <datalist id="sons-sources">{sources.map((x) => <option key={x} value={x} />)}</datalist>
          <Champ
            etiquette="Depuis"
            type="date"
            value={filtres.depuis}
            erreur={depuisInvalide ? 'Date invalide' : undefined}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ ...filtres, depuis: e.target.value })}
          />
            <Champ
              etiquette="Durée Min (minutes)"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={filtres.dureeMin}
              erreur={dureeInvalide ? 'Durée invalide' : undefined}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ ...filtres, dureeMin: e.target.value })}
            />
            <Champ
              etiquette="Durée Max (minutes)"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={filtres.dureeMax}
              erreur={dureeInvalide ? 'Durée invalide' : undefined}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => changer({ ...filtres, dureeMax: e.target.value })}
            />
        </div>
        {actifs.length > 0 && (
          <div className="sons-filtres-ligne" aria-label="Filtres actifs">
            {actifs.slice(0, MAX_CHIPS).map((a) => (
              <PuceFiltre key={a.cle} actif onChange={() => changer(a.retirer(filtres))}>{a.libelle}</PuceFiltre>
            ))}
            {actifs.length > MAX_CHIPS && <span className="sons-plus">+{actifs.length - MAX_CHIPS} filtres</span>}
            <Bouton petit variante="fantome" onClick={() => changer({ q: '', types: [], etiquettes: [], sans: [], propres: [], source: '', boucle: false, nonEcoute: false, depuis: '', dureeMin: '', dureeMax: '' })}>
              Effacer les filtres
            </Bouton>
          </div>
        )}
      </div>

      {perdue && etat === 'ok' && (
        <Alerte
          sens="avertissement"
          action={<Bouton petit icone={RotateCcw} onClick={() => setRev((n) => n + 1)}>Réessayer</Bouton>}
        >
          <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" /> Connexion perdue — la liste peut être périmée
        </Alerte>
      )}

      {etat === 'chargement' && <ChargementListe texte="Chargement des sons…" />}
      {etat === 'erreur' && <ErreurChargement texte="Impossible de charger les sons" onReessayer={() => setRev((n) => n + 1)} />}
      {etat === 'ok' && visibles.length === 0 && nbFiltres(filtres) === 0 && (
        <VideIcone icone={Music}>
          <p>{sys ? 'Aucun son dans ce système — Ajouter un son' : mj ? 'Aucun son — Ajouter un son' : 'Aucun son pour l’instant'}</p>
        </VideIcone>
      )}
      {etat === 'ok' && visibles.length === 0 && nbFiltres(filtres) > 0 && (
        <VideIcone icone={Music}>
          <p>Aucun résultat pour {actifs.map((a) => a.libelle).join(' + ')}</p>
        </VideIcone>
      )}
      {visibles.length > 0 && etat !== 'erreur' && (
        <ListeSons etiquette={sys ? 'Sons du système' : 'Sons de l’univers'}>
          {visibles.map((s) => (
            <LigneSon
              key={s.cle}
              nom={s.nom}
              vers={esp.fiche(s.cle, sys ? modeAdresse : mode === 'joueur')}
              meta={[dureeDeLigne(s) ?? '', s.source, tailleLisible(s.taille)].filter((m) => m !== '')}
              joue={jouant.some((e) => e.id === esp.idLecture(s.cle))}
              onBasculer={() => void basculer(s)}
              pastilles={
                <>
                  <Pastille sens="neutre">{LIBELLE_TYPE[s.type]}</Pastille>
                  {!sys && s.origine === 'systeme' && <Pastille sens="accent" icone={Dices}>Système</Pastille>}
                  {!sys && mj && s.visibilite === 'mj' && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
                  {mj && !s.ecoute && <Pastille sens="accent" icone={EyeOff}>non écouté</Pastille>}
                  {auPlus(Object.values(s.etiquettes).flat(), 2).vus.map((t) => <Pastille key={`g${t}`} sens="neutre">{t}</Pastille>)}
                  {auPlus(Object.values(s.etiquettes).flat(), 2).reste > 0 && <Pastille sens="neutre">+{auPlus(Object.values(s.etiquettes).flat(), 2).reste}</Pastille>}
                  {s.propre && auPlus(s.etiquettesPropres, 3).vus.map((t) => <Pastille key={`p${t}`} sens="neutre">{t}</Pastille>)}
                  {s.propre && auPlus(s.etiquettesPropres, 3).reste > 0 && <Pastille sens="neutre">+{auPlus(s.etiquettesPropres, 3).reste}</Pastille>}
                </>
              }
            />
          ))}
        </ListeSons>
      )}

      {avis.length > 0 && (
        <div className="sons-avis">
          {avis.map((a) => (
            <Alerte
              key={a.numero}
              sens={a.sens}
              action={
                <span className="sons-avis-actions">
                  {a.existant && <Bouton petit variante="principal" onClick={() => void importer(a)}>Importer celui-là</Bouton>}
                  {a.fichier && a.sens === 'danger' && a.texte === 'Envoi interrompu' && (
                    <Bouton petit icone={RotateCcw} onClick={() => envoyer(a.fichier!, a.numero)}>Réessayer</Bouton>
                  )}
                  <Bouton petit variante="fantome" onClick={() => fermer(a.numero)}>Fermer</Bouton>
                </span>
              }
            >
              {a.existant ? a.texte : `${a.nom} : ${a.texte}`}
            </Alerte>
          ))}
        </div>
      )}
    </div>
  );
}
