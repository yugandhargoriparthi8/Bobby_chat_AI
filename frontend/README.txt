BOBBY PERSONAL AI — ANDROID + WINDOWS STARTER
==============================================

WHAT IS INCLUDED
- App branding changed from JARVIS to BOBBY.
- Gemini-powered text chat and spoken replies.
- Voice input language selector: English (India) or Telugu (India).
- Local command: “Hey Bobby, add 25 and 30”. Supports simple two-number addition.
- Local command: “Hey Bobby, open calculator”.
- Local command: “Hey Bobby, open ChatGPT”.
- Windows-only command: “Hey Bobby, minimize all windows”.
- Termux scripts to start and stop the web server in the background.

IMPORTANT LIMITS — PLEASE READ
1. This is a browser-based web app, not a native Android APK or a full desktop agent.
2. The Termux script keeps the BACKEND SERVER running in the background. It does NOT keep the microphone listening after Chrome is minimized or closed.
3. “Hey Bobby” is recognized only while the BOBBY page is open and you have tapped the microphone. Always-on wake-word listening needs a separate native Android foreground-service app and explicit microphone permission.
4. Speech recognition is not speaker identity verification. This starter cannot prove that a voice belongs to you or reliably reject every other speaker. Do not use it as a security lock. Keep microphone permission under your control.
5. “Minimize all windows” works only on Windows. Android manages apps using its Home and Recent Apps controls; Termux cannot safely minimize every Android app.
6. Calculator launching on Android depends on the device's installed calculator and Android intent support.
7. Local actions are an allowlist; arbitrary spoken text is never executed as a terminal command.

API KEY SECURITY
- Never paste your API key into chat, HTML, JavaScript, or public repositories.
- Create a private key at https://aistudio.google.com/app/apikey
- Copy .env.example to .env and put the key after GEMINI_API_KEY=
- If a key was shared publicly, revoke it and create a new one.
- Keep .env private. Do not upload it.

ANDROID / TERMUX SETUP
1. Extract this ZIP into a folder accessible to Termux.
2. Open Termux and enter the project folder. Example if extracted under Downloads:
   termux-setup-storage
   cd ~/storage/downloads/BOBBY_Advanced
   (If your extracted folder is elsewhere, use that folder path instead.)
3. Install requirements:
   pkg update
   pkg install python termux-tools -y
   pip install -r requirements.txt
4. Create your private .env file:
   cp .env.example .env
   nano .env
   Put your own key after GEMINI_API_KEY=, then save with CTRL+X, Y, Enter.
5. Start the backend in the background:
   bash start_bobby.sh
6. Open Chrome and visit:
   http://127.0.0.1:8000
7. To stop the backend:
   bash stop_bobby.sh
8. To view server errors:
   cat bobby.log

BACKGROUND NOTE FOR ANDROID
- Android may stop background processes. Keep Termux battery usage unrestricted if you want the backend to remain available, and do not force-stop Termux.
- The Termux wake lock can help keep the CPU awake, but it does not guarantee that Android will never stop the process.
- The browser page must remain open and microphone permission must be granted for voice input. Background server != always-on microphone.

WINDOWS SETUP
1. Install Python 3.11 or newer from https://www.python.org/downloads/ and enable Add Python to PATH.
2. Extract this ZIP.
3. Open Command Prompt in the BOBBY_Advanced folder.
4. Run:
   py -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
5. Copy .env.example to .env and add your private Gemini API key.
6. Run start_bobby_windows.bat to start the server minimized and open the app.
7. Or run manually:
   uvicorn main:app --host 127.0.0.1 --port 8000
   Then open http://127.0.0.1:8000

VOICE
- Tap the microphone button first.
- Choose EN for English or తెలుగు for Telugu.
- Say “Hey Bobby, add 25 and 30”, “Hey Bobby, open calculator”, or ask a normal question.
- Voice output is controlled by the “Speak replies” checkbox.
- Chrome/device speech-recognition support and available languages vary.

SUPPORTED LOCAL COMMANDS
- “Hey Bobby, add 25 and 30”
- “Hey Bobby, 25 plus 30”
- “Hey Bobby, open calculator”
- “Hey Bobby, open ChatGPT”
- “Hey Bobby, minimize all windows” (Windows only)

For normal questions, BOBBY sends the message to Gemini and speaks the answer when Speak replies is enabled.
