"""Drop, recreate and populate the FraudGuard database with realistic demo data.

Usage:  python seed.py
"""
import random
import warnings
from datetime import date, datetime, timedelta
from decimal import Decimal

from faker import Faker

from app import create_app
from auth import ADMIN_EMAIL, ALEX_EMAIL
from extensions import db
from fraud.rules import DEFAULT_THRESHOLDS, RULE_META, severity_for
from models import (Account, Alert, AuditLog, Blacklist, Card, Device, FraudRule, Payee, RuleHit,
                    Transaction, TravelNotice, User)

warnings.filterwarnings("ignore", category=DeprecationWarning)
random.seed(42)
Faker.seed(42)

# city: (country, lat, lng, utc_offset_hours, faker_locale)
# Alex's home: St. Joseph's College of Engineering, OMR, Chennai (also the frontend's
# fallback location when browser geolocation is unavailable).
ALEX_CITY = "Chennai"
CITIES = {
    "Chennai": ("IN", 12.8698, 80.2187, 5.5, "en_IN"),
    "San Francisco": ("US", 37.7749, -122.4194, -8, "en_US"),
    "New York": ("US", 40.7128, -74.0060, -5, "en_US"),
    "London": ("GB", 51.5074, -0.1278, 0, "en_GB"),
    "Mumbai": ("IN", 19.0760, 72.8777, 5.5, "en_IN"),
    "Bangalore": ("IN", 12.9716, 77.5946, 5.5, "en_IN"),
    "Singapore": ("SG", 1.3521, 103.8198, 8, "en_US"),
    "Berlin": ("DE", 52.5200, 13.4050, 1, "de_DE"),
    "Sydney": ("AU", -33.8688, 151.2093, 11, "en_AU"),
    "Toronto": ("CA", 43.6532, -79.3832, -5, "en_CA"),
    "Dubai": ("AE", 25.2048, 55.2708, 4, "en_US"),
    "Tokyo": ("JP", 35.6762, 139.6503, 9, "ja_JP"),
    "São Paulo": ("BR", -23.5505, -46.6333, -3, "pt_BR"),
    "Paris": ("FR", 48.8566, 2.3522, 1, "fr_FR"),
    "Mexico City": ("MX", 19.4326, -99.1332, -6, "es_MX"),
    "Seoul": ("KR", 37.5665, 126.9780, 9, "ko_KR"),
    "Cape Town": ("ZA", -33.9249, 18.4241, 2, "en_US"),
}
OTHER_CITIES = [c for c in CITIES if c != ALEX_CITY][:15]

FOREIGN_FRAUD_SPOTS = [
    ("Lagos", "NG", 6.5244, 3.3792), ("Bucharest", "RO", 44.4268, 26.1025),
    ("Moscow", "RU", 55.7558, 37.6173), ("Manila", "PH", 14.5995, 120.9842),
    ("Caracas", "VE", 10.4806, -66.9036), ("Kyiv", "UA", 50.4501, 30.5234),
    ("Jakarta", "ID", -6.2088, 106.8456), ("Lima", "PE", -12.0464, -77.0428),
]

MERCHANTS = {
    "groceries": (["Whole Harvest Market", "FreshCo Grocers", "Green Basket", "Daily Pantry",
                   "Corner Organics"], 12, 140),
    "dining": (["Sakura Ramen", "The Copper Spoon", "Blue Fog Coffee", "Taco Loco",
                "Bella Napoli", "Golden Wok", "Sunrise Bakery"], 5, 85),
    "transport": (["MetroRide", "QuickCab", "City Transit", "FuelUp Station", "ParkSmart"], 3, 60),
    "shopping": (["Urban Threads", "HomeNest", "PageTurner Books", "Gadget Garage",
                  "StyleHub"], 15, 200),
    "subscriptions": (["StreamFlix", "TuneWave Music", "CloudVault Storage", "FitPulse App",
                       "NewsDaily+"], 5, 25),
    "entertainment": (["Starlight Cinema", "Arcade Galaxy", "LiveNation Tix"], 12, 120),
    "utilities": (["City Power & Light", "AquaFlow Water", "Nimbus Internet"], 40, 160),
}
CAT_WEIGHTS = [("groceries", 22), ("dining", 28), ("transport", 18), ("shopping", 14),
               ("subscriptions", 6), ("entertainment", 7), ("utilities", 5)]

AVATAR_COLORS = ["#6366f1", "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#3b82f6",
                 "#14b8a6", "#a855f7", "#f43f5e"]

NOW = datetime.utcnow().replace(microsecond=0)


def jitter(lat, lng, km=6):
    d = km / 111.0
    return round(lat + random.uniform(-d, d), 5), round(lng + random.uniform(-d, d), 5)


def pick_category():
    cats, weights = zip(*CAT_WEIGHTS)
    return random.choices(cats, weights=weights)[0]


def local_to_utc(day, hour, minute, offset):
    return datetime(day.year, day.month, day.day, hour, minute) - timedelta(hours=offset)


def masked(prefix_digits=4):
    return f"**** **** **** {random.randint(10 ** (prefix_digits - 1), 10 ** prefix_digits - 1)}"


def make_rules():
    for code, name, desc, weight in RULE_META:
        db.session.add(FraudRule(code=code, name=name, description=desc, weight=weight,
                                 threshold=DEFAULT_THRESHOLDS.get(code, {}), enabled=True))


def make_customer(name, email, city, role="customer", color=None, checking=None, savings=None,
                  card_last4=None, network=None):
    country, lat, lng, _, _ = CITIES[city]
    u = User(name=name, email=email, role=role, home_city=city, home_country=country,
             home_lat=lat, home_lng=lng, avatar_color=color or random.choice(AVATAR_COLORS),
             created_at=NOW - timedelta(days=random.randint(200, 1500)))
    db.session.add(u)
    db.session.flush()
    chk = Account(user_id=u.id, type="checking",
                  balance=Decimal(str(checking or round(random.uniform(2500, 18000), 2))),
                  account_number_masked=f"****{random.randint(1000, 9999)}")
    sav = Account(user_id=u.id, type="savings",
                  balance=Decimal(str(savings or round(random.uniform(5000, 60000), 2))),
                  account_number_masked=f"****{random.randint(1000, 9999)}")
    db.session.add_all([chk, sav])
    db.session.flush()
    last4 = card_last4 or random.randint(1000, 9999)
    card = Card(user_id=u.id, account_id=chk.id, masked_number=f"**** **** **** {last4}",
                holder_name=name.upper(), expiry=f"{random.randint(1, 12):02d}/{random.randint(27, 31)}",
                network=network or random.choice(["visa", "mastercard"]), status="active",
                daily_limit=Decimal("5000"), intl_enabled=True, online_enabled=True)
    db.session.add(card)
    db.session.flush()
    return u, chk, sav, card


def add_device(user, device_id, ip, label, days_ago=120):
    d = Device(user_id=user.id, device_id=device_id, ip=ip, label=label, trusted=True,
               first_seen=NOW - timedelta(days=days_ago), last_seen=NOW - timedelta(hours=random.randint(3, 30)))
    db.session.add(d)
    return d


def history(user, account, card, city, days, per_day, device, latest_gap_hours=3):
    """Generate normal daytime purchases around the customer's home city."""
    country, lat, lng, offset, _ = CITIES[city]
    rows = []
    cutoff = NOW - timedelta(hours=latest_gap_hours)
    for day_back in range(days, -1, -1):
        day = (NOW - timedelta(days=day_back)).date()
        for _ in range(random.randint(*per_day)):
            cat = pick_category()
            names, lo, hi = MERCHANTS[cat]
            amount = round(random.uniform(lo, hi) * random.choice([1, 1, 1, 0.6]), 2)
            amount = max(amount, 3.5)
            created = local_to_utc(day, random.randint(8, 21), random.randint(0, 59), offset)
            if created > cutoff:
                continue
            tlat, tlng = jitter(lat, lng)
            rows.append(Transaction(
                user_id=user.id, account_id=account.id, card_id=card.id, type="purchase",
                amount=Decimal(str(amount)), merchant=random.choice(names), category=cat,
                city=city, country=country, lat=tlat, lng=tlng, device_id=device.device_id,
                ip=device.ip, risk_score=random.choice([0, 0, 0, 0, 10, 15]), decision="ALLOW",
                status="completed", created_at=created))
    # risk_score 10/15 represent harmless single signals (odd hours / new IP) that stayed low
    db.session.add_all(rows)
    return rows


def monthly_transfers(user, account, payees, city):
    country, lat, lng, offset, _ = CITIES[city]
    rows = []
    for months_back in (2, 1, 0):
        day = (NOW - timedelta(days=30 * months_back + 2)).date()
        created = local_to_utc(day, 10, 15, offset)
        if created > NOW - timedelta(hours=3):
            continue
        for payee, amount, note in payees:
            rows.append(Transaction(
                user_id=user.id, account_id=account.id, payee_id=payee.id, type="transfer",
                amount=Decimal(str(amount)), merchant=payee.name, category="transfer", city=city,
                country=country, lat=lat, lng=lng, device_id="alex-macbook-pro",
                ip="73.162.88.14", risk_score=0, decision="ALLOW", status="completed",
                note=note, created_at=created))
    db.session.add_all(rows)


FRAUD_PATTERNS = ["foreign", "crypto", "gift_cards", "card_testing", "blacklist", "spike",
                  "takeover", "gambling"]


def flagged_txn(user, account, card, when, pattern):
    """Create one historical flagged transaction with consistent rule hits."""
    country, lat, lng, offset, _ = CITIES[user.home_city]
    city, ctry, tlat, tlng = user.home_city, country, *jitter(lat, lng)
    device, ip = f"dev-{random.randint(100000, 999999):x}", f"{random.randint(23, 223)}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}"
    hits = []
    if pattern == "foreign":
        city, ctry, tlat, tlng = random.choice(FOREIGN_FRAUD_SPOTS)
        amount, merchant, cat = round(random.uniform(300, 1400), 2), "Metro Electronics Plaza", "electronics"
        hits = [("IMPOSSIBLE_TRAVEL", 40, f"{random.randint(4000, 11000):,} km from your last transaction {random.randint(8, 50)} minutes ago"),
                ("COUNTRY_MISMATCH", 20, f"Transaction in {ctry}, outside your home country ({country}), with no travel notice")]
    elif pattern == "crypto":
        amount, merchant, cat = round(random.uniform(900, 3500), 2), random.choice(["CoinVault Exchange", "BitNest Trading"]), "crypto"
        hits = [("HIGH_RISK_MERCHANT", 20, "Merchant category 'crypto' is high-risk"),
                ("AMOUNT_SPIKE", 30, f"Amount is {random.uniform(9, 30):.1f}x your 30-day average (${random.uniform(40, 90):.2f})")]
    elif pattern == "gift_cards":
        amount, merchant, cat = round(random.uniform(200, 900), 2), "eGift Depot", "gift_cards"
        hits = [("HIGH_RISK_MERCHANT", 20, "Merchant category 'gift cards' is high-risk"),
                ("NEW_DEVICE", 15, f"New device ({device}) never seen on this account")]
    elif pattern == "card_testing":
        amount, merchant, cat = round(random.uniform(0.5, 1.6), 2), "DigiKeys Online", "digital_goods"
        hits = [("CARD_TESTING", 35, f"{random.randint(3, 6)} transactions under $2.00 within 10 minutes - typical card-testing pattern"),
                ("NEW_DEVICE", 15, f"New device ({device}) never seen on this account")]
    elif pattern == "blacklist":
        merchant = random.choice(["QuickCash Crypto Ltd", "GiftCardz Unlimited", "Offshore Wire Co"])
        amount, cat = round(random.uniform(150, 800), 2), "wire_service" if "Wire" in merchant else ("gift_cards" if "Gift" in merchant else "crypto")
        hits = [("BLACKLIST", 100, f"Merchant '{merchant}' is on the blacklist")]
    elif pattern == "spike":
        amount, merchant, cat = round(random.uniform(1500, 4200), 2), "Luxe Timepieces", "shopping"
        hits = [("AMOUNT_SPIKE", 30, f"Amount is {random.uniform(12, 40):.1f}x your 30-day average (${random.uniform(40, 90):.2f})")]
    elif pattern == "gambling":
        amount, merchant, cat = round(random.uniform(400, 1500), 2), "Royal Spin Casino", "gambling"
        hits = [("HIGH_RISK_MERCHANT", 20, "Merchant category 'gambling' is high-risk"),
                ("ODD_HOURS", 10, f"Made at 0{random.randint(1, 4)}:{random.randint(10, 59)} local time, outside your usual hours"),
                ("NEW_DEVICE", 15, f"New IP address {ip} never seen on this account")]
    else:  # takeover
        city, ctry, tlat, tlng = random.choice(FOREIGN_FRAUD_SPOTS)
        amount, merchant, cat = round(random.uniform(2500, 4800), 2), "Global Money Transfer", "wire_service"
        hits = [("NEW_DEVICE", 15, f"New device ({device}) never seen on this account"),
                ("COUNTRY_MISMATCH", 20, f"Transaction in {ctry}, outside your home country ({country}), with no travel notice"),
                ("ODD_HOURS", 10, "Made at 03:12 local time, outside your usual hours"),
                ("AMOUNT_SPIKE", 30, f"Amount is {random.uniform(30, 60):.1f}x your 30-day average (${random.uniform(40, 90):.2f})"),
                ("HIGH_RISK_MERCHANT", 20, "Merchant category 'wire service' is high-risk")]
    score = min(100, sum(w for _, w, _ in hits))
    if score > 60:
        decision, status = "BLOCKED", "declined"
    else:
        decision, status = random.choice([("APPROVED_AFTER_OTP", "completed"), ("OTP_FAILED", "declined"),
                                          ("APPROVED_AFTER_OTP", "completed")])
    t = Transaction(user_id=user.id, account_id=account.id, card_id=card.id, type="purchase",
                    amount=Decimal(str(amount)), merchant=merchant, category=cat, city=city,
                    country=ctry, lat=tlat, lng=tlng, device_id=device, ip=ip, risk_score=score,
                    decision=decision, status=status, created_at=when,
                    block_reason="Too many incorrect passcodes" if decision == "OTP_FAILED" else None)
    db.session.add(t)
    db.session.flush()
    for code, w, detail in hits:
        db.session.add(RuleHit(transaction_id=t.id, rule_code=code, weight=w, detail=detail))
    return t, score


def main():
    app = create_app()
    with app.app_context():
        print("Dropping and recreating tables...")
        db.drop_all()
        db.create_all()
        make_rules()

        # Admin (analyst) account
        admin = User(name="Fraud Ops Admin", email=ADMIN_EMAIL, role="admin",
                     home_city=ALEX_CITY, home_country="IN", home_lat=12.8698,
                     home_lng=80.2187, avatar_color="#f43f5e")
        db.session.add(admin)

        # Alex Carter - the demo customer
        alex, a_chk, a_sav, a_card = make_customer(
            "Alex Carter", ALEX_EMAIL, ALEX_CITY, role="user", color="#6366f1",
            checking=8420.55, savings=24310.00, card_last4=4821, network="visa")
        a_card.expiry = "09/29"
        mac = add_device(alex, "alex-macbook-pro", "73.162.88.14", "MacBook Pro - Chrome", 400)
        add_device(alex, "alex-iphone-15", "73.162.88.14", "iPhone 15 - NovaBank app", 300)
        payees = [
            Payee(user_id=alex.id, name="Priya Raman (Landlord)", account_number_masked="****3390",
                  bank_name="Coromandel Co-op Bank", created_at=NOW - timedelta(days=420)),
            Payee(user_id=alex.id, name="Jordan Lee", account_number_masked="****1187",
                  bank_name="Harbor National", created_at=NOW - timedelta(days=150)),
            Payee(user_id=alex.id, name="OMR Fitness Studio", account_number_masked="****5521",
                  bank_name="Pacific Commerce Bank", created_at=NOW - timedelta(days=75)),
            Payee(user_id=alex.id, name="Riley Brooks", account_number_masked="****9042",
                  bank_name="Summit Federal", created_at=NOW - timedelta(hours=3)),
        ]
        db.session.add_all(payees)
        db.session.flush()
        history(alex, a_chk, a_card, ALEX_CITY, 60, (2, 4), mac)
        monthly_transfers(alex, a_chk, [(payees[0], 2400.00, "Rent"),
                                        (payees[2], 89.00, "Membership")], ALEX_CITY)
        db.session.add(TravelNotice(user_id=alex.id, country="JP",
                                    start_date=date.today() + timedelta(days=21),
                                    end_date=date.today() + timedelta(days=35)))

        # 15 other customers around the world
        customers = [(alex, a_chk, a_card)]
        for i, city in enumerate(OTHER_CITIES):
            fake = Faker(CITIES[city][4])
            name = fake.name()
            email = f"customer{i + 1}@novabank.demo"
            u, chk, sav, card = make_customer(name, email, city)
            dev = add_device(u, f"dev-{u.id}-{random.randint(1000, 9999)}",
                             f"{random.randint(23, 223)}.{random.randint(0, 255)}.{random.randint(0, 255)}.{random.randint(1, 254)}",
                             random.choice(["Android - NovaBank app", "iPhone - NovaBank app",
                                            "Windows - Edge", "MacBook - Safari"]), 200)
            db.session.add(Payee(user_id=u.id, name=Faker(CITIES[city][4]).name(),
                                 account_number_masked=f"****{random.randint(1000, 9999)}",
                                 bank_name="Partner Bank", created_at=NOW - timedelta(days=90)))
            history(u, chk, card, city, random.randint(30, 60), (1, 3), dev, latest_gap_hours=1)
            customers.append((u, chk, card))
        db.session.flush()

        # ~25 historical flagged transactions with alerts in mixed statuses
        statuses = (["open"] * 8 + ["investigating"] * 5 + ["confirmed_fraud"] * 7 +
                    ["confirmed_legit"] * 5)
        random.shuffle(statuses)
        alex_hits = 0
        for idx, status in enumerate(statuses):
            if alex_hits < 3 and idx % 6 == 0:
                u, acct, card = customers[0]
                alex_hits += 1
                status = "confirmed_legit" if alex_hits == 1 else ("confirmed_fraud" if alex_hits == 2 else status)
            else:
                u, acct, card = random.choice(customers[1:])
            hours_back = random.choice([random.uniform(2, 23), random.uniform(24, 24 * 30)])
            when = NOW - timedelta(hours=hours_back)
            pattern = random.choice(FRAUD_PATTERNS)
            t, score = flagged_txn(u, acct, card, when, pattern)
            response = None
            if status == "confirmed_fraud":
                response = random.choice(["not_me", None])
            elif status == "confirmed_legit":
                response = random.choice(["was_me", None])
            a = Alert(transaction_id=t.id, user_id=u.id, severity=severity_for(score),
                      status=status, user_response=response,
                      assigned_to="admin" if status in ("investigating", "confirmed_fraud", "confirmed_legit") and random.random() < 0.8 else None,
                      notes={"investigating": "Contacted customer, awaiting callback.",
                             "confirmed_fraud": "Customer confirmed card compromised. Card reissued.",
                             "confirmed_legit": "Customer travelling / verified purchase."}.get(status),
                      created_at=when, updated_at=when + timedelta(hours=random.uniform(0.2, 6)))
            db.session.add(a)
            db.session.add(AuditLog(actor="engine", action="FRAUD_ALERT", target=f"txn:{t.id}",
                                    details=f"score={score} decision={t.decision}", created_at=when))
            if status != "open":
                db.session.add(AuditLog(actor="admin", action="ALERT_UPDATED", target=f"alert:{idx + 1}",
                                        details=f"status={status}", created_at=a.updated_at))

        # Blacklist
        db.session.add_all([
            Blacklist(type="merchant", value="QuickCash Crypto Ltd", reason="Known mule crypto off-ramp"),
            Blacklist(type="merchant", value="GiftCardz Unlimited", reason="Gift card laundering ring"),
            Blacklist(type="merchant", value="Offshore Wire Co", reason="Unlicensed money transmitter"),
            Blacklist(type="ip", value="45.155.205.233", reason="Botnet C2 node"),
            Blacklist(type="ip", value="194.26.29.102", reason="Credential stuffing source"),
        ])
        db.session.add(AuditLog(actor="system", action="SEED", target="database",
                                details="Demo data generated", created_at=NOW))
        db.session.commit()

        print(f"Seeded {User.query.count()} users, {Transaction.query.count()} transactions, "
              f"{Alert.query.count()} alerts, {FraudRule.query.count()} rules.")
        print("\nDemo credentials")
        print("  Customer: alex / alex123   (Alex Carter, Chennai)")
        print("  Admin:    admin / admin123 (Fraud analyst console)")
        print("  OTP code for step-up verification: 123456")


if __name__ == "__main__":
    main()
