# Frontend Design (React + TypeScript + Vite)

## 1. Tổng quan

Frontend SMD là SPA viết bằng **React 18 + TypeScript**, build bằng **Vite**.

- **Dev server**: `http://localhost:3000`
- **Backend base URL**: `VITE_API_URL` (trong `frontend/.env`)

---

## 2. Cấu trúc thư mục

- `frontend/src/app/`: router + app shell
- `frontend/src/features/`: pages theo module/role (admin, lecturer, hod, aa, principal, student)
- `frontend/src/components/`: components tái sử dụng
- `frontend/src/services/`: API client & service calls
- `frontend/src/types/`: types/interfaces
- `frontend/src/utils/`: helpers

---

## 3. Giao tiếp API

- `services/apiClient.ts` dùng `VITE_API_URL` làm base URL
- Request auth thường dùng JWT (Authorization header)

---

## 4. File Attachments (Supabase via backend)

- Frontend gọi backend:
  - `GET /files/health` để biết storage enabled/configured
  - `POST /files/upload`, `GET /files/version/<versionId>`, `GET /files/<id>/signed-url`, ...
- Frontend **không** giữ Supabase service role key.
- UI attachments:
  - `VersionAttachments` hỗ trợ upload (drag&drop + browse), list, delete (chỉ Owner + DRAFT), download (signed URL)
  - Khi storage disabled: hiển thị banner + link tới trang admin `System Settings` để bật `FILE_STORAGE_ENABLED`

---

## 5. Error handling

- Có `ErrorBoundary` để tránh crash trắng trang khi runtime error.

---

## 5.1 Delete Draft (LECTURER owner only)

- UI “Delete Draft” hiển thị ở `Syllabus Detail` khi:
  - role có `LECTURER`
  - user hiện tại là owner của syllabus
  - status = `DRAFT`
- Click → confirm modal “Delete draft?” (Cancel / Delete)
- API:
  - `DELETE /syllabi/:syllabusId/versions/:versionId` (xóa draft version hiện tại + cleanup attachments)
- Sau khi xóa:
  - redirect về danh sách syllabi
  - hiển thị message “Draft deleted”

---

## 6. Floating AI Assistant (Dual Mode)

- Chatbot dạng floating widget (bottom-right) hiển thị trên toàn bộ authenticated pages (`/app/*`).
- **Mode 1: Chat**
  - Trò chuyện với OpenAI GPT-4o-mini qua proxy.
- **Mode 2: Compare (New)**
  - Giao diện so sánh 2 syllabus bất kỳ.
  - Cho phép chọn độc lập Syllabus ID và Version cho cả vế "From" và "To".
  - Hỗ trợ so sánh các phiên bản chưa xuất bản (`DRAFT`, `PENDING_REVIEW`) cho Lecturers/Admins.
- UX:
  - Nút tròn mở chat với hiệu ứng hover mượt mà.
  - Panel chat hỗ trợ scroll-to-bottom tự động.
  - Conversation giữ trong memory khi navigate trong app (mount ở `AppShell`).
  - Tích hợp call API `/ai/diff` và hiển thị báo cáo so sánh ngay trong khung chat.

