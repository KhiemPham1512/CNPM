# 📘 SMD — Syllabus Management & Digitization System

**SMD** is a web-based system designed to support the management, digitization, and publication of course syllabi in academic institutions.  
The system enforces a structured, role-based workflow and integrates AI-assisted functionalities to improve accessibility and consistency of syllabus information.

---

## 🎯 Project Objectives
- Standardize the syllabus creation and approval workflow
- Support multi-level academic review and approval processes
- Manage syllabus versions and revision history
- Enforce role-based access control (RBAC) with JWT authentication
- Enable structured storage of syllabus attachments (PDF/DOCX)
- Provide AI-assisted syllabus lookup and summarization

---

## 🧩 Core Features
- User authentication and authorization
- Role-based syllabus management (create, edit, submit, review, approve)
- Multi-stage workflow tracking
- Public access to published syllabi
- Attachment upload and management
- AI chatbot module for syllabus-related queries

---

## 🏗 System Architecture & Technologies
- **Frontend**: React, Vite, TypeScript
- **Backend**: Flask (Clean Architecture)  
  SQLAlchemy, Marshmallow, OpenAPI (Swagger)
- **Database**: Microsoft SQL Server (MSSQL)
- **File Storage**: Supabase Storage (configurable)
- **Deployment (Local)**: Docker Compose

---

## 📁 Repository Structure
- `frontend/` — Web-based user interface
- `backend/` — RESTful API services
- `chatbot/` — AI chatbot module
- `docs/` — Project documentation (SRS, SDD, UML, Deployment)

---

## 📚 Documentation
- Documentation entrypoint: `docs/README.md`
- Local deployment guide: `docs/09_deployment.md`
- API documentation (Swagger UI):  
  http://127.0.0.1:9999/docs

---

## ⚙ Local Deployment (Summary)
Detailed instructions are provided in `docs/09_deployment.md`.

- **Backend**: Configure environment variables and start Flask server
- **Frontend**: Install dependencies and run development server
- **Chatbot**: (Optional) run `chatbot/` Vite app, backed by `/chatbot/chat` proxy on backend

---

## 🔐 Security Considerations
- Environment configuration files (`.env`) must not be committed to the repository
- Any exposed credentials (e.g., Supabase or AI service keys) must be rotated immediately
- See `SECURITY.md` for required hygiene rules.

---

## 🚀 Quick start (Windows PowerShell)

### Backend (Flask)

```powershell
# From repo root
cd backend\src

# Create venv
python -m venv ..\..\.venv

# Activate venv
..\..\.venv\Scripts\Activate.ps1

# Install deps
pip install -r requirements.txt

# Create env file
# Copy backend\.env.example -> backend\.env and set DATABASE_URI (+ optional Supabase/OpenAI)

# Run
python app.py
```

### Backend quick checks

```powershell
# Swagger (OpenAPI JSON)
curl http://127.0.0.1:9999/swagger.json

# Storage health (works even if storage disabled)
curl http://127.0.0.1:9999/files/health
```

### Frontend (React + Vite)

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

### Chatbot (optional)

```powershell
cd chatbot
copy .env.example .env
npm install
npm run dev
```

---

## ✅ Demo scripts (end-to-end)

After you have **seeded the DB** and started the backend, you can run:

- PowerShell: `scripts/demo_end_to_end.ps1`
- Bash: `scripts/demo_end_to_end.sh`

They will exercise:
- lecturer create draft → submit
- hod approve → aa approve → admin publish
- student view published → subscribe (duplicate should return **409 + MSG07**) → feedback
- AI async summary: `POST /ai/summary` returns **202 job_id**, then poll `GET /ai/jobs/:id`
- notifications fetch
- admin audit logs fetch

Notes:
- If the AI job stays `PENDING`, run the worker in another terminal:
- AI summary endpoint is permission-protected. For the demo scripts:
  - Set `INTERNAL_AI_TOKEN` (recommended) to let the script call `POST /ai/summary` using internal AI auth, then poll as admin.
  - Or omit it and ensure the admin role has `AI_SUMMARY_REQUEST` permission in your seed data.

```powershell
cd backend\src
..\..\.venv\Scripts\python -m scripts.ai_worker
```

**Capstone Project – Software Engineering (CNPM)**
