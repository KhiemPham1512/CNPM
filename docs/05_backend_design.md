# Backend Design (Flask API)

## 1. Tổng quan

Backend SMD là REST API viết bằng **Flask**, theo hướng “Clean Architecture / layered”.

- **Entry point**: `backend/src/app.py`
- **Swagger UI**: `/docs`
- **OpenAPI JSON**: `/swagger.json`

---

## 2. Cấu trúc thư mục chính

- `backend/src/api/`
  - `controllers/`: HTTP handlers (Blueprint)
  - `schemas/`: Marshmallow schemas
  - `responses.py`: chuẩn hóa response format
  - `middleware.py`: error handlers + request logging
  - `utils/authz.py`: JWT + RBAC utilities
  - `routes.py`: register blueprints
- `backend/src/services/`: business/application services (transaction boundary)
- `backend/src/domain/`: domain models/interfaces/constants/exceptions
- `backend/src/infrastructure/`: SQLAlchemy models, repositories, external services (Supabase)
  - `repositories/syllabus_repository.py`: Eagerly loads `subject`, `program`, and `owner` to provide descriptive names instead of just IDs.

---

## 3. Data Enhancement (Names vs IDs)

Tất cả syllabus responses đều được bổ sung các trường hiển thị thân thiện:
- `subject_name`: Tên môn học
- `program_name`: Tên chương trình đào tạo
- `owner_name`: Tên giảng viên sở hữu
Các trường này được tự động map từ quan hệ trong cơ sở dữ liệu qua `SyllabusResponseSchema`.

---

## 4. Response format chuẩn

Backend chuẩn hóa response qua `api/responses.py`:
- `success_response(...)`
- `error_response(...)`
- `not_found_response(...)`
- `validation_error_response(...)`

---

## 4. Authentication & Authorization

### 4.1. JWT
- Decorator: `@token_required` (đọc Authorization header)

### 4.2. RBAC theo role
- Decorator: `@role_required(...)`
- Roles nghiệp vụ chính: `ADMIN`, `LECTURER`, `HOD`, `AA`, `PRINCIPAL`, `STUDENT`

### 4.3. Policy “published-only” cho Student
Một số endpoint trả **404** cho Student khi truy cập unpublished để tránh leak existence.

---

## 5. File Storage (Supabase)

- Backend dùng `SUPABASE_SERVICE_ROLE_KEY` để thao tác Storage (server-side).
- Frontend **không** gọi Supabase trực tiếp.
- Endpoint health check: `GET /files/health`

---

## 6. AI / Chatbot (server-side proxy)

- Chatbot proxy endpoint: `POST /chatbot/chat` (gọi OpenAI từ server).
- (Optional) AI endpoints cho summary/diff/CLO–PLO: nhóm `/ai/*` (yêu cầu permission nội bộ).
- **Feedback & Rejections**: `GET /syllabi/{id}/feedback` (Xem tập trung feedback sinh viên và lý do reject).

