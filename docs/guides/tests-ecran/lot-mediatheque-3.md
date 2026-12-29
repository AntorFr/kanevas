# Lot 2 — media library, images, illustrations, size, files (part 3)

Continuation of [lot-mediatheque.md](lot-mediatheque.md): same form, same lot, the lines follow in file order.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/sons-bibliotheque-barre-ensemble.test.ts` | `E-32 : « Retirer de la bibliothèque » demande confirmation, « Annuler » garde le son, « Retirer » ramène à E-31 avec « Son retiré de la bibliothèque »` | affichage | — | gardé |
| `src/e2e/sons-classement-ecran.test.ts` | `MJ : règle type, étiquette, description, coche « Écouté », puis remplace le fichier (« Écouté » revient décoché)` | affichage | — | gardé |
| `src/e2e/sons-classement-ecran.test.ts` | `MJ : change la clé (prise : « Cette clé est déjà prise »), puis une clé libre suit l’adresse` | affichage | — | gardé |
| `src/e2e/sons-classement-ecran.test.ts` | `MJ : étiquettes propres et Notes (bloc MJ) ; la liste trouve « sans étiquette dans Émotion » et « Non écouté »` | affichage | — | gardé |
| `src/e2e/sons-classement-ecran.test.ts` | `joueuse : fiche ouverte en lecture, sans Clé, Écouté, Privé, remplacement ni bloc MJ des Notes ; la liste sans « Non écouté »` | affichage | — | gardé |
| `src/e2e/sons-globale-ecran.test.ts` | `E-33 : le MJ ouvre « Sonothèque » depuis la barre, trouve le son par étiquette, l’écoute, l’importe, ouvre-le et y ajoute ses Notes` | affichage | — | gardé |
| `src/e2e/sons-globale-ecran.test.ts` | `E-33 : un MJ d’un autre univers ne voit pas le son privé ; E-32 de /sons : « Privé » en texte, « Son introuvable » identique` | affichage | — | gardé |
| `src/e2e/sons-globale-ecran.test.ts` | `joueur (MJ nulle part) : pas d’entrée « Sonothèque », /sons et /sons/:cle répondent « Page introuvable. »` | affichage | — | gardé |
| `src/e2e/sons-globale-ecran.test.ts` | `E-33 à 390 px : la liste tient sur une colonne et « Importer dans… » reste sur la ligne` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-32 : un son mesuré montre « Mesures » : format, sonie −23,0 LUFS, crête, plage, gain de lecture ; E-31 en montre la durée` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-32 : le gain de lecture d’un fond à −23 LUFS se lit « −1,0 dB » (cible −24) et celui d’une musique « +5,0 dB » (cible −18)` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-32 et E-31 : tant que la mesure est vide, « Mesure en cours » tient la place des lignes et le bouton Écouter reste là` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-32 : sur un hôte sans ffmpeg, « Mesure indisponible sur ce serveur » remplace les lignes` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-32 : sonie non mesurée (fichier sans niveau) : la première ligne seule et « Sonie non mesurée », pas de gain` | affichage | — | gardé |
| `src/e2e/sons-mesures-ecran.test.ts` | `E-31 : le filtre « Durée » (Min, Max en minutes) retient les sons dans la plage` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 MJ : ajoute un son de l’univers et un son manquant par le bloc, règle libellé, gain, boucle, consigne, joue, réordonne, retire` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 : un son retiré de la bibliothèque se montre au MJ seul ; le bouton son:cle:K du texte joue` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 joueur : ne voit que les entrées qu’il lit, avec le bouton, sans contrôle ; le mode joueur du MJ de même ; 390 px sans débordement` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 : un son placé dans deux sections montre « Utilisé dans » avec les deux ; le dialogue de retrait les liste, Annuler garde le son, « Retirer « Pluie » » le retire` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 : un son sans entrée n’a pas « Utilisé dans » et se retire sans liste de sections` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 : le joueur ne voit dans « Utilisé dans » que la section qu’il lit` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 : au-delà de 50 sections « Voir la suite » charge la page suivante, et le dialogue de retrait les liste toutes` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 : une section posée pendant que le dialogue est ouvert l’ajoute à la liste, le son reste, et la confirmation suivante le retire` | affichage | — | gardé |
| `src/e2e/sons-sections-bibliotheque-ecran.test.ts` | `E-32 à 390 px : le dialogue de retrait tient dans l’écran, ses boutons sont atteignables` | affichage | — | gardé |
| `src/e2e/sons-systeme-ecrans.test.ts` | `MJ du système : l’entrée « Sons » de la barre ouvre E-31 vide, il ajoute un son, ouvre sa fiche et ferme « Ouvert aux joueurs »` | affichage | — | gardé |
| `src/e2e/sons-systeme-ecrans.test.ts` | `MJ de l’univers rattaché : voit le son avec « Système » et « MJ seul », corrige sa description, aucun contrôle dans « Partie du système »` | affichage | — | gardé |
| `src/e2e/sons-systeme-ecrans.test.ts` | `joueur de l’univers rattaché : le son fermé n’est pas dans sa liste ; membre non MJ du système : ni entrée « Sons » ni page` | affichage | — | gardé |
| `src/e2e/sons-systeme-ecrans.test.ts` | `son inconnu du système : « Ce son n’est plus disponible. » et retour à la liste` | affichage | — | gardé |
| `src/e2e/sons-systeme-ecrans.test.ts` | `E-31 d’un système à 390 px : l’entrée « Sons » reste atteignable et la page ne déborde pas` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 MJ : « Ajouter un son » est le bouton principal, « Ajouter un son manquant » le secondaire, et le formulaire d’ajout prend la largeur du bloc` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 : la liste des sons prend la largeur du bloc pour le MJ, le joueur et le MJ en mode joueur` | affichage | — | gardé |
| `src/e2e/sons-sections-fiche-ecran.test.ts` | `E-36 à 390 px, MJ : le nom d’abord, puis une seule rangée de commandes, « Retirer » jamais seul` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : scénario de deux scènes — fond en boucle, musique, seconde musique en fondu, bruitage, second clic arrête, « Tout couper » ; la barre suit sur une fiche, la carte, une règle` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : un fichier de 30 minutes démarre par ranges, sans être chargé en entier` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : un son manquant ne joue rien, une table sans son renvoie vers la fiche` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : « Fichier introuvable » au clic sans jouer, puis le clic suivant réessaie, le texte part` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : « Démarrage… » — aria-busy tant que le son n’est pas entendu, un second clic est ignoré` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : « Fichier introuvable » — le bouton garde son ▶ et n’est pas « on » à l’instant où le texte paraît` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : le navigateur bloque le son — la barre propose « Cliquer pour activer le son » et « Démarrage… » cède à « Fichier introuvable »` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : un joueur n’a pas le bouton « Table » et l’adresse répond « Page introuvable. » ; le MJ en mode joueur de même` | affichage | — | gardé |
| `src/e2e/sons-table-ecran-revue.test.ts` | `E-35 : à 390 px et dans les deux thèmes, pas de débordement` | affichage | — | gardé |
| `src/e2e/pellicule-editeur.test.ts` | `trois images cochées 1, 3, 2 : tuiles numérotées 1, 2, 3, « Insérer » inactif à une coche ; insertion enregistrée dans l’ordre coché` | affichage | — | gardé |
| `src/e2e/pellicule-editeur.test.ts` | `décocher renumérote ; le curseur dans le bloc : « Ajouter 1 image » ajoute une ligne, aucune clôture` | affichage | — | gardé |
| `src/e2e/pellicule-editeur.test.ts` | `image supprimée avant la confirmation : deux insérées et « 1 image n'existe plus : elle n'a pas été insérée. »` | affichage | — | gardé |
| `src/e2e/pellicule-editeur.test.ts` | `hors ligne : « Connexion perdue. » et « Insérer » inactif, actif au retour, coches gardées` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `quatre images lues par un joueur à 1280, 834 et 390 px : une scène, « 1 / 4 », quatre vignettes ; vignette 3, suivante, flèche inactive` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `à 390 px un glissement vers la droite sur la scène revient d’une image sans ouvrir la vue agrandie` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `un clic sur la scène ouvre la fenêtre image, Échap la ferme, le focus revient à la scène` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `image du bloc :::mj : le MJ lit « 1 / 4 » avec « MJ seul » sur la vignette 2, le joueur « 1 / 3 » sans pastille` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `requête d’une image en échec : « Image indisponible. » avec « 2 / 3 », clic sans effet, suivante → « 3 / 3 »` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `une seule image lisible : la scène seule, sans flèches, compte ni bande` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `la seule image est réservée au MJ : le joueur lit le cadre, aucune visionneuse` | affichage | — | gardé |
| `src/e2e/pellicule-lecture.test.ts` | `images hors pellicule : deux images sans bloc, toutes deux visibles l’une sous l’autre` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-9 lecture : quatre portraits lus par Léa à 1280, 834 et 390 px — une image, « 1 / 4 », quatre vignettes, vignette 3, flèche suivante` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-9 lecture : une section sans le bloc montre ses deux images l’une sous l’autre, sans visionneuse` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-1 clavier : → , Fin, Début sur l’image ; la phrase « Image 2 sur 4 : … » est annoncée` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-1 : une seule image lisible — l’image seule, sans flèches, sans compte ; deux pellicules d’une section sont indépendantes` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-1 contenu extrême : 40 images — « 12 / 40 » sur la douzième, la page ne défile pas de côté` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-1 MJ seul : Antor lit « 1 / 4 » et « MJ seul » sur la vignette 2 ; Léa lit « 1 / 3 » et nulle part « MJ seul »` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-1 gestes : un glissement vers la gauche passe à l’image suivante sans ouvrir la fenêtre ; un clic ouvre l’image titrée, Échap rend le focus` | affichage | — | gardé |
| `src/e2e/pellicule-ensemble-besoin.test.ts` | `E-pellicule-2 éditeur : trois images cochées dans l’ordre 3, 1, 2 — « Insérer » inactif à une coche, le texte porte le bloc dans cet ordre` | affichage | — | gardé |

**Fichiers de l’epic `kanevas-battlemap`** (bibliothèque d’assets et direction artistique, E-25 et E-26, ajoutés après l’inventaire) : 73 tests (puis 15 de l’éditeur et de la liste, E-28 et E-10, puis 15 de la génération, E-27, au même classement), classés `affichage` et gardés tels quels ; leurs effets (droits, comptes, empreinte, retrait) sont déjà prouvés par les tests de routes et de services du module `battlemap`, non reclassés ici.
| `src/e2e/sons-bibliotheque-barre-ensemble.test.ts` | `E-34 : la barre du lecteur tient le pied de la fenêtre, avec et sans arbre, et suit jusqu’à la Sonothèque` | affichage | — | gardé |
