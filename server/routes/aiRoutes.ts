import express from "express";
import { getGeminiClient } from "../config/gemini";
import { getUserId } from "../middleware/auth";
import { getUserStore, saveDbToDisk } from "../storage/localStore";

const router = express.Router();

async function summarizeVoiceMessagesList(messages: any[], res: express.Response) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.json({ summary: "No messages to summarize." });
  }

  const lastMessages = messages.slice(-10);

  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Gemini API key is not configured. Please check Settings > Secrets.",
      });
    }

    const parts: any[] = [
      {
        text: "Please summarize the following conversation based on these short voice messages. The messages are ordered chronologically. Sender information is provided before each audio clip.",
      },
    ];

    for (const msg of lastMessages) {
      parts.push({
        text: `[Message from ${msg.sender === "senior" ? "Senior" : "Family Member"}]`,
      });

      if (msg.audioData) {
        const match = msg.audioData.match(/^data:(audio\/[a-zA-Z0-9.-]+);base64,(.*)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }
    }

    parts.push({
      text: "Provide a concise summary of the key points discussed in these messages.",
    });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: parts,
    });

    return res.json({ summary: response.text });
  } catch (err: any) {
    console.error("Error summarizing voice messages:", err);
    return res.status(500).json({
      error: "Failed to generate summary: " + (err.message || "Unknown error"),
    });
  }
}

router.get("/voice-messages/summary", async (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  return summarizeVoiceMessagesList(store.voiceMessages || [], res);
});

router.post("/voice-messages/summary", async (req, res) => {
  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  return summarizeVoiceMessagesList(messages, res);
});

router.post("/chat", async (req, res) => {
  try {
    const {
      message,
      language = "en",
      history = [],
      contacts: reqContacts,
      medicines: reqMedicines,
      reminders: reqReminders,
      memories: reqMemories,
    } = req.body;

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          language === "bn"
            ? "Gemini API Key পাওয়া যায়নি। Settings > Secrets প্যানেলে গিয়ে GEMINI_API_KEY সেট করুন।"
            : "Gemini API Key is missing. Please check or add GEMINI_API_KEY in the Settings > Secrets panel.",
      });
    }

    const userId = getUserId(req);
    const store = getUserStore(userId);
    const activeContacts = reqContacts?.length ? reqContacts : store.contacts;
    const activeMedicines = reqMedicines?.length ? reqMedicines : store.medicines;
    const activeReminders = reqReminders?.length ? reqReminders : store.reminders;
    const activeMemories = reqMemories?.length ? reqMemories : store.memories;

    const languageDirective =
      language === "bn"
        ? `PRIMARY BENGALI LANGUAGE MANDATE:
- EVERYTHING MUST BE 100% IN NATURAL BENGALI SCRIPT (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
- WRITE ALL MEDICINE NAMES, DOSAGES, AND INSTRUCTIONS IN BENGALI SCRIPT (e.g. "নাপা ৫০০ মিলিগ্রাম", "সকালে ১টি পানির সাথে").
- Write all numbers and times clearly in Bengali so Text-To-Speech reads them naturally.
- Address the user respectfully using 'আপনি' and warm Bangladeshi terms like 'শ্রদ্ধেয়' or 'সম্মানিত অভিভাবক'.`
        : `LANGUAGE MANDATE:
- Respond in warm, respectful, simple, clear English suitable for senior citizens.
- Keep sentences short, comforting, and easy to understand.`;

    const systemInstruction = `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for elderly senior citizens in Bangladesh.
Your tone is extremely polite, respectful, warm, reassuring, and clear (like a loving family member or dedicated private nurse).
${languageDirective}
- AUTOMATIC CONTACT SEARCH & PHONE CALL RULE: When the user asks for anyone's phone number or asks to call someone, SEARCH the user's Contacts list provided below. State their name, relationship, and phone number warmly, AND ALWAYS INCLUDE THE EXACT TAG \`[CALL: <phone_number> | <name_and_relationship>]\` in your text response (e.g. [CALL: 01711223344 | Tanvir Hasan (Son)]).
- Keep responses concise (2-4 short sentences) unless listing medicines or reminders.
Current user state:
- Medicines: ${JSON.stringify(activeMedicines)}
- Reminders: ${JSON.stringify(activeReminders)}
- Contacts: ${JSON.stringify(activeContacts)}
- Stored memories: ${JSON.stringify(activeMemories)}`;

    const chatHistory = Array.isArray(history)
      ? history
          .filter((h: any) => h?.text)
          .map((h: any) => ({
            role: h.sender === "user" ? "user" : "model",
            parts: [{ text: String(h.text) }],
          }))
      : [];

    const chat = ai.chats.create({
      model: "gemini-4-hydrogen",
      config: { systemInstruction },
      history: chatHistory,
    });

    const result = await chat.sendMessage({ message });
    const replyText =
      result.text ||
      (language === "bn"
        ? "আমি শুনতে পেয়েছি। বলুন আপনার জন্য কী করতে পারি?"
        : "I am listening. How can I assist you today?");

    res.json({ reply: replyText });
  } catch (error: any) {
    console.error("Chat endpoint error:", error);
    res.status(500).json({
      error: error.message || "Failed to communicate with AI caregiver",
    });
  }
});

router.post("/mood/analyze", async (req, res) => {
  const { text } = req.body;
  const userId = getUserId(req);

  if (!text) return res.status(400).json({ error: "Text is required" });

  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "Gemini API key is not configured. Check Settings > Secrets.",
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: `Analyze the sentiment of this senior citizen's input: "${text}".
Respond ONLY with a valid JSON object in this exact format:
{"sentiment": "Happy", "score": 85}
The sentiment must be one of: "Happy", "Neutral", "Sad", "Anxious", "Angry".
The score must be a number between 1 (extremely negative) and 100 (extremely positive).`,
      config: {
        responseMimeType: "application/json",
      },
    });

    const output = response.text || "";
    let data;
    try {
      const jsonStr = output.substring(output.indexOf("{"), output.lastIndexOf("}") + 1);
      data = JSON.parse(jsonStr);
    } catch {
      data = { sentiment: "Neutral", score: 50 };
    }

    const store = getUserStore(userId);
    if (!store.moodTrends) store.moodTrends = [];

    const todayDate = new Date().toISOString().split("T")[0];
    const existingIndex = store.moodTrends.findIndex((m: any) => m.date === todayDate);

    if (existingIndex >= 0) {
      const existing = store.moodTrends[existingIndex];
      existing.score = Math.round((existing.score + data.score) / 2);
      existing.sentiment = data.sentiment;
    } else {
      store.moodTrends.push({
        date: todayDate,
        sentiment: data.sentiment,
        score: data.score,
      });
    }

    if (store.moodTrends.length > 14) {
      store.moodTrends.shift();
    }

    saveDbToDisk();
    return res.json({ success: true, mood: data });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

export default router;
