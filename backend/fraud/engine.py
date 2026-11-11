"""Synchronous fraud engine: builds context from the DB, runs rules, persists, and emits alerts."""
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import func

from extensions import db, socketio
from models import (Account, Alert, Blacklist, Card, Device, FraudRule, Payee, RuleHit,
                    Transaction, TravelNotice, User, audit)

from .rules import decide, evaluate_rules, severity_for

DEMO_OTP = "123456"
MAX_OTP_ATTEMPTS = 3


class TxnError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def load_rule_configs():
    rules = FraudRule.query.all()
    configs = {r.code: {"weight": r.weight, "enabled": r.enabled} for r in rules}
    thresholds = {r.code: (r.threshold or {}) for r in rules}
    return configs, thresholds


def build_context(user, txn, now, payee=None):
    configs, thresholds = load_rule_configs()

    since_day = now - timedelta(hours=24)
    recent_rows = (Transaction.query
                   .filter(Transaction.user_id == user.id,
                           Transaction.created_at >= since_day,
                           Transaction.created_at <= now)
                   .order_by(Transaction.created_at.desc()).all())
    recent = [{"amount": float(t.amount), "created_at": t.created_at, "lat": t.lat,
               "lng": t.lng, "city": t.city} for t in recent_rows]
    last_located = next((r for r in recent if r["lat"] is not None), None)

    since_month = now - timedelta(days=30)
    avg, count = (db.session.query(func.avg(Transaction.amount), func.count(Transaction.id))
                  .filter(Transaction.user_id == user.id,
                          Transaction.status == "completed",
                          Transaction.created_at >= since_month,
                          Transaction.created_at <= now).one())

    devices = Device.query.filter_by(user_id=user.id).all()
    notices = TravelNotice.query.filter_by(user_id=user.id).all()
    bl = Blacklist.query.all()

    context = {
        "now": now,
        "recent": recent,
        "last_located": last_located,
        "avg_30d": float(avg) if avg else None,
        "history_count": int(count or 0),
        "known_devices": {d.device_id: bool(d.trusted) for d in devices},
        "known_ips": {d.ip for d in devices if d.ip},
        "payee": {"name": payee.name, "created_at": payee.created_at} if payee else None,
        "travel_notices": [{"country": n.country, "start_date": n.start_date,
                            "end_date": n.end_date} for n in notices],
        "blacklist_merchants": {b.value.strip().lower() for b in bl if b.type == "merchant"},
        "blacklist_ips": {b.value.strip() for b in bl if b.type == "ip"},
        "thresholds": thresholds,
    }
    return context, configs


def _default_device(user):
    d = (Device.query.filter_by(user_id=user.id, trusted=True)
         .order_by(Device.last_seen.desc()).first())
    return (d.device_id, d.ip) if d else ("web-unknown", "0.0.0.0")


def _touch_device(user, device_id, ip, now):
    if not device_id:
        return
    dev = Device.query.filter_by(user_id=user.id, device_id=device_id).first()
    if dev:
        dev.last_seen = now
        if ip:
            dev.ip = ip
    else:
        db.session.add(Device(user_id=user.id, device_id=device_id, ip=ip, first_seen=now,
                              last_seen=now, trusted=False, label="Unrecognized device"))


def _hard_block_reason(user, txn, account, card, now):
    amount = txn["amount"]
    foreign = (txn.get("country") or user.home_country) != user.home_country
    if card:
        if card.status == "frozen":
            return "Card is frozen"
        if foreign and not card.intl_enabled:
            return "International transactions are disabled for this card"
        if txn.get("is_online") and not card.online_enabled:
            return "Online transactions are disabled for this card"
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        spent = (db.session.query(func.coalesce(func.sum(Transaction.amount), 0))
                 .filter(Transaction.card_id == card.id,
                         Transaction.status.in_(["completed", "pending"]),
                         Transaction.created_at >= start).scalar())
        if float(spent) + amount > float(card.daily_limit):
            return (f"Daily card limit exceeded (${float(card.daily_limit):,.0f} limit, "
                    f"${float(spent):,.2f} already spent today)")
    if float(account.balance) < amount:
        return f"Insufficient balance (available ${float(account.balance):,.2f})"
    return None


def _message(decision, block_reason, score):
    if block_reason:
        return f"Transaction declined: {block_reason}."
    if decision == "ALLOW":
        return "Transaction approved."
    if decision == "OTP_REQUIRED":
        return ("This transaction looks unusual. Enter the one-time passcode sent to your "
                "phone to continue.")
    return f"Transaction blocked by fraud protection (risk score {score})."


def _emit(event, payload, rooms):
    for room in rooms:
        try:
            socketio.emit(event, payload, to=room)
        except Exception:  # never let a socket hiccup break a payment
            pass


def process_transaction(user, payload, actor=None, now=None):
    """Validate, score and persist a transaction. Returns the API response dict.

    ``now`` may be overridden by the attack simulator to backdate a transaction.
    """
    now = now or datetime.utcnow()
    actor = actor or f"user:{user.id}"
    ttype = payload.get("type", "purchase")
    if ttype not in ("purchase", "transfer"):
        raise TxnError("type must be 'purchase' or 'transfer'")
    try:
        amount = round(float(payload.get("amount", 0)), 2)
    except (TypeError, ValueError):
        raise TxnError("amount must be a number")
    if amount <= 0:
        raise TxnError("amount must be greater than 0")

    card = payee = None
    if ttype == "purchase":
        card_id = payload.get("card_id")
        card = (Card.query.filter_by(id=card_id, user_id=user.id).first() if card_id
                else Card.query.filter_by(user_id=user.id).first())
        if not card:
            raise TxnError("Card not found", 404)
        account = db.session.get(Account, card.account_id)
    else:
        payee = Payee.query.filter_by(id=payload.get("payee_id"), user_id=user.id).first()
        if not payee:
            raise TxnError("Payee not found", 404)
        account_id = payload.get("account_id")
        account = (Account.query.filter_by(id=account_id, user_id=user.id).first() if account_id
                   else Account.query.filter_by(user_id=user.id, type="checking").first())
        if not account:
            raise TxnError("Account not found", 404)

    dev_default, ip_default = _default_device(user)
    local_now = datetime.now()
    txn = {
        "type": ttype,
        "amount": amount,
        "merchant": (payload.get("merchant") or (payee.name if payee else "Unknown merchant"))[:160],
        "category": payload.get("category") or ("transfer" if payee else "shopping"),
        "city": payload.get("city") or user.home_city,
        "country": (payload.get("country") or user.home_country or "").upper()[:2],
        "lat": payload.get("lat", user.home_lat),
        "lng": payload.get("lng", user.home_lng),
        "device_id": payload.get("device_id") or dev_default,
        "ip": payload.get("ip") or ip_default,
        "is_online": bool(payload.get("is_online", False)),
        "local_hour": payload.get("local_hour", local_now.hour),
        "local_minute": payload.get("local_minute", local_now.minute),
    }

    context, configs = build_context(user, txn, now, payee)
    score, hits = evaluate_rules(txn, user.to_dict(), context, configs)
    decision = decide(score)
    block_reason = _hard_block_reason(user, txn, account, card, now)
    if block_reason:
        decision = "BLOCKED"

    status = {"ALLOW": "completed", "OTP_REQUIRED": "pending", "BLOCKED": "declined"}[decision]
    t = Transaction(
        user_id=user.id, account_id=account.id, card_id=card.id if card else None,
        payee_id=payee.id if payee else None, type=ttype, amount=Decimal(str(amount)),
        merchant=txn["merchant"], category=txn["category"], city=txn["city"],
        country=txn["country"], lat=txn["lat"], lng=txn["lng"], device_id=txn["device_id"],
        ip=txn["ip"], risk_score=score, decision=decision, status=status,
        note=(payload.get("note") or None), block_reason=block_reason, created_at=now,
    )
    db.session.add(t)
    db.session.flush()
    for h in hits:
        db.session.add(RuleHit(transaction_id=t.id, rule_code=h["rule_code"],
                               weight=h["weight"], detail=h["detail"][:255]))
    if decision == "ALLOW":
        account.balance = Decimal(str(account.balance)) - Decimal(str(amount))
    _touch_device(user, txn["device_id"], txn["ip"], now)

    alert = None
    if score >= 30:
        alert = Alert(transaction_id=t.id, user_id=user.id, severity=severity_for(score),
                      status="open", created_at=now, updated_at=now)
        db.session.add(alert)
        audit(actor, "FRAUD_ALERT", f"txn:{t.id}",
              f"score={score} decision={decision} rules={','.join(h['rule_code'] for h in hits)}")
    elif block_reason:
        audit(actor, "TXN_DECLINED", f"txn:{t.id}", block_reason)
    db.session.commit()
    db.session.refresh(t)

    txn_dict = t.to_dict()
    txn_dict["customer_name"] = user.name
    _emit("new_transaction", txn_dict, ["admins"])
    if alert:
        db.session.refresh(alert)
        _emit("fraud_alert", alert.to_dict(), [f"user_{user.id}", "admins"])

    return {
        "transaction": txn_dict,
        "risk_score": score,
        "decision": decision,
        "rules_fired": hits,
        "message": _message(decision, block_reason, score),
        "alert_id": alert.id if alert else None,
        "block_reason": block_reason,
    }


def verify_otp(user, txn_id, otp):
    t = Transaction.query.filter_by(id=txn_id, user_id=user.id).first()
    if not t:
        raise TxnError("Transaction not found", 404)
    if t.decision != "OTP_REQUIRED" or t.status != "pending":
        raise TxnError("This transaction is not awaiting verification", 409)

    if str(otp).strip() == DEMO_OTP:
        account = db.session.get(Account, t.account_id)
        if float(account.balance) < float(t.amount):
            t.decision, t.status = "BLOCKED", "declined"
            t.block_reason = "Insufficient balance"
            msg = "Passcode accepted, but the balance is insufficient. Transaction declined."
        else:
            account.balance = Decimal(str(account.balance)) - Decimal(str(t.amount))
            t.decision, t.status = "APPROVED_AFTER_OTP", "completed"
            msg = "Verified. Your transaction is complete."
        audit(f"user:{user.id}", "OTP_VERIFIED", f"txn:{t.id}", t.decision)
        remaining = MAX_OTP_ATTEMPTS - (t.otp_attempts or 0)
        ok = t.decision == "APPROVED_AFTER_OTP"
    else:
        t.otp_attempts = (t.otp_attempts or 0) + 1
        remaining = MAX_OTP_ATTEMPTS - t.otp_attempts
        ok = False
        if remaining <= 0:
            t.decision, t.status = "OTP_FAILED", "declined"
            t.block_reason = "Too many incorrect passcodes"
            msg = "Too many incorrect passcodes. The transaction was declined for your safety."
            alert = Alert.query.filter_by(transaction_id=t.id).first()
            if alert and alert.severity == "medium":
                alert.severity = "high"
            audit(f"user:{user.id}", "OTP_FAILED", f"txn:{t.id}", "3 incorrect attempts")
        else:
            msg = f"Incorrect passcode. {remaining} attempt{'s' if remaining != 1 else ''} left."
    db.session.commit()
    db.session.refresh(t)
    txn_dict = t.to_dict()
    txn_dict["customer_name"] = user.name
    if t.status != "pending":
        _emit("transaction_updated", txn_dict, ["admins", f"user_{user.id}"])
    return {"ok": ok, "transaction": txn_dict, "decision": t.decision,
            "attempts_remaining": max(0, remaining), "message": msg}


def get_user(user_id):
    return db.session.get(User, user_id)
