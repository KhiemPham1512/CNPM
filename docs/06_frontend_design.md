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

---

## 5. Error handling

- Có `ErrorBoundary` để tránh crash trắng trang khi runtime error.

