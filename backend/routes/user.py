import random
from collections import defaultdict
from datetime import date, datetime, timedelta

from flask import Blueprint, g, jsonify, request

from auth import require_role
from extensions import db
from models import (Account, Alert, AuditLog, Device, Payee, Transaction, TravelNotice, User,
                    audit, iso)

bp = Blueprint("user", __name__, url_prefix="/api")


@bp.get("/dashboard")
@require_role("user")
def dashboard():
    uid = g.user_id
    user = db.session.get(User, uid)
    accounts = Account.query.filter_by(user_id=uid).all()
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    since30 = (now - timedelta(days=29)).replace(hour=0, minute=0, second=0, microsecond=0)

    rows = (Transaction.query.filter(Transaction.user_id == uid,
                                     Transaction.status == "completed",
                                     Transaction.created_at >= min(month_start, since30)).all())
    by_cat = defaultdict(float)
    daily = defaultdict(float)
    for t in rows:
        amt = float(t.amount)
        if t.created_at >= month_start:
            by_cat[t.category or "other"] += amt
        if t.created_at >= since30:
            daily[t.created_at.date().isoformat()] += amt
    series = []
    for i in range(30):
        d = (since30 + timedelta(days=i)).date().isoformat()
        series.append({"date": d, "amount": round(daily.get(d, 0), 2)})

    recent = (Transaction.query.filter_by(user_id=uid)
              .order_by(Transaction.created_at.desc()).limit(10).all())
    open_alerts = Alert.query.filter_by(user_id=uid, status="open", user_response=None).count()
    pending_otp = Transaction.query.filter_by(user_id=uid, status="pending").count()

    return jsonify({
        "user": user.to_dict(),
        "accounts": [a.to_dict() for a in accounts],
        "total_balance": round(sum(float(a.balance) for a in accounts), 2),
        "monthly_spend_by_category": sorted(
            [{"category": k, "amount": round(v, 2)} for k, v in by_cat.items()],
            key=lambda x: -x["amount"]),
        "month_total": round(sum(by_cat.values()), 2),
        "daily_spend": series,
        "recent_transactions": [t.to_dict() for t in recent],
        "open_alerts": open_alerts,
        "pending_otp": pending_otp,
    })


@bp.get("/accounts")
@require_role("user")
def accounts():
    return jsonify([a.to_dict() for a in Account.query.filter_by(user_id=g.user_id).all()])


@bp.get("/payees")
@require_role("user")
def list_payees():
    rows = Payee.query.filter_by(user_id=g.user_id).order_by(Payee.created_at.desc()).all()
    return jsonify([p.to_dict() for p in rows])


@bp.post("/payees")
@require_role("user")
def add_payee():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    acct = (data.get("account_number") or "").strip().replace(" ", "")
    if not name or len(acct) < 4:
        return jsonify({"error": "Name and account number (at least 4 digits) are required"}), 400
    p = Payee(user_id=g.user_id, name=name[:120], account_number_masked=f"****{acct[-4:]}",
              bank_name=(data.get("bank_name") or "External Bank")[:120])
    db.session.add(p)
    audit(g.username, "PAYEE_ADDED", f"payee:{name}", p.account_number_masked)
    db.session.commit()
    return jsonify(p.to_dict()), 201


@bp.get("/travel-notices")
@require_role("user")
def list_notices():
    rows = TravelNotice.query.filter_by(user_id=g.user_id).order_by(TravelNotice.start_date).all()
    return jsonify([n.to_dict() for n in rows])


@bp.post("/travel-notices")
@require_role("user")
def add_notice():
    data = request.get_json(silent=True) or {}
    try:
        country = data["country"].strip().upper()[:2]
        start = date.fromisoformat(data["start_date"])
        end = date.fromisoformat(data["end_date"])
    except (KeyError, ValueError, AttributeError):
        return jsonify({"error": "country, start_date and end_date (YYYY-MM-DD) are required"}), 400
    if end < start:
        return jsonify({"error": "End date must be on or after start date"}), 400
    n = TravelNotice(user_id=g.user_id, country=country, start_date=start, end_date=end)
    db.session.add(n)
    audit(g.username, "TRAVEL_NOTICE_ADDED", country, f"{start} to {end}")
    db.session.commit()
    return jsonify(n.to_dict()), 201


@bp.delete("/travel-notices/<int:nid>")
@require_role("user")
def delete_notice(nid):
    n = TravelNotice.query.filter_by(id=nid, user_id=g.user_id).first_or_404()
    db.session.delete(n)
    audit(g.username, "TRAVEL_NOTICE_REMOVED", n.country)
    db.session.commit()
    return jsonify({"ok": True})


@bp.get("/devices")
@require_role("user")
def list_devices():
    rows = Device.query.filter_by(user_id=g.user_id).order_by(Device.last_seen.desc()).all()
    return jsonify([d.to_dict() for d in rows])


@bp.patch("/devices/<int:did>")
@require_role("user")
def update_device(did):
    d = Device.query.filter_by(id=did, user_id=g.user_id).first_or_404()
    data = request.get_json(silent=True) or {}
    if "trusted" in data:
        d.trusted = bool(data["trusted"])
        audit(g.username, "DEVICE_TRUSTED" if d.trusted else "DEVICE_UNTRUSTED", d.device_id)
    db.session.commit()
    return jsonify(d.to_dict())


@bp.get("/login-activity")
@require_role("user")
def login_activity():
    """Real LOGIN audit rows for this user, padded with a few mock historical entries."""
    rows = (AuditLog.query.filter_by(action="LOGIN", target=f"user:{g.user_id}")
            .order_by(AuditLog.created_at.desc()).limit(8).all())
    user = db.session.get(User, g.user_id)
    home = f"{user.home_city}, {user.home_country}"
    items = [{"at": r.created_at and iso(r.created_at), "location": home,
              "device": "Chrome on macOS", "status": "success"} for r in rows]
    rnd = random.Random(g.user_id)
    mock = [(home, "NovaBank iOS app", "success"),
            (home, "Safari on iPhone", "success"),
            (home, "Chrome on macOS", "success"),
            ("Kyiv, UA", "Unknown browser", "blocked"),
            (home, "NovaBank iOS app", "success")]
    now = datetime.utcnow()
    for i, (loc, dev, st) in enumerate(mock):
        items.append({"at": iso(now - timedelta(days=i * 3 + 1, hours=rnd.randint(0, 10))),
                      "location": loc, "device": dev, "status": st})
    return jsonify(items[:10])


@bp.patch("/me/home")
@require_role("user")
def set_home():
    """Set the customer's home location (e.g. from browser geolocation)."""
    data = request.get_json(silent=True) or {}
    try:
        lat, lng = float(data["lat"]), float(data["lng"])
    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "lat and lng are required"}), 400
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return jsonify({"error": "lat/lng out of range"}), 400
    country = (data.get("country") or "").strip().upper()[:2]
    if len(country) != 2:
        return jsonify({"error": "country must be a 2-letter code"}), 400
    user = db.session.get(User, g.user_id)
    user.home_lat, user.home_lng = round(lat, 5), round(lng, 5)
    user.home_city = (data.get("city") or "Current location").strip()[:80]
    user.home_country = country
    audit(g.username, "HOME_LOCATION_SET", f"user:{user.id}", f"{user.home_city}, {country}")
    db.session.commit()
    return jsonify(user.to_dict())
