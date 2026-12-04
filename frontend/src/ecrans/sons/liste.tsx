import { Lock, Music, RotateCcw, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { appeler, envoyerFichier, ErreurApi, lire, useConnexionPerdue } from '../../api';
import { useBasculeMode, useCharge } from '../../cadre-contexte';
import { lecteur, useLecteur } from '../../sons/lecteur';
import type { UniversListe } from '../../types';
import { Alerte, Bouton, ChargementListe, ErreurChargement, LigneSon, ListeSons, Pastille, useSurvolPage, useToasts, VideIcone, VoileDepot, ZoneDepot } from '../../ui';
import '../ecrans.css';
import {
  adresseSon,
  apiSons,
  fichierSon,
  idLecture,
  LIBELLE_TYPE,
  nomDuFichier,
  suffixeMode,
  tailleLisible,
  ECHEC_LECTURE,
  type Son,
} from './commun';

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
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const [univers] = useCharge<UniversListe>(`/api/univers/${id}`);
  const role = univers.etat === 'ok' ? univers.valeur.role : undefined;
  const mode = useBasculeMode(role === 'mj');
  const mj = role === 'mj' && mode === 'mj';
  const q = suffixeMode(mode === 'joueur');
  const jouant = useLecteur().entrees;

  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur'>('chargement');
  const [sons, setSons] = useState<Son[]>([]);
  const [rev, setRev] = useState(0);
  const [envois, setEnvois] = useState<Envoi[]>([]);
  const [avis, setAvis] = useState<Avis[]>([]);
  const sonsRef = useRef<Son[]>([]);
  sonsRef.current = sons;
  const prochain = useRef(1);

  useEffect(() => {
    if (univers.etat !== 'ok') return;
    let actif = true;
    // A refresh keeps the list already shown.
    if (sonsRef.current.length === 0) setEtat('chargement');
    lire<{ sons: Son[] }>(`${apiSons(id)}${q}`).then(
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
  }, [id, q, rev, univers.etat]);

  const envoyer = useCallback(
    (fichier: File, numero: number) => {
      setAvis((a) => a.filter((x) => x.numero !== numero));
      setEnvois((e) => [...e.filter((x) => x.numero !== numero), { numero, fichier, pct: 0 }]);
      const { promesse } = envoyerFichier<Son>(
        apiSons(id),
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
    [id],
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
      await appeler('POST', `${apiSons(id)}/${encodeURIComponent(a.existant)}/importer`);
    } catch (e) {
      // Already in this library: the sound is there, open it all the same.
      if (!(e instanceof ErreurApi && e.code === 'son_existant')) {
        toast('Enregistrement impossible');
        return;
      }
    }
    navigate(adresseSon(id, a.existant));
  }

  async function basculer(s: Son) {
    const lid = idLecture(id, s.cle);
    try {
      await lecteur().jouer({ id: lid, nom: s.nom, type: s.type, url: fichierSon(id, s.cle, mode === 'joueur') });
    } catch {
      toast(ECHEC_LECTURE);
    }
  }

  const { survol, props } = useSurvolPage(mj, deposer);

  if (univers.etat === 'chargement') return <ChargementListe texte="Chargement des sons…" />;

  return (
    <div className="sons-page" {...props}>
      {survol && <VoileDepot texte="Déposez les sons pour les ajouter." />}
      <header className="sons-tete">
        <h1>Sons</h1>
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
      {etat === 'ok' && sons.length === 0 && (
        <VideIcone icone={Music}>
          <p>{mj ? 'Aucun son — Ajouter un son' : 'Aucun son pour l’instant'}</p>
        </VideIcone>
      )}
      {sons.length > 0 && etat !== 'erreur' && (
        <ListeSons etiquette="Sons de l’univers">
          {sons.map((s) => (
            <LigneSon
              key={s.cle}
              nom={s.nom}
              vers={adresseSon(id, s.cle, mode === 'joueur')}
              meta={[s.source, tailleLisible(s.taille)].filter((m) => m !== '')}
              joue={jouant.some((e) => e.id === idLecture(id, s.cle))}
              onBasculer={() => void basculer(s)}
              pastilles={
                <>
                  <Pastille sens="neutre">{LIBELLE_TYPE[s.type]}</Pastille>
                  {mj && s.visibilite === 'mj' && <Pastille sens="mj" icone={Lock}>MJ seul</Pastille>}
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
