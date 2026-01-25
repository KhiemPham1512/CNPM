# 🤖 SMD Chatbot (React + Vite)

Chatbot UI chạy riêng bằng React/Vite, **gọi backend SMD** qua endpoint proxy `POST /chatbot/chat` để tránh:
- CORS khi gọi LLM trực tiếp từ trình duyệt
- Lộ API key trên frontend

---

## 1) Chạy backend proxy (SMD)

Trong `.env` của backend (**`backend/.env`**), thêm:

```env
OPENAI_API_KEY=YOUR_OPENAI_KEY
# Optional
OPENAI_MODEL=gpt-4o-mini
```

Chạy backend SMD như bình thường (mặc định `http://localhost:9999`).

**Security note:**
- Không commit `.env`
- Nếu key từng bị commit/đẩy lên remote: **revoke/rotate key ngay**

---

## 2) Chạy chatbot frontend

### 2.1. Tạo file env

Copy `.env.example` → `.env`:

```env
VITE_BACKEND_URL=http://localhost:9999
```

### 2.2. Install & run

```bash
npm install
npm run dev
```

Mở: `http://localhost:5173`

---

## 3) API used

- `POST {VITE_BACKEND_URL}/chatbot/chat`
  - body: `{ "history": [{ "role": "user"|"model", "text": "..." }] }`
  - response: `{ success: true, data: { text: "..." } }`

---

## 4) Security notes

- **Không đặt API key ở frontend.**
- Không commit file `.env`.

