# AUDIT — Current State (Read-only)

Date: 2026-01-26  
Repo: `E:\CNPM_SMD`  
Scope: **Read-only diagnostics** (no source code changes in this phase)

---

## 1) Project inventory

### Repo tree (2–3 levels deep)

```
CNPM_SMD/
  backend/
    .env.example
    .gitignore
    default.db
    src/
      app.py
      config.py
      dependency_container.py
      api/
      domain/
      infrastructure/
      scripts/
      services/
      tests/
  frontend/
    .env.example
    .eslintrc.cjs
    index.html
    package.json
    src/
      main.tsx
      app/
      components/
      features/
      services/
      constants/
  chatbot/
    .env.example
    index.html
    package.json
    src/
      main.jsx
      components/
  docs/
    00_overview.md
    01_requirements.md
    02_architecture.md
    03_database_design.md
    04_workflow.md
    05_backend_design.md
    06_frontend_design.md
    07_file_storage_supabase.md
    08_ai_module.md
    09_deployment.md
    10_testing.md
    README.md
  docker-compose.yml
  docker-compose-supabase.yml
  README.md
```

> Note: Windows `tree` command was unavailable in this execution environment; tree above is reconstructed from directory listings.

### Key configs found

- **Backend**
  - `backend/.env.example` (Flask, MSSQL connection string, Supabase storage, OpenAI)
  - `backend/src/requirements.txt` (Flask, SQLAlchemy, PyJWT, dotenv, supabase, etc.)
  - `backend/src/app.py` (Flask app factory + swagger)
  - `backend/src/config.py` (env loading + validation)
  - `backend/src/scripts/*` (db reset, seed roles, seed MVP, etc.)
- **Frontend**
  - `frontend/.env.example` (Vite API base URL)
  - `frontend/package.json` (Vite + TS build)
  - `frontend/index.html` + `frontend/src/main.tsx`
- **Chatbot**
  - `chatbot/.env.example` (VITE_BACKEND_URL)
  - `chatbot/package.json` (Vite + React)
  - `chatbot/src/main.jsx`
- **Docker**
  - `docker-compose.yml` (local Postgres + Supabase Studio port 3001)
  - `docker-compose-supabase.yml` (Supabase Postgres + Supabase Studio)
- **Repo root**
  - `.gitignore` (ignores `**/.env` and `**/.env.*`, allows `.env.example`)

### Entrypoints

- **Backend entrypoint**
  - `backend/src/app.py`
    - runs `create_app()` and `app.run(host='0.0.0.0', port=9999, debug=True)` when executed directly
    - registers Swagger UI at `/docs` and OpenAPI JSON at `/swagger.json`
- **Frontend entrypoints**
  - `frontend/index.html` includes `<script type="module" src="/src/main.tsx"></script>`
  - `frontend/src/main.tsx` renders `frontend/src/app/App.tsx` using ReactDOM
  - Router is defined in `frontend/src/app/router.tsx`
- **Chatbot entrypoint**
  - `chatbot/src/main.jsx` renders `chatbot/src/App.jsx`

---

## 2) Actual tech stack (confirmed from code/config)

### Backend

- **Framework**: Flask (`backend/src/app.py`)
- **API documentation**: APISpec + FlaskPlugin + Swagger UI (`backend/src/api/swagger.py`, `backend/src/app.py`)
- **ORM**: SQLAlchemy (declarative models under `backend/src/infrastructure/models/*`)
- **AuthN**: JWT
  - login issues JWT with 2h exp (`backend/src/api/controllers/auth_controller.py`)
  - token parsing/verification via `api/utils/authz.py` + `domain/services/auth_service.py`
- **AuthZ / RBAC**
  - Decorators:
    - `@token_required` (JWT required)
    - `@role_required(*roles)` (RBAC by role)
    - `@permission_required(*codes)` (permission-based; used by AI endpoints)
    - `@ai_auth_required(*codes)` (supports internal token + permissions)
  - Policies:
    - `services/authz/file_access_policy.py` (view/download rules by role + workflow)
    - `services/authz/file_mutation_policy.py` (mutations: lecturer+owner+DRAFT)
  - Workflow enforcement:
    - `services/syllabus_service.py` enforces workflow transitions and status constraints
- **Primary DB**: MSSQL via `pymssql` driver
  - configured via `DATABASE_URI=mssql+pymssql://...` (`backend/.env.example`, `backend/src/config.py`)
  - engine + scoped sessions in `backend/src/infrastructure/databases/mssql.py`
- **Secondary DB used in docs**: PostgreSQL (Supabase)
  - `docker-compose.yml` provides Postgres (not MSSQL) for local Supabase components
- **File storage**: Supabase Storage (optional)
  - configured via `FILE_STORAGE_ENABLED`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, bucket config
  - health endpoint exists: `GET /files/health` (`backend/src/api/controllers/file_controller.py`)
- **AI module**: OpenAI Chat Completions called server-side via `urllib.request`
  - chatbot proxy: `POST /chatbot/chat` (`backend/src/api/controllers/chatbot_controller.py`)
  - AI endpoints: `POST /ai/summary`, `POST /ai/diff`, `POST /ai/clo-plo/suggest` (`backend/src/api/controllers/ai_controller.py`)
  - Uses DB tables `ai_job`, `ai_summary` and writes to `audit_log`
- **Notifications**
  - DB model exists: `infrastructure/models/notification.py`
  - No backend controller/route found for notifications (see gaps)

### Frontend

- **Framework**: React 18 + TypeScript + Vite (`frontend/package.json`)
- **Routing**: react-router-dom v6 (`frontend/src/app/router.tsx`)
- **Auth**: stores token in local storage; adds `Authorization: Bearer <token>` (`frontend/src/services/apiClient.ts`)
- **RBAC (UI gating)**: `ProtectedRoute` + `RoleGuard` wrappers in `frontend/src/app/components/*`
- **Notifications (UI)**: appears **local-only** (stored in local storage), not fetched from backend (`frontend/src/services/notificationService.ts`)

### Chatbot UI

- **Framework**: React + Vite (`chatbot/package.json`)
- **Backend dependency**: calls backend `POST /chatbot/chat` (OpenAI proxy)

---

## 3) Documentation inventory + requirements summary

### Docs files (tracked)

- `docs/00_overview.md`
- `docs/01_requirements.md`
- `docs/02_architecture.md`
- `docs/03_database_design.md`
- `docs/04_workflow.md`
- `docs/05_backend_design.md`
- `docs/06_frontend_design.md`
- `docs/07_file_storage_supabase.md`
- `docs/08_ai_module.md`
- `docs/09_deployment.md`
- `docs/10_testing.md`
- `docs/README.md`

### Non-markdown docs (tracked)

- No `.pdf` / `.docx` / `.pptx` tracked.
- Images tracked: `chatbot/public/vite.svg`, `chatbot/src/assets/react.svg`

### “Source-of-truth requirements” (10–15 bullets)

From `docs/01_requirements.md`, `docs/04_workflow.md`, `docs/03_database_design.md`, `docs/08_ai_module.md`:

1. **6 business roles**: `ADMIN`, `LECTURER`, `HOD`, `AA`, `PRINCIPAL`, `STUDENT` (users can have multiple roles).
2. **Auth**: username/password login, JWT token, expiration ~2 hours.
3. **Workflow states**: `DRAFT → PENDING_REVIEW → PENDING_APPROVAL → APPROVED → PUBLISHED`.
4. **Create draft**: only `LECTURER` can create; owner set from logged-in user; initial version created as `DRAFT`.
5. **Edit draft**: only owner lecturer can edit while status is `DRAFT`; owner cannot change.
6. **Submit for review**: owner lecturer submits `DRAFT → PENDING_REVIEW`; after submit, editing is blocked.
7. **HOD review**: HOD approves/rejects `PENDING_REVIEW → PENDING_APPROVAL` or `→ DRAFT` (with reason).
8. **AA review**: AA approves/rejects `PENDING_APPROVAL → APPROVED` or `→ DRAFT` (rule text varies in docs).
9. **Publish/unpublish**: `ADMIN` or `PRINCIPAL` publish `APPROVED → PUBLISHED`, unpublish `PUBLISHED → APPROVED`.
10. **Student/public visibility**: only `PUBLISHED` is visible; unpublished should be hidden (often as 404).
11. **File attachments**: only owner lecturer, only in `DRAFT`; allowed types `PDF/DOC/DOCX`, max 20MB.
12. **Storage**: files in Supabase Storage; metadata in MSSQL `file_asset`; downloads via signed URLs.
13. **Subscriptions**: users can subscribe to published syllabi (uniqueness expected).
14. **Feedback**: users can submit feedback only for published syllabi.
15. **AI**: chatbot via backend proxy; AI endpoints should be server-side and keys must never be in frontend; AI should operate on published content for least privilege.

---

## 4) Git evidence

### git status

```
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
```

### git log --oneline -n 30 (available history)

```
842f840 Update README.md
08eff04 fix lỗi
1621038 them chatbot AI vao du an smd
63ac450 Sua README
78c7f8d them frontend va tai lieu huong dan cho du an
c06ea8d da them vao backend SMD chuan hoa api, swagger, phan quyen va workflow, moi nguoi doc ki file run backend biet cach test database
69e8d9d Merge branch 'main' of https://github.com/KhiemPham1512/CNPM-SMD
025e3b5 them SQLAlchemy models cho database SMD
477e58a Update README.md
7fa74de Update README.md
feb1382 Update README.md
252c404 cap nhap source code backend cho du an smd
5a77ac7 Initial commit
```

### git diff (staged + unstaged)

- Unstaged: **empty**
- Staged: **empty**

### AUDIT/FIX/TODO/CHANGELOG artifacts

- No tracked files matching `AUDIT*.md`, `FIX*.md`, `TODO*.md`, `CHANGELOG*.md` were found via `git ls-files` scan.

---

## 5) What’s implemented vs missing (high-level)

### ✅ Implemented (evidence in code)

- **Backend**
  - Auth: `/auth/login`, `/auth/register`, `/auth/me`
  - Core RBAC decorators: `token_required`, `role_required`, `permission_required`, `ai_auth_required` (`api/utils/authz.py`)
  - Syllabus workflow endpoints: create/edit/submit + HOD/AA approve/reject + publish/unpublish (`api/controllers/syllabus_controller.py`, `services/syllabus_service.py`)
  - File attachment system (Supabase-backed, optional), including `/files/health` (`api/controllers/file_controller.py`, `services/file_service.py`, `infrastructure/services/supabase_storage.py`)
  - Public endpoints: search/get published + subscribe + feedback (`api/controllers/public_controller.py`)
  - AI endpoints + audit logging for AI (`api/controllers/ai_controller.py`, `infrastructure/models/audit_log.py`)
  - Swagger/OpenAPI (OpenAPI 3 served at `/swagger.json`, UI at `/docs`)
- **Frontend**
  - Auth pages + protected app shell
  - Role-based route gating (`RoleGuard`, `ProtectedRoute`)
  - Pages exist for queues/details for HOD/AA/PRINCIPAL + admin user management/system settings/publishing management
  - File attachment UI component exists (`components/syllabi/VersionAttachments.tsx` referenced in docs)
- **Chatbot UI**
  - Separate Vite app that calls backend proxy

### ⚠️ Suspicious / partial implementations

- **Notifications**
  - Backend: DB model exists (`notification`), but no API endpoints found.
  - Frontend: `notificationService.ts` is **local storage only** (no API calls).
- **Audit logs**
  - DB model exists; AI controller writes audit logs.
  - Other critical operations (workflow transitions, file operations, role assignments) do not appear to consistently write audit logs (needs confirmation/extension).
- **Subscription uniqueness**
  - Controller checks “already subscribed”, but DB schema/model does not show a unique constraint on `(user_id, syllabus_id)`.
- **AI “async job”**
  - `ai_job` table is used, but OpenAI calls happen **synchronously** inside request handlers (no background worker/queue observed).
- **Admin archive**
  - `archive_version` in `api/controllers/admin_controller.py` is explicitly labeled **stub**.

### ❌ Missing (relative to docs / expected production readiness)

- **Backend notifications API** (create/list/mark-read) and any delivery mechanism (email/websocket/polling).
- **Message codes**: responses are message strings only; no “application message code” system observed.
- **Migrations**: docs mention Alembic recommended, but no Alembic setup found.

---

## 6) Run & verify (read-only)

### Environment summary (observed)

- Python: 3.12.10
- Node: v24.12.0
- npm: 11.6.2 (warns about unknown env config `devdir`)
- Docker: 29.1.2

### Backend validation attempts

#### Backend startup (without installing deps)

Command:

```powershell
cd backend\src
python app.py
```

Error (excerpt):

```
ModuleNotFoundError: No module named 'dotenv'
```

Suspected cause: dependencies not installed (virtualenv not activated / `pip install -r requirements.txt` not run).  
Severity: **CRITICAL** (backend cannot start).

#### Backend unit test

Command:

```powershell
cd backend\src
python -m unittest -q tests.test_ai_rbac
```

Error (excerpt):

```
ModuleNotFoundError: No module named 'jwt'
```

Suspected cause: dependencies not installed (`PyJWT`).  
Severity: **HIGH** (tests cannot run).

#### Python bytecode compile

Command:

```powershell
cd backend\src
python -m py_compile app.py
```

Error (excerpt):

```
[WinError 5] Access is denied: '__pycache__\\app.cpython-312.pyc.XXXX' -> '__pycache__\\app.cpython-312.pyc'
```

Suspected cause: execution sandbox / filesystem permission issue when writing `__pycache__`.  
Severity: **MEDIUM** (tooling friction; not necessarily a real project bug).

### Frontend validation attempts

#### `npm run build` (frontend)

Command:

```powershell
cd frontend
npm run build
```

Error (excerpt):

```
failed to load config from ...\frontend\vite.config.ts
Error: spawn EPERM
```

Suspected cause: execution sandbox blocks `esbuild` child process spawn.  
Severity: **HIGH** (cannot validate build in this environment; likely OK locally).

### Chatbot validation attempts

#### `npm run build` / `npm run dev` (chatbot)

Commands:

```powershell
cd chatbot
npm run build
npm run dev
```

Error (excerpt):

```
failed to load config from ...\chatbot\vite.config.js
Error: spawn EPERM
```

Suspected cause: execution sandbox blocks `esbuild` child process spawn.  
Severity: **HIGH** (cannot validate build in this environment; likely OK locally).

### Docker validation attempts

#### Compose config validation

Command:

```powershell
docker compose -f docker-compose.yml config
```

Result: config renders successfully (warning: `version` field obsolete).  
Severity: **LOW**.

#### Compose up attempt

Command:

```powershell
docker compose -f docker-compose.yml up -d
```

Error (excerpt):

```
open //./pipe/dockerDesktopLinuxEngine: Access is denied.
```

Suspected cause: Docker Desktop engine pipe permissions (user not allowed) and/or sandbox limitations.  
Severity: **HIGH** (blocks local infra startup in this environment).

### Recommended commands to run locally (not executed here)

- Backend:
  - `cd backend\src`
  - `python -m venv ..\..\.venv`
  - `..\..\.venv\Scripts\Activate.ps1`
  - `pip install -r requirements.txt`
  - `python -m scripts.test_connection`
  - `python -m scripts.seed_mvp`
  - `python app.py`
- Frontend:
  - `cd frontend`
  - `npm install`
  - `npm run build`
  - `npm run dev`
- Chatbot:
  - `cd chatbot`
  - `npm install`
  - `npm run dev`

---

## 7) Security findings (urgent)

### 🔥 Secrets present in workspace `.env` files

These files exist in the workspace:

- `backend/src/.env` contains:
  - `SUPABASE_SERVICE_ROLE_KEY=...` (appears to be a JWT-like key)
  - `OPENAI_API_KEY=sk-proj-...`
- `chatbot/.env` contains:
  - `VITE_BACKEND_URL=...` (not a secret)

Even if `.env` is ignored by git, **these secrets must be treated as compromised** if they were ever committed/shared.

Severity: **CRITICAL**

Immediate action: rotate/revoke OpenAI key; rotate Supabase service role key; ensure `.env` never lands in git history.

---

## 8) Coverage matrix (docs → implementation)

Legend: **OK** / **PARTIAL** / **MISSING** / **BROKEN**

| Requirement | Backend endpoint/service | DB table/constraint | Frontend screen | Status |
|---|---|---|---|---|
| 6 roles RBAC | `api/utils/authz.py` (`role_required`, `token_required`) + role checks across controllers | `role`, `user_role` | `RoleGuard`, route gating | **OK** |
| Workflow lifecycle enforcement | `services/syllabus_service.py` (VALID_TRANSITIONS) + `syllabus_controller.py` | `syllabus.lifecycle_status`, `syllabus_version.workflow_status`, `workflow_action` | HOD/AA/Principal queue pages | **OK** (workflow_action logging partial) |
| Ownership rules (lecturer owns draft) | `SyllabusService.update_draft(...)`, `submit_for_review(..., user_id=...)`; file policies | `syllabus.owner_lecturer_id`, `syllabus_version.created_by` | Create/Edit pages; attachment UI | **OK** |
| Subscription unique per user+syllabus | `public_controller.py` checks existing before insert | `subscription` (no unique constraint observed) | (No dedicated UI observed) | **PARTIAL** (app-level only) |
| Feedback only for published | `public_controller.py` blocks non-published | `feedback` references `syllabus_id`, `version_id` | (No dedicated UI observed) | **OK** |
| AI only for published + “async job” | `ai_controller.py` enforces published-only for `AI_SERVICE`, creates `AiJob` | `ai_job`, `ai_summary`, `audit_log` | Public syllabus may show `ai_summary` | **PARTIAL** (job recorded but request is synchronous) |
| Notifications | (No backend routes found) | `notification` table exists | Notification center + dropdown (local storage) | **MISSING** (backend) / **PARTIAL** (frontend local-only) |
| Audit logs | Written in `ai_controller.py` via `audit_log` | `audit_log` | None | **PARTIAL** (AI only) |
| Application message codes | Response helpers return `message` string only | N/A | N/A | **MISSING** |

---

## 9) Ranked fix plan (Critical → High → Medium)

### Critical

1. **Rotate leaked secrets immediately**
   - Targets: `backend/src/.env` (remove from workspace after rotation), Supabase/OpenAI dashboards, ensure `.gitignore` coverage + git history scan (outside this repo execution).
2. **Make backend runnable by default (documented and verifiable)**
   - Targets: `backend/src/requirements.txt`, `docs/09_deployment.md` (ensure steps match reality), CI instructions if any.
3. **Add notifications backend API or remove UI claims**
   - Targets: `backend/src/api/controllers/*` (new notifications controller), `backend/src/api/routes.py` (register), `frontend/src/services/notificationService.ts` (switch to API).

### High

4. **Enforce subscription uniqueness at DB level**
   - Targets: `backend/src/infrastructure/models/subscription.py` (unique constraint) + migration strategy.
5. **Formalize audit logging beyond AI**
   - Targets: `syllabus_controller.py` / `services/syllabus_service.py`, `file_controller.py` / `services/file_service.py`, `admin_controller.py` / `user_service.py`
6. **Make AI “async job” real or rename it**
   - Targets: `api/controllers/ai_controller.py` (decouple request from long-running), add worker/queue OR adjust docs.

### Medium

7. **Add application message codes**
   - Targets: `api/responses.py`, frontend error handling, docs.
8. **Add migrations (Alembic)**
   - Targets: new `alembic/` setup + documentation; remove reliance on `create_all()` in production.
9. **Clean up “archive” stub**
   - Targets: `api/controllers/admin_controller.py` archive endpoint + add proper status/flag + UI wiring.

---

## 10) Appendix — Notable commands & errors (top failures)

1. **Backend startup**
   - `cd backend\src; python app.py`
   - `ModuleNotFoundError: No module named 'dotenv'`
   - Cause: deps not installed
   - Severity: **CRITICAL**
2. **Backend unittest**
   - `cd backend\src; python -m unittest -q tests.test_ai_rbac`
   - `ModuleNotFoundError: No module named 'jwt'`
   - Cause: deps not installed
   - Severity: **HIGH**
3. **Backend py_compile**
   - `cd backend\src; python -m py_compile app.py`
   - `[WinError 5] Access is denied ... __pycache__ ...`
   - Cause: environment/sandbox permissions
   - Severity: **MEDIUM**
4. **Frontend build**
   - `cd frontend; npm run build`
   - `Error: spawn EPERM` (esbuild)
   - Cause: environment/sandbox process spawning restrictions
   - Severity: **HIGH**
5. **Chatbot build**
   - `cd chatbot; npm run build`
   - `Error: spawn EPERM` (esbuild)
   - Cause: environment/sandbox process spawning restrictions
   - Severity: **HIGH**
6. **Chatbot dev**
   - `cd chatbot; npm run dev`
   - `Error: spawn EPERM` (esbuild)
   - Cause: environment/sandbox process spawning restrictions
   - Severity: **HIGH**
7. **Docker compose up**
   - `docker compose -f docker-compose.yml up -d`
   - `open //./pipe/dockerDesktopLinuxEngine: Access is denied.`
   - Cause: docker engine permission / environment restrictions
   - Severity: **HIGH**
8. **Docker compose config warning**
   - `docker compose -f docker-compose.yml config`
   - Warning: `version` attribute obsolete
   - Severity: **LOW**

