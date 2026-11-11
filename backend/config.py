import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))


class Config:
    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "mysql+pymysql://root:password@localhost:3306/fraudguard"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True, "pool_recycle": 280}
    # Cloud MySQL (e.g. TiDB Cloud) requires TLS. DB_SSL=true verifies against certifi's CA bundle,
    # which works the same on Windows (local seeding) and Linux (Render).
    if os.getenv("DB_SSL", "").strip().lower() in ("1", "true", "yes"):
        import certifi
        SQLALCHEMY_ENGINE_OPTIONS["connect_args"] = {"ssl": {"ca": certifi.where()}}
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret")
    FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "*")
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    DEMO_OTP = "123456"
