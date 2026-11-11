from datetime import datetime

from flask import Blueprint, g, jsonify, request

from auth import require_role
from extensions import db, socketio
from models import Alert, Card, Device, Transaction, audit

bp = Blueprint("alerts", __name__, url_prefix="/api")


@bp.get("/alerts")
@require_role("user")
def list_alerts():
    rows = Alert.query.filter_by(user_id=g.user_id).order_by(Alert.created_at.desc()).all()
    return jsonify([a.to_dict() for a in rows])


@bp.post("/alerts/<int:alert_id>/respond")
@require_role("user")
def respond(alert_id):
    alert = Alert.query.filter_by(id=alert_id, user_id=g.user_id).first_or_404()
    response = (request.get_json(silent=True) or {}).get("response")
    if response not in ("was_me", "not_me"):
        return jsonify({"error": "response must be was_me or not_me"}), 400
    txn = db.session.get(Transaction, alert.transaction_id)
    alert.user_response = response
    alert.updated_at = datetime.utcnow()
    message = ""
    if response == "not_me":
        alert.status = "confirmed_fraud"
        cards = ([db.session.get(Card, txn.card_id)] if txn and txn.card_id
                 else Card.query.filter_by(user_id=g.user_id).all())
        for c in cards:
            if c:
                c.status = "frozen"
        if txn and txn.status == "pending":
            txn.status, txn.decision = "declined", "BLOCKED"
            txn.block_reason = "Customer reported fraud"
        message = "Thanks for telling us. Your card is now frozen and our team will investigate."
        audit(g.username, "CUSTOMER_REPORTED_FRAUD", f"alert:{alert.id}", "card frozen")
    else:
        alert.status = "confirmed_legit"
        if txn and txn.device_id:
            dev = Device.query.filter_by(user_id=g.user_id, device_id=txn.device_id).first()
            if dev:
                dev.trusted = True
                dev.label = dev.label if dev.label != "Unrecognized device" else "Confirmed device"
        message = "Got it. We've marked this as legitimate and trusted the device."
        audit(g.username, "CUSTOMER_CONFIRMED_LEGIT", f"alert:{alert.id}", "device trusted")
    db.session.commit()
    data = alert.to_dict()
    socketio.emit("alert_updated", data, to="admins")
    return jsonify({"alert": data, "message": message})
