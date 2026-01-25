# SMD — Syllabus Management & Digitization System

Hệ thống quản lý và số hóa đề cương học phần (CNPM).

## Quick links

- **Docs (entrypoint)**: `docs/README.md`
- **Chạy local (single source of truth)**: `docs/09_deployment.md`
- **Swagger UI (khi backend chạy)**: `http://127.0.0.1:9999/docs`

## Run local (5 phút, bản tóm tắt)

Chi tiết xem `docs/09_deployment.md`. Tóm tắt:

<<<<<<< HEAD
- **Backend** (port **9999**):
  - Copy `backend/.env.example` → `backend/.env` và điền giá trị thật
  - `cd backend\src`
  - kích hoạt venv của bạn, rồi `pip install -r requirements.txt`
  - `python app.py`
=======
1. **Python 3.8+** (cho backend)
2. **Node.js 18+ và npm** (cho frontend)
3. **Docker** (để chạy MSSQL Server) hoặc MSSQL Server đã cài đặt
4. **Git** (để clone repository
>>>>>>> 63ac4503a963c2f3b0c24b7a5cb7a5a57c6e1c63

- **Frontend** (port **3000**):
  - Copy `frontend/.env.example` → `frontend/.env`
  - `cd frontend`
  - `npm install`
  - `npm run dev`

- **Chatbot UI** (giữ nguyên dự án riêng):
  - Xem `chatbot/README.md`

## Security note (bắt buộc)

- **Không commit** `.env` hoặc `.venv`.
- Nếu bạn từng commit key thật (Supabase/OpenAI): **rotate/revoke key ngay** (xem `REPORT_FIXES.md`).
