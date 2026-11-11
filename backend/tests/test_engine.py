"""End-to-end engine tests against an in-memory SQLite DB (no MySQL needed)."""
import os
import sys
from datetime import datetime, timedelta
from decimal import Decimal

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app  # noqa: E402
from extensions import db  # noqa: E402
from fraud.engine import process_transaction, verify_otp  # noqa: E402
from fraud.rules import DEFAULT_THRESHOLDS, RULE_META  # noqa: E402
from models import Account, Alert, Card, Device, FraudRule, Payee, Transaction, User  # noqa: E402


@pytest.fixture()
def app():
    app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://", "SQLALCHEMY_ENGINE_OPTIONS": {},
                      "TESTING": True})
    with app.app_context():
        db.create_all()
        for code, name, desc, w in RULE_META:
            db.session.add(FraudRule(code=code, name=name, description=desc, weight=w,
                                     threshold=DEFAULT_THRESHOLDS[code], enabled=True))
        u = User(name="Test User", email="t@x.demo", role="user", home_city="San Francisco",
                 home_country="US", home_lat=37.7749, home_lng=-122.4194)
        db.session.add(u)
        db.session.flush()
        acct = Account(user_id=u.id, type="checking", balance=Decimal("10000"))
        db.session.add(acct)
        db.session.flush()
        db.session.add(Card(user_id=u.id, account_id=acct.id, masked_number="**** 1111",
                            daily_limit=Decimal("5000")))
        db.session.add(Device(user_id=u.id, device_id="dev-ok", ip="1.1.1.1", trusted=True))
        old = datetime.utcnow() - timedelta(days=3)
        for i in range(10):
            db.session.add(Transaction(user_id=u.id, account_id=acct.id, type="purchase",
                                       amount=Decimal("50"), status="completed", decision="ALLOW",
                                       created_at=old + timedelta(hours=i)))
        db.session.commit()
        yield app


def _user():
    return User.query.first()


def test_allow_deducts_balance(app):
    res = process_transaction(_user(), {"type": "purchase", "amount": 40, "local_hour": 14})
    assert res["decision"] == "ALLOW"
    assert float(Account.query.first().balance) == 9960


def test_otp_flow(app):
    res = process_transaction(_user(), {"type": "purchase", "amount": 400, "local_hour": 14})
    assert res["decision"] == "OTP_REQUIRED" and res["risk_score"] == 30
    assert Alert.query.count() == 1
    tid = res["transaction"]["id"]
    bad = verify_otp(_user(), tid, "000000")
    assert not bad["ok"] and bad["attempts_remaining"] == 2
    good = verify_otp(_user(), tid, "123456")
    assert good["decision"] == "APPROVED_AFTER_OTP"
    assert float(Account.query.first().balance) == 9600


def test_otp_fails_after_three(app):
    res = process_transaction(_user(), {"type": "purchase", "amount": 400, "local_hour": 14})
    tid = res["transaction"]["id"]
    for _ in range(3):
        out = verify_otp(_user(), tid, "999999")
    assert out["decision"] == "OTP_FAILED"
    assert float(Account.query.first().balance) == 10000


def test_blacklist_blocks(app):
    from models import Blacklist
    db.session.add(Blacklist(type="merchant", value="QuickCash Crypto Ltd"))
    db.session.commit()
    res = process_transaction(_user(), {"type": "purchase", "amount": 20, "local_hour": 14,
                                        "merchant": "QuickCash Crypto Ltd"})
    assert res["decision"] == "BLOCKED"
    assert Alert.query.first().severity == "critical"
    assert float(Account.query.first().balance) == 10000


def test_frozen_card_blocks(app):
    Card.query.first().status = "frozen"
    db.session.commit()
    res = process_transaction(_user(), {"type": "purchase", "amount": 10, "local_hour": 14})
    assert res["decision"] == "BLOCKED" and "frozen" in res["message"]


def test_new_payee_transfer(app):
    u = _user()
    p = Payee(user_id=u.id, name="New Guy", created_at=datetime.utcnow())
    db.session.add(p)
    db.session.commit()
    res = process_transaction(u, {"type": "transfer", "amount": 1500, "payee_id": p.id,
                                  "local_hour": 14})
    codes = {h["rule_code"] for h in res["rules_fired"]}
    assert "NEW_PAYEE_LARGE" in codes and res["decision"] == "OTP_REQUIRED"


def test_rule_weight_change_applies_immediately(app):
    FraudRule.query.filter_by(code="AMOUNT_SPIKE").first().weight = 70
    db.session.commit()
    res = process_transaction(_user(), {"type": "purchase", "amount": 400, "local_hour": 14})
    assert res["decision"] == "BLOCKED"
