from flask import Blueprint, g, jsonify, request

import auth
from extensions import db
from models import User, audit

bp = Blueprint("auth", __name__, url_prefix="/api")


@bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    result = auth.login(data.get("username"), data.get("password"))
    if not result:
        return jsonify({"error": "Invalid username or password"}), 401
    token, role, user = result
    audit(data.get("username"), "LOGIN", f"user:{user.id}", f"role={role} ip={request.remote_addr}")
    db.session.commit()
    return jsonify({"token": token, "role": role, "user": user.to_dict()})


@bp.post("/logout")
@auth.require_role()
def logout():
    auth.logout(g.token)
    return jsonify({"ok": True})


@bp.get("/me")
@auth.require_role()
def me():
    user = db.session.get(User, g.user_id)
    return jsonify({"role": g.role, "user": user.to_dict() if user else None})
