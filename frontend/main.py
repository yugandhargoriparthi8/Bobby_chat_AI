import os, sqlite3, platform, subprocess, webbrowser
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai
from google.genai import types

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
DB_PATH = BASE_DIR / "bobby.db"

app = FastAPI(title="BOBBY Personal AI")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")

def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            session_id TEXT NOT NULL DEFAULT "default"
        )""")

init_db()

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = "default"

class ClearRequest(BaseModel):
    session_id: Optional[str] = "default"

@app.get("/")
def home():
    return FileResponse(BASE_DIR / "static" / "index.html")

@app.get("/api/status")
def status():
    return {"ready": bool(API_KEY), "model": MODEL, "assistant": "BOBBY"}

@app.get("/api/history")
def history(session_id: str = "default"):
    with db() as conn:
        rows = conn.execute(
            "SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY id",
            (session_id,)
        ).fetchall()
    return {"messages": [dict(r) for r in rows]}

@app.post("/api/action")
def local_action(req: ChatRequest):
    """Run a small, explicit allowlist of local actions; never execute arbitrary text."""
    command = req.message.strip().lower()
    system = platform.system().lower()
    try:
        if command == "calculator":
            if system == "windows":
                subprocess.Popen(["calc.exe"])
                return {"ok": True, "message": "Opening Calculator."}
            if system == "linux" and "ANDROID_ROOT" in os.environ:
                # Android intent: asks Android to launch its default calculator app.
                result = subprocess.run(
                    ["am", "start", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.APP_CALCULATOR"],
                    capture_output=True, text=True, timeout=8
                )
                if result.returncode == 0:
                    return {"ok": True, "message": "Opening the Android calculator, if one is available."}
                raise RuntimeError("Android could not open the calculator app.")
            return {"ok": False, "message": "Calculator launch is supported on Windows and many Android devices."}

        if command == "chatgpt":
            url = "https://chatgpt.com/"
            if system == "windows":
                webbrowser.open(url)
            elif "ANDROID_ROOT" in os.environ:
                subprocess.Popen(["termux-open-url", url])
            else:
                webbrowser.open(url)
            return {"ok": True, "message": "Opening ChatGPT in your browser."}

        if command == "minimize_windows":
            if system == "windows":
                ps = "(New-Object -ComObject Shell.Application).MinimizeAll()"
                subprocess.Popen(["powershell", "-NoProfile", "-Command", ps],
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return {"ok": True, "message": "Minimizing open windows."}
            return {"ok": False, "message": "Minimize all windows is available on Windows only. Android controls this through its Home/Recent Apps buttons."}

        raise HTTPException(400, "That local action is not available.")
    except HTTPException:
        raise
    except Exception as exc:
        print("BOBBY local action failed:", type(exc).__name__, str(exc)[:200])
        raise HTTPException(500, "Could not complete that action on this device.")


@app.post("/api/chat")
def chat(req: ChatRequest):
    message = req.message.strip()
    session_id = (req.session_id or "default")[:80]
    if not message:
        raise HTTPException(400, "Please enter a message.")
    if len(message) > 10000:
        raise HTTPException(413, "Message is too long.")
    if not API_KEY:
        raise HTTPException(503, "Gemini API key is not configured. Add GEMINI_API_KEY to your .env file.")

    with db() as conn:
        rows = conn.execute(
            "SELECT role, content FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT 20",
            (session_id,)
        ).fetchall()
    rows = list(reversed(rows))
    contents = []
    for row in rows:
        contents.append(types.Content(
            role="user" if row["role"] == "user" else "model",
            parts=[types.Part.from_text(text=row["content"])]
        ))
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=message)]))

    system_instruction = (
        "You are BOBBY, a helpful, calm, intelligent personal AI assistant. "
        "Be accurate, friendly, concise, and practical. Reply in the language the user uses, "
        "including Telugu or English. Explain technical topics step by step for beginners. "
        "Never claim to have performed actions on the user's device unless a connected tool actually did so."
    )
    try:
        client = genai.Client(api_key=API_KEY)
        response = client.models.generate_content(
            model=MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.7,
                max_output_tokens=2048
            )
        )
        answer = (response.text or "").strip()
        if not answer:
            raise RuntimeError("The AI returned an empty response.")
    except Exception as exc:
        # Do not return credentials or internal configuration to the browser.
        print("Gemini request failed:", type(exc).__name__, str(exc)[:300])
        raise HTTPException(502, "Gemini could not answer right now. Check your API key, model access, and internet connection.")

    now = datetime.now(timezone.utc).isoformat()
    with db() as conn:
        conn.execute("INSERT INTO messages(role, content, created_at, session_id) VALUES(?,?,?,?)",
                     ("user", message, now, session_id))
        conn.execute("INSERT INTO messages(role, content, created_at, session_id) VALUES(?,?,?,?)",
                     ("assistant", answer, datetime.now(timezone.utc).isoformat(), session_id))
    return {"reply": answer}

@app.post("/api/clear")
def clear(req: ClearRequest):
    session_id = (req.session_id or "default")[:80]
    with db() as conn:
        conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
    return {"cleared": True}
