# Quy trình Workflow - Hệ thống SMD

**Last Updated:** 2026-02-01 (Synchronized with `SyllabusService.VALID_TRANSITIONS`)

---

## 1. Tổng quan Workflow

Hệ thống SMD quản lý đề cương qua **5 trạng thái** với **7 transitions** được enforce nghiêm ngặt bởi backend.

### 1.1. Workflow States

| State | Mô tả | Người sở hữu | Edit được? | Upload files? |
|-------|-------|-------------|------------|---------------|
| **DRAFT** | Đang soạn thảo | LECTURER | ✅ (owner only) | ✅ (owner only) |
| **PENDING_REVIEW** | Chờ HOD duyệt | HOD | ❌ | ❌ |
| **PENDING_APPROVAL** | Chờ AA duyệt | AA | ❌ | ❌ |
| **APPROVED** | Đã duyệt, chờ xuất bản | PRINCIPAL/ADMIN | ❌ | ❌ |
| **PUBLISHED** | Đã xuất bản, công khai | Public | ❌ | ❌ |

### 1.2. Workflow Diagram

```
       ┌─────────┐
       │  START  │
       └────┬────┘
            │ LECTURER creates
            ↓
    ┌───────────────┐
    │     DRAFT     │ ←────┐
    │ (editable)    │      │
    └───────┬───────┘      │ HOD rejects
            │ LECTURER      │ or
            │ submits       │ AA rejects to DRAFT
            ↓               │
    ┌───────────────────┐  │
    │  PENDING_REVIEW   │──┘
    │   (HOD review)    │
    └───────┬───────────┘
            │ HOD approves
            ↓
    ┌───────────────────┐
    │ PENDING_APPROVAL  │──┐
    │   (AA review)     │  │ AA rejects
    └───────┬───────────┘  │ (back to DRAFT)
            │ AA approves  │
            ↓              ↓
    ┌────────────────┐
    │    APPROVED    │
    │ (ready to pub) │
    └───────┬────────┘
            │ PRINCIPAL/ADMIN
            │ publishes
            ↓
    ┌────────────────┐
    │   PUBLISHED    │ ←→ (PRINCIPAL/ADMIN can unpublish)
    │   (public)     │
    └────────────────┘
```

---

## 2. Workflow Transitions (Source of Truth)

**Source Code:** `backend/src/services/syllabus_service.py` → `VALID_TRANSITIONS`

| # | From State | To State | Allowed Roles | API Endpoint | HTTP Method |
|---|------------|----------|---------------|--------------|-------------|
| 1 | DRAFT | PENDING_REVIEW | LECTURER | `/syllabi/{id}/submit` | POST |
| 2 | PENDING_REVIEW | PENDING_APPROVAL | HOD | `/syllabi/{id}/hod-approve` | POST |
| 3 | PENDING_REVIEW | DRAFT | HOD | `/syllabi/{id}/hod-reject` | POST |
| 4 | PENDING_APPROVAL | APPROVED | AA | `/syllabi/{id}/aa-approve` | POST |
| 5 | PENDING_APPROVAL | DRAFT | AA | `/syllabi/{id}/aa-reject` | POST |
| 6 | APPROVED | PUBLISHED | ADMIN, PRINCIPAL | `/syllabi/{id}/publish` | POST |
| 7 | PUBLISHED | APPROVED | ADMIN, PRINCIPAL | `/syllabi/{id}/unpublish` | POST |

**Enforcement:**
- All transitions are validated in `SyllabusService.validate_transition(from_status, to_status, role)`
- Invalid transitions return HTTP 403 Forbidden or 400 Bad Request
- Role enforcement uses `@role_required` decorator at API layer

---

## 3. Kịch bản theo Role

### 3.1. LECTURER (Giảng viên)

**Nhiệm vụ:** Tạo và quản lý đề cương riêng của mình

**Kịch bản luồng hoàn chỉnh:**

1. **Login** (`POST /auth/login`)
   - Username: `lecturer`
   - Password: `lecturer123` (demo)

2. **Tạo đề cương draft** (`POST /syllabi`)
   ```json
   {
     "subject_id": 1,
     "program_id": 1,
     "title": "Introduction to Computer Science",
     "description": "Course description...",
     "credit_hours": 3,
     "learning_objectives": "Students will learn..."
   }
   ```
   → Hệ thống tạo syllabus với status = `DRAFT`

3. **Chỉnh sửa draft** (`PUT /syllabi/{id}`)
   - Chỉ được sửa khi status = `DRAFT`
   - Chỉ owner (lecturer tạo ra) mới sửa được

4. **Upload file đính kèm** (`POST /files/upload`)
   - Upload PDF hoặc DOCX
   - Chỉ được upload khi status = `DRAFT`
   - Có thể rename/replace/delete file (chỉ trong DRAFT)

5. **Submit for review** (`POST /syllabi/{id}/submit`)
   - Chuyển DRAFT → PENDING_REVIEW
   - Sau khi submit, không thể edit hoặc upload file nữa
   - HOD sẽ nhận notification

6. **Nếu bị rejected:**
   - HOD reject: Status quay về `DRAFT`
   - LECTURER có thể edit lại và submit lại

**Quyền hạn:**
- ✅ Tạo syllabus mới
- ✅ Edit syllabus riêng (chỉ DRAFT)
- ✅ Upload/manage files (chỉ DRAFT)
- ✅ View và download files
- ✅ Submit for review
- ✅ Delete draft version (own syllabus, DRAFT only)
- ✅ **View Feedback & Rejections:** Xem lý do bị reject từ HOD/AA và feedback từ sinh viên tại endpoint `GET /syllabi/{id}/feedback`
- ❌ Không thể approve/reject
- ❌ Không thể publish

---

### 3.2. HOD (Head of Department - Trưởng khoa)

**Nhiệm vụ:** Duyệt đề cương cấp khoa

**Kịch bản:**

1. **Login** (`POST /auth/login`)
   - Username: `hod`
   - Password: `hod123`

2. **Xem danh sách pending reviews** (`GET /syllabi/pending-reviews`)
   - Liệt kê tất cả syllabi với status = `PENDING_REVIEW`
   - Filter theo department (nếu có)
   - **UI Update:** Hiển thị rõ tên Môn học, Chương trình và Giảng viên để HOD dễ dàng nhận diện thay vì tra cứu ID.

3. **Xem chi tiết syllabus** (`GET /syllabi/{id}`)
   - Xem nội dung đề cương
   - Xem files đính kèm
   - Xem review history

4. **Download files** (`GET /files/{id}/signed-url`)
   - Lấy signed URL để download file
   - Kiểm tra nội dung đề cương

5. **Quyết định:**
   
   a) **Approve** (`POST /syllabi/{id}/hod-approve`)
      - Request body có thể chứa comment (optional)
      - Chuyển PENDING_REVIEW → PENDING_APPROVAL
      - AA nhận notification
   
   b) **Reject** (`POST /syllabi/{id}/hod-reject`)
      - Request body:
        ```json
        {
          "comment": "Lý do từ chối: Nội dung chưa đầy đủ..."
        }
        ```
      - Chuyển PENDING_REVIEW → DRAFT
      - LECTURER nhận notification và có thể sửa lại

**Quyền hạn:**
- ✅ Xem danh sách pending reviews
- ✅ Approve syllabi (PENDING_REVIEW → PENDING_APPROVAL)
- ✅ Reject syllabi (PENDING_REVIEW → DRAFT)
- ✅ View và download files
- ❌ Không thể tạo hoặc edit syllabus
- ❌ Không thể publish

---

### 3.3. AA (Academic Affairs - Phòng Đào tạo)

**Nhiệm vụ:** Duyệt đề cương cấp phòng (level 2 approval)

**Kịch bản:**

1. **Login** (`POST /auth/login`)
   - Username: `aa`
   - Password: `aa123`

2. **Xem danh sách pending approvals** (`GET /syllabi/pending-approvals`)
   - Liệt kê syllabi với status = `PENDING_APPROVAL`
   - Đã được HOD approve

3. **Review syllabus** (`GET /syllabi/{id}`)
   - Review nội dung
   - Kiểm tra compliance với quy định của trường

4. **Quyết định:**
   
   a) **Approve** (`POST /syllabi/{id}/aa-approve`)
      - Chuyển PENDING_APPROVAL → APPROVED
      - PRINCIPAL nhận notification để publish
   
   b) **Reject** (`POST /syllabi/{id}/aa-reject`)
      - Request body:
        ```json
        {
          "comment": "Cần chỉnh sửa theo quy định XYZ..."
        }
        ```
      - Chuyển PENDING_APPROVAL → DRAFT
      - LECTURER nhận notification để sửa lại

**Quyền hạn:**
- ✅ Xem danh sách pending approvals
- ✅ Approve syllabi (PENDING_APPROVAL → APPROVED)
- ✅ Reject syllabi (PENDING_APPROVAL → DRAFT)
- ❌ Không thể edit hoặc tạo syllabus
- ❌ Không thể publish trực tiếp

---

### 3.4. PRINCIPAL (Hiệu trưởng)

**Nhiệm vụ:** Xuất bản hoặc gỡ xuất bản đề cương

**Kịch bản:**

1. **Login** (`POST /auth/login`)
   - Username: `principal`
   - Password: `principal123`

2. **Xem danh sách approved syllabi** (`GET /syllabi/approved`)
   - Liệt kê syllabi với status = `APPROVED`
   - Đã được cả HOD và AA approve

3. **Review syllabus** (`GET /syllabi/{id}`)
   - Final review trước khi publish

4. **Publish** (`POST /syllabi/{id}/publish`)
   - Chuyển APPROVED → PUBLISHED
   - Syllabus trở thành public
   - Sinh viên và public có thể search và xem

5. **Unpublish (nếu cần)** (`POST /syllabi/{id}/unpublish`)
   - Chuyển PUBLISHED → APPROVED
   - Gỡ khỏi public view
   - Use case: Phát hiện lỗi sau khi publish

**Quyền hạn:**
- ✅ Publish syllabi (APPROVED → PUBLISHED)
- ✅ Unpublish syllabi (PUBLISHED → APPROVED)
- ✅ View all syllabi
- ❌ Không thể edit nội dung syllabus

---

### 3.5. ADMIN (Quản trị viên hệ thống)

**Nhiệm vụ:** Quản lý users, roles và cấu hình hệ thống

**Kịch bản User Management:**

1. **Login** (`POST /auth/login`)
   - Username: `admin`
   - Password: `admin123`

2. **Quản lý users:**
   - List users: `GET /users`
   - Create user: `POST /users`
   - Update user status: `PUT /users/{id}/status`
   - Delete user: `DELETE /users/{id}` (**ADMIN only** - enforced by `@role_required('ADMIN')`)

3. **Quản lý roles:**
   - Get user roles: `GET /users/{id}/roles`
   - Assign role: `POST /users/{id}/roles`
     ```json
     {
       "role_name": "LECTURER"
     }
     ```
   - Remove role: `DELETE /users/{id}/roles/{role_name}`

4. **Publishing management:**
   - ADMIN cũng có thể publish/unpublish giống PRINCIPAL
   - `POST /syllabi/{id}/publish`
   - `POST /syllabi/{id}/unpublish`

5. **Delete draft versions:**
   - ADMIN có thể delete draft version của bất kỳ user nào
   - `DELETE /syllabi/{syllabus_id}/versions/{version_id}`

**Quyền hạn:**
- ✅ Full user management (CRUD users, roles)
- ✅ Publish/unpublish syllabi
- ✅ Delete any draft version
- ✅ View all data
- ❌ Không thể tạo hoặc edit syllabus content

---

### 3.6. STUDENT (Sinh viên) & Public

**Nhiệm vụ:** Xem đề cương đã xuất bản, đăng ký nhận thông báo

**Kịch bản (Public - không cần login):**

1. **Search published syllabi** (`GET /public/syllabi/search?query=computer`)
   - Tìm kiếm theo keyword trong subject code, name, syllabus title
   - Chỉ trả về syllabi với status = `PUBLISHED`

2. **View syllabus detail** (`GET /public/syllabi/{id}`)
   - Xem nội dung đầy đủ
   - Download files đính kèm (qua signed URL)

**Kịch bản (Authenticated STUDENT):**

1. **Login** (`POST /auth/login`)
   - Username: `student`
   - Password: `student123`

2. **Subscribe to syllabus** (`POST /public/syllabi/{id}/subscribe`)
   - Đăng ký nhận notification khi syllabus cập nhật
   - Unsubscribe: (endpoint tương tự hoặc toggle)

3. **Submit feedback** (`POST /public/syllabi/{id}/feedback`)
   ```json
   {
     "rating": 5,
     "comment": "Đề cương rất rõ ràng và chi tiết!"
   }
   ```

**Quyền hạn:**
- ✅ Search và view published syllabi (no auth required)
- ✅ Subscribe to updates (auth required)
- ✅ Submit feedback (auth required)
- ❌ Không thể xem syllabi chưa published
- ❌ Không có quyền approve/edit

---

## 4. File Management trong Workflow

### 4.1. Upload Files (DRAFT only)

**Endpoint:** `POST /files/upload`

**Authorization:**
- Authenticated user
- Must be LECTURER role
- Must be owner of the syllabus
- Syllabus version must be in **DRAFT** status

**Request:**
```http
POST /files/upload
Content-Type: multipart/form-data

version_id=123
file=<binary PDF or DOCX>
display_name=Lecture01-Introduction.pdf
```

**Allowed file types:** PDF, DOCX, DOC only

**Response:**
```json
{
  "success": true,
  "data": {
    "file_id": 456,
    "display_name": "Lecture01-Introduction.pdf",
    "file_type": "application/pdf",
    "uploaded_at": "2026-01-29T12:00:00Z"
  }
}
```

### 4.2. File Mutations (DRAFT only)

**Rename:** `PATCH /files/{id}/rename` (owner, DRAFT only)  
**Replace:** `POST /files/{id}/replace` (owner, DRAFT only)  
**Delete:** `DELETE /files/{id}` (owner, DRAFT only)

**Constraint:** Tất cả file operations chỉ được thực hiện khi syllabus version ở **DRAFT** status.

### 4.3. Download Files (All states)

**Endpoint:** `GET /files/{id}/signed-url`

**Authorization based on workflow state:**
- DRAFT: Owner only
- PENDING_REVIEW: HOD + owner
- PENDING_APPROVAL: AA + HOD + owner
- APPROVED: PRINCIPAL + ADMIN + AA + HOD + owner
- PUBLISHED: **Public** (all authenticated users)

**Response:**
```json
{
  "success": true,
  "data": {
    "signed_url": "https://supabase.co/storage/...",
    "expires_at": "2026-01-29T13:00:00Z"
  }
}
```

Signed URL có thời hạn (default: 1 hour).

---

## 5. Notifications trong Workflow

### 5.1. Khi nào notifications được gửi?

Notifications được tạo **best-effort** (không bao giờ fail workflow chính):

| Event | Recipients |
|-------|------------|
| LECTURER submits (DRAFT → PENDING_REVIEW) | All HODs |
| HOD approves (→ PENDING_APPROVAL) | All AAs |
| HOD rejects (→ DRAFT) | Syllabus owner (LECTURER) |
| AA approves (→ APPROVED) | All PRINCIPALs, ADMINs |
| AA rejects (→ DRAFT) | Syllabus owner (LECTURER) |
| PRINCIPAL publishes (→ PUBLISHED) | Syllabus subscribers + owner |
| Syllabus updated after published | All subscribers |

### 5.2. Xem notifications

**Endpoint:** `GET /notifications?limit=20&offset=0&unread_only=true`

**Mark as read:** `POST /notifications/read` với `noti_ids=[1,2,3]`

---

## 6. View Feedback & Rejection Reasons (New)

Lecturer có thể theo dõi lý do tại sao đề cương bị từ chối hoặc xem góp ý của sinh viên thông qua endpoint tập trung.

### 6.1. Endpoint: `GET /syllabi/{id}/feedback`

**Đối tượng sử dụng:** Lecturer (owner), HOD, AA, Admin, Principal.

**Dữ liệu trả về:**
Danh sách các "comment" được sắp xếp theo thời gian mới nhất, bao gồm:
- **REJECT_BY_HOD / REJECT_BY_AA:** Lý do từ chối từ các cấp duyệt.
- **STUDENT_FEEDBACK:** Góp ý, đánh giá từ sinh viên (đối với bản đã công bố).

**Ví dụ response:**
```json
{
  "success": true,
  "data": [
    {
      "type": "REJECT_BY_AA",
      "author": "Nguyễn Văn AA",
      "content": "Cần bổ sung thêm tài liệu tham khảo năm 2023.",
      "created_at": "2026-01-31T10:00:00Z",
      "version_no": 1
    },
    {
      "type": "STUDENT_FEEDBACK",
      "author": "Trần Văn Sinh Viên",
      "content": "Mục tiêu môn học hơi khó hiểu.",
      "rating": 4,
      "created_at": "2026-01-30T15:30:00Z",
      "version_no": 1
    }
  ]
}
```

---

## 7. AI Features trong Workflow

### 6.1. AI Summary

**Endpoint:** `POST /ai/summary`

**Request:**
```json
{
  "version_id": 123
}
```

**Authorization:** `@ai_auth_required` - Internal AI token or AI permission

**Use case:**
- Tự động tạo summary cho syllabus version
- Chạy asynchronously, trả về `job_id`
- Check kết quả: `GET /ai/jobs/{job_id}`

### 6.2. AI Diff

**Endpoint:** `POST /ai/diff`

**Request:**
```json
{
  "version_id_a": 123,
  "version_id_b": 124
}
```

**Use case:**
- So sánh 2 versions của syllabus
- Highlight changes với AI interpretation

### 6.3. CLO-PLO Suggestions

**Endpoint:** `POST /ai/clo-plo-suggest`

**Request:**
```json
{
  "version_id": 123
}
```

**Use case:**
- AI phân tích learning outcomes
- Gợi ý mapping giữa CLO (Course Learning Outcomes) và PLO (Program Learning Outcomes)

**Note:** Tất cả AI features require `OPENAI_API_KEY` in backend `.env`. Nếu không có, trả về HTTP 503 Service Unavailable.

---

## 8. Edge Cases & Error Handling

### 8.1. Invalid Transitions

**Attempt:** LECTURER tries to approve own syllabus

**Response:** HTTP 403 Forbidden
```json
{
  "success": false,
  "message": "Invalid workflow transition or insufficient permissions"
}
```

### 8.2. Edit Non-DRAFT Syllabus

**Attempt:** `PUT /syllabi/{id}` when status = PENDING_REVIEW

**Response:** HTTP 409 Conflict
```json
{
  "success": false,
  "message": "Cannot edit syllabus in non-DRAFT status"
}
```

### 8.3. Upload File in Non-DRAFT

**Attempt:** Upload file when status = PUBLISHED

**Response:** HTTP 409 Conflict
```json
{
  "success": false,
  "message": "File mutations only allowed in DRAFT status"
}
```

### 8.4. Delete Published Syllabus

**Attempt:** `DELETE /syllabi/{id}` when status = PUBLISHED

**Response:** HTTP 409 Conflict (delete version endpoint) or HTTP 403 (delete syllabus not supported)

**Solution:** Must unpublish first (PRINCIPAL/ADMIN), then optionally delete draft.

---

## 9. Summary: Workflow Best Practices

1. **Test với demo users:** Sử dụng 6 demo accounts để test toàn bộ workflow (xem `demo-users.md`)

2. **Enforce ở backend:** Frontend UI chỉ hỗ trợ, nhưng all enforcement logic ở backend service layer

3. **Idempotent operations:** Submit, approve, reject có thể gọi nhiều lần an toàn (backend check current state)

4. **Audit trail:** Tất cả transitions được log vào `audit_log` table và `workflow_action` table

5. **Notifications best-effort:** Không bao giờ để notification failure làm fail workflow chính

6. **File constraints:** Chỉ DRAFT mới mutate được files - điều này enforce data integrity

---

**Workflow documentation synchronized with source code as of 2026-02-01.**

**Source:** `backend/src/services/syllabus_service.py` → `VALID_TRANSITIONS`
