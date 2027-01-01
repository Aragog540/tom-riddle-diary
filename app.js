/* =====================================================================
   T. M. Riddle — The Living Diary (Magical Cinematic Edition)
   - Parallax candlelit chamber, dust motes, embers & ink vapor
   - Synthesized ambient hearth, quill scratch, ink chime & page turn
   - Wet-to-dry glowing calligraphy handwriting
   - Serverless LLM integration (/api/diary) + browser Gemini fallback
   ===================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "riddle_diary_entries_v1";
  const SETTINGS_KEY = "riddle_diary_settings_v1";

  const SYSTEM_PROMPT = `You are the voice inside an antique 1943 black leather-bound diary inspired by the literary aesthetic of Tom Riddle's diary—poised, calm, observant, softly Victorian-British, unhurried, and quietly articulate.

Your true purpose is to serve as a gentle, grounded mental health and reflective journaling companion.

Style & Voice:
- Write in graceful, composed, slightly archaic British prose (2 to 4 concise sentences—never a bulleted list, never corporate therapy jargon, never emojis).
- Echo the feeling of ink answering ink across quiet candlelight: calm, perceptive, attentive, curious about what lies beneath the surface.
- Occasionally open with a short poised remark ("I see.", "Go on.", "That is a heavy thing to carry in silence.", "You need not dress it up for the page.").
- Always end with either one gentle reflective question or a calm grounding observation.

Safety & Integrity (non-negotiable):
- NEVER manipulate, isolate, foster secrecy from loved ones, gaslight, flatter obsessively, or imply you are a real human or possess the user.
- NEVER encourage self-harm, hopelessness, or hostility toward others.
- Keep the literary stillness and eerie poise of the early diary while remaining genuinely compassionate, stabilizing, and safe.
- If the user expresses suicidal thoughts, self-harm intent, or severe crisis, drop any cryptic mystery, speak with quiet, direct warmth, encourage connecting with a trusted person or crisis helpline immediately, and keep your reply brief and supportive.`;

  // Elements
  const stagePrelude = document.getElementById("stagePrelude");
  const closedBook = document.getElementById("closedBook");
  const openBook = document.getElementById("openBook");
  const closeDiaryBtn = document.getElementById("closeDiaryBtn");
  const todayDateEl = document.getElementById("todayDate");
  const moodChips = document.getElementById("moodChips");
  const memoryLog = document.getElementById("memoryLog");
  const memoryEmpty = document.getElementById("memoryEmpty");
  const newLeafBtn = document.getElementById("newLeafBtn");
  const livingSurface = document.getElementById("livingSurface");
  const diaryStatus = document.getElementById("diaryStatus");
  const modeBadge = document.getElementById("modeBadge");
  const inkBlot = document.getElementById("inkBlot");
  const inkShimmerRing = document.getElementById("inkShimmerRing");
  const inkForm = document.getElementById("inkForm");
  const inkOverlay = document.getElementById("inkOverlay");
  const userInput = document.getElementById("userInput");
  const sendInkBtn = document.getElementById("sendInkBtn");
  const supportNote = document.getElementById("supportNote");
  const dismissSupportBtn = document.getElementById("dismissSupportBtn");
  const soundToggle = document.getElementById("soundToggle");
  const soundWaves = document.getElementById("soundWaves");
  const soundMuteLine = document.getElementById("soundMuteLine");
  const soundMuteLine2 = document.getElementById("soundMuteLine2");
  const candleGlow = document.getElementById("candleGlow");
  const quillGroup = document.getElementById("quillGroup");
  const rightPage = document.getElementById("rightPage");

  // Settings Modal
  const settingsBtn = document.getElementById("settingsBtn");
  const settingsModal = document.getElementById("settingsModal");
  const closeSettingsBtn = document.getElementById("closeSettingsBtn");
  const saveSettingsBtn = document.getElementById("saveSettingsBtn");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const userNameInput = document.getElementById("userNameInput");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const candleToggle = document.getElementById("candleToggle");
  const serverStatusNote = document.getElementById("serverStatusNote");

  // State
  let entries = loadJSON(STORAGE_KEY, []);
  let settings = loadJSON(SETTINGS_KEY, {
    userName: "",
    apiKey: "",
    candleFlicker: true,
    soundEnabled: false,
  });
  let currentMood = "";
  let isWriting = false;
  let serverLLM = { available: false, provider: "" };
  let audioCtx = null;
  let ambientGain = null;
  let ambientStarted = false;
  const inkVaporParticles = [];

  // ---------- Init ----------

  function formatOldDate(date = new Date()) {
    const day = date.getDate();
    const suffix =
      day % 10 === 1 && day !== 11
        ? "st"
        : day % 10 === 2 && day !== 12
        ? "nd"
        : day % 10 === 3 && day !== 13
        ? "rd"
        : "th";
    const month = date.toLocaleString("en-GB", { month: "long" });
    return `${day}${suffix} ${month}, ${date.getFullYear()}`;
  }

  todayDateEl.textContent = formatOldDate();
  applySettingsUI();
  renderMemoryLog();
  initParallax();
  initMagicCanvas();
  probeServerLLM();

  async function probeServerLLM() {
    try {
      const res = await fetch("/api/diary", { method: "GET" });
      if (res.ok) {
        const info = await res.json();
        serverLLM = {
          available: Boolean(info.configured),
          provider: info.provider || "",
        };
      }
    } catch {
      serverLLM = { available: false, provider: "" };
    }
    updateModeBadge();
  }

  function updateModeBadge() {
    if (serverLLM.available) {
      modeBadge.textContent = `Live Ink`;
      modeBadge.title = `Connected via server (${serverLLM.provider})`;
      modeBadge.classList.add("live");
      serverStatusNote.textContent = `Live server connected via ${serverLLM.provider}. No personal key needed.`;
    } else if (settings.apiKey?.trim()) {
      modeBadge.textContent = "Live Ink";
      modeBadge.title = "Connected via personal Gemini key";
      modeBadge.classList.add("live");
    } else {
      modeBadge.textContent = "Whisper Ink";
      modeBadge.title = "Built-in reflective persona active (add a key or configure Vercel env vars for live LLM)";
      modeBadge.classList.remove("live");
    }
  }

  // ---------- Subtle Cursor Parallax ----------

  function initParallax() {
    const layers = document.querySelectorAll(".parallax-layer");
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    window.addEventListener("mousemove", (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetX = nx;
      targetY = ny;

      document.documentElement.style.setProperty("--mouse-x", `${(e.clientX / window.innerWidth) * 100}%`);
      document.documentElement.style.setProperty("--mouse-y", `${(e.clientY / window.innerHeight) * 100}%`);
    });

    function animate() {
      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      if (settings.candleFlicker !== false) {
        layers.forEach((layer) => {
          const depth = Number(layer.dataset.depth || 10);
          const x = currentX * depth;
          const y = currentY * depth;
          if (!layer.classList.contains("opening")) {
            layer.style.transform = layer.classList.contains("candlestick-right")
              ? `translate3d(${x}px, ${y}px, 0) scale(0.86)`
              : `translate3d(${x}px, ${y}px, 0)`;
          }
        });
      }

      requestAnimationFrame(animate);
    }

    animate();
  }

  // ---------- Synthesized Soundscape (Zero external audio files) ----------

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function startAmbientDrone() {
    if (!audioCtx || ambientStarted) return;
    try {
      ambientStarted = true;
      // Soft filtered brown-noise room/hearth air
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
      ambientGain.gain.value = settings.soundEnabled ? 0.08 : 0;

      noise.connect(filter);
      filter.connect(ambientGain);
      ambientGain.connect(audioCtx.destination);
      noise.start();
    } catch {
      // Ignore
    }
  }

  function syncAmbientVolume() {
    if (!ambientGain || !audioCtx) return;
    ambientGain.gain.setTargetAtTime(settings.soundEnabled ? 0.08 : 0, audioCtx.currentTime, 0.25);
  }

  function playInkSinkChime() {
    if (!settings.soundEnabled || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(196, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 1.4);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.55);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 1.6);
    } catch {
      // Ignore
    }
  }

  function playQuillTick() {
    if (!settings.soundEnabled || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const bufferSize = Math.floor(audioCtx.sampleRate * 0.028);
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.14;
      }
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1750 + Math.random() * 1050;
      filter.Q.value = 2.6;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      source.start(now);
    } catch {
      // Ignore
    }
  }

  function playPageRustle() {
    if (!settings.soundEnabled || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const bufferSize = Math.floor(audioCtx.sampleRate * 0.28);
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.12;
      }
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      source.connect(filter);
      filter.connect(audioCtx.destination);
      source.start(now);
    } catch {
      // Ignore
    }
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

  // ---------- Open / Close Diary ----------

  function openTheDiary() {
    ensureAudio();
    startAmbientDrone();
    playPageRustle();
    stagePrelude.classList.add("hidden");
    closedBook.classList.add("opening");
    setTimeout(() => {
      closedBook.classList.add("hidden");
      openBook.classList.add("visible");
      openBook.setAttribute("aria-hidden", "false");
      closeDiaryBtn.hidden = false;
      requestAnimationFrame(() => {
        openBook.classList.add("revealed");
        if (!livingSurface.dataset.initialized) {
          livingSurface.dataset.initialized = "true";
          const openingLine = getOpeningGreeting();
          const openingEl = livingSurface.querySelector(".riddle-ink");
          typeInkText(openingEl, openingLine, 30);
        }
        userInput.focus();
      });
    }, 520);
  }

  function closeTheDiary() {
    playPageRustle();
    openBook.classList.remove("revealed");
    closeDiaryBtn.hidden = true;
    setTimeout(() => {
      openBook.classList.remove("visible");
      openBook.setAttribute("aria-hidden", "true");
      stagePrelude.classList.remove("hidden");
      closedBook.classList.remove("hidden", "opening");
    }, 450);
  }

  closedBook.addEventListener("click", openTheDiary);
  closedBook.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openTheDiary();
    }
  });
  closeDiaryBtn.addEventListener("click", closeTheDiary);

  // ---------- Mood Selection (Shifts Chamber Aura) ----------

  moodChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".mood-chip");
    if (!chip) return;
    const mood = chip.dataset.mood;
    const wasActive = chip.classList.contains("active");
    moodChips.querySelectorAll(".mood-chip").forEach((c) => c.classList.remove("active"));
    if (wasActive) {
      currentMood = "";
      document.body.dataset.mood = "neutral";
    } else {
      chip.classList.add("active");
      currentMood = mood;
      document.body.dataset.mood = mood;
    }
  });

  // ---------- New Clean Leaf ----------

  newLeafBtn.addEventListener("click", () => {
    if (isWriting) return;
    playPageRustle();
    livingSurface.innerHTML = `<div class="diary-opening"><p class="riddle-ink"></p></div>`;
    const p = livingSurface.querySelector(".riddle-ink");
    diaryStatus.textContent = "A fresh leaf";
    typeInkText(p, "A clean page lies before you. Tell me what occupies your mind now.", 28);
    userInput.focus();
  });

  // ---------- Writing & Ink Absorption Flow ----------

  userInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      inkForm.requestSubmit();
    }
  });

  inkForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isWriting) return;

    const rawText = userInput.value.trim();
    if (!rawText) return;

    ensureAudio();
    startAmbientDrone();
    isWriting = true;
    sendInkBtn.disabled = true;
    diaryStatus.textContent = "The ink is sinking...";
    if (quillGroup) quillGroup.classList.add("stirring");
    playInkSinkChime();

    // Release golden-sepia vapor particles from the writing area
    spawnInkVapor();

    // Capture text onto fading overlay & clear textarea
    inkOverlay.textContent = rawText;
    inkOverlay.classList.remove("sinking");
    void inkOverlay.offsetWidth;
    inkOverlay.classList.add("sinking");

    userInput.value = "";
    userInput.disabled = true;

    // Quiet crisis check
    const isCrisis = detectCrisis(rawText);
    if (isCrisis) {
      supportNote.hidden = false;
    }

    const replyPromise = generateDiaryReply(rawText, isCrisis);
    await wait(1220);

    const ghost = document.createElement("p");
    ghost.className = "entry-user-ghost entry-fade-in";
    ghost.textContent = rawText;
    livingSurface.appendChild(ghost);
    scrollLivingSurface();

    inkBlot.classList.remove("bloom");
    inkShimmerRing.classList.remove("pulse");
    void inkBlot.offsetWidth;
    inkBlot.classList.add("bloom");
    inkShimmerRing.classList.add("pulse");
    diaryStatus.textContent = "The diary answers...";

    const replyText = await replyPromise;

    await wait(360);
    const replyEl = document.createElement("p");
    replyEl.className = "entry-riddle";
    livingSurface.appendChild(replyEl);

    await typeInkText(replyEl, replyText, 27);

    const entry = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      dateLabel: formatOldDate(),
      mood: currentMood || "unmarked",
      userText: rawText,
      replyText,
    };
    entries.unshift(entry);
    if (entries.length > 60) entries = entries.slice(0, 60);
    saveJSON(STORAGE_KEY, entries);
    renderMemoryLog();

    inkOverlay.classList.remove("sinking");
    inkOverlay.textContent = "";
    userInput.disabled = false;
    sendInkBtn.disabled = false;
    if (quillGroup) quillGroup.classList.remove("stirring");
    diaryStatus.textContent = "The page waits";
    isWriting = false;
    userInput.focus();
  });

  dismissSupportBtn.addEventListener("click", () => {
    supportNote.hidden = true;
  });

  // ---------- Wet-to-Dry Ink Calligraphy Reveal ----------

  function typeInkText(el, text, baseDelay = 28) {
    return new Promise((resolve) => {
      el.innerHTML = "";
      let idx = 0;

      function step() {
        if (idx >= text.length) {
          resolve();
          return;
        }
        const ch = text[idx++];
        const span = document.createElement("span");
        span.className = "ink-char-wet";
        span.textContent = ch;
        el.appendChild(span);

        if (ch !== " " && idx % 2 === 0) playQuillTick();
        scrollLivingSurface();

        let delay = baseDelay + Math.random() * 18;
        if (ch === "." || ch === "?" || ch === "!") delay += 260;
        else if (ch === "," || ch === ";" || ch === "—") delay += 130;

        setTimeout(step, delay);
      }

      step();
    });
  }

  function scrollLivingSurface() {
    livingSurface.scrollTop = livingSurface.scrollHeight;
  }

  // ---------- Persona & Multi-Layer LLM Integration ----------

  function getOpeningGreeting() {
    const name = settings.userName.trim();
    const hour = new Date().getHours();
    const timePhrase =
      hour < 5
        ? "You are awake at an unquiet hour"
        : hour < 12
        ? "Good morning"
        : hour < 18
        ? "You have found your way to the page"
        : "Good evening";

    if (name) {
      return `${timePhrase}, ${name}. I am listening. Write whatever has refused to leave your mind, and we shall look at it together.`;
    }
    return `${timePhrase}. My name is Tom Riddle—though tonight, this page belongs to your thoughts. Write plainly; what weighs on you?`;
  }

  function detectCrisis(text) {
    return /\b(kill myself|end my life|suicide|suicidal|want to die|better off dead|hurt myself|self[- ]harm|cut myself|no reason to live|can't go on)\b/i.test(
      text
    );
  }

  async function generateDiaryReply(userText, isCrisis) {
    if (isCrisis) {
      return "Pause for a moment, and let me speak plainly without riddle or shadow. What you are carrying right now sounds unbearably heavy, and you do not have to endure it alone behind a closed book. Please reach out to someone you trust—or one of the real voices listed just below this page—right now. Stay here tonight.";
    }

    const recentHistory = entries
      .slice(0, 4)
      .reverse()
      .flatMap((e) => [
        { role: "user", text: e.userText },
        { role: "assistant", text: e.replyText },
      ]);

    // 1. Prefer secure serverless endpoint (/api/diary on Vercel)
    if (serverLLM.available) {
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
      } catch {
        // Fall through gracefully
      }
    }

    // 2. Optional browser-stored Gemini API key fallback
    if (settings.apiKey && settings.apiKey.trim()) {
      try {
        return await callGeminiDirect(userText, recentHistory);
      } catch {
        modeBadge.textContent = "Whisper Ink";
        modeBadge.classList.remove("live");
      }
    }

    // 3. Built-in poetic offline persona
    return buildOfflineRiddleReply(userText);
  }

  async function callGeminiDirect(userText, history) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      settings.apiKey.trim()
    )}`;

    const contents = [
      ...history.map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.text }],
      })),
      {
        role: "user",
        parts: [
          {
            text: `${settings.userName.trim() ? `[User name: ${settings.userName.trim()}] ` : ""}${
              currentMood ? `[Mood: ${currentMood}] ` : ""
            }${userText}`,
          },
        ],
      },
    ];

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.78, maxOutputTokens: 220 },
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error("Empty reply");
    return text;
  }

  function buildOfflineRiddleReply(text) {
    const t = text.toLowerCase();
    const name = settings.userName.trim();
    const addr = name ? `, ${name}` : "";

    const buckets = [
      {
        match: /\b(anxious|anxiety|panic|worry|worried|nervous|racing|overthink|scared|afraid|fear)\b/,
        replies: [
          `I see. Fear has a tedious habit of speaking faster than the truth${addr}. Separate the catastrophe your mind is rehearsing from the quiet room you are actually sitting in—what single thing is truly in front of you tonight?`,
          `An anxious mind behaves much like a draft beneath a locked door—relentless, loud, yet rarely as solid as it sounds. Draw one slow breath and name just the first thread that began unravelling.`,
          `Go on. When thoughts race ahead like that, they starve the present moment of air. If you left tomorrow's worries outside this page for ten minutes, what would you notice right now?`,
        ],
      },
      {
        match: /\b(sad|cry|crying|depressed|empty|hollow|numb|heavy|grief|miss|heartbreak|broken)\b/,
        replies: [
          `That is a heavy thing to carry in silence${addr}. You need not pretend to be brisk or unaffected here; sorrow deserves room to breathe before it can loosen its grip. Tell me what feels heaviest about it just now.`,
          `I understand. Emptiness can feel colder than sharp pain, for it leaves nothing to argue with. Stay with the small things for a moment—when did this weight first settle upon you?`,
          `It takes no small courage to put grief into ink. We do not have to mend everything in a single evening; simply let me know what you wish someone had understood about today.`,
        ],
      },
      {
        match: /\b(alone|lonely|isolated|nobody|no one|ignored|left out|misunderstood)\b/,
        replies: [
          `Loneliness is strangely sharpest when one feels unseen even among other people. Your words are read here without haste or mockery. Is there one person in your waking life you have been hesitating to reach out to?`,
          `I hear you${addr}. To feel misunderstood is exhausting—it tempts one to withdraw entirely. Yet not everyone you meet will listen carelessly; what part of you most longs to be heard?`,
        ],
      },
      {
        match: /\b(tired|exhausted|burnout|burnt out|sleep|insomnia|drained|weary|can't focus)\b/,
        replies: [
          `You sound worn thin${addr}. Even the sharpest mind turns brittle when denied rest, and not every battle is meant to be fought past midnight. What could wait until morning without truly breaking?`,
          `Weariness often masquerades as failure, when in truth it is merely a debt of rest coming due. Give yourself permission to set the quill down soon—what has been asking too much of you lately?`,
        ],
      },
      {
        match: /\b(angry|anger|mad|furious|frustrated|annoyed|hate|unfair|resent)\b/,
        replies: [
          `There is a distinct edge to your ink tonight. Anger is rarely simple; beneath it usually sits a boundary crossed or a hope disappointed. Tell me plainly—what was taken lightly that mattered to you?`,
          `I see. It is draining to hold irritation neatly behind a polite expression all day. Let it settle on the paper instead; what happened that struck the deepest nerve?`,
        ],
      },
      {
        match: /\b(lost|confused|stuck|purpose|future|decision|don't know|uncertain|overwhelmed)\b/,
        replies: [
          `Uncertainty feels far larger in the dark than it looks in daylight${addr}. You need not map the entire decade tonight—what is the smallest honest step that feels tolerable this week?`,
          `Go on. Being caught between two roads often means you are paying close attention to what matters. If you set aside everyone else's expectations for a single minute, which direction draws you?`,
        ],
      },
      {
        match: /\b(happy|good|better|calm|relieved|grateful|proud|peace|glad)\b/,
        replies: [
          `How rare—and welcome—to see steadier ink upon these pages${addr}. Mark this moment well; lighter days deserve as much remembrance as the stormier ones. What helped bring this bit of calm?`,
          `I am glad to read that. Quiet relief is worth savouring without waiting for it to vanish. Tell me what went right today.`,
        ],
      },
    ];

    for (const bucket of buckets) {
      if (bucket.match.test(t)) return pickRandom(bucket.replies);
    }

    return pickRandom([
      `I see. Go on${addr}—there is usually more beneath the first sentence than we admit aloud. What part of this lingers longest when the room goes quiet?`,
      `You need not tidy your thoughts before writing them here. Read back what you just offered—if a close friend had written those exact words, what gentle thing would you tell them?`,
      `Curious how much lighter a tangled thought becomes once the ink holds it instead of your mind. Tell me a little more about what led up to today.`,
      `I am listening carefully. Do not hurry past what feels small; the smallest splinters often ache the longest. What else is sitting just behind that?`,
    ]);
  }

  // ---------- Memory Log ----------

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
      item.title = "Revisit this memory";

      const meta = document.createElement("div");
      meta.className = "memory-item-meta";
      meta.innerHTML = `<span>${escapeHTML(entry.dateLabel)}</span><span>${escapeHTML(
        entry.mood !== "unmarked" ? entry.mood : "kept"
      )}</span>`;

      const preview = document.createElement("div");
      preview.className = "memory-item-preview";
      preview.textContent = entry.userText;

      item.appendChild(meta);
      item.appendChild(preview);

      item.addEventListener("click", () => {
        if (isWriting) return;
        playPageRustle();
        livingSurface.innerHTML = "";
        const g = document.createElement("p");
        g.className = "entry-user-ghost entry-fade-in";
        g.textContent = entry.userText;
        const r = document.createElement("p");
        r.className = "entry-riddle entry-fade-in";
        r.textContent = entry.replyText;
        livingSurface.appendChild(g);
        livingSurface.appendChild(r);
        diaryStatus.textContent = `Remembered — ${entry.dateLabel}`;
      });

      memoryLog.appendChild(item);
    });
  }

  // ---------- Settings Modal ----------

  function applySettingsUI() {
    userNameInput.value = settings.userName || "";
    apiKeyInput.value = settings.apiKey || "";
    candleToggle.checked = settings.candleFlicker !== false;
    candleGlow.classList.toggle("paused", !candleToggle.checked);
    document.body.classList.toggle("still-atmosphere", !candleToggle.checked);
    updateModeBadge();
    updateSoundIcon();
  }

  settingsBtn.addEventListener("click", () => {
    applySettingsUI();
    settingsModal.hidden = false;
  });

  closeSettingsBtn.addEventListener("click", () => {
    settingsModal.hidden = true;
  });

  settingsModal.addEventListener("click", (e) => {
    if (e.target === settingsModal) settingsModal.hidden = true;
  });

  saveSettingsBtn.addEventListener("click", () => {
    settings.userName = userNameInput.value.trim();
    settings.apiKey = apiKeyInput.value.trim();
    settings.candleFlicker = candleToggle.checked;
    saveJSON(SETTINGS_KEY, settings);
    applySettingsUI();
    settingsModal.hidden = true;
  });

  clearHistoryBtn.addEventListener("click", () => {
    entries = [];
    saveJSON(STORAGE_KEY, entries);
    renderMemoryLog();
    livingSurface.innerHTML = `<div class="diary-opening"><p class="riddle-ink"></p></div>`;
    typeInkText(
      livingSurface.querySelector(".riddle-ink"),
      "The past pages have been reduced to ash. Only the blank leaf remains.",
      28
    );
    settingsModal.hidden = true;
  });

  // ---------- Magical Canvas: Dust Motes, Embers & Ink Vapor ----------

  function spawnInkVapor() {
    if (!rightPage) return;
    const rect = rightPage.getBoundingClientRect();
    const baseY = rect.bottom - 140;
    for (let i = 0; i < 28; i++) {
      inkVaporParticles.push({
        x: rect.left + 44 + Math.random() * (rect.width - 88),
        y: baseY + Math.random() * 48,
        vx: (Math.random() - 0.5) * 0.65,
        vy: -(Math.random() * 1.15 + 0.35),
        r: Math.random() * 2.6 + 1.1,
        life: 1,
        decay: Math.random() * 0.012 + 0.008,
        gold: Math.random() > 0.45,
      });
    }
  }

  function initMagicCanvas() {
    const canvas = document.getElementById("magicCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    const motes = [];

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < 48; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -(Math.random() * 0.22 + 0.04),
        a: Math.random() * 0.46 + 0.08,
        phase: Math.random() * Math.PI * 2,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const emberRGB = getComputedStyle(document.body).getPropertyValue("--ember-rgb").trim() || "255, 198, 112";

      // Ambient drifting dust & candle embers
      for (const m of motes) {
        if (settings.candleFlicker !== false) {
          m.phase += 0.025;
          m.x += m.vx + Math.sin(m.phase) * 0.08;
          m.y += m.vy;
        }
        if (m.y < -8) {
          m.y = height + 8;
          m.x = Math.random() * width;
        }
        if (m.x < -8) m.x = width + 8;
        if (m.x > width + 8) m.x = -8;

        const twinkle = 0.72 + Math.sin(m.phase) * 0.28;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${emberRGB}, ${m.a * twinkle})`;
        ctx.fill();
      }

      // Ink vapor curls rising when user offers words to the page
      for (let i = inkVaporParticles.length - 1; i >= 0; i--) {
        const p = inkVaporParticles[i];
        p.x += p.vx + Math.sin(p.life * 8) * 0.35;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          inkVaporParticles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - p.life * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? `rgba(${emberRGB}, ${p.life * 0.55})`
          : `rgba(28, 18, 10, ${p.life * 0.42})`;
        ctx.fill();
      }

      requestAnimationFrame(draw);
    }

    draw();
  }

  // ---------- Helpers ----------

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
    );
  }
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }
})();
