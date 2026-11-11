from decimal import Decimal

from flask import Blueprint, g, jsonify, request

from auth import require_role
from extensions import db
from models import Card, audit

bp = Blueprint("cards", __name__, url_prefix="/api")


@bp.get("/cards")
@require_role("user")
def list_cards():
    return jsonify([c.to_dict() for c in Card.query.filter_by(user_id=g.user_id).all()])


@bp.patch("/cards/<int:card_id>")
@require_role("user")
def update_card(card_id):
    card = Card.query.filter_by(id=card_id, user_id=g.user_id).first_or_404()
    data = request.get_json(silent=True) or {}
    changes = []
    if "status" in data:
        if data["status"] not in ("active", "frozen"):
            return jsonify({"error": "status must be active or frozen"}), 400
        card.status = data["status"]
        changes.append(f"status={card.status}")
    if "daily_limit" in data:
        try:
            limit = float(data["daily_limit"])
        except (TypeError, ValueError):
            return jsonify({"error": "daily_limit must be a number"}), 400
        if not 100 <= limit <= 20000:
            return jsonify({"error": "daily_limit must be between 100 and 20,000"}), 400
        card.daily_limit = Decimal(str(round(limit, 2)))
        changes.append(f"daily_limit={limit:.0f}")
    for flag in ("intl_enabled", "online_enabled"):
        if flag in data:
            setattr(card, flag, bool(data[flag]))
            changes.append(f"{flag}={bool(data[flag])}")
    if changes:
        audit(g.username, "CARD_UPDATED", f"card:{card.id}", ", ".join(changes))
    db.session.commit()
    return jsonify(card.to_dict())
