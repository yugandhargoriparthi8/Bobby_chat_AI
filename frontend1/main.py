import os
import requests
from flask import Flask, jsonify, request, send_from_directory
from dotenv import load_dotenv

load_dotenv()
app = Flask(__name__, static_folder="static")

API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

@app.get("/")
def home():
    return send_from_directory("static", "index.html")

@app.post("/api/chat")
def chat():
    if not API_KEY or API_KEY == "PASTE_YOUR_OWN_GEMINI_API_KEY_HERE":
        return jsonify({"error": "Gemini API key is missing. Add it to the .env file."}), 400

    body = request.get_json(silent=True) or {}
    message = str(body.get("message", "")).strip()
    if not message:
        return jsonify({"error": "Please type or speak a message."}), 400
    if len(message) > 12000:
        return jsonify({"error": "Message is too long. Please shorten it."}), 400

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    payload = {
        "system_instruction": {
            "parts": [{
                "text": "You are BOBBY, a helpful and friendly AI assistant. Reply clearly and simply. "
                        "Understand Telugu, English, and mixed Telugu-English. Reply in the language the user uses."
            }]
        },
        "contents": [{"role": "user", "parts": [{"text": message}]}],
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 1200}
    }

    try:
        response = requests.post(
            url,
            params={"key": API_KEY},
            json=payload,
            timeout=45
        )
        data = response.json()
        if not response.ok:
            message_text = data.get("error", {}).get("message", "Gemini request failed.")
            return jsonify({"error": message_text}), response.status_code

        candidates = data.get("candidates", [])
        answer = ""
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            answer = "\n".join(p.get("text", "") for p in parts if "text" in p)
        if not answer:
            answer = "I couldn't create a text reply. Please try again."
        return jsonify({"reply": answer})
    except requests.Timeout:
        return jsonify({"error": "The request timed out. Please try again."}), 504
    except requests.RequestException:
        return jsonify({"error": "Network error. Check your internet connection."}), 502
    except ValueError:
        return jsonify({"error": "The AI service returned an unreadable response."}), 502

if __name__ == "__main__":
    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "5000"))
    app.run(host=host, port=port, debug=False)
