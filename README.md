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

---

## 🔐 Security Considerations
- Environment configuration files (`.env`) must not be committed to the repository
- Any exposed credentials (e.g., Supabase or AI service keys) must be rotated immediately

---

**Capstone Project – Software Engineering (CNPM)**
