# Testing & Verification

**Last Updated:** 2026-02-01

## 1. Mục tiêu

Tài liệu này hướng dẫn cách thức kiểm thử hệ thống SMD để đảm bảo tính ổn định, bảo mật và thẩm mỹ (Premium UI/UX) cho bài tập lớn CNPM.

---

## 2. Manual test checklist (khuyến nghị)

### 2.1. LECTURER (Giảng viên)
- **Workflow:** Tạo draft → Edit nội dung/Section → Upload/Rename/Replace files → AI Summary → Submit for review.
- **Delete Draft:** Chỉ thấy nút Delete ở trang chi tiết của bản Draft do chính mình sở hữu. Xóa xong phải redirect về list.
- **AI Features:** Sử dụng Chatbot Assistant (floating widget), tạo tóm tắt đề cương, và sử dụng gợi ý mapping CLO-PLO.
- **Feedback:** Xem lý do bị reject từ HOD/AA ngay trong dashboard/detail.

### 2.2. HOD (Trưởng bộ môn)
- **Review Queue:** Xem danh sách `PENDING_REVIEW` với đầy đủ tên môn học, giảng viên.
- **Action:** Approve (chuyển sang AA) hoặc Reject (trả về LECTURER kèm lý do).

### 2.3. AA (Phòng đào tạo)
- **Review Queue:** Xem danh sách `PENDING_APPROVAL` (sau khi HOD đã duyệt).
- **Action:** Approve (chuyển sang APPROVED) hoặc Reject (trả về DRAFT cho LECTURER kèm lý do).

### 2.4. PRINCIPAL & ADMIN
- **Publishing:** Xem danh sách `APPROVED` và thực hiện Publish để công khai lên trang chủ.
- **System Settings:** (Admin only) Bật/Tắt File Storage, quản lý người dùng và phân quyền Roles.

### 2.5. STUDENT & PUBLIC
- **Search:** Tìm kiếm đề cương công khai (Subject code, name).
- **View Detail:** Xem nội dung đầy đủ và tải file (signed URL). Không được phép xem bản draft (404).
- **Interaction:** (Auth required) Đăng ký theo dõi (Subscribe) và gửi đánh giá (Feedback) cho đề cương.

### 2.6. Thẩm mỹ & AI (Visual & Assistant)
- **Aesthetics:** Kiểm tra hiệu ứng Hover, Glassmorphism, Micro-animations và Layout Academically Minimal.
- **Chatbot Assistant:** Hoạt động ổn định trên mọi trang nội bộ, hỗ trợ Mode So sánh (Diff) giữa 2 phiên bản.

---

## 3. Automated tests (backend)

Hiện backend có `unittest` trong `backend/src/tests/`.

Khuyến nghị chạy theo scope tests folder để tránh “test discovery” import nhầm scripts:

```powershell
cd backend\src
python -m unittest -q tests.test_ai_rbac
```

---

## 4. Verification Scripts (Categorized)

Cung cấp các công cụ tự động tại `backend/src/scripts/` để kiểm tra nhanh hệ thống:

### 4.1. Setup & Reset
- **`reset_db.py`**: Xóa sạch database và khởi tạo lại toàn bộ (Dành cho bản Clean install).
- **`seed_mvp.py`**: Tạo đầy đủ Roles, Users demo và dữ liệu mẫu (Subject, Program, Syllabus).
- **`apply_constraints.py`**: Bổ sung các Foreign Key constraints có thể bị thiếu khi chạy `create_all()`.

### 4.2. Chẩn đoán & Kết nối
- **`test_connection.py`**: Kiểm tra kết nối tới MSSQL Server.
- **`db_diagnosis.py`**: Báo cáo chi tiết số lượng bảng và dữ liệu hiện có trong Database.
- **`check_supabase.py`**: Kiểm tra cấu hình và kết nối tới Supabase Storage.

### 4.3. Demo Integration (End-to-End)
- **`demo_upload_attachment.sh` / `.ps1`**: Tự động hóa luồng: Login → Create Syllabus → Upload File → List Attachments.

---

## 5. Curl demo (Delete Draft) & API Verification

Yêu cầu cài đặt `jq` để parse JSON:

```bash
# Verify Health Check (Database & Storage)
curl -s http://localhost:9999/files/health | jq

# Luồng xóa bản nháp (Draft Deletion)
# 1) Login lecturer
TOKEN="$(curl -sS -X POST http://localhost:9999/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"lecturer","password":"lecturer123"}' | jq -r '.data.token')"

# 2) Create draft
CREATE="$(curl -sS -X POST http://localhost:9999/syllabi/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"subject_id":1,"program_id":1}')"
SYLLABUS_ID="$(echo "$CREATE" | jq -r '.data.syllabus_id')"
VERSION_ID="$(echo "$CREATE" | jq -r '.data.draft_version_id')"

# 3) Delete draft version
curl -sS -X DELETE "http://localhost:9999/syllabi/$SYLLABUS_ID/versions/$VERSION_ID" \
  -H "Authorization: Bearer $TOKEN"

# 4) Verify deleted (Should return 404 or success message for version deletion)
curl -i -sS "http://localhost:9999/syllabi/$SYLLABUS_ID" -H "Authorization: Bearer $TOKEN"
```