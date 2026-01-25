from __future__ import annotations

from typing import Any, Optional

from flask import jsonify


def ok(
    data: Any = None,
    message: str = "Success",
    *,
    code: Optional[str] = None,
    status_code: int = 200,
):
    """
    Success response with optional message code.

    Shape (compatible with existing frontend):
      { success: true, message: str, code?: str, data?: any }
    """
    resp: dict[str, Any] = {"success": True, "message": message}
    if code:
        resp["code"] = code
    if data is not None:
        resp["data"] = data
    return jsonify(resp), status_code


def err(
    code: str,
    message: str,
    http_status: int,
    *,
    details: Any = None,
):
    """
    Error response with required message code.

    Shape (compatible with existing frontend):
      { success: false, code: str, message: str, details?: any }
    """
    resp: dict[str, Any] = {"success": False, "code": code, "message": message}
    if details is not None:
        resp["details"] = details
    return jsonify(resp), http_status


# Required code mappings (per docs plan)
MSG01_INVALID_INPUT = "MSG01"
MSG02_NOT_FOUND = "MSG02"
MSG03_FORBIDDEN = "MSG03"
MSG04_INVALID_WORKFLOW_STATE = "MSG04"
MSG05_STORAGE_DISABLED_OR_INVALID_FILE = "MSG05"
MSG06_AI_UNAVAILABLE = "MSG06"
MSG07_CONFLICT_DUPLICATE = "MSG07"

