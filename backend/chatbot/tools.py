"""Chatbot tools. Every tool is scoped to the logged-in user; none of them can move money."""
from collections import defaultdict
from datetime import datetime, timedelta

from extensions import db
from models import Account, Alert, Card, Transaction, audit

from . import faq

TOOL_DEFINITIONS = [
    {"name": "get_balance",
     "description": "Get the balances of the customer's accounts and the total.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "get_transactions",
     "description": "List the customer's recent transactions, optionally filtered by category "
                    "(groceries, dining, transport, shopping, subscriptions, entertainment, "
                    "utilities, travel, electronics, crypto, transfer, ...), number of days back, "
                    "and minimum amount. Returns at most 25 rows.",
     "input_schema": {"type": "object", "properties": {
         "category": {"type": "string"},
         "days": {"type": "integer", "description": "How many days back (default 30)"},
         "min_amount": {"type": "number"}}, "additionalProperties": False}},
    {"name": "spending_summary",
     "description": "Total completed spending by category over the last N days.",
     "input_schema": {"type": "object", "properties": {
         "days": {"type": "integer", "description": "Days back, e.g. 30. Use the day of month "
                                                    "for 'this month'."}},
         "required": ["days"], "additionalProperties": False}},
    {"name": "explain_alert",
     "description": "Explain why a transaction was flagged or blocked, using the fraud rules that "
                    "fired. Omit alert_id to use the most recent alert.",
     "input_schema": {"type": "object", "properties": {"alert_id": {"type": "integer"}},
                      "additionalProperties": False}},
    {"name": "freeze_card",
     "description": "Freeze one of the customer's cards. Only call this AFTER the customer has "
                    "replied YES to your confirmation question in their latest message.",
     "input_schema": {"type": "object", "properties": {"card_id": {"type": "integer"}},
                      "required": ["card_id"], "additionalProperties": False}},
    {"name": "unfreeze_card",
     "description": "Unfreeze one of the customer's cards. Only call this AFTER the customer has "
                    "replied YES to your confirmation question in their latest message.",
     "input_schema": {"type": "object", "properties": {"card_id": {"type": "integer"}},
                      "required": ["card_id"], "additionalProperties": False}},
    {"name": "list_cards",
     "description": "List the customer's cards (id, masked number, status). Use before freezing.",
     "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "bank_faq",
     "description": "Answer general NovaBank questions about fees, limits, how fraud protection "
                    "works, travel notices, freezing cards and devices.",
     "input_schema": {"type": "object", "properties": {"question": {"type": "string"}},
                      "required": ["question"], "additionalProperties": False}},
]


def _txn_row(t):
    return {"id": t.id, "date": t.created_at.strftime("%Y-%m-%d %H:%M"), "merchant": t.merchant,
            "category": t.category, "amount": float(t.amount), "city": t.city,
            "decision": t.decision, "status": t.status}


def _confirmed(last_user_message):
    words = (last_user_message or "").strip().lower()
    return words.startswith("yes") or words in ("y", "confirm", "yes please")


class ToolBox:
    def __init__(self, user, last_user_message):
        self.user = user
        self.last_user_message = last_user_message

    def run(self, name, args):
        fn = getattr(self, f"t_{name}", None)
        if not fn:
            return {"error": f"Unknown tool {name}"}
        return fn(**(args or {}))

    def t_get_balance(self):
        accts = Account.query.filter_by(user_id=self.user.id).all()
        return {"accounts": [{"type": a.type, "number": a.account_number_masked,
                              "balance": float(a.balance)} for a in accts],
                "total": round(sum(float(a.balance) for a in accts), 2), "currency": "USD"}

    def t_get_transactions(self, category=None, days=30, min_amount=None):
        since = datetime.utcnow() - timedelta(days=int(days or 30))
        q = Transaction.query.filter(Transaction.user_id == self.user.id,
                                     Transaction.created_at >= since)
        if category:
            q = q.filter(Transaction.category == category.lower())
        if min_amount is not None:
            q = q.filter(Transaction.amount >= min_amount)
        rows = q.order_by(Transaction.created_at.desc()).limit(25).all()
        return {"count": len(rows), "transactions": [_txn_row(t) for t in rows]}

    def t_spending_summary(self, days=30):
        since = datetime.utcnow() - timedelta(days=int(days or 30))
        rows = Transaction.query.filter(Transaction.user_id == self.user.id,
                                        Transaction.status == "completed",
                                        Transaction.created_at >= since).all()
        by = defaultdict(float)
        for t in rows:
            by[t.category] += float(t.amount)
        return {"days": days, "total": round(sum(by.values()), 2),
                "by_category": {k: round(v, 2) for k, v in sorted(by.items(), key=lambda x: -x[1])}}

    def t_explain_alert(self, alert_id=None):
        q = Alert.query.filter_by(user_id=self.user.id)
        alert = (q.filter_by(id=alert_id).first() if alert_id
                 else q.order_by(Alert.created_at.desc()).first())
        if not alert:
            # Fall back to the latest declined transaction without an alert (hard blocks)
            t = (Transaction.query.filter_by(user_id=self.user.id, status="declined")
                 .order_by(Transaction.created_at.desc()).first())
            if not t:
                return {"error": "No alerts or blocked transactions found."}
            return {"transaction": _txn_row(t), "risk_score": t.risk_score,
                    "block_reason": t.block_reason,
                    "rules_fired": [h.to_dict() for h in t.rule_hits]}
        t = alert.transaction
        return {"alert_id": alert.id, "severity": alert.severity, "status": alert.status,
                "transaction": _txn_row(t), "risk_score": t.risk_score,
                "block_reason": t.block_reason,
                "rules_fired": [h.to_dict() for h in t.rule_hits],
                "scoring": "Score <30 allowed, 30-60 needs a one-time passcode, >60 blocked."}

    def t_list_cards(self):
        return {"cards": [{"id": c.id, "number": c.masked_number, "network": c.network,
                           "status": c.status} for c in Card.query.filter_by(user_id=self.user.id)]}

    def _set_card(self, card_id, status):
        card = Card.query.filter_by(id=card_id, user_id=self.user.id).first()
        if not card:
            return {"error": "Card not found on this account."}
        if not _confirmed(self.last_user_message):
            return {"error": "confirmation_required",
                    "instruction": "Ask the customer to reply YES to confirm before changing "
                                   f"card {card.masked_number}."}
        card.status = status
        audit(f"chatbot:user:{self.user.id}", "CARD_UPDATED", f"card:{card.id}", f"status={status}")
        db.session.commit()
        return {"ok": True, "card": card.masked_number, "status": status}

    def t_freeze_card(self, card_id):
        return self._set_card(card_id, "frozen")

    def t_unfreeze_card(self, card_id):
        return self._set_card(card_id, "active")

    def t_bank_faq(self, question):
        return faq.answer(question)
