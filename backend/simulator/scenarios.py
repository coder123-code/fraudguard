"""Attack simulator: realistic bursts of transactions pushed through the real fraud engine."""
import random
import time
from datetime import datetime, timedelta
from decimal import Decimal

from sqlalchemy import func

from extensions import db
from fraud.engine import process_transaction
from models import Account, Card, Payee, Transaction, audit

CITIES = {
    "San Francisco": ("US", 37.7749, -122.4194),
    "Lagos": ("NG", 6.5244, 3.3792),
    "Bucharest": ("RO", 44.4268, 26.1025),
}

STEP_DELAY = 0.35  # seconds between generated transactions so the live feed animates


def _attacker_device():
    return f"atk-{random.randint(100000, 999999):x}"


def _attacker_ip(prefix="185.220"):
    return f"{prefix}.{random.randint(1, 254)}.{random.randint(1, 254)}"


def _home(user):
    return {"city": user.home_city, "country": user.home_country,
            "lat": user.home_lat, "lng": user.home_lng}


def _at(city):
    country, lat, lng = CITIES[city]
    return {"city": city, "country": country, "lat": lat, "lng": lng}


def _avg(user):
    since = datetime.utcnow() - timedelta(days=30)
    avg = (db.session.query(func.avg(Transaction.amount))
           .filter(Transaction.user_id == user.id, Transaction.status == "completed",
                   Transaction.created_at >= since).scalar())
    return float(avg or 60)


def _prepare(user, actor):
    """Make sure the demo can run: active card with headroom and enough funds."""
    notes = []
    for card in Card.query.filter_by(user_id=user.id).all():
        if card.status != "active" or not card.intl_enabled or not card.online_enabled:
            card.status, card.intl_enabled, card.online_enabled = "active", True, True
            notes.append(f"card {card.masked_number[-4:]} reset to active")
        if float(card.daily_limit) < 10000:
            card.daily_limit = Decimal("10000")
    checking = Account.query.filter_by(user_id=user.id, type="checking").first()
    if checking and float(checking.balance) < 8000:
        checking.balance = Decimal("15000.00")
        notes.append("checking topped up for demo")
    if notes:
        audit(actor, "SIMULATOR_PREP", f"user:{user.id}", "; ".join(notes))
    db.session.commit()


def card_testing(user):
    dev, ip = _attacker_device(), _attacker_ip()
    for i in range(5):
        yield {"label": f"Probe charge #{i + 1}",
               "payload": {"type": "purchase", "amount": round(random.uniform(0.5, 1.5), 2),
                           "merchant": "DigiKeys Online", "category": "digital_goods",
                           "is_online": True, "device_id": dev, "ip": ip, "local_hour": 14,
                           **_home(user)}}


def impossible_travel(user):
    yield {"label": "Coffee in San Francisco (10 min ago)",
           "now": datetime.utcnow() - timedelta(minutes=10),
           "payload": {"type": "purchase", "amount": 6.75, "merchant": "Blue Fog Coffee",
                       "category": "dining", "local_hour": 14, **_at("San Francisco")}}
    yield {"label": "Electronics purchase in Lagos",
           "payload": {"type": "purchase", "amount": 420.00, "merchant": "Ikeja Electronics Hub",
                       "category": "electronics", "device_id": _attacker_device(),
                       "ip": _attacker_ip("105.112"), "local_hour": 14, **_at("Lagos")}}


def velocity(user):
    dev, ip = _attacker_device(), _attacker_ip("98.42")
    merchants = ["QuickMart", "Metro Fuel", "SnackStop", "City Pharmacy", "Urban Outfit",
                 "Corner Deli", "TechCase Kiosk", "PhoneTopUp"]
    for i, m in enumerate(merchants):
        yield {"label": f"Rapid purchase #{i + 1}",
               "payload": {"type": "purchase", "amount": round(random.uniform(15, 60), 2),
                           "merchant": m, "category": "shopping", "device_id": dev, "ip": ip,
                           "local_hour": 14, **_home(user)}}


def amount_spike(user):
    amount = round(min(4800, max(1500, _avg(user) * 12)), 2)
    yield {"label": "One unusually large purchase",
           "payload": {"type": "purchase", "amount": amount, "merchant": "Apex Electronics",
                       "category": "electronics", "local_hour": 14, **_home(user)}}


def high_risk_merchant(user):
    yield {"label": "Crypto exchange top-up",
           "payload": {"type": "purchase", "amount": 2400.00, "merchant": "CoinVault Exchange",
                       "category": "crypto", "is_online": True, "local_hour": 14, **_home(user)}}


def new_payee_large(user):
    payee = Payee(user_id=user.id, name="J. Smith Holdings", account_number_masked="****7731",
                  bank_name="Meridian Trust", created_at=datetime.utcnow())
    db.session.add(payee)
    db.session.commit()
    yield {"label": "Payee 'J. Smith Holdings' added just now", "info": True}
    yield {"label": "Large transfer to new payee",
           "payload": {"type": "transfer", "amount": 2500.00, "payee_id": payee.id,
                       "category": "transfer", "note": "Invoice 4471", "local_hour": 14,
                       **_home(user)}}


def blacklisted_merchant(user):
    yield {"label": "Purchase at blacklisted merchant",
           "payload": {"type": "purchase", "amount": 350.00, "merchant": "QuickCash Crypto Ltd",
                       "category": "crypto", "is_online": True, "local_hour": 14, **_home(user)}}


def account_takeover(user):
    dev, ip = _attacker_device(), _attacker_ip("89.36")
    yield {"label": "Login from new device in Bucharest at 03:12", "info": True}
    yield {"label": "Large wire-service payment",
           "payload": {"type": "purchase", "amount": 3900.00, "merchant": "Global Money Transfer",
                       "category": "wire_service", "is_online": True, "device_id": dev, "ip": ip,
                       "local_hour": 3, "local_minute": 12, **_at("Bucharest")}}


SCENARIOS = {
    "card_testing": {"name": "Card testing", "fn": card_testing,
                     "description": "5 tiny online charges ($0.50-$1.50) from a new device"},
    "impossible_travel": {"name": "Impossible travel", "fn": impossible_travel,
                          "description": "San Francisco, then Lagos 10 minutes later"},
    "velocity": {"name": "Velocity burst", "fn": velocity,
                 "description": "8 rapid purchases within seconds"},
    "amount_spike": {"name": "Amount spike", "fn": amount_spike,
                     "description": "One purchase far above the customer's average"},
    "high_risk_merchant": {"name": "High-risk merchant", "fn": high_risk_merchant,
                           "description": "Large top-up at a crypto exchange"},
    "new_payee_large": {"name": "New payee, large transfer", "fn": new_payee_large,
                        "description": "Adds a payee then wires $2,500 to it"},
    "blacklisted_merchant": {"name": "Blacklisted merchant", "fn": blacklisted_merchant,
                             "description": "Purchase at QuickCash Crypto Ltd"},
    "account_takeover": {"name": "Full account takeover", "fn": account_takeover,
                         "description": "New device + foreign country + 3 AM + large amount"},
}


def run_scenario(key, user, actor="admin"):
    _prepare(user, actor)
    audit(actor, "SIMULATION_STARTED", f"user:{user.id}", SCENARIOS[key]["name"])
    db.session.commit()
    results = []
    for i, step in enumerate(SCENARIOS[key]["fn"](user)):
        if step.get("info"):
            results.append({"label": step["label"], "info": True})
            continue
        if i:
            time.sleep(STEP_DELAY)
        res = process_transaction(user, step["payload"], actor=f"simulator:{actor}",
                                  now=step.get("now"))
        t = res["transaction"]
        results.append({"label": step["label"], "transaction_id": t["id"],
                        "merchant": t["merchant"], "amount": t["amount"], "city": t["city"],
                        "country": t["country"], "risk_score": res["risk_score"],
                        "decision": res["decision"], "rules_fired": res["rules_fired"],
                        "message": res["message"]})
    return results
