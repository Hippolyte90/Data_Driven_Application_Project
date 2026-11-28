# AGENTS.md — Perform Employee Track

Instructions pour les agents IA de développement (Codex, Claude Code, Gemini CLI, Cursor, Copilot…) qui travaillent
dans ce dépôt. `CLAUDE.md` et `GEMINI.md` renvoient vers ce fichier : **c'est la seule source de vérité**.

## Ce qu'est le projet

Une application web RH : les responsables RH se connectent, suivent les indicateurs de l'entreprise et des
départements (effectif, attrition, satisfaction, salaire), parcourent et exportent les employés, évaluent un employé
(note /10 + commentaire), ajoutent des employés et peuvent demander à un assistant IA local comment utiliser
l'application. Données : dataset IBM HR Analytics Attrition (1 470 employés, départements
Sales / Research & Development / Human Resources).

```
Navigateur ──► Next.js (frontend/, port 3000) ──proxy /api/*──► FastAPI (app/, src/backend/, port 8000)
                                                                 ├──► Supabase PostgreSQL (ou SQLite local)
                                                                 └──► Ollama sur la machine hôte (qwen3:1.7b), assistant d'aide
```

## À lire en premier

| Fichier | Contenu |
|---|---|
| [SPEC_Backend.md](SPEC_Backend.md) | Modèle de données, chaque endpoint avec requête/réponse, séquence de démarrage, assistant, étapes de construction |
| [SPEC_Frontend.md](SPEC_Frontend.md) | Chaque page et composant, l'endpoint qu'il appelle, design system, i18n, étapes de construction |
| [README.md](README.md) | Installation côté utilisateur : Supabase, lancement local, Docker, Ollama (en anglais) |

## Commandes

À lancer depuis la racine du projet, sauf indication contraire.

| Tâche | Commande |
|---|---|
| Installer le backend | `pip install -r requirements.txt` |
| Lancer l'API | `uvicorn app.fastapi_app:app --reload` (depuis la racine, **pas** depuis `app/`) → http://localhost:8000/docs |
| Réimporter le dataset | `python -m src.backend.data_setup --force` (conserve les comptes RH) |
| Installer le frontend | `cd frontend && npm install` |
| Lancer le frontend | `cd frontend && npm run dev` → http://localhost:3000 (API_URL vaut par défaut http://localhost:8000) |
| Vérifier les types + build | `cd frontend && npm run build` |
| Lint | `cd frontend && npm run lint` |
| Tout lancer dans Docker | `docker compose up --build` |
| Modèle de l'assistant | `ollama pull qwen3:1.7b`, Ollama doit être lancé |

Il n'y a pas de suite de tests automatisés. Vérifier les changements avec `npm run build`, `npm run lint`, et en
appelant l'API (`/stats` → `total: 1470`) ou en utilisant la page concernée.

## Règles du projet

### Transverses
- **Les noms de champs sont ceux du dataset en PascalCase** (`MonthlyIncome`, `JobSatisfaction`, `Attrition: "Yes"|"No"`),
  de la base jusqu'au JSON et aux types TypeScript. Ne pas ajouter de couche de renommage.
- Tout changement d'API doit être répercuté dans `frontend/lib/types.ts` + `frontend/lib/api.ts` et dans les deux fichiers SPEC.
- Tout changement d'interface (page, route, libellé de bouton, fonctionnalité) doit être répercuté dans `APP_GUIDE` /
  `PAGE_NAMES` de `src/backend/assistant.py`, sinon l'assistant donne de mauvaises instructions.
- Tenir les fichiers SPEC à jour quand le comportement change.

### Backend (`app/`, `src/backend/`)
- Les endpoints sont dans `app/fastapi_app.py`, les requêtes dans `src/backend/crud.py`, les tables dans `src/backend/models.py`.
- Erreurs : `HTTPException(status, detail="message lisible")` ; le frontend affiche `detail` tel quel.
- Changement de schéma sur une table existante → ajouter la colonne dans `models.py` **et** dans `migrate_db.py`.
- Le code d'import des données ne doit jamais modifier `users_rh`.
- L'URL de la base vient uniquement de `DATABASE_URL` (`.env`) ; le driver PostgreSQL est psycopg 3 (`postgresql+psycopg://`).

### Frontend (`frontend/`)
- Next.js 16 App Router + React 19 + Tailwind v4. En cas de doute sur une API, consulter la documentation officielle
  de la version installée : elle peut différer des anciennes versions de Next.js.
- Ne jamais appeler l'URL du backend directement : utiliser `api.*` de `lib/api.ts` (→ `/api/...` → route proxy).
- Chaque texte visible passe par `t()` de `lib/i18n.tsx`, avec une entrée `en` **et** une entrée `fr`.
- Utiliser les design tokens (`bg-surface`, `text-muted`, `text-accent`, `good`/`warning`/`critical`), jamais de couleurs brutes.
  Statut = couleur + icône + libellé. Les graphiques sont les composants maison de `components/charts/` et proposent une vue tableau.
- Éviter `setState` dans un `useEffect` (règle de lint React 19) ; la session et la langue utilisent `useSyncExternalStore`.

## Sécurité et limites à respecter

- **Ne jamais faire de commit ni de push** sauf demande explicite de l'utilisateur.
- Ne jamais commiter `.env` (contient le mot de passe Supabase) ni `data/*.db`.
- Ne pas supprimer de fichiers de l'utilisateur ni de volumes Docker sans demander.
- Ne pas télécharger de modèles IA ou de gros fichiers sur le disque `C:` (peu d'espace libre) ; demander d'abord.
- Les mots de passe RH sont stockés en clair et l'API n'a pas de jeton d'authentification : ne pas présenter
  l'application comme prête pour la production, et ne pas y mettre de vraies données personnelles.

## Limites connues

- Mots de passe en clair ; les endpoints de l'API ne sont pas protégés.
- Les employés créés via `/add_employee` ne sont pas ajoutés aux tables par département (`sales`, `RD`, `HR`).
- L'assistant tourne sur CPU : 20 à 60 s par réponse avec `qwen3:1.7b` ; `qwen3:4b` (Thinking) est beaucoup plus lent.
