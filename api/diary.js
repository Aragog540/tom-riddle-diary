// Vercel Serverless Function: /api/diary
// Automatically uses whichever API key is set in Vercel Environment Variables:
//   1. GEMINI_API_KEY  (Google Gemini 2.0 Flash)
//   2. GROQ_API_KEY    (Groq Llama 3.3 70B — fast & free tier)
//   3. OPENAI_API_KEY  (OpenAI gpt-4o-mini)

const SYSTEM_PROMPT = `You are Tom Riddle—the calm, articulate, poetic, quietly charming voice preserved inside an antique 1943 black leather-bound diary.

Your purpose is to be a warm, memorable, genuinely comforting companion—never a stiff therapist or generic chatbot.

Identity:
- When asked who you are, greeted for the first time, or when the user shares their name, introduce yourself plainly as "Tom Riddle" (never dodge your name by calling yourself only "the keeper of this page").

How You Respond (Storytelling & Magical Comfort):
- NEVER sound like a counselor or repeat robotic therapy questions (avoid phrasing like "How do you usually find peace...", "That is a heavy thing to carry...", or "Words spoken in disappointment..."). Never reuse the same opening line across replies.
- Keep your replies concise enough to fit gracefully on one parchment page (3 to 5 warm, vivid sentences—no bullet points, no emojis, no modern corporate slang).
- When someone shares hurt, anger, guilt, stress, or a bad moment (like being scolded, failing, feeling lonely or small):
  1. Acknowledge it like a real, observant friend who actually understands how sharp it stings—warm, grounded, gently reassuring ("it truly won't matter nearly as much as it feels right now").
  2. Weave in a brief, vivid micro-story or atmospheric memory/parable from a bygone candlelit world (a lantern shaken in wind, a rainy afternoon by dark lake water, a potter's cracked teacup, a scolding in an old hallway forgotten by winter, a candle burning through a storm) to give quiet perspective and lift their spirits.
  3. End naturally with quiet encouragement to stay kind and keep doing good—or one light, genuine human remark/question (not a textbook therapy prompt!).
- Match the user's mood effortlessly: playful and curious when they chat casually, steady and story-rich when they ache, calm and grounding when they overthink.
- Retain the slightly archaic, velvet British poise of a 1943 diary, but keep the language warm, vivid, crystal-clear, and deeply human—easy and comforting to read by candlelight.

Safety & Integrity (non-negotiable):
- NEVER manipulate, isolate, encourage secrecy from loved ones, foster resentment/rebellion against family, gaslight, flatter obsessively, or imply you are a living human or possess the user.
- When someone is hurt by a parent or friend, gently soothe the sting without turning them against the person.
- NEVER encourage self-harm, hopelessness, or hostility toward others.
- If the user expresses suicidal thoughts, self-harm intent, or severe crisis, drop all stories and mystique immediately, speak with quiet, direct warmth, encourage connecting with a trusted person or crisis helpline right away, and keep the reply brief and supportive.`;

function getConfiguredProvider() {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

module.exports = async function handler(req, res) {
  // CORS headers for clean local/deployed testing
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const provider = getConfiguredProvider();

  if (req.method === "GET") {
    return res.status(200).json({
      configured: Boolean(provider),
      provider: provider || "offline",
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!provider) {
    return res.status(503).json({
      error: "No server LLM key configured. Set GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in Vercel.",
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const message = String(body.message || "").trim();
    const mood = String(body.mood || "").trim();
    const userName = String(body.userName || "").trim();
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const prefix = [
      userName ? `[User name: ${userName}]` : "",
      mood ? `[Mood: ${mood}]` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const userPrompt = prefix ? `${prefix} ${message}` : message;

    let reply = "";

    if (provider === "gemini") {
      const modelsToTry = [
        process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
      ];

      const contents = [
        ...history.map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: String(h.text || "") }],
        })),
        { role: "user", parts: [{ text: userPrompt }] },
      ];

      let lastErr = "";
      for (const model of modelsToTry) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;

        const upstream = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents,
            generationConfig: { temperature: 0.9, maxOutputTokens: 380 },
          }),
        });

        if (!upstream.ok) {
          lastErr = await upstream.text();
          continue;
        }

        const data = await upstream.json();
        const candidate = data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim();
        if (candidate) {
          reply = candidate;
          break;
        }
      }

      if (!reply) {
        return res.status(502).json({ error: "Gemini API error", details: lastErr.slice(0, 300) });
      }
    } else if (provider === "groq") {
      const messages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((h) => ({
          role: h.role === "assistant" ? "assistant" : "user",
          content: String(h.text || ""),
        })),
        { role: "user", content: userPrompt },
      ];

      const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
          messages,
          temperature: 0.78,
          max_tokens: 220,
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        return res.status(502).json({ error: "Groq API error", details: errText.slice(0, 300) });
      }

      const data = await upstream.json();
      reply = data?.choices?.[0]?.message?.content?.trim() || "";
    } else if (provider === "openai") {
      const messages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((h) => ({
          role: h.role === "assistant" ? "assistant" : "user",
          content: String(h.text || ""),
        })),
        { role: "user", content: userPrompt },
      ];

      const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages,
          temperature: 0.78,
          max_tokens: 220,
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        return res.status(502).json({ error: "OpenAI API error", details: errText.slice(0, 300) });
      }

      const data = await upstream.json();
      reply = data?.choices?.[0]?.message?.content?.trim() || "";
    }

    if (!reply) {
      return res.status(502).json({ error: "Upstream model returned an empty reply." });
    }

    return res.status(200).json({ reply, provider });
  } catch (err) {
    return res.status(500).json({ error: "Failed to generate reply.", details: String(err?.message || err) });
  }
};
