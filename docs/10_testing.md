# Testing & Verification

## 1. Mục tiêu

Tài liệu mô tả cách kiểm thử để demo ổn định (CNPM).

---

## 2. Manual test checklist (khuyến nghị)

### 2.1. Lecturer
- Login
- Create draft
- Edit draft
- Upload attachment (nếu Supabase enabled)
- Submit for review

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

---

## 3. Automated tests (backend)

Hiện backend có `unittest` trong `backend/src/tests/`.

Khuyến nghị chạy theo scope tests folder để tránh “test discovery” import nhầm scripts:

```powershell
cd backend\src
python -m unittest -q tests.test_ai_rbac
```

