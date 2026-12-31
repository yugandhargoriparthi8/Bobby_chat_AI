const $ = (id) => document.getElementById(id);
const input = $("messageInput"), messages = $("messages"), welcome = $("welcome");
const sessionId = "bobby-" + (localStorage.getItem("bobbySession") || crypto.randomUUID());
localStorage.setItem("bobbySession", sessionId.replace("bobby-",""));
let busy = false, recognition = null;

function addMessage(role, text) {
  welcome.style.display = "none";
  const wrap = document.createElement("div");
  wrap.className = "message " + (role === "user" ? "user" : "assistant");
  const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = role === "user" ? "YOU" : "B";
  const content = document.createElement("div");
  const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = text;
  content.appendChild(bubble);
  if (role === "assistant") {
    const tools = document.createElement("div"); tools.className = "message-tools";
    const speak = document.createElement("button"); speak.className = "tiny-btn"; speak.textContent = "🔊 Speak";
    speak.onclick = () => speakText(text);
    const copy = document.createElement("button"); copy.className = "tiny-btn"; copy.textContent = "Copy";
    copy.onclick = async () => { try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.textContent = "Copy unavailable"; } };
    tools.append(speak, copy); content.appendChild(tools);
  }
  wrap.append(avatar, content); messages.appendChild(wrap);
  if ($("scrollToggle").checked) wrap.scrollIntoView({behavior:"smooth", block:"end"});
  return wrap;
}
function speakText(text) {
  if (!("speechSynthesis" in window)) { alert("Speech output is not supported in this browser."); return; }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = /[\u0C00-\u0C7F]/.test(text) ? "te-IN" : "en-IN";
  utterance.rate = 1; speechSynthesis.speak(utterance);
}
async function runLocalCommand(text) {
  const cleaned = text.trim().replace(/^hey\s+bobby[\s,.:!-]*/i, "").trim();
  const lower = cleaned.toLowerCase();

  // Two-number addition is calculated locally; no API call is needed.
  let match = lower.match(/^(?:please\s+)?(?:add|sum)\s+(-?\d+(?:\.\d+)?)\s+(?:and|to|plus|\+)\s+(-?\d+(?:\.\d+)?)\s*\??$/i);
  if (!match) match = lower.match(/^(?:what\s+is\s+)?(-?\d+(?:\.\d+)?)\s*(?:\+|plus)\s*(-?\d+(?:\.\d+)?)\s*\??$/i);
  if (match) {
    const total = Number(match[1]) + Number(match[2]);
    return `The answer is ${total}.`;
  }

  if (/^(?:open\s+)?(?:the\s+)?calculator\s*$/i.test(lower)) {
    const r = await fetch("/api/action", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({message:"calculator"})});
    const d = await r.json(); if (!r.ok) throw new Error(d.detail || "Could not open Calculator.");
    return d.message;
  }
  if (/^(?:open\s+)?(?:chat\s*gpt|chatgpt)\s*$/i.test(lower)) {
    const r = await fetch("/api/action", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({message:"chatgpt"})});
    const d = await r.json(); if (!r.ok) throw new Error(d.detail || "Could not open ChatGPT.");
    return d.message;
  }
  if (/^(?:minimize\s+(?:all\s+)?(?:apps|windows)|show\s+desktop)\s*$/i.test(lower)) {
    const r = await fetch("/api/action", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({message:"minimize_windows"})});
    const d = await r.json(); if (!r.ok) throw new Error(d.detail || "Could not minimize windows.");
    return d.message;
  }
  return null;
}

async function sendMessage(text) {
  text = text.trim(); if (!text || busy) return;
  busy = true; $("sendBtn").disabled = true;
  addMessage("user", text); input.value = ""; resizeInput();
  const typing = document.createElement("div"); typing.className = "typing"; typing.textContent = "BOBBY is thinking…"; messages.appendChild(typing);
  try {
    const localReply = await runLocalCommand(text);
    if (localReply !== null) {
      typing.remove(); addMessage("assistant", localReply);
      if ($("speakToggle").checked) speakText(localReply);
      return;
    }
    const response = await fetch("/api/chat", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({message:text, session_id:sessionId})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Request failed.");
    typing.remove(); addMessage("assistant", data.reply);
    if ($("speakToggle").checked) speakText(data.reply);
  } catch (err) {
    typing.remove(); addMessage("assistant", "⚠ " + err.message);
  } finally { busy = false; $("sendBtn").disabled = false; input.focus(); }
}
function resizeInput(){input.style.height="auto";input.style.height=Math.min(input.scrollHeight,150)+"px";}
$("chatForm").addEventListener("submit", e => {e.preventDefault();sendMessage(input.value);});
input.addEventListener("input",resizeInput);
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("chatForm").requestSubmit();}});
document.querySelectorAll(".suggestion").forEach(b=>b.addEventListener("click",()=>sendMessage(b.dataset.prompt)));
$("newChat").onclick=async()=>{await clearCurrent();messages.innerHTML="";welcome.style.display="block";};
async function clearCurrent(){
  try {await fetch("/api/clear",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({session_id:sessionId})});} catch {}
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
$("clearChat").onclick=async()=>{await clearCurrent();messages.innerHTML="";welcome.style.display="block";};
$("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
$("micBtn").onclick=()=>{
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {alert("Voice recognition is not available in this browser. Try Chrome and check microphone permission.");return;}
  if (recognition) {recognition.stop();return;}
  recognition = new SpeechRecognition(); recognition.lang=$("voiceLanguage").value; recognition.interimResults=true; recognition.continuous=false;
  $("micBtn").classList.add("active"); $("listening").hidden=false;
  recognition.onresult=e=>{let transcript="";for(let i=e.resultIndex;i<e.results.length;i++)transcript+=e.results[i][0].transcript;input.value=transcript;resizeInput();if(e.results[e.results.length-1].isFinal)sendMessage(transcript);};
  recognition.onerror=e=>{console.warn(e.error);if(e.error==="not-allowed")alert("Please allow microphone permission in Android/Chrome settings.");};
  recognition.onend=()=>{$("micBtn").classList.remove("active");$("listening").hidden=true;recognition=null;};
  recognition.start();
};
async function loadHistory(){
  try{
    const r=await fetch("/api/history?session_id="+encodeURIComponent(sessionId));const d=await r.json();
    if(d.messages?.length){welcome.style.display="none";d.messages.forEach(m=>{if(m.role==="user"||m.role==="assistant")addMessage(m.role,m.content);});}
  }catch{}
}
async function status(){
  try{const r=await fetch("/api/status");const d=await r.json();$("statusText").textContent=d.ready?"Online":"No API key";$("statusText").style.color=d.ready?"#50d9a7":"#ff9a75";$("modelLabel").textContent=d.ready?"AI SYSTEM · "+d.model.toUpperCase():"AI SYSTEM · API KEY REQUIRED";}
  catch{$("statusText").textContent="Offline";}
}
function clock(){ $("clock").textContent=new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}); }
status();loadHistory();clock();setInterval(clock,30000);
