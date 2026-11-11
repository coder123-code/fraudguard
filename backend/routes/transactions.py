from datetime import datetime, timedelta

from flask import Blueprint, g, jsonify, request
from sqlalchemy import or_

from auth import require_role
from extensions import db
from fraud.engine import TxnError, process_transaction, verify_otp
from models import Transaction, User

bp = Blueprint("transactions", __name__, url_prefix="/api")


def _parse_date(s, end=False):
    if not s:
        return None
    try:
        d = datetime.fromisoformat(s[:10])
        return d + timedelta(days=1) if end else d
    except ValueError:
        return None


def filter_transactions(query, args):
    search = (args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(or_(Transaction.merchant.ilike(like), Transaction.city.ilike(like),
                                 Transaction.category.ilike(like), Transaction.note.ilike(like)))
    if args.get("category"):
        query = query.filter(Transaction.category == args["category"])
    if args.get("decision"):
        query = query.filter(Transaction.decision.in_(args["decision"].split(",")))
    if args.get("type"):
        query = query.filter(Transaction.type == args["type"])
    if args.get("min_score"):
        query = query.filter(Transaction.risk_score >= int(args["min_score"]))
    start, end = _parse_date(args.get("from")), _parse_date(args.get("to"), end=True)
    if start:
        query = query.filter(Transaction.created_at >= start)
    if end:
        query = query.filter(Transaction.created_at < end)
    return query


@bp.get("/transactions")
@require_role("user")
def list_transactions():
    q = filter_transactions(Transaction.query.filter_by(user_id=g.user_id), request.args)
    limit = min(int(request.args.get("limit", 500)), 1000)
    rows = q.order_by(Transaction.created_at.desc()).limit(limit).all()
    return jsonify([t.to_dict() for t in rows])


@bp.post("/transactions")
@require_role("user")
def create_transaction():
    user = db.session.get(User, g.user_id)
    payload = request.get_json(silent=True) or {}
    try:
        return jsonify(process_transaction(user, payload, actor=g.username))
    except TxnError as e:
        db.session.rollback()
        return jsonify({"error": e.message}), e.status


@bp.post("/transactions/<int:txn_id>/verify-otp")
@require_role("user")
def verify(txn_id):
    user = db.session.get(User, g.user_id)
    otp = (request.get_json(silent=True) or {}).get("otp", "")
    try:
        return jsonify(verify_otp(user, txn_id, otp))
    except TxnError as e:
        db.session.rollback()
        return jsonify({"error": e.message}), e.status
