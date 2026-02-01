# Testing & Verification

## 1. Mục tiêu

Tài liệu mô tả cách kiểm thử để demo ổn định (CNPM).

---

## 2. Manual test checklist (khuyến nghị)

### 2.1. Lecturer
- Login
- Create draft
- Edit draft
- Delete draft (Owner + DRAFT only)
  - Vào `Syllabus Detail` của draft → thấy nút **Delete Draft**
  - Click → confirm modal “Delete draft?” → chọn Delete
  - Verify redirect về danh sách syllabi và draft không còn tồn tại (GET `/syllabi/:id` trả 404 hoặc UI list không còn item)
- Attachments (nếu Supabase enabled)
  - Verify tab/section “Attachments” hiển thị ở `Syllabus Detail` và `Syllabus Edit`
  - Owner + DRAFT + LECTURER: thấy UI upload (button + drag&drop), upload được `.pdf/.doc/.docx` <= 20MB
  - Upload file sai định dạng hoặc > 20MB: thấy message lỗi thân thiện
  - Delete attachment: chỉ hiện nút Delete khi Owner + DRAFT; delete xong list refresh
  - Download attachment: mở signed URL (tab mới)
  - Storage disabled: thấy banner “File storage is disabled” + hướng dẫn bật `FILE_STORAGE_ENABLED=true` trong `backend/.env` và restart backend
- Submit for review

### 2.1.1. Floating AI Chatbox (authenticated)
- Truy cập bất kỳ trang `/app/*` (vd: `/app/dashboard`)
- Thấy nút chat tròn ở góc dưới phải
- Click mở panel “SMD AI Assistant”
- Gõ tin nhắn và Send → thấy “Thinking...” → nhận reply
- Khi backend thiếu `OPENAI_API_KEY` (503): thấy message “AI unavailable…”

### 2.1.2. AI Compare syllabus versions (Compare mode)
- Mở 1 syllabus có **ít nhất 2 versions** (vd: vào trang `/app/syllabi/:id/compare`)
- Click “Open AI Compare in chat” hoặc mở chatbox → chọn tab **Compare Versions**
- Chọn `From` và `To` (khác nhau, `From` cũ hơn `To`)
- Click **Compare**
- Verify chat message “AI Version Diff Report” xuất hiện với nội dung diff
- Nếu chọn version chưa `PUBLISHED` → thấy lỗi thân thiện (vd. `[MSG04] ... PUBLISHED ...`)

### 2.2. HoD
- List pending review
- Approve / Reject

### 2.3. AA
- List pending approval
- Approve / Reject

### 2.4. Admin / Principal
- List approved
- Publish / Unpublish

### 2.5. Student / Public
- Search published syllabi
- View published detail
- Verify không xem được unpublished (404)
- Attachments (published)
  - Student/Public chỉ xem/download được attachments của syllabus PUBLISHED (backend policy enforced)

---

## 3. Automated tests (backend)

Hiện backend có `unittest` trong `backend/src/tests/`.

Khuyến nghị chạy theo scope tests folder để tránh “test discovery” import nhầm scripts:

```powershell
cd backend\src
python -m unittest -q tests.test_ai_rbac
```

---

## 4. Verification Scripts

Backend cung cấp các scripts trong `backend/src/scripts/` để hỗ trợ kiểm tra và setup hệ thống:

- **`init_db.py`**: Khởi tạo cấu trúc database (tạo tables).
- **`seed_demo.py`**: Tạo 6 tài khoản demo mặc định (admin, lecturer, hod, aa, principal, student).
- **`seed_mvp.py`**: Tạo dữ liệu mẫu đầy đủ (Department, Program, Subject, Syllabus Draft) để test workflow.
- **`test_connection.py`**: Kiểm tra kết nối tới MSSQL Server.
- **`db_diagnosis.py`**: Chẩn đoán tình trạng database và các bảng.
- **`test_delete.py`**: Kiểm tra phân quyền xóa đề cương.
- **`check_supabase.py`**: Kiểm tra kết nối và cấu hình Supabase Storage.
- **`ai_worker.py`**: Worker xử lý các tác vụ AI (SUMMARY, DIFF, CLO-PLO) nếu chạy mode microservice.

---

## 5. Curl demo (Delete Draft)

Giả sử backend chạy tại `http://127.0.0.1:9999`.

```bash
# 1) Login lecturer
TOKEN="$(curl -sS -X POST http://127.0.0.1:9999/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"lecturer","password":"lecturer123"}' | jq -r '.data.token')"

# 2) Create draft
CREATE="$(curl -sS -X POST http://127.0.0.1:9999/syllabi/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"subject_id":1,"program_id":1}')"
SYLLABUS_ID="$(echo "$CREATE" | jq -r '.data.syllabus_id')"
VERSION_ID="$(echo "$CREATE" | jq -r '.data.draft_version_id')"

# 3) Delete draft version
curl -sS -X DELETE "http://127.0.0.1:9999/syllabi/$SYLLABUS_ID/versions/$VERSION_ID" \
  -H "Authorization: Bearer $TOKEN"

# 4) Verify deleted
curl -i -sS "http://127.0.0.1:9999/syllabi/$SYLLABUS_ID" -H "Authorization: Bearer $TOKEN"
```