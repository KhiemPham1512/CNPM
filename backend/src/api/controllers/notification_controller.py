import logging
from typing import Tuple

from flask import Blueprint, Response, request

from api.responses import success_response, error_response
from api.message_codes import (
    err,
    MSG01_INVALID_INPUT,
    MSG02_NOT_FOUND,
    MSG03_FORBIDDEN,
)
from api.schemas.notification import NotificationResponseSchema
from api.utils.authz import token_required, get_user_id_from_token
from api.utils.db import get_db_session
from infrastructure.models.notification import Notification

logger = logging.getLogger(__name__)

bp = Blueprint("notification", __name__, url_prefix="/notifications")


@bp.route("", methods=["GET"])
@token_required
def list_notifications() -> Tuple[Response, int]:
    """
    List notifications for current user.
    ---
    get:
      summary: List notifications for current user
      tags:
        - Notifications
      parameters:
        - name: unread_only
          in: query
          required: false
          schema:
            type: boolean
          description: If true, only return unread notifications
        - name: limit
          in: query
          required: false
          schema:
            type: integer
            example: 50
          description: Max number of items to return (max 200)
        - name: offset
          in: query
          required: false
          schema:
            type: integer
            example: 0
          description: Offset for pagination
      responses:
        200:
          description: Notification list
    """
    user_id = get_user_id_from_token()
    if not user_id:
        return err(MSG03_FORBIDDEN, "User not authenticated", 401)

    unread_only = (request.args.get("unread_only") or "").lower() in ("1", "true", "yes", "y")

    try:
        limit = int(request.args.get("limit", "50"))
        offset = int(request.args.get("offset", "0"))
    except ValueError:
        return err(
            MSG01_INVALID_INPUT,
            "Validation errors",
            422,
            details={"errors": [{"field": "limit/offset", "message": "limit and offset must be integers"}]},
        )

    # Guardrails
    if limit < 1:
        limit = 1
    if limit > 200:
        limit = 200
    if offset < 0:
        offset = 0

    db = get_db_session()
    try:
        q = db.query(Notification).filter_by(user_id=user_id)
        if unread_only:
            q = q.filter_by(is_read=False)

        # Keep query methods simple for testability; do ordering/slicing in Python.
        rows = q.order_by(Notification.created_at.desc()).all()
        rows = rows[offset : offset + limit]

        schema = NotificationResponseSchema()
        data = schema.dump(rows, many=True)
        return success_response(data=data, message="Notifications retrieved successfully")
    except Exception as e:
        logger.exception("Error listing notifications: %s", str(e))
        return error_response("Failed to retrieve notifications", 500)


@bp.route("/read", methods=["POST"])
@token_required
def mark_notifications_read() -> Tuple[Response, int]:
    """
    Mark one or many notifications as read for current user.
    ---
    post:
      summary: Mark notifications as read
      tags:
        - Notifications
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                noti_id:
                  type: integer
                noti_ids:
                  type: array
                  items:
                    type: integer
      responses:
        200:
          description: Marked as read
    """
    user_id = get_user_id_from_token()
    if not user_id:
        return err(MSG03_FORBIDDEN, "User not authenticated", 401)

    payload = request.get_json(silent=True) or {}
    noti_ids = payload.get("noti_ids")
    if noti_ids is None and payload.get("noti_id") is not None:
        noti_ids = [payload.get("noti_id")]

    if not isinstance(noti_ids, list) or not noti_ids or not all(isinstance(x, int) for x in noti_ids):
        return err(
            MSG01_INVALID_INPUT,
            "Validation errors",
            422,
            details={"errors": [{"field": "noti_ids", "message": "Provide noti_ids as a non-empty array of integers"}]},
        )

    db = get_db_session()
    try:
        updated = 0
        for nid in noti_ids:
            noti = db.query(Notification).filter_by(noti_id=nid, user_id=user_id).first()
            if not noti:
                return err(MSG02_NOT_FOUND, f"Notification not found: {nid}", 404)
            if not noti.is_read:
                noti.is_read = True
                updated += 1

        db.commit()
        return success_response(
            data={"updated": updated, "noti_ids": noti_ids},
            message="Notifications marked as read",
        )
    except Exception as e:
        try:
            db.rollback()
        except Exception:
            pass
        logger.exception("Error marking notifications read: %s", str(e))
        return error_response("Failed to update notifications", 500)


@bp.route("/<int:noti_id>", methods=["DELETE"])
@token_required
def delete_notification(noti_id: int) -> Tuple[Response, int]:
    """
    Delete a notification for current user.
    ---
    delete:
      summary: Delete a notification
      tags:
        - Notifications
      parameters:
        - name: noti_id
          in: path
          required: true
          schema:
            type: integer
      responses:
        200:
          description: Deleted
        404:
          description: Not found
    """
    user_id = get_user_id_from_token()
    if not user_id:
        return err(MSG03_FORBIDDEN, "User not authenticated", 401)

    db = get_db_session()
    try:
        noti = db.query(Notification).filter_by(noti_id=noti_id, user_id=user_id).first()
        if not noti:
            return err(MSG02_NOT_FOUND, "Notification not found", 404)

        db.delete(noti)
        db.commit()
        return success_response(message="Notification deleted", data={"noti_id": noti_id})
    except Exception as e:
        try:
            db.rollback()
        except Exception:
            pass
        logger.exception("Error deleting notification: %s", str(e))
        return error_response("Failed to delete notification", 500)

