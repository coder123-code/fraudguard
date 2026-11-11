"""Unit tests: every rule fires on a crafted case and stays quiet on a normal case."""
import os
import sys
from datetime import date, datetime, timedelta

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fraud import rules  # noqa: E402
from fraud.geo import haversine_km  # noqa: E402

NOW = datetime(2026, 3, 10, 14, 30)
SF = (37.7749, -122.4194)
LAGOS = (6.5244, 3.3792)
USER = {"id": 1, "home_country": "US", "home_city": "San Francisco"}


def txn(**kw):
    base = {"type": "purchase", "amount": 40.0, "merchant": "Blue Fog Coffee",
            "category": "dining", "country": "US", "lat": SF[0], "lng": SF[1],
            "device_id": "dev-trusted", "ip": "1.2.3.4", "local_hour": 14}
    base.update(kw)
    return base


def ctx(**kw):
    base = {"now": NOW, "recent": [], "last_located": None, "avg_30d": 50.0,
            "history_count": 40, "known_devices": {"dev-trusted": True},
            "known_ips": {"1.2.3.4"}, "payee": None, "travel_notices": [],
            "blacklist_merchants": {"quickcash crypto ltd"}, "blacklist_ips": {"45.155.205.233"},
            "thresholds": {}}
    base.update(kw)
    return base


def recent(n, minutes_ago=0.5, amount=20.0):
    return [{"amount": amount, "created_at": NOW - timedelta(minutes=minutes_ago),
             "lat": SF[0], "lng": SF[1], "city": "San Francisco"} for _ in range(n)]


# --- geo -------------------------------------------------------------------------------

def test_haversine_known_distance():
    assert haversine_km(*SF, *LAGOS) == pytest.approx(12_450, rel=0.02)
    assert haversine_km(*SF, *SF) == 0


# --- AMOUNT_SPIKE ----------------------------------------------------------------------

def test_amount_spike_fires():
    fired, detail = rules.amount_spike(txn(amount=410), USER, ctx(avg_30d=50.0))
    assert fired and "8.2x" in detail and "$50.00" in detail


def test_amount_spike_normal():
    assert not rules.amount_spike(txn(amount=120), USER, ctx(avg_30d=50.0))[0]


def test_amount_spike_needs_history():
    assert not rules.amount_spike(txn(amount=5000), USER, ctx(history_count=0, avg_30d=None))[0]


# --- VELOCITY --------------------------------------------------------------------------

def test_velocity_fires():
    fired, detail = rules.velocity(txn(), USER, ctx(recent=recent(5, 1)))
    assert fired and "6 transactions" in detail


def test_velocity_normal():
    assert not rules.velocity(txn(), USER, ctx(recent=recent(4, 1)))[0]


def test_velocity_ignores_old():
    assert not rules.velocity(txn(), USER, ctx(recent=recent(10, 5)))[0]


# --- IMPOSSIBLE_TRAVEL -----------------------------------------------------------------

def test_impossible_travel_fires():
    last = {"lat": SF[0], "lng": SF[1], "city": "San Francisco",
            "created_at": NOW - timedelta(minutes=12)}
    fired, detail = rules.impossible_travel(txn(lat=LAGOS[0], lng=LAGOS[1], country="NG"),
                                            USER, ctx(last_located=last))
    assert fired and "km from your last transaction" in detail and "12 minutes ago" in detail


def test_impossible_travel_normal_nearby():
    last = {"lat": 37.80, "lng": -122.27, "city": "Oakland",
            "created_at": NOW - timedelta(minutes=12)}
    assert not rules.impossible_travel(txn(), USER, ctx(last_located=last))[0]


def test_impossible_travel_normal_long_gap():
    last = {"lat": SF[0], "lng": SF[1], "city": "San Francisco",
            "created_at": NOW - timedelta(hours=14)}
    assert not rules.impossible_travel(txn(lat=LAGOS[0], lng=LAGOS[1]), USER,
                                       ctx(last_located=last))[0]


# --- CARD_TESTING ----------------------------------------------------------------------

def test_card_testing_fires():
    fired, detail = rules.card_testing(txn(amount=0.99), USER,
                                       ctx(recent=recent(2, 3, amount=1.25)))
    assert fired and "3 transactions under $2.00" in detail


def test_card_testing_normal():
    assert not rules.card_testing(txn(amount=0.99), USER, ctx(recent=recent(1, 3, amount=1.0)))[0]
    assert not rules.card_testing(txn(amount=25), USER, ctx(recent=recent(5, 3, amount=1.0)))[0]


# --- NEW_DEVICE ------------------------------------------------------------------------

def test_new_device_fires_unknown_device():
    fired, detail = rules.new_device(txn(device_id="atk-1"), USER, ctx())
    assert fired and "atk-1" in detail


def test_new_device_fires_unknown_ip():
    assert rules.new_device(txn(ip="9.9.9.9"), USER, ctx())[0]


def test_new_device_fires_untrusted():
    assert rules.new_device(txn(device_id="dev-x"), USER,
                            ctx(known_devices={"dev-x": False}))[0]


def test_new_device_normal():
    assert not rules.new_device(txn(), USER, ctx())[0]


# --- ODD_HOURS -------------------------------------------------------------------------

def test_odd_hours_fires():
    fired, detail = rules.odd_hours(txn(local_hour=3, local_minute=14), USER, ctx())
    assert fired and "03:14" in detail


def test_odd_hours_normal():
    assert not rules.odd_hours(txn(local_hour=14), USER, ctx())[0]
    assert not rules.odd_hours(txn(local_hour=5), USER, ctx())[0]


# --- HIGH_RISK_MERCHANT ----------------------------------------------------------------

@pytest.mark.parametrize("cat", ["crypto", "gambling", "gift_cards", "wire_service"])
def test_high_risk_merchant_fires(cat):
    assert rules.high_risk_merchant(txn(category=cat), USER, ctx())[0]


def test_high_risk_merchant_normal():
    assert not rules.high_risk_merchant(txn(category="groceries"), USER, ctx())[0]


# --- NEW_PAYEE_LARGE -------------------------------------------------------------------

def test_new_payee_large_fires():
    payee = {"name": "Riley", "created_at": NOW - timedelta(hours=3)}
    fired, detail = rules.new_payee_large(txn(type="transfer", amount=2500), USER,
                                          ctx(payee=payee))
    assert fired and "Riley" in detail


def test_new_payee_large_normal():
    old = {"name": "Landlord", "created_at": NOW - timedelta(days=300)}
    new = {"name": "Riley", "created_at": NOW - timedelta(hours=3)}
    assert not rules.new_payee_large(txn(type="transfer", amount=2500), USER, ctx(payee=old))[0]
    assert not rules.new_payee_large(txn(type="transfer", amount=200), USER, ctx(payee=new))[0]


# --- COUNTRY_MISMATCH ------------------------------------------------------------------

def test_country_mismatch_fires():
    fired, detail = rules.country_mismatch(txn(country="NG"), USER, ctx())
    assert fired and "NG" in detail


def test_country_mismatch_normal_home():
    assert not rules.country_mismatch(txn(country="US"), USER, ctx())[0]


def test_country_mismatch_travel_notice():
    notice = {"country": "JP", "start_date": date(2026, 3, 1), "end_date": date(2026, 3, 20)}
    assert not rules.country_mismatch(txn(country="JP"), USER, ctx(travel_notices=[notice]))[0]
    expired = {"country": "JP", "start_date": date(2026, 1, 1), "end_date": date(2026, 1, 9)}
    assert rules.country_mismatch(txn(country="JP"), USER, ctx(travel_notices=[expired]))[0]


# --- BLACKLIST -------------------------------------------------------------------------

def test_blacklist_fires_merchant():
    assert rules.blacklist(txn(merchant="QuickCash Crypto Ltd"), USER, ctx())[0]


def test_blacklist_fires_ip():
    assert rules.blacklist(txn(ip="45.155.205.233"), USER, ctx())[0]


def test_blacklist_normal():
    assert not rules.blacklist(txn(), USER, ctx())[0]


# --- thresholds from DB override defaults ----------------------------------------------

def test_threshold_override():
    c = ctx(thresholds={"AMOUNT_SPIKE": {"multiplier": 10}})
    assert not rules.amount_spike(txn(amount=410), USER, c)[0]


# --- scoring & decisions ---------------------------------------------------------------

ALL_ON = {code: {"weight": w, "enabled": True} for code, _, _, w in rules.RULE_META}


@pytest.mark.parametrize("score,decision", [
    (0, "ALLOW"), (29, "ALLOW"), (30, "OTP_REQUIRED"), (45, "OTP_REQUIRED"),
    (60, "OTP_REQUIRED"), (61, "BLOCKED"), (100, "BLOCKED")])
def test_decide_thresholds(score, decision):
    assert rules.decide(score) == decision


@pytest.mark.parametrize("score,sev", [(30, "medium"), (60, "medium"), (61, "high"),
                                       (85, "high"), (86, "critical")])
def test_severity(score, sev):
    assert rules.severity_for(score) == sev


def test_normal_transaction_scores_zero():
    score, hits = rules.evaluate_rules(txn(), USER, ctx(), ALL_ON)
    assert score == 0 and hits == []


def test_score_is_sum_and_capped():
    t = txn(merchant="QuickCash Crypto Ltd", category="crypto", device_id="atk")
    score, hits = rules.evaluate_rules(t, USER, ctx(), ALL_ON)
    assert score == 100
    assert {h["rule_code"] for h in hits} == {"BLACKLIST", "HIGH_RISK_MERCHANT", "NEW_DEVICE"}


def test_disabled_rule_is_skipped():
    cfg = dict(ALL_ON, HIGH_RISK_MERCHANT={"weight": 20, "enabled": False})
    score, _ = rules.evaluate_rules(txn(category="crypto"), USER, ctx(), cfg)
    assert score == 0


def test_weight_from_config_is_used():
    cfg = dict(ALL_ON, HIGH_RISK_MERCHANT={"weight": 45, "enabled": True})
    score, _ = rules.evaluate_rules(txn(category="crypto"), USER, ctx(), cfg)
    assert score == 45 and rules.decide(score) == "OTP_REQUIRED"
