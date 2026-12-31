const form = document.getElementById("form");
const input = document.getElementById("message");
const chat = document.getElementById("chat");
const send = document.getElementById("send");
const mic = document.getElementById("mic");
const language = document.getElementById("language");
const speakToggle = document.getElementById("speak");

function addBubble(text, who) {
  const el = document.createElement("div");
  el.className = `bubble ${who}`;
  el.textContent = text;
  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
  return el;
}

function speak(text) {
  if (!speakToggle.checked || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language.value;
  window.speechSynthesis.speak(utterance);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message) return;
  addBubble(message, "user");
  input.value = "";
  send.disabled = true;
  const waiting = addBubble("BOBBY is thinking...", "bot");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({message})
    });
    const data = await response.json();
    waiting.textContent = response.ok ? data.reply : (data.error || "Something went wrong.");
    if (response.ok) speak(data.reply);
  } catch {
    waiting.textContent = "Cannot connect to BOBBY. Check that the Termux server is running.";
  } finally {
    send.disabled = false;
    input.focus();
  }
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  mic.addEventListener("click", () => {
    const recognition = new SpeechRecognition();
    recognition.lang = language.value;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    mic.disabled = true;
    mic.textContent = "Listening...";
    recognition.onresult = (event) => {
      input.value = event.results[0][0].transcript;
      form.requestSubmit();
    };
    recognition.onerror = (event) => addBubble(`Voice input issue: ${event.error}`, "bot");
    recognition.onend = () => {
      mic.disabled = false;
      mic.textContent = "🎙 Voice";
    };
    recognition.start();
  });
} else {
  mic.disabled = true;
  mic.textContent = "Voice unavailable";
}
