"""NovaBank assistant: Google Gemini with user-scoped tools (manual function-calling loop)."""
import json
import logging
from datetime import date

from flask import current_app

from extensions import db
from models import ChatMessage

from .tools import TOOL_DEFINITIONS, ToolBox

log = logging.getLogger(__name__)

NOT_CONFIGURED = ("The NovaBank assistant isn't configured yet. Add a GEMINI_API_KEY to "
                  "backend/.env and restart the server to enable it.")
MAX_TOOL_ROUNDS = 6
HISTORY_TURNS = 16

SYSTEM_PROMPT = """You are Nova, the in-app assistant for NovaBank, a fictional demo bank.
You are talking to {name}, a signed-in customer (home: {city}). Today is {today}.

What you can do, using your tools: check balances, look up and summarise the customer's own
transactions and spending, explain in plain English why a transaction was flagged or blocked
(using the fraud rules that fired and their details), freeze or unfreeze the customer's card,
and answer general NovaBank questions via bank_faq.

Rules you always follow:
- You can never move money, create transfers, add payees, or change limits. If asked, say you
  can't do that and point the customer to the Transfer or Cards page.
- Freezing or unfreezing a card needs explicit confirmation. First call list_cards if you need
  the card id, then ask: "Reply YES to confirm" (name the masked card number). Only call
  freeze_card / unfreeze_card after the customer's latest message is YES.
- You only ever see this customer's data. Never speculate about other customers.
- Stay on banking topics for this customer. Politely decline anything else (coding, trivia,
  essays, etc.) in one sentence and offer what you can help with.
- Use amounts in USD with two decimals. Keep answers short and friendly; use short bullet
  lists for rule explanations. Don't invent numbers - use tool results."""


def _client():
    key = current_app.config.get("GEMINI_API_KEY")
    if not key:
        return None
    try:
        from google import genai
    except ImportError:
        return None
    return genai.Client(api_key=key)


def _history(user_id):
    rows = (ChatMessage.query.filter_by(user_id=user_id)
            .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
            .limit(HISTORY_TURNS).all())[::-1]
    msgs = []
    for r in rows:
        if msgs and msgs[-1]["role"] == r.role:
            msgs[-1]["content"] += "\n\n" + r.content
        else:
            msgs.append({"role": r.role, "content": r.content})
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    return msgs


def _save(user_id, role, content):
    db.session.add(ChatMessage(user_id=user_id, role=role, content=content))
    db.session.commit()


def _tools(types):
    return [types.Tool(function_declarations=[
        types.FunctionDeclaration(name=t["name"], description=t["description"],
                                  parameters_json_schema=t["input_schema"])
        for t in TOOL_DEFINITIONS
    ])]


def chat(user, text):
    text = (text or "").strip()[:2000]
    if not text:
        return {"reply": "Ask me about your balance, spending, alerts or cards.", "configured": True}

    client = _client()
    if client is None:
        return {"reply": NOT_CONFIGURED, "configured": False}

    from google.genai import errors, types

    history = _history(user.id)
    if history and history[-1]["role"] == "user":  # previous turn got no reply; merge
        history[-1]["content"] += "\n\n" + text
    else:
        history.append({"role": "user", "content": text})
    _save(user.id, "user", text)

    contents = [types.Content(role="model" if m["role"] == "assistant" else "user",
                              parts=[types.Part(text=m["content"])]) for m in history]
    config = types.GenerateContentConfig(
        system_instruction=SYSTEM_PROMPT.format(name=user.name, city=user.home_city,
                                                today=date.today().isoformat()),
        tools=_tools(types),
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        temperature=0.3,
    )
    toolbox = ToolBox(user, text)
    model = current_app.config.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
    tools_used = []
    reply = ""
    try:
        for _ in range(MAX_TOOL_ROUNDS):
            response = client.models.generate_content(model=model, contents=contents, config=config)
            calls = response.function_calls or []
            if not calls:
                reply = (response.text or "").strip()
                if not reply and response.prompt_feedback and response.prompt_feedback.block_reason:
                    reply = "Sorry, I can't help with that. I can help with your balance, spending, alerts or cards."
                break
            contents.append(response.candidates[0].content)
            parts = []
            for call in calls:
                tools_used.append(call.name)
                try:
                    out = toolbox.run(call.name, dict(call.args or {}))
                except Exception as e:  # tool failure goes back to the model, not the user
                    log.exception("tool %s failed", call.name)
                    db.session.rollback()
                    out = {"error": f"Tool error: {e}"}
                parts.append(types.Part.from_function_response(
                    name=call.name, response={"result": json.loads(json.dumps(out, default=str))}))
            contents.append(types.Content(role="user", parts=parts))
        else:
            reply = "Sorry, that took too many steps. Could you rephrase your question?"
    except errors.ClientError as e:
        log.warning("Gemini client error %s: %s", e.code, e.message)
        if e.code in (400, 401, 403) and "key" in str(e.message).lower():
            return {"reply": "The assistant's Gemini API key was rejected. Check GEMINI_API_KEY in backend/.env.",
                    "configured": False}
        if e.code == 429:
            reply = "I'm getting a lot of requests right now. Please try again in a moment."
        elif e.code == 404:
            reply = f"The Gemini model '{model}' isn't available for this key. Set GEMINI_MODEL in backend/.env."
        else:
            reply = "The assistant hit an error talking to the AI service. Please try again."
    except errors.ServerError as e:
        log.warning("Gemini server error %s: %s", e.code, e.message)
        reply = "The AI service is having trouble right now. Please try again shortly."
    except Exception:
        log.exception("Gemini request failed")
        reply = "I couldn't reach the AI service. Check the server's internet connection."

    reply = reply or "I'm not sure how to help with that. Try asking about your balance, spending, alerts or cards."
    _save(user.id, "assistant", reply)
    return {"reply": reply, "configured": True, "tools_used": tools_used}
