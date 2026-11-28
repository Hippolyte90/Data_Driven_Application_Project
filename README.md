# ↗️ HR Management System - Perform Employee Track

A human resources application for tracking employee performance, analysing attrition and visualising key HR indicators (KPIs).

- **Frontend**: [Next.js](https://nextjs.org/) (React, TypeScript, Tailwind CSS)
- **Backend**: [FastAPI](https://fastapi.tiangolo.com/) + [SQLAlchemy](https://www.sqlalchemy.org/)
- **Database**: [Supabase](https://supabase.com/) (PostgreSQL), or a local SQLite file when no database is configured
- **Data**: the public [IBM HR Analytics Attrition](https://www.kaggle.com/datasets/pavansubhasht/ibm-hr-analytics-attrition-dataset) dataset (1,470 employees), imported automatically on first start

## 📋 Features

- **Sign up / log in** for HR managers
- **Application shell**: sidebar navigation (overview, departments, people), header with quick search by employee ID and user menu
- **Company dashboard**: headcount, attrition rate, average job satisfaction (with healthy / watch / critical status) and average income; department cards; performance and work-life balance by department; attrition by age group and by overtime; list of employees to watch
- **Employee directory**: every employee, filterable by department and status, searchable, sortable, exportable to CSV
- **Department dashboards** (Sales, R&D, Human Resources): attrition rate by job role, job satisfaction by job role, and a sortable, filterable table of the department's employees
- **Employee profile**: search by ID, view details, set an evaluation rating (/10) and a comment
- **Add an employee** with a complete form (ID generated automatically or entered manually)
- **Local help assistant** (Ollama + Qwen3): ask in plain language how to use the app; it answers step by step, in the interface language, and knows which page you are on. It runs entirely on your machine and has no access to employee data
- **English / French** interface, light and dark mode, every chart also viewable as a table
- **API documentation** generated automatically (Swagger UI)

## 📂 Project structure

```
Project_SP/
├── app/
│   └── fastapi_app.py        # API entry point (all endpoints)
├── src/backend/
│   ├── database.py           # Database connection (DATABASE_URL or local SQLite)
│   ├── models.py             # SQLAlchemy models
│   ├── crud.py               # Database operations
│   ├── assistant.py          # Local help assistant (Ollama), streamed answers
│   ├── data_setup.py         # Imports the Kaggle dataset when the database is empty
│   └── migrate_db.py         # Adds the evaluation_note / comment columns if missing
├── frontend/                 # Next.js application
│   ├── app/                  # Pages: login, dashboard, employees, help + /api proxy to FastAPI
│   ├── components/           # UI components and charts
│   └── lib/                  # API client, translations (EN/FR), session, aggregations
├── data/                     # Local SQLite database (created automatically, not versioned)
├── SPEC_Backend.md           # Backend specification (data, endpoints, build steps)
├── SPEC_Frontend.md          # Frontend specification (pages, components, build steps)
├── AGENTS.md                 # Instructions for AI coding agents (CLAUDE.md / GEMINI.md point to it)
├── .env.example              # Database connection template
├── requirements.txt          # Python dependencies
├── Dockerfile.backend
└── docker-compose.yml
```

## ✅ Prerequisites

- **Python 3.10+**
- **Node.js 20+** (with npm)
- Optional: a **Supabase** project to host the data online
- Optional: [Ollama](https://ollama.com/) with the `qwen3:1.7b` model, for the help assistant

## 🗄️ Database configuration

Without configuration, the API uses a local SQLite file (`data/hr_database.db`), created on first start.

To use **Supabase**:

1. In your Supabase project: **Connect → Direct → Session pooler**, type **URI**, then copy the connection string.
2. Copy `.env.example` to `.env` at the project root and paste the string in, replacing `[YOUR-PASSWORD]` with your database password:
   ```
   DATABASE_URL=postgresql://postgres.xxxx:YOUR_PASSWORD@aws-0-xx-xxxx-x.pooler.supabase.com:5432/postgres
   ```
   Special characters in the password (`@`, `#`, `/`, `:`, `%`) must be URL-encoded (e.g. `@` → `%40`).

The `.env` file is ignored by Git: never commit it.

On first start, the API creates the tables and imports the dataset (an internet connection is needed to download it). Data added or modified in the app is kept across restarts. To reset the dataset (HR accounts are kept):

```bash
python -m src.backend.data_setup --force
```

## 🤖 Help assistant (optional)

The ✨ button at the bottom right of the app opens an assistant that explains how to use each page. It uses a local model served by [Ollama](https://ollama.com/); nothing is sent to an external service.

1. Install Ollama, then download the model: `ollama pull qwen3:1.7b` (about 1.4 GB).
   To store models on another drive, set the `OLLAMA_MODELS` environment variable (e.g. `D:\ollama\models`) before pulling, then restart Ollama.
2. Make sure Ollama is running (`ollama serve`, or the Ollama app in the system tray).
3. Optional settings in `.env`:
   ```
   OLLAMA_URL=http://localhost:11434
   OLLAMA_MODEL=qwen3:1.7b
   ```

On a laptop CPU, an answer takes about 30–60 seconds (longer for the first question, while the model loads). `qwen3:4b` gives better answers but is a reasoning model: on a CPU it can think for several minutes before answering. If Ollama is not running, the assistant shows a message and the rest of the app works normally.

## ▶️ Running the app locally

Open **two terminals** at the project root.

**Terminal 1 - API (FastAPI)**
```bash
python -m venv venv
venv\Scripts\activate          # Windows  (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
uvicorn app.fastapi_app:app --reload
```
- API: http://localhost:8000
- Swagger documentation: http://localhost:8000/docs

**Terminal 2 - Interface (Next.js)**
```bash
cd frontend
npm install
npm run dev
```
- Application: **http://localhost:3000**

The interface calls the API through its own `/api/...` route, which forwards requests to `API_URL` (default `http://localhost:8000`). To point to another API:
```bash
# Windows PowerShell
$env:API_URL="http://localhost:8001"; npm run dev
```

For a production build: `npm run build` then `npm start`.

## 🐳 Running with Docker

```bash
docker compose up --build
```
- Application: http://localhost:3000, API: http://localhost:8000
- `DATABASE_URL` is read from the `.env` file at the project root. Without it, the API uses SQLite in `./data`.
- The assistant reaches Ollama on the host machine through `host.docker.internal:11434`. Start Ollama before using it (on Linux, run it with `OLLAMA_HOST=0.0.0.0`).

## 🚀 Getting started

1. Open http://localhost:3000.
2. Create an account in the **Sign up** tab, then log in.
3. Use the sidebar to switch department, search for an employee by ID, change language or log out.

> ⚠️ Passwords of HR accounts are currently stored in plain text in the database. Do not reuse a real password.

## 👥 Authors

- **Hippolyte SODJINOU** - Data Scientist / Developer
- **Nercy Chancelle Nisabwe** - Data Scientist / Data Analyst
- **Danélius D. ADJENIA** - Data Scientist / Full Stack
