import { X } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';

import { MAX_CREDITS, MAX_NOM_OBJET, MAX_QTE } from '../../../../../src/outils/swn/personnages/inventaire';
import { MAX_LIGNES_EQUIPEMENT } from '../../../../../src/outils/swn/personnages/lecture';
import { offresEquipement, offresMods, type OffreObjet } from '../../../../../src/outils/swn/personnages/offres-equipement';
import type { Catalogue } from '../../../../../src/outils/swn/personnages/types';
import {
  Alerte, BoiteDialogue, Bouton, BoutonIcone, Case, Champ, Chargement, ChoixSegmente, Compteur, ErreurChargement, EtatVide, LigneValeur,
  ListeValeurs, Pastille, Segments,
} from '../../../ui';
import { cleAction, type Niveau } from './action-niveau';
import { BarreXp } from './barre-xp';
import { BlocFamille } from './bloc-famille';
import { ContexteEnJeu } from './en-jeu';
import { useJeu } from './jeu';
import type { Objet, VuePersonnage } from './types';

export type LectureCatalogue = { k: 'chargement' } | { k: 'erreur'; texte: string } | { k: 'ok'; catalogue: Catalogue };

const chiffres = (n: number) => n.toLocaleString('fr-FR').replace(/\s/g, ' ');
const ETATS = [{ valeur: 'pret', libelle: 'prêt' }, { valeur: 'range', libelle: 'rangé' }, { valeur: 'bord', libelle: 'à bord' }] as const;
type Etat = (typeof ETATS)[number]['valeur'];
const SANS_CATALOGUE: Catalogue = { version: '', natures: {} };
const MAX_AFFICHES = 40;

interface Props {
  vue: VuePersonnage;
  /** The writes of the actions' route, one at a time, shared with the level's. */
  n: Niveau;
  lecture: LectureCatalogue;
  onRelire: () => void;
}

/** The « Équipement » tab of who may equip (docs/systemes/outils/personnages-equiper.md): every figure and offer is the module's. */
export function Equipement({ vue, n, lecture, onRelire }: Props) {
  const f = vue.fiche;
  const catalogue = lecture.k === 'ok' ? lecture.catalogue : SANS_CATALOGUE;
  /** The first problem of a broken history: the objects wait (the credits and the states do not). */
  const rompu = vue.problemes?.[0] ?? null;
  const inerte = n.inerte || rompu !== null;
  const [aRetirer, setARetirer] = useState<Objet | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const vue_ajoutee = useRef(n.ajoutee);

  // The line just added comes into view when the two blocks are one under the other.
  useEffect(() => {
    if (n.ajoutee === vue_ajoutee.current) return;
    vue_ajoutee.current = n.ajoutee;
    if (!window.matchMedia('(max-width: 899px)').matches) return;
    racine.current?.querySelector(`[data-ligne="${n.ajoutee}"]`)?.closest('li')?.scrollIntoView({ block: 'nearest' });
  }, [n.ajoutee]);

  return (
    <div className="pj-equipement" ref={racine}>
      <BlocFamille famille="objet" titre="Sur soi" aide={`crédits ${chiffres(vue.credits)}`}>
        {rompu !== null && <Alerte sens="avertissement">{rompu} Les objets attendent que ce niveau soit repris.</Alerte>}
        <Charges vue={vue} />
        {f.equipement.length === 0 ? (
          <EtatVide titre="Aucun objet.">Ajoutez-en depuis le catalogue.</EtatVide>
        ) : (
          <ListeValeurs etiquette="Équipement">
            {f.equipement.map((o) => (
              <Ligne key={o.ligne} o={o} n={n} inerte={inerte} catalogue={catalogue} onRetirer={() => setARetirer(o)} />
            ))}
          </ListeValeurs>
        )}
      </BlocFamille>
      <BlocFamille famille="objet" titre="Ajouter depuis le catalogue">
        {lecture.k === 'chargement' ? (
          <Chargement texte="Chargement du catalogue…" />
        ) : lecture.k === 'erreur' ? (
          <ErreurChargement texte={lecture.texte} onReessayer={onRelire} />
        ) : (
          <CatalogueObjets vue={vue} n={n} catalogue={lecture.catalogue} rompu={rompu} />
        )}
      </BlocFamille>
      {aRetirer && (
        <BoiteDialogue
          titre={`Retirer ${aRetirer.nom}`}
          texte={`Retirer ${aRetirer.nom} de la fiche ? Les crédits ne sont pas rendus.`}
          action="Retirer"
          annulation="Garder"
          desactive={inerte}
          onConfirmer={() => {
            setARetirer(null);
            void n.agir({ geste: 'retirer_ligne', ligne: aRetirer.ligne });
          }}
          onFermer={() => setARetirer(null)}
        />
      )}
    </div>
  );
}

/** « Prêt 6 / 7 » and « Rangé 2 / 14 », each with its bar, and past a limit the module's words. */
function Charges({ vue }: { vue: VuePersonnage }) {
  const e = vue.fiche.enc;
  return (
    <>
      <div className="pj-enc">
        <span>Prêt {e.pret} / {e.pret_max} <BarreXp variante="charge" valeur={e.pret} total={e.pret_max} /></span>
        <span>Rangé {e.range} / {e.range_max} <BarreXp variante="charge" valeur={e.range} total={e.range_max} /></span>
      </div>
      {e.trop ? (
        <p className="pj-enc-mots">trop chargé : retirez un objet ou laissez-le à bord</p>
      ) : (
        e.etat !== 'normal' && <p className="pj-enc-mots">{e.etat} : {e.mouvement} m par round au lieu de 10</p>
      )}
    </>
  );
}

function Ligne({ o, n, inerte, catalogue, onRetirer }: { o: Objet; n: Niveau; inerte: boolean; catalogue: Catalogue; onRetirer: () => void }) {
  const jeu = useJeu()!;
  const enJeu = useContext(ContexteEnJeu);
  const etat = (jeu.jeu.lignes?.[String(o.ligne)]?.etat ?? o.etat) as Etat;
  const retirer = <BoutonIcone etiquette={`Retirer ${o.nom}`} infobulle="Retirer" icone={X} ecrit disabled={inerte} onClick={onRetirer} />;
  const nom = <span data-ligne={o.ligne}>{o.nom}</span>;
  if (o.inconnu) return <LigneValeur nom={nom} grisee pourquoi={<span className="pj-raison">Cet objet n'est plus au catalogue.</span>} action={retirer} />;
  return (
    <LigneValeur
      nom={nom}
      aidePres
      aide={{ nom: o.nom, texte: o.description ?? o.resume, contenu: <Detail o={o} n={n} inerte={inerte} catalogue={catalogue} /> }}
      pourquoi={(o.mods.length > 0 || o.raison_etat) && (
        <>
          {o.mods.length > 0 && <Pastille sens="neutre">{o.mods.length} mod{o.mods.length > 1 ? 's' : ''}</Pastille>}
          {o.raison_etat && etat === o.etat && <span className="pj-raison">{o.raison_etat}</span>}
        </>
      )}
      action={
        <>
          <ChoixSegmente petit etiquette={`État : ${o.nom}`} options={ETATS} valeur={etat} onChange={(e) => jeu.geste({ k: 'etat', ligne: o.ligne, etat: e })} />
          <Compteur
            saisie valeur={o.qte} minimum={1} maximum={MAX_QTE} desactive={inerte}
            etiquette={`Quantité : ${o.nom}`} diminuer={`Diminuer la quantité : ${o.nom}`} augmenter={`Augmenter la quantité : ${o.nom}`}
            onChange={(qte) => void n.agir({ geste: 'changer_quantite', ligne: o.ligne, qte })}
          />
          {retirer}
        </>
      }
      sous={o.charges ? enJeu?.charges(o) : undefined}
    />
  );
}

/** Under the « ? » of a line: the name on the sheet, and the mods, those installed first. */
function Detail({ o, n, inerte, catalogue }: { o: Objet; n: Niveau; inerte: boolean; catalogue: Catalogue }) {
  const mods = offresMods({ categorie: o.categorie ?? null, sans_mod: o.sans_mod, inconnu: o.inconnu, mods: o.mods }, catalogue);
  return (
    <div className="pj-detail">
      <NomSurFiche o={o} n={n} inerte={inerte} />
      {mods.length > 0 && (
        <>
          <h3>Mods</h3>
          {mods.map((m) => {
            const disparu = o.mods.some((x) => x.cle === m.id && x.inconnu);
            const detail = disparu ? "Ce mod n'est plus au catalogue." : [m.resume, m.prix === null ? null : `${chiffres(m.prix)} cr`].filter(Boolean).join(' · ');
            const action = { geste: m.installe ? 'retirer_mod' : 'ajouter_mod', ligne: o.ligne, mod: m.id } as const;
            return (
              <Case
                key={m.id} etiquette={m.nom} {...(detail ? { detail } : {})} checked={m.installe}
                disabled={inerte} aria-busy={n.enCours === cleAction(action) || undefined}
                onChange={() => void n.agir(action)}
              />
            );
          })}
        </>
      )}
    </div>
  );
}

/** « Nom sur la fiche »: sent on Enter or on leaving, given up by Escape; empty, the catalogue's name is back. */
function NomSurFiche({ o, n, inerte }: { o: Objet; n: Niveau; inerte: boolean }) {
  const [brut, setBrut] = useState<string | null>(null);
  const envoi = useRef(false);
  function envoyer() {
    if (brut === null || envoi.current || inerte) return;
    const nom = brut.trim();
    if (nom === (o.nom_fiche ?? '')) return setBrut(null);
    envoi.current = true;
    // The typed text stays shown until the answer: the field never flashes the former name.
    void n.agir({ geste: 'renommer_objet', ligne: o.ligne, nom }).finally(() => {
      envoi.current = false;
      setBrut(null);
    });
  }
  return (
    <Champ
      etiquette="Nom sur la fiche" maxLength={MAX_NOM_OBJET} autoComplete="off" readOnly={inerte}
      placeholder={o.nom_catalogue ?? ''} value={brut ?? o.nom_fiche ?? ''}
      onChange={(e: { target: { value: string } }) => setBrut(e.target.value)}
      onBlur={envoyer}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter') { e.preventDefault(); envoyer(); }
        else if (e.key === 'Escape' && brut !== null) { e.preventDefault(); e.stopPropagation(); setBrut(null); }
      }}
    />
  );
}

const plat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const GENRES = [
  { valeur: 'tous', libelle: 'Tous' }, { valeur: 'arme', libelle: 'Armes' }, { valeur: 'armure', libelle: 'Armures' }, { valeur: 'objet', libelle: 'Objets' },
] as const;

/** « Ajouter depuis le catalogue »: the search, the kinds, then the offers by name, forty at most. */
function CatalogueObjets({ vue, n, catalogue, rompu }: { vue: VuePersonnage; n: Niveau; catalogue: Catalogue; rompu: string | null }) {
  const [requete, setRequete] = useState('');
  const [genre, setGenre] = useState<(typeof GENRES)[number]['valeur']>('tous');
  const offres = offresEquipement({ credits: Math.min(vue.credits, MAX_CREDITS), lignes: vue.fiche.equipement, probleme: rompu }, catalogue);
  if (offres.length === 0) return <EtatVide titre="Le catalogue du système est vide. Un MJ l'importe depuis « Outils »." />;
  const q = plat(requete.trim());
  const trouvees = offres.filter((o) => (genre === 'tous' || o.genre === genre) && (q === '' || [o.nom, o.nom_en ?? '', o.genre].some((t) => plat(t).includes(q))));
  const plein = vue.fiche.equipement.length >= MAX_LIGNES_EQUIPEMENT;
  return (
    <>
      <div className="pj-recherche">
        <Champ
          etiquette="Chercher dans le catalogue" libelleMasque type="search" autoComplete="off" placeholder="Chercher un objet, une arme, une armure…"
          value={requete} onChange={(e: { target: { value: string } }) => setRequete(e.target.value)}
        />
        <Segments legende="Genre" options={GENRES} valeur={genre} onChange={setGenre} />
      </div>
      {plein && <p className="pj-enc-mots">Au plus {MAX_LIGNES_EQUIPEMENT} lignes d'équipement.</p>}
      {trouvees.length === 0 ? (
        <EtatVide titre="Aucun objet ne correspond." />
      ) : (
        <ListeValeurs etiquette="Catalogue">
          {trouvees.slice(0, MAX_AFFICHES).map((o) => <Offre key={o.id} o={o} n={n} expliquer={rompu === null && !plein} />)}
        </ListeValeurs>
      )}
      {trouvees.length > MAX_AFFICHES && (
        <p className="personnage-notes">{chiffres(trouvees.length)} objets, les {MAX_AFFICHES} premiers : précisez la recherche.</p>
      )}
    </>
  );
}

/** One object offered. Too dear, the module's reason takes the line; `expliquer` is false when one sentence says it for all. */
function Offre({ o, n, expliquer }: { o: OffreObjet; n: Niveau; expliquer: boolean }) {
  const cher = expliquer && o.acheter !== null && !o.acheter.ok;
  const prix = o.prix !== null ? `${chiffres(o.prix)} cr` : o.prix_texte ? `prix ${o.prix_texte}` : 'sans prix';
  const raison = cher ? o.acheter!.raison!.replace(/^./, (c) => c.toLowerCase()).replace(/\.$/, '') : null;
  const ajouter = (payer: boolean) => ({ geste: 'ajouter_objet', id: o.id, payer } as const);
  const bouton = (payer: boolean, libelle: string, ok: boolean) => (
    <Bouton
      petit ecrit aria-label={`${libelle}, ${o.nom}`} enCours={n.enCours === cleAction(ajouter(payer))} disabled={!ok || n.inerte}
      onClick={() => void n.agir(ajouter(payer))}
    >
      {libelle}
    </Bouton>
  );
  return (
    <LigneValeur
      nom={o.nom}
      aidePres
      aide={{ nom: o.nom, texte: o.description ?? o.resume }}
      grisee={cher}
      pourquoi={<span className="pj-raison">{raison ?? `${o.genre} · ${prix}`}</span>}
      action={
        <>
          {o.acheter && bouton(true, `Acheter · ${chiffres(o.prix!)}`, o.acheter.ok)}
          {bouton(false, 'Ajouter gratuit', o.ajouter.ok)}
        </>
      }
    />
  );
}
