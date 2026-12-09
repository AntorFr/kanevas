import { Check, Lock, Music, RotateCcw, Tags, Upload, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { lire, useConnexionPerdue } from '../../api';
import { useMoi } from '../../cadre-contexte';
import { lecteur, useLecteur } from '../../sons/lecteur';
import { Alerte, Bouton, Champ, ChargementListe, ErreurChargement, LigneSon, ListeSons, Menu, PageIntrouvable, Pastille, PuceFiltre, useToasts, VideIcone } from '../../ui';
import '../ecrans.css';
import { auPlus, adresseDeFiltres, filtresDeAdresse, LIBELLE_TYPE, nbFiltres, TYPES, useCategories, ECHEC_LECTURE, type BibliothequeEcrite, type Filtres } from './commun';
import { adresseGlobale, apiGlobale, fichierGlobal, ID_GLOBAL } from './globale-commun';
import { ImporterDans } from './importer';
import { puces } from './liste';

const SANS = 'sans étiquette';

/** A row of `GET /api/sons`. */
interface LigneGlobale {
  cle: string;
  nom: string;
  type: keyof typeof LIBELLE_TYPE;
  etiquettes: Record<string, string[]>;
  prive: boolean;
  dejaDans: BibliothequeEcrite[];
}
interface Page {
  sons: LigneGlobale[];
  suivant: string | null;
}

/** The query of `GET /api/sons` for these filters; the API takes one type, several chips are narrowed here. */
export function requeteGlobale(f: Filtres, apres?: string): string {
  const p = new URLSearchParams();
  if (f.q.trim() !== '') p.set('q', f.q.trim());
  if (f.types.length === 1) p.set('type', f.types[0]!);
  for (const t of f.etiquettes) p.append('tags', t);
  for (const t of f.sans) p.append('sans', t);
  if (apres) p.set('apres', apres);
  const s = p.toString();
  return s === '' ? '' : `?${s}`;
}

/** E-33 Global sound library: every sound the account may see, heard in one click, imported into a universe. */
export function SonsGlobale() {
  const moi = useMoi();
  const perdue = useConnexionPerdue();
  const { toast } = useToasts();
  const jouant = useLecteur().entrees;
  const [params, setParams] = useSearchParams();
  const filtres = filtresDeAdresse(params, false);
  const requete = requeteGlobale(filtres);
  const cats = useCategories();
  const [texte, setTexte] = useState(filtres.q);
  const [etat, setEtat] = useState<'chargement' | 'ok' | 'erreur'>('chargement');
  const [sons, setSons] = useState<LigneGlobale[]>([]);
  const [suivant, setSuivant] = useState<string | null>(null);
  const [suiteEnCours, setSuiteEnCours] = useState(false);
  const [suiteEchec, setSuiteEchec] = useState(false);
  const [rev, setRev] = useState(0);
  const [importe, setImporte] = useState<LigneGlobale>();
  const sonsRef = useRef<LigneGlobale[]>([]);
  sonsRef.current = sons;
  const autorise = moi.etat === 'ok' && moi.valeur.mjQuelquePart === true;

  useEffect(() => {
    if (!autorise) return;
    let actif = true;
    // A refresh keeps the list already shown.
    if (sonsRef.current.length === 0) setEtat('chargement');
    lire<Page>(`${apiGlobale}${requete}`).then(
      (r) => {
        if (!actif) return;
        setSons(r.sons);
        setSuivant(r.suivant);
        setSuiteEchec(false);
        setEtat('ok');
      },
      () => actif && setEtat('erreur'),
    );
    return () => {
      actif = false;
    };
  }, [requete, rev, autorise]);

  const changer = (f: Filtres) => setParams(adresseDeFiltres(f), { replace: true });
  useEffect(() => {
    if (texte === filtres.q) return;
    const t = setTimeout(() => changer({ ...filtres, q: texte }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texte]);
  useEffect(() => setTexte(filtres.q), [filtres.q]);

  const suite = useCallback(async () => {
    if (!suivant) return;
    setSuiteEnCours(true);
    setSuiteEchec(false);
    try {
      const r = await lire<Page>(`${apiGlobale}${requete}${requete === '' ? '?' : '&'}apres=${encodeURIComponent(suivant)}`);
      setSons((l) => [...l, ...r.sons.filter((s) => !l.some((x) => x.cle === s.cle))]);
      setSuivant(r.suivant);
    } catch {
      setSuiteEchec(true);
    }
    setSuiteEnCours(false);
  }, [suivant, requete]);

  async function basculer(s: LigneGlobale) {
    try {
      await lecteur().jouer({ id: `${ID_GLOBAL}:${s.cle}`, nom: s.nom, type: s.type, url: fichierGlobal(s.cle) });
    } catch {
      toast(ECHEC_LECTURE);
    }
  }

  if (moi.etat === 'chargement') return <ChargementListe texte="Chargement des sons…" />;
  if (!autorise) return <PageIntrouvable />;

  const visibles = filtres.types.length > 1 ? sons.filter((s) => filtres.types.includes(s.type)) : sons;
  const actifs = puces(filtres);
  const bascule = (liste: string[], v: string) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);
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
  const aucun = { q: '', types: [], etiquettes: [], sans: [], propres: [], source: '', boucle: false, nonEcoute: false, depuis: '', dureeMin: '', dureeMax: '' } satisfies Filtres;

  return (
    <div className="sons-page">
      <header className="sons-tete">
        <h1>Sonothèque</h1>
        {etat === 'ok' && <span className="sons-compte" role="status">{visibles.length} {visibles.length > 1 ? 'sons' : 'son'}{suivant ? ' et plus' : ''}</span>}
      </header>
      <p className="son-note">Les sons de tous les univers et systèmes. Un son privé ne se montre qu’aux MJ des bibliothèques qui le tiennent.</p>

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
        </div>
        {actifs.length > 0 && (
          <div className="sons-filtres-ligne" aria-label="Filtres actifs">
            {actifs.map((a) => (
              <PuceFiltre key={a.cle} actif onChange={() => changer(a.retirer(filtres))}>{a.libelle}</PuceFiltre>
            ))}
            <Bouton petit variante="fantome" onClick={() => changer(aucun)}>Effacer les filtres</Bouton>
          </div>
        )}
      </div>

      {perdue && etat === 'ok' && (
        <Alerte sens="avertissement" action={<Bouton petit icone={RotateCcw} onClick={() => setRev((n) => n + 1)}>Réessayer</Bouton>}>
          <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" /> Connexion perdue — la liste peut être périmée
        </Alerte>
      )}

      {etat === 'chargement' && <ChargementListe texte="Chargement des sons…" />}
      {etat === 'erreur' && <ErreurChargement texte="Impossible de charger les sons" onReessayer={() => setRev((n) => n + 1)} />}
      {etat === 'ok' && visibles.length === 0 && nbFiltres(filtres) === 0 && (
        <VideIcone icone={Music}>
          <p>Aucun son dans la bibliothèque globale. Les sons y entrent par une bibliothèque d’univers ou de système.</p>
        </VideIcone>
      )}
      {etat === 'ok' && visibles.length === 0 && nbFiltres(filtres) > 0 && (
        <VideIcone icone={Music}>
          <p>Aucun résultat pour {actifs.map((a) => a.libelle).join(' + ')}</p>
          <Bouton variante="fantome" onClick={() => changer(aucun)}>Effacer les filtres</Bouton>
        </VideIcone>
      )}
      {visibles.length > 0 && etat !== 'erreur' && (
        <ListeSons etiquette="Sons de la sonothèque">
          {visibles.map((s) => {
            const gen = Object.values(s.etiquettes).flat();
            const tags = auPlus(gen, 2);
            const deja = auPlus(s.dejaDans, 2);
            return (
              <LigneSon
                key={s.cle}
                nom={s.nom}
                vers={adresseGlobale(s.cle)}
                meta={[]}
                joue={jouant.some((e) => e.id === `${ID_GLOBAL}:${s.cle}`)}
                onBasculer={() => void basculer(s)}
                pastilles={
                  <>
                    <Pastille sens="neutre">{LIBELLE_TYPE[s.type]}</Pastille>
                    {s.prive && <Pastille sens="neutre" icone={Lock}>Privé</Pastille>}
                    {tags.vus.map((t) => <Pastille key={`g${t}`} sens="neutre">{t}</Pastille>)}
                    {tags.reste > 0 && <Pastille sens="neutre">+{tags.reste}</Pastille>}
                    {deja.vus.map((b) => (
                      <span key={`${b.systeme ? 's' : 'u'}${b.id}`} className="globale-deja">
                        <Pastille sens="neutre">Déjà dans {b.nom}</Pastille>
                      </span>
                    ))}
                    {deja.reste > 0 && <span className="globale-deja"><Pastille sens="neutre">+{deja.reste}</Pastille></span>}
                    {s.dejaDans.length > 0 && <span className="globale-deja-etroit"><Pastille sens="neutre">+{s.dejaDans.length}</Pastille></span>}
                    <Bouton petit variante="fantome" icone={Upload} className="sons-ligne-importer" aria-label={`Importer ${s.nom} dans…`} onClick={() => setImporte(s)}>
                      Importer dans…
                    </Bouton>
                  </>
                }
              />
            );
          })}
        </ListeSons>
      )}
      {etat === 'ok' && suivant !== null && (
        <Bouton variante="fantome" disabled={perdue || suiteEnCours} onClick={() => void suite()}>
          {suiteEnCours ? 'Chargement…' : 'Afficher la suite'}
        </Bouton>
      )}
      {suiteEchec && <Alerte action={<Bouton petit onClick={() => void suite()}>Réessayer</Bouton>}>Impossible de charger la suite</Alerte>}

      {importe && (
        <ImporterDans
          son={{ cle: importe.cle, nom: importe.nom, dejaDans: importe.dejaDans }}
          onFermer={() => setImporte(undefined)}
          onImporte={() => setRev((n) => n + 1)}
        />
      )}
    </div>
  );
}
