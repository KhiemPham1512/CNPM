# AI Module - Hệ thống SMD

**Last Updated:** 2026-01-30 (Synchronized with implemented code)

**Source Code:** `backend/src/api/controllers/ai_controller.py`, `backend/src/api/controllers/chatbot_controller.py`

---

## 1. Tổng quan AI Integration

Hệ thống SMD tích hợp **OpenAI API** để cung cấp các tính năng AI hỗ trợ:

### 1.1. AI Features Implemented

| Feature | Endpoint | Purpose | Status |
|---------|----------|---------|--------|
| **AI Summary** | `POST /ai/summary` | Tự động tạo tóm tắt cho syllabus | ✅ IMPLEMENTED |
| **AI Diff** | `POST /ai/diff` | So sánh 2 versions, highlight changes | ✅ IMPLEMENTED |
| **CLO-PLO Suggestions** | `POST /ai/clo-plo-suggest` | Gợi ý mapping learning outcomes | ✅ IMPLEMENTED |
| **Job Tracking** | `GET /ai/jobs/{id}` | Theo dõi tiến trình AI jobs | ✅ IMPLEMENTED |
| **Chatbot** | `POST /chatbot/chat` | ChatGPT proxy, hỗ trợ người dùng | ✅ IMPLEMENTED |

### 1.2. Tech Stack

- **AI Provider:** Open

AI (GPT models)
- **Default Model:** `gpt-4o-mini` (configurable via `OPENAI_MODEL` env var)
- **API Integration:** Direct HTTP calls via `urllib` (Python standard library)
- **Authentication:** Server-side API key (never exposed to frontend)
- **Architecture:** Asynchronous job-based for long-running tasks

---

## 2. Configuration

### 2.1. Environment Variables

**Backend `.env` file:**

```bash
# REQUIRED for AI features
OPENAI_API_KEY=sk-...your-api-key...

# OPTIONAL (defaults shown)
OPENAI_MODEL=gpt-4o-mini

# Internal AI service authentication
INTERNAL_AI_TOKEN=your-secure-token-here
```

### 2.2. Feature Availability

**When `OPENAI_API_KEY` is NOT set:**
- All `/ai/*` endpoints return **HTTP 503 Service Unavailable**
- `/chatbot/chat` returns **HTTP 503**
- Error message: `"AI/Chatbot is not configured. Set OPENAI_API_KEY on the backend."`

**When `OPENAI_API_KEY` is set:**
- All AI features fully functional
- Costs apply based on OpenAI pricing (tokens used)

---

## 3. AI Summary Generation

### 3.1. Endpoint

**POST** `/ai/summary`

**Purpose:** Generate a concise summary of a syllabus version using AI.

**Authorization:** `@ai_auth_required` 
- Accepts internal AI token (`X-Internal-AI-Token` header)
- OR user with AI permissions

### 3.2. Request

```http
POST /ai/summary HTTP/1.1
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "version_id": 123
}
```

### 3.3. Response (Asynchronous Job)

```json
{
  "success": true,
  "data": {
    "job_id": 456,
    "status": "PENDING",
    "created_at": "2026-01-29T12:00:00Z"
  },
  "message": "AI summary job created"
}
```

### 3.4. Check Job Status

**GET** `/ai/jobs/456`

**Response (In Progress):**
```json
{
  "success": true,
  "data": {
    "job_id": 456,
    "status": "IN_PROGRESS",
    "created_at": "2026-01-29T12:00:00Z"
  }
}
```

**Response (Completed):**
```json
{
  "success": true,
  "data": {
    "job_id": 456,
    "status": "COMPLETED",
    "result": {
      "summary_text": "This course introduces fundamental concepts of computer science including algorithms, data structures, and programming paradigms. Students will learn Python programming and apply computational thinking to solve real-world problems.",
      "key_topics": ["Algorithms", "Data Structures", "Python", "Problem Solving"],
      "difficulty_level": "Beginner"
    },
    "created_at": "2026-01-29T12:00:00Z",
    "completed_at": "2026-01-29T12:01:23Z"
  }
}
```

### 3.5. Implementation Details

**Source:** `backend/src/api/controllers/ai_controller.py` → `ai_summary()`

**Process:**
1. Fetch syllabus version by `version_id`
2. Extract text content (title, description, learning objectives, sections)
3. Construct OpenAI prompt:
   ```
   Summarize the following syllabus in 2-3 sentences.
   
   Title: ...
   Description: ...
   Learning Objectives: ...
   ```
4. Call OpenAI API (`/v1/chat/completions`)
5. Store result in `ai_summary` table
6. Update job status to `COMPLETED`

**Error Handling:**
- If OpenAI returns error → job status = `FAILED`, store error message
- If network timeout → retry logic (implementation-specific)

---

## 4. AI Diff (Version Comparison)

### 4.1. Endpoint

**POST** `/ai/diff`

**Purpose:** Compare two syllabus versions and generate an AI-powered summary of changes.

### 4.2. Request

```http
POST /ai/diff HTTP/1.1
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "version_id_a": 123,
  "version_id_b": 456
}
```

**Note:** Hệ thống hỗ trợ so sánh chéo giữa 2 syllabus khác nhau (`version_id` thuộc về các `syllabus_id` khác nhau).

### 4.3. Response (Asynchronous Job)

```json
{
  "success": true,
  "data": {
    "job_id": 457,
    "status": "PENDING"
  },
  "message": "AI diff job created"
}
```

### 4.4. Result (After Job Completion)

```json
{
  "job_id": 457,
  "status": "COMPLETED",
  "result": {
    "changes_summary": "The updated version adds 2 new learning objectives focused on machine learning basics. Credit hours increased from 3 to 4. Assessment weights were rebalanced with increased emphasis on project work (30% → 40%).",
    "major_changes": [
      "Added machine learning module",
      "Increased credit hours",
      "Rebalanced assessment weights"
    ],
    "minor_changes": [
      "Fixed typos in course description",
      "Updated references to latest textbook edition"
    ]
  }
}
```

### 4.5. Implementation

**Helper function:** `ai_diff._text(version_id)` - Extracts plain text from version

**Process:**
1. Fetch both versions
2. Extract text from each: `text_a = _text(version_id_a)`, `text_b = _text(version_id_b)`
3. Construct diff prompt:
   ```
   Compare these two syllabus versions and summarize the changes:
   
   VERSION A:
   <text_a>
   
   VERSION B:
   <text_b>
   
   Highlight major and minor changes.
   ```
4. Call OpenAI API
5. Store structured diff result

---

## 5. CLO-PLO Mapping Suggestions

### 5.1. Endpoint

**POST** `/ai/clo-plo-suggest`

**Purpose:** Suggest mappings between Course Learning Outcomes (CLO) and Program Learning Outcomes (PLO) using AI.

### 5.2. Request

```http
POST /ai/clo-plo-suggest HTTP/1.1
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json

{
  "version_id": 123
}
```

### 5.3. Response (Asynchronous Job)

```json
{
  "success": true,
  "data": {
    "job_id": 458,
    "status": "PENDING"
  },
  "message": "CLO-PLO suggestion job created"
}
```

### 5.4. Result

```json
{
  "job_id": 458,
  "status": "COMPLETED",
  "result": {
    "suggestions": [
      {
        "clo_id": 1,
        "clo_description": "Apply fundamental algorithms to solve problems",
        "suggested_plos": [
          {
            "plo_id": 3,
            "plo_description": "Computational Thinking",
            "confidence": 0.92,
            "reasoning": "Strong alignment between algorithm application and computational thinking skills"
          },
          {
            "plo_id": 5,
            "plo_description": "Problem Solving",
            "confidence": 0.88,
            "reasoning": "Direct correlation with problem-solving program outcome"
          }
        ]
      }
    ]
  }
}
```

### 5.5. Use Case

**Workflow:**
1. LECTURER creates syllabus with CLOs
2. System fetches program's PLOs
3. LECTURER triggers AI suggestion
4. AI analyzes semantic similarity and suggests mappings
5. LECTURER reviews and approves/modifies suggestions
6. Mappings saved to `clo_plo_map` table

---

4. Call OpenAI API
5. Store structured diff result

---

## 6. Chatbot (Dual-Mode Assistant)

### 6.1. Overview

**Purpose:** Cung cấp trợ lý ảo hỗ trợ người dùng giải đáp thắc mắc và so sánh văn bản nhanh.

**Features:**
- **Chat Mode:** Trò chuyện trực tiếp với GPT-4o-mini về hệ thống.
- **Compare Mode:** Giao diện trực quan để chọn Syllabus ID và Version để so sánh (AI Diff).
- **Security:** Server-side proxy (`POST /chatbot/chat`) che giấu API Key.

**Endpoint:** `POST /chatbot/chat`

**Source Code:** `backend/src/api/controllers/chatbot_controller.py`

### 6.2. Request

```http
POST /chatbot/chat HTTP/1.1
Content-Type: application/json

{
  "history": [
    {"role": "user", "text": "What is a syllabus?"},
    {"role": "model", "text": "A syllabus is a document that outlines..."},
    {"role": "user", "text": "How do I create one in this system?"}
  ]
}
```

**Note:** No authentication required (public endpoint in current implementation).

**Frontend format:**
- `role`: `"user"` (human) or `"model"` (AI assistant)
- `text`: Message content

### 6.3. Response

```json
{
  "success": true,
  "data": {
    "text": "To create a syllabus, log in as a LECTURER, navigate to Syllabus Management, and click 'Create New Syllabus'. Fill in the required fields like subject, program, title, and description, then save as a draft."
  },
  "message": "OK"
}
```

### 6.4. Implementation Details

**Process:**
1. Receive conversation history from frontend
2. Convert to OpenAI `messages` format:
   - Add system message: `"You are a helpful assistant."`
   - Convert `"user"` → `"user"`, `"model"` → `"assistant"`
3. Call OpenAI `POST /v1/chat/completions`:
   ```json
   {
     "model": "gpt-4o-mini",
     "messages": [...],
     "temperature": 0.7
   }
   ```
4. Extract response text from `choices[0].message.content`
5. Return to frontend

**Error Handling:**
- If `OPENAI_API_KEY` not set → HTTP 503
- If OpenAI API error (e.g., 429 rate limit) → HTTP 502 with upstream error details
- If network error → HTTP 502

### 6.5. Frontend Integration Example

```typescript
// frontend/src/services/chatbotService.ts
export async function sendChatMessage(history: ChatMessage[]) {
  const response = await fetch('/chatbot/chat', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({history})
  })
  return response.json()
}
```

---

## 7. AI Job System

### 7.1. Job Lifecycle

```
┌──────────┐
│ PENDING  │ ← Job created
└────┬─────┘
     │
     ↓
┌─────────────┐
│ IN_PROGRESS │ ← Processing
└─────┬───────┘
      │
      ├─→ ┌───────────┐
      │   │ COMPLETED │ ← Success
      │   └───────────┘
      │
      └─→ ┌─────────┐
          │ FAILED  │ ← Error
          └─────────┘
```

### 7.2. Job Table Schema

**Table:** `ai_job`

| Column | Type | Description |
|--------|------|-------------|
| job_id | INT | Primary key |
| job_type | VARCHAR | 'SUMMARY', 'DIFF', 'CLO_PLO' |
| status | VARCHAR | 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED' |
| version_id | INT | Foreign key to syllabus_version |
| requester_user_id | INT | User who requested the job |
| created_at | DATETIME | Job creation time |
| started_at | DATETIME | Processing start time |
| completed_at | DATETIME | Completion time |
| error_message | TEXT | Error details if FAILED |

### 7.3. Get Job Status

**GET** `/ai/jobs/{job_id}`

**Authorization:**
- Job requester can view own jobs
- ADMIN and PRINCIPAL can view all jobs

**Response:**
```json
{
  "success": true,
  "data": {
    "job_id": 456,
    "job_type": "SUMMARY",
    "status": "COMPLETED",
    "created_at": "2026-01-29T12:00:00Z",
    "completed_at": "2026-01-29T12:01:15Z",
    "result": { ... }
  }
}
```

---

## 8. Security & Authorization

### 8.1. AI Endpoints Authorization

**Decorator:** `@ai_auth_required(...)`

**Accepts:**
- **Internal AI Token:** Header `X-Internal-AI-Token` matching `INTERNAL_AI_TOKEN` env var
  - Used by dedicated AI microservice (if future implementation)
- **OR User with AI permissions:** Check user's permissions for `'AI_*'` operations

**Example:**
```python
@bp.route('/summary', methods=['POST'])
@ai_auth_required(allow_roles=[])  # Only AI token or explicit permissions
def ai_summary():
    ...
```

### 8.2. Permission Model (Future Enhancement)

Currently, AI permissions are not granular. Future implementation could add:
- `AI_SUMMARY_VIEW` - View AI summaries
- `AI_SUMMARY_CREATE` - Request AI summaries
- `AI_DIFF_CREATE` - Request AI diffs
- `CLO_PLO_SUGGEST` - Request CLO-PLO suggestions

Assigned to roles via `role_permission` table.

---

## 9. Cost Management & Rate Limiting

### 9.1. OpenAI Costs

**Important:** OpenAI API usage incurs costs based on tokens.

**Estimated costs** (as of 2026-01, subject to change):
- **gpt-4o-mini:** ~$0.15 per 1M input tokens, ~$0.60 per 1M output tokens
- **Average syllabus summary:** ~1,500 tokens input, ~300 tokens output = $0.00045 per summary
- **Diff comparison:** ~3,000 tokens input, ~500 tokens output = $0.00090 per diff

**Monthly estimate** (100 active lecturers, 5 syllabi each, 1 summary per syllabus):
- 500 summaries/month × $0.00045 = **~$0.23/month**

**Recommendation:** Set up OpenAI usage alerts and budget limits.

### 9.2. Rate Limiting (Not Implemented)

**Current status:** No rate limiting on AI endpoints.

**Recommended future implementation:**
- Limit AI requests per user per day (e.g., 10 summaries/day)
- Queue system for AI jobs to prevent API overload
- Caching of AI results (same version_id → return cached summary)

---

## 10. Error Handling

### 10.1. Common Errors

| Error | Status Code | Cause | Solution |
|-------|-------------|-------|----------|
| `AI not configured` | 503 | `OPENAI_API_KEY` not set | Set API key in `.env` |
| `Version not found` | 404 | Invalid `version_id` | Verify version exists |
| `Unauthorized` | 401 | Missing/invalid token | Login and retry |
| `Forbidden` | 403 | Insufficient permissions | Contact admin for AI permissions |
| `Upstream AI error` | 502 | OpenAI API failure | Check OpenAI status, retry later |
| `Rate limit exceeded` | 429 | OpenAI rate limit | Wait and retry (exponential backoff) |

### 10.2. Retry Logic

**OpenAI HTTP errors handled:**
- **429 (Rate Limit)**: Frontend should implement exponential backoff
- **500 (Server Error)**: Safe to retry after delay
- **401 (Unauthorized)**: Check `OPENAI_API_KEY` validity
- **Other 4xx**: Do not retry (client error)

**Example retry pseudo-code (frontend):**
```typescript
async function requestAISummaryWithRetry(versionId: number, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await apiClient.post('/ai/summary', {version_id: versionId})
    } catch (err) {
      if (err.status === 429 && i < maxRetries - 1) {
        await delay(Math.pow(2, i) * 1000) // Exponential backoff
        continue
      }
      throw err
    }
  }
}
```

---

## 11. Future Enhancements (Not Implemented)

These features are **NOT currently implemented** but could be added:

- ❌ **Caching:** Cache AI results to avoid redundant API calls
- ❌ **Rate limiting:** Per-user limits on AI requests
- ❌ **Custom prompts:** Allow admins to customize AI prompts
- ❌ **Multi-language support:** Generate summaries in multiple languages
- ❌ **Fine-tuned models:** Train custom OpenAI models on university-specific syllabi
- ❌ **AI-powered search:** Semantic search across syllabi using embeddings
- ❌ **Auto-categorization:** AI categorizes syllabi by topic/difficulty
- ❌ **Quality scoring:** AI evaluates syllabus completeness and clarity

---

## 12. Testing AI Features

### 12.1. Manual Testing

**Setup:**
1. Set `OPENAI_API_KEY` in `backend/src/.env`
2. Restart backend: `python app.py`
3. Verify API key works: Test chatbot endpoint

**Test AI Summary:**
```bash
# 1. Login
curl -X POST http://localhost:9999/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' \
  | jq -r '.data.token'

# 2. Create AI summary job
TOKEN="<your-jwt-token>"
curl -X POST http://localhost:9999/ai/summary \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"version_id": 1}' \
  | jq

# 3. Check job status
JOB_ID=<job_id_from_step_2>
curl -X GET http://localhost:9999/ai/jobs/$JOB_ID \
  -H "Authorization: Bearer $TOKEN" \
  | jq
```

**Test Chatbot:**
```bash
curl -X POST http://localhost:9999/chatbot/chat \
  -H "Content-Type: application/json" \
  -d '{
    "history": [
      {"role": "user", "text": "Hello, what can you help me with?"}
    ]
  }' \
  | jq
```

### 12.2. Verification

✅ **Success indicators:**
- Chatbot returns sensible response text
- AI summary job status changes from PENDING → COMPLETED
- Result contains summary text

❌ **Failure indicators:**
- HTTP 503 "AI not configured" → Set `OPENAI_API_KEY`
- HTTP 502 "Upstream error" → Check OpenAI API status
- Empty response text → Check OpenAI model availability

---

## 13. Architecture Diagram

```
┌─────────────┐
│  Frontend   │
│   (React)   │
└──────┬──────┘
       │ HTTP POST /ai/summary
       │ HTTP POST /chatbot/chat
       ↓
┌──────────────────┐
│  Flask Backend   │
│ ai_controller.py │
│chatbot_controller│
└──────┬───────────┘
       │ OpenAI API calls
       │ (urllib.request)
       ↓
┌──────────────────┐
│  OpenAI API      │
│ api.openai.com   │
│ /v1/chat/...     │
└──────────────────┘

Storage:
┌──────────────────┐
│  MSSQL Database  │
│  - ai_job table  │
│  - ai_summary    │
│  - clo_plo_map   │
└──────────────────┘
```

**Data Flow:**
1. User triggers AI feature (frontend)
2. Frontend calls backend API
3. Backend creates job record (MSSQL)
4. Backend calls OpenAI API
5. OpenAI processes and returns result
6. Backend stores result in database
7. Frontend polls job status until COMPLETED
8. Frontend displays result to user

---

## 14. Configuration Checklist

Before using AI features, ensure:

- ✅ `OPENAI_API_KEY` set in `backend/src/.env`
- ✅ `OPENAI_MODEL` configured (optional, defaults to `gpt-4o-mini`)
- ✅ Internet connectivity from backend server to `api.openai.com`
- ✅ OpenAI account has sufficient quota/credits
- ✅ Backend restarted after `.env` changes
- ✅ Database tables `ai_job` and `ai_summary` exist (created by migrations)

**Verify configuration:**
```bash
cd backend/src
python -c "import os; print('OPENAI_API_KEY:', 'SET' if os.getenv('OPENAI_API_KEY') else 'NOT SET')"
```

---

**AI Module documentation synchronized with source code as of 2026-01-30.**

**Source Files:**
- `backend/src/api/controllers/ai_controller.py` (AI features)
- `backend/src/api/controllers/chatbot_controller.py` (Chatbot proxy)
- `backend/src/services/ai_job_service.py` (Job management)
