# Security notes (SMD)

## Secrets hygiene (required)

- **Never commit** `.env` files or any credentials to git.
  - This repo’s `.gitignore` is configured to ignore `**/.env` and `**/.env.*` and only allow `*.env.example`.
- If you suspect keys were exposed (e.g. pasted into chat, uploaded, or committed in the past), **rotate/revoke immediately**:
  - **OpenAI**: rotate `OPENAI_API_KEY`
  - **Supabase**: rotate `SUPABASE_SERVICE_ROLE_KEY`

## Where secrets must live

- **Backend only**: `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `INTERNAL_AI_TOKEN`
- **Frontend/chatbot must never contain backend secrets** (Vite envs are shipped to the browser).

