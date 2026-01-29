"""
Test File Upload Flow

Tests the complete file upload, list, and delete flow for syllabus attachments.
Validates DRAFT + owner + LECTURER constraints.
"""
import io
import pytest
from infrastructure.models.user import User as UserModel
from infrastructure.models.role import Role as RoleModel
from infrastructure.models.syllabus import Syllabus as SyllabusModel
from infrastructure.models.syllabus_version import SyllabusVersion as SyllabusVersionModel
from infrastructure.models.file_asset import FileAsset as FileAssetModel
from domain.constants import WORKFLOW_DRAFT, WORKFLOW_PENDING_REVIEW, ROLE_LECTURER, ROLE_STUDENT


# Mock Supabase storage for testing (to avoid actual uploads)
class MockSupabaseStorage:
    def __init__(self):
        self.uploaded_files = {}
    
    def upload_file(self, file_data, syllabus_id, version_id, original_filename, mime_type):
        object_path = f"syllabi/{syllabus_id}/versions/{version_id}/test_{original_filename}"
        self.uploaded_files[object_path] = file_data
        return object_path, len(file_data)
    
    def delete_object(self, object_path):
        if object_path in self.uploaded_files:
            del self.uploaded_files[object_path]
        return True


@pytest.fixture
def setup_test_data(test_db_session):
    """
    Create test data:
    - 2 users: lecturer1 (owner), student1
    - 1 syllabus owned by lecturer1
    - 2 versions: v1 (DRAFT), v2 (PENDING_REVIEW)
    """
    # Create roles
    lecturer_role = RoleModel(role_name=ROLE_LECTURER, description='Lecturer role')
    student_role = RoleModel(role_name=ROLE_STUDENT, description='Student role')
    test_db_session.add_all([lecturer_role, student_role])
    test_db_session.flush()
    
    # Create users
    lecturer1 = UserModel(
        username='lecturer1',
        password_hash='hashed',
        full_name='Lecturer One',
        email='lecturer1@test.edu',
        status='ACTIVE'
    )
   student1 = UserModel(
        username='student1',
        password_hash='hashed',
        full_name='Student One',
        email='student1@test.edu',
        status='ACTIVE'
    )
    test_db_session.add_all([lecturer1, student1])
    test_db_session.flush()
    
    # Assign roles
    lecturer1.roles.append(lecturer_role)
    student1.roles.append(student_role)
    test_db_session.flush()
    
    # Create syllabus
    syllabus = SyllabusModel(
        subject_id=1,
        program_id=1,
        owner_lecturer_id=lecturer1.user_id,
        lifecycle_status=WORKFLOW_DRAFT
    )
    test_db_session.add(syllabus)
    test_db_session.flush()
    
    # Create versions
    v1 = SyllabusVersionModel(
        syllabus_id=syllabus.syllabus_id,
        version_number=1,
        title='Test Syllabus v1',
        description='DRAFT version',
        credit_hours=3,
        workflow_status=WORKFLOW_DRAFT,
        author_id=lecturer1.user_id
    )
    v2 = SyllabusVersionModel(
        syllabus_id=syllabus.syllabus_id,
        version_number=2,
        title='Test Syllabus v2',
        description='PENDING_REVIEW version',
        credit_hours=3,
        workflow_status=WORKFLOW_PENDING_REVIEW,
        author_id=lecturer1.user_id
    )
    test_db_session.add_all([v1, v2])
    test_db_session.commit()
    
    return {
        'lecturer1': lecturer1,
        'student1': student1,
        'syllabus': syllabus,
        'draft_version': v1,
        'pending_version': v2
    }


def test_upload_file_happy_path(client, setup_test_data, monkeypatch):
    """
    Test happy path: LECTURER uploads PDF for DRAFT version.
    Expected: 201 Created, file metadata in DB, file in Supabase
    """
    data = setup_test_data
    
    # Login as lecturer1
    login_response = client.post('/auth/login', json={
        'username': 'lecturer1',
        'password': 'password123'  # Assumes this is the test password
    })
    assert login_response.status_code == 200
    token = login_response.json['data']['token']
    
    # Mock Supabase storage
    mock_storage = MockSupabaseStorage()
    monkeypatch.setattr(
        'infrastructure.services.supabase_storage.SupabaseStorageService',
        lambda *args, **kwargs: mock_storage
    )
    
    # Create test PDF file
    pdf_content = b'%PDF-1.4 fake pdf content'
    file_data = {
        'file': (io.BytesIO(pdf_content), 'test_syllabus.pdf', 'application/pdf'),
        'version_id': data['draft_version'].version_id
    }
    
    # Upload file
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 201
    result = response.json
    assert result['success'] is True
    assert 'file_id' in result['data']
    assert result['data']['original_filename'] == 'test_syllabus.pdf'
    assert result['data']['mime_type'] == 'application/pdf'
    assert result['data']['size_bytes'] == len(pdf_content)
    
    # Verify DB record
    file_id = result['data']['file_id']
    db_file = test_db_session.query(FileAssetModel).filter_by(file_id=file_id).first()
    assert db_file is not None
    assert db_file.syllabus_version_id == data['draft_version'].version_id
    assert db_file.uploaded_by == data['lecturer1'].user_id


def test_upload_invalid_file_type(client, setup_test_data):
    """
    Test upload with invalid file type (.txt).
    Expected: 422 Unprocessable Entity
    """
    data = setup_test_data
    
    # Login
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Try to upload .txt file
    txt_content = b'This is a text file'
    file_data = {
        'file': (io.BytesIO(txt_content), 'test.txt', 'text/plain'),
        'version_id': data['draft_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 422
    result = response.json
    assert result['success'] is False
    assert 'not allowed' in result['message'].lower()


def test_upload_not_owner(client, setup_test_data, test_db_session):
    """
    Test upload by non-owner LECTURER.
    Expected: 403 Forbidden
    """
    # Create another lecturer (not owner)
    lecturer2 = UserModel(
        username='lecturer2',
        password_hash='hashed',
        full_name='Lecturer Two',
        email='lecturer2@test.edu',
        status='ACTIVE'
    )
    lecturer_role = test_db_session.query(RoleModel).filter_by(role_name=ROLE_LECTURER).first()
    lecturer2.roles.append(lecturer_role)
    test_db_session.add(lecturer2)
    test_db_session.commit()
    
    # Login as lecturer2
    login_response = client.post('/auth/login', json={'username': 'lecturer2', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Try to upload to draft owned by lecturer1
    pdf_content = b'%PDF-1.4'
    file_data = {
        'file': (io.BytesIO(pdf_content), 'test.pdf', 'application/pdf'),
        'version_id': setup_test_data['draft_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 403
    assert response.json['success'] is False


def test_upload_not_draft_status(client, setup_test_data):
    """
    Test upload to version with PENDING_REVIEW status (not DRAFT).
    Expected: 409 Conflict
    """
    data = setup_test_data
    
    # Login as owner
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Try to upload to PENDING_REVIEW version
    pdf_content = b'%PDF-1.4'
    file_data = {
        'file': (io.BytesIO(pdf_content), 'test.pdf', 'application/pdf'),
        'version_id': data['pending_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 409
    result = response.json
    assert result['success'] is False
    assert 'draft' in result['message'].lower()


def test_upload_not_lecturer_role(client, setup_test_data):
    """
    Test upload by STUDENT role (not LECTURER).
    Expected: 403 Forbidden (role check at controller level)
    """
    # Login as student
    login_response = client.post('/auth/login', json={'username': 'student1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Try to upload
    pdf_content = b'%PDF-1.4'
    file_data = {
        'file': (io.BytesIO(pdf_content), 'test.pdf', 'application/pdf'),
        'version_id': setup_test_data['draft_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 403
    assert 'role' in response.json['message'].lower() or 'forbidden' in response.json['message'].lower()


def test_upload_storage_disabled(client, setup_test_data, monkeypatch):
    """
    Test upload when FILE_STORAGE_ENABLED=false.
    Expected: 503 Service Unavailable
    """
    # Disable file storage
    monkeypatch.setenv('FILE_STORAGE_ENABLED', 'false')
    
    # Login as lecturer
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Try to upload
    pdf_content = b'%PDF-1.4'
    file_data = {
        'file': (io.BytesIO(pdf_content), 'test.pdf', 'application/pdf'),
        'version_id': setup_test_data['draft_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 503
    result = response.json
    assert result['success'] is False
    assert 'disabled' in result['message'].lower()


def test_upload_exceeds_size_limit(client, setup_test_data):
    """
    Test upload with file > 20MB.
    Expected: 413 Payload Too Large
    """
    # Login as lecturer
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Create file > 20MB
    large_content = b'0' * (21 * 1024 * 1024)  # 21MB
    file_data = {
        'file': (io.BytesIO(large_content), 'large.pdf', 'application/pdf'),
        'version_id': setup_test_data['draft_version'].version_id
    }
    
    response = client.post(
        '/files/upload',
        data=file_data,
        headers={'Authorization': f'Bearer {token}'},
        content_type='multipart/form-data'
    )
    
    assert response.status_code == 413
    assert 'size' in response.json['message'].lower()


def test_list_files_by_version(client, setup_test_data, test_db_session):
    """
    Test listing files for a version.
    Expected: 200 OK with array of files
    """
    # Create file record in DB
    file_asset = FileAssetModel(
        syllabus_version_id=setup_test_data['draft_version'].version_id,
        original_filename='test.pdf',
        display_name='Test PDF',
        bucket='syllabus-files',
        object_path='syllabi/1/versions/1/test.pdf',
        mime_type='application/pdf',
        size_bytes=1024,
        uploaded_by=setup_test_data['lecturer1'].user_id,
        created_at=datetime.utcnow()
    )
    test_db_session.add(file_asset)
    test_db_session.commit()
    
    # Login as lecturer
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # List files
    response = client.get(
        f'/files/version/{setup_test_data["draft_version"].version_id}',
        headers={'Authorization': f'Bearer {token}'}
    )
    
    assert response.status_code == 200
    result = response.json
    assert result['success'] is True
    assert isinstance(result['data'], list)
    assert len(result['data']) >= 1
    assert result['data'][0]['original_filename'] == 'test.pdf'


def test_delete_file_happy_path(client, setup_test_data, test_db_session, monkeypatch):
    """
    Test deleting file by owner in DRAFT.
    Expected: 200 OK, file removed from DB and Supabase
    """
    # Create file
    file_asset = FileAssetModel(
        syllabus_version_id=setup_test_data['draft_version'].version_id,
        original_filename='to_delete.pdf',
        display_name='To Delete',
        bucket='syllabus-files',
        object_path='syllabi/1/versions/1/to_delete.pdf',
        mime_type='application/pdf',
        size_bytes=512,
        uploaded_by=setup_test_data['lecturer1'].user_id,
        created_at=datetime.utcnow()
    )
    test_db_session.add(file_asset)
    test_db_session.commit()
    file_id = file_asset.file_id
    
    # Mock Supabase
    mock_storage = MockSupabaseStorage()
    mock_storage.uploaded_files[file_asset.object_path] = b'fake'
    monkeypatch.setattr(
        'infrastructure.services.supabase_storage.SupabaseStorageService',
        lambda *args, **kwargs: mock_storage
    )
    
    # Login
    login_response = client.post('/auth/login', json={'username': 'lecturer1', 'password': 'password123'})
    token = login_response.json['data']['token']
    
    # Delete
    response = client.delete(
        f'/files/{file_id}',
        headers={'Authorization': f'Bearer {token}'}
    )
    
    assert response.status_code == 200
    assert response.json['success'] is True
    
    # Verify deleted from DB
    db_file = test_db_session.query(FileAssetModel).filter_by(file_id=file_id).first()
    assert db_file is None
    
    # Verify deleted from Supabase
    assert file_asset.object_path not in mock_storage.uploaded_files


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
