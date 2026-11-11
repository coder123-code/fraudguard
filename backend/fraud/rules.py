"""Fraud rules.

Each rule is a pure function ``rule(txn, user, context) -> (fired: bool, detail: str)``.

* ``txn``     - dict describing the incoming transaction (amount, category, merchant, country,
                lat, lng, device_id, ip, type, created_at, local_hour).
* ``user``    - dict with at least ``home_country``.
* ``context`` - dict pre-computed by the engine from the database (history, devices, payee,
                travel notices, blacklist, and per-rule ``thresholds``).

Rules never touch the database, which keeps them trivially unit-testable.
"""
from datetime import timedelta

from .geo import haversine_km

DEFAULT_THRESHOLDS = {
    "AMOUNT_SPIKE": {"multiplier": 5, "min_history": 3},
    "VELOCITY": {"count": 5, "window_minutes": 2},
    "IMPOSSIBLE_TRAVEL": {"km": 500, "window_minutes": 60},
    "CARD_TESTING": {"count": 3, "max_amount": 2, "window_minutes": 10},
    "NEW_DEVICE": {},
    "ODD_HOURS": {"start_hour": 1, "end_hour": 5},
    "HIGH_RISK_MERCHANT": {"categories": ["crypto", "gambling", "gift_cards", "wire_service"]},
    "NEW_PAYEE_LARGE": {"hours": 24, "amount": 1000},
    "COUNTRY_MISMATCH": {},
    "BLACKLIST": {},
}


def _cfg(context, code):
    cfg = dict(DEFAULT_THRESHOLDS.get(code, {}))
    cfg.update((context.get("thresholds") or {}).get(code) or {})
    return cfg


def _fmt_money(v):
    return f"${v:,.2f}"


def _ago(delta):
    mins = int(delta.total_seconds() // 60)
    if mins < 1:
        return "less than a minute ago"
    if mins < 60:
        return f"{mins} minute{'s' if mins != 1 else ''} ago"
    hrs = mins // 60
    return f"{hrs} hour{'s' if hrs != 1 else ''} ago"


def _within(context, minutes):
    now = context["now"]
    cutoff = now - timedelta(minutes=float(minutes))
    return [t for t in context.get("recent", []) if t["created_at"] >= cutoff]


def amount_spike(txn, user, context):
    cfg = _cfg(context, "AMOUNT_SPIKE")
    avg = context.get("avg_30d")
    if not avg or context.get("history_count", 0) < cfg.get("min_history", 3):
        return False, ""
    ratio = txn["amount"] / avg
    if ratio > float(cfg["multiplier"]):
        return True, f"Amount is {ratio:.1f}x your 30-day average ({_fmt_money(avg)})"
    return False, ""


def velocity(txn, user, context):
    cfg = _cfg(context, "VELOCITY")
    window = cfg["window_minutes"]
    total = len(_within(context, window)) + 1  # include this transaction
    if total > int(cfg["count"]):
        return True, f"{total} transactions in the last {window:g} minutes (limit {int(cfg['count'])})"
    return False, ""


def impossible_travel(txn, user, context):
    cfg = _cfg(context, "IMPOSSIBLE_TRAVEL")
    last = context.get("last_located")
    if not last or txn.get("lat") is None or last.get("lat") is None:
        return False, ""
    delta = context["now"] - last["created_at"]
    if delta > timedelta(minutes=float(cfg["window_minutes"])):
        return False, ""
    km = haversine_km(last["lat"], last["lng"], txn["lat"], txn["lng"])
    if km > float(cfg["km"]):
        where = f" in {last['city']}" if last.get("city") else ""
        return True, f"{km:,.0f} km from your last transaction{where} {_ago(delta)}"
    return False, ""


def card_testing(txn, user, context):
    cfg = _cfg(context, "CARD_TESTING")
    max_amt = float(cfg["max_amount"])
    if txn["amount"] >= max_amt:
        return False, ""
    small = [t for t in _within(context, cfg["window_minutes"]) if t["amount"] < max_amt]
    total = len(small) + 1
    if total >= int(cfg["count"]):
        return True, (f"{total} transactions under {_fmt_money(max_amt)} within "
                      f"{cfg['window_minutes']:g} minutes - typical card-testing pattern")
    return False, ""


def new_device(txn, user, context):
    devices = context.get("known_devices", {})
    ips = context.get("known_ips", set())
    dev = txn.get("device_id")
    ip = txn.get("ip")
    if dev and dev not in devices:
        return True, f"New device ({dev}) never seen on this account"
    if ip and ip not in ips:
        return True, f"New IP address {ip} never seen on this account"
    if dev and not devices.get(dev, False):
        return True, f"Device {dev} is not on your trusted list"
    return False, ""


def odd_hours(txn, user, context):
    cfg = _cfg(context, "ODD_HOURS")
    hour = txn.get("local_hour")
    if hour is None:
        hour = context["now"].hour
    if int(cfg["start_hour"]) <= hour < int(cfg["end_hour"]):
        minute = txn.get("local_minute", 0)
        return True, f"Made at {hour:02d}:{minute:02d} local time, outside your usual hours"
    return False, ""


def high_risk_merchant(txn, user, context):
    cfg = _cfg(context, "HIGH_RISK_MERCHANT")
    cats = [c.lower() for c in cfg["categories"]]
    cat = (txn.get("category") or "").lower()
    if cat in cats:
        return True, f"Merchant category '{cat.replace('_', ' ')}' is high-risk"
    return False, ""


def new_payee_large(txn, user, context):
    cfg = _cfg(context, "NEW_PAYEE_LARGE")
    payee = context.get("payee")
    if txn.get("type") != "transfer" or not payee:
        return False, ""
    age = context["now"] - payee["created_at"]
    if age < timedelta(hours=float(cfg["hours"])) and txn["amount"] > float(cfg["amount"]):
        hrs = age.total_seconds() / 3600
        age_txt = f"{int(age.total_seconds() // 60)} minutes" if hrs < 1 else f"{hrs:.0f} hours"
        return True, (f"{_fmt_money(txn['amount'])} to payee '{payee['name']}' added only "
                      f"{age_txt} ago")
    return False, ""


def country_mismatch(txn, user, context):
    country = (txn.get("country") or "").upper()
    home = (user.get("home_country") or "").upper()
    if not country or country == home:
        return False, ""
    today = context["now"].date()
    for n in context.get("travel_notices", []):
        if n["country"].upper() == country and n["start_date"] <= today <= n["end_date"]:
            return False, ""
    return True, f"Transaction in {country}, outside your home country ({home}), with no travel notice"


def blacklist(txn, user, context):
    merchant = (txn.get("merchant") or "").strip().lower()
    if merchant and merchant in context.get("blacklist_merchants", set()):
        return True, f"Merchant '{txn['merchant']}' is on the blacklist"
    ip = txn.get("ip")
    if ip and ip in context.get("blacklist_ips", set()):
        return True, f"IP address {ip} is on the blacklist"
    return False, ""


RULES = {
    "AMOUNT_SPIKE": amount_spike,
    "VELOCITY": velocity,
    "IMPOSSIBLE_TRAVEL": impossible_travel,
    "CARD_TESTING": card_testing,
    "NEW_DEVICE": new_device,
    "ODD_HOURS": odd_hours,
    "HIGH_RISK_MERCHANT": high_risk_merchant,
    "NEW_PAYEE_LARGE": new_payee_large,
    "COUNTRY_MISMATCH": country_mismatch,
    "BLACKLIST": blacklist,
}

RULE_META = [
    ("AMOUNT_SPIKE", "Amount spike", "Amount is more than N x the 30-day average", 30),
    ("VELOCITY", "Velocity", "More than N transactions within a short window", 25),
    ("IMPOSSIBLE_TRAVEL", "Impossible travel", "Too far from the previous transaction too quickly", 40),
    ("CARD_TESTING", "Card testing", "Several tiny transactions in a short window", 35),
    ("NEW_DEVICE", "New device / IP", "Device or IP never seen (or not trusted) for this customer", 15),
    ("ODD_HOURS", "Odd hours", "Transaction made between 01:00 and 05:00", 10),
    ("HIGH_RISK_MERCHANT", "High-risk merchant", "Crypto, gambling, gift cards, wire services", 20),
    ("NEW_PAYEE_LARGE", "New payee, large transfer", "Large transfer to a payee added < 24h ago", 25),
    ("COUNTRY_MISMATCH", "Country mismatch", "Foreign transaction without an active travel notice", 20),
    ("BLACKLIST", "Blacklist", "Merchant or IP address is blacklisted", 100),
]


def evaluate_rules(txn, user, context, rule_configs):
    """Run every enabled rule. ``rule_configs`` maps code -> {weight, enabled}.

    Returns (score, hits) where hits is a list of {rule_code, weight, detail}.
    """
    hits = []
    for code, fn in RULES.items():
        cfg = rule_configs.get(code)
        if not cfg or not cfg.get("enabled", True):
            continue
        fired, detail = fn(txn, user, context)
        if fired:
            hits.append({"rule_code": code, "weight": int(cfg["weight"]), "detail": detail})
    score = min(100, sum(h["weight"] for h in hits))
    return score, hits


def decide(score):
    if score > 60:
        return "BLOCKED"
    if score >= 30:
        return "OTP_REQUIRED"
    return "ALLOW"


def severity_for(score):
    if score > 85:
        return "critical"
    if score > 60:
        return "high"
    return "medium"
