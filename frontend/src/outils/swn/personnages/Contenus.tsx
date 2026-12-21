import type { ReactNode } from 'react';

import { CaseValeur, ListeValeurs, LigneValeur, EtatVide } from '../../../ui';
import { BlocFamille } from './bloc-famille';
import { PastillesNiveau } from './pastilles-niveau';
import { ChargesObjet, EffortJeu, SanteJeu } from './controles';
import { useJeu } from './jeu';
import { useJets } from './jets';
import { ATTRIBUTS, signe } from './format';
import type { FichePersonnage } from './types';

const aideDe = (nom: string, resume: string | null, description: string | null) => ({ nom, texte: description ?? resume });

/** « Fiche »: attributes and saves, then health and skills, then combat and weapons, the « Pouvoirs psy » and « Charges » frames. All text and figures: no gesture. */
export function OngletFiche({ f, psychique }: { f: FichePersonnage; psychique: boolean }) {
  // The controls of play exist only inside the page's providers, and vanish once a write is refused (E-45 « refusal »).
  const jeu = useJeu();
  const jets = useJets();
  const joue = !!jeu && jeu.jouable;
  const roule = !!jets && joue;
  const caseJet = (nom: string, aria: string, onClick: () => void, case_: ReactNode) =>
    roule ? <button type="button" className="case-jet" aria-label={aria} onClick={onClick}>{case_}</button> : case_;
  const avecCharges = f.equipement.filter((o) => o.charges !== null);
  return (
    <div className="personnage-colonnes">
      <div className="personnage-colonne">
        <BlocFamille famille="attr" titre="Attributs">
          <div className="personnage-cases attributs">
            {f.attributs.map((a) => (
              <CaseValeur key={a.id} variante="attribut" abreviation={a.id} nom={ATTRIBUTS[a.id] ?? a.id} valeur={a.score} secondaire={signe(a.mod)} />
            ))}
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
            {joue ? <SanteJeu f={f} /> : <CaseValeur variante="sante" nom="Points de vie" valeur={f.pv.actuels} secondaire={`sur ${f.pv.max}`} />}
          </div>
        </BlocFamille>
        <BlocFamille famille="comp" titre="Compétences">
          {f.competences.length === 0 ? (
            <EtatVide titre="Aucune compétence." />
          ) : (
            <ListeValeurs etiquette="Compétences">
              {[...f.competences].sort((x, y) => x.nom.localeCompare(y.nom, 'fr')).map((c) => (
                <LigneValeur key={c.cle} nom={roule ? <button type="button" className="nom-jet" onClick={() => jets!.ouvrir(c)}>{c.nom}</button> : c.nom} grisee={c.niveau < 0} valeur={<><PastillesNiveau niveau={c.niveau} /><span className="niveau-chiffre">{c.niveau < 0 ? `−${-c.niveau}` : c.niveau}</span></>} aide={aideDe(c.nom, c.resume, c.description)} />
              ))}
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
                  nom={roule ? <button type="button" className="nom-jet" onClick={() => jets!.arme(a)}>{a.nom}</button> : a.nom}
                  pourquoi={[a.portee, a.notes.join(', ')].filter(Boolean).join(' · ')}
                  valeur={`${a.toucher === null ? 'sans jet' : signe(a.toucher)} · ${a.degats}`}
                  aide={aideDe(a.nom, a.resume, a.description)}
                />
              ))}
            </ListeValeurs>
          )}
        </BlocFamille>
        {psychique && (
          <BlocFamille famille="psy" titre="Pouvoirs psy">
            {joue ? (
              <EffortJeu f={f} />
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
                <LigneValeur key={o.ligne} nom={o.nom} valeur={joue ? <ChargesObjet o={o} /> : `${o.charges!.restantes} sur ${o.charges!.max}`} />
              ))}
            </ListeValeurs>
          </BlocFamille>
        )}
      </div>
    </div>
  );
}

export function OngletTalents({ f }: { f: FichePersonnage }) {
  return (
    <div className="personnage-colonne">
      <BlocFamille famille="ident" titre="Talents">
        {f.talents.length === 0 ? (
          <EtatVide titre="Aucun talent pris." />
        ) : (
          <ListeValeurs etiquette="Talents">
            {f.talents.map((t) => (
              <LigneValeur key={t.cle} nom={t.nom} pourquoi={t.resume} valeur={t.niveau > 1 ? `niveau ${t.niveau}` : undefined} aide={aideDe(t.nom, null, t.description ?? (t.texte.join('\n\n') || null))} />
            ))}
          </ListeValeurs>
        )}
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
  return (
    <div className="personnage-colonne">
      <BlocFamille famille="psy" titre="Disciplines">
        <ListeValeurs etiquette="Disciplines">
          {f.disciplines.map((d) => (
            <LigneValeur key={d.cle} nom={d.nom} pourquoi={d.resume ?? undefined} valeur={d.niveau} aide={aideDe(d.nom, null, d.description)} />
          ))}
        </ListeValeurs>
      </BlocFamille>
      <BlocFamille famille="psy" titre="Techniques">
        {f.techniques.length === 0 ? (
          <EtatVide titre="Aucune technique." />
        ) : (
          <ListeValeurs etiquette="Techniques">
            {f.techniques.map((t) => (
              <LigneValeur key={t.id} nom={t.nom} pourquoi={[t.discipline_nom, t.resume].filter(Boolean).join(' · ')} valeur={`niveau ${t.niveau}`} aide={aideDe(t.nom, null, t.description)} />
            ))}
          </ListeValeurs>
        )}
      </BlocFamille>
    </div>
  );
}

export function OngletEquipement({ f }: { f: FichePersonnage }) {
  const jeu = useJeu();
  const joue = !!jeu && jeu.jouable;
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
                  valeur={o.charges ? (joue ? <ChargesObjet o={o} /> : `${o.charges.restantes} sur ${o.charges.max} charges`) : undefined}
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
