# AI Module (Chatbot / AI endpoints)

## 1. Mục tiêu

Module AI trong SMD phục vụ:
- Chatbot hỗ trợ người dùng (UI riêng)
- (Tuỳ chọn) AI endpoints phục vụ tóm tắt/diff/suggest (server-side)

---

## 2. Chatbot (UI riêng)

- Thư mục: `chatbot/`
- Backend proxy: `POST /chatbot/chat`
- Chatbot **không** chứa API key trong frontend env.

---

## 3. AI endpoints (server-side)

Nếu bật trong backend:
- `POST /ai/summary`
- `POST /ai/diff`
- `POST /ai/clo-plo/suggest`

Các endpoint này cần:
- `OPENAI_API_KEY` trên backend
- (khuyến nghị) `INTERNAL_AI_TOKEN` cho internal calls

---

## 4. Bảo mật tối thiểu

- Không bao giờ đưa `OPENAI_API_KEY` hoặc `SUPABASE_SERVICE_ROLE_KEY` lên frontend/chatbot.
- Nếu key đã bị commit/đẩy lên remote: **rotate key ngay**.

