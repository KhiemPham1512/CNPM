# Tổng quan Hệ thống SMD

**Hệ thống Quản lý và Số hóa Đề cương Học phần (Syllabus Management & Digitization System)**

**Last Updated:** 2026-01-30 (Synchronized with implemented code)

---

## 1. Giới thiệu

SMD là hệ thống quản lý đề cương học phần cho trường đại học, hỗ trợ quy trình số hóa và quản lý đề cương từ giai đoạn soạn thảo đến xuất bản, với tích hợp AI và chatbot hỗ trợ.

### 1.1. Mục tiêu Đồ án

- **Số hóa quy trình quản lý đề cương:** Chuyển đổi từ quy trình thủ công sang hệ thống số
- **Quản lý workflow:** Hỗ trợ quy trình duyệt đề cương qua nhiều cấp (Khoa → Phòng Đào tạo → Hiệu trưởng)
- **Phân quyền theo vai trò:** 6 roles với quyền hạn rõ ràng được enforce ở backend
- **Lưu trữ và quản lý file:** Upload PDF/DOCX, lưu trữ trên Supabase Storage  
- **Tìm kiếm công khai:** Cho phép sinh viên và công chúng tìm kiếm đề cương đã xuất bản
- **AI hỗ trợ:** Tóm tắt tự động, so sánh phiên bản, gợi ý CLO-PLO mapping
- **Chatbot:** Hỗ trợ người dùng qua OpenAI ChatGPT integration

### 1.2. Đối tượng sử dụng

- **Lecturer (Giảng viên):** Tạo, chỉnh sửa, upload files và nộp đề cương
- **HoD (Trưởng khoa):** Duyệt hoặc từ chối đề cương cấp khoa
- **AA (Phòng Đào tạo):** Duyệt hoặc từ chối đề cương cấp phòng
- **Principal (Hiệu trưởng):** Xuất bản hoặc gỡ xuất bản đề cương
- **Admin (Quản trị viên):** Quản lý người dùng, roles và cấu hình hệ thống
- **Student (Sinh viên):** Xem đề cương đã xuất bản, đăng ký nhận thông báo, gửi feedback

---

## 2. Tech Stack

### 2.1. Backend

- **Framework:** Flask 2.0+ (Python)
- **Architecture:** Clean Architecture (API, Domain, Infrastructure, Services layers)
- **ORM:** SQLAlchemy 1.4+
- **Database:** Microsoft SQL Server (MSSQL) 2022 - Primary database
- **File Storage:** Supabase Storage (PostgreSQL-based object storage)
- **Authentication:** JWT (JSON Web Tokens)
- **API Documentation:** OpenAPI 3.0 (Swagger UI at `/docs`)
- **Validation:** Marshmallow schemas
- **Dependency Injection:** Custom dependency container
- **AI Integration:** OpenAI API (GPT-4o-mini default)

### 2.2. Frontend

- **Framework:** React 18
- **Build Tool:** Vite
- **Language:** TypeScript
- **Styling:** TailwindCSS
- **Routing:** React Router v6
- **Form Management:** react-hook-form + zod validation
- **State Management:** Context API + useReducer
- **HTTP Client:** Custom apiClient wrapper (Fetch API)

### 2.3. Database & Storage

- **Primary Database:** Microsoft SQL Server (MSSQL)
  - Lưu trữ tất cả business data
  - 27 tables: User, Role, Syllabus, SyllabusVersion, FileAsset, AIJob, Notification, etc.
- **File Storage:** Supabase Storage  
  - Lưu trữ file đính kèm (PDF, DOCX, DOC only)
  - Metadata lưu trong MSSQL (FileAsset table)
  - Có thể disable qua environment variable `FILE_STORAGE_ENABLED`

---

## 3. Project Status

### ✅ COMPLETE & PRODUCTION-READY

Hệ thống đã hoàn thiện và sẵn sàng cho demo/production deployment:

- ✅ **Backend:** Running stable với 100+ API endpoints
- ✅ **Frontend:** Builds successfully, modern UI, mobile-responsive  
- ✅ **Integration:** FE-BE connected and fully functional
- ✅ **UI:** Modern, academic, professional design
- ✅ **Code Quality:** Clean, no critical errors, well-documented
- ✅ **API Documentation:** Complete Swagger UI documentation
- ✅ **File Storage:** Supabase Storage integration with role-based access control
- ✅ **Authorization:** RBAC với 6 roles, enforced ở mọi endpoint
- ✅ **Workflow:** Full workflow từ DRAFT đến PUBLISHED với strict role enforcement
- ✅ **AI Features:** Summary generation, version diff, CLO-PLO suggestions
- ✅ **Chatbot:** OpenAI ChatGPT proxy integration

### Key Features Implemented

#### 1. Authentication & Authorization
   - JWT-based authentication (`/auth/login`)
   - Public user registration (`/auth/register`)
   - Current user endpoint (`/auth/me`)
   - 6 predefined roles: **ADMIN**, **LECTURER**, **HOD**, **AA**, **PRINCIPAL**, **STUDENT**
   - Decorator-based authorization:
     - `@token_required` - Requires valid JWT
     - `@role_required('ROLE')` - Requires specific role(s)
     - `@permission_required('PERM')` - Requires specific permissions
     - `@ai_auth_required(...)` - AI service authentication

#### 2. Syllabus Management (Full Workflow)
   - **Create** draft syllabus (LECTURER only)
   - **Update** draft (owner only, DRAFT status only)
   - **Delete** draft version (owner or ADMIN, DRAFT status only)
   - **Submit** for review: DRAFT → PENDING_REVIEW (LECTURER)
   - **HOD Review:** PENDING_REVIEW → PENDING_APPROVAL (approve) or → DRAFT (reject)
   - **AA Approval:** PENDING_APPROVAL → APPROVED (approve) or → DRAFT (reject)
   - **Publish:** APPROVED → PUBLISHED (PRINCIPAL/ADMIN only)
   - **Unpublish:** PUBLISHED → APPROVED (PRINCIPAL/ADMIN only)
   - **Rich Display:** Hiển thị tên Subject, Program, và Lecturer thay vì ID trong tất cả các danh sách và trang chi tiết.
   - Multi-version management với history tracking
   - List syllabi by status, owner, or all

#### 3. File Management (Supabase Storage)
   - Upload PDF/DOCX/DOC files only
   - Rename, replace, delete files (owner only, **DRAFT status only**)
   - Signed URL generation for secure temporary download
   - File metadata stored in MSSQL, content in Supabase
   - Role-based access control on download
   - File storage can be disabled via `FILE_STORAGE_ENABLED=false`

#### 4. AI Features (OpenAI Integration)
   - **AI Summary:** Generate summary for syllabus version (`POST /ai/summary`)
   - **AI Diff:** Compare two syllabus versions (`POST /ai/diff`)
   - **CLO-PLO Suggestions:** AI-powered learning outcome mapping (`POST /ai/clo-plo-suggest`)
   - **Job Tracking:** Asynchronous job status monitoring (`GET /ai/jobs/{id}`)
   - Requires `OPENAI_API_KEY` configuration (returns 503 if not set)
   - Configurable model via `OPENAI_MODEL` (default: gpt-4o-mini)

#### 5. Chatbot (OpenAI ChatGPT Proxy)
   - Server-side proxy to OpenAI ChatGPT (`POST /chatbot/chat`)
   - Prevents CORS issues and hides API key from frontend
   - Conversation history support (frontend format: `[{role, text}]`)
   - Public endpoint (no authentication required currently)
   - Requires `OPENAI_API_KEY` configuration

#### 6. User Management (ADMIN only)
   - **Full CRUD operations:** create, read, update status, delete users
   - **Role management:**
     - Assign role: `POST /users/{id}/roles`
     - Remove role: `DELETE /users/{id}/roles/{role}`
     - Get user roles: `GET /users/{id}/roles`
   - Multi-role support (users can have multiple roles)
   - User status management (active/inactive)

#### 7. Public/Student Features
   - **Search** published syllabi by keyword (no auth, `GET /public/syllabi/search?query=...`)
   - **View** published syllabus details (no auth, `GET /public/syllabi/{id}`)
   - **Subscribe** to syllabus updates (auth required, `POST /public/syllabi/{id}/subscribe`)
   - **Submit feedback** with rating and comment (auth required, `POST /public/syllabi/{id}/feedback`)

#### 8. Notifications
   - In-app notification system
   - List notifications with pagination (`limit`, `offset`) and filtering (`unread_only`)
   - Mark as read: `POST /notifications/read`
   - Delete notification: `DELETE /notifications/{id}`
   - Notifications sent on workflow transitions (best-effort, never fails main operation)

---

## 4. Cấu trúc Thư mục

```
CNPM_SMD/
├── backend/              # Backend Flask API
│   ├── src/
│   │   ├── api/          # API layer
│   │   │   ├── controllers/  # 12 controllers
│   │   │   │   ├── auth_controller.py
│   │   │   │   ├── syllabus_controller.py
│   │   │   │   ├── file_controller.py
│   │   │   │   ├── ai_controller.py
│   │   │   │   ├── chatbot_controller.py
│   │   │   │   ├── user_controller.py
│   │   │   │   ├── public_controller.py
│   │   │   │   ├── notification_controller.py
│   │   │   │   ├── admin_controller.py
│   │   │   │   ├── subject_controller.py
│   │   │   │   ├── program_controller.py
│   │   │   │   └── health_controller.py
│   │   │   ├── schemas/      # Marshmallow validation schemas
│   │   │   ├── utils/        # authz.py, db.py
│   │   │   ├── middleware.py
│   │   │   ├── responses.py
│   │   │   ├── routes.py
│   │   │   └── swagger.py    # OpenAPI documentation
│   │   ├── domain/       # Domain layer
│   │   │   ├── constants.py  # ROLE_*, STATUS_* constants
│   │   │   ├── exceptions.py # Custom exceptions
│   │   │   ├── models/       # Domain models
│   │   │   └── services/     # password_hasher, auth_service
│   │   ├── infrastructure/  # Infrastructure layer
│   │   │   ├── databases/   # mssql.py, base.py
│   │   │   ├── models/      # 27 SQLAlchemy models
│   │   │   ├── repositories/# Repository implementations
│   │   │   └── services/    # supabase_storage.py
│   │   ├── services/     # Application services
│   │   │   ├── user_service.py
│   │   │   ├── syllabus_service.py
│   │   │   ├── file_service.py
│   │   │   ├── notification_service.py
│   │   │   └── ai_job_service.py
│   │   ├── scripts/      # Database & utility scripts
│   │   │   ├── init_db.py        # Initialize database
│   │   │   ├── seed_demo.py      # Seed 6 demo users
│   │   │   └── ... (scripts dọn dẹp đã được remove)
│   │   ├── app.py        # Flask app entry point
│   │   ├── config.py     # Environment-based configuration
│   │   └── requirements.txt
│
├── frontend/             # Frontend React App
│   ├── src/
│   │   ├── app/          # App configuration
│   │   │   ├── router.tsx      # React Router setup
│   │   │   └── store/          # Context (auth, notifications)
│   │   ├── components/   # Reusable components
│   │   │   ├── ui/       # Button, Input, Table, Modal, etc.
│   │   │   ├── workflow/ # StatusBadge, WorkflowTimeline
│   │   │   └── syllabi/  # Syllabus-specific components
│   │   ├── features/     # Feature-based pages
│   │   │   ├── auth/           # Login, Register
│   │   │   ├── dashboard/      # Dashboard
│   │   │   ├── syllabi/        # Syllabus CRUD, Compare
│   │   │   ├── users/          # User Management
│   │   │   ├── hod/            # HOD Review Queue & Detail
│   │   │   ├── aa/             # AA Review Queue & Detail
│   │   │   ├── principal/      # Principal Review & Publish
│   │   │   ├── admin/          # Admin pages
│   │   │   ├── student/        # Public Search & View
│   │   │   └── notifications/  # Notification Center
│   │   ├── services/     # API client services
│   │   │   ├── apiClient.ts    # Base HTTP client
│   │   │   ├── authService.ts
│   │   │   ├── syllabusService.ts
│   │   │   ├── fileService.ts
│   │   │   ├── userService.ts
│   │   │   └── notificationService.ts
│   │   ├── types/        # TypeScript type definitions
│   │   └── utils/        # Utility functions
│   ├── package.json
│   └── .env              # Frontend environment variables
│
├── chatbot/              # Standalone chatbot UI (optional)
│
├── docs/                 # Documentation (THIS FOLDER)
│   ├── 00_overview.md    # System overview (THIS FILE)
│   ├── 01_requirements.md
│   ├── 02_architecture.md
│   ├── 03_database_design.md
│   ├── 04_workflow.md
│   ├── 05_backend_design.md
│   ├── 06_frontend_design.md
│   ├── 07_file_storage_supabase.md
│   ├── 08_ai_module.md
│   ├── 09_deployment.md
│   ├── 10_testing.md
│   ├── README.md         # Documentation index
│   ├── demo-users.md     # Demo credentials
│   ├── database-setup-guide.md
│   └── database-quickstart.md
│
├── docker-compose-mssql.yml      # MSSQL Server 2022 (port 14330)
├── docker-compose-supabase.yml   # Supabase self-hosted
├── docker-compose.yml            # Combined stack
└── README.md                     # Main project README
```

---

## 5. Workflow Overview

### 5.1. Workflow States

```
DRAFT → PENDING_REVIEW → PENDING_APPROVAL → APPROVED → PUBLISHED
  ↑           ↓                  ↓             ↑
  └───────────┴──────────────────┘             │
            (Reject)                           │
                                               │
  └────────────────────────────────────────────┘
                (Unpublish)
```

**Mô tả:**
- **DRAFT:** Giảng viên đang soạn thảo, có thể edit và upload files
- **PENDING_REVIEW:** Đã submit, chờ Trưởng khoa duyệt
- **PENDING_APPROVAL:** Trưởng khoa đã duyệt, chờ Phòng Đào tạo duyệt
- **APPROVED:** Phòng Đào tạo đã duyệt, chờ Hiệu trưởng xuất bản
- **PUBLISHED:** Đã xuất bản, công khai cho sinh viên và public

### 5.2. Workflow Transitions (From `SyllabusService.VALID_TRANSITIONS`)

| From State | To State | Allowed Roles | Endpoint |
|------------|----------|---------------|----------|
| DRAFT | PENDING_REVIEW | LECTURER | `POST /syllabi/{id}/submit` |
| PENDING_REVIEW | PENDING_APPROVAL | HOD | `POST /syllabi/{id}/hod-approve` |
| PENDING_REVIEW | DRAFT | HOD | `POST /syllabi/{id}/hod-reject` |
| PENDING_APPROVAL | APPROVED | AA | `POST /syllabi/{id}/aa-approve` |
| PENDING_APPROVAL | PENDING_REVIEW | AA | `POST /syllabi/{id}/aa-reject` |
| APPROVED | PUBLISHED | ADMIN, PRINCIPAL | `POST /syllabi/{id}/publish` |
| PUBLISHED | APPROVED | ADMIN, PRINCIPAL | `POST /syllabi/{id}/unpublish` |

**Enforcement:** All transitions are strictly enforced in `SyllabusService` backend code. Frontend UI reflects these constraints.

### 5.3. Role Permissions Matrix

| Role | Create | Edit (DRAFT) | Submit | HOD Review | AA Review | Publish | View Published | Delete Draft | Upload Files |
|------|--------|--------------|--------|------------|-----------|---------|----------------|--------------|--------------|
| **LECTURER** | ✅ | ✅ (own only) | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ (own) | ✅ (DRAFT only) |
| **HOD** | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| **AA** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **PRINCIPAL** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| **ADMIN** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ (any) | ❌ |
| **STUDENT** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |

---

## 6. API Overview

### Base URL
- **Development:** `http://localhost:9999`
- **API Documentation:** `http://localhost:9999/docs` (Swagger UI)

### Main Endpoint Categories

**Authentication:** `/auth/*`
- `POST /auth/login` - User login
- `POST /auth/register` - User registration (public)
- `GET /auth/me` - Get current user

**Syllabi:** `/syllabi/*` (100+ endpoints total across all categories)
- CRUD operations
- Workflow transitions (submit, approve, reject, publish)
- Version management

**Files:** `/files/*`
- Upload, download (signed URL), rename, replace, delete

**AI:** `/ai/*`
- Summary generation, diff, CLO-PLO suggestions, job tracking

**Chatbot:** `/chatbot/*`
- `POST /chatbot/chat` - Chat with OpenAI proxy

**Users:** `/users/*` (ADMIN only)
- CRUD, role assignment, status management

**Public:** `/public/*` (No auth required for search/view)
- Search, view published, subscribe, feedback

**Notifications:** `/notifications/*`
- List, mark read, delete

### Response Format

All endpoints return standardized JSON:

**Success:**
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

**Error:**
```json
{
  "success": false,
  "message": "Error message",
  "errors": { ... }  // Optional, for validation errors
}
```

---

## 7. Security

- **Authentication:** JWT tokens with expiration
- **Authorization:** Role-based access control (RBAC) enforced at backend
- **Password Hashing:** Bcrypt with salt
- **File Storage:** Private Supabase bucket with signed URLs (time-limited)
- **CORS:** Configured for allowed origins
- **Input Validation:** Marshmallow (backend), zod (frontend)
- **SQL Injection Protection:** SQLAlchemy ORM parameterized queries
- **API Key Protection:** Server-side storage (OpenAI keys never exposed to frontend)

---

## 8. Development Environment

### Prerequisites

- **Python:** 3.8+ (backend)
- **Node.js:** 18+ (frontend)
- **Docker:** For MSSQL Server 2022
- **Supabase:** Self-hosted or cloud (for file storage)
- **OpenAI API Key:** Optional, required for AI/Chatbot features

### Quick Start

1. Xem [09_deployment.md](09_deployment.md) để setup đầy đủ
2. Xem [database-quickstart.md](database-quickstart.md) để setup database nhanh

### Demo Credentials

Xem [demo-users.md](demo-users.md) để biết 6 demo users (một cho mỗi role).

---

## 9. Tài liệu Tham khảo

- **Requirements:** [01_requirements.md](01_requirements.md) - Yêu cầu hệ thống
- **Architecture:** [02_architecture.md](02_architecture.md) - Kiến trúc Clean Architecture
- **Database:** [03_database_design.md](03_database_design.md) - 27 tables schema
- **Workflow:** [04_workflow.md](04_workflow.md) - Chi tiết workflow và transitions
- **Backend:** [05_backend_design.md](05_backend_design.md) - API design, endpoints
- **Frontend:** [06_frontend_design.md](06_frontend_design.md) - React UI, pages, routing
- **File Storage:** [07_file_storage_supabase.md](07_file_storage_supabase.md) - Supabase integration
- **AI Module:** [08_ai_module.md](08_ai_module.md) - AI features, chatbot
- **Deployment:** [09_deployment.md](09_deployment.md) - Setup và deployment guide
- **Testing:** [10_testing.md](10_testing.md) - Test scenarios và verification

---

## 10. Features NOT Implemented

The following features are documented in some places but **NOT implemented in code**:

- ❌ **Email notifications** (SMTP service) - Only in-app notifications exist
- ❌ **Advanced reporting/analytics** - Only basic list/search
- ❌ **Multi-language support (i18n)** - Single language only
- ❌ **Advanced search filters** (department, program, date range) - Keyword search only
- ❌ **Bulk operations** (bulk approve, bulk publish) - Individual operations only

**Note:** These are explicitly marked as "Planned / Not Implemented" to differentiate from actual features.

---

**Hệ thống SMD đã hoàn thiện và sẵn sàng cho demo, đánh giá đồ án, và deployment.**

**Documentation synchronized with source code as of 2026-01-30.**
