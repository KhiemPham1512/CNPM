"""
App health check endpoint.

Returns status, db connectivity, file storage status, and timestamp.
No authentication required.
"""
from datetime import datetime, timezone
from flask import Blueprint, current_app
from sqlalchemy import text

from api.responses import success_response
from api.utils.db import get_db_session

bp = Blueprint('health', __name__, url_prefix='/health')


@bp.route('', methods=['GET'])
@bp.route('/', methods=['GET'])
def app_health():
    """
    App health check: DB connectivity, file storage status, timestamp.
    ---
    get:
      summary: App health (DB + storage + timestamp)
      tags: [Health]
      responses:
        200:
          description: Health status
    """
    db_status = "ok"
    db_error = None
    try:
        session = get_db_session()
        session.execute(text("SELECT 1"))
    except Exception as e:
        db_status = "fail"
        db_error = str(e)[:200]  # Truncate to avoid leaking internals

    storage_status = "disabled"
    if current_app.config.get('FILE_STORAGE_ENABLED'):
        if current_app.config.get('SUPABASE_URL') and current_app.config.get('SUPABASE_SERVICE_ROLE_KEY'):
            storage_status = "configured"
        else:
            storage_status = "missing_config"

    data = {
        "status": "ok" if db_status == "ok" else "degraded",
        "db": db_status,
        "storage": storage_status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    if db_error:
        data["db_error"] = db_error

    return success_response(data, "Health check")
