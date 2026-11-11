"""Small built-in FAQ the assistant answers from (keyword matched)."""

FAQ = [
    {"topic": "fees", "keywords": ["fee", "fees", "charge", "cost", "monthly"],
     "answer": "NovaBank checking and savings accounts have no monthly fees. Domestic card "
               "purchases and transfers are free. International card purchases carry a 1.5% "
               "foreign transaction fee, and outgoing international wires cost $15."},
    {"topic": "limits", "keywords": ["limit", "limits", "maximum", "daily", "max"],
     "answer": "Each card has a daily spending limit (default $5,000) that you can change "
               "between $100 and $20,000 on the Cards page. Transfers to a payee added in the "
               "last 24 hours above $1,000 get extra verification."},
    {"topic": "fraud_protection", "keywords": ["fraud", "protect", "protection", "secure",
                                               "security", "blocked", "otp", "flag", "risk"],
     "answer": "Every transaction is checked in real time by our rule engine. Signals like an "
               "unusually large amount, rapid repeated purchases, a new device, or a purchase "
               "far from your last location add to a risk score from 0 to 100. Below 30 the "
               "payment goes through; 30 to 60 we ask for a one-time passcode; above 60 we "
               "block it and alert you. You can confirm or deny any alert from the Alerts page."},
    {"topic": "travel_notices", "keywords": ["travel", "trip", "abroad", "notice", "vacation",
                                             "overseas", "international"],
     "answer": "Going abroad? Add a travel notice in the Security Center with the country and "
               "your dates. While it is active, purchases in that country won't be flagged as "
               "a country mismatch. Make sure international payments are enabled on your card."},
    {"topic": "freeze", "keywords": ["freeze", "frozen", "lost", "stolen", "unfreeze", "lock"],
     "answer": "You can freeze or unfreeze your card instantly from the Cards page or by asking "
               "me. A frozen card declines all new purchases; transfers from your account still "
               "work. Unfreeze it at any time."},
    {"topic": "devices", "keywords": ["device", "phone", "login", "trusted", "computer"],
     "answer": "The Security Center lists every device that has used your account. Trusted "
               "devices don't trigger the new-device check. If you see one you don't recognise, "
               "untrust it and contact us."},
]


def answer(question):
    q = (question or "").lower()
    scored = sorted(FAQ, key=lambda f: -sum(1 for k in f["keywords"] if k in q))
    best = scored[0]
    if not any(k in q for k in best["keywords"]):
        return {"found": False, "topics": [f["topic"] for f in FAQ],
                "answer": "No FAQ entry matched. Available topics: fees, limits, fraud "
                          "protection, travel notices, freezing cards, devices."}
    return {"found": True, "topic": best["topic"], "answer": best["answer"]}
