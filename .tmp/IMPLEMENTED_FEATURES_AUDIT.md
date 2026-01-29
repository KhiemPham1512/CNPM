# SMD PROJECT - IMPLEMENTED FEATURES AUDIT
## Code-Driven Feature Extraction (2026-01-29)

**Purpose:** This document lists ONLY features that are ACTUALLY implemented in the codebase.
This serves as the source of truth for updating formal documentation.

---

## 1. AUTHENTICATION & AUTHORIZATION

### 1.1 Authentication Endpoints (auth_controller.py)
- **POST /auth/login** - User login with username/password → returns JWT token
- **POST /auth/register** - Public user registration
- **GET /auth/me** - Get current authenticated user info (requires JWT)

### 1.2 Role-Based Access Control (RBAC)
**6 Roles Defined** (in SyllabusService and across codebase):
1. **ADMIN** - System administrator
2. **LECTURER** - Creates and manages syllabi
3. **HOD** - Head of Department (reviews syllabi)
4. **AA** - Academic Affairs (approves syllabi)
5. **PRINCIPAL** - Principal (publishes syllabi, final authority)
6. **STUDENT** - Views published syllabi, subscribes, gives feedback

**Authorization Decorators** (authz.py):
- `@token_required` - Requires valid JWT token
- `@role_required('ROLE1', 'ROLE2', ...)` - Requires one of the specified roles
- `@permission_required('PERM1', ...)` - Requires specific permissions (for AI endpoints)
- `@ai_auth_required(...)` - Special auth for AI service (internal token OR user permissions)

---

## 2. SYLLABUS MANAGEMENT

### 2.1 Syllabus Workflow States
Defined in `SyllabusService`:
1. **DRAFT** - Initial state, editable by lecturer
2. **PENDING_REVIEW** - Submitted for HOD review
3. **PENDING_APPROVAL** - HOD approved, waiting for AA approval
4. **APPROVED** - AA approved, ready for publishing
5. **PUBLISHED** - Published by Principal/Admin, public-facing

### 2.2 Workflow Transitions & Role Permissions
From `SyllabusService.VALID_TRANSITIONS`:
```python
DRAFT → PENDING_REVIEW (LECTURER only)
PENDING_REVIEW → PENDING_APPROVAL (HOD only - approve)
PENDING_REVIEW → DRAFT (HOD only - reject)
PENDING_APPROVAL → APPROVED (AA only - approve)
PENDING_APPROVAL → PENDING_REVIEW (AA only - reject)
APPROVED → PUBLISHED (ADMIN or PRINCIPAL only)
PUBLISHED → APPROVED (ADMIN or PRINCIPAL only - unpublish)
```

### 2.3 Syllabus API Endpoints (syllabus_controller.py)

**Lecturer Actions:**
- **POST /syllabi** - Create draft syllabus (LECTURER only)
- **PUT /syllabi/{id}** - Update draft syllabus (owner only, DRAFT status only)
- **POST /syllabi/{id}/submit** - Submit for review (DRAFT → PENDING_REVIEW)
- **DELETE /syllabi/{id}/versions/{version_id}** - Delete draft version (owner or ADMIN, DRAFT only)

**HOD Actions:**
- **GET /syllabi/pending-reviews** - List syllabi in PENDING_REVIEW (HOD role required)
- **POST /syllabi/{id}/hod-approve** - HOD approve (PENDING_REVIEW → PENDING_APPROVAL)
- **POST /syllabi/{id}/hod-reject** - HOD reject (PENDING_REVIEW → DRAFT)

**AA Actions:**
- **GET /syllabi/pending-approvals** - List syllabi in PENDING_APPROVAL (AA role required)
- **POST /syllabi/{id}/aa-approve** - AA approve (PENDING_APPROVAL → APPROVED)
- **POST /syllabi/{id}/aa-reject** - AA reject (PENDING_APPROVAL → PENDING_REVIEW)

**Principal/Admin Actions:**
- **GET /syllabi/approved** - List approved syllabi (PRINCIPAL/ADMIN roles)
- **POST /syllabi/{id}/publish** - Publish syllabus (APPROVED → PUBLISHED, PRINCIPAL/ADMIN only)
- **POST /syllabi/{id}/unpublish** - Unpublish syllabus (PUBLISHED → APPROVED, PRINCIPAL/ADMIN only)

**General Actions:**
- **GET /syllabi** - List all syllabi (or filter by owner with `?mine=true`)
- **GET /syllabi/{id}** - Get syllabus detail
- **GET /syllabi/{id}/versions** - List versions for a syllabus (filtered by access policy)
- **GET /syllabi/versions/{version_id}** - Get specific version detail

### 2.4 Syllabus Versioning
- Each syllabus can have multiple versions (SyllabusVersion model)
- `current_version_id` points to the active version
- Versions track: `workflow_status`, `created_by`, `created_at`, `title`, `description`, etc.
- Deleting a draft version is allowed only for DRAFT status and current version

---

## 3. FILE STORAGE (Supabase)

### 3.1 File Controller Endpoints (file_controller.py)
- **GET /files/health** - Check fileStorage configuration status
- **POST /files/upload** - Upload file (PDF/DOCX) for a syllabus version
- **GET /files/{id}/signed-url** - Get signed URL for download
- **GET /files/{id}** - Get file metadata
- **GET /files/by-version/{version_id}** - List all files for a version
- **PATCH /files/{id}/rename** - Rename file display name (LECTURER owner, DRAFT only)
- **POST /files/{id}/replace** - Replace file content (LECTURER owner, DRAFT only)
- **DELETE /files/{id}** - Delete file (LECTURER owner, DRAFT only)

### 3.2 File Storage Policy
- **Allowed formats:** PDF, DOCX, DOC
- **Storage:** Supabase Storage (configurable via `FILE_STORAGE_ENABLED` env var)
- **Metadata:** Stored in MSSQL `file_asset` table
- **Authorization:** 
  - Upload/rename/replace/delete only for LECTURER who owns the syllabus
  - Only allowed when version status is DRAFT
  - Download requires appropriate role access based on workflow status

---

## 4. AI FEATURES

### 4.1 AI Module Endpoints (ai_controller.py)
**AI Service Authentication:** Uses `@ai_auth_required` - accepts internal AI token OR user with AI permissions

- **POST /ai/summary** - Generate AI summary for a syllabus version (AI_SERVICE only)
- **POST /ai/diff** - Generate AI diff between two versions (AI_SERVICE only)
- **POST /ai/clo-plo-suggest** - Suggest CLO-PLO mapping (AI_SERVICE only)
- **GET /ai/jobs/{job_id}** - Get AI job status (requester or ADMIN/PRINCIPAL)

### 4.2 AI Job Tracking
- AI jobs are tracked in `ai_job` table
- Job statuses: PENDING, IN_PROGRESS, COMPLETED, FAILED
- Results stored in `ai_summary` table

### 4.3 AI Configuration
- Requires `OPENAI_API_KEY` environment variable
- Configurable model via `OPENAI_MODEL` (default: gpt-4o-mini)
- If not configured, endpoints return 503 Service Unavailable

---

## 5. CHATBOT

### 5.1 Chatbot Endpoint  (chatbot_controller.py)
- **POST /chatbot/chat** - Proxy chat request to OpenAI ChatGPT (NO authentication required for now)
- Accepts conversation history in format: `[{role: "user"|"model", text: "..."}]`
- Returns chatbot response text
- Server-side proxy prevents CORS issues and hides API key

### 5.2 Chatbot Configuration
- Requires `OPENAI_API_KEY` environment variable
- Uses `OPENAI_MODEL` (default: gpt-4o-mini)
- If not configured, returns 503 Service Unavailable

---

## 6. PUBLIC/STUDENT FEATURES

### 6.1 Public Endpoints (public_controller.py)
**No authentication required:**
- **GET /public/syllabi/search?query={keyword}** - Search published syllabi by subject code/name

**Authentication required:**
- **GET /public/syllabi/{id}** - Get published syllabus detail (public, no auth required)
- **POST /public/syllabi/{id}/subscribe** - Subscribe to syllabus updates (authenticated users)
- **POST /public/syllabi/{id}/feedback** - Submit feedback (authenticated users)

### 6.2 Subscription & Feedback
- Users can subscribe to syllabi to receive notifications on updates
- Feedback tracked in `feedback` table with rating and comment
- Subscriptions tracked in `subscription` table

---

## 7. NOTIFICATIONS

### 7.1 Notification Endpoints (notification_controller.py)
- **GET /notifications** - List notifications for current user (with pagination, unread filter)
- **POST /notifications/read** - Mark notification(s) as read
- **DELETE /notifications/{id}** - Delete notification

### 7.2 Notification Service (notification_service.py)
Creates notifications for:
- Individual users
- Multiple users
- Users by role (e.g., all HODs)
- Syllabus subscribers

Notifications are best-effort and never fail workflow transitions.

---

## 8. USER MANAGEMENT

### 8.1 User Endpoints (user_controller.py)
**All require ADMIN role:**
- **GET /users** - List all users
- **GET /users/{id}** - Get user by ID
- **POST /users** - Create new user (ADMIN only)
- **PUT /users/{id}/status** - Update user status (active/inactive) (ADMIN only)
- **DELETE /users/{id}** - Delete user (ADMIN only)
- **GET /users/{id}/roles** - Get user roles (ADMIN only)
- **POST /users/{id}/roles** - Assign role to user (ADMIN only)
- **DELETE /users/{id}/roles/{role_name}** - Remove role from user (ADMIN only)

---

## 9. DATABASE SCHEMA

### 9.1 Core Tables (infrastructure/models/)
1. **user** - Users table
2. **role** - Roles (6 predefined: ADMIN, LECTURER, HOD, AA, PRINCIPAL, STUDENT)
3. **user_role** - User-role assignments (many-to-many)
4. **permission** - Permissions table
5. **role_permission** - Role-permission mapping (many-to-many)
6. **syllabus** - Syllabus header (subject_id, program_id, owner_lecturer_id, current_version_id, lifecycle_status)
7. **syllabus_version** - Syllabus versions (workflow_status, title, description, learning_objectives, etc.)
8. **syllabus_section** - Syllabus content sections
9. **file_asset** - File metadata (Supabase path, display_name, file_type, etc.)
10. **subject** - Subjects/courses
11. **program** - Academic programs
12. **department** - Departments
13. **notification** - User notifications
14. **subscription** - Syllabus subscriptions
15. **feedback** - User feedback on syllabi
16. **ai_job** - AI processing jobs
17. **ai_summary** - AI-generated summaries
18. **clo** - Course Learning Outcomes
19. **plo** - Program Learning Outcomes
20. **clo_plo_map** - CLO-PLO mappings
21. **assessment_item** - Assessment items
22. **review_round** - Review rounds for workflow
23. **review_comment** - Review comments
24. **workflow_action** - Workflow action history
25. **audit_log** - Audit trail
26. **system_setting** - System settings
27. **subject_relation** - Subject prerequisites/corequisites

### 9.2 Key Relationships
- Syllabus → Subject (many-to-one)
- Syllabus → Program (many-to-one)
- Syllabus → User (owner_lecturer_id, many-to-one)
- Syllabus → SyllabusVersion (current_version_id, one-to-one)
- Syllabus → SyllabusVersion (versions, one-to-many)
- SyllabusVersion → FileAsset (one-to-many)
- SyllabusVersion → CLO (one-to-many)
- CLO → PLO (many-to-many via clo_plo_map)

---

## 10. FRONTEND PAGES

### 10.1 Implemented Pages (frontend/src/features/)

**Authentication:**
- LoginPage - User login
- RegisterPage - User registration

**Dashboard:**
- DashboardPage - Main dashboard (role-based)

**Syllabi (Lecturer):**
- SyllabusListPage - List my syllabi
- SyllabusCreatePage - Create new draft
- SyllabusEditPage - Edit draft syllabus
- SyllabusDetailPage - View syllabus detail
- SyllabusComparePage - Compare syllabus versions

**HOD Review:**
- HodReviewQueuePage - List pending reviews
- HodReviewDetailPage - Review detail with approve/reject

**AA Review:**
- AaReviewQueuePage - List pending approvals
- AaReviewDetailPage - Approval detail with approve/reject

**Principal Publishing:**
- PrincipalReviewQueuePage - List approved syllabi
- PrincipalReviewDetailPage - View and publish syllabi

**Admin:**
- UserManagementPage - Manage users and roles
- PublishingManagementPage - Manage published syllabi
- SystemSettingsPage - System configuration

**Student/Public:**
- PublicSearchPage - Search published syllabi
- PublicSyllabusPage - View published syllabus detail

**Notifications:**
- NotificationCenterPage - View and manage notifications

---

## 11. DEPLOYMENT & CONFIGURATION

### 11.1 Docker Compose Files
- **docker-compose-mssql.yml** - MSSQL Server 2022 (port 14330)
- **docker-compose-supabase.yml** - Supabase self-hosted stack
- **docker-compose.yml** - Combined stack

### 11.2 Environment Variables (.env.example)
**Database:**
- `DATABASE_URI` - MSSQL connection string

**File Storage:**
- `FILE_STORAGE_ENABLED` - Enable/disable file uploads (true/false)
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `SUPABASE_BUCKET_NAME` - Storage bucket name (default: syllabus-files)

**AI:**
- `OPENAI_API_KEY` - OpenAI API key
- `OPENAI_MODEL` - Model to use (default: gpt-4o-mini)
- `INTERNAL_AI_TOKEN` - Internal token for AI service authentication

**Authentication:**
- `SECRET_KEY` - JWT secret key
- `JWT_ALGORITHM` - JWT algorithm (default: HS256)

**CORS:**
- `CORS_ORIGINS` - Allowed CORS origins (comma-separated)

---

## 12. TESTING

### 12.1 Test Scripts (backend/src/scripts/)
- `seed_demo.py` - Seed database with 6 demo users (one per role)
- `test_delete.py` - Test user deletion permissions
- `test_get_roles.py` - Test getting user roles
- `cleanup_test_users.py` - Clean up test users
- `db_diagnosis.py` - Database health check
- `test_connection.py` - Test database connection
- `check_schema.py` - Verify schema matches models
- `verify_data.sql` - SQL verification queries

### 12.2 Demo Users (from seed_demo.py)
1. admin / admin123 (ADMIN)
2. lecturer / lecturer123 (LECTURER)
3. hod / hod123 (HOD)
4. aa / aa123 (AA)
5. principal / principal123 (PRINCIPAL)
6. student / student123 (STUDENT)

---

## 13. NOT IMPLEMENTED / PLANNED FEATURES

Based on code review, the following are mentioned in docs but NOT fully implemented:

### 13.1 Email Notifications
- Email service is NOT implemented
- Notifications exist only in database, no actual email sending

### 13.2 Advanced Reporting
- No reporting endpoints beyond basic list/search
- No analytics dashboard

### 13.3 Multi-language Support
- No i18n implementation found

### 13.4 Advanced Search Filters
- Public search is basic keyword search only
- No advanced filters (department, program, date range, etc.)

### 13.5 Bulk Operations
- No bulk approve/reject/publish endpoints
- No bulk user management

---

## 14. SYSTEM CONSTRAINTS & LIMITATIONS

### 14.1 File Upload Constraints
- Maximum file size: Not explicitly limited in code (Supabase defaults apply)
- File types: PDF, DOCX, DOC only
- File operations only allowed in DRAFT status
- File storage can be disabled via env var (returns 503)

### 14.2 AI Constraints
- AI endpoints require OPENAI_API_KEY configuration
- If not set, returns 503 Service Unavailable
- AI jobs are asynchronous but implementation details not fully visible

### 14.3 Workflow Constraints
- Workflow transitions are strictly enforced by VALID_TRANSITIONS map
- Cannot skip workflow steps
- Cannot edit syllabus in non-DRAFT status
- Delete version only allowed for DRAFT status and current version

---

**END OF AUDIT**

This document is the authoritative source of what is ACTUALLY implemented.
Use this to update formal documentation in docs/*.md files.
