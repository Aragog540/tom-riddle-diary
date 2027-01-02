/* =====================================================================
   T. M. Riddle — The Living Diary (True 3D Desk Controller)
   - Connects the real Three.js 3D desk/lantern/inkwell/quill scene
   - Exact canonical flow from Chamber of Secrets:
       1. Type → 3D striped feather quill flies from inkwell & scribbles!
       2. Enter → User's ink shines brightly on curved 3D page for 2.0s
       3. Ink gets sucked straight down into the parchment & vanishes
       4. Gemini reply oozes back out of the blank page letter-by-letter
       5. Lingers to read, then fades cleanly back into empty parchment
   ===================================================================== */

import { createDiaryScene } from "./scene3d.js";
import { EnchantedMusicBox } from "./music.js";

const STORAGE_KEY = "riddle_diary_entries_v1";
const SETTINGS_KEY = "riddle_diary_settings_v1";

// Elements
const sceneCanvas = document.getElementById("sceneCanvas");
const propTooltip = document.getElementById("propTooltip");
const loadingVeil = document.getElementById("loadingVeil");
const closedHint = document.getElementById("closedHint");
const openDiaryBtn = document.getElementById("openDiaryBtn");
const closeDiaryBtn = document.getElementById("closeDiaryBtn");
const memoriesBtn = document.getElementById("memoriesBtn");
const inkDock = document.getElementById("inkDock");
const inkForm = document.getElementById("inkForm");
const userInput = document.getElementById("userInput");
const sendInkBtn = document.getElementById("sendInkBtn");
const moodChips = document.getElementById("moodChips");
const soundToggle = document.getElementById("soundToggle");
const soundWaves = document.getElementById("soundWaves");
const soundMuteLine = document.getElementById("soundMuteLine");
const soundMuteLine2 = document.getElementById("soundMuteLine2");
const supportNote = document.getElementById("supportNote");
const dismissSupportBtn = document.getElementById("dismissSupportBtn");

// Memories Sheet
const memorySheet = document.getElementById("memorySheet");
const closeMemoriesBtn = document.getElementById("closeMemoriesBtn");
const memoryLog = document.getElementById("memoryLog");
const memoryEmpty = document.getElementById("memoryEmpty");

// Settings Modal
const settingsBtn = document.getElementById("settingsBtn");
const settingsModal = document.getElementById("settingsModal");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const userNameInput = document.getElementById("userNameInput");
const candleToggle = document.getElementById("candleToggle");

// State
let entries = loadJSON(STORAGE_KEY, []);
let settings = loadJSON(SETTINGS_KEY, {
  userName: "",
  candleFlicker: true,
  soundEnabled: true,
});
let currentMood = "";
let phase = "idle"; // "idle" | "shining" | "sucking" | "waiting" | "oozing" | "lingering" | "fading"
let turnToken = 0;
let fadeTimer = null;

// Soundscape state
let audioCtx = null;
let ambientGain = null;
let ambientStarted = false;
const musicBox = new EnchantedMusicBox();

// Initialize real Three.js 3D Desk!
const scene3D = createDiaryScene(sceneCanvas, {
  onDiaryClick: () => openTheDiary(),
  onHoverProp: (label, clientX, clientY) => {
    if (!label) {
      propTooltip.classList.remove("visible");
      return;
    }
    propTooltip.textContent = label;
    propTooltip.style.left = `${clientX}px`;
    propTooltip.style.top = `${clientY}px`;
    propTooltip.classList.add("visible");
  },
  onSoundCue: (cue) => {
    ensureAudio();
    if (cue === "snuff") playSnuffWhoosh();
    else if (cue === "relight") playMatchStrike();
    else if (cue === "knob") playBrassClick();
    else if (cue === "clink") playMetallicClink();
    else if (cue === "flip") playSandSwish();
    else if (cue === "dip") playQuillTick();
  },
});

// Hide loading veil & repaint canvas textures once web fonts finish loading
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => scene3D.refreshFonts());
}
setTimeout(() => loadingVeil.classList.add("done"), 350);

applySettingsUI();
renderMemoryLog();

// ---------- Open / Close Diary ----------

function openTheDiary() {
  ensureAudio();
  startAmbientDrone();
  playPageRustle();
  document.body.dataset.state = "open";
  closedHint.classList.add("hidden");
  closeDiaryBtn.hidden = false;
  memoriesBtn.hidden = false;
  scene3D.openDiary();

  setTimeout(() => {
    inkDock.hidden = false;
    userInput.focus();
  }, 650);
}

function closeTheDiary() {
  playPageRustle();
  document.body.dataset.state = "closed";
  inkDock.hidden = true;
  closeDiaryBtn.hidden = true;
  memoriesBtn.hidden = true;
  memorySheet.hidden = true;
  closedHint.classList.remove("hidden");
  scene3D.closeDiary();
}

openDiaryBtn.addEventListener("click", openTheDiary);
closeDiaryBtn.addEventListener("click", closeTheDiary);

// ---------- Soundscape ----------

function ensureAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx) {
    musicBox.init(audioCtx);
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  }
}

function startAmbientDrone() {
  if (!audioCtx) return;
  musicBox.setEnabled(Boolean(settings.soundEnabled));
  if (ambientStarted) return;
  try {
    ambientStarted = true;
    const len = audioCtx.sampleRate * 3;
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * white) / 1.02;
      last = data[i];
      data[i] *= 0.8;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    ambientGain = audioCtx.createGain();
    ambientGain.gain.value = settings.soundEnabled ? 0.05 : 0;
    noise.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(audioCtx.destination);
    noise.start();
  } catch {}
}

function syncAmbientVolume() {
  musicBox.setEnabled(Boolean(settings.soundEnabled));
  if (!ambientGain || !audioCtx) return;
  ambientGain.gain.setTargetAtTime(settings.soundEnabled ? 0.05 : 0, audioCtx.currentTime, 0.25);
}

function playInkSinkChime() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 1.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.35);
  } catch {}
}

function playQuillTick() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.025);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.14;
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1750 + Math.random() * 1050;
    filter.Q.value = 2.6;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    source.start(now);
  } catch {}
}

function playPageRustle() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.28);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI) * 0.12;
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    source.connect(filter);
    filter.connect(audioCtx.destination);
    source.start(now);
  } catch {}
}

function playSnuffWhoosh() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.35);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8) * 0.18;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.35);
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start(now);
  } catch {}
}

function playMatchStrike() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.16);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI) * 0.15;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.16);
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start(now);
  } catch {}
}

function playBrassClick() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {}
}

function playMetallicClink() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(1540, now + 0.25);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  } catch {}
}

function playSandSwish() {
  if (!settings.soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const bufferSize = Math.floor(audioCtx.sampleRate * 0.42);
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI) * 0.06;
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 3200;
    src.connect(filter);
    filter.connect(audioCtx.destination);
    src.start(now);
  } catch {}
}

function updateSoundIcon() {
  const on = Boolean(settings.soundEnabled);
  soundToggle.setAttribute("aria-pressed", String(on));
  soundWaves.setAttribute("opacity", on ? "1" : "0.25");
  soundMuteLine.style.display = on ? "none" : "block";
  soundMuteLine2.style.display = on ? "none" : "block";
}

soundToggle.addEventListener("click", () => {
  settings.soundEnabled = !settings.soundEnabled;
  if (settings.soundEnabled) {
    ensureAudio();
    startAmbientDrone();
  }
  syncAmbientVolume();
  saveJSON(SETTINGS_KEY, settings);
  updateSoundIcon();
});

// ---------- Mood Selection (Shifts Lantern Glow!) ----------

moodChips.addEventListener("click", (e) => {
  const chip = e.target.closest(".mood-dot");
  if (!chip) return;
  const mood = chip.dataset.mood;
  const wasActive = chip.classList.contains("active");
  moodChips.querySelectorAll(".mood-dot").forEach((c) => c.classList.remove("active"));
  if (wasActive) {
    currentMood = "";
    document.body.dataset.mood = "neutral";
    scene3D.setMood("neutral");
  } else {
    chip.classList.add("active");
    currentMood = mood;
    document.body.dataset.mood = mood;
    scene3D.setMood(mood);
  }
});

// ---------- Live Typing Directly Onto the Curved 3D Page + Flying Quill! ----------

userInput.addEventListener("input", () => {
  // Auto-grow dock input subtly
  userInput.style.height = "auto";
  userInput.style.height = `${Math.min(86, userInput.scrollHeight)}px`;

  if (phase === "oozing" || phase === "lingering" || phase === "fading") {
    turnToken++;
    clearFadeTimer();
    sendInkBtn.disabled = false;
    phase = "idle";
  }

  if (phase === "idle") {
    scene3D.setDraft(userInput.value);
  }
});

userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    inkForm.requestSubmit();
  }
});

// ---------- Canonical Vanishing-Ink Sequence on 3D Parchment ----------

inkForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (phase === "shining" || phase === "sucking" || phase === "waiting" || phase === "oozing") return;

  const rawText = userInput.value.trim();
  if (!rawText) return;

  ensureAudio();
  startAmbientDrone();
  clearFadeTimer();
  const myToken = ++turnToken;

  userInput.value = "";
  userInput.style.height = "auto";
  sendInkBtn.disabled = true;

  const isCrisis = detectCrisis(rawText);
  if (isCrisis) supportNote.hidden = false;

  // Start Gemini request in parallel while ink shines & sinks
  const replyPromise = generateDiaryReply(rawText, isCrisis);

  // STEP 1: Fresh ink shines brightly on the curved 3D page for EXACTLY 2.0 seconds
  phase = "shining";
  await animateProgress(2000, myToken, (p) => {
    scene3D.setInkPhase("shining", rawText, p);
  });
  if (myToken !== turnToken) return;

  // STEP 2: Ink is sucked down into the parchment & vanishes without a trace
  phase = "sucking";
  playInkSinkChime();
  await animateProgress(1150, myToken, (p) => {
    scene3D.setInkPhase("sucking", rawText, p);
  });
  if (myToken !== turnToken) return;

  scene3D.setInkPhase("blank", "", 1);
  phase = "waiting";

  const replyText = await replyPromise;
  if (myToken !== turnToken) return;

  await wait(420);
  if (myToken !== turnToken) return;

  // STEP 3: Diary's reply oozes back out of the blank 3D page letter-by-letter!
  phase = "oozing";
  await oozeReplyOn3DPage(replyText, myToken);
  if (myToken !== turnToken) return;

  // Save quietly to Kept Ink drawer
  const now = new Date();
  const entry = {
    id: Date.now(),
    timestamp: now.toISOString(),
    dateLabel: `${now.getDate()} ${now.toLocaleString("en-GB", { month: "short" })}`,
    mood: currentMood || "kept",
    userText: rawText,
    replyText,
  };
  entries.unshift(entry);
  if (entries.length > 60) entries = entries.slice(0, 60);
  saveJSON(STORAGE_KEY, entries);
  renderMemoryLog();

  // STEP 4: Reply lingers to be read, then fades cleanly back to empty parchment
  phase = "lingering";
  sendInkBtn.disabled = false;
  userInput.focus();

  const lingerMs = Math.min(18000, Math.max(7000, replyText.length * 85));
  fadeTimer = setTimeout(async () => {
    if (myToken !== turnToken || phase !== "lingering") return;
    phase = "fading";
    await animateProgress(1200, myToken, (p) => {
      scene3D.setInkPhase("fading", replyText, p);
    });
    if (myToken !== turnToken) return;
    scene3D.setInkPhase("blank", "", 1);
    phase = "idle";
  }, lingerMs);
});

function animateProgress(durationMs, token, onFrame) {
  return new Promise((resolve) => {
    const start = performance.now();
    function tick(now) {
      if (token !== turnToken) {
        resolve();
        return;
      }
      const p = Math.min(1, (now - start) / durationMs);
      onFrame(p);
      if (p < 1) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}

function oozeReplyOn3DPage(text, token) {
  // Smooth continuous left-to-right ink-drawing flow (no typing sound, no discrete char popping!)
  const durationMs = Math.min(8200, Math.max(2400, text.length * 46));
  return new Promise((resolve) => {
    const start = performance.now();
    function tick(now) {
      if (token !== turnToken) {
        resolve();
        return;
      }
      const raw = Math.min(1, (now - start) / durationMs);
      // Gentle sinusoidal breath curve so the hand accelerates naturally through phrases
      const eased = raw < 1 ? raw - Math.sin(raw * Math.PI * 2) * 0.012 : 1;
      scene3D.setInkPhase("riddle", text, Math.min(1, Math.max(0, eased)));
      if (raw < 1) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}

function clearFadeTimer() {
  if (fadeTimer) {
    clearTimeout(fadeTimer);
    fadeTimer = null;
  }
}

// ---------- Gemini Serverless Backend (/api/diary) ----------

function detectCrisis(text) {
  return /\b(kill myself|end my life|suicide|suicidal|want to die|better off dead|hurt myself|self[- ]harm|cut myself|no reason to live|can't go on)\b/i.test(
    text
  );
}

async function generateDiaryReply(userText, isCrisis) {
  if (isCrisis) {
    return "Pause for a moment, and let me speak plainly without shadow or riddle. What you are carrying sounds unbearably heavy, and you do not have to endure it alone behind a closed book. Please reach out to someone you trust—or one of the real voices shown on screen—right now. Stay here tonight.";
  }

  const recentHistory = entries
    .slice(0, 4)
    .reverse()
    .flatMap((e) => [
      { role: "user", text: e.userText },
      { role: "assistant", text: e.replyText },
    ]);

  try {
    const res = await fetch("/api/diary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userText,
        mood: currentMood,
        userName: settings.userName.trim(),
        history: recentHistory,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.reply) return data.reply;
    }
  } catch {}

  return "I am listening closely. Tell me more of what refuses to leave your mind tonight.";
}

// ---------- Memories Drawer ----------

memoriesBtn.addEventListener("click", () => {
  memorySheet.hidden = !memorySheet.hidden;
});
closeMemoriesBtn.addEventListener("click", () => {
  memorySheet.hidden = true;
});

function renderMemoryLog() {
  memoryLog.querySelectorAll(".memory-item").forEach((n) => n.remove());
  if (!entries.length) {
    memoryEmpty.style.display = "block";
    return;
  }
  memoryEmpty.style.display = "none";

  entries.slice(0, 20).forEach((entry) => {
    const item = document.createElement("div");
    item.className = "memory-item";
    const meta = document.createElement("div");
    meta.className = "memory-item-meta";
    meta.innerHTML = `<span>${escapeHTML(entry.dateLabel)}</span><span>${escapeHTML(entry.mood)}</span>`;
    const preview = document.createElement("div");
    preview.className = "memory-item-preview";
    preview.textContent = entry.userText;
    item.appendChild(meta);
    item.appendChild(preview);

    item.addEventListener("click", async () => {
      if (phase === "shining" || phase === "sucking" || phase === "waiting" || phase === "oozing") return;
      playPageRustle();
      clearFadeTimer();
      const myToken = ++turnToken;
      phase = "oozing";
      await oozeReplyOn3DPage(entry.replyText, myToken);
      if (myToken !== turnToken) return;
      phase = "lingering";
      fadeTimer = setTimeout(async () => {
        if (myToken !== turnToken || phase !== "lingering") return;
        phase = "fading";
        await animateProgress(1200, myToken, (p) => scene3D.setInkPhase("fading", entry.replyText, p));
        if (myToken !== turnToken) return;
        scene3D.setInkPhase("blank", "", 1);
        phase = "idle";
      }, 6500);
    });

    memoryLog.appendChild(item);
  });
}

// ---------- Crisis Note & Settings ----------

dismissSupportBtn.addEventListener("click", () => { supportNote.hidden = true; });

function applySettingsUI() {
  userNameInput.value = settings.userName || "";
  candleToggle.checked = settings.candleFlicker !== false;
  scene3D.setFlicker(candleToggle.checked);
  updateSoundIcon();
}

settingsBtn.addEventListener("click", () => {
  applySettingsUI();
  settingsModal.hidden = false;
});
closeSettingsBtn.addEventListener("click", () => { settingsModal.hidden = true; });
settingsModal.addEventListener("click", (e) => { if (e.target === settingsModal) settingsModal.hidden = true; });
saveSettingsBtn.addEventListener("click", () => {
  settings.userName = userNameInput.value.trim();
  settings.candleFlicker = candleToggle.checked;
  saveJSON(SETTINGS_KEY, settings);
  applySettingsUI();
  settingsModal.hidden = true;
});
clearHistoryBtn.addEventListener("click", () => {
  clearFadeTimer();
  turnToken++;
  entries = [];
  saveJSON(STORAGE_KEY, entries);
  renderMemoryLog();
  scene3D.setInkPhase("blank", "", 1);
  phase = "idle";
  settingsModal.hidden = true;
});

// ---------- Helpers ----------

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
  );
}
function loadJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}
