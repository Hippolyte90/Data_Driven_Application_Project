# SPEC — Backend (FastAPI)

Ce document décrit **ce qu'est le backend** et **comment le construire étape par étape**, d'un dossier vide jusqu'à
l'API en marche. Sa seule lecture doit suffire pour comprendre les données, les endpoints et les règles sur
lesquelles s'appuie le frontend (voir [SPEC_Frontend.md](SPEC_Frontend.md)).

---

## 1. Objectif

Perform Employee Track est une application RH. Le backend :

- stocke les employés d'une entreprise (le jeu de données public **IBM HR Analytics Attrition** : 1 470 employés, 3 départements) ;
- authentifie les responsables RH (inscription / connexion) ;
- fournit les employés, les sous-ensembles par département et des statistiques simples ;
- permet aux responsables RH d'évaluer un employé (note d'évaluation /10, commentaire) et d'ajouter des employés ;
- expose un **assistant d'aide local** (Ollama + Qwen3) qui explique comment utiliser l'application.

Il n'a pas d'interface propre : le frontend Next.js est son seul client (en plus de Swagger UI sur `/docs`).

## 2. Stack technique

| Besoin | Choix |
|---|---|
| Langage | Python 3.10+ (image Docker : 3.12-slim) |
| Framework web | FastAPI, servi par Uvicorn |
| ORM | SQLAlchemy 2.x |
| Base de données | PostgreSQL sur **Supabase** (session pooler), ou un fichier **SQLite** local si aucune URL n'est définie |
| Driver PostgreSQL | `psycopg[binary]` (psycopg 3) |
| Configuration | `python-dotenv` (`.env` à la racine du projet) |
| Téléchargement du dataset | `kagglehub` + `pandas` |
| Assistant | `httpx` (client asynchrone en streaming) → API HTTP d'Ollama |

`requirements.txt` : `fastapi`, `uvicorn`, `sqlalchemy`, `psycopg[binary]`, `python-dotenv`, `httpx`, `pandas`, `kagglehub`.

## 3. Arborescence

```
app/
└── fastapi_app.py        # application FastAPI : séquence de démarrage + tous les endpoints
src/
├── __init__.py
└── backend/
    ├── __init__.py       # importe database, models, crud, data_setup, assistant
    ├── database.py       # engine, SessionLocal, Base (DATABASE_URL ou SQLite)
    ├── models.py         # tables SQLAlchemy
    ├── crud.py           # requêtes en base
    ├── data_setup.py     # import Kaggle (seed_if_empty / --force)
    ├── migrate_db.py     # ajoute les colonnes manquantes à une base existante
    └── assistant.py      # assistant d'aide (Ollama), streaming NDJSON
data/                     # fichier SQLite (créé automatiquement, non versionné)
.env.example              # DATABASE_URL, OLLAMA_URL, OLLAMA_MODEL
requirements.txt
Dockerfile.backend
docker-compose.yml        # backend + frontend
```

L'API se lance **depuis la racine du projet** : `uvicorn app.fastapi_app:app` (les imports passent par le paquet `src.backend`).

---

## 4. Étapes de construction

### Étape 1 — Connexion à la base (`src/backend/database.py`)

1. Charger `.env` depuis la racine du projet avec `python-dotenv`.
2. Lire `DATABASE_URL`.
   - **Vide** → SQLite dans `data/hr_database.db` (créer le dossier `data/`), avec `connect_args={"check_same_thread": False}`.
   - **Renseignée** → normaliser le préfixe pour que SQLAlchemy utilise psycopg 3 :
     `postgres://`, `postgresql://` ou `postgresql+psycopg2://` → `postgresql+psycopg://`.
     Créer l'engine avec `pool_pre_ping=True` (le pooler Supabase ferme les connexions inactives).
3. Exporter `engine`, `SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)` et `Base = declarative_base()`.

URL Supabase à utiliser : **Connect → Direct → Session pooler → URI** (compatible IPv4). Les caractères spéciaux du
mot de passe doivent être encodés pour une URL.

### Étape 2 — Modèle de données (`src/backend/models.py`)

Cinq tables. Les noms de colonnes reprennent ceux du dataset en **PascalCase**, car le frontend les lit tels quels.

**`employees`** — une ligne par employé (toutes les colonnes du dataset + 3 colonnes RH)

| Colonne | Type | Remarques |
|---|---|---|
| `id` | int, clé primaire | `EmployeeNumber` du dataset |
| `Age`, `DailyRate`, `DistanceFromHome`, `HourlyRate`, `MonthlyIncome`, `MonthlyRate`, `NumCompaniesWorked`, `PercentSalaryHike`, `StandardHours`, `TotalWorkingYears`, `TrainingTimesLastYear`, `YearsAtCompany`, `YearsInCurrentRole`, `YearsSinceLastPromotion`, `YearsWithCurrManager` | int | |
| `Education` | int | 1 Below college … 5 Doctor |
| `JobLevel`, `StockOptionLevel` | int | |
| `EnvironmentSatisfaction`, `JobInvolvement`, `JobSatisfaction`, `RelationshipSatisfaction`, `WorkLifeBalance`, `PerformanceRating` | int | échelle 1–4, 4 = meilleur |
| `Attrition` | str | `"Yes"` (a quitté l'entreprise) / `"No"` (actif) |
| `BusinessTravel`, `Department`, `EducationField`, `Gender`, `JobRole`, `MaritalStatus`, `OverTime` | str | `Department` ∈ `Sales`, `Research & Development`, `Human Resources` ; `OverTime` ∈ `Yes`/`No` |
| `score` | float | ancien score général, 0.0 par défaut |
| `evaluation_note` | float, nullable | évaluation RH de 0 à 10 |
| `comment` | str, nullable | commentaire RH |

**`sales`**, **`RD`**, **`HR`** — sous-ensembles par département (mêmes colonnes dans les trois tables) :
`id, Age, Attrition, Education, JobRole, MonthlyIncome, EnvironmentSatisfaction, JobInvolvement,
RelationshipSatisfaction, PerformanceRating, JobSatisfaction, WorkLifeBalance`.

**`users_rh`** — comptes RH : `email` (clé primaire), `password`.
> ⚠️ Les mots de passe sont stockés **en clair** (limite connue, voir §7).

### Étape 3 — Requêtes (`src/backend/crud.py`)

| Fonction | Rôle |
|---|---|
| `get_employee_data(db)` | toutes les lignes de `employees` |
| `get_employee(db, emp_id)` | un employé ou `None` |
| `get_max_id(db)` | `id` le plus élevé (0 si vide), utilisé pour les ID automatiques |
| `create_rh_user(db, email, password)` / `get_rh_user(db, email)` | comptes RH |
| `get_data_sales_department` / `get_data_rd_department` / `get_data_hr_department` | lignes de `sales` / `RD` / `HR` |
| `update_employee_score`, `update_employee_evaluation_note`, `update_employee_comment` | modifient un champ puis commit |

### Étape 4 — Import du dataset (`src/backend/data_setup.py`)

`setup_db(engine)` :
1. Télécharger `pavansubhasht/ibm-hr-analytics-attrition-dataset` avec `kagglehub`, lire `WA_Fn-UseC_-HR-Employee-Attrition.csv`.
2. Ajouter `score = 0.0`, `evaluation_note = None`, `comment = ""` ; renommer `EmployeeNumber` → `id`.
3. `Base.metadata.create_all()` (conserve les clés primaires et les types des modèles).
4. Vider (`DELETE`) `employees`, `sales`, `RD`, `HR` — **jamais** `users_rh`.
5. Ajouter les lignes de `employees` (uniquement les colonnes définies dans le modèle), puis chaque table de
   département filtrée sur `Department` (`Sales` → `sales`, `Research & Development` → `RD`, `Human Resources` → `HR`).

`seed_if_empty(engine)` : lance `setup_db` seulement si `employees` est absente ou vide (les erreurs de téléchargement
sont affichées, l'API démarre quand même). En ligne de commande : `python -m src.backend.data_setup` (import si vide)
ou `--force` (vide et réimporte).

Volumes attendus : 1 470 employés — Sales 446, R&D 961, HR 63.

### Étape 5 — Migration (`src/backend/migrate_db.py`)

`migrate_database()` inspecte `employees` et exécute `ALTER TABLE employees ADD COLUMN …` pour
`evaluation_note REAL` et `comment TEXT` s'ils manquent (bases créées par une ancienne version).
Fonctionne avec SQLite et PostgreSQL.

### Étape 6 — API (`app/fastapi_app.py`)

**Séquence de démarrage** (au niveau du module, dans cet ordre) :
`Base.metadata.create_all(engine)` → `migrate_database()` → `data_setup.seed_if_empty(engine)` → `app = FastAPI(...)`.

Une dépendance `get_db()` fournit une `SessionLocal()` et la ferme ensuite.

Tous les corps de requête sont des objets JSON simples (`data: dict`), sans schéma Pydantic. Les erreurs utilisent
`HTTPException` → `{"detail": "<message>"}`, que le frontend affiche.

| Méthode | Chemin | Corps | Réponse | Erreurs |
|---|---|---|---|---|
| GET | `/` | — | message de bienvenue | |
| POST | `/register` | `{email, password}` | l'utilisateur créé | 400 `Email already registered.` |
| POST | `/login` | `{email, password}` | `{status: "success"}` ou `{status: "error", message}` (**HTTP 200 dans les deux cas**) | |
| GET | `/employee` | — | `Employee[]` (toutes les colonnes) | 404 si vide |
| GET | `/employee/{id}` | — | `Employee` | 404 `Employee not found` |
| GET | `/sales`, `/rd`, `/hr` | — | lignes du département (colonnes du sous-ensemble) | 404 si vide |
| GET | `/sales/sales_stats`, `/rd/rd_stats`, `/hr/hr_stats` | — | `{total_employees: int, attrition_rate: "20.63%", average_job_satisfaction: "2.73/4"}` | 404 |
| GET | `/stats` | — | `{total: int, attrition: "16.12%", satisfaction: "2.73/4"}` | 404 |
| POST | `/update_score` | `{id, score}` | employé mis à jour | (non utilisé par le frontend) |
| POST | `/update_evaluation_note` | `{id, evaluation_note}` (0–10) | employé mis à jour | 404 |
| POST | `/update_comment` | `{id, comment}` | employé mis à jour | 404 |
| POST | `/add_employee` | champs de l'employé + `auto_id: bool` (+ `id` si `auto_id` est faux) | `{status: "success", id, message, data}` | 400 `Invalid ID format.` / `ID <n> already exists…`, 500 erreur de base |
| GET | `/assistant/status` | — | `{available: bool, model: str, reason: null \| "model_missing" \| "ollama_unreachable"}` | |
| POST | `/assistant/chat` | `{messages: [{role, content}], page: str, lang: "en" \| "fr"}` | **flux NDJSON** (voir étape 7) | |

Points dont dépend le frontend :
- Les statistiques sont renvoyées sous forme de **texte formaté** (`"16.12%"`, `"2.73/4"`) ; le client en extrait le nombre.
- `/add_employee` : avec `auto_id`, le nouvel id vaut `max(id) + 1` ; `Attrition` absent → `"No"`, `score` absent →
  `0.0`. Les clés doivent correspondre aux colonnes de `Employee`. L'employé est inséré **uniquement** dans
  `employees` (pas dans `sales` / `RD` / `HR`).
- Swagger UI : `/docs`.

### Étape 7 — Assistant d'aide (`src/backend/assistant.py`)

Configuration : `OLLAMA_URL` (défaut `http://localhost:11434`), `OLLAMA_MODEL` (défaut `qwen3:1.7b`).

- **Connaissances** : un `APP_GUIDE` écrit en dur (description de chaque page, bouton et indicateur du frontend),
  intégré dans un `SYSTEM_PROMPT` avec les variables `{language}` et `{page}`. Règles : répondre uniquement à partir
  du guide, étapes courtes et numérotées, citer les libellés exacts de l'interface, **aucun accès aux données des
  employés**, refuser les questions hors sujet, ne jamais inventer de fonctionnalité. `PAGE_NAMES` associe une route
  du frontend (`/dashboard`, `/employees/new`…) à un nom de page lisible.
  > Quand une page ou une fonctionnalité change dans le frontend, mettre `APP_GUIDE` à jour.
- **Nettoyage des entrées** : `_clean_messages` ne garde que les rôles `user`/`assistant` (pas de prompt système
  injecté par le client), les 8 derniers messages, 2 000 caractères maximum chacun ; le dernier message doit venir de l'utilisateur.
- **`status()`** : `GET {OLLAMA_URL}/api/tags` (délai 3 s) et vérifie que le modèle est installé.
- **`chat_stream(messages, page, lang)`** : `POST {OLLAMA_URL}/api/chat` avec `stream: true`, `keep_alive: "30m"`,
  `temperature 0.3`, `num_ctx 8192`, `num_predict 1024`. Si `/api/show` indique la capacité `thinking`, envoie
  `think: true` et passe `num_predict` à 4096 pour séparer le raisonnement de la réponse.
- **Sortie** : un objet JSON par ligne (`application/x-ndjson`) :
  ```
  {"type":"thinking","text":"..."}   morceau de raisonnement (modèles « thinking » uniquement)
  {"type":"answer","text":"..."}     morceau de réponse
  {"type":"error","text":"..."}      Ollama injoignable, modèle absent (404), délai dépassé, erreur Ollama
  {"type":"done","text":""}          toujours en dernier
  ```
  Délais : connexion 10 s, lecture 300 s.

Choix du modèle : `qwen3:1.7b` répond en 30 à 60 s environ sur CPU. Le tag `qwen3:4b` correspond au modèle
*Thinking-2507* : sur CPU, il réfléchit plusieurs minutes avant de répondre, d'où son absence par défaut.

### Étape 8 — Configuration (`.env`)

```
DATABASE_URL=postgresql://postgres.<ref>:<mot_de_passe>@aws-0-<region>.pooler.supabase.com:5432/postgres
# OLLAMA_URL=http://localhost:11434
# OLLAMA_MODEL=qwen3:1.7b
```
`.env` est ignoré par git ; `.env.example` sert de modèle.

### Étape 9 — Conteneur (`Dockerfile.backend`, `docker-compose.yml`)

- `python:3.12-slim`, `pip install -r requirements.txt`, copie de `app/` et `src/`,
  `CMD uvicorn app.fastapi_app:app --host 0.0.0.0 --port 8000`.
- Service compose `backend` : port 8000, `DATABASE_URL=${DATABASE_URL:-}`,
  `OLLAMA_URL=${OLLAMA_URL_DOCKER:-http://host.docker.internal:11434}` (Ollama tourne sur la machine hôte),
  `OLLAMA_MODEL=${OLLAMA_MODEL:-qwen3:1.7b}`, `extra_hosts: host.docker.internal:host-gateway`, volume `./data:/app/data`.

---

## 5. Lancer et vérifier

```bash
pip install -r requirements.txt
uvicorn app.fastapi_app:app --reload        # depuis la racine du projet
```

Vérifications :
1. `GET http://localhost:8000/stats` → `total: 1470`.
2. `GET /employee/1` → un employé avec `Department`, `JobRole`, `evaluation_note`…
3. `POST /register` puis `POST /login` avec le même corps → `{"status":"success"}`.
4. `GET /assistant/status` → `available: true` quand Ollama tourne et que le modèle est installé.
5. `POST /assistant/chat` avec `{"messages":[{"role":"user","content":"Comment ajouter un employé ?"}],"page":"/dashboard","lang":"fr"}`
   → des lignes `answer` en flux, terminées par `done`. Envoyer le corps en UTF-8 (caractères accentués).

## 6. Conventions

- Garder les noms de colonnes du dataset en PascalCase de bout en bout (base → JSON → types du frontend).
- Nouveaux endpoints : même style que l'existant (`summary`, `description`, `operation_id`, `tags`), `HTTPException`
  avec un `detail` lisible par un humain.
- Les changements de schéma sur une base existante passent par `migrate_db.py` (`ALTER TABLE … ADD COLUMN`).
- Le code d'import des données ne touche jamais à `users_rh`.

## 7. Limites connues

- Mots de passe en clair ; `/login` ne renvoie pas de jeton, donc l'API elle-même **n'est pas protégée** (n'importe quel client peut l'appeler).
- Les tables par département sont une copie faite à l'import : les employés ajoutés via `/add_employee` apparaissent
  dans les vues globales mais pas dans `/sales`, `/rd`, `/hr` ni dans leurs statistiques.
- Pas de validation Pydantic des corps de requête (`data: dict`).
- Les connaissances de l'assistant sont un guide statique : il faut le tenir à jour à la main avec le frontend.
