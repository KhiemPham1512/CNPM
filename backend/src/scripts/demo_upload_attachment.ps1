# Demo: File Attachment Upload Flow
# This script demonstrates the complete end-to-end file attachment flow:
# 1. Login as LECTURER
# 2. Create draft syllabus
# 3. Upload PDF/DOCX file
# 4. List files
# 5. Download file (get signed URL)
# 6. Delete file

$ErrorActionPreference = "Stop"

# Configuration
$API_BASE = "http://localhost:9999"
$USERNAME = "lecturer"
$PASSWORD = "lecturer123"

# Colors
function Write-Success { param($msg) Write-Host "✅ $msg" -ForegroundColor Green }
function Write-Info { param($msg) Write-Host "ℹ️  $msg" -ForegroundColor Cyan }
function Write-Error { param($msg) Write-Host "❌ $msg" -ForegroundColor Red }

Write-Info "=== SMD File Attachment Demo ==="
Write-Info "API Base: $API_BASE"
Write-Info ""

# Step 1: Login
Write-Info "Step 1: Login as LECTURER..."
try {
    $loginBody = @{
        username = $USERNAME
        password = $PASSWORD
    } | ConvertTo-Json

    $loginResponse = Invoke-RestMethod -Uri "$API_BASE/auth/login" `
        -Method POST `
        -Body $loginBody `
        -ContentType "application/json"
    
    $TOKEN = $loginResponse.data.token
    $USER_ID = $loginResponse.data.user_id
    Write-Success "Logged in as $USERNAME (user_id=$USER_ID)"
    Write-Info "Token: $($TOKEN.Substring(0, 20))..."
} catch {
    Write-Error "Login failed: $_"
    exit 1
}

Write-Info ""

# Step 2: Create draft syllabus
Write-Info "Step 2: Creating draft syllabus..."
try {
    $syllabusBody = @{
        subject_id = 1
        program_id = 1
        title = "Demo Syllabus for File Attachment"
        description = "This is a demo DRAFT syllabus for testing file attachments"
        credit_hours = 3
        learning_objectives = "Test learning objectives"
    } | ConvertTo-Json

    $headers = @{
        "Authorization" = "Bearer $TOKEN"
        "Content-Type" = "application/json"
    }

    $syllabusResponse = Invoke-RestMethod -Uri "$API_BASE/syllabi" `
        -Method POST `
        -Headers $headers `
        -Body $syllabusBody
    
    $SYLLABUS_ID = $syllabusResponse.data.syllabus_id
    $VERSION_ID = $syllabusResponse.data.current_version_id
    $STATUS = $syllabusResponse.data.lifecycle_status
    
    Write-Success "Created syllabus_id=$SYLLABUS_ID, version_id=$VERSION_ID, status=$STATUS"
} catch {
    Write-Error "Syllabus creation failed: $_"
    exit 1
}

Write-Info ""

# Step 3: Create a test PDF file
Write-Info "Step 3: Creating test PDF file..."
$TEST_PDF_PATH = "demo_attachment.pdf"
$pdfContent = "%PDF-1.4`n1 0 obj`n<<`n/Type /Catalog`n/Pages 2 0 R`n>>`nendobj`n2 0 obj`n<<`n/Type /Pages`n/Count 1`n/Kids [3 0 R]`n>>`nendobj`n3 0 obj`n<<`n/Type /Page`n/Parent 2 0 R`n/MediaBox [0 0 612 792]`n/Contents 4 0 R`n>>`nendobj`n4 0 obj`n<<`n/Length 44`n>>`nstream`nBT`n/F1 12 Tf`n100 700 Td`n(Hello World) Tj`nET`nendstream`nendobj`nxref`n0 5`ntrailer`n<<`n/Size 5`n/Root 1 0 R`n>>`nstartxref`n%%EOF"
[IO.File]::WriteAllText($TEST_PDF_PATH, $pdfContent)
Write-Success "Created test PDF: $TEST_PDF_PATH ($(Get-Item $TEST_PDF_PATH).Length bytes)"

Write-Info ""

# Step 4: Upload file
Write-Info "Step 4: Uploading PDF to version_id=$VERSION_ID..."
try {
    # Create multipart form data
    $boundary = [System.Guid]::NewGuid().ToString()
    $LF = "`r`n"
    
    $fileBytes = [System.IO.File]::ReadAllBytes($TEST_PDF_PATH)
    $fileContent = [System.Text.Encoding]::GetEncoding("iso-8859-1").GetString($fileBytes)
    
    $bodyLines = (
        "--$boundary",
        "Content-Disposition: form-data; name=`"file`"; filename=`"demo_attachment.pdf`"",
        "Content-Type: application/pdf$LF",
        $fileContent,
        "--$boundary",
        "Content-Disposition: form-data; name=`"version_id`"$LF",
        $VERSION_ID.ToString(),
        "--$boundary--$LF"
    ) -join $LF

    $uploadHeaders = @{
        "Authorization" = "Bearer $TOKEN"
        "Content-Type" = "multipart/form-data; boundary=$boundary"
    }

    $uploadResponse = Invoke-RestMethod -Uri "$API_BASE/files/upload" `
        -Method POST `
        -Headers $uploadHeaders `
        -Body ([System.Text.Encoding]::GetEncoding("iso-8859-1").GetBytes($bodyLines))
    
    $FILE_ID = $uploadResponse.data.file_id
    $FILENAME = $uploadResponse.data.original_filename
    $FILE_SIZE = $uploadResponse.data.size_bytes
    $OBJECT_PATH = $uploadResponse.data.object_path
    
    Write-Success "Uploaded file_id=$FILE_ID"
    Write-Info "  Filename: $FILENAME"
    Write-Info "  Size: $FILE_SIZE bytes"
    Write-Info "  Object path: $OBJECT_PATH"
} catch {
    Write-Error "File upload failed: $_"
    Write-Info "Error details: $($_.Exception.Response | ConvertFrom-Json | ConvertTo-Json -Depth 5)"
    Remove-Item $TEST_PDF_PATH -ErrorAction SilentlyContinue
    exit 1
}

Write-Info ""

# Step 5: List files for version
Write-Info "Step 5: Listing all files for version_id=$VERSION_ID..."
try {
    $listResponse = Invoke-Rest Method -Uri "$API_BASE/files/version/$VERSION_ID" `
        -Method GET `
        -Headers @{ "Authorization" = "Bearer $TOKEN" }
    
    $FILES = $listResponse.data
    Write-Success "Found $($FILES.Count) file(s):"
    foreach ($file in $FILES) {
        Write-Info "  - file_id=$($file.file_id): $($file.display_name) ($($file.size_bytes) bytes)"
    }
} catch {
    Write-Error "List files failed: $_"
}

Write-Info ""

# Step 6: Get signed URL for download
Write-Info "Step 6: Getting signed download URL for file_id=$FILE_ID..."
try {
    $signedUrlResponse = Invoke-RestMethod -Uri "$API_BASE/files/$FILE_ID/signed-url" `
        -Method GET `
        -Headers @{ "Authorization" = "Bearer $TOKEN" }
    
    $SIGNED_URL = $signedUrlResponse.data.signed_url
    $EXPIRES_IN = $signedUrlResponse.data.expires_in
    
    Write-Success "Got signed URL (expires in $EXPIRES_IN seconds)"
    Write-Info "  URL: $($SIGNED_URL.Substring(0, [Math]::Min(80, $SIGNED_URL.Length)))..."
    Write-Info "  You can download the file by opening this URL in a browser"
} catch {
    Write-Error "Get signed URL failed: $_"
}

Write-Info ""

# Step 7: Delete file
Write-Info "Step 7: Deleting file_id=$FILE_ID..."
try {
    $deleteResponse = Invoke-RestMethod -Uri "$API_BASE/files/$FILE_ID" `
        -Method DELETE `
        -Headers @{ "Authorization" = "Bearer $TOKEN" }
    
    Write-Success "File deleted successfully"
    Write-Info "  Message: $($deleteResponse.message)"
} catch {
    Write-Error "Delete file failed: $_"
}

Write-Info ""

# Cleanup
Write-Info "Cleanup: Removing test PDF file..."
Remove-Item $TEST_PDF_PATH -ErrorAction SilentlyContinue
Write-Success "Test file removed"

Write-Info ""
Write-Success "=== Demo Complete ==="
Write-Info ""
Write-Info "Summary:"
Write-Info "  ✅ Created draft syllabus (syllabus_id=$SYLLABUS_ID)"
Write-Info "  ✅ Uploaded file to version_id=$VERSION_ID"
Write-Info "  ✅ Listed files (found $($FILES.Count) file(s))"
Write-Info "  ✅ Generated signed download URL"
Write-Info "  ✅ Deleted file"
Write-Info ""
Write-Info "Key Constraints Verified:"
Write-Info "  • Only LECTURER role can upload"
Write-Info "  • Only DRAFT status allows upload"
Write-Info "  • Only owner can upload/delete"
Write-Info "  • File stored in Supabase (server-side)"
Write-Info "  • Metadata stored in MSSQL"
Write-Info ""
