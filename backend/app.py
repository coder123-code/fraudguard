"""NovaBank FraudGuard API server."""
import logging

from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_socketio import join_room

import auth
from config import Config
from extensions import db, socketio


def create_app(config_overrides=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    CORS(app, resources={r"/api/*": {"origins": "*"}},
         allow_headers=["Content-Type", "Authorization"])
    db.init_app(app)
    socketio.init_app(app, cors_allowed_origins="*", async_mode="threading")

    from routes import admin, alerts, cards, chat, transactions, user
    from routes import auth as auth_routes
    for mod in (auth_routes, user, transactions, cards, alerts, admin, chat):
        app.register_blueprint(mod.bp)

    @app.get("/api/health")
    def health():
        return jsonify({"ok": True, "service": "NovaBank FraudGuard"})

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": "Not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        db.session.rollback()
        return jsonify({"error": "Internal server error"}), 500

    return app


@socketio.on("connect")
def on_connect(auth_data=None):
    token = (auth_data or {}).get("token") or request.args.get("token")
    sess = auth.session_for(token)
    if not sess:
        return False  # reject unauthenticated sockets
    join_room("admins" if sess["role"] == "admin" else f"user_{sess['user_id']}")


@socketio.on("authenticate")
def on_authenticate(data):
    sess = auth.session_for((data or {}).get("token"))
    if sess:
        join_room("admins" if sess["role"] == "admin" else f"user_{sess['user_id']}")
        return {"ok": True}
    return {"ok": False}


app = create_app()

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    import os
    if os.getenv("AUTO_SEED", "").strip().lower() in ("1", "true", "yes"):
        # Free hosts (Render) wipe the disk on every restart; repopulate an empty SQLite DB.
        from sqlalchemy import inspect
        from models import User
        with app.app_context():
            if not (inspect(db.engine).has_table(User.__tablename__) and User.query.first()):
                from seed import seed_database
                seed_database()
    port = int(os.getenv("PORT", "5000"))  # Render (and similar hosts) inject PORT
    print(f"NovaBank FraudGuard API on http://localhost:{port}")
    socketio.run(app, host="0.0.0.0", port=port, debug=False, allow_unsafe_werkzeug=True)
