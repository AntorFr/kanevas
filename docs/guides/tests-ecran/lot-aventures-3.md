# Lot 6 — adventures, follow-up, needs, reports, proposals and resumptions screens (part 3)

Continuation of [lot-aventures.md](lot-aventures.md): same form, same lot, the lines follow in file order.

| File | Test (`describe > test`) | Class | Door | Decision |
| --- | --- | --- | --- | --- |
| `src/e2e/verif-refonte-besoin.test.ts` | `critère : Antor coupe la lecture des joueurs sur « Apparence » : pastille « MJ seul », hachure ambre, toast ; durable ; Léa ne la voit plus` | les deux | `src/routes/fiches.test.ts` : `critère : Léa lit la fiche sans la section MJ seul, sans son titre ni son existence` | gardé — la pastille, la hachure, le toast et la page de Léa après rechargement sont l’attendu |
| `src/e2e/verif-refonte-besoin.test.ts` | `${nom} : le thème et la déconnexion ne sont que dans le menu de l’avatar` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `le thème se règle depuis le menu de l’avatar : Clair, Sombre, Système, et il est mémorisé` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `sans choix mémorisé, le thème suit le système` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `le menu de l’avatar : Échap le ferme et rend le focus au bouton ; « Se déconnecter » mène à la connexion` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `${nom} : le cadre d’univers (barre à icônes, item courant, barre haute, assistant)` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `${nom} au téléphone : la barre est un tiroir sous « Menu » ; Échap le ferme et rend le focus` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `au téléphone, le tiroir se ferme au toucher du voile et à l’ouverture d’une entrée` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : Antor en mode Joueur voit le bandeau et ni pastille, ni hachure, ni menu « ⋯ », ni « Vérité »` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : Léa, Joueuse, voit « Apparence » seule, sans pastille, filet, menu ni bascule` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : « Modifier » et « ⋯ » se révèlent au survol et au focus ; toujours visibles sans survol` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : édition en place, compteur « n / 100 000 », Échap annule, Ctrl+Entrée enregistre avec un toast` | les deux | `src/routes/fiches.test.ts` : `plafond : PUT contenu de 100 000 caractères → 200, de 100 001 → 400, section et version inchangées` | gardé — le compteur, Échap, Ctrl+Entrée et le toast sont l’attendu |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : le 100 001e caractère : « Erreur : 100 000 caractères au plus. », Ctrl+Entrée ne part pas` | les deux | `src/routes/plafond-lot-aventures.test.ts` : `Section content ceiling > a PUT of 100 000 characters is kept whole and bumps the version; 100 001 is refused (400, fixed message), content and version unchanged` | gardé — le message et l’absence d’envoi sont l’attendu |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : menu « ⋯ » : Monter, Descendre, Retirer la section ; la première ne monte pas ; Échap ferme` | les deux | `src/services/services.test.ts` : `retirer / réordonner les sections renumérote de 1 à n` | gardé — l’ordre affiché et le menu sont l’attendu |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : retirer une section : boîte de dialogue, « Annuler » prend le focus, toast « retirée »` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-9 : un changement d’audience qui échoue : l’interrupteur revient, message en ligne, pas de toast` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `toast : part seul après 4 s, a un bouton « Fermer », ne prend pas le focus, trois au plus empilés` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 ${nom} · erreur : « ${message.source.replace(/\/g, '')} » et « Réessayer » qui relance` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 ${nom} · erreur de l’écran seul : le message, puis « Réessayer » rend le contenu` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 ${nom} · chargement : « ${message.source.replace(/\/g, '')} » en role=status` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 ${nom} · connexion perdue : le bandeau, la page déjà chargée reste, il part au retour` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 E-9 · connexion perdue : audience, ordre, retrait et ajout sont désactivés ; le thème reste réglable` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 · refus : une fiche ou un univers illisible répond « Page introuvable. » avec « Mes univers », sans le nom` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 E-1 · vide : Teo, compte neuf, voit les trois lignes et son identifiant` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 E-8 · vide : un type sans fiche dit « Aucune quête pour l’instant. » et propose « Nouvelle quête » au MJ ; au Joueur « à voir »` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `B-29 · contenu long : un nom d’univers de 80 caractères est tronqué par « … » avec infobulle, sans défilement horizontal` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte : les tokens du thème ${theme} ont les valeurs de docs/charte.md` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte, bureau : titre de fiche en Fraunces 40 px, texte à lire en Newsreader 18 px, interface en Inter 13 px` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte, téléphone (390 px) : titre de fiche 32 px, texte à lire 17 px` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte : le filet d’audience vert pour une section lue, le hachuré ambre pour MJ seul, aucune teinte seule (icône + mot)` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte : aucun hôte externe (polices, icônes) sur les écrans livrés` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte : l’anneau de focus (2 px, --focus) paraît au clavier sur les boutons et les liens de la barre` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `charte : les cibles font au moins 24 × 24 px au bureau et 36 px au téléphone sur les items de navigation` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-14 : l’enregistrement réussi est un toast « Enregistré. », pas un message en ligne` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-2 : créer un univers : aperçu du sceau dès le nom saisi, « … » pendant l’envoi, puis E-3 dans le cadre` | affichage | — | gardé |
| `src/e2e/verif-refonte-besoin.test.ts` | `E-4 : retirer le seul MJ : confirmation sur place, puis « Impossible : l’univers doit garder au moins un MJ. » et liste inchangée` | les deux | `src/services/services.test.ts` : `seul MJ : ni retiré ni rétrogradé, avec la raison ; avec deux MJ c’est permis` | gardé — la confirmation, la raison affichée et la liste inchangée sont l’attendu |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > Antor choisit « Les Landes noires » : la ligne Campagne le nomme sans recharger, l’aventure actuelle n’est pas choisissable` | les deux | `src/routes/compte-rendu-changer-aventure.test.ts` : `Change the adventure of a session report > the GM gets 200 and the sheet; only campagne_id moves, id, key, sections, relation and link stay` | allégé — l’écran garde la ligne mise à jour, l’absence de rechargement et l’aventure actuelle désactivée |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > la recherche n’envoie q qu’une fois saisie, et le dialogue ne liste que ce que le serveur rend` | affichage | — | gardé |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > plus de 100 aventures : 100 d’abord, « Charger la suite » ajoute le reste` | affichage | — | gardé |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > requête en échec : « L’action n’a pas abouti. Réessayez. », la ligne reste inchangée` | affichage | — | gardé |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > un MJ en mode joueur et un joueur ne voient pas le bouton` | affichage | — | gardé |
| `src/e2e/cr-changer-aventure-dialogue.test.ts` | `kanevas-cr-aventure-ecran-dialogue, E-9 Changer d’aventure > aventure supprimée : le bouton est sur « Aventure supprimée » et le choix rattache le compte rendu` | affichage | — | gardé |
| `src/e2e/cr-aventure-eneria.test.ts` | `kanevas-cr-aventure-import-eneria, P-10 le cas Éneria > un compte rendu rangé sous A par l’écran, un autre sous B par l’import : chaque page liste le sien, la campagne les deux` | les deux | `src/routes/import-cr-aventure-ecriture.test.ts` : `PUT : la clé d’un scénario déplace le compte rendu — mise_a_jour, lot mises_a_jour, sans avertissement, id et lien inchangés` | allégé — l’écran garde les pages listées et le nom du scénario ; l’état, le lot, l’id et le lien sont prouvés à la porte |
| `src/e2e/cr-aventure-eneria.test.ts` | `kanevas-cr-aventure-import-eneria, P-10 le cas Éneria > le compte rendu déplacé par l’import garde son lien et sa relation à l’écran` | affichage | — | gardé |
