"""
Chatbot Controller (OpenAI ChatGPT proxy)

Why:
- Browser-to-LLM calls are commonly blocked by CORS and also leak API keys.
- This endpoint proxies requests server-side using a backend-only API key.

Route:
- POST /chatbot/chat
"""

import json
import logging
import os
import urllib.error
import urllib.request
from typing import Tuple, Any, Dict, List

from flask import Blueprint, Response, request

from api.responses import success_response, error_response, validation_error_response

logger = logging.getLogger(__name__)

bp = Blueprint("chatbot", __name__, url_prefix="/chatbot")


def _to_openai_messages(history: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Convert frontend [{role, text}] into OpenAI 'messages' format.
    Accepts frontend role values: "user" or "model" (meaning assistant).
    """
    messages: List[Dict[str, Any]] = [
        {"role": "system", "content": "You are a helpful assistant."}
    ]
    for msg in history:
        role = msg.get("role")  # "user" | "model"
        text = msg.get("text")
        if role not in ("user", "model") or not isinstance(text, str):
            continue
        text = text.strip()
        if not text:
            continue
        messages.append(
            {"role": "user" if role == "user" else "assistant", "content": text}
        )
    return messages


@bp.route("/chat", methods=["POST"])
def chat() -> Tuple[Response, int]:
    """
    Proxy chat request to OpenAI Chat Completions (server-side).
    ---
    post:
      summary: Proxy chat request to ChatGPT (server-side)
      tags:
        - Chatbot
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - history
              properties:
                history:
                  type: array
                  description: Chat history in frontend format
                  items:
                    type: object
                    required: [role, text]
                    properties:
                      role:
                        type: string
                        enum: [user, model]
                      text:
                        type: string
      responses:
        200:
          description: Chatbot response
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
                      text:
                        type: string
                  message:
                    type: string
        422:
          description: Validation errors
        503:
          description: Chatbot not configured (missing OPENAI_API_KEY)
        502:
          description: Upstream OpenAI error
        500:
          description: Internal server error
    """
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return error_response(
            "Chatbot is not configured. Set OPENAI_API_KEY on the backend.",
            503,
        )

    payload = request.get_json(silent=True) or {}
    history = payload.get("history")
    if not isinstance(history, list):
        return validation_error_response(
            errors=[{"field": "history", "message": "history must be an array"}],
            message="Validation errors",
        )

    messages = _to_openai_messages(history)
    # messages always include a system message; require at least 1 user/assistant message
    if len(messages) <= 1:
        return validation_error_response(
            errors=[{"field": "history", "message": "history is empty"}],
            message="Validation errors",
        )

    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    base_url = os.environ.get("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    url = f"{base_url}/chat/completions"
    
    body = json.dumps(
        {
            "model": model,
            "messages": messages,
            "temperature": 0.7,
        }
    ).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }
    
    # Optional headers for OpenRouter
    if "openrouter.ai" in url:
        headers["HTTP-Referer"] = "https://github.com/KhiemPham1512/CNPM-SMD"
        headers["X-Title"] = "SMD Chatbot"

    req = urllib.request.Request(
        url,
        data=body,
        headers=headers,
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
        data = json.loads(raw)
        text = (
            (data.get("choices") or [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        text = text.strip()
        if not text:
            logger.warning("OpenAI returned empty text: %s", raw[:500])
            return error_response("Chatbot returned empty response", 502)
        return success_response({"text": text}, "OK")
    except urllib.error.HTTPError as e:
        try:
            err_body = e.read().decode("utf-8", errors="replace")
        except Exception:
            err_body = ""
        logger.error("OpenAI HTTPError %s: %s", e.code, err_body[:500])
        detail = ""
        try:
            parsed = json.loads(err_body) if err_body else {}
            # OpenAI error format: {"error": {"message": "...", "type": "...", ...}}
            detail = (parsed.get("error", {}) or {}).get("message", "") or ""
        except Exception:
            detail = ""
        msg = f"Chatbot upstream error (HTTP {e.code})"
        if detail:
            msg = f"{msg}: {detail}"
        # Preserve common upstream status codes so clients can react appropriately.
        if e.code in (401, 403, 429):
            return error_response(msg, e.code)
        return error_response(msg, 502)
    except urllib.error.URLError as e:
        logger.error("OpenAI URLError: %s", str(e))
        return error_response("Chatbot network error", 502)
    except Exception as e:
        logger.exception("Unexpected chatbot error: %s", str(e))
        return error_response("Chatbot internal error", 500)

