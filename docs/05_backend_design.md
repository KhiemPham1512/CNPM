# Backend Design (Flask API)

**Last Updated:** 2026-02-01

## 1. Tổng quan

Backend SMD là một RESTful API hiệu năng cao được xây dựng trên framework **Flask** (Python), tuân thủ nguyên tắc **Clean Architecture**. Hệ thống tập trung vào tính bảo mật, khả năng mở rộng và quản lý workflow phức tạp.

- **Entry point**: `backend/src/app.py`
- **Swagger UI**: `http://localhost:9999/docs`
- **OpenAPI JSON**: `http://localhost:9999/swagger.json`
- **Port mặc định**: 9999

---

## 2. Các Modules chính (12 Controllers)

Hệ thống được chia thành 12 controllers xử lý các nhóm chức năng riêng biệt:

| Controller | Trách nhiệm chính |
|------------|-------------------|
| **Auth** | Đăng nhập (`/login`), Đăng ký (`/register`), Thông tin user hiện tại (`/me`) |
| **Syllabus** | Toàn bộ CRUD syllabus, quản lý version và các bước workflow (submit, approve, reject, publish) |
| **File** | Upload, download (signed URL), rename, replace và delete file đính kèm trên Supabase |
| **AI** | Tóm tắt đề cương, so sánh phiên bản (Diff), gợi ý mapping CLO-PLO |
| **Chatbot** | Proxy gọi OpenAI GPT-4o-mini để hỗ trợ người dùng giải đáp thắc mắc |
| **User** | Quản lý người dùng, phân quyền (Roles) và trạng thái tài khoản (ADMIN only) |
| **Public** | Tìm kiếm đề cương công khai, xem chi tiết, đăng ký (subscribe) và gửi feedback |
| **Notification** | Quản lý thông báo in-app cho người dùng |
| **Admin** | Các thiết lập hệ thống chuyên sâu và thống kê quản trị |
| **Subject** | Quản lý danh mục môn học |
| **Program** | Quản lý danh mục chương trình đào tạo |
| **Health** | Kiểm tra trạng thái hệ thống (Database, Storage connection) |

---

## 3. Workflow API Detail

Quy trình phê duyệt đề cương được thực hiện qua các endpoints sau:

- `POST /syllabi/{id}/submit`: LECTURER nộp bản nháp
- `POST /syllabi/{id}/hod-approve`: HOD duyệt cấp khoa
- `POST /syllabi/{id}/hod-reject`: HOD trả về bản nháp
- `POST /syllabi/{id}/aa-approve`: AA duyệt cấp phòng
- `POST /syllabi/{id}/aa-reject`: AA trả về bản nháp
- `POST /syllabi/{id}/publish`: PRINCIPAL/ADMIN xuất bản công khai
- `POST /syllabi/{id}/unpublish`: PRINCIPAL/ADMIN gỡ xuất bản

---

## 4. Bảo mật và Phân quyền

### 4.1. Authentication (JWT)
Sử dụng JWT (JSON Web Token) để xác thực người dùng qua header `Authorization: Bearer <token>`. 
- Middleware tự động kiểm tra tính hợp lệ và thời hạn của token.
- Token chứa `user_id` và các claims cơ bản.

### 4.2. Role-Based Access Control (RBAC)
Mọi endpoint nghiệp vụ đều được bảo vệ bởi decorator `@role_required`:
- `ADMIN`: Toàn quyền hệ thống.
- `LECTURER`: Tạo, sửa, upload file (trong DRAFT).
- `HOD`: Duyệt cấp khoa.
- `AA`: Duyệt cấp phòng.
- `PRINCIPAL`: Xuất bản/Gỡ xuất bản.
- `STUDENT`: Tìm kiếm và xem đề cương công khai.

### 4.3. Data Enhancement
Hệ thống sử dụng kỹ thuật Eager Loading trong SQLAlchemy để trả về dữ liệu giàu thông tin (`subject_name`, `program_name`, `owner_name`) thay vì chỉ trả về code/ID thô, giúp Frontend hiển thị trực tiếp mà không cần gọi nhiều API phụ.

---

## 5. File Management (Supabase Integration)

Backend đóng vai trò là "Trusted Proxy" cho Supabase Storage:
1. **Upload**: Nhận file từ client → Validate size/type → Proxy stream lên Supabase → Lưu metadata vào MSSQL.
2. **Download**: Client yêu cầu link → Backend verify quyền truy cập → Tạo **Signed URL** (có thời hạn 1h) → Trả về cho client.
3. **Constraints**: Chỉ cho phép thao tác file (sửa, xóa, thay thế) khi đề cương đang ở trạng thái **DRAFT**.

---

## 6. AI & Chatbot Module

- **AI Jobs**: Các tác vụ AI nặng (Summary, Diff) được xử lý dưới dạng jobs. API trả về `job_id` ngay lập tức và client sẽ poll trạng thái.
- **Chatbot Proxy**: Giấu OpenAI API Key hoàn toàn ở phía server, hỗ trợ format history để duy trì ngữ cảnh hội thoại.
- **Feedback Loop**: `GET /syllabi/{id}/feedback` tổng hợp cả lý do reject của cấp trên và góp ý của sinh viên để giảng viên cải thiện nội dung.

---

## 7. Response Format chuẩn

```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

---

**Tài liệu này phản ánh chính xác cấu trúc và logic thực thi trong mã nguồn Backend.**

