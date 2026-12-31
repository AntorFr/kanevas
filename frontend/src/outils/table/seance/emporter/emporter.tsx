import { ArrowLeft, Download, HardDriveDownload, HardDriveUpload, Play, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Alerte, BoiteDialogue, Bouton, Chargement, Pastille } from '../../../../ui';
import { siteAbsent, type CopieEmport, type EtatEmport, type SeanceEmport } from '../donnees/emport';
import { aRemonterDit, empechementDit, etapeDite, etatDit, gesteDit, manquesDits, moment, prete, refusDuGeste, refusRetrait, resultatDit, siteDit } from './mots';
import './emporter.css';

export interface PropsEmporter {
  etat: EtatEmport;
  onRetour: () => void;
  onOuvrir: (s: SeanceEmport) => void;
  onRelire: () => void;
  onEmporter: (s: SeanceEmport) => void;
  onRapporter: (s: SeanceEmport, c: CopieEmport) => void;
  onEnvoyer: (s: SeanceEmport, c: CopieEmport) => void;
  onCompleter: (s: SeanceEmport, c: CopieEmport) => void;
  /** Resolves with the code of the refusal, `null` when the copy is gone. */
  onRetirer: (c: CopieEmport) => Promise<string | null>;
  onOublier: () => void;
}
type Demande = { geste: 'rapporter' | 'retirer'; s: SeanceEmport; c: CopieEmport };

const cleDe = (s: SeanceEmport): string => `${s.univers}.${s.seance}`;
/** Whether something of this copy is still owed to the site: its lease, or lines. */
const aRapporter = (c: CopieEmport): boolean => c.etat === 'emportee' || c.etat === 'retour' || c.aRemonter > 0;

/** How far a gesture is, when it counts something. */
function Barre({ fait, total, nom }: { fait: number; total: number; nom: string }) {
  if (total === 0) return null;
  const part = Math.min(100, Math.round((fait / total) * 100));
  return <span className="emp-barre" role="progressbar" aria-label={nom} aria-valuemin={0} aria-valuemax={100} aria-valuenow={part}><span style={{ width: `${part}%` }} /></span>;
}

/**
 * Taking sessions away and bringing them back, in the theme of Kanevas: a page of documents, not the table. First what this
 * device holds, then what the site has. Each session says whether it is ready and, when it is not, what is missing.
 */
export function Emporter({ etat, onRetour, onOuvrir, onRelire, onEmporter, onRapporter, onEnvoyer, onCompleter, onRetirer, onOublier }: PropsEmporter) {
  const [demande, setDemande] = useState<Demande | null>(null);
  const [retrait, setRetrait] = useState<{ enCours: boolean; refus: string | null }>({ enCours: false, refus: null });
  const { geste } = etat;
  const occupe = geste !== null && !geste.fini;
  const sansSite = siteAbsent(etat.site);
  const ici = etat.seances.filter((s) => s.courante !== null);
  const ailleurs = etat.seances.filter((s) => s.courante === null);
  const sujet = geste === null ? null : etat.seances.find((s) => s.univers === geste.univers && s.seance === geste.seance) ?? null;
  const horsLigne = siteDit(etat.site);

  const demander = (d: Demande): void => { setRetrait({ enCours: false, refus: null }); setDemande(d); };
  const retirer = async (c: CopieEmport): Promise<void> => {
    setRetrait({ enCours: true, refus: null });
    const refus = await onRetirer(c);
    setRetrait({ enCours: false, refus });
    if (refus === null) setDemande(null);
  };

  const emporter = (s: SeanceEmport): ReactNode => (
    <Bouton icone={HardDriveDownload} variante={s.empechement === null && !occupe ? 'principal' : 'neutre'} disabled={occupe || s.empechement !== null} aria-label={`Emporter « ${s.titre} »`} onClick={() => onEmporter(s)}>Emporter</Bouton>
  );
  const rapporter = (s: SeanceEmport, c: CopieEmport): ReactNode => (
    <Bouton icone={HardDriveUpload} disabled={occupe || sansSite} aria-label={`Rapporter « ${s.titre} »`} onClick={() => demander({ geste: 'rapporter', s, c })}>{c.etat === 'retour' ? 'Finir le retour' : 'Rapporter'}</Bouton>
  );
  const retirerDit = (s: SeanceEmport, c: CopieEmport): ReactNode => (
    <Bouton variante="fantome" icone={Trash2} disabled={occupe} aria-label={`Retirer « ${s.titre} » de l’appareil`} onClick={() => demander({ geste: 'retirer', s, c })}>Retirer de l’appareil</Bouton>
  );
  const nom = (s: SeanceEmport): ReactNode => <h3>{s.titre}{s.serie !== '' && <small>{s.serie}</small>}</h3>;

  const tenue = (s: SeanceEmport, c: CopieEmport): ReactNode => {
    const joue = c.etat === 'emportee' && !c.manques.includes('abimee');
    const phrases = [
      ...(c.etat === 'emportee' && c.prise_le !== null ? [`Emportée le ${moment(c.prise_le)}.`] : c.etat === 'descendue' ? [`Descendue le ${moment(c.descendu_le)} : elle se lit, elle ne se joue pas.`] : []),
      ...manquesDits(c),
    ];
    const remonter = aRemonterDit(c);
    const empeche = c.etat === 'emportee' || c.etat === 'retour' ? null : empechementDit(s);
    return (
      <li key={cleDe(s)} className="emp-seance">
        <div className="emp-tete">{nom(s)}<Pastille sens={prete(c) ? 'accent' : c.manques.includes('abimee') ? 'danger' : 'neutre'}>{etatDit(c)}</Pastille></div>
        {phrases.length > 0 && <p>{phrases.join(' ')}</p>}
        {remonter !== null && <p className={c.aRemonter > 0 ? 'emp-du' : undefined}>{remonter}.</p>}
        {s.rompueAuSite && <Alerte sens="avertissement">Le site a repris cette séance à cet appareil. Ce qui s’est joué ici n’est pas perdu : une fois rapporté, il sera rangé à part.</Alerte>}
        {empeche !== null && <p className="emp-pourquoi">{empeche}</p>}
        <div className="emp-gestes">
          {joue && <Bouton icone={Play} variante={prete(c) ? 'principal' : 'neutre'} disabled={occupe && geste.univers === s.univers && geste.seance === s.seance} aria-label={`Ouvrir « ${s.titre} »`} onClick={() => onOuvrir(s)}>Ouvrir la séance</Bouton>}
          {joue && c.manques.includes('fichiers') && <Bouton icone={Download} disabled={occupe || sansSite} aria-label={`Descendre les fichiers manquants de « ${s.titre} »`} onClick={() => onCompleter(s, c)}>Descendre les fichiers manquants</Bouton>}
          {c.etat !== 'emportee' && c.etat !== 'retour' && c.aRemonter === 0 && emporter(s)}
          {aRapporter(c) && rapporter(s, c)}
          {joue && c.aRemonter > 0 && <Bouton variante="fantome" icone={Upload} disabled={occupe || sansSite} aria-label={`Envoyer ce qui a été joué dans « ${s.titre} » sans la rapporter`} onClick={() => onEnvoyer(s, c)}>Envoyer sans rapporter</Bouton>}
          {c.retirable && retirerDit(s, c)}
        </div>
        {s.autres.length > 0 && (
          <ul className="emp-copies" aria-label={`Autres copies de « ${s.titre} »`}>
            {s.autres.map((a) => (
              <li key={a.empreinte}>
                <span>Autre copie, descendue le {moment(a.descendu_le)} : {etatDit(a).toLowerCase()}{a.aRemonter > 0 && `, ${aRemonterDit(a)}`}</span>
                {aRapporter(a) && rapporter(s, a)}
                {a.retirable && retirerDit(s, a)}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <main className="emp">
      <div className="page-liste">
        <Bouton variante="fantome" icone={ArrowLeft} className="emp-retour" onClick={onRetour}>Les séances de l’appareil</Bouton>
        <div className="tete-liste"><h1>Emporter et rapporter</h1></div>
        <p className="emp-aide">Une séance emportée se joue sur cet appareil, même sans réseau. Pendant ce temps le site ne la change plus : il la reprend quand elle est rapportée.</p>

        {geste !== null && (occupe ? (
          <div className="emp-geste" role="status"><b>{gesteDit(geste)}</b><span>{etapeDite(geste)}</span><Barre fait={geste.fait} total={geste.total} nom={gesteDit(geste)} /></div>
        ) : geste.refus !== null ? (
          <Alerte action={<Bouton petit onClick={onOublier}>Compris</Bouton>}>{refusDuGeste(geste)}</Alerte>
        ) : geste.geste !== 'autre' && (
          <Alerte sens="avertissement" action={<Bouton petit onClick={onOublier}>Compris</Bouton>}>{resultatDit(geste, sujet?.courante ?? null).join(' ')}</Alerte>
        ))}
        {etat.echec && <Alerte action={<Bouton petit icone={RotateCcw} onClick={onRelire}>Réessayer</Bouton>}>L’appareil n’a pas pu relire ses séances.</Alerte>}
        {horsLigne !== null && <Alerte sens="avertissement" action={<Bouton petit icone={RotateCcw} onClick={onRelire}>Réessayer</Bouton>}>{horsLigne}</Alerte>}

        {!etat.pret ? <Chargement texte="L’appareil cherche ses séances…" /> : (
          <>
            <section aria-labelledby="emp-ici">
              <h2 id="emp-ici">Sur cet appareil</h2>
              {ici.length === 0 ? <p className="emp-vide">Aucune séance ici pour l’instant.</p> : <ul className="emp-liste">{ici.map((s) => tenue(s, s.courante!))}</ul>}
            </section>
            {!sansSite && (
              <section aria-labelledby="emp-site">
                <h2 id="emp-site">Sur le site</h2>
                {etat.site === 'attente' ? <p className="emp-vide" role="status">Le site cherche ses séances…</p>
                  : ailleurs.length === 0 ? etat.site === 'lu' && <p className="emp-vide">Toutes les séances du site sont déjà sur cet appareil.</p>
                    : (
                      <ul className="emp-liste">
                        {ailleurs.map((s) => (
                          <li key={cleDe(s)} className="emp-seance emp-ligne">
                            <div>{nom(s)}{s.empechement !== null && <p className="emp-pourquoi">{empechementDit(s)}</p>}</div>
                            {emporter(s)}
                          </li>
                        ))}
                      </ul>
                    )}
              </section>
            )}
          </>
        )}
      </div>
      {demande?.geste === 'rapporter' && (
        <BoiteDialogue
          titre={`Rapporter « ${demande.s.titre} » ?`} action="Rapporter la séance" variante="principale" icone={HardDriveUpload} empilee
          texte="Tout ce qui a été joué ici part vers le site, qui reprend la séance. Pour la rejouer sur cet appareil, il faudra l’emporter de nouveau."
          onFermer={() => setDemande(null)} onConfirmer={() => { onRapporter(demande.s, demande.c); setDemande(null); }}
        />
      )}
      {demande?.geste === 'retirer' && (
        <BoiteDialogue
          titre={`Retirer « ${demande.s.titre} » de l’appareil ?`} action="Retirer de l’appareil" enCours={retrait.enCours} desactive={retrait.refus !== null} empilee
          texte="Cette copie, ses images et ses sons quittent l’appareil. La séance et tout ce qui y a été joué restent sur le site."
          onFermer={() => setDemande(null)} onConfirmer={() => void retirer(demande.c)}
        >{retrait.refus !== null && <Alerte>{refusRetrait(retrait.refus)}</Alerte>}</BoiteDialogue>
      )}
    </main>
  );
}
