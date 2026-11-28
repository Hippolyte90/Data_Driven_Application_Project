# SPEC — Frontend (Next.js)

Ce document décrit **ce qu'est le frontend** et **comment le construire étape par étape**. Le frontend n'a ni base de
données ni logique métier propre : tout vient du backend FastAPI décrit dans [SPEC_Backend.md](SPEC_Backend.md).
Chaque étape ci-dessous indique quel endpoint du backend elle utilise et quel comportement du backend elle doit gérer.

---

## 1. Objectif

Une application web pour les **responsables RH**, qui permet de :

- s'inscrire / se connecter ;
- consulter les indicateurs de l'entreprise (effectif, attrition, satisfaction, salaire) et des graphiques ;
- explorer chaque département (Sales, R&D, Human Resources) ;
- parcourir, filtrer et exporter l'annuaire des employés ;
- ouvrir le profil d'un employé, lui donner une évaluation (0–10) et un commentaire ;
- ajouter un nouvel employé ;
- demander à un **assistant d'aide** local comment utiliser l'application.

Interface en **anglais et en français**, mode clair et sombre (selon le système), utilisable sur mobile.

## 2. Stack technique

| Besoin | Choix |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), `output: "standalone"` |
| UI | React 19, TypeScript (strict) |
| Styles | Tailwind CSS v4 (loader `@tailwindcss/turbopack`), variables CSS comme design tokens |
| Graphiques | Composants HTML/CSS faits maison (aucune librairie de graphiques) |
| État | état React + `useSyncExternalStore` (session et langue) ; pas de store global ni de librairie de fetch |
| Lint | ESLint 9 + `eslint-config-next` |

## 3. Arborescence

```
frontend/
├── app/
│   ├── layout.tsx                 # <html>, providers (AuthProvider, I18nProvider)
│   ├── page.tsx                   # redirige vers /dashboard
│   ├── globals.css                # design tokens + .btn / .input / .field-label
│   ├── icon.svg
│   ├── login/page.tsx             # inscription / connexion
│   ├── api/[...path]/route.ts     # proxy /api/* → FastAPI
│   └── (app)/                     # zone authentifiée (coque commune)
│       ├── layout.tsx             # barre latérale, en-tête, recherche rapide, menu utilisateur, <Assistant/>
│       ├── dashboard/page.tsx     # vue d'ensemble de l'entreprise
│       ├── dashboard/{sales,rd,hr}/page.tsx   # → <DepartmentDashboard dept=…/>
│       ├── employees/page.tsx     # annuaire
│       ├── employees/[id]/page.tsx# profil + formulaire d'évaluation
│       ├── employees/new/page.tsx # ajout d'un employé
│       └── help/page.tsx
├── components/
│   ├── Assistant.tsx              # panneau de l'assistant d'aide
│   ├── DataTable.tsx              # filtre, tri, pagination, export CSV
│   ├── DepartmentDashboard.tsx
│   ├── StatTile.tsx               # tuile d'indicateur + seuils de statut
│   ├── States.tsx                 # Loading, ErrorBox, PageTitle
│   ├── Icon.tsx, Logo.tsx, LanguageToggle.tsx
│   └── charts/                    # ChartCard, ColumnChart, BarList, StackedBars, Tooltip
├── lib/
│   ├── api.ts                     # client API typé
│   ├── types.ts                   # Employee, DeptEmployee, types des stats, parseNumber
│   ├── auth.tsx                   # session (sessionStorage)
│   ├── i18n.tsx                   # dictionnaires EN/FR, langue (localStorage), fmt
│   ├── useFetch.ts                # petit hook de chargement (data / error / loading / reload)
│   └── aggregate.ts               # agrégations côté client pour les graphiques
├── public/team/*.jpg              # photos de l'équipe (page Help)
├── next.config.ts, tsconfig.json, eslint.config.mjs, package.json
└── Dockerfile, .dockerignore
```

---

## 4. Étapes de construction

### Étape 1 — Mise en place du projet

1. Créer une application Next.js (App Router, TypeScript, Tailwind v4, ESLint) dans `frontend/`.
2. `next.config.ts` : `output: "standalone"` (pour Docker) et une règle Turbopack qui applique `@tailwindcss/turbopack` aux `*.css`.
3. Alias de chemin `@/*` → `frontend/*`.

### Étape 2 — Proxy vers le backend (`app/api/[...path]/route.ts`)

Le navigateur n'appelle jamais FastAPI directement. Chaque requête part vers **`/api/<chemin>`** et ce route handler
la transfère vers **`${API_URL}/<chemin>`** (paramètres de requête inclus).

- `API_URL` est lu **au moment de la requête** (défaut `http://localhost:8000` ; `http://backend:8000` dans Docker) :
  un même build fonctionne partout et il n'y a pas de CORS à configurer côté backend.
- Transmettre la méthode, le `content-type` et le corps (hors GET).
- **Transmettre le corps de la réponse en flux** (`new Response(res.body, …)`) avec `cache-control: no-store` et
  `x-accel-buffering: no` : indispensable pour le flux NDJSON de l'assistant. Passer `req.signal` pour qu'une
  interruption côté client annule la requête au backend.
- Backend arrêté → `502 {"detail": "Backend unreachable at <API_URL>. Is the FastAPI server running?"}`.

### Étape 3 — Types et client API (`lib/types.ts`, `lib/api.ts`)

Les types reflètent exactement les modèles du backend, avec les noms du dataset en **PascalCase** :

- `Employee` : toutes les colonnes de la table `employees` (`Attrition: "Yes" | "No"`, `evaluation_note: number | null`,
  `comment: string | null`…).
- `DeptEmployee` : le sous-ensemble renvoyé par `/sales`, `/rd`, `/hr` (sans `Department`, sans détails de salaire, sans évaluation).
- `GlobalStats {total, attrition, satisfaction}` et `DeptStats {total_employees, attrition_rate, average_job_satisfaction}` :
  le backend renvoie du **texte** comme `"16.12%"` et `"2.73/4"` → `parseNumber()` utilise `parseFloat`.

`request<T>(path)` appelle `/api${path}` avec `cache: "no-store"` et, si la réponse n'est pas 2xx, lève
`ApiError(status, detail)` avec le message `{"detail"}` du backend (échec réseau → statut 0).

| `api.*` | Appel au backend |
|---|---|
| `register(email, password)` | `POST /register` |
| `login(email, password)` | `POST /login` → `{status: "success" \| "error", message?}` |
| `employees()` | `GET /employee` |
| `employee(id)` | `GET /employee/{id}` |
| `deptStats(dept)` | `GET /{dept}/{dept}_stats` (`dept` = `sales` \| `rd` \| `hr`) |
| `deptEmployees(dept)` | `GET /{dept}` |
| `updateEvaluation(id, note)` | `POST /update_evaluation_note` |
| `updateComment(id, comment)` | `POST /update_comment` |
| `addEmployee(payload)` | `POST /add_employee` |

`/stats` et `/update_score` existent dans le backend mais les écrans n'en ont pas besoin (la vue d'ensemble calcule
ses chiffres à partir de `/employee`).

`lib/useFetch.ts` : `useFetch(fetcher, deps)` → `{data, error, loading, reload}` ; ignore les réponses périmées quand les dépendances changent.

### Étape 4 — Design system (`app/globals.css`)

- Tokens sous forme de variables CSS, redéfinis sous `prefers-color-scheme: dark`, exposés à Tailwind avec `@theme inline` :
  `page`, `surface`, `surface-2`, `ink`, `muted`, `line`, `grid`, `axis`, `accent` (`#461ced` en clair / `#8b7cf6` en sombre),
  `accent-ink`, `accent-soft`, couleurs de statut `good` / `warning` / `critical` (+ variantes `-ink` pour le texte),
  et une gamme ordinale bleue en 4 niveaux `--ord-1…4` pour les échelles 1–4.
- Classes utilitaires : `.btn`, `.btn-primary`, `.btn-ghost`, `.input`, `.field-label`, `.tabular` (chiffres tabulaires).
- Un statut n'est jamais indiqué par la couleur seule : toujours une icône + un libellé (Healthy / Watch / Critical).

### Étape 5 — Internationalisation (`lib/i18n.tsx`)

- Deux dictionnaires `en` et `fr` avec les mêmes clés (le type `MessageKey` = clés de `en`, donc une clé française
  manquante provoque une erreur de typage).
- Langue stockée dans `localStorage` (`pet-lang`), lue avec `useSyncExternalStore` (le rendu serveur est toujours en anglais).
- `useI18n()` → `{lang, setLang, t(key), fmt(number)}` ; `fmt` utilise le format numérique de la langue.
- `LanguageToggle` (EN / FR) dans l'en-tête.
- La langue est aussi envoyée à l'assistant (`lang`), qui répond dans cette langue.

### Étape 6 — Session (`lib/auth.tsx`) et page de connexion (`app/login/page.tsx`)

Comportement du backend à gérer : `/login` renvoie **HTTP 200 en cas de succès comme d'échec** et **aucun jeton**.

- `AuthProvider` garde l'email connecté dans `sessionStorage` (`pet-user`) via `useSyncExternalStore` ;
  `useAuth()` → `{user, ready, signIn, signOut}`. Fermer l'onglet met fin à la session.
- Page de connexion : deux onglets, **Log in** / **Sign up** (email + mot de passe).
  - Sign up → `api.register` ; une erreur 400 affiche `Email already registered.` ; en cas de succès, bascule sur l'onglet Log in.
  - Log in → `api.login` ; `status === "error"` affiche le `message` du backend ; `"success"` → `signIn(email)` puis `/dashboard`.
- Il s'agit seulement d'une protection de l'interface : l'API elle-même n'est pas protégée (voir les limites du backend).

### Étape 7 — Coque de l'application (`app/(app)/layout.tsx`)

- Redirige vers `/login` en l'absence de session (`ready && !user`).
- **Barre latérale** (fixe sur ordinateur, tiroir avec voile sur mobile, se ferme au clic sur un lien) :
  Overview → Dashboard ; Departments → Sales, Research & Development, Human Resources ;
  People → Employees, Add employee ; Help en bas. Le lien actif porte `aria-current="page"`.
- **En-tête** : section + titre de page déduits de la route ; **recherche rapide** (champ numérique : un ID + Entrée →
  `/employees/{id}`) ; bascule de langue ; **menu utilisateur** (avatar avec initiales, email, langue sur mobile, Log out).
- Affiche `<Assistant />` sur toutes les pages authentifiées.

### Étape 8 — Composants réutilisables

- `StatTile` — libellé, valeur, indication, badge de statut optionnel. Seuils (identiques dans toute l'application) :
  - attrition : ≤ 10 % Healthy, ≤ 15 % Watch, > 15 % Critical (`attritionStatus`) ;
  - satisfaction (1–4) : < 2 Critical, < 3 Watch, sinon Healthy (`satisfactionStatus`).
- `DataTable<Row>` — colonnes avec `render` optionnel ; filtre texte, tri au clic sur l'en-tête (croissant/décroissant),
  pagination par 20 lignes, **Export CSV** des lignes filtrées (UTF-8 avec BOM pour qu'Excel affiche bien les accents),
  `AttritionBadge` (Active / Left), les ID mènent au profil.
- `States` — `Loading`, `ErrorBox` (avec Retry → `reload`), `PageTitle`.
- Graphiques (`components/charts/`), tous accessibles (marques focalisables, info-bulle au survol / au focus) :
  `ChartCard` (titre, sous-titre, bascule **Chart / Table**, légende), `ColumnChart` (barres verticales),
  `BarList` (barres horizontales), `StackedBars` (barres empilées à 100 % pour les niveaux 1–4, avec la gamme ordinale).
- `lib/aggregate.ts` — agrégations côté client : `distribution` (nombre par niveau 1–4 et par groupe),
  `meanBy`, `attritionBy(rows, groupOf, order)`, `AGE_GROUPS` / `ageGroup` (18–25, 26–35, 36–45, 46–55, 56+),
  `attritionByRole`.

### Étape 9 — Tableau de bord / vue d'ensemble (`/dashboard`)

Données : **`GET /employee`** (les 1 470 lignes), agrégées dans le navigateur.

1. Message d'accueil avec le prénom (tiré de l'email) et la date du jour ; boutons Employees / Add employee.
2. 4 `StatTile` : effectif total, taux d'attrition (+ statut), satisfaction moyenne /4 (+ statut), salaire mensuel moyen.
3. « Departments at a glance » : une carte par département (effectif, attrition, satisfaction avec statuts),
   qui mène à la page du département.
4. Graphiques : **PerformanceRating** moyen par département (`ColumnChart`) ; répartition du **WorkLifeBalance** par
   département (`StackedBars`, niveaux 1 Bad … 4 Best) ; attrition par tranche d'âge (`ColumnChart`) ; attrition selon
   les **OverTime** (`BarList`).
5. « Employees to watch » : employés actifs (`Attrition === "No"`) avec `JobSatisfaction ≤ 2` et
   `WorkLifeBalance === 1` (8 premiers affichés, total dans le titre), les ID mènent au profil.

### Étape 10 — Pages département (`/dashboard/sales`, `/dashboard/rd`, `/dashboard/hr`)

Un seul composant `DepartmentDashboard dept="sales" | "rd" | "hr"`.

Données : **`GET /{dept}/{dept}_stats`** + **`GET /{dept}`** en parallèle. Les lignes sont des `DeptEmployee` (colonnes du sous-ensemble).

- 4 tuiles : effectif, salaire mensuel moyen, taux d'attrition (+ statut), satisfaction (+ statut).
- Graphiques : taux d'attrition par **JobRole** ; répartition de la **JobSatisfaction** par poste (`StackedBars`, 1 Low … 4 Very high).
- `DataTable` du département avec export CSV.
- Particularité du backend : les employés ajoutés avec `/add_employee` ne sont pas dans les tables par département, ils n'apparaissent donc pas ici.

### Étape 11 — Annuaire des employés (`/employees`)

Données : **`GET /employee`**.

- Boutons de filtre par département (All / Sales / R&D / HR, sur `Department`) et liste de statut (All / Active / Left, sur `Attrition`).
- `DataTable` avec recherche, tri, pagination et **Export CSV** des lignes affichées.

### Étape 12 — Profil d'un employé (`/employees/[id]`)

Données : **`GET /employee/{id}`** ; une 404 affiche « No employee found ».

- En-tête avec ID, département, poste, badge de statut ; détails (salaire, ancienneté, âge, scores de satisfaction,
  note de performance, évaluation et commentaire actuels).
- `EvaluationForm` (avec l'id de l'employé comme `key`, pour se réinitialiser quand l'id change) : curseur de 0 à 10,
  pas de 0,1, et zone de commentaire ; **Save changes** appelle `POST /update_evaluation_note` (arrondi à 1 décimale)
  puis `POST /update_comment`, affiche une confirmation et recharge le profil.

### Étape 13 — Ajout d'un employé (`/employees/new`)

Données : **`POST /add_employee`**. Les clés envoyées sont exactement les noms de colonnes de `Employee` côté backend.

- Formulaire en 5 sections : 1. Identification et informations personnelles (case **Auto-generate ID**, cochée par
  défaut ; décochée, un champ ID numérique apparaît), 2. Poste et département (la liste des JobRole dépend du
  département : `ROLES_BY_DEPT`), 3. Rémunération, 4. Historique et ancienneté, 5. Satisfaction et performance (curseurs 1–4).
- Valeurs pré-remplies (Age 30, Sales / Sales Executive, salaire 3000, notes à 3, `Attrition "No"`, …).
- L'envoi transmet `{...form, auto_id, id: auto_id ? 0 : id}`. Les erreurs du backend sont affichées telles quelles
  (`ID <n> already exists…`, `Invalid ID format.`). En cas de succès : confirmation avec l'**id** attribué et un lien
  **View profile** ; les employés ajoutés pendant la session sont listés sous le formulaire.

### Étape 14 — Page d'aide (`/help`)

Équipe du projet (photos depuis `public/team/`, rôles, liens LinkedIn) et informations de support technique.

### Étape 15 — Assistant d'aide (`components/Assistant.tsx`)

Backend : **`GET /assistant/status`** et **`POST /assistant/chat`** (flux NDJSON, voir SPEC_Backend étape 7).

- Bouton flottant (en bas à droite) qui ouvre un panneau de dialogue (`role="dialog"`), avec un en-tête : titre, Réinitialiser et Fermer.
- À l'ouverture : appelle `/api/assistant/status` ; si `available` est faux, affiche une alerte :
  `ollama_unreachable` → démarrer Ollama ; `model_missing` → `ollama pull <modèle>`.
- Conversation vide : une bulle d'introduction et 4 questions suggérées (pastilles).
- Envoi : poste `{messages, page: pathname, lang}` (échanges précédents sans les bulles d'erreur + la nouvelle question),
  lit le corps avec `getReader()` + `TextDecoder`, découpe sur `\n` et analyse chaque ligne JSON :
  `thinking` → bloc « raisonnement » repliable (`<details>`) ; `answer` → ajouté à la bulle ; `error` → bulle d'erreur ;
  `done` → fin. Un compteur affiche les secondes écoulées en attendant le premier morceau de réponse
  (20 à 60 s environ sur CPU).
- Le bouton **Stop** interrompt la requête (`AbortController`) ; Entrée envoie, Maj+Entrée ajoute un retour à la ligne.
- Les réponses sont affichées avec un petit moteur Markdown sûr (gras, code en ligne, listes numérotées ou à puces,
  paragraphes), sans `dangerouslySetInnerHTML`.
- La route courante est envoyée dans `page` pour que l'assistant puisse dire « sur cette page… » : garder `PAGE_NAMES`
  et `APP_GUIDE` du backend à jour quand les routes ou les libellés changent.

### Étape 16 — Conteneur (`frontend/Dockerfile`)

Trois étapes sur `node:22-alpine` : `deps` (`npm ci`) → `build` (`npm run build`) → `run` (copie de `.next/standalone`,
`.next/static`, `public` ; `node server.js` sur le port 3000). Dans `docker-compose.yml`, le service `frontend` définit
`API_URL=http://backend:8000` et dépend de `backend`.

---

## 5. Lancer et vérifier

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000 (attend l'API sur http://localhost:8000)
npm run build      # vérification des types + build de production
npm run lint
```
Autre API : `API_URL=http://localhost:8001 npm run dev` (PowerShell : `$env:API_URL="…"; npm run dev`).

Vérifications manuelles :
1. Inscription, connexion → redirection vers le tableau de bord avec 1 470 employés.
2. Bascule FR/EN : tous les libellés changent, le choix est conservé après rechargement.
3. Page département → tuiles, deux graphiques, tableau ; la bascule Chart/Table fonctionne ; le CSV s'ouvre dans Excel avec les accents.
4. Recherche rapide `1` + Entrée → profil ; enregistrer une évaluation → valeur à jour après rechargement.
5. Ajouter un employé avec ID automatique → confirmation avec le nouvel ID → le profil s'ouvre.
6. Assistant : demander « Comment exporter un département vers Excel ? » → étapes numérotées en flux, dans la langue courante.

## 6. Conventions

- Tous les appels au backend passent par `lib/api.ts` → `/api/...` → proxy. Ne jamais écrire l'URL du backend en dur dans un composant.
- Garder les noms de champs du backend (PascalCase) dans les types et les payloads ; pas de couche de renommage.
- Chaque texte visible passe par `t()` avec une entrée `en` et une entrée `fr`.
- Couleurs uniquement via les tokens ; statut = couleur + icône + libellé ; les graphiques proposent toujours la vue tableau.
- Composants client (`"use client"`) pour tout ce qui lit la session, la langue ou des données.
