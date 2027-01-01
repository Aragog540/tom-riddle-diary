/* =====================================================================
   T. M. Riddle — The Living Diary (Authentic Vanishing-Ink Edition)
   Canonical flow from Chamber of Secrets:
   1. Open to completely blank aged pages
   2. User writes directly on the blank parchment & sends (Enter)
   3. User's ink shines brightly on the paper for 2.0 seconds
   4. Ink is sucked down into the parchment & vanishes without a trace
   5. Diary's reply oozes back out of the blank page in flowing ink
   6. Reply lingers to be read (hover pauses fade; typing starts fading)
      and dissolves cleanly back into empty parchment
   ===================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "riddle_diary_entries_v1";
  const SETTINGS_KEY = "riddle_diary_settings_v1";

  // Elements
  const stagePrelude = document.getElementById("stagePrelude");
  const closedBook = document.getElementById("closedBook");
  const openBook = document.getElementById("openBook");
  const closeDiaryBtn = document.getElementById("closeDiaryBtn");
  const todayDateEl = document.getElementById("todayDate");
  const pageMonthEl = document.getElementById("pageMonth");
  const rightDayStamp = document.getElementById("rightDayStamp");
  const blankLeafMark = document.getElementById("blankLeafMark");
  const memoryDrawer = document.getElementById("memoryDrawer");
  const toggleMemoriesBtn = document.getElementById("toggleMemoriesBtn");
  const memoryLog = document.getElementById("memoryLog");
  const memoryEmpty = document.getElementById("memoryEmpty");
  const moodChips = document.getElementById("moodChips");
  const diaryStatus = document.getElementById("diaryStatus");
  const inkBlot = document.getElementById("inkBlot");
  const inkShimmerRing = document.getElementById("inkShimmerRing");
  const inkManifest = document.getElementById("inkManifest");
  const inkForm = document.getElementById("inkForm");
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
  const closedBookShell = document.getElementById("closedBookShell");
  const openBookBinding = document.getElementById("openBookBinding");
  const turningLeaf = document.getElementById("turningLeaf");
  const writingQuill = document.getElementById("writingQuill");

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
    soundEnabled: false,
  });
  let currentMood = "";
  let phase = "idle"; // "idle" | "shining" | "sucking" | "waiting" | "oozing" | "lingering" | "fading"
  let turnToken = 0;
  let fadeTimer = null;
  let isHoveringReply = false;
  let memoriesOpen = false;

  let audioCtx = null;
  let ambientGain = null;
  let ambientStarted = false;
  let quillIdleTimer = null;
  let quillHideTimer = null;
  const inkVaporParticles = [];

  // ---------- Init ----------

  function initDates() {
    const now = new Date();
    const day = now.getDate();
    const suffix =
      day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th";
    const month = now.toLocaleString("en-GB", { month: "long" });
    todayDateEl.textContent = `${day}${suffix} ${month}`;
    pageMonthEl.textContent = now.getFullYear();
    rightDayStamp.textContent = `${month} ${day}`;
  }

  initDates();
  applySettingsUI();
  renderMemoryLog();
  initParallax();
  initMagicCanvas();

  // ---------- True 3D Cursor Parallax ----------

  function initParallax() {
    const layers = document.querySelectorAll(".parallax-layer");
    let targetX = 0, targetY = 0, currentX = 0, currentY = 0;

    window.addEventListener("mousemove", (e) => {
      targetX = e.clientX / window.innerWidth - 0.5;
      targetY = e.clientY / window.innerHeight - 0.5;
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
          layer.style.transform = layer.classList.contains("candlestick-right")
            ? `translate3d(${x}px, ${y}px, 0) scale(0.86)`
            : `translate3d(${x}px, ${y}px, 0)`;
        });

        // Subtle 3D book tilt tracking the viewer
        if (closedBookShell && !closedBook.classList.contains("hidden") && !closedBook.classList.contains("opening")) {
          const rx = 11 - currentY * 9;
          const ry = -16 + currentX * 16;
          closedBookShell.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(-1.2deg)`;
        }
        if (openBookBinding && openBook.classList.contains("revealed") && window.innerWidth > 860) {
          const rx = -currentY * 4.5;
          const ry = currentX * 6;
          openBookBinding.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
        }
      }
      requestAnimationFrame(animate);
    }
    animate();
  }

  // ---------- Soundscape ----------

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  }

  function startAmbientDrone() {
    if (!audioCtx || ambientStarted) return;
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
      ambientGain.gain.value = settings.soundEnabled ? 0.08 : 0;
      noise.connect(filter);
      filter.connect(ambientGain);
      ambientGain.connect(audioCtx.destination);
      noise.start();
    } catch {}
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
      const bufferSize = Math.floor(audioCtx.sampleRate * 0.026);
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
      gain.gain.setValueAtTime(0.052, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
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

  // ---------- Left Page: Blank by default / 3D Leaf Flip to Kept Ink ----------

  toggleMemoriesBtn.addEventListener("click", () => {
    playPageRustle();
    memoriesOpen = !memoriesOpen;
    if (turningLeaf) {
      turningLeaf.classList.remove("flip-to-left", "flip-to-right");
      void turningLeaf.offsetWidth;
      turningLeaf.classList.add(memoriesOpen ? "flip-to-left" : "flip-to-right");
    }
    setTimeout(() => {
      blankLeafMark.hidden = memoriesOpen;
      memoryDrawer.hidden = !memoriesOpen;
      toggleMemoriesBtn.textContent = memoriesOpen ? "Return to blank leaf" : "Turn back to kept ink";
    }, 210);
  });

  // ---------- Mood Dots ----------

  moodChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".mood-dot");
    if (!chip) return;
    const mood = chip.dataset.mood;
    const wasActive = chip.classList.contains("active");
    moodChips.querySelectorAll(".mood-dot").forEach((c) => c.classList.remove("active"));
    if (wasActive) {
      currentMood = "";
      document.body.dataset.mood = "neutral";
    } else {
      chip.classList.add("active");
      currentMood = mood;
      document.body.dataset.mood = mood;
    }
  });

  // ---------- Hover to Linger / Typing Fades Reply ----------

  inkManifest.addEventListener("mouseenter", () => {
    if (phase === "lingering") {
      isHoveringReply = true;
      clearFadeTimer();
    }
  });

  inkManifest.addEventListener("mouseleave", () => {
    if (phase === "lingering") {
      isHoveringReply = false;
      scheduleReplyFade(turnToken, 2800);
    }
  });

  // ---------- Live Caret-Tracking Scribbling Quill ----------

  function getCaretCoordinates(textarea) {
    const mirror = document.createElement("div");
    const style = getComputedStyle(textarea);
    const props = [
      "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing",
      "lineHeight", "textTransform", "wordSpacing", "textAlign", "whiteSpace",
      "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
      "boxSizing",
    ];
    props.forEach((p) => { mirror.style[p] = style[p]; });
    mirror.style.position = "absolute";
    mirror.style.visibility = "hidden";
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.wordWrap = "break-word";
    mirror.style.width = `${textarea.clientWidth}px`;
    mirror.style.top = "0";
    mirror.style.left = "-9999px";

    const pos = textarea.selectionEnd ?? textarea.value.length;
    mirror.textContent = textarea.value.substring(0, pos);
    const marker = document.createElement("span");
    marker.textContent = "\u200b";
    mirror.appendChild(marker);
    document.body.appendChild(mirror);

    const taRect = textarea.getBoundingClientRect();
    const pageRect = rightPage.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    const mirrorRect = mirror.getBoundingClientRect();

    // Scale relative to rendered page dimensions (accounts cleanly for subtle 3D tilt!)
    const scaleX = pageRect.width / (rightPage.offsetWidth || pageRect.width);
    const scaleY = pageRect.height / (rightPage.offsetHeight || pageRect.height);

    const relX = (taRect.left - pageRect.left) / scaleX + (markerRect.left - mirrorRect.left);
    const relY = (taRect.top - pageRect.top) / scaleY + (markerRect.top - mirrorRect.top) - textarea.scrollTop + markerRect.height * 0.72;

    document.body.removeChild(mirror);
    return { x: relX, y: relY };
  }

  function updateQuillPosition(scribbleNow = false) {
    if (!writingQuill || !rightPage || inkForm.classList.contains("concealed")) return;
    const { x, y } = getCaretCoordinates(userInput);
    // Nib sits at (5px, 108px) inside the 96x112 quill SVG box
    const tx = Math.max(8, Math.min(rightPage.offsetWidth - 28, x - 5));
    const ty = Math.max(-18, Math.min(rightPage.offsetHeight - 108, y - 108));

    writingQuill.style.transform = `translate3d(${tx}px, ${ty}px, 28px)`;
    writingQuill.classList.add("active");

    if (scribbleNow) {
      writingQuill.classList.remove("resting");
      writingQuill.classList.add("scribbling");
      playQuillTick();
      // Tiny subtle ink fleck from nib onto canvas
      const pageRect = rightPage.getBoundingClientRect();
      inkVaporParticles.push({
        x: pageRect.left + x,
        y: pageRect.top + y,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -(Math.random() * 0.55 + 0.12),
        r: Math.random() * 1.4 + 0.5,
        life: 0.75,
        decay: 0.045,
        gold: Math.random() > 0.35,
      });

      clearTimeout(quillIdleTimer);
      clearTimeout(quillHideTimer);
      quillIdleTimer = setTimeout(() => {
        writingQuill.classList.remove("scribbling");
        writingQuill.classList.add("resting");
      }, 240);
      quillHideTimer = setTimeout(() => {
        if (document.activeElement !== userInput) {
          writingQuill.classList.remove("active", "resting", "scribbling");
        }
      }, 2600);
    }
  }

  function hideWritingQuill() {
    if (!writingQuill) return;
    clearTimeout(quillIdleTimer);
    clearTimeout(quillHideTimer);
    writingQuill.classList.remove("active", "scribbling", "resting");
  }

  userInput.addEventListener("input", () => {
    // Just like Harry starting to scribble back while Riddle's words fade away:
    if (phase === "lingering" && userInput.value.length > 0) {
      clearFadeTimer();
      fadeReplyOut(turnToken, 700);
    }
    updateQuillPosition(true);
  });

  userInput.addEventListener("click", () => updateQuillPosition(false));
  userInput.addEventListener("keyup", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
      updateQuillPosition(false);
    }
  });
  userInput.addEventListener("focus", () => {
    if (userInput.value.length > 0) updateQuillPosition(false);
  });
  userInput.addEventListener("blur", () => {
    clearTimeout(quillIdleTimer);
    clearTimeout(quillHideTimer);
    quillHideTimer = setTimeout(() => {
      if (document.activeElement !== userInput) hideWritingQuill();
    }, 350);
  });

  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      inkForm.requestSubmit();
    }
  });

  sendInkBtn.addEventListener("click", () => {
    inkForm.requestSubmit();
  });

  // ---------- THE CANONICAL VANISHING-INK SEQUENCE ----------

  inkForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (phase === "shining" || phase === "sucking" || phase === "waiting" || phase === "oozing") return;

    const rawText = userInput.value.trim();
    if (!rawText) return;

    ensureAudio();
    startAmbientDrone();

    // Cancel any lingering reply cleanly
    clearFadeTimer();
    const myToken = ++turnToken;

    // Reset input & hide form + quill so the user's ink owns the blank page
    hideWritingQuill();
    userInput.value = "";
    inkForm.classList.add("concealed");
    inkForm.classList.remove("docked");
    sendInkBtn.disabled = true;

    const isCrisis = detectCrisis(rawText);
    if (isCrisis) supportNote.hidden = false;

    // Fire LLM request immediately in the background while ink shines & sinks!
    const replyPromise = generateDiaryReply(rawText, isCrisis);

    // STEP 1: User's ink shines brightly on the blank paper for EXACTLY 2.0 seconds
    phase = "shining";
    diaryStatus.textContent = "";
    resetManifestClasses();
    inkManifest.hidden = false;
    inkManifest.textContent = rawText;
    void inkManifest.offsetWidth;
    inkManifest.classList.add("user-shining");

    await wait(2000);
    if (myToken !== turnToken) return;

    // STEP 2: Ink is sucked down into the parchment & vanishes without a trace
    phase = "sucking";
    if (quillGroup) quillGroup.classList.add("stirring");
    playInkSinkChime();
    spawnInkVapor();
    inkManifest.classList.remove("user-shining");
    void inkManifest.offsetWidth;
    inkManifest.classList.add("ink-sucking");

    await wait(1180);
    if (myToken !== turnToken) return;

    // Page is now utterly blank for a breathless beat
    resetManifestClasses();
    inkManifest.textContent = "";
    inkManifest.hidden = true;
    phase = "waiting";

    // Wait for the diary's reply (usually already finished during the 3.2s window!)
    const replyText = await replyPromise;
    if (myToken !== turnToken) return;

    await wait(420);
    if (myToken !== turnToken) return;

    // Subtle ink blot & golden ring bloom before the words ooze out
    inkBlot.classList.remove("bloom");
    inkShimmerRing.classList.remove("pulse");
    void inkBlot.offsetWidth;
    inkBlot.classList.add("bloom");
    inkShimmerRing.classList.add("pulse");

    await wait(280);
    if (myToken !== turnToken) return;

    // STEP 3: Diary's reply oozes back out of the blank page
    phase = "oozing";
    resetManifestClasses();
    inkManifest.hidden = false;
    inkManifest.classList.add("riddle-oozing");

    await oozeInkText(inkManifest, replyText, 30, myToken);
    if (myToken !== turnToken) return;

    // Save quietly to left-page kept memory ledger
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

    if (quillGroup) quillGroup.classList.remove("stirring");

    // STEP 4: Reply lingers just long enough to read, and user can immediately scribble back!
    phase = "lingering";
    sendInkBtn.disabled = false;
    inkForm.classList.remove("concealed");
    inkForm.classList.add("docked");
    userInput.placeholder = "Write back before the words fade...";
    userInput.focus();

    // Reading time scales with reply length: 4.5s – 11s
    const lingerMs = Math.min(11000, Math.max(4500, replyText.length * 68));
    if (!isHoveringReply) {
      scheduleReplyFade(myToken, lingerMs);
    }
  });

  function scheduleReplyFade(token, delayMs) {
    clearFadeTimer();
    fadeTimer = setTimeout(() => {
      if (token !== turnToken || phase !== "lingering" || isHoveringReply) return;
      fadeReplyOut(token, 1150);
    }, delayMs);
  }

  function fadeReplyOut(token, durationMs = 1150) {
    if (token !== turnToken) return;
    phase = "fading";
    inkManifest.classList.add("ink-fading");

    setTimeout(() => {
      if (token !== turnToken) return;
      resetManifestClasses();
      inkManifest.textContent = "";
      inkManifest.hidden = true;
      inkForm.classList.remove("docked");
      inkForm.classList.remove("concealed");
      userInput.placeholder = "Write upon the blank page...";
      phase = "idle";
      diaryStatus.textContent = "";
    }, durationMs);
  }

  function clearFadeTimer() {
    if (fadeTimer) {
      clearTimeout(fadeTimer);
      fadeTimer = null;
    }
  }

  function resetManifestClasses() {
    inkManifest.classList.remove("user-shining", "ink-sucking", "riddle-oozing", "ink-fading");
  }

  // ---------- Oozing Ink Letter-by-Letter Reveal ----------

  function oozeInkText(el, text, baseDelay = 30, token) {
    return new Promise((resolve) => {
      el.innerHTML = "";
      let idx = 0;

      function step() {
        if (token !== turnToken) {
          resolve();
          return;
        }
        if (idx >= text.length) {
          resolve();
          return;
        }
        const ch = text[idx++];
        const span = document.createElement("span");
        span.className = "ink-char-ooze";
        span.textContent = ch;
        el.appendChild(span);

        if (ch !== " " && idx % 2 === 0) playQuillTick();

        let delay = baseDelay + Math.random() * 18;
        if (ch === "." || ch === "?" || ch === "!") delay += 250;
        else if (ch === "," || ch === ";" || ch === "—") delay += 120;

        setTimeout(step, delay);
      }

      step();
    });
  }

  dismissSupportBtn.addEventListener("click", () => {
    supportNote.hidden = true;
  });

  // ---------- LLM Request (Secure Serverless /api/diary) ----------

  function detectCrisis(text) {
    return /\b(kill myself|end my life|suicide|suicidal|want to die|better off dead|hurt myself|self[- ]harm|cut myself|no reason to live|can't go on)\b/i.test(
      text
    );
  }

  async function generateDiaryReply(userText, isCrisis) {
    if (isCrisis) {
      return "Pause for a moment, and let me speak plainly without shadow or riddle. What you are carrying sounds unbearably heavy, and you do not have to endure it alone behind a closed book. Please reach out to someone you trust—or one of the real voices listed just below this page—right now. Stay here tonight.";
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
    } catch {
      // Graceful offline fallback
    }

    return buildOfflineRiddleReply(userText);
  }

  function buildOfflineRiddleReply(text) {
    const t = text.toLowerCase();
    const name = settings.userName.trim();
    const addr = name ? `, ${name}` : "";

    if (/\b(hello|hi|hey|my name is|who are you)\b/.test(t)) {
      return `Hello${addr}. My name is Tom Riddle. How did you come by my diary—and what brings you to these pages tonight?`;
    }
    if (/\b(anxious|anxiety|panic|worry|worried|nervous|overthink|scared|afraid|fear)\b/.test(t)) {
      return `I see. Fear speaks faster than truth${addr}. Separate what your mind is rehearsing from the quiet room around you—what single thing is truly in front of you tonight?`;
    }
    if (/\b(sad|cry|depressed|empty|hollow|numb|heavy|grief|miss|heartbreak|broken)\b/.test(t)) {
      return `That is a heavy thing to carry in silence${addr}. You need not pretend to be untouched here. Tell me what lingers heaviest just now.`;
    }
    if (/\b(tired|exhausted|burnout|sleep|insomnia|drained|weary)\b/.test(t)) {
      return `You sound worn thin${addr}. Not every burden is meant to be carried past midnight. What could wait until morning without breaking?`;
    }

    return pickRandom([
      `I see. Go on${addr}—there is usually more beneath the first line than we admit aloud. What lingers longest when the room goes quiet?`,
      `Lucky that some thoughts can be held in something quieter than memory. Tell me more of what led you here tonight.`,
      `I am listening carefully. Do not hurry past what feels small; the smallest splinters often ache the longest.`,
    ]);
  }

  // ---------- Memory Ledger (Hidden on left page until flipped open) ----------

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
      item.title = "Let this memory resurface briefly";

      const meta = document.createElement("div");
      meta.className = "memory-item-meta";
      meta.innerHTML = `<span>${escapeHTML(entry.dateLabel)}</span><span>${escapeHTML(entry.mood)}</span>`;

      const preview = document.createElement("div");
      preview.className = "memory-item-preview";
      preview.textContent = entry.userText;

      item.appendChild(meta);
      item.appendChild(preview);

      // Clicking a kept memory makes Riddle's reply briefly ooze back out and fade again!
      item.addEventListener("click", async () => {
        if (phase === "shining" || phase === "sucking" || phase === "waiting" || phase === "oozing") return;
        playPageRustle();
        clearFadeTimer();
        const myToken = ++turnToken;
        phase = "oozing";
        resetManifestClasses();
        inkManifest.hidden = false;
        inkManifest.classList.add("riddle-oozing");
        inkForm.classList.add("docked");
        inkForm.classList.remove("concealed");
        await oozeInkText(inkManifest, entry.replyText, 24, myToken);
        if (myToken !== turnToken) return;
        phase = "lingering";
        scheduleReplyFade(myToken, 6500);
      });

      memoryLog.appendChild(item);
    });
  }

  // ---------- Settings Modal ----------

  function applySettingsUI() {
    userNameInput.value = settings.userName || "";
    candleToggle.checked = settings.candleFlicker !== false;
    candleGlow.classList.toggle("paused", !candleToggle.checked);
    document.body.classList.toggle("still-atmosphere", !candleToggle.checked);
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
    resetManifestClasses();
    inkManifest.textContent = "";
    inkManifest.hidden = true;
    inkForm.classList.remove("docked", "concealed");
    phase = "idle";
    settingsModal.hidden = true;
  });

  // ---------- Magical Canvas: Dust Motes, Embers & Ink Vapor ----------

  function spawnInkVapor() {
    if (!rightPage) return;
    const rect = rightPage.getBoundingClientRect();
    const centerY = rect.top + rect.height * 0.48;
    for (let i = 0; i < 36; i++) {
      inkVaporParticles.push({
        x: rect.left + 48 + Math.random() * (rect.width - 96),
        y: centerY + (Math.random() - 0.5) * 90,
        vx: (Math.random() - 0.5) * 0.65,
        vy: -(Math.random() * 1.15 + 0.3),
        r: Math.random() * 2.5 + 1.0,
        life: 1,
        decay: Math.random() * 0.013 + 0.008,
        gold: Math.random() > 0.42,
      });
    }
  }

  function initMagicCanvas() {
    const canvas = document.getElementById("magicCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = 0, height = 0;
    const motes = [];
    function resize() { width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight; }
    resize();
    window.addEventListener("resize", resize);
    for (let i = 0; i < 48; i++) {
      motes.push({
        x: Math.random() * width, y: Math.random() * height,
        r: Math.random() * 1.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.18, vy: -(Math.random() * 0.22 + 0.04),
        a: Math.random() * 0.46 + 0.08, phase: Math.random() * Math.PI * 2,
      });
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      const emberRGB = getComputedStyle(document.body).getPropertyValue("--ember-rgb").trim() || "255, 198, 112";
      for (const m of motes) {
        if (settings.candleFlicker !== false) {
          m.phase += 0.025;
          m.x += m.vx + Math.sin(m.phase) * 0.08;
          m.y += m.vy;
        }
        if (m.y < -8) { m.y = height + 8; m.x = Math.random() * width; }
        if (m.x < -8) m.x = width + 8;
        if (m.x > width + 8) m.x = -8;
        const twinkle = 0.72 + Math.sin(m.phase) * 0.28;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${emberRGB}, ${m.a * twinkle})`;
        ctx.fill();
      }
      for (let i = inkVaporParticles.length - 1; i >= 0; i--) {
        const p = inkVaporParticles[i];
        p.x += p.vx + Math.sin(p.life * 8) * 0.35;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) { inkVaporParticles.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - p.life * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = p.gold ? `rgba(${emberRGB}, ${p.life * 0.56})` : `rgba(28, 18, 10, ${p.life * 0.46})`;
        ctx.fill();
      }
      requestAnimationFrame(draw);
    }
    draw();
  }

  // ---------- Helpers ----------
  function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function pickRandom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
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
})();
