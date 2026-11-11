"""Minimal hardcoded auth: two demo credentials and an in-memory token store."""
import secrets
from functools import wraps

from flask import g, jsonify, request

from models import User

ALEX_EMAIL = "alex.carter@novabank.demo"
ADMIN_EMAIL = "admin@novabank.demo"

CREDENTIALS = {
    "admin": {"password": "admin123", "role": "admin", "email": ADMIN_EMAIL},
    "alex": {"password": "alex123", "role": "user", "email": ALEX_EMAIL},
}

# token -> {"username", "role", "user_id"}
TOKENS = {}


def login(username, password):
    cred = CREDENTIALS.get((username or "").strip().lower())
    if not cred or cred["password"] != password:
        return None
    user = User.query.filter_by(email=cred["email"]).first()
    if not user:
        return None
    token = secrets.token_urlsafe(32)
    TOKENS[token] = {"username": username.strip().lower(), "role": cred["role"], "user_id": user.id}
    return token, cred["role"], user


def session_for(token):
    return TOKENS.get(token) if token else None


def logout(token):
    TOKENS.pop(token, None)


def _bearer():
    header = request.headers.get("Authorization", "")
    return header[7:].strip() if header.startswith("Bearer ") else None


def require_role(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token = _bearer()
            sess = session_for(token)
            if not sess:
                return jsonify({"error": "Not authenticated"}), 401
            if roles and sess["role"] not in roles:
                return jsonify({"error": "Forbidden"}), 403
            g.token = token
            g.session = sess
            g.user_id = sess["user_id"]
            g.username = sess["username"]
            g.role = sess["role"]
            return fn(*args, **kwargs)
        return wrapper
    return decorator
