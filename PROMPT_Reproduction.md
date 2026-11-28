# Prompt — Documentation de « Perform Employee Track »

> Copier tout ce qui se trouve entre « DÉBUT DU PROMPT » et « FIN DU PROMPT » et l'envoyer à un LLM.
> Prérequis : un accès au dataset Kaggle « IBM HR Analytics Attrition » et un projet Supabase (offre gratuite).

---

DÉBUT DU PROMPT

## Contexte

J'ai trouvé sur Kaggle le dataset **IBM HR Analytics Employee Attrition & Performance**
(https://www.kaggle.com/datasets/pavansubhasht/ibm-hr-analytics-attrition-dataset, fichier
`WA_Fn-UseC_-HR-Employee-Attrition.csv`). Il décrit 1 470 employés fictifs répartis dans 3 départements (Sales,
Research & Development, Human Resources), avec 35 colonnes : âge, département, poste, salaire, ancienneté, heures
supplémentaires, niveaux de satisfaction (échelles de 1 à 4), note de performance, et surtout `Attrition`
(« Yes » si l'employé a quitté l'entreprise, « No » s'il est encore là).

À partir de ces données, je veux construire une application web RH appelée **Perform Employee Track**, destinée aux
responsables RH. Je te décris mes idées ci-dessous. Ton rôle est de les transformer en une documentation complète
qui permettra ensuite à un développeur ou à un agent IA de coder l'application.

## Ce que je te demande

Rédige **6 fichiers** :

| Fichier | Langue | Contenu |
|---|---|---|
| `SPEC_Backend.md` | français | Construction du backend en étapes numérotées : données, base, import, endpoints, assistant, Docker |
| `SPEC_Frontend.md` | français | Construction du frontend en étapes numérotées. Chaque étape indique l'endpoint du backend utilisé et le comportement du backend à gérer |
| `AGENTS.md` | français | Point d'entrée des agents IA (lu automatiquement par Codex) : présentation, architecture, commandes, règles du projet, limites connues |
| `CLAUDE.md` | français | Quelques lignes qui importent `@AGENTS.md`, `@SPEC_Backend.md` et `@SPEC_Frontend.md` |
| `GEMINI.md` | français | Quelques lignes qui importent `@./AGENTS.md`, `@./SPEC_Backend.md` et `@./SPEC_Frontend.md` |
| `README.md` | anglais | Présentation, fonctionnalités, structure, prérequis, configuration Supabase, lancement local et Docker, prise en main |

Règles :
1. **Aucun code** dans ces fichiers : ni Python, ni TypeScript, ni CSS, ni SQL, ni pseudo-code. Décris tout en
   phrases, listes et tableaux. Sont autorisés : noms de fichiers, tables, colonnes, routes et variables
   d'environnement, exemples JSON de requêtes et réponses, commandes shell, valeurs (couleurs, seuils, délais) et
   textes de l'interface.
2. Sois assez précis pour que deux développeurs différents obtiennent la même application : structure des tables,
   contrat de chaque endpoint (corps, réponse, codes d'erreur et messages), contenu de chaque page de haut en bas,
   calcul de chaque indicateur et graphique, valeurs par défaut des formulaires, textes en anglais et en français.
3. N'ajoute pas de fonctionnalité que je n'ai pas demandée. Quand un détail manque, fais un choix simple et
   cohérent, puis signale-le dans une section « Choix faits par défaut » à la fin de ta réponse.
4. Livre les 6 fichiers l'un après l'autre, chacun précédé de son nom, en Markdown complet.

## Choix techniques

- **Backend** : Python, FastAPI, SQLAlchemy 2, pandas, kagglehub pour télécharger le dataset, httpx pour l'assistant.
- **Base de données** : **Supabase** (PostgreSQL). Le code doit prévoir la connexion à Supabase via une variable
  `DATABASE_URL` lue dans un fichier `.env` à la racine (jamais commité), avec le driver psycopg 3. La documentation
  doit expliquer pas à pas :
  - comment créer le projet Supabase ;
  - où trouver la chaîne de connexion : Connect → Direct → Session pooler → URI, compatible IPv4 ;
  - comment encoder les caractères spéciaux du mot de passe ;
  - comment vérifier les tables dans le Table Editor.
  Si `DATABASE_URL` est vide, l'application utilise un fichier SQLite local, en solution de repli pour le
  développement.
- **Frontend** : Next.js (App Router), React, TypeScript, Tailwind CSS. Aucune librairie de graphiques : des
  graphiques simples faits maison en HTML/CSS. Le navigateur n'appelle jamais le backend directement : une route
  proxy `/api/*` du frontend relaie les requêtes vers l'API, dont l'adresse est donnée par une variable `API_URL`.
- **Assistant IA local** : Ollama sur la machine de l'utilisateur, modèle `qwen3:1.7b`. Les réponses sont
  diffusées en flux (une ligne JSON par morceau).
- **Docker** : un `docker-compose.yml` avec deux services, backend (port 8000) et frontend (port 3000). L'assistant
  joint Ollama sur la machine hôte via `host.docker.internal`.

## Mes idées : les fonctionnalités

### 1. Les données
- Au premier démarrage, si la base est vide, l'API télécharge le dataset depuis Kaggle et l'importe
  automatiquement :
  - une table `employees` avec toutes les colonnes. `EmployeeNumber` sert d'identifiant et les noms de colonnes du
    dataset sont gardés tels quels ;
  - une table par département (`sales`, `RD`, `HR`) avec un sous-ensemble de colonnes utiles.
- Une commande permet de réimporter le dataset de force, sans toucher aux comptes RH.
- J'ajoute à chaque employé une **note d'évaluation** (0 à 10, vide au départ) et un **commentaire**. Si la base
  existe déjà sans ces colonnes, elles sont ajoutées au démarrage.
- Les comptes des responsables RH sont dans une table `users_rh` (email et mot de passe).
- Dans Supabase, je dois retrouver :
  - 1 470 lignes dans `employees` ;
  - 446, 961 et 63 lignes dans les tables de département ;
  - une table `users_rh` vide au départ.

### 2. Compte et connexion
- Un écran avec deux onglets, « Log in » et « Sign up » : on crée un compte avec un email et un mot de passe, puis
  on se connecte.
- Messages d'erreur clairs : champs vides, email déjà utilisé, identifiants incorrects.
- La session dure le temps de l'onglet. Une déconnexion est possible depuis le menu de l'utilisateur.
- Version simple : pas de jeton ni de mot de passe chiffré. C'est une limite connue, à signaler.

### 3. Une vraie application, pas un simple tableau de bord
- Une **barre latérale** organisée en sections :
  - Vue d'ensemble : Tableau de bord ;
  - Départements : Sales, R&D, HR ;
  - Personnel : Annuaire, Ajouter un employé ;
  - Aide, placée en bas.
  Sur mobile, elle devient un tiroir qui s'ouvre avec un bouton menu.
- Un **en-tête** contenant :
  - le titre de la page ;
  - une recherche rapide (taper un ID d'employé puis Entrée ouvre sa fiche) ;
  - le choix de la langue ;
  - un menu utilisateur avec les initiales en avatar.
- Interface **bilingue anglais / français**, choix mémorisé.
- **Mode clair et sombre** selon le système. Couleur d'accent violette.
- Un statut n'est jamais montré par la couleur seule : toujours une icône et un libellé.

### 4. Tableau de bord de l'entreprise
- Un message d'accueil avec le prénom de l'utilisateur et la date du jour.
- 4 indicateurs :
  - effectif total ;
  - taux d'attrition, avec un statut : Sain jusqu'à 10 %, À surveiller jusqu'à 15 %, Critique au-delà ;
  - satisfaction moyenne sur 4, avec un statut : Critique sous 2, À surveiller sous 3, Sain sinon ;
  - salaire mensuel moyen.
- Une carte par département (effectif, attrition, satisfaction) qui mène à la page du département.
- 4 graphiques :
  - note de performance moyenne par département ;
  - répartition de l'équilibre vie pro/perso par département (niveaux 1 à 4) ;
  - attrition par tranche d'âge (18–25, 26–35, 36–45, 46–55, 56+) ;
  - attrition selon les heures supplémentaires.
- Chaque graphique affiche les valeurs au survol et propose une bascule « Graphique / Tableau ».
- Une liste « Employés à surveiller » : employés encore présents avec une satisfaction de 1 ou 2 et un équilibre vie
  pro/perso de 1.

### 5. Pages par département (Sales, R&D, HR)
- Les 4 indicateurs du département.
- Un graphique du taux d'attrition par poste.
- Un graphique de la répartition de la satisfaction par poste.
- Le tableau des employés du département : recherche, tri par colonne, pagination et export CSV lisible dans Excel.

### 6. Annuaire des employés
- Tous les employés dans un tableau avec recherche, tri et pagination.
- Filtres par département et par statut (actif / parti).
- Export CSV des lignes affichées.
- Un clic sur un ID ouvre la fiche.

### 7. Fiche employé
- Les informations clés : département, poste, salaire, ancienneté, âge, niveaux de satisfaction, performance,
  statut actif ou parti, note d'évaluation et commentaire.
- Un formulaire pour donner une note de 0 à 10 (curseur, pas de 0,1) et écrire un commentaire, avec confirmation
  après enregistrement.
- Un message clair si l'ID n'existe pas.

### 8. Ajouter un employé
- Un formulaire en 5 sections :
  1. identification et informations personnelles ;
  2. poste et département ;
  3. rémunération ;
  4. parcours et ancienneté ;
  5. satisfaction et performance, avec des curseurs de 1 à 4.
- Des valeurs par défaut pré-remplies.
- L'ID est généré automatiquement (ID maximal + 1), sauf si l'on choisit d'en saisir un, qui ne doit pas déjà
  exister.
- La liste des postes dépend du département choisi, selon les postes présents dans le dataset.
- Après l'enregistrement : une confirmation avec l'ID attribué, un lien vers la fiche, et la liste des employés
  ajoutés pendant la session.

### 9. Aide
- Une courte explication de l'application.
- Un contact unique pour le support : **admin@performemployeetrack.com**, cliquable pour ouvrir la messagerie.

### 10. Assistant d'aide IA
- Un bouton flottant en bas à droite, sur toutes les pages, ouvre un panneau de discussion.
- On y pose une question en langage courant, par exemple « Comment exporter un département vers Excel ? ».
  L'assistant répond en étapes numérotées, dans la langue de l'interface, en citant les noms exacts des boutons et
  des menus.
- L'assistant connaît la page sur laquelle se trouve l'utilisateur.
- Il s'appuie uniquement sur un guide d'utilisation de l'application rédigé dans son prompt système. Ce guide doit
  être écrit dans la spec et tenu à jour quand l'interface change.
- Il n'a **aucun accès aux données des employés**, et refuse poliment les questions hors sujet.
- Fonctionnement du panneau :
  - 4 questions suggérées au départ ;
  - réponse affichée au fur et à mesure, avec un compteur de secondes pendant l'attente (20 à 60 s sur un
    processeur) ;
  - un bouton pour arrêter la réponse et un autre pour recommencer la conversation ;
  - un message explicite si Ollama n'est pas lancé ou si le modèle n'est pas installé, avec la commande
    `ollama pull qwen3:1.7b`.
- Si le modèle « réfléchit » avant de répondre, ce raisonnement est séparé de la réponse et affiché dans un bloc
  repliable.

## Règles pour les agents (à mettre dans AGENTS.md)
- Ne jamais commiter ni pousser sans demande explicite.
- Ne jamais commiter `.env` ni la base SQLite locale.
- Garder les noms de colonnes du dataset de bout en bout : base, API, types du frontend.
- Toute modification de l'API se répercute dans le frontend et dans les SPEC.
- Toute modification de l'interface se répercute dans le guide de l'assistant.
- Chaque texte affiché existe en anglais et en français.
- Pas de tests automatisés : vérifier avec le build et le lint du frontend, un appel à l'API (1 470 employés) et un
  parcours manuel.
- Limites connues à documenter :
  - mots de passe en clair et API non protégée ;
  - les employés ajoutés n'apparaissent pas dans les tables par département ;
  - l'assistant est lent sur un processeur.

FIN DU PROMPT
