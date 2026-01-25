# Workflow SMD (Draft → Publish)

## 1. Mục tiêu

Tài liệu mô tả workflow thực tế của hệ thống SMD từ lúc giảng viên tạo đề cương đến khi xuất bản, kèm quyền theo role.

---

## 2. Workflow states

Theo code backend, workflow sử dụng các trạng thái chính:

- `DRAFT`
- `PENDING_REVIEW`
- `PENDING_APPROVAL`
- `APPROVED`
- `PUBLISHED`

---

## 3. Vai trò tham gia

- **LECTURER**: tạo & chỉnh sửa draft, submit để duyệt
- **HOD**: duyệt cấp khoa (approve/reject)
- **AA**: duyệt cấp phòng đào tạo (approve/reject)
- **ADMIN / PRINCIPAL**: publish/unpublish
- **STUDENT**: chỉ xem nội dung đã publish (ẩn unpublished bằng 404)

---

## 4. Luồng nghiệp vụ chuẩn (demo)

### 4.1. Lecturer
- Tạo draft
- Chỉnh sửa draft
- Upload attachments (nếu bật file storage)
- Submit để duyệt (DRAFT → PENDING_REVIEW)

### 4.2. HoD
- Xem danh sách `PENDING_REVIEW`
- Approve (PENDING_REVIEW → PENDING_APPROVAL) hoặc Reject (PENDING_REVIEW → DRAFT)

### 4.3. AA
- Xem danh sách `PENDING_APPROVAL`
- Approve (PENDING_APPROVAL → APPROVED) hoặc Reject (PENDING_APPROVAL → DRAFT/PENDING_REVIEW tuỳ rule)

### 4.4. Admin/Principal
- Xem danh sách `APPROVED`
- Publish (APPROVED → PUBLISHED)
- Unpublish (PUBLISHED → APPROVED)

### 4.5. Student/Public
- Search & view chỉ các syllabus/version `PUBLISHED`

---

## 5. Gợi ý kiểm thử thủ công

- Login theo từng role và chạy đúng luồng ở mục 4.
- Xác nhận Student không thể xem version unpublished (trả 404).

