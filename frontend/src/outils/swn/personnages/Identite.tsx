import { UserRound } from 'lucide-react';
import { useRef, useState } from 'react';

import { ErreurApi, appeler, envoyerFichier, lire } from '../../../api';
import { SelecteurFichier } from '../../../ecrans/fiche/fichiers';
import { octets } from '../../../ecrans/mediatheque/commun';
import { Alerte, Avatar, BoiteDialogue, Bouton, Champ, ZoneDepot } from '../../../ui';
import { EchecDialogue } from './EchecDialogue';
import { echecDe, useSoumission, type Echec } from './soumission';
import type { VuePersonnage } from './types';

type Portrait = { k: 'garde' } | { k: 'retire' } | { k: 'fichier'; id: number; url: string };

/** « Modifier l'identité… »: name, notes and portrait. A portrait added from the device is written by the server at once; one picked in the library or removed is written by « Enregistrer ». */
export function Identite(c: {
  universId: number; suffixe: string; vue: VuePersonnage; base: string; onFermer: () => void;
  onVue: (v: VuePersonnage) => void; onIntrouvable: () => void; onRelire: () => void;
}) {
  const s = useSoumission(c.onIntrouvable, c.onRelire);
  const [vue, setVue] = useState(c.vue);
  const [nom, setNom] = useState(c.vue.nom);
  const [notes, setNotes] = useState(c.vue.notes);
  const [portrait, setPortrait] = useState<Portrait>({ k: 'garde' });
  const [choix, setChoix] = useState(false);
  const [envoi, setEnvoi] = useState<{ pct: number } | null>(null);
  const [echecEnvoi, setEchecEnvoi] = useState<Echec | null>(null);
  const annuler = useRef<(() => void) | null>(null);
  const dernier = useRef<File | null>(null);

  // What will show once saved: the kept picture, the picked one, or, the portrait taken off, the linked sheet's illustration.
  const illustration = vue.ficheDeLaBase?.illustration?.url ?? null;
  const url = portrait.k === 'garde' ? vue.portrait?.url ?? null : portrait.k === 'fichier' ? portrait.url : illustration;
  const deLaFiche = url !== null && (portrait.k === 'retire' || (portrait.k === 'garde' && vue.portrait?.deLaFiche === true));
  const nomValide = nom.trim().length >= 1 && nom.trim().length <= 80;
  const notesValides = notes.length <= 10_000;

  const recharger = () =>
    lire<VuePersonnage>(`${c.base}${c.suffixe}`).then(
      (v) => {
        setVue(v);
        c.onVue(v);
        s.setEchec(null);
      },
      () => c.onIntrouvable(),
    );

  async function deposer(fichiers: File[]) {
    const f = fichiers[0];
    if (!f) return;
    dernier.current = f;
    setEchecEnvoi(null);
    setEnvoi({ pct: 0 });
    const { promesse, annuler: stop } = envoyerFichier<unknown>(`/api/univers/${c.universId}/fichiers`, f, (pct) => setEnvoi({ pct }), 'POST', {
      personnage: String(vue.id),
      version: String(vue.version),
    });
    annuler.current = stop;
    try {
      await promesse;
      const v = await lire<VuePersonnage>(`${c.base}${c.suffixe}`);
      setVue(v);
      c.onVue(v);
      setPortrait({ k: 'garde' });
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === -1) return;
      const r = echecDe(e);
      if (r === 'introuvable') return c.onIntrouvable();
      if (r === 'progression') return c.onRelire();
      setEchecEnvoi({ ...r, champ: undefined });
    } finally {
      annuler.current = null;
      setEnvoi(null);
    }
  }

  const enregistrer = () =>
    s.lancer(async () => {
      const corps: Record<string, unknown> = { version: vue.version };
      if (nom.trim() !== vue.nom) corps.nom = nom;
      if (notes !== vue.notes) corps.notes = notes;
      if (portrait.k === 'retire') corps.portrait = null;
      else if (portrait.k === 'fichier') corps.portrait = portrait.id;
      c.onVue(await appeler<VuePersonnage>('PATCH', `${c.base}/identite`, corps));
      c.onFermer();
    });

  if (choix) {
    return (
      <SelecteurFichier
        universId={String(c.universId)}
        suffixeMode={c.suffixe}
        images
        peutAjouter={false}
        mj={false}
        onFermer={() => setChoix(false)}
        onChoisir={async (f) => {
          if (!f.image) throw new ErreurApi(422, 'Pas une image.', 'pas_une_image');
          setPortrait({ k: 'fichier', id: f.id, url: octets(c.universId, f) });
          setChoix(false);
        }}
        onEnvoyer={async () => ({ ok: false })}
      />
    );
  }

  const erreurChamp = (champ: string) => (s.echec?.champ === champ ? s.echec.texte : undefined);
  return (
    <BoiteDialogue
      formulaire
      actionsFixes
      focusChamp
      variante="principale"
      icone={UserRound}
      titre="Modifier l’identité"
      texte="Le nom, les notes et le portrait du personnage."
      action="Enregistrer"
      enCours={s.enCours}
      desactive={!nomValide || !notesValides || envoi !== null}
      onConfirmer={() => void enregistrer()}
      onFermer={c.onFermer}
    >
      <Champ
        etiquette="Nom"
        value={nom}
        autoComplete="off"
        erreur={!nomValide ? 'Entre 1 et 80 caractères.' : erreurChamp('nom')}
        onChange={(e: { target: { value: string } }) => setNom(e.target.value)}
      />
      <Champ
        etiquette="Notes"
        zone
        rows={5}
        value={notes}
        compteur={`${notes.length} / 10 000`}
        trop={!notesValides}
        erreur={!notesValides ? '10 000 caractères au plus.' : erreurChamp('notes')}
        onChange={(e: { target: { value: string } }) => setNotes(e.target.value)}
      />
      <div className="personnage-portrait-champ">
        <span className="lib-champ">Portrait</span>
        <div className="personnage-portrait-ligne">
          <Avatar nom={nom || vue.nom} taille="grand" image={url} />
          {deLaFiche
            ? <small className="personnage-portrait-note">Illustration de la fiche de la base</small>
            : url && <Bouton petit ecrit onClick={() => setPortrait({ k: 'retire' })}>Retirer le portrait</Bouton>}
        </div>
        <ZoneDepot libelle="Choisir un portrait…" texte="Déposez une image ici" accept="image/png, image/jpeg, image/gif, image/webp" desactive={envoi !== null} onFichiers={(f) => void deposer(f)}>
          <Bouton petit disabled={envoi !== null} onClick={() => setChoix(true)}>Choisir dans la médiathèque</Bouton>
        </ZoneDepot>
        <small className="personnage-portrait-note">{deLaFiche ? 'L’image ajoutée sera visible des joueurs' : 'Visible des joueurs'}</small>
        {envoi && (
          <div role="status" className="envoi-fichier">
            Envoi… {envoi.pct} % <Bouton petit onClick={() => annuler.current?.()}>Annuler l’envoi</Bouton>
          </div>
        )}
        {echecEnvoi && (
          <Alerte action={echecEnvoi.action === 'reessayer' && dernier.current ? <Bouton petit onClick={() => void deposer([dernier.current!])}>Réessayer</Bouton> : echecEnvoi.action === 'recharger' ? <Bouton petit onClick={() => void recharger()}>Recharger</Bouton> : undefined}>
            {echecEnvoi.texte}
          </Alerte>
        )}
        {erreurChamp('portrait') && <Alerte>{erreurChamp('portrait')}</Alerte>}
      </div>
      <EchecDialogue echec={s.echec} onRecharger={() => void recharger()} onReessayer={() => void enregistrer()} />
    </BoiteDialogue>
  );
}
