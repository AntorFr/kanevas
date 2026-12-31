// The form of a ground fight (`swn/rencontre`): its opponents, taken from the catalogue of profiles.
import { z } from 'zod';

import { Champ } from '../../../../ui';
import { schemaRencontre, type LigneRencontre, type Rencontre } from '../../../../../../src/outils/swn/seance/elements-sol';
import { MEMBRES_MAX } from '../../../../../../src/outils/swn/seance/pnj';
import { schemaAjustementsProfil } from '../../../../../../src/outils/swn/seance/types-profil';
import type { FormulaireGenre, PropsFormulaireElement } from '../../../table/seance/modules';
import { avecChamp, fautesDe, type ChampDe, type Donnees, type Noeud } from '../catalogues/champs';
import { ChampChoix, ChampNombre, Groupe } from '../catalogues/formulaire';
import { direProfil, resolu } from '../catalogues/modele';
import { Ajouter, Autour, CAMPS_SOL, ChampVue, EtatCatalogues, Lignes, Partie, Replie, useOuvertes, type Texte } from './commun';
import { CataloguesLus, cleDeLigne, useCatalogues, type LectureCatalogues } from './donnees';

const AJUSTEMENTS: readonly ChampDe[] = Object.entries((z.toJSONSchema(schemaAjustementsProfil) as Noeud).properties!).map(([nom, noeud]) => ({ nom, noeud, requis: false }));
const NATURES = [{ cle: 'profil', nom: 'Anonyme, ce combat-ci' }, { cle: 'pnj', nom: 'Nommé, toute la séance' }] as const;

const profilDe = (l: LigneRencontre): string => (l.profil ?? l.pnj)!;
function lireProfil(cle: string, lus: LectureCatalogues) {
  const e = typeof lus === 'object' ? lus.profils.find((x) => x.cle === cle) : undefined;
  const r = e?.donnees && typeof lus === 'object' ? resolu(cle, e.donnees, lus.lecture) : null;
  return { nom: e?.nom, resolu: r && 'resolu' in r ? r.resolu : null, seul: e?.donnees ? e.donnees.fiche !== undefined && !(r && 'resolu' in r && r.resolu.escouade) : false };
}

function Corps({ donnees, fautes, onChange }: PropsFormulaireElement) {
  const { lus } = useCatalogues();
  const d = donnees as Rencontre;
  const ouvertes = useOuvertes();
  const lignes = d.lignes ?? [];
  const poser = (l: LigneRencontre[]) => onChange({ ...d, lignes: l });
  const nomDe = (l: LigneRencontre): string => l.nom ?? lireProfil(profilDe(l), lus).nom ?? profilDe(l);

  function prendre(cle: string): void {
    const p = lireProfil(cle, lus);
    // The profile of one lore sheet is somebody: they are there once, and outlive the fight.
    const nomme = p.seul && !lignes.some((l) => l.pnj === cle);
    const ligne: LigneRencontre = {
      cle: cleDeLigne(p.nom ?? cle, lignes, 'groupe'), ...(nomme ? { pnj: cle } : { profil: cle, nombre: p.resolu?.escouade?.defaut ?? 1 }), camp: 'ennemi', vue: 'portrait',
    };
    poser([...lignes, ligne]);
    ouvertes.ouvrir(ligne.cle);
  }

  return (
    <Autour fautes={fautes}>
      <EtatCatalogues />
      <Champ etiquette="Titre du combat" value={d.titre ?? ''} maxLength={200} erreur={fautes.get('titre')} onChange={(e: Texte) => onChange({ ...d, titre: e.target.value })} />
      <Partie titre="Qui les joueurs affrontent" aide="Les personnages attendus à la séance entrent d’eux-mêmes dans le combat." erreur={fautes.get('lignes')}>
        <Lignes quoi="Adversaires" lignes={lignes} chemin="lignes" fautes={fautes} ouvertes={ouvertes} nom={nomDe} onChange={poser}
          resume={(l) => [
            l.pnj === undefined ? `${l.nombre ?? lireProfil(profilDe(l), lus).resolu?.escouade?.defaut ?? 1} au combat` : 'PNJ nommé',
            CAMPS_SOL.find((c) => c.cle === l.camp)?.nom.toLowerCase(), l.entre_au_round === undefined ? '' : `entre au round ${l.entre_au_round}`,
          ].filter(Boolean).join(' · ')}>
          {(l, i, changer) => {
            const cle = profilDe(l);
            const p = lireProfil(cle, lus);
            const sur = (nom: string) => `lignes.${i}.${nom}`;
            const champ = (nom: keyof LigneRencontre, v: unknown) => changer(avecChamp(l, nom, v));
            const changerNature = (n: string | undefined): void => {
              const { profil: _p, pnj: _n, nombre: _q, ...reste } = l;
              changer(n === 'pnj' ? { ...reste, pnj: cle } : { ...reste, profil: cle, nombre: p.resolu?.escouade?.defaut ?? 1 });
            };
            return (
              <>
                {p.resolu && <p className="spf-chiffres">{direProfil(p.resolu)}</p>}
                <div className="cat-grille">
                  <ChampChoix etiquette="Profil" valeur={cle} options={typeof lus === 'object' ? lus.profils : [{ cle, nom: p.nom ?? cle }]} erreur={fautes.get(sur('profil')) ?? fautes.get(sur('pnj'))}
                    onChange={(v) => { if (v === undefined) return; const { arme: _a, ...reste } = l; changer(l.pnj === undefined ? { ...reste, profil: v } : { ...reste, pnj: v }); }} />
                  <ChampChoix etiquette="C’est" valeur={l.pnj === undefined ? 'profil' : 'pnj'} options={NATURES} onChange={changerNature} />
                  <Champ etiquette="Nom à la table" value={l.nom ?? ''} maxLength={200} placeholder={p.nom} onChange={(e: Texte) => champ('nom', e.target.value === '' ? undefined : e.target.value)} />
                  {l.pnj === undefined && <ChampNombre etiquette="Combien" min={1} max={p.resolu?.escouade?.max ?? MEMBRES_MAX} valeur={l.nombre} indice={String(p.resolu?.escouade?.defaut ?? 1)} erreur={fautes.get(sur('nombre'))} onChange={(v) => champ('nombre', v)} />}
                  <ChampChoix etiquette="Il se bat" valeur={l.camp} options={CAMPS_SOL} onChange={(v) => champ('camp', v ?? 'ennemi')} />
                  <ChampVue valeur={l.vue} onChange={(v) => champ('vue', v)} />
                  <ChampChoix etiquette="Arme prête" valeur={l.arme} aucun="La première" options={Object.entries(p.resolu?.actions ?? {}).sort(([, a], [, b]) => a.ordre - b.ordre).map(([k, a]) => ({ cle: k, nom: a.nom }))} onChange={(v) => champ('arme', v)} />
                  <ChampNombre etiquette="Entre au round" min={2} max={99} indice="présent dès le début" valeur={l.entre_au_round} erreur={fautes.get(sur('entre_au_round'))} onChange={(v) => champ('entre_au_round', v)} />
                </div>
                <Replie titre="Changer ses chiffres pour ce combat" ouvert={l.ajustements !== undefined}>
                  <p className="spf-aide">Vide : ce que dit son profil, qui ne change pas.</p>
                  <Groupe champs={AJUSTEMENTS} chemin={sur('ajustements')} valeur={(l.ajustements ?? {}) as Donnees} onChange={(v) => champ('ajustements', Object.keys(v).length === 0 ? undefined : v)} />
                </Replie>
              </>
            );
          }}
        </Lignes>
        <Ajouter libelle="Ajouter un adversaire" cherche="Chercher un profil" vide="Aucun profil au catalogue : créez-les dans « Règles de séance »." onPrendre={prendre}
          prises={typeof lus === 'object' ? lus.profils.map((e) => { const r = lireProfil(e.cle, lus).resolu; return { id: e.cle, nom: e.nom, dit: r ? direProfil(r) : e.resume }; }) : []} />
      </Partie>
    </Autour>
  );
}

export const RENCONTRE: FormulaireGenre = {
  Formulaire: (p) => <CataloguesLus univers={p.univers}><Corps {...p} /></CataloguesLus>,
  depart: () => ({ titre: '', lignes: [] } satisfies Rencontre),
  fautes: (donnees) => {
    const fautes = fautesDe(schemaRencontre, donnees);
    const lignes = (donnees as Partial<Rencontre>).lignes ?? [];
    const deux = lignes.findIndex((l, i) => l.pnj !== undefined && lignes.findIndex((x) => x.pnj === l.pnj) !== i);
    if (deux >= 0) { fautes.delete('lignes'); fautes.set(`lignes.${deux}.pnj`, 'ce PNJ nommé est déjà dans ce combat'); }
    return fautes;
  },
};
