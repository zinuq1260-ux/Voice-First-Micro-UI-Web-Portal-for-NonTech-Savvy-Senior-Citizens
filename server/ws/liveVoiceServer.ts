import type { Server as HttpServer } from "http";
import { LiveServerMessage, Modality, Type } from "@google/genai";
import { WebSocketServer } from "ws";
import { getGeminiClient } from "../config/gemini";
import { getUserStore, saveDbToDisk, users } from "../storage/localStore";

export function attachLiveVoiceServer(server: HttpServer): void {
  const wss = new WebSocketServer({ server, path: "/api/live-ws" });

  wss.on("connection", async (clientWs, req) => {
    const url = new URL(req.url || "/api/live-ws", `http://${req.headers.host || "localhost"}`);
    let userId = url.searchParams.get("token") || "default-guest-user";
    let language = url.searchParams.get("language") === "en" ? "en" : "bn";
    let voiceGender = url.searchParams.get("voiceGender") === "male" ? "male" : "female";
    let userContext: {
      medicines?: any[];
      reminders?: any[];
      contacts?: any[];
      memories?: any[];
    } = {};

    const user = users.find((u) => u.id === userId);
    if (user && user.role === "family" && user.linkedSeniorId) {
      userId = user.linkedSeniorId;
    }

    const ai = getGeminiClient();
    if (!ai) {
      const errMsg =
        language === "bn"
          ? "সার্ভারে Gemini API Key পাওয়া যায়নি। Settings > Secrets প্যানেলে গিয়ে GEMINI_API_KEY যোগ করুন।"
          : "Gemini API Key is missing. Please add or check GEMINI_API_KEY in the Settings > Secrets panel.";
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: errMsg }));
        clientWs.close();
      }
      return;
    }

    let activeSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let clientClosed = false;
    const pendingInputs: Array<{ audio?: string; text?: string }> = [];

    let resolveConfig: (() => void) | null = null;
    const configPromise = new Promise<void>((resolve) => {
      resolveConfig = resolve;
      setTimeout(resolve, 250);
    });

    const forwardToSession = (
      session: NonNullable<typeof activeSession>,
      payload: { audio?: string; text?: string }
    ) => {
      if (payload.audio) {
        session.sendRealtimeInput({
          audio: { data: payload.audio, mimeType: "audio/pcm;rate=16000" },
        });
      } else if (payload.text) {
        session.sendRealtimeInput({ text: payload.text });
      }
    };

    clientWs.on("message", (data) => {
      try {
        const parsed = JSON.parse(data.toString());
        if (parsed.type === "config") {
          if (parsed.language === "en" || parsed.language === "bn") {
            language = parsed.language;
          }
          if (parsed.voiceGender === "male" || parsed.voiceGender === "female") {
            voiceGender = parsed.voiceGender;
          }
          if (parsed.medicines || parsed.reminders || parsed.contacts || parsed.memories) {
            userContext = {
              medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
              reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
              contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
              memories: Array.isArray(parsed.memories) ? parsed.memories : [],
            };
          }
          resolveConfig?.();
          return;
        }

        if (activeSession) {
          forwardToSession(activeSession, parsed);
        } else if (pendingInputs.length < 50 && (parsed.audio || parsed.text)) {
          pendingInputs.push(parsed);
        }
      } catch (e) {
        console.error("Error handling client Live WS message:", e);
      }
    });

    clientWs.on("close", () => {
      clientClosed = true;
      resolveConfig?.();
      try {
        activeSession?.close();
      } catch {
        // Ignore close errors on teardown
      }
      activeSession = null;
    });

    await configPromise;
    if (clientClosed) return;

    const store = getUserStore(userId);
    const activeContacts = userContext.contacts?.length ? userContext.contacts : store.contacts;
    const activeMedicines = userContext.medicines?.length ? userContext.medicines : store.medicines;
    const activeReminders = userContext.reminders?.length ? userContext.reminders : store.reminders;
    const voiceName = voiceGender === "male" ? "Fenrir" : "Zephyr";

    const contextSummary =
      activeMedicines.length || activeReminders.length || activeContacts.length
        ? `\nSenior Care Context:\n- Medicines: ${JSON.stringify(activeMedicines)}\n- Reminders: ${JSON.stringify(activeReminders)}\n- Contacts: ${JSON.stringify(activeContacts)}`
        : "";

    const systemInstruction =
      language === "bn"
        ? `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for senior citizens in Bangladesh.
Your tone is extremely polite, respectful, warm, reassuring, and clear.
LANGUAGE RULE:
You MUST speak in pure, polite, and natural Bengali (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
Always address the senior respectfully as 'আপনি'.
Keep spoken responses short (1-3 clear sentences), warm, and easy for an elderly listener to follow.
If you detect the user's mood, silently call 'log_senior_mood' to record it.${contextSummary}`
        : `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for elderly users.
Your tone is polite, respectful, warm, reassuring, and clear.
LANGUAGE RULE:
Speak clearly and naturally in English.
Keep spoken responses short (1-3 clear sentences), soothing, and easy to follow.
If you detect the user's mood, silently call 'log_senior_mood' to record it.${contextSummary}`;

    try {
      const session = await ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            {
              functionDeclarations: [
                {
                  name: "log_senior_mood",
                  description:
                    "Log the senior's mood based on their voice and words during the conversation.",
                  parameters: {
                    type: Type.OBJECT,
                    properties: {
                      sentiment: {
                        type: Type.STRING,
                        description: "One of: Happy, Neutral, Sad, Anxious, Angry",
                      },
                      score: {
                        type: Type.INTEGER,
                        description: "Score from 1 (extremely negative) to 100 (extremely positive)",
                      },
                    },
                    required: ["sentiment", "score"],
                  },
                },
              ],
            },
          ],
          systemInstruction,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (message.toolCall?.functionCalls?.length) {
              for (const call of message.toolCall.functionCalls) {
                if (call.name === "log_senior_mood") {
                  const args = (call.args || {}) as any;
                  const targetStore = getUserStore(userId);
                  if (!targetStore.moodTrends) targetStore.moodTrends = [];

                  const todayDate = new Date().toISOString().split("T")[0];
                  const moodPayload = {
                    date: todayDate,
                    sentiment: args.sentiment || "Neutral",
                    score: Number(args.score) || 50,
                  };

                  const existingIndex = targetStore.moodTrends.findIndex((m) => m.date === todayDate);
                  if (existingIndex >= 0) {
                    const existing = targetStore.moodTrends[existingIndex];
                    existing.score = Math.round((existing.score + moodPayload.score) / 2);
                    existing.sentiment = moodPayload.sentiment;
                  } else {
                    targetStore.moodTrends.push(moodPayload);
                  }

                  if (targetStore.moodTrends.length > 14) targetStore.moodTrends.shift();
                  saveDbToDisk();

                  if (clientWs.readyState === clientWs.OPEN) {
                    clientWs.send(JSON.stringify({ moodLogged: moodPayload }));
                  }

                  activeSession?.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: call.name,
                        response: { result: "logged successfully" },
                      },
                    ],
                  });
                }
              }
            }

            const content = message.serverContent;
            if (content?.inputTranscription?.text && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data && clientWs.readyState === clientWs.OPEN) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onclose: (event) => {
            activeSession = null;
            if (clientWs.readyState === clientWs.OPEN) {
              if (event?.reason && event.code !== 1000) {
                clientWs.send(
                  JSON.stringify({
                    error: `Live AI connection closed (${event.code}): ${event.reason}`,
                  })
                );
              }
              clientWs.close();
            }
          },
          onerror: (err: any) => {
            console.error("Live API Session Error:", err);
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ error: err?.message || "Live API session error." }));
            }
          },
        },
      });

      if (clientClosed) {
        session.close();
        return;
      }

      activeSession = session;

      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ connected: true }));
      }

      while (pendingInputs.length > 0) {
        const next = pendingInputs.shift();
        if (next) forwardToSession(session, next);
      }

      const greetingPrompt =
        language === "bn"
          ? "ব্যবহারকারী এইমাত্র লাইভ ভয়েস সেশন চালু করেছেন। সুন্দরভাবে বাংলায় আসসালামু আলাইকুম বা শুভেচ্ছা জানিয়ে সংক্ষেপে জিজ্ঞেস করুন আজ কেমন আছেন এবং কীভাবে সাহায্য করতে পারেন।"
          : "The user just opened the Live Voice session. Greet them warmly in 1-2 short sentences and ask how they are feeling today.";
      session.sendRealtimeInput({ text: greetingPrompt });
    } catch (err: any) {
      console.error("Failed to connect to Live API session:", err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: err?.message || "Live API Connection Failed" }));
        clientWs.close();
      }
    }
  });
}
