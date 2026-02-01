import logging
from typing import Tuple
from flask import Blueprint, Response, request
from api.responses import success_response, error_response, not_found_response, validation_error_response
from api.message_codes import err, MSG07_CONFLICT_DUPLICATE
from api.utils.authz import token_required, role_required, get_user_id_from_token
from api.utils.db import get_db_session
from dependency_container import container
from sqlalchemy.exc import IntegrityError
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

bp = Blueprint('public', __name__, url_prefix='/public')


@bp.route('/syllabi', methods=['GET'])
def search_syllabi() -> Tuple[Response, int]:
    """
    Search published syllabi (Public endpoint - no authentication required)
    ---
    get:
      summary: Search published syllabi by subject code/name or keyword
      tags:
        - Public
      parameters:
        - name: query
          in: query
          required: false
          schema:
            type: string
          description: Search query (subject code, name, or keyword)
        - name: search
          in: query
          required: false
          schema:
            type: string
          description: Alias for query parameter
      responses:
        200:
          description: List of published syllabi
          content:
            application/json:
              schema:
                type: object
                properties:
                  success:
                    type: boolean
                    example: true
                  data:
                    type: array
                    items:
                      type: object
                  message:
                    type: string
                    example: "Published syllabi retrieved successfully"
    """
    db = get_db_session()
    try:
        syllabus_service = container.syllabus_service(db)
        
        # Get search query from request
        query = request.args.get('query') or request.args.get('search', '').strip()
        
        # Get all published syllabi
        published_syllabi = syllabus_service.list_syllabi_by_status('PUBLISHED')
        
        # Filter by query if provided
        if query:
            query_lower = query.lower()
            filtered = []
            for syllabus in published_syllabi:
                # Search in subject_id, program_id, syllabus_id (as strings)
                if (str(syllabus.subject_id).lower() in query_lower or
                    str(syllabus.program_id).lower() in query_lower or
                    str(syllabus.syllabus_id).lower() in query_lower):
                    filtered.append(syllabus)
            
            published_syllabi = filtered
        
        from api.schemas.syllabus import SyllabusResponseSchema
        response_schema = SyllabusResponseSchema()
        syllabi_data = response_schema.dump(published_syllabi, many=True)
        
        return success_response(data=syllabi_data, message='Published syllabi retrieved successfully')
    except Exception as e:
        logger.exception(f"Error searching published syllabi: {e}")
        error_str = str(e).lower()
        if 'connection' in error_str or 'unavailable' in error_str or 'timeout' in error_str:
            return error_response('Database service temporarily unavailable', 503)
        return error_response('Failed to retrieve published syllabi', 500)


@bp.route('/syllabi/<int:syllabus_id>', methods=['GET'])
def get_public_syllabus(syllabus_id: int) -> Tuple[Response, int]:
    """
    Get published syllabus detail (Public endpoint - no authentication required)
    ---
    get:
      summary: Get published syllabus detail
      tags:
        - Public
      parameters:
        - name: syllabus_id
          in: path
          required: true
          schema:
            type: integer
      responses:
        200:
          description: Published syllabus detail
          content:
            application/json:
              schema:
                type: object
                properties:
                  success:
                    type: boolean
                    example: true
                  data:
                    type: object
                  message:
                    type: string
                    example: "Published syllabus retrieved successfully"
        404:
          description: Syllabus not found or not published
    """
    db = get_db_session()
    try:
        syllabus_service = container.syllabus_service(db)
        syllabus = syllabus_service.get_by_id(syllabus_id)
        
        if not syllabus:
            return not_found_response(f'Syllabus record #{syllabus_id} not found in repository')
        
        # Only allow viewing PUBLISHED syllabi
        if syllabus.lifecycle_status != 'PUBLISHED':
            return error_response(f'Syllabus #{syllabus_id} exists but status is {syllabus.lifecycle_status}, not PUBLISHED', 403)
        
        from api.schemas.syllabus import SyllabusResponseSchema
        response_schema = SyllabusResponseSchema()
        syllabus_data = response_schema.dump(syllabus)
        
        # Add content and assets if available
        try:
            from infrastructure.models.ai_summary import AiSummary
            from infrastructure.models.syllabus_section import SyllabusSection
            from infrastructure.models.file_asset import FileAsset
            
            if syllabus.current_version_id:
                # AI Summary
                ai_summary = db.query(AiSummary).filter_by(
                    version_id=syllabus.current_version_id
                ).first()
                if ai_summary:
                    syllabus_data['ai_summary'] = {
                        'summary_id': ai_summary.summary_id,
                        'summary_text': ai_summary.summary_text,
                        'generated_at': ai_summary.generated_at.isoformat() if ai_summary.generated_at else None,
                    }
                else:
                    syllabus_data['ai_summary'] = None
                
                # Sections
                sections = db.query(SyllabusSection).filter_by(
                    version_id=syllabus.current_version_id
                ).all()
                syllabus_data['sections'] = [
                    {
                        'section_id': s.section_id,
                        'section_key': s.section_key,
                        'title': s.title,
                        'content_text': s.content_text
                    } for s in sections
                ]
                
                # Files
                from infrastructure.services.supabase_storage import get_supabase_storage_service
                storage_service = None
                try:
                    storage_service = get_supabase_storage_service()
                except Exception as storage_err:
                    logger.warning(f"Supabase storage service not available for public URLs: {storage_err}")

                files = db.query(FileAsset).filter_by(
                    syllabus_version_id=syllabus.current_version_id
                ).all()
                
                syllabus_data['files'] = []
                for f in files:
                    public_url = None
                    if storage_service:
                        try:
                            # Generate a signed URL (24-hour expiry) for public viewing
                            public_url = storage_service.get_signed_url(f.object_path, expires_in=86400)
                        except Exception as e:
                            logger.error(f"Failed to generate signed URL for file {f.file_id}: {e}")
                    
                    syllabus_data['files'].append({
                        'file_id': f.file_id,
                        'file_name': f.original_filename,
                        'file_type': f.mime_type,
                        'file_size': f.size_bytes,
                        'public_url': public_url
                    })
        except Exception as inner_e:
            logger.warning(f"Error loading extra assets for public syllabus {syllabus_id}: {inner_e}")
            # Don't fail the whole request if just AI/files fail
            syllabus_data['ai_summary'] = None
            syllabus_data['sections'] = []
            syllabus_data['files'] = []
        
        return success_response(data=syllabus_data, message='Published syllabus retrieved successfully')
    except Exception as e:
        logger.exception(f"Error getting public syllabus {syllabus_id}: {e}")
        error_str = str(e).lower()
        if 'connection' in error_str or 'unavailable' in error_str or 'timeout' in error_str:
            return error_response('Database service temporarily unavailable', 503)
        return error_response('Failed to retrieve syllabus', 500)


@bp.route('/syllabi/<int:syllabus_id>/subscribe', methods=['POST'])
@token_required
def subscribe_syllabus(syllabus_id: int) -> Tuple[Response, int]:
    """
    Subscribe to syllabus updates (Student/Public - requires authentication)
    ---
    post:
      summary: Subscribe to syllabus updates
      security:
        - Bearer: []
      tags:
        - Public
      parameters:
        - name: syllabus_id
          in: path
          required: true
          schema:
            type: integer
      responses:
        200:
          description: Subscription created successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  success:
                    type: boolean
                    example: true
                  data:
                    type: object
                    properties:
                      sub_id:
                        type: integer
                      syllabus_id:
                        type: integer
                      user_id:
                        type: integer
                  message:
                    type: string
                    example: "Subscribed successfully"
        400:
          description: Already subscribed or invalid request
        404:
          description: Syllabus not found or not published
        401:
          description: Unauthorized
    """
    db = get_db_session()
    try:
        user_id = get_user_id_from_token()
        
        # Verify syllabus exists and is published
        syllabus_service = container.syllabus_service(db)
        syllabus = syllabus_service.get_by_id(syllabus_id)
        
        if not syllabus:
            return not_found_response('Syllabus not found')
        
        if syllabus.lifecycle_status != 'PUBLISHED':
            return error_response('Can only subscribe to published syllabi', 400)
        
        # Check if already subscribed
        from infrastructure.models.subscription import Subscription
        existing = db.query(Subscription).filter_by(
            user_id=user_id,
            syllabus_id=syllabus_id
        ).first()
        
        if existing:
            return err(MSG07_CONFLICT_DUPLICATE, 'Already subscribed to this syllabus', 409)
        
        # Create subscription
        subscription = Subscription(
            user_id=user_id,
            syllabus_id=syllabus_id,
            created_at=datetime.now(timezone.utc)
        )
        db.add(subscription)
        db.commit()
        
        return success_response(
            data={
                'sub_id': subscription.sub_id,
                'syllabus_id': subscription.syllabus_id,
                'user_id': subscription.user_id,
            },
            message='Subscribed successfully'
        )
    except IntegrityError as e:
        db.rollback()
        # Once DB constraint exists, duplicates should be enforced here (race-free).
        return err(MSG07_CONFLICT_DUPLICATE, 'Subscription already exists', 409)
    except Exception as e:
        db.rollback()
        logger.exception(f"Error subscribing to syllabus {syllabus_id}: {e}")
        return error_response('Failed to subscribe', 500)


@bp.route('/syllabi/<int:syllabus_id>/feedback', methods=['POST'])
@token_required
def submit_feedback(syllabus_id: int) -> Tuple[Response, int]:
    """
    Submit feedback for a syllabus (Requires authentication)
    ---
    post:
      summary: Submit feedback for a syllabus
      security:
        - Bearer: []
      tags:
        - Public
      parameters:
        - name: syllabus_id
          in: path
          required: true
          schema:
            type: integer
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - content
              properties:
                content:
                  type: string
                  description: Feedback content/report
                  example: "Found an error in section 3.2"
                rating:
                  type: integer
                  description: Optional rating (1-5)
                  example: 4
      responses:
        201:
          description: Feedback submitted successfully
        400:
          description: Invalid input or syllabus not published
        403:
          description: Forbidden (Not a student)
        404:
          description: Syllabus not found
        401:
          description: Unauthorized
        422:
          description: Validation error
    """
    db = get_db_session()
    try:
        user_id = get_user_id_from_token()
        data = request.get_json() or {}
        
        # Validation checks (Step 3)
        content = data.get('content', '').strip()
        if not content:
            return validation_error_response({'content': ['Feedback content is required and cannot be empty']})
        
        if len(content) > 2000:
            return validation_error_response({'content': ['Feedback content exceeds maximum length (2000 characters)']})

        rating = data.get('rating', 0)
        if not isinstance(rating, int) or not (0 <= rating <= 5):
            return validation_error_response({'rating': ['Rating must be an integer between 0 and 5']})
        
        # Verify syllabus exists and is published (Step 4)
        syllabus_service = container.syllabus_service(db)
        syllabus = syllabus_service.get_by_id(syllabus_id)
        
        if not syllabus:
            return not_found_response('Syllabus record not found')
        
        if syllabus.lifecycle_status != 'PUBLISHED':
            # Requirement BR-02: Feedback only for published syllabi
            return error_response('Institutional policy: Feedback is restricted to published academic records', 400)
        
        if not syllabus.current_version_id:
            return error_response('Syllabus has no provisioned version for feedback', 400)
        
        # Create and save feedback (Step 5)
        from infrastructure.models.feedback import Feedback
        feedback = Feedback(
            syllabus_id=syllabus_id,
            version_id=syllabus.current_version_id,
            author_user_id=user_id,
            rating=rating,
            content=content,
            created_at=datetime.now(timezone.utc)
        )
        db.add(feedback)
        db.commit()
        
        # Response (Step 6)
        return success_response(
            data={
                'feedback_id': feedback.feedback_id,
                'syllabus_id': feedback.syllabus_id,
                'content': feedback.content,
                'rating': feedback.rating,
                'created_at': feedback.created_at.isoformat()
            },
            message='Institutional feedback recorded successfully',
            status_code=201
        )
    except Exception as e:
        db.rollback()
        logger.exception(f"Error recording feedback for syllabus {syllabus_id}: {e}")
        return error_response('Internal error while recording academic feedback', 500)
