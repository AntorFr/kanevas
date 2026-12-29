import { Flag, Pencil, Ellipsis, Trash2, Users, ArrowUp, ArrowDown, Eye, PenLine, Paperclip, Waypoints, Plus } from 'lucide-react';
import { useState } from 'react';

import type { Ecran } from '../registre';
import {
  Alerte,
  Avatar,
  Bandeau,
  BarreApplication,
  BarreSelection,
  BarreElement,
  CarteAsset,
  BlocSection,
  BoiteDialogue,
  Bouton,
  BoutonIcone,
  Case,
  Champ,
  ChampCouleur,
  ChampPastilles,
  Curseur,
  Interrupteur,
  LigneConversion,
  LigneFichier,
  LigneRelation,
  ListeChoix,
  Menu,
  Onglets,
  idOnglet,
  idPanneau,
  PageIntrouvable,
  PastilleAudience,
  PastilleRole,
  PuceFiltre,
  Segments,
  SqueletteFiche,
  useToasts,
  Vignette,
  ZoneDepot,
} from '../ui';
import './demo-composants.css';

/** The stub flag the server injects (AD-55): the demo page exists only then, otherwise it is an unknown address. */
const bouchon = typeof document !== 'undefined' && document.querySelector('meta[name="kanevas-bouchon"]') !== null;

function DemoAssets() {
  const [onglet, setOnglet] = useState('assets');
  const [cat, setCat] = useState('objet');
  const [puce, setPuce] = useState(true);
  return (
    <>
      <Onglets etiquette="Démonstration" actif={onglet} onChange={setOnglet} onglets={[{ id: 'assets', libelle: 'Assets' }, { id: 'direction', libelle: 'Direction artistique' }]} />
      <Segments legende="Catégorie" valeur={cat} onChange={setCat} options={[{ valeur: 'objet', libelle: 'Objets', compte: 12 }, { valeur: 'sol', libelle: 'Sols', compte: 3 }]} />
      <div className="demo-ligne"><PuceFiltre actif={puce} onChange={setPuce}>métal</PuceFiltre><PuceFiltre actif={false} onChange={() => {}}>sommeil</PuceFiltre></div>
    </>
  );
}

const IMAGE_VIDE = 'data:image/svg+xml,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 width%3D%22160%22 height%3D%22120%22%2F%3E';

function Etat({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="demo-etat">
      <div className="demo-etat-titre">{titre}</div>
      {children}
    </div>
  );
}

function Groupe({ id, titre, children }: { id: string; titre: string; children: React.ReactNode }) {
  return (
    <section className="demo-groupe" aria-labelledby={id}>
      <h2 id={id}>{titre}</h2>
      <div className="demo-grille">{children}</div>
    </section>
  );
}

function Demo() {
  const { toast } = useToasts();
  const [dialogue, setDialogue] = useState(false);
  const [retire, setRetire] = useState(false);
  const [interrupteurs, setInterrupteurs] = useState({ lisent: true, ecrivent: false });
  const [envoi, setEnvoi] = useState(false);
  const [secrete, setSecrete] = useState(true);
  const [sur, setSur] = useState(false);
  const [neutre, setNeutre] = useState<'aucun' | 'formulaire' | 'confirmation'>('aucun');
  const [mode, setMode] = useState<'orbite' | 'heure'>('orbite');
  const [onglet, setOnglet] = useState<'generateur' | 'aspects' | 'carte'>('generateur');
  const [curseur, setCurseur] = useState(0.5);
  const [couleur, setCouleur] = useState('#3a4cc0');
  const [choix, setChoix] = useState<string | null>('b');
  const [decompte, setDecompte] = useState<string | undefined>(undefined);
  const [erreurCurseur, setErreurCurseur] = useState(false);
  const [secteur, setSecteur] = useState('#12abcd');
  const [applique, setApplique] = useState(0);
  const [pastillesVide, setPastillesVide] = useState<string[]>([]);
  const [pastillesPleines, setPastillesPleines] = useState<string[]>(['forêt', 'combat']);
  const [pastillesRefus, setPastillesRefus] = useState<string[]>(['taverne', 'ville']);

  return (
    <div className="demo">
      <h1>Composants partagés</h1>
      <p className="demo-intro">Page de démonstration du mode bouchon : chaque composant de la charte dans ses états.</p>

      <Groupe id="d-bouton" titre="Bouton">
        <Etat titre="Neutre, principal, danger, fantôme">
          <div className="demo-ligne">
            <Bouton>Neutre</Bouton>
            <Bouton variante="principal">Principal</Bouton>
            <Bouton variante="danger">Retirer la section</Bouton>
            <Bouton variante="fantome">Fantôme</Bouton>
          </div>
        </Etat>
        <Etat titre="Avec icône, petit">
          <div className="demo-ligne">
            <Bouton icone={Plus}>Ajouter</Bouton>
            <Bouton variante="principal" icone={Pencil}>Modifier</Bouton>
            <Bouton petit>Petit</Bouton>
          </div>
        </Etat>
        <Etat titre="Désactivé">
          <div className="demo-ligne">
            <Bouton disabled>Neutre</Bouton>
            <Bouton variante="principal" disabled>Principal</Bouton>
            <Bouton variante="danger" disabled>Danger</Bouton>
          </div>
        </Etat>
        <Etat titre="Chargement (« … », un seul envoi)">
          <div className="demo-ligne">
            <Bouton variante="principal" enCours={envoi} onClick={() => { setEnvoi(true); setTimeout(() => setEnvoi(false), 1500); }}>
              Enregistrer
            </Bouton>
            <Bouton variante="principal" enCours>Enregistrer</Bouton>
          </div>
        </Etat>
        <Etat titre="Bouton icône (normal, danger, désactivé)">
          <div className="demo-ligne">
            <BoutonIcone etiquette="Modifier la section" infobulle="Modifier" icone={Pencil} />
            <BoutonIcone etiquette="Retirer la relation membre de → Lames Grises" infobulle="Retirer" icone={Trash2} danger />
            <BoutonIcone etiquette="Monter la section" infobulle="Monter" icone={ArrowUp} disabled />
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-menu" titre="Menu">
        <Etat titre="Actions d’une section (« ⋯ »)">
          <Menu
            etiquette="Actions de la section « Apparence »"
            icone={Ellipsis}
            aligne="debut"
            entrees={[
              { libelle: 'Monter', icone: ArrowUp, impossible: true, onChoisir: () => {} },
              { libelle: 'Descendre', icone: ArrowDown, onChoisir: () => toast('« Apparence » descendue d’un cran') },
              { separateur: true },
              { libelle: 'Retirer la section', icone: Trash2, danger: true, onChoisir: () => setDialogue(true) },
            ]}
          />
        </Etat>
        <Etat titre="Compte (titre de groupe, entrées)">
          <Menu
            etiquette="Compte"
            aligne="debut"
            declencheur={
              <>
                <Avatar nom="antor" />
                antor
              </>
            }
            entrees={[
              { titre: 'Votre identifiant' },
              { libelle: 'Se déconnecter', icone: Users, onChoisir: () => {} },
            ]}
          />
        </Etat>
      </Groupe>

      <Groupe id="d-bibliotheque" titre="Bibliothèque d’assets">
        <Etat titre="Onglets, segments avec compte, puces de filtre">
          <DemoAssets />
        </Etat>
        <Etat titre="Carte d’asset : normale, sélectionnée, MJ seul">
          <div className="demo-ligne">
            <div style={{ width: 160 }}><CarteAsset nom="Couchette" src={IMAGE_VIDE} empreinte="2×1" vueDessus mj={false} brouillon={false} selectionnable selectionnee={false} onOuvrir={() => {}} /></div>
            <div style={{ width: 160 }}><CarteAsset nom="Console" src={IMAGE_VIDE} empreinte="1×1" vueDessus mj={false} brouillon={false} selectionnable selectionnee onOuvrir={() => {}} /></div>
            <div style={{ width: 160 }}><CarteAsset nom="Caisse scellée" src={IMAGE_VIDE} empreinte={null} vueDessus={false} mj brouillon={false} selectionnable selectionnee={false} onOuvrir={() => {}} /></div>
          </div>
        </Etat>
        <Etat titre="Zone de dépôt, alerte d’avertissement neutre, barre de sélection">
          <ZoneDepot onFichiers={() => {}} annonce="3 images déposées" />
          <Alerte sens="avertissement">Le fichier reste dans la médiathèque.</Alerte>
          <BarreSelection nombre={2} onVider={() => {}}><Bouton petit>Catégorie</Bouton><Bouton petit variante="danger">Retirer…</Bouton></BarreSelection>
          <BarreElement nom="Garde du port" type="PNJ" onFiche={() => {}} action={<Bouton petit variante="danger">Retirer de la carte</Bouton>} />
        </Etat>
      </Groupe>

      <Groupe id="d-interrupteur" titre="Interrupteur">
        <Etat titre="Allumé, éteint">
          <div className="demo-colonne">
            <Interrupteur
              etiquette="Les joueurs la lisent"
              icone={Eye}
              coche={interrupteurs.lisent}
              onChange={(v) => { setInterrupteurs({ ...interrupteurs, lisent: v }); toast('Audience de « Apparence » enregistrée'); }}
            />
            <Interrupteur
              etiquette="Les joueurs l’écrivent"
              icone={PenLine}
              coche={interrupteurs.ecrivent}
              onChange={(v) => setInterrupteurs({ ...interrupteurs, ecrivent: v })}
            />
          </div>
        </Etat>
        <Etat titre="Désactivé (connexion perdue)">
          <div className="demo-colonne">
            <Interrupteur etiquette="Les joueurs la lisent" icone={Eye} coche disabled onChange={() => {}} />
            <Interrupteur etiquette="Les joueurs l’écrivent" icone={PenLine} coche={false} disabled onChange={() => {}} />
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-pastille" titre="Pastille">
        <Etat titre="Les quatre états d’audience">
          <div className="demo-ligne">
            <PastilleAudience etat="lue" />
            <PastilleAudience etat="ecrite" />
            <PastilleAudience etat="confiee" auteur="Léa" />
            <PastilleAudience etat="mj" />
          </div>
        </Etat>
        <Etat titre="Sur une fiche du MJ (bouton, chevron)">
          <div className="demo-ligne">
            <PastilleAudience etat="lue" section="Apparence" onRegler={() => toast('Réglage d’audience')} />
            <PastilleAudience etat="mj" section="Vérité" onRegler={() => {}} />
          </div>
        </Etat>
        <Etat titre="Rôles">
          <div className="demo-ligne">
            <PastilleRole role="mj" />
            <PastilleRole role="joueur" />
          </div>
        </Etat>
        <Etat titre="Avatar (compte, joueur, dans une pastille)">
          <div className="demo-ligne">
            <Avatar nom="antor" />
            <Avatar nom="Léa" joueur />
            <Avatar nom="Léa" joueur petit />
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-toast" titre="Toast">
        <Etat titre="Un toast par action réussie (4 s, trois au plus)">
          <div className="demo-ligne">
            <Bouton onClick={() => toast('« Rumeurs entendues » enregistrée')}>Afficher un toast</Bouton>
            <Bouton onClick={() => ['Un', 'Deux', 'Trois', 'Quatre'].forEach((n) => toast(`Toast ${n}`))}>Quatre à la suite</Bouton>
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-dialogue" titre="Boîte de dialogue">
        <Etat titre="Confirmation de retrait">
          <div className="demo-ligne">
            <Bouton variante="danger" icone={Trash2} onClick={() => setDialogue(true)}>Retirer la section</Bouton>
            {retire && <span>Section retirée.</span>}
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-champ" titre="Champ">
        <Etat titre="Repos">
          <Champ etiquette="Titre de la section" placeholder="Apparence" />
        </Etat>
        <Etat titre="Focus (cliquez ou Tab)">
          <Champ etiquette="Nom de la fiche" defaultValue="Maître Aldric" />
        </Etat>
        <Etat titre="Erreur">
          <Champ etiquette="Titre" defaultValue="" erreur="Le titre est obligatoire." />
        </Etat>
        <Etat titre="Zone de texte, liste, case">
          <Champ zone etiquette="Texte" defaultValue="Un homme grand, la barbe grise, qui ne sourit jamais avant d’avoir compté les sorties." rows={3} />
          <Champ liste etiquette="Auteur">
            <option>Aucun</option>
            <option>Léa</option>
          </Champ>
          <div className="demo-ligne"><Case etiquette="Secrète (MJ seul)" mj checked={secrete} onChange={(e) => setSecrete(e.target.checked)} />
          <Case etiquette="Case ordinaire" checked={sur} onChange={(e) => setSur(e.target.checked)} /></div>
        </Etat>
      </Groupe>

      <Groupe id="d-bloc" titre="Bloc de section">
        <Etat titre="Relations">
          <BlocSection libelle="Relations" icone={Waypoints}>
            <LigneRelation
              lien="membre de"
              icone={Flag}
              cible="Lames Grises"
              type="Faction"
              actions={<BoutonIcone etiquette="Retirer la relation membre de → Lames Grises" infobulle="Retirer" icone={Trash2} danger />}
            />
          </BlocSection>
        </Etat>
        <Etat titre="Relations vides">
          <BlocSection libelle="Relations" icone={Waypoints} vide="Aucune relation pour l’instant.">
            <Bouton petit icone={Plus}>Relier</Bouton>
          </BlocSection>
        </Etat>
        <Etat titre="Pièces jointes (vignettes, fichiers, envoi)">
          <BlocSection libelle="Pièces jointes" icone={Paperclip}>
            <Vignette src={IMAGE_VIDE} legende="portrait.png" actions={<BoutonIcone etiquette="Retirer le fichier portrait.png" infobulle="Retirer" icone={Trash2} danger />} />
            <Vignette src={IMAGE_VIDE} legende="carte-secrete.png" secrete />
            <LigneFichier nom="plan-des-egouts.pdf" taille="1,2 Mo" actions={<BoutonIcone etiquette="Retirer le fichier plan-des-egouts.pdf" infobulle="Retirer" icone={Trash2} danger />} />
            <LigneFichier nom="indice-secret.pdf" taille="86 Ko" secret />
            <LigneFichier nom="bestiaire.pdf" progression={42} />
          </BlocSection>
        </Etat>
      </Groupe>

      <Groupe id="d-bandeau" titre="Bandeau">
        <Etat titre="Connexion perdue, bouchon, mode Joueur">
          <div className="demo-bandeaux">
            <Bandeau sorte="perdue">Connexion perdue. Ce que vous voyez peut être dépassé ; rien n’est enregistré tant qu’elle ne revient pas.</Bandeau>
            <Bandeau sorte="bouchon">Mode bouchon — les comptes sont fictifs. Ne jamais l’ouvrir en production.</Bandeau>
            <Bandeau sorte="joueur">Mode Joueur : vous voyez ce que voit un joueur.</Bandeau>
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-mj" titre="Écriture du MJ">
        <Etat titre="Bouton mj, segment coché ambre, ligne de conversion">
          <div className="demo-ligne">
            <Bouton variante="mj">Système</Bouton>
            <Bouton variante="mj" icone={Plus}>Ajouter</Bouton>
            <Bouton variante="mj" disabled>Désactivé</Bouton>
          </div>
          <Segments
            legende="Unité"
            variante="mj"
            options={[{ valeur: 'orbite', libelle: 'Orbite' }, { valeur: 'heure', libelle: 'Heure' }]}
            valeur={mode}
            onChange={setMode}
          />
          <input aria-label="Orbite" aria-describedby="demo-conv" defaultValue="4" />
          <LigneConversion id="demo-conv" texte="= Orbite 4 · 7 h" />
        </Etat>
        <Etat titre="Boîte neutre : formulaire (dialog), confirmation (alertdialog)">
          <div className="demo-ligne">
            <Bouton onClick={() => setNeutre('formulaire')}>Ouvrir le formulaire</Bouton>
            <Bouton onClick={() => setNeutre('confirmation')}>Ouvrir la confirmation</Bouton>
          </div>
        </Etat>
      </Groupe>

      <Groupe id="d-onglets" titre="Onglets">
        <Etat titre="Trois onglets, un seul arrêt de tabulation">
          <Onglets
            etiquette="Réglages de la galaxie"
            prefixe="demo"
            actif={onglet}
            onChange={setOnglet}
            onglets={[{ id: 'generateur', libelle: 'Générateur' }, { id: 'aspects', libelle: 'Aspects' }, { id: 'carte', libelle: 'Carte' }]}
          />
          <div role="tabpanel" id={idPanneau('demo', onglet)} aria-labelledby={idOnglet('demo', onglet)}>Panneau : {onglet}</div>
        </Etat>
      </Groupe>

      <Groupe id="d-curseur" titre="Curseur">
        <Etat titre="Valeur, erreur, désactivé">
          <Curseur etiquette="Densité des étoiles" valeur={curseur} min={0} max={1} onChange={setCurseur} />
          <Bouton onClick={() => setErreurCurseur(!erreurCurseur)}>Montrer l’erreur du curseur</Bouton>
          <Curseur etiquette="Rayon" valeur={2} min={0} max={4} pas={1} onChange={() => {}} erreur={erreurCurseur ? 'Hors des bornes.' : undefined} />
          <Curseur etiquette="Bruit" valeur={0.25} min={0} max={1} onChange={() => {}} disabled />
        </Etat>
      </Groupe>

      <Groupe id="d-champ-couleur" titre="Saisie de couleur">
        <Etat titre="Valide, invalide, vide">
          <ChampCouleur etiquette="Couleur de la faction" valeur={couleur} onChange={setCouleur} />
          <ChampCouleur etiquette="Couleur du secteur" valeur={secteur} onChange={setSecteur} />
          <ChampCouleur etiquette="Couleur libre" valeur="" onChange={() => {}} />
        </Etat>
      </Groupe>

      <Groupe id="d-champ-pastilles" titre="Saisie d’étiquettes">
        <Etat titre="Vide">
          <ChampPastilles etiquette="Étiquettes" valeurs={pastillesVide} onChange={setPastillesVide} max={20} longueurMax={40} quoi="étiquettes" />
        </Etat>
        <Etat titre="Avec pastilles et propositions">
          <ChampPastilles etiquette="Étiquettes" valeurs={pastillesPleines} onChange={setPastillesPleines} max={20} longueurMax={40} quoi="étiquettes" propositions={['forêt', 'combat', 'ambiance', 'tempête']} />
        </Etat>
        <Etat titre="Refus d’une valeur (plafond de 2 : tapez une troisième)">
          <ChampPastilles etiquette="Alias" valeurs={pastillesRefus} onChange={setPastillesRefus} max={2} longueurMax={40} quoi="alias" />
        </Etat>
        <Etat titre="Désactivé">
          <ChampPastilles etiquette="Étiquettes" valeurs={['forêt', 'combat']} onChange={() => {}} max={20} longueurMax={40} quoi="étiquettes" disabled />
        </Etat>
      </Groupe>

      <Groupe id="d-liste-choix" titre="Liste de choix">
        <Etat titre="Deux groupes, une pastille">
          <ListeChoix
            etiquette="Catalogue d’aspects"
            selection={choix}
            onChoisir={setChoix}
            groupes={[
              { titre: 'Système', options: [{ id: 'a', libelle: 'Géante rouge', vignette: <Flag size={20} aria-hidden="true" /> }, { id: 'b', libelle: 'Naine blanche', vignette: <Flag size={20} aria-hidden="true" />, pastille: { sens: 'mj', texte: 'modifié' } }] },
              { titre: 'Personnel', options: [{ id: 'c', libelle: 'Nébuleuse', vignette: <Flag size={20} aria-hidden="true" /> }] },
            ]}
          />
        </Etat>
      </Groupe>

      <Groupe id="d-barre" titre="Barre d’application">
        <Etat titre="Rien, puis un décompte">
          <div className="demo-ligne">
            <Bouton onClick={() => setDecompte(decompte ? undefined : '12 systèmes déplacés')}>Basculer le décompte</Bouton>
            <span>Appliqué : {applique}</span>
          </div>
          <BarreApplication decompte={decompte} detail={decompte ? 'dont 2 ancrés' : undefined} onAppliquer={() => setApplique((n) => n + 1)} />
        </Etat>
      </Groupe>

      <Groupe id="d-chargement" titre="Chargement">
        <Etat titre="Squelette de fiche">
          <SqueletteFiche />
        </Etat>
      </Groupe>

      {neutre === 'formulaire' && (
        <BoiteDialogue
          variante="neutre"
          formulaire
          focusChamp
          titre="Ancrer le système"
          texte="Le système tiré sera posé sur la carte."
          action="Ancrer"
          onFermer={() => setNeutre('aucun')}
          onConfirmer={() => setNeutre('aucun')}
        >
          <label>
            Rayon
            <input defaultValue="4" aria-describedby="demo-conv-d" />
          </label>
          <LigneConversion id="demo-conv-d" texte="= Orbite 4 · 7 h" />
        </BoiteDialogue>
      )}
      {neutre === 'confirmation' && (
        <BoiteDialogue
          variante="neutre"
          titre="Ancrer ici ?"
          texte="Aucun champ à remplir."
          action="Ancrer"
          onFermer={() => setNeutre('aucun')}
          onConfirmer={() => setNeutre('aucun')}
        />
      )}
      {dialogue && (
        <BoiteDialogue
          titre="Retirer la section « Apparence » ?"
          texte="Son texte et ses réglages d’audience seront perdus."
          action="Retirer la section"
          onFermer={() => setDialogue(false)}
          onConfirmer={() => { setDialogue(false); setRetire(true); toast('Section « Apparence » retirée'); }}
        />
      )}
    </div>
  );
}

function PageDemo() {
  if (!bouchon) return <PageIntrouvable />;
  // The toast region is the application's (App.tsx): one region, not one per screen.
  return <Demo />;
}

export default { chemin: '/demo-composants', composant: PageDemo } satisfies Ecran;
