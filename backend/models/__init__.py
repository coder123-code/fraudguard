"""SQLAlchemy models for NovaBank FraudGuard.

All timestamps are stored as naive UTC datetimes and serialized as ISO-8601 with a "Z" suffix.
"""
from datetime import datetime

from extensions import db


def utcnow():
    return datetime.utcnow()


def iso(dt):
    return dt.isoformat(timespec="seconds") + "Z" if dt else None


def money(v):
    return round(float(v), 2) if v is not None else None


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False)
    role = db.Column(db.String(20), nullable=False, default="customer")  # user/admin/customer
    home_city = db.Column(db.String(80))
    home_country = db.Column(db.String(2))
    home_lat = db.Column(db.Float)
    home_lng = db.Column(db.Float)
    avatar_color = db.Column(db.String(20), default="#6366f1")
    created_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id, "name": self.name, "email": self.email, "role": self.role,
            "home_city": self.home_city, "home_country": self.home_country,
            "home_lat": self.home_lat, "home_lng": self.home_lng,
            "avatar_color": self.avatar_color, "created_at": iso(self.created_at),
        }


class Account(db.Model):
    __tablename__ = "accounts"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    type = db.Column(db.String(20), nullable=False)  # checking/savings
    balance = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    account_number_masked = db.Column(db.String(32))

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "type": self.type,
                "balance": money(self.balance), "account_number_masked": self.account_number_masked}


class Card(db.Model):
    __tablename__ = "cards"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    account_id = db.Column(db.Integer, db.ForeignKey("accounts.id"), nullable=False)
    masked_number = db.Column(db.String(32), nullable=False)
    holder_name = db.Column(db.String(120))
    expiry = db.Column(db.String(7))
    network = db.Column(db.String(20), default="visa")
    status = db.Column(db.String(20), default="active")  # active/frozen
    daily_limit = db.Column(db.Numeric(12, 2), default=5000)
    intl_enabled = db.Column(db.Boolean, default=True)
    online_enabled = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "account_id": self.account_id,
                "masked_number": self.masked_number, "holder_name": self.holder_name,
                "expiry": self.expiry, "network": self.network, "status": self.status,
                "daily_limit": money(self.daily_limit), "intl_enabled": self.intl_enabled,
                "online_enabled": self.online_enabled}


class Payee(db.Model):
    __tablename__ = "payees"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    account_number_masked = db.Column(db.String(32))
    bank_name = db.Column(db.String(120))
    created_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "name": self.name,
                "account_number_masked": self.account_number_masked,
                "bank_name": self.bank_name, "created_at": iso(self.created_at)}


class Transaction(db.Model):
    __tablename__ = "transactions"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    account_id = db.Column(db.Integer, db.ForeignKey("accounts.id"), nullable=False)
    card_id = db.Column(db.Integer, db.ForeignKey("cards.id"), nullable=True)
    payee_id = db.Column(db.Integer, db.ForeignKey("payees.id"), nullable=True)
    type = db.Column(db.String(20), nullable=False)  # purchase/transfer
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    merchant = db.Column(db.String(160))
    category = db.Column(db.String(40))
    city = db.Column(db.String(80))
    country = db.Column(db.String(2))
    lat = db.Column(db.Float)
    lng = db.Column(db.Float)
    device_id = db.Column(db.String(80))
    ip = db.Column(db.String(45))
    risk_score = db.Column(db.Integer, default=0)
    decision = db.Column(db.String(24), default="ALLOW")
    status = db.Column(db.String(20), default="completed")  # completed/pending/declined
    note = db.Column(db.String(255))
    block_reason = db.Column(db.String(255))
    otp_attempts = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=utcnow)

    __table_args__ = (db.Index("ix_txn_user_created", "user_id", "created_at"),)

    rule_hits = db.relationship("RuleHit", backref="transaction", lazy="selectin",
                                cascade="all, delete-orphan")

    def to_dict(self, with_hits=True):
        d = {"id": self.id, "user_id": self.user_id, "account_id": self.account_id,
             "card_id": self.card_id, "payee_id": self.payee_id, "type": self.type,
             "amount": money(self.amount), "merchant": self.merchant, "category": self.category,
             "city": self.city, "country": self.country, "lat": self.lat, "lng": self.lng,
             "device_id": self.device_id, "ip": self.ip, "risk_score": self.risk_score,
             "decision": self.decision, "status": self.status, "note": self.note,
             "block_reason": self.block_reason, "created_at": iso(self.created_at)}
        if with_hits:
            d["rules_fired"] = [h.to_dict() for h in self.rule_hits]
        return d


class FraudRule(db.Model):
    __tablename__ = "fraud_rules"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.String(255))
    weight = db.Column(db.Integer, nullable=False)
    threshold = db.Column(db.JSON)
    enabled = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {"id": self.id, "code": self.code, "name": self.name,
                "description": self.description, "weight": self.weight,
                "threshold": self.threshold or {}, "enabled": self.enabled}


class RuleHit(db.Model):
    __tablename__ = "rule_hits"
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.Integer, db.ForeignKey("transactions.id"), nullable=False, index=True)
    rule_code = db.Column(db.String(40), nullable=False, index=True)
    weight = db.Column(db.Integer, nullable=False)
    detail = db.Column(db.String(255))

    def to_dict(self):
        return {"rule_code": self.rule_code, "weight": self.weight, "detail": self.detail}


class Alert(db.Model):
    __tablename__ = "alerts"
    id = db.Column(db.Integer, primary_key=True)
    transaction_id = db.Column(db.Integer, db.ForeignKey("transactions.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    severity = db.Column(db.String(20), nullable=False)  # medium/high/critical
    status = db.Column(db.String(24), default="open")
    user_response = db.Column(db.String(12))  # null/was_me/not_me
    assigned_to = db.Column(db.String(80))
    notes = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow)
    updated_at = db.Column(db.DateTime, default=utcnow, onupdate=utcnow)

    transaction = db.relationship("Transaction", lazy="joined")
    user = db.relationship("User", lazy="joined")

    def to_dict(self, full=True):
        d = {"id": self.id, "transaction_id": self.transaction_id, "user_id": self.user_id,
             "severity": self.severity, "status": self.status, "user_response": self.user_response,
             "assigned_to": self.assigned_to, "notes": self.notes,
             "created_at": iso(self.created_at), "updated_at": iso(self.updated_at)}
        if full:
            d["transaction"] = self.transaction.to_dict() if self.transaction else None
            d["user"] = {"id": self.user.id, "name": self.user.name, "email": self.user.email,
                         "home_city": self.user.home_city, "home_country": self.user.home_country,
                         "home_lat": self.user.home_lat, "home_lng": self.user.home_lng,
                         "avatar_color": self.user.avatar_color} if self.user else None
        return d


class Device(db.Model):
    __tablename__ = "devices"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    device_id = db.Column(db.String(80), nullable=False)
    ip = db.Column(db.String(45))
    label = db.Column(db.String(80))
    first_seen = db.Column(db.DateTime, default=utcnow)
    last_seen = db.Column(db.DateTime, default=utcnow)
    trusted = db.Column(db.Boolean, default=False)

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "device_id": self.device_id,
                "ip": self.ip, "label": self.label, "first_seen": iso(self.first_seen),
                "last_seen": iso(self.last_seen), "trusted": self.trusted}


class TravelNotice(db.Model):
    __tablename__ = "travel_notices"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    country = db.Column(db.String(2), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "country": self.country,
                "start_date": self.start_date.isoformat(), "end_date": self.end_date.isoformat()}


class Blacklist(db.Model):
    __tablename__ = "blacklist"
    id = db.Column(db.Integer, primary_key=True)
    type = db.Column(db.String(20), nullable=False)  # merchant/ip
    value = db.Column(db.String(160), nullable=False)
    reason = db.Column(db.String(255))

    def to_dict(self):
        return {"id": self.id, "type": self.type, "value": self.value, "reason": self.reason}


class AuditLog(db.Model):
    __tablename__ = "audit_log"
    id = db.Column(db.Integer, primary_key=True)
    actor = db.Column(db.String(80))
    action = db.Column(db.String(80))
    target = db.Column(db.String(120))
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow, index=True)

    def to_dict(self):
        return {"id": self.id, "actor": self.actor, "action": self.action, "target": self.target,
                "details": self.details, "created_at": iso(self.created_at)}


class ChatMessage(db.Model):
    __tablename__ = "chat_messages"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    role = db.Column(db.String(12), nullable=False)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=utcnow)

    def to_dict(self):
        return {"id": self.id, "role": self.role, "content": self.content,
                "created_at": iso(self.created_at)}


def audit(actor, action, target="", details=""):
    db.session.add(AuditLog(actor=actor, action=action, target=str(target), details=details))
