from flask import Blueprint, current_app, g, jsonify, request

from auth import require_role
from chatbot.agent import chat
from extensions import db
from models import ChatMessage, User

bp = Blueprint("chat", __name__, url_prefix="/api")


@bp.post("/chat")
@require_role("user")
def post_chat():
    user = db.session.get(User, g.user_id)
    message = (request.get_json(silent=True) or {}).get("message", "")
    return jsonify(chat(user, message))


@bp.get("/chat/history")
@require_role("user")
def history():
    rows = (ChatMessage.query.filter_by(user_id=g.user_id)
            .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc()).limit(50).all())[::-1]
    return jsonify({"configured": bool(current_app.config.get("GEMINI_API_KEY")),
                    "messages": [m.to_dict() for m in rows]})


@bp.delete("/chat/history")
@require_role("user")
def clear_history():
    ChatMessage.query.filter_by(user_id=g.user_id).delete()
    db.session.commit()
    return jsonify({"ok": True})
