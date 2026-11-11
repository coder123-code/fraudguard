from collections import Counter, defaultdict
from datetime import datetime, timedelta

from flask import Blueprint, g, jsonify, request
from sqlalchemy import func

from auth import require_role
from extensions import db, socketio
from fraud.engine import TxnError
from models import (Account, Alert, AuditLog, Blacklist, Card, FraudRule, RuleHit, Transaction,
                    User, audit)
from routes.transactions import filter_transactions
from simulator.scenarios import SCENARIOS, run_scenario

bp = Blueprint("admin", __name__, url_prefix="/api/admin")

FLAGGED = ("OTP_REQUIRED", "BLOCKED", "APPROVED_AFTER_OTP", "OTP_FAILED")


def _txn_with_customer(t, names):
    d = t.to_dict()
    d["customer_name"] = names.get(t.user_id, "")
    return d


def _names():
    return {u.id: u.name for u in User.query.with_entities(User.id, User.name).all()}


@bp.get("/stats")
@require_role("admin")
def stats():
    now = datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    since24 = now - timedelta(hours=24)

    total = Transaction.query.count()
    txns_today = Transaction.query.filter(Transaction.created_at >= today).count()
    flagged = Transaction.query.filter(Transaction.risk_score >= 30).count()
    saved = (db.session.query(func.coalesce(func.sum(Transaction.amount), 0))
             .filter(Transaction.decision.in_(["BLOCKED", "OTP_FAILED"])).scalar())
    open_cases = Alert.query.filter(Alert.status.in_(["open", "investigating"])).count()

    rule_counts = dict(db.session.query(RuleHit.rule_code, func.count(RuleHit.id))
                       .group_by(RuleHit.rule_code).all())
    rules = FraudRule.query.order_by(FraudRule.id).all()
    rule_hits = [{"code": r.code, "name": r.name, "count": int(rule_counts.get(r.code, 0))}
                 for r in rules]

    recent24 = Transaction.query.filter(Transaction.created_at >= since24).all()
    per_hour = defaultdict(lambda: {"total": 0, "flagged": 0})
    for t in recent24:
        key = t.created_at.replace(minute=0, second=0, microsecond=0)
        per_hour[key]["total"] += 1
        if t.risk_score >= 30:
            per_hour[key]["flagged"] += 1
    hours = []
    start = since24.replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    for i in range(24):
        h = start + timedelta(hours=i)
        hours.append({"hour": h.isoformat() + "Z", **per_hour.get(h, {"total": 0, "flagged": 0})})

    decisions = dict(db.session.query(Transaction.decision, func.count(Transaction.id))
                     .group_by(Transaction.decision).all())
    countries = (db.session.query(Transaction.country, func.count(Transaction.id))
                 .filter(Transaction.risk_score >= 30)
                 .group_by(Transaction.country)
                 .order_by(func.count(Transaction.id).desc()).limit(8).all())

    return jsonify({
        "total_transactions": total,
        "transactions_today": txns_today,
        "flagged_count": flagged,
        "flagged_pct": round(flagged * 100.0 / total, 2) if total else 0,
        "money_saved": round(float(saved), 2),
        "open_cases": open_cases,
        "rule_hits": rule_hits,
        "transactions_per_hour": hours,
        "decision_breakdown": [{"decision": k, "count": v} for k, v in decisions.items()],
        "top_risky_countries": [{"country": c or "??", "count": n} for c, n in countries],
    })


@bp.get("/globe")
@require_role("admin")
def globe():
    names = _names()
    users = {u.id: u for u in User.query.all()}
    rows = (Transaction.query.filter(Transaction.lat.isnot(None))
            .order_by(Transaction.created_at.desc()).limit(250).all())
    points, arcs = [], []
    for t in rows:
        points.append({"lat": t.lat, "lng": t.lng, "decision": t.decision, "amount": float(t.amount),
                       "city": t.city, "customer": names.get(t.user_id, ""), "id": t.id})
        u = users.get(t.user_id)
        if t.risk_score >= 30 and u and u.home_lat is not None:
            arcs.append({"startLat": u.home_lat, "startLng": u.home_lng, "endLat": t.lat,
                         "endLng": t.lng, "decision": t.decision, "id": t.id})
    return jsonify({"points": points, "arcs": arcs[:60]})


@bp.get("/transactions")
@require_role("admin")
def transactions():
    q = Transaction.query
    if request.args.get("user_id"):
        q = q.filter(Transaction.user_id == int(request.args["user_id"]))
    if request.args.get("flagged"):
        q = q.filter(Transaction.risk_score >= 30)
    q = filter_transactions(q, request.args)
    limit = min(int(request.args.get("limit", 100)), 2000)
    names = _names()
    rows = q.order_by(Transaction.created_at.desc()).limit(limit).all()
    return jsonify([_txn_with_customer(t, names) for t in rows])


@bp.get("/alerts")
@require_role("admin")
def alerts():
    q = Alert.query
    if request.args.get("status"):
        q = q.filter(Alert.status.in_(request.args["status"].split(",")))
    if request.args.get("severity"):
        q = q.filter(Alert.severity.in_(request.args["severity"].split(",")))
    rows = q.order_by(Alert.created_at.desc()).limit(500).all()
    return jsonify([a.to_dict() for a in rows])


@bp.get("/alerts/<int:alert_id>")
@require_role("admin")
def alert_detail(alert_id):
    a = db.session.get(Alert, alert_id)
    if not a:
        return jsonify({"error": "Not found"}), 404
    d = a.to_dict()
    d["timeline"] = [l.to_dict() for l in AuditLog.query.filter(
        AuditLog.target.in_([f"alert:{a.id}", f"txn:{a.transaction_id}"]))
        .order_by(AuditLog.created_at).all()]
    d["customer_cards"] = [c.to_dict() for c in Card.query.filter_by(user_id=a.user_id).all()]
    return jsonify(d)


@bp.patch("/alerts/<int:alert_id>")
@require_role("admin")
def update_alert(alert_id):
    a = db.session.get(Alert, alert_id)
    if not a:
        return jsonify({"error": "Not found"}), 404
    data = request.get_json(silent=True) or {}
    changes = []
    if "status" in data:
        if data["status"] not in ("open", "investigating", "confirmed_fraud", "confirmed_legit"):
            return jsonify({"error": "invalid status"}), 400
        a.status = data["status"]
        changes.append(f"status={a.status}")
    if "assigned_to" in data:
        a.assigned_to = data["assigned_to"] or None
        changes.append(f"assigned_to={a.assigned_to}")
    if "notes" in data:
        a.notes = data["notes"]
        changes.append("notes updated")
    a.updated_at = datetime.utcnow()
    audit(g.username, "ALERT_UPDATED", f"alert:{a.id}", ", ".join(changes))
    db.session.commit()
    out = a.to_dict()
    socketio.emit("alert_updated", out, to="admins")
    return jsonify(out)


@bp.get("/rules")
@require_role("admin")
def rules():
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    counts = dict(db.session.query(RuleHit.rule_code, func.count(RuleHit.id))
                  .join(Transaction, Transaction.id == RuleHit.transaction_id)
                  .filter(Transaction.created_at >= today)
                  .group_by(RuleHit.rule_code).all())
    totals = dict(db.session.query(RuleHit.rule_code, func.count(RuleHit.id))
                  .group_by(RuleHit.rule_code).all())
    out = []
    for r in FraudRule.query.order_by(FraudRule.id).all():
        d = r.to_dict()
        d["fired_today"] = int(counts.get(r.code, 0))
        d["fired_total"] = int(totals.get(r.code, 0))
        out.append(d)
    return jsonify(out)


@bp.patch("/rules/<int:rule_id>")
@require_role("admin")
def update_rule(rule_id):
    r = db.session.get(FraudRule, rule_id)
    if not r:
        return jsonify({"error": "Not found"}), 404
    data = request.get_json(silent=True) or {}
    changes = []
    if "weight" in data:
        w = int(data["weight"])
        if not 0 <= w <= 100:
            return jsonify({"error": "weight must be 0-100"}), 400
        r.weight = w
        changes.append(f"weight={w}")
    if "enabled" in data:
        r.enabled = bool(data["enabled"])
        changes.append(f"enabled={r.enabled}")
    if "threshold" in data and isinstance(data["threshold"], dict):
        for key, value in data["threshold"].items():
            if isinstance(value, list):
                if not value or not all(isinstance(v, str) and v.strip() for v in value):
                    return jsonify({"error": f"{key} must be a non-empty list of names"}), 400
            elif isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
                return jsonify({"error": f"{key} must be a non-negative number"}), 400
        r.threshold = {**(r.threshold or {}), **data["threshold"]}
        changes.append(f"threshold={r.threshold}")
    audit(g.username, "RULE_UPDATED", r.code, ", ".join(changes))
    db.session.commit()
    return jsonify(r.to_dict())


@bp.get("/blacklist")
@require_role("admin")
def blacklist():
    return jsonify([b.to_dict() for b in Blacklist.query.order_by(Blacklist.id.desc()).all()])


@bp.post("/blacklist")
@require_role("admin")
def add_blacklist():
    data = request.get_json(silent=True) or {}
    btype, value = data.get("type"), (data.get("value") or "").strip()
    if btype not in ("merchant", "ip") or not value:
        return jsonify({"error": "type (merchant|ip) and value are required"}), 400
    b = Blacklist(type=btype, value=value[:160], reason=(data.get("reason") or "")[:255])
    db.session.add(b)
    audit(g.username, "BLACKLIST_ADDED", f"{btype}:{value}", b.reason)
    db.session.commit()
    return jsonify(b.to_dict()), 201


@bp.delete("/blacklist/<int:bid>")
@require_role("admin")
def delete_blacklist(bid):
    b = db.session.get(Blacklist, bid)
    if not b:
        return jsonify({"error": "Not found"}), 404
    db.session.delete(b)
    audit(g.username, "BLACKLIST_REMOVED", f"{b.type}:{b.value}")
    db.session.commit()
    return jsonify({"ok": True})


@bp.get("/customers")
@require_role("admin")
def customers():
    users = User.query.filter(User.role.in_(["user", "customer"])).order_by(User.name).all()
    txn_stats = {uid: (n, avg) for uid, n, avg in db.session.query(
        Transaction.user_id, func.count(Transaction.id), func.avg(Transaction.risk_score))
        .group_by(Transaction.user_id).all()}
    alert_counts = dict(db.session.query(Alert.user_id, func.count(Alert.id))
                        .group_by(Alert.user_id).all())
    open_counts = dict(db.session.query(Alert.user_id, func.count(Alert.id))
                       .filter(Alert.status.in_(["open", "investigating"]))
                       .group_by(Alert.user_id).all())
    balances = dict(db.session.query(Account.user_id, func.sum(Account.balance))
                    .group_by(Account.user_id).all())
    out = []
    for u in users:
        n, avg = txn_stats.get(u.id, (0, 0))
        d = u.to_dict()
        d.update({"transaction_count": n, "avg_risk": round(float(avg or 0), 1),
                  "alert_count": alert_counts.get(u.id, 0),
                  "open_alerts": open_counts.get(u.id, 0),
                  "total_balance": round(float(balances.get(u.id) or 0), 2)})
        out.append(d)
    return jsonify(out)


@bp.get("/customers/<int:uid>")
@require_role("admin")
def customer_detail(uid):
    u = db.session.get(User, uid)
    if not u:
        return jsonify({"error": "Not found"}), 404
    txns = (Transaction.query.filter_by(user_id=uid)
            .order_by(Transaction.created_at.desc()).limit(300).all())
    alerts_ = Alert.query.filter_by(user_id=uid).order_by(Alert.created_at.desc()).all()
    by_day = defaultdict(list)
    for t in txns:
        by_day[t.created_at.date().isoformat()].append(t.risk_score or 0)
    history = [{"date": d, "max_risk": max(v), "avg_risk": round(sum(v) / len(v), 1),
                "count": len(v)} for d, v in sorted(by_day.items())]
    cats = Counter()
    for t in txns:
        if t.status == "completed":
            cats[t.category] += float(t.amount)
    return jsonify({
        "profile": u.to_dict(),
        "accounts": [a.to_dict() for a in Account.query.filter_by(user_id=uid).all()],
        "cards": [c.to_dict() for c in Card.query.filter_by(user_id=uid).all()],
        "transactions": [t.to_dict() for t in txns],
        "alerts": [a.to_dict(full=False) for a in alerts_],
        "risk_history": history,
        "spend_by_category": [{"category": k, "amount": round(v, 2)} for k, v in cats.most_common()],
    })


@bp.get("/audit-log")
@require_role("admin")
def audit_log():
    q = AuditLog.query
    s = (request.args.get("search") or "").strip()
    if s:
        like = f"%{s}%"
        q = q.filter(db.or_(AuditLog.actor.ilike(like), AuditLog.action.ilike(like),
                            AuditLog.target.ilike(like), AuditLog.details.ilike(like)))
    rows = q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(500).all()
    return jsonify([r.to_dict() for r in rows])


@bp.get("/simulate/scenarios")
@require_role("admin")
def scenarios():
    return jsonify([{"key": k, **{kk: v for kk, v in s.items() if kk != "fn"}}
                    for k, s in SCENARIOS.items()])


@bp.post("/simulate")
@require_role("admin")
def simulate():
    data = request.get_json(silent=True) or {}
    scenario, user_id = data.get("scenario"), data.get("user_id")
    if scenario not in SCENARIOS:
        return jsonify({"error": "Unknown scenario"}), 400
    user = db.session.get(User, int(user_id)) if user_id else None
    if not user or user.role == "admin":
        return jsonify({"error": "Choose a customer"}), 400
    try:
        results = run_scenario(scenario, user, actor=g.username)
    except TxnError as e:
        db.session.rollback()
        return jsonify({"error": e.message}), e.status
    return jsonify({"scenario": scenario, "customer": user.name, "results": results})
