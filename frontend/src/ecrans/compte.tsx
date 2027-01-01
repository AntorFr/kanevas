import { UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { ErreurApi, appeler, useConnexionPerdue } from '../api';
import { useMoi, useRechargerMoi } from '../cadre-contexte';
import type { Ecran } from '../registre';
import type { Moi } from '../types';
import { Alerte, Bouton, ErreurChargement, useToasts } from '../ui';
import { ChampCompte } from '../ui/champ-compte';
import './ecrans.css';
import './compte.css';

const PSEUDO_MAX = 40;
/** A value that signed in stays reserved for the account for 30 days (AD-connexion-10): the warning under each field. */
const AVERTISSEMENTS = {
  login:
    'Votre ancien identifiant, s’il vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par lui. Ensuite il redevient libre, et vous risquez de ne plus retrouver ce compte.',
  mail: 'Votre ancienne adresse, si elle vous a déjà connecté, vous reconnaît encore 30 jours, prolongés à chaque connexion par elle. Ensuite elle redevient libre, et vous risquez de ne plus retrouver ce compte.',
};
/** The server's refusal that names no field alone: login and mail emptied together. */
const REFUS_AUCUN = 'Gardez au moins un identifiant ou une adresse email.';

type Champs = 'pseudo' | 'login' | 'mail';
interface Valeurs {
  pseudo: string;
  login: string;
  mail: string;
}

const depuis = (m: Moi): Valeurs => ({ pseudo: m.pseudo ?? '', login: m.username ?? '', mail: m.mail ?? '' });

/** E-connexion-2 Mon compte: the account's own three names, outside any universe (AD-connexion-4). */
function MonCompte() {
  const moi = useMoi();
  const rechargerMoi = useRechargerMoi();
  const { toast } = useToasts();
  const perdue = useConnexionPerdue();
  // After a save the context reads again: the form keeps the last answer instead of going back to the skeleton.
  const derniere = useRef<Moi | undefined>(undefined);
  if (moi.etat === 'ok') derniere.current = moi.valeur;
  const lu = moi.etat === 'ok' ? moi.valeur : moi.etat === 'chargement' ? derniere.current : undefined;

  const [initial, setInitial] = useState<Valeurs>({ pseudo: '', login: '', mail: '' });
  const [valeurs, setValeurs] = useState<Valeurs>(initial);
  const [erreurs, setErreurs] = useState<Partial<Record<Champs, string>>>({});
  const [horsChamp, setHorsChamp] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (!lu) return;
    const v = depuis(lu);
    setInitial(v);
    setValeurs(v);
  }, [lu?.pseudo, lu?.username, lu?.mail]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lu && moi.etat === 'erreur') {
    return (
      <div className="page-compte">
        <ErreurChargement page texte="Impossible de charger votre compte." onReessayer={rechargerMoi} desactive={perdue} />
      </div>
    );
  }
  if (!lu) {
    return (
      <div className="page-compte" aria-busy="true">
        <h1>Mon compte</h1>
        <div className="panneau-compte" aria-label="Chargement de votre compte">
          {[0, 1, 2].map((i) => (
            <div key={i} className="squelette squelette-champ" />
          ))}
        </div>
      </div>
    );
  }

  const changes = (Object.keys(valeurs) as Champs[]).filter((k) => valeurs[k] !== initial[k]);
  const trop = Array.from(valeurs.pseudo).length > PSEUDO_MAX;
  // Changing a login or a mail already filled can lose the account later; filling an empty one cannot.
  const risque = (k: 'login' | 'mail') => initial[k] !== '' && valeurs[k] !== initial[k];

  function poser(k: Champs, v: string) {
    setValeurs((x) => ({ ...x, [k]: v }));
    setErreurs((x) => ({ ...x, [k]: undefined }));
    setHorsChamp(null);
  }

  function annuler() {
    setValeurs(initial);
    setErreurs({});
    setHorsChamp(null);
  }

  async function enregistrer(e: FormEvent) {
    e.preventDefault();
    if (changes.length === 0 || trop || perdue || enCours) return;
    setEnCours(true);
    setErreurs({});
    setHorsChamp(null);
    const corps: Record<string, string | null> = {};
    for (const k of changes) corps[k] = valeurs[k].trim() === '' ? null : valeurs[k].trim();
    try {
      await appeler('PATCH', '/api/moi', corps);
      toast('Compte enregistré');
      rechargerMoi();
    } catch (err) {
      const champ = err instanceof ErreurApi ? err.details?.champ : undefined;
      if (err instanceof ErreurApi && err.statut !== 0 && (champ === 'pseudo' || champ === 'login' || champ === 'mail') && err.message !== REFUS_AUCUN) {
        setErreurs({ [champ]: err.message });
      } else if (err instanceof ErreurApi && err.statut !== 0 && err.message !== 'Erreur.') {
        setHorsChamp(err.message);
      } else if (!(err instanceof ErreurApi && err.statut === 0)) {
        setHorsChamp('Impossible d’enregistrer.');
      }
    } finally {
      setEnCours(false);
    }
  }

  const inactif = changes.length === 0 || trop;
  return (
    <div className="page-compte">
      <header className="tete-liste">
        <span className="glyphe-type" aria-hidden="true">
          <UserRound size={20} strokeWidth={1.75} />
        </span>
        <h1>Mon compte</h1>
      </header>
      <p className="intro">Ce qui vous désigne dans Kanevas. Votre pseudo est affiché partout à la place de votre identifiant.</p>
      <form className="panneau-compte" onSubmit={(e) => void enregistrer(e)} noValidate>
        <ChampCompte
          etiquette="Pseudo"
          value={valeurs.pseudo}
          onChange={(v) => poser('pseudo', v)}
          aide="Affiché à la place de votre identifiant."
          compteur={`${Array.from(valeurs.pseudo).length}/${PSEUDO_MAX}`}
          trop={trop}
          erreur={erreurs.pseudo}
          autoComplete="nickname"
        />
        <ChampCompte
          etiquette="Identifiant de connexion"
          value={valeurs.login}
          onChange={(v) => poser('login', v)}
          aide="Le nom par lequel la connexion principale vous reconnaît."
          erreur={erreurs.login}
          autoComplete="off"
        />
        {risque('login') && <Alerte sens="avertissement">{AVERTISSEMENTS.login}</Alerte>}
        <ChampCompte
          etiquette="Adresse email"
          type="email"
          value={valeurs.mail}
          onChange={(v) => poser('mail', v)}
          aide="L’adresse par laquelle la connexion invité vous reconnaît."
          erreur={erreurs.mail}
          autoComplete="email"
        />
        {risque('mail') && <Alerte sens="avertissement">{AVERTISSEMENTS.mail}</Alerte>}
        {horsChamp && <Alerte>{horsChamp}</Alerte>}
        {lu.connexion && (
          <p className="connecte-par">
            Connecté par : <strong>{lu.connexion}</strong>
          </p>
        )}
        <div className="actions actions-compte">
          <Bouton type="submit" variante="principal" enCours={enCours} disabled={inactif} ecrit>
            Enregistrer
          </Bouton>
          <Bouton disabled={changes.length === 0} onClick={annuler}>
            Annuler
          </Bouton>
        </div>
      </form>
    </div>
  );
}

export default { chemin: '/compte', composant: MonCompte } satisfies Ecran;
