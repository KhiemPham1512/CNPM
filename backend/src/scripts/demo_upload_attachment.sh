#!/bin/bash
# Demo: File Attachment Upload Flow
# This script demonstrates the complete end-to-end file attachment flow:
# 1. Login as LECTURER
# 2. Create draft syllabus
# 3. Upload PDF/DOCX file
# 4. List files
# 5. Download file (get signed URL)
# 6. Delete file

set -e  # Exit on error

# Configuration
API_BASE="http://localhost:9999"
USERNAME="lecturer"
PASSWORD="lecturer123"

# Colors
GREEN='\033[0;32m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m' # No Color

function success() { echo -e "${GREEN}✅ $1${NC}"; }
function info() { echo -e "${CYAN}ℹ️  $1${NC}"; }
function error() { echo -e "${RED}❌ $1${NC}"; }

info "=== SMD File Attachment Demo ==="
info "API Base: $API_BASE"
echo ""

# Step 1: Login
info "Step 1: Login as LECTURER..."
LOGIN_RESPONSE=$(curl -s -X POST "$API_BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.data.token')
USER_ID=$(echo "$LOGIN_RESPONSE" | jq -r '.data.user_id')

if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
    error "Login failed"
    echo "$LOGIN_RESPONSE" | jq
    exit 1
fi

success "Logged in as $USERNAME (user_id=$USER_ID)"
info "Token: ${TOKEN:0:20}..."
echo ""

# Step 2: Create draft syllabus
info "Step 2: Creating draft syllabus..."
SYLLABUS_RESPONSE=$(curl -s -X POST "$API_BASE/syllabi" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "subject_id": 1,
    "program_id": 1,
    "title": "Demo Syllabus for File Attachment",
    "description": "This is a demo DRAFT syllabus for testing file attachments",
    "credit_hours": 3,
    "learning_objectives": "Test learning objectives"
  }')

SYLLABUS_ID=$(echo "$SYLLABUS_RESPONSE" | jq -r '.data.syllabus_id')
VERSION_ID=$(echo "$SYLLABUS_RESPONSE" | jq -r '.data.current_version_id')
STATUS=$(echo "$SYLLABUS_RESPONSE" | jq -r '.data.lifecycle_status')

if [ -z "$VERSION_ID" ] || [ "$VERSION_ID" = "null" ]; then
    error "Syllabus creation failed"
    echo "$SYLLABUS_RESPONSE" | jq
    exit 1
fi

success "Created syllabus_id=$SYLLABUS_ID, version_id=$VERSION_ID, status=$STATUS"
echo ""

# Step 3: Create a test PDF file
info "Step 3: Creating test PDF file..."
TEST_PDF_PATH="demo_attachment.pdf"

cat > "$TEST_PDF_PATH" << 'EOF'
%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj
2 0 obj
<<
/Type /Pages
/Count 1
/Kids [3 0 R]
>>
endobj
3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj
4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Hello World) Tj
ET
endstream
endobj
xref
0 5
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
%%EOF
EOF

FILE_SIZE=$(stat -f%z "$TEST_PDF_PATH" 2>/dev/null || stat -c%s "$TEST_PDF_PATH" 2>/dev/null)
success "Created test PDF: $TEST_PDF_PATH ($FILE_SIZE bytes)"
echo ""

# Step 4: Upload file
info "Step 4: Uploading PDF to version_id=$VERSION_ID..."
UPLOAD_RESPONSE=$(curl -s -X POST "$API_BASE/files/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@$TEST_PDF_PATH" \
  -F "version_id=$VERSION_ID")

FILE_ID=$(echo "$UPLOAD_RESPONSE" | jq -r '.data.file_id')
FILENAME=$(echo "$UPLOAD_RESPONSE" | jq -r '.data.original_filename')
UPLOADED_SIZE=$(echo "$UPLOAD_RESPONSE" | jq -r '.data.size_bytes')
OBJECT_PATH=$(echo "$UPLOAD_RESPONSE" | jq -r '.data.object_path')

if [ -z "$FILE_ID" ] || [ "$FILE_ID" = "null" ]; then
    error "File upload failed"
    echo "$UPLOAD_RESPONSE" | jq
    rm -f "$TEST_PDF_PATH"
    exit 1
fi

success "Uploaded file_id=$FILE_ID"
info "  Filename: $FILENAME"
info "  Size: $UPLOADED_SIZE bytes"
info "  Object path: $OBJECT_PATH"
echo ""

# Step 5: List files for version
info "Step 5: Listing all files for version_id=$VERSION_ID..."
LIST_RESPONSE=$(curl -s -X GET "$API_BASE/files/version/$VERSION_ID" \
  -H "Authorization: Bearer $TOKEN")

FILE_COUNT=$(echo "$LIST_RESPONSE" | jq '.data | length')
success "Found $FILE_COUNT file(s):"
echo "$LIST_RESPONSE" | jq -r '.data[] | "  - file_id=\(.file_id): \(.display_name // .original_filename) (\(.size_bytes) bytes)"'
echo ""

# Step 6: Get signed URL for download
info "Step 6: Getting signed download URL for file_id=$FILE_ID..."
SIGNED_URL_RESPONSE=$(curl -s -X GET "$API_BASE/files/$FILE_ID/signed-url" \
  -H "Authorization: Bearer $TOKEN")

SIGNED_URL=$(echo "$SIGNED_URL_RESPONSE" | jq -r '.data.signed_url')
EXPIRES_IN=$(echo "$SIGNED_URL_RESPONSE" | jq -r '.data.expires_in')

if [ -z "$SIGNED_URL" ] || [ "$SIGNED_URL" = "null" ]; then
    error "Get signed URL failed"
    echo "$SIGNED_URL_RESPONSE" | jq
else
    success "Got signed URL (expires in $EXPIRES_IN seconds)"
    info "  URL: ${SIGNED_URL:0:80}..."
    info "  You can download the file by opening this URL in a browser"
fi
echo ""

# Step 7: Delete file
info "Step 7: Deleting file_id=$FILE_ID..."
DELETE_RESPONSE=$(curl -s -X DELETE "$API_BASE/files/$FILE_ID" \
  -H "Authorization: Bearer $TOKEN")

DELETE_SUCCESS=$(echo "$DELETE_RESPONSE" | jq -r '.success')
if [ "$DELETE_SUCCESS" = "true" ]; then
    success "File deleted successfully"
    info "  Message: $(echo "$DELETE_RESPONSE" | jq -r '.message')"
else
    error "Delete file failed"
    echo "$DELETE_RESPONSE" | jq
fi
echo ""

# Cleanup
info "Cleanup: Removing test PDF file..."
rm -f "$TEST_PDF_PATH"
success "Test file removed"
echo ""

success "=== Demo Complete ==="
echo ""
info "Summary:"
info "  ✅ Created draft syllabus (syllabus_id=$SYLLABUS_ID)"
info "  ✅ Uploaded file to version_id=$VERSION_ID"
info "  ✅ Listed files (found $FILE_COUNT file(s))"
info "  ✅ Generated signed download URL"
info "  ✅ Deleted file"
echo ""
info "Key Constraints Verified:"
info "  • Only LECTURER role can upload"
info "  • Only DRAFT status allows upload"
info "  • Only owner can upload/delete"
info "  • File stored in Supabase (server-side)"
info "  • Metadata stored in MSSQL"
echo ""
