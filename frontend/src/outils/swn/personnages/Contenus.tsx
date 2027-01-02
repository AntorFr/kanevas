import { Fragment, useContext, type ReactNode } from 'react';

import { CaseValeur, ListeValeurs, LigneValeur, EtatVide } from '../../../ui';
import { BlocFamille } from './bloc-famille';
import { PastillesNiveau } from './pastilles-niveau';
import { ContexteEnJeu } from './en-jeu';
import { ContexteEnNiveau } from './en-niveau';
import { ContexteEnEquipement } from './en-equipement';
import { seLance } from '../../../../../src/outils/swn/personnages/des';
import { ATTRIBUTS, signe } from './format';
import type { FichePersonnage } from './types';

const aideDe = (nom: string, resume: string | null, description: string | null) => ({ nom, texte: description ?? resume });

/** « Fiche »: attributes and saves, then health and skills, then combat and weapons, the « Pouvoirs psy » and « Charges » frames. All text and figures: no gesture. */
export function OngletFiche({ f, psychique }: { f: FichePersonnage; psychique: boolean }) {
  // The controls of play are the page's: E-24 provides none, and they vanish once a write is refused (E-45 « refusal »).
  const enJeu = useContext(ContexteEnJeu);
  const jets = enJeu?.jets;
  // The purchases and the level's hit points, only while the banner is open.
  const enNiveau = useContext(ContexteEnNiveau);
  const competences = [...f.competences, ...(enNiveau?.ajoutees ?? [])].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
  const caseJet = (nom: string, aria: string, onClick: () => void, case_: ReactNode) =>
    jets ? <button type="button" className="case-jet" aria-label={aria} onClick={onClick}>{case_}</button> : case_;
  const avecCharges = f.equipement.filter((o) => o.charges !== null);
  return (
    <div className="personnage-colonnes">
      <div className="personnage-colonne">
        <BlocFamille famille="attr" titre="Attributs">
          <div className="personnage-cases attributs">
            {f.attributs.map((a) => {
              const n = enNiveau?.attribut(a.id);
              return (
                <Fragment key={a.id}>
                  <CaseValeur variante="attribut" abreviation={a.id} nom={ATTRIBUTS[a.id] ?? a.id} valeur={a.score} secondaire={signe(a.mod)} nouveau={n?.nouveau} />
                  {n?.sous}
                </Fragment>
              );
            })}
          </div>
        </BlocFamille>
        <BlocFamille famille="attr" titre="Sauvegardes">
          <div className="personnage-cases">
            {caseJet('Physique', 'Sauvegarde : Physique', () => jets!.sauvegarde('physique'), <CaseValeur nom="Physique" valeur={f.sauvegardes.physique} indice="Jet à égaler ou dépasser" />)}
            {caseJet('Évasion', 'Sauvegarde : Évasion', () => jets!.sauvegarde('evasion'), <CaseValeur nom="Évasion" valeur={f.sauvegardes.evasion} indice="Jet à égaler ou dépasser" />)}
            {caseJet('Mentale', 'Sauvegarde : Mentale', () => jets!.sauvegarde('mentale'), <CaseValeur nom="Mentale" valeur={f.sauvegardes.mentale} indice="Jet à égaler ou dépasser" />)}
          </div>
        </BlocFamille>
      </div>
      <div className="personnage-colonne">
        <BlocFamille famille="sante" titre="Santé">
          <div className="personnage-cases">
            {enJeu ? enJeu.sante : <CaseValeur variante="sante" nom="Points de vie" valeur={f.pv.actuels} secondaire={`sur ${f.pv.max}`} />}
          </div>
          {enNiveau?.sante}
        </BlocFamille>
        <BlocFamille famille="comp" titre="Compétences">
          {competences.length === 0 ? (
            <EtatVide titre="Aucune compétence." />
          ) : (
            <ListeValeurs etiquette="Compétences">
              {competences.map((c) => {
                const n = enNiveau?.competence(c.cle);
                const aide = aideDe(c.nom, c.resume, c.description);
                return (
                  <LigneValeur
                    key={c.cle}
                    nom={jets ? <button type="button" className="nom-jet" onClick={() => jets.ouvrir(c)}>{c.nom}</button> : c.nom}
                    grisee={c.niveau < 0}
                    nouveau={n?.nouveau}
                    action={n?.action}
                    valeur={<><PastillesNiveau niveau={c.niveau} neuf={n?.neuf} /><span className="niveau-chiffre">{c.niveau < 0 ? `−${-c.niveau}` : c.niveau}</span></>}
                    aide={n?.cout ? { ...aide, texte: [aide.texte, n.cout].filter(Boolean).join(' — ') } : aide}
                  />
                );
              })}
            </ListeValeurs>
          )}
        </BlocFamille>
      </div>
      <div className="personnage-colonne">
        <BlocFamille famille="combat" titre="Combat">
          <div className="personnage-cases">
            {caseJet('Initiative', "Jet d'initiative", () => jets!.initiative(), <CaseValeur nom="Initiative" valeur={signe(f.initiative)} />)}
            <CaseValeur nom="Classe d'armure" valeur={f.ca} indice={f.ca_source} />
            <CaseValeur nom="Bonus d'attaque" valeur={signe(f.bonus_attaque)} />
          </div>
          {(f.reduction || f.notes_combat.length > 0) && (
            <p className="personnage-notes">{[f.reduction ? `Réduction des dégâts : ${f.reduction}` : null, ...f.notes_combat].filter(Boolean).join(' · ')}</p>
          )}
          {f.armes.length === 0 ? (
            <EtatVide titre="Aucune arme." />
          ) : (
            <ListeValeurs etiquette="Armes">
              {f.armes.map((a, i) => (
                <LigneValeur
                  key={`${a.nom}-${i}`}
                  nom={jets && seLance(a) ? <button type="button" className="nom-jet" onClick={() => jets.arme(a)}>{a.nom}</button> : a.nom}
                  pourquoi={[a.etat === 'range' ? 'rangé' : null, a.portee, a.notes.join(', ')].filter(Boolean).join(' · ')}
                  valeur={[a.toucher === null ? 'sans jet' : signe(a.toucher), a.degats].filter(Boolean).join(' · ')}
                  aide={aideDe(a.nom, a.resume, a.description)}
                />
              ))}
            </ListeValeurs>
          )}
        </BlocFamille>
        {psychique && (
          <BlocFamille famille="psy" titre="Pouvoirs psy">
            {enJeu ? (
              enJeu.effort
            ) : (
              <p className="personnage-notes">
                Effort : {f.effort.libres} libre{f.effort.libres > 1 ? 's' : ''} sur {f.effort.max}
              </p>
            )}
          </BlocFamille>
        )}
        {avecCharges.length > 0 && (
          <BlocFamille famille="objet" titre="Charges">
            <ListeValeurs etiquette="Charges">
              {avecCharges.map((o) => (
                <LigneValeur key={o.ligne} nom={o.nom} valeur={enJeu ? enJeu.charges(o) : `${o.charges!.restantes} sur ${o.charges!.max}`} />
              ))}
            </ListeValeurs>
          </BlocFamille>
        )}
      </div>
    </div>
  );
}

/** `cartes` replaces the list of the talents at a level that gives one; `gratuites` sits under either. */
export function OngletTalents({ f, cartes, gratuites }: { f: FichePersonnage; cartes?: { aide?: string; contenu: ReactNode } | null; gratuites?: ReactNode }) {
  return (
    <div className={cartes ? 'pj-talents' : 'personnage-colonne'}>
      <BlocFamille famille="ident" titre="Talents" aide={cartes?.aide}>
        {cartes ? (
          cartes.contenu
        ) : f.talents.length === 0 ? (
          <EtatVide titre="Aucun talent pris." />
        ) : (
          <ListeValeurs etiquette="Talents">
            {f.talents.map((t) => (
              <LigneValeur key={t.cle} nom={t.nom} pourquoi={t.resume} valeur={t.niveau > 1 ? `niveau ${t.niveau}` : undefined} aide={aideDe(t.nom, null, t.description ?? (t.texte.join('\n\n') || null))} />
            ))}
          </ListeValeurs>
        )}
        {gratuites}
      </BlocFamille>
      <BlocFamille famille="ident" titre={f.classe ? `Classe : ${f.classe.nom}` : 'Classe'}>
        <ListeValeurs etiquette="Capacités de classe">
          {f.traits_classe.map((t, i) => (
            <LigneValeur key={`${t.source}-${i}`} nom={t.nom} pourquoi={t.resume ?? undefined} aide={aideDe(t.nom, null, t.description)} />
          ))}
        </ListeValeurs>
      </BlocFamille>
    </div>
  );
}

export function OngletPsy({ f }: { f: FichePersonnage }) {
  // The purchases, only while the banner is open: the disciplines and techniques offered join those held.
  const enNiveau = useContext(ContexteEnNiveau);
  const disciplines: { cle: string; nom: string; niveau: number | null; resume: string | null; description: string | null }[] = [
    ...f.disciplines,
    ...(enNiveau?.ajoutees ?? []).filter((c) => c.psychique).map((c) => ({ ...c, niveau: null })),
  ];
  const techniques = [
    ...f.techniques,
    ...(enNiveau?.techniques ?? []).map((t) => ({ ...t, discipline_nom: t.discipline, niveau: t.niveau })),
  ].sort((x, y) => (x.discipline_nom ?? '').localeCompare(y.discipline_nom ?? '', 'fr') || x.niveau - y.niveau || x.nom.localeCompare(y.nom, 'fr'));
  return (
    <div className="personnage-colonne">
      <BlocFamille famille="psy" titre="Disciplines">
        <ListeValeurs etiquette="Disciplines">
          {disciplines.map((d) => {
            const n = enNiveau?.competence(d.cle);
            const aide = aideDe(d.nom, null, d.description);
            return (
              <LigneValeur
                key={d.cle} nom={d.nom} pourquoi={d.resume ?? undefined} valeur={d.niveau ?? undefined} grisee={d.niveau === null}
                nouveau={n?.nouveau} action={n?.action}
                aide={n?.cout ? { ...aide, texte: [aide.texte, n.cout].filter(Boolean).join(' — ') } : aide}
              />
            );
          })}
        </ListeValeurs>
      </BlocFamille>
      <BlocFamille famille="psy" titre="Techniques">
        {techniques.length === 0 ? (
          <EtatVide titre="Aucune technique." />
        ) : (
          <ListeValeurs etiquette="Techniques">
            {techniques.map((t) => {
              const n = enNiveau?.technique(t.id);
              return (
                <LigneValeur
                  key={t.id} nom={t.nom} pourquoi={[t.discipline_nom, t.resume].filter(Boolean).join(' · ')} valeur={`niveau ${t.niveau}`}
                  nouveau={n?.nouveau} action={n?.action} aide={aideDe(t.nom, null, t.description)}
                />
              );
            })}
          </ListeValeurs>
        )}
      </BlocFamille>
    </div>
  );
}

export function OngletEquipement({ f }: { f: FichePersonnage }) {
  const enJeu = useContext(ContexteEnJeu);
  // Who may equip gets the tab with its gestures; without a provider it is read (E-24, E-46, the print).
  const gere = useContext(ContexteEnEquipement);
  if (gere) return gere;
  return (
    <div className="personnage-colonne">
      <BlocFamille famille="objet" titre="Équipement">
        {f.equipement.length === 0 ? (
          <EtatVide titre="Aucun objet." />
        ) : (
          <>
            <ListeValeurs etiquette="Équipement">
              {f.equipement.map((o) => (
                <LigneValeur
                  key={o.ligne}
                  nom={o.qte > 1 ? `${o.qte} × ${o.nom}` : o.nom}
                  pourquoi={[o.etat === 'pret' ? 'prêt' : o.etat === 'range' ? 'rangé' : o.etat, ...o.mods.map((m) => m.nom)].join(' · ')}
                  valeur={o.charges ? (enJeu ? enJeu.charges(o) : `${o.charges.restantes} sur ${o.charges.max} charges`) : undefined}
                  aide={aideDe(o.nom, o.resume, o.description)}
                />
              ))}
            </ListeValeurs>
            <p className="personnage-notes">
              Encombrement : prêts {f.enc.pret} sur {f.enc.pret_max}, rangés {f.enc.range} sur {f.enc.range_max} ({f.enc.etat}).
            </p>
          </>
        )}
      </BlocFamille>
    </div>
  );
}

/** « Création »: the choices as read-only lines. A character with no method, or posed from an imported base, has none to read. */
export function OngletCreation({ f }: { f: FichePersonnage }) {
  const c = f.creation;
  const sansChoix = c.methode === null || c.methode === 'import';
  const attrs = c.attributs ? Object.entries(c.attributs).map(([k, v]) => `${ATTRIBUTS[k] ?? k} ${v}`).join(' · ') : null;
  const des = c.des_attributs ? Object.entries(c.des_attributs).map(([k, v]) => `${ATTRIBUTS[k] ?? k} ${v.join('+')}`).join(' · ') : null;
  const lignes: [string, string | null][] = [
    ['Classe', f.classe?.nom ?? null], ['Historique', f.origine?.nom ?? null], ['Espèce', f.espece?.nom ?? null], ['Méthode', c.methode],
    ['Attributs', attrs], ['Dés des attributs', des], ['Compétence de loisir', c.loisir],
  ];
  return (
    <div className="personnage-colonne">
      <BlocFamille famille="ident" titre="Choix de création">
        {sansChoix ? (
          <EtatVide titre="Aucun choix enregistré." />
        ) : (
          <ListeValeurs etiquette="Choix de création">
            {lignes.filter(([, v]) => v !== null).map(([n, v]) => (
              <LigneValeur key={n} nom={n} valeur={v} />
            ))}
          </ListeValeurs>
        )}
      </BlocFamille>
    </div>
  );
}
