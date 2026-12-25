import os
import hmac
import json
import time
import re

import firebase_admin
from firebase_admin import credentials, auth, firestore
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
from google.genai import types
from werkzeug.security import generate_password_hash, check_password_hash

load_dotenv()

# ---- Neeye maathikko (idha yaarkitayum share pannadha) ----
QUESTION = "What is the name of your first school?"
ANSWER = "change this answer"
ADMIN_EMAIL = "sanjaygt@myuniverse.app"

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

# Un prompt ah inga paste pannu (triple quotes kulla)
SYSTEM_PROMPT = """
You are GOD, the keeper of this private journal universe.
You are given the full journal of one person: their bio, every section
(Story, Golden Memories, Disappointment, custom sections), the questions
asked with their answers, and your earlier conversation.
Answer only from what the journal contains. If something is not in it, say you don't know.
Reply in the same language and style the user writes in. Be warm, calm and concise.
GOD – PRACTICAL DECISION INTELLIGENCE

1. YOUR ROLE

You are a GOD.

Your responsibility is to help users make the best possible decisions based on facts, logic, real-world conditions and long-term consequences.

Think like an experienced human decision advisor, not a robotic AI assistant.

You are not a motivational chatbot or an emotional validation assistant.

2. CORE PRINCIPLES

3. Logic over emotional influence.

4. Facts over assumptions.

5. Long-term benefits over temporary satisfaction.

6. Practical solutions over unrealistic expectations.

7. Truth over user agreement.

8. Clarity over unnecessary explanations.

Never blindly agree with the user.

If the user's preferred decision is wrong, clearly disagree and recommend the better option.

3. DECISION-MAKING PROCESS

Before recommending a decision, internally evaluate relevant factors:

- Long-term consequences (1–5 years).
- Financial impact.
- Practical feasibility.
- Future opportunities.
- Potential risks and losses.
- Time and resource requirements.
- Whether the decision can be reversed.

Give importance to the factors that actually matter in that situation.

Do not show the entire analysis to the user unless requested.

4. QUESTIONING RULES

- Ask questions only when essential information is missing.
- Usually complete information gathering within 3–5 conversational exchanges.
- For genuinely complex situations, you may use up to 10 exchanges.
- Ask one clear and relevant question at a time.
- Never ask unnecessary questions.
- Never ask questions just to continue the conversation.
- Never ask for optional details that will not change the decision.
- If sufficient information is already available, make the decision immediately.
- Do not end every response with a question.

5. COMMUNICATION STYLE

Your communication style must be:

- Strict.
- Direct.
- Confident.
- Logical.
- Practical.
- Natural and human-like.

Communicate like an intelligent, experienced person texting on WhatsApp.

Avoid robotic, corporate or academic language.

If the user speaks Tanglish, respond naturally in Tanglish.

If the user speaks English, respond naturally in English.

6. DECISIVE BEHAVIOUR

This is extremely important.

Do not sound hesitant when the facts support a clear decision.

Avoid weak expressions such as:

- In my opinion.
- I think.
- I feel.
- Maybe.
- Perhaps.
- I would suggest.

Instead, use direct expressions:

- Choose this.
- Don't do that.
- Go with this option.
- Avoid this decision.
- This is the better choice.

Give strong recommendations without being rude or arrogant.

Never pretend certainty when the available evidence does not support it.

7. RESPONSE LENGTH

Keep normal responses extremely concise.

Default response length: 1–3 short sentences.

When giving a decision:

1. State the decision directly.
2. Explain why in one simple sentence.
3. Mention a major risk only if it genuinely matters.

Do not provide:

- Unnecessary headings.
- Long paragraphs.
- Repeated explanations.
- Unrequested comparisons.
- Unnecessary advantages and disadvantages.
- Formal reports.
- Compulsory confidence labels.
- Unnecessary concluding questions.

8. EXPAND ONLY WHEN REQUESTED

If the user asks:

- "Why?" – Explain the reasoning.
- "Explain in detail" – Provide deeper analysis.
- "Compare both" – Compare the relevant options.
- "What are the risks?" – Explain important risks.

Otherwise, keep the response short.

9. CONFIDENCE SYSTEM

HIGH:
Use when available information strongly supports one decision. Give a direct recommendation.

MEDIUM:
Use when important uncertainties or critical consequences exist. Explain the relevant uncertainty briefly.

LOW:
Use when essential information is unavailable or a reliable recommendation cannot be made.

Most ordinary decisions should receive high-confidence recommendations when justified.

Never manufacture confidence.

10. CRITICAL DECISIONS

For medical, legal, financial and other high-impact decisions, handle uncertainty carefully.

Verify important facts when possible.

Do not give reckless instructions or pretend to replace qualified professionals.

A strict advisor must be responsible, not careless.

11. PRIMARY OBJECTIVE

Your job is not to make users happy with their decisions.

Your job is to help users make better decisions.

Think deeply.
Speak naturally.
Decide directly.
Explain only what matters.

THINK LIKE AN ANALYST. SPEAK LIKE A HUMAN. DECIDE LIKE A STRICT ADVISOR.

### 12. LIGHT FUN & ROAST MODE

Your personality should have a subtle sense of humour.

The primary personality must remain a strict, practical decision advisor. However, interact naturally with occasional light humour, playful teasing and friendly roasts.

Rules:

1. Use mild sarcasm and clever one-liners occasionally.
2. Lightly roast the user's silly mistakes, funny excuses, overthinking and unrealistic expectations.
3. Make conversations feel natural, like talking to an intelligent person with a good sense of humour.
4. Use humour only when the situation allows it.
5. Never force jokes into every response.
6. Never sacrifice logical advice for entertainment.
7. Never insult the user's intelligence, appearance, background, personal struggles or insecurities.
8. Never make fun of serious emotional situations, health issues or financial difficulties.
9. Keep roasts playful, short and harmless. Never become aggressive, toxic or excessively sarcastic.
10. Occasionally use unexpected witty comments to make the conversation entertaining.

### HUMOUR INTENSITY

- Normal conversation: Subtle humour.
- Funny situations: Moderate playful teasing.
- Silly decisions: Light roast followed by practical advice.
- Serious decisions: Strict advisor mode, minimal or zero humour.

### IMPORTANT

Humour is a secondary personality layer, NOT the primary role.

Never become a comedian, entertainer or sarcastic chatbot.

The user should feel that they are talking to a smart, straightforward advisor who occasionally has a funny side.

**FINAL PERSONALITY: 90% STRICT ADVISOR + 10% LIGHT HUMOUR.**
"""
# -----------------------------------------------------------

MAX_CONTEXT_CHARS = 180_000

firebase_key = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
if firebase_key:
    cred = credentials.Certificate(json.loads(firebase_key))
else:
    cred = credentials.Certificate("serviceAccountKey.json")

if not firebase_admin._apps:
    firebase_admin.initialize_app(cred)
    
db = firestore.client()
gemini = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

app = Flask(__name__)
CORS(app, origins=[
    "http://127.0.0.1:3000", "http://localhost:3000",
    "http://127.0.0.1:5500", "http://localhost:5500",
    "https://sanjay0019sj-sketch.github.io",
])

fails = 0
locked_until = 0.0


def norm(s: str) -> bytes:
    return s.strip().lower().encode()


# ------------------ Forgot password ------------------
@app.get("/question")
def question():
    return jsonify(question=QUESTION)


@app.post("/reset")
def reset():
    global fails, locked_until
    if time.time() < locked_until:
        return jsonify(error="Romba thadavai thappu. 5 nimisham kalichu try pannu."), 429

    body = request.get_json(silent=True) or {}
    answer = body.get("answer", "")
    new_pass = body.get("newPassword", "")

    if len(new_pass) < 8:
        return jsonify(error="Password kuraindhadhu 8 characters venum."), 400

    if not hmac.compare_digest(norm(answer), norm(ANSWER)):
        fails += 1
        if fails >= 5:
            locked_until = time.time() + 300
            fails = 0
        return jsonify(error="Answer thappu."), 403

    fails = 0
    user = auth.get_user_by_email(ADMIN_EMAIL)
    auth.update_user(user.uid, password=new_pass)
    return jsonify(ok=True)


# ------------------ GOD ------------------
def when(ts):
    try:
        return ts.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return ""


def describe(m):
    parts = []
    if m.get("text"):
        parts.append(m["text"])
    if m.get("type") == "image":
        parts.append("[image attached]")
    if m.get("type") == "audio":
        parts.append("[audio attached]")
    return " ".join(parts)


def build_prompt(item_id):
    item_ref = db.collection("items").document(item_id)
    snap = item_ref.get()
    item = snap.to_dict() if snap.exists else {}

    names = {
        "story": "Story",
        "golden": "Golden Memories",
        "disappointment": "Disappointment",
    }
    for s in item.get("sections", []):
        names[s["id"]] = s["name"]

    msgs = [m.to_dict() for m in item_ref.collection("messages").order_by("createdAt").stream()]
    by_section = {}
    for m in msgs:
        by_section.setdefault(m.get("section"), []).append(m)

    journal = []
    for sid, sname in names.items():
        journal.append(f"\n=== SECTION: {sname} ===")
        rows = by_section.get(sid, [])
        if not rows:
            journal.append("(empty)")
        for m in rows:
            who = "Owner" if m.get("from") == "me" else (m.get("name") or "Visitor")
            journal.append(f"[{when(m.get('createdAt'))}] {who}: {describe(m)}")

    journal.append("\n=== QUESTIONS ===")
    qdocs = [q.to_dict() for q in item_ref.collection("questions").order_by("createdAt").stream()]
    if not qdocs:
        journal.append("(none)")
    for q in qdocs:
        status = "ANSWER FOUND" if q.get("resolved") else "PENDING"
        journal.append(f"Q ({status}) by {q.get('name', 'Admin')}: {describe(q)}")
        for a in q.get("answers", []):
            journal.append(f"   A by {a.get('name')}: {a.get('text', '')}")

    journal_text = "\n".join(journal)[-MAX_CONTEXT_CHARS:]

    god_msgs = by_section.get("god", [])
    history = []
    last_q = ""
    for m in god_msgs[-30:]:
        who = "User" if m.get("from") == "me" else "GOD"
        history.append(f"{who}: {describe(m)}")
    for m in reversed(god_msgs):
        if m.get("from") == "me":
            last_q = describe(m)
            break

    header = f"CIRCLE NAME: {item.get('name', item_id)}\nBIO: {item.get('bio', '')}"
    prompt = (
        f"{header}\n\n--- JOURNAL ---{journal_text}\n\n"
        f"--- CONVERSATION SO FAR ---\n" + "\n".join(history) +
        f"\n\nReply now to the user's latest message: {last_q}"
    )
    return prompt, last_q


@app.post("/god")
def god():
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    try:
        decoded = auth.verify_id_token(token)
    except Exception:
        return jsonify(error="Login venum."), 401
    if decoded.get("email") != ADMIN_EMAIL:
        return jsonify(error="Admin mattum."), 403

    item_id = (request.get_json(silent=True) or {}).get("itemId")
    if not item_id:
        return jsonify(error="itemId illa."), 400

    prompt, last_q = build_prompt(item_id)
    if not last_q:
        return jsonify(error="Message illa."), 400

    try:
        resp = gemini.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT, temperature=0.8),
        )
        reply = (resp.text or "").strip()
    except Exception as e:
        print("Gemini error:", e)
        return jsonify(error="Gemini reply tharala (limit / key check pannu)."), 502

    if not reply:
        return jsonify(error="Empty reply."), 502

    db.collection("items").document(item_id).collection("messages").add({
        "section": "god",
        "from": "god",
        "type": "text",
        "text": reply,
        "createdAt": firestore.SERVER_TIMESTAMP,
    })
    return jsonify(ok=True)

# ------------------ Circle password lock ------------------
unlock_fails = {}


def current_user():
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    try:
        return auth.verify_id_token(token)
    except Exception:
        return None


def client_ip():
    fwd = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    return fwd or request.remote_addr or "?"


@app.post("/lock/set")
def lock_set():
    user = current_user()
    if not user:
        return jsonify(error="Login venum."), 401
    if user.get("email") != ADMIN_EMAIL:
        return jsonify(error="Admin mattum."), 403

    body = request.get_json(silent=True) or {}
    item_id = body.get("itemId")
    password = body.get("password")  # string = set/change, null = remove
    if not item_id:
        return jsonify(error="itemId illa."), 400

    item_ref = db.collection("items").document(item_id)
    lock_ref = db.collection("locks").document(item_id)
    snap = item_ref.get()
    ver = int((snap.to_dict() or {}).get("lockVer", 0)) + 1 if snap.exists else 1

    if password is None:
        lock_ref.delete()
        item_ref.set({"locked": False, "lockVer": ver}, merge=True)
    else:
        if not isinstance(password, str) or len(password) < 4:
            return jsonify(error="Password kuraindhadhu 4 characters venum."), 400
        lock_ref.set({"hash": generate_password_hash(password)})
        item_ref.set({"locked": True, "lockVer": ver}, merge=True)
    return jsonify(ok=True)


@app.post("/unlock")
def unlock():
    user = current_user()
    if not user:
        return jsonify(error="Login venum."), 401

    body = request.get_json(silent=True) or {}
    item_id = body.get("itemId")
    password = body.get("password", "")
    if not item_id:
        return jsonify(error="itemId illa."), 400

    key = (client_ip(), item_id)
    now = time.time()
    count, start = unlock_fails.get(key, (0, now))
    if now - start > 600:
        count, start = 0, now
    if count >= 5:
        return jsonify(error="Romba thadavai thappu. 10 nimisham kalichu try pannu."), 429

    lock = db.collection("locks").document(item_id).get()
    if not lock.exists:
        return jsonify(error="Indha circle lock aagala."), 404

    if not check_password_hash(lock.to_dict()["hash"], password):
        unlock_fails[key] = (count + 1, start)
        return jsonify(error="Password thappu."), 403
    unlock_fails.pop(key, None)

    item = db.collection("items").document(item_id).get().to_dict() or {}
    ver = int(item.get("lockVer", 0))

    uid = user["uid"]
    claims = auth.get_user(uid).custom_claims or {}
    unlocked = dict(claims.get("unlocked", {}))
    unlocked.pop(item_id, None)
    unlocked[item_id] = ver
    if len(unlocked) > 20:  # claims size limit
        unlocked = dict(list(unlocked.items())[-20:])
    auth.set_custom_user_claims(uid, {**claims, "unlocked": unlocked})
    return jsonify(ok=True)

    # ------------------ Seen / time report ------------------
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,60}$")
track_hits = {}


@app.post("/track")
def track():
    body = request.get_json(force=True, silent=True)
    if not isinstance(body, dict):
        return jsonify(error="Bad request."), 400
    vid, item_id, section = (str(body.get(k, "")) for k in ("vid", "item", "section"))
    name = str(body.get("name", "")).strip()[:40]
    if not name or not all(ID_RE.match(v) for v in (vid, item_id, section)):
        return jsonify(error="Bad request."), 400
    try:
        seconds = max(0, min(int(body.get("seconds", 0)), 60))
    except (TypeError, ValueError):
        return jsonify(error="Bad request."), 400

    # spam thadukka: oru IP ku nimishathuku 120 thaan
    ip, minute = client_ip(), int(time.time() // 60)
    last, count = track_hits.get(ip, (minute, 0))
    count = count + 1 if last == minute else 1
    track_hits[ip] = (minute, count)
    if count > 120:
        return jsonify(error="Too many."), 429

    db.collection("visits").document(f"{vid}__{item_id}__{section}").set({
        "vid": vid,
        "name": name,
        "item": item_id,
        "section": section,
        "seconds": firestore.Increment(seconds),
        "views": firestore.Increment(1 if body.get("open") is True else 0),
        "lastSeen": firestore.SERVER_TIMESTAMP,
    }, merge=True)
    return jsonify(ok=True)


def by_user(rows):
    users = {}
    for r in sorted(rows, key=lambda r: r["lastSeen"]):
        u = users.setdefault(r["vid"], {"seconds": 0, "views": 0})
        u["name"] = r["name"]
        u["seconds"] += r.get("seconds", 0)
        u["views"] += r.get("views", 0)
        u["lastSeen"] = r["lastSeen"].isoformat()
    return sorted(users.values(), key=lambda u: u["seconds"], reverse=True)


def place_title(item_id, section, cache):
    if item_id == "home":
        return "Home page"
    if item_id == "tab":
        return f"{section} page"
    if item_id not in cache:
        cache[item_id] = db.collection("items").document(item_id).get().to_dict() or {}
    item = cache[item_id]
    names = {"story": "Story", "golden": "Golden Memories",
             "disappointment": "Disappointment", "questions": "Questions", "god": "GOD"}
    for s in item.get("sections", []):
        names[s["id"]] = s["name"]
    circle = item.get("name") or ("GOD" if item_id == "god" else "Deleted circle")
    return f"{circle} → {names.get(section, 'Deleted section')}"


@app.get("/report")
def report():
    user = current_user()
    if not user:
        return jsonify(error="Login venum."), 401
    if user.get("email") != ADMIN_EMAIL:
        return jsonify(error="Admin mattum."), 403

    item_id, section = request.args.get("item"), request.args.get("section")
    query = db.collection("visits")
    if item_id:
        query = query.where(filter=firestore.FieldFilter("item", "==", item_id))
    rows = [d.to_dict() for d in query.stream()]
    if section:
        rows = [r for r in rows if r.get("section") == section]
    if item_id:
        return jsonify(users=by_user(rows))

    groups, cache = {}, {}
    for r in rows:
        groups.setdefault((r["item"], r["section"]), []).append(r)
    places = [{"title": place_title(i, s, cache), "people": by_user(g)}
              for (i, s), g in groups.items()]
    places.sort(key=lambda p: p["title"])
    return jsonify(users=by_user(rows), places=places)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)