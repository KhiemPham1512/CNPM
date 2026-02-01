# File Storage & Supabase Integration

**Last Updated:** 2026-02-01

---

## 1. Overview

Hệ thống SMD sử dụng **Supabase Storage** để lưu trữ file đính kèm đề cương (PDF, DOCX, DOC). Metadata của file được lưu trong MSSQL (`file_asset` table), còn file thực tế lưu trong Supabase Storage.

### 1.2. Required environment variables (backend)

Backend đọc env từ **`backend/.env`** (không phải `backend/src/.env`).

Các biến tối thiểu để bật upload:

- `FILE_STORAGE_ENABLED=true`
- `SUPABASE_URL=...`
- `SUPABASE_SERVICE_ROLE_KEY=...` (backend-only, **không** đưa lên frontend)
- `SUPABASE_BUCKET=syllabus-files` (hoặc tên bucket bạn tạo)
- (optional) `SUPABASE_SIGNED_URL_EXPIRES_IN=3600`
- (optional) `MAX_UPLOAD_MB=20`

Quick check:

```bash
curl -s http://localhost:9999/files/health
curl -s "http://localhost:9999/files/health?ping=1"
```

### 1.1. Architecture

```
Frontend → Backend API → Supabase Storage
              ↓
           MSSQL (metadata)
```

**Flow:**
1. Frontend upload file → Backend API
2. Backend upload file → Supabase Storage
3. Backend lưu metadata → MSSQL (FileAsset table)
4. Backend trả về file_id và metadata
5. Frontend hiển thị file list

**Download:**
1. Frontend request signed URL → Backend API
2. Backend generate signed URL từ Supabase
3. Frontend download file từ signed URL

---

## 2. Integration Architecture

### 2.1. Backend Components

**Service Layer:**
- `infrastructure/services/supabase_storage.py` - SupabaseStorageService
  - `upload_file()` - Upload file to Supabase
  - `get_signed_url()` - Generate signed URL
  - `delete_file()` - Delete file from Supabase

**Service:**
- `services/file_service.py` - FileService
  - Orchestrates upload/download/delete
  - Handles transaction boundaries
  - Implements compensating delete (cleanup on error)

**Controller:**
- `api/controllers/file_controller.py` - File endpoints
  - `POST /files/upload` - Upload file
  - `GET /files/version/<version_id>` - List files
  - `GET /files/<file_id>/signed-url` - Get signed URL
  - `PATCH /files/<file_id>` - Rename file
  - `POST /files/<file_id>/replace` - Replace file
  - `DELETE /files/<file_id>` - Delete file
  - `GET /files/health` - Health check

**Model:**
- `infrastructure/models/file_asset.py` - FileAsset (SQLAlchemy)
  - Lưu metadata: bucket, object_path (object_key), mime_type, size_bytes, uploaded_by, created_at, etc.

**Object key convention (Supabase Storage path):**
- Format: `syllabi/{syllabus_id}/versions/{version_id}/{uuid}_{safe_filename}`
- `safe_filename`: sanitized original filename (no path separators); extension preserved.
- Example: `syllabi/1/versions/5/a1b2c3d4-..._document.pdf`

### 2.2. Frontend Components

**Service:**
- `services/fileService.ts` - FileService
  - `uploadFile()` - Upload với FormData
  - `getFilesByVersion()` - List files
  - `getSignedUrl()` - Get signed URL
  - `downloadFile()` - Download file
  - `renameFile()` - Rename display_name
  - `replaceFile()` - Replace file content
  - `deleteFile()` - Delete file
  - `checkHealth()` - Check storage status

**Component:**
- `components/syllabi/VersionAttachments.tsx` - UI component
  - Upload button (chỉ LECTURER, DRAFT, owner)
  - File list với download/rename/replace/delete
  - Health check integration

---

## 3. Upload Flow

### 3.1. Complete Flow

```
1. User selects file (PDF/DOCX/DOC, max 20MB)
   ↓
2. Frontend validates (type, size)
   ↓
3. Frontend calls fileService.uploadFile(versionId, file)
   ↓
4. Backend receives POST /files/upload
   - Validates FILE_STORAGE_ENABLED
   - Validates file type/size
   - Validates user role (LECTURER)
   - Validates version exists
   - Validates authorization (owner, DRAFT status)
   ↓
5. Backend uploads to Supabase Storage
   - Generates unique filename (UUID)
   - Path: syllabi/{syllabus_id}/versions/{version_id}/{uuid}.pdf
   ↓
6. Backend saves metadata to MSSQL
   - Creates FileAsset record
   - Commits transaction
   ↓
7. If DB fails → Cleanup Supabase file (retry 3 times)
   ↓
8. Backend returns file metadata
   ↓
9. Frontend refreshes file list
```

### 3.2. Error Handling

**If Supabase upload fails:**
- Return error immediately
- No cleanup needed (file not uploaded)

**If DB insert fails (after Supabase upload succeeds):**
- Retry delete from Supabase (3 attempts, exponential backoff)
- Log orphaned files if cleanup fails
- Return error to user

---

## 4. File Operations

### 4.1. Upload

**Endpoint:** `POST /files/upload`

**Request:**
- `file`: File object (multipart/form-data)
- `syllabus_version_id`: integer
- `display_name`: string (optional)

**Authorization:**
- Role: LECTURER only
- Owner: Must be owner of syllabus
- Status: Syllabus version must be DRAFT

**Response:**
```json
{
  "success": true,
  "data": {
    "file_id": 1,
    "syllabus_version_id": 1,
    "original_filename": "document.pdf",
    "display_name": "document.pdf",
    "bucket": "syllabus-files",
    "object_path": "syllabi/1/versions/1/uuid.pdf",
    "mime_type": "application/pdf",
    "size_bytes": 12345,
    "uploaded_by": 2,
    "created_at": "2024-01-01T00:00:00"
  }
}
```

### 4.2. List Files

**Endpoint:** `GET /files/version/<version_id>`

**Authorization:**
- Authenticated users can view
- Students only see published versions (404 for others)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "file_id": 1,
      "syllabus_version_id": 1,
      "original_filename": "document.pdf",
      "display_name": "document.pdf",
      ...
    }
  ]
}
```

### 4.3. Get Signed URL

**Endpoint:** `GET /files/<file_id>/signed-url?expires_in=3600`

**Authorization:**
- Authenticated users
- Students only for published versions

**Response:**
```json
{
  "success": true,
  "data": {
    "file_id": 1,
    "signed_url": "https://xxxxx.supabase.co/storage/v1/object/sign/syllabus-files/syllabi/1/versions/1/uuid.pdf?token=...",
    "expires_in": 3600,
    "object_path": "syllabi/1/versions/1/uuid.pdf"
  }
}
```

**Signed URL:**
- Format: `https://xxxxx.supabase.co/storage/v1/object/sign/...` (Supabase Cloud)
- Hoặc: `http://localhost:8000/storage/v1/object/sign/...` (Local Supabase)
- Expires after `expires_in` seconds (default: 3600 = 1 hour)
- Private bucket access
- No authentication required (signed URL is the auth)

### 4.4. Rename File

**Endpoint:** `PATCH /files/<file_id>`

**Request:**
```json
{
  "display_name": "New Name.pdf"
}
```

**Authorization:**
- Role: LECTURER
- Owner: Must be owner
- Status: DRAFT

### 4.5. Replace File

**Endpoint:** `POST /files/<file_id>/replace`

**Request:**
- `file`: New file (multipart/form-data)

**Authorization:**
- Role: LECTURER
- Owner: Must be owner
- Status: DRAFT

**Flow:**
1. Upload new file to Supabase
2. Delete old file from Supabase
3. Update metadata in DB
4. If DB fails → Cleanup new file

### 4.6. Delete File

**Endpoint:** `DELETE /files/<file_id>`

**Authorization:**
- Role: LECTURER
- Owner: Must be owner
- Status: DRAFT

**Flow:**
1. Delete from DB
2. Delete from Supabase (best-effort)

---

## 5. Setup Guide

### 5.1. Required Environment Variables

Thêm vào `backend/.env`:

```env
# Enable file storage
FILE_STORAGE_ENABLED=true

# Supabase Configuration (Cloud - Recommended)
SUPABASE_URL=https://xxxxx.supabase.co
# Lấy từ Supabase Dashboard → Project Settings → API → Project URL

SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh4eHh4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTY4MDAwMDAwMCwiZXhwIjoxOTk1NTc2MDAwfQ.xxxxx
# Lấy từ Supabase Dashboard → Project Settings → API → service_role key (secret)
# ⚠️ QUAN TRỌNG: Chọn "service_role" key, KHÔNG phải "anon" key

SUPABASE_BUCKET=syllabus-files
# Tên bucket (mặc định: syllabus-files)

SUPABASE_SIGNED_URL_EXPIRES_IN=3600
# Thời gian hết hạn signed URL (giây, mặc định: 3600 = 1 giờ)

MAX_UPLOAD_MB=20
# Giới hạn kích thước file upload (MB, mặc định: 20MB)
```

### 5.2. Lấy Supabase Credentials (Cloud)

**Bước 1: Tạo Supabase Project (nếu chưa có)**

1. Truy cập https://app.supabase.com
2. Đăng nhập hoặc tạo tài khoản
3. Click **New Project**
4. Điền thông tin và tạo project
5. Đợi 2-3 phút để project được setup

**Bước 2: Lấy Project URL và Service Role Key**

1. Vào **Project Settings** (biểu tượng bánh răng, góc dưới bên trái)
2. Vào tab **API**
3. Copy các thông tin:
   - **Project URL:** `https://xxxxx.supabase.co` → Đây là `SUPABASE_URL`
   - **service_role key:** 
     - Tìm section **Project API keys**
     - Click **Reveal** để hiện key
     - Copy key có label **service_role** (không phải anon key)
     - → Đây là `SUPABASE_SERVICE_ROLE_KEY`

**Lưu ý quan trọng:**
- ⚠️ **service_role key có full access** - không share hoặc commit vào Git
- ⚠️ **anon key không đủ quyền** - phải dùng service_role key
- ⚠️ **Project URL** phải là URL đầy đủ (không có `/` ở cuối)

**Local Supabase (Alternative):**
```bash
# Chạy Supabase local
supabase start

# Lấy thông tin
supabase status

# SUPABASE_URL: API URL (thường là http://localhost:8000)
# SUPABASE_SERVICE_ROLE_KEY: Từ file .env trong thư mục Supabase
```

### 5.3. Tạo Bucket `syllabus-files`

**Supabase Cloud (Recommended):**

1. Truy cập https://app.supabase.com
2. Chọn project của bạn
3. Vào **Storage** trong sidebar (biểu tượng folder)
4. Click **New bucket**
5. Điền thông tin:
   - **Name:** `syllabus-files`
   - **Public bucket:** ❌ **UNCHECKED** (private bucket - quan trọng!)
     - Private bucket đảm bảo chỉ có signed URL mới truy cập được
6. Click **Create bucket**

**Local Supabase (Alternative):**

```bash
# Tạo bucket
supabase storage create syllabus-files --public false

# Verify
supabase storage list
```

### 5.4. Bucket Policy

**Lưu ý:** Vì backend dùng `SERVICE_ROLE_KEY`, nó có full access và bypass RLS. Signed URL sẽ hoạt động mà không cần policy phức tạp.

**Nếu muốn set policy cho an toàn hơn:**
1. Trong Supabase Studio → Storage → Policies
2. Tạo policy cho bucket `syllabus-files`:
   - **Policy name:** `Allow signed URL access`
   - **Allowed operation:** SELECT (read)
   - **Policy definition:**
     ```sql
     (bucket_id = 'syllabus-files'::text)
     ```
   - **Target roles:** `authenticated`, `anon`

---

## 6. Health Check

### 6.1. Endpoint

**GET /files/health** (public, không cần auth)

**Response:**
```json
{
  "success": true,
  "data": {
    "enabled": true,
    "configured": true,
    "provider": "supabase",
    "bucket": "syllabus-files",
    "reason": null,
    "missing": [],
    "reachable": true,
    "env_file": "E:/CNPM_SMD/backend/.env"
  },
  "message": "File storage is enabled and configured"
}
```

**States:**
- `enabled: false` → File storage disabled
- `enabled: true, configured: false` → Missing env vars
- `enabled: true, configured: true` → Ready to use
- `enabled: true, configured: true, reachable: false` (khi gọi `?ping=1`) → Supabase credential/bucket/policy invalid hoặc network error

### 6.2. Frontend Integration

Frontend gọi `/files/health` 1 lần khi component mount để quyết định render UI:
- Nếu `enabled=false` → Show "File storage is disabled"
- Nếu `configured=false` → Show "Storage enabled but not configured"
- Nếu `reachable=false` → Show lỗi “Supabase credentials/bucket/policy invalid”
- Nếu `enabled=true, configured=true` → Load files như bình thường

### 6.3. Quick verification commands

Check health:

```bash
curl -s http://localhost:9999/files/health
curl -s "http://localhost:9999/files/health?ping=1"
```

Upload (LECTURER owner + DRAFT only):

```bash
curl -X POST http://localhost:9999/files/upload \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -F "syllabus_version_id=<DRAFT_VERSION_ID>" \
  -F "file=@./sample.pdf"
```

List attachments by version:

```bash
curl -H "Authorization: Bearer <JWT_TOKEN>" \
  http://localhost:9999/files/version/<DRAFT_VERSION_ID>
```

---

## 7. Troubleshooting

### 7.1. Error: "File storage is disabled"

**Nguyên nhân:** `FILE_STORAGE_ENABLED=false` hoặc không set trong `.env`

**Fix:**
```env
FILE_STORAGE_ENABLED=true
```

**Restart backend** sau khi sửa.

### 7.2. Error: "Supabase configuration missing"

**Nguyên nhân:** Thiếu `SUPABASE_URL` hoặc `SUPABASE_SERVICE_ROLE_KEY`

**Fix:**
- Kiểm tra `.env` có đầy đủ:
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `SUPABASE_BUCKET` (optional, default: syllabus-files)

**Restart backend** sau khi sửa.

### 7.3. Error: "Failed to upload file to Supabase"

**Nguyên nhân có thể:**
1. Supabase URL sai (cloud) hoặc không chạy (local)
2. Service role key sai hoặc không có quyền
3. Bucket chưa được tạo
4. Network issue (firewall, CORS)
5. Bucket policy chặn upload

**Fix cho Supabase Cloud:**
1. **Verify Project URL:**
   - Check `SUPABASE_URL` trong `.env` có đúng format: `https://xxxxx.supabase.co`
   - Không có `/` ở cuối URL
   - Test URL trong browser: `https://xxxxx.supabase.co/rest/v1/` (should return JSON)

2. **Verify Service Role Key:**
   - Vào Supabase Dashboard → Project Settings → API
   - Copy lại **service_role** key (không phải anon key)
   - Đảm bảo key đầy đủ (thường 150+ ký tự)
   - Update `SUPABASE_SERVICE_ROLE_KEY` trong `.env`
   - Restart backend

3. **Verify Bucket tồn tại:**
   - Vào Supabase Dashboard → Storage
   - Check bucket `syllabus-files` có tồn tại
   - Nếu chưa có, tạo mới (xem section 5.3)

4. **Check Network:**
   - Test connection: `curl https://xxxxx.supabase.co/rest/v1/`
   - Check firewall không block HTTPS
   - Check backend có internet access

**Fix cho Local Supabase:**
1. Verify Supabase đang chạy: `supabase status`
2. Verify bucket tồn tại: `supabase storage list`
3. Verify service role key: copy từ Supabase `.env`

### 7.4. Error: "Supabase did not return a signed URL"

**Nguyên nhân:** Bucket policy hoặc RLS block access

**Fix:**
- Vì dùng service role key, nên bypass RLS
- Nếu vẫn lỗi, check bucket có tồn tại và service role key có quyền

### 7.5. Health check trả `configured: false`

**Nguyên nhân:** Thiếu một trong các env vars: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`

**Fix:**
- Check `.env` có đầy đủ các biến
- Restart backend server sau khi sửa `.env`

---

## 8. Security

### 8.1. Service Role Key

- ⚠️ **KHÔNG BAO GIỜ** expose service role key ở frontend
- Chỉ dùng ở backend
- Service role key bypass RLS → có full access

### 8.2. Bucket Policy

- Bucket nên là **private** (không public)
- Dùng signed URL để download (có expiration)
- Backend validate user permissions trước khi generate signed URL

### 8.3. File Validation

- Backend validate file type (PDF/DOCX/DOC)
- Backend validate file size (max 20MB default)
- Backend validate user role (chỉ LECTURER có thể upload)
- Backend validate authorization (owner, DRAFT status)

---

## 9. Test cURL

### 9.1. Health Check

```bash
curl http://localhost:9999/files/health
```

### 9.2. Upload File

```bash
# 1. Login
TOKEN=$(curl -s -X POST http://localhost:9999/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"lecturer","password":"lecturer123"}' \
  | jq -r '.data.token')

# 2. Upload
curl -X POST http://localhost:9999/files/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test.pdf" \
  -F "syllabus_version_id=1"
```

### 9.3. Get Signed URL

```bash
curl -X GET "http://localhost:9999/files/1/signed-url?expires_in=3600" \
  -H "Authorization: Bearer $TOKEN"
```

### 9.4. Download File

```bash
# Get signed URL
SIGNED_URL=$(curl -s -X GET "http://localhost:9999/files/1/signed-url?expires_in=3600" \
  -H "Authorization: Bearer $TOKEN" \
  | jq -r '.data.signed_url')

# Download
curl "$SIGNED_URL" -o downloaded_file.pdf
```

**Lưu ý:** Signed URL từ Supabase Cloud sẽ có format: `https://xxxxx.supabase.co/storage/v1/object/sign/...`

### 9.5. Demo script (login → create draft → upload → list)

From repo root, with backend running and `FILE_STORAGE_ENABLED=true` + Supabase configured:

**Bash (Linux/macOS):**
```bash
export LECTURER_USER=lecturer
export LECTURER_PASS=lecturer123
./scripts/demo_upload_attachment.sh
```

**PowerShell (Windows):**
```powershell
$env:LECTURER_USER = "lecturer"
$env:LECTURER_PASS = "lecturer123"
.\scripts\demo_upload_attachment.ps1
```

The script verifies: health check → login → create draft → upload file → list files (metadata from MSSQL returned).

---

## 10. Production Checklist

### Supabase Cloud Setup:
- [ ] Đã tạo Supabase project trên https://app.supabase.com
- [ ] Đã lấy **Project URL** từ Project Settings → API
- [ ] Đã lấy **service_role key** (không phải anon key) từ Project Settings → API
- [ ] Đã tạo bucket `syllabus-files` trong Storage
- [ ] Bucket là **private** (không public)
- [ ] `FILE_STORAGE_ENABLED=true` trong `.env`
- [ ] `SUPABASE_URL` set đúng (format: `https://xxxxx.supabase.co`)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` set đúng (service_role key, không phải anon)
- [ ] `SUPABASE_BUCKET=syllabus-files` trong `.env`
- [ ] Test upload/download thành công
- [ ] Health check trả `enabled: true, configured: true`
- [ ] File size limit phù hợp với production (`MAX_UPLOAD_MB`)
- [ ] Signed URL expiration phù hợp (`SUPABASE_SIGNED_URL_EXPIRES_IN`)
- [ ] Service role key được bảo mật (không commit vào Git, dùng environment variables)

---

**File Storage đã được tích hợp đầy đủ và sẵn sàng sử dụng.**
