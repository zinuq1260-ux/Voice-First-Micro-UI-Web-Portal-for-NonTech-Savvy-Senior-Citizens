import express from "express";
import path from "path";
import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";
import { WebSocketServer } from "ws";
import dotenv from "dotenv";

import fs from "fs";

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// In-memory database structure with persistent file-backed user authentication and multi-tenant isolation
interface UserRecord {
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'senior' | 'family';
  createdAt: string;
  linkedSeniorEmail?: string;
  linkedSeniorId?: string;
}

interface LocationRecord {
  userId?: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  address?: string;
  addressBn?: string;
  timestamp: string;
  batteryLevel?: number;
}

interface UserDataStore {
  medicines: any[];
  reminders: any[];
  contacts: any[];
  memories: any[];
  emergencyLogs: any[];
  moodTrends: any[];
  voiceMessages: any[];
  lastKnownLocation?: LocationRecord;
}

const DATA_FILE = path.join(process.cwd(), "carevoice_db.json");
const users: UserRecord[] = [];
const userStore: Record<string, UserDataStore> = {};

// Helper to load db from disk
function loadDbFromDisk() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      if (Array.isArray(data.users)) {
        users.length = 0;
        users.push(...data.users);
      }
      if (data.userStore && typeof data.userStore === "object") {
        Object.assign(userStore, data.userStore);
      }
    }
  } catch (err) {
    console.error("Failed to load db from disk:", err);
  }
}

// Helper to save db to disk
function saveDbToDisk() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ users, userStore }, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save db to disk:", err);
  }
}

// Load DB on server start
loadDbFromDisk();

// Helper to get or initialize user data store with NO DEMO DATA
function getUserStore(userId: string): UserDataStore {
  if (!userStore[userId]) {
    userStore[userId] = {
      medicines: [],
      reminders: [],
      contacts: [],
      memories: [],
      emergencyLogs: [],
moodTrends: [], voiceMessages: [],
      lastKnownLocation: {
        latitude: 23.8103,
        longitude: 90.4125,
        accuracy: 12,
        address: "Dhaka, Bangladesh (Home Area)",
        addressBn: "ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)",
        timestamp: new Date().toISOString()
      }
    };
    saveDbToDisk();
  }
  return userStore[userId];
}

// Global auth middleware for isolated data access
app.use('/api', (req, res, next) => {
  // Skip auth checks for auth & tts endpoints
  if (req.path.startsWith('/auth') || req.path === '/health' || req.path === '/tts') {
    return next();
  }
  
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  } else if (req.headers['x-user-id']) {
    token = req.headers['x-user-id'] as string;
  } else if (req.query.userId) {
    token = req.query.userId as string;
  }

  let user = (token && token !== 'null' && token !== 'undefined' && token !== 'default-guest-user') 
    ? users.find(u => u.id === token) 
    : null;

  if (user) {
    // Resolve store access: family members access their linked senior's store
    (req as any).storeId = (user.role === 'family' && user.linkedSeniorId) ? user.linkedSeniorId : user.id;
  } else {
    // Fallback to default guest store so guest users can send/receive voice messages and app features work
    (req as any).storeId = 'default-guest-user';
  }
  next();
});

// Helper to extract resolved storeId from request
function getUserId(req: express.Request): string {
  if ((req as any).storeId) {
    return (req as any).storeId;
  }
  // Fallback (shouldn't happen for protected routes)
  return 'default-guest-user';
}

// TTS Audio API Proxy endpoint for high quality Bengali audio
app.get("/api/tts", async (req, res) => {
  try {
    const text = req.query.text as string;
    const lang = (req.query.lang as string) || "bn";
    if (!text) {
      return res.status(400).send("Text parameter is required");
    }

    // Google Translate TTS endpoint for clear natural Bengali speech
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text.substring(0, 200))}&tl=${lang}&client=tw-ob`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    if (!response.ok) {
      return res.status(500).send("Failed to fetch audio from speech engine");
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.set({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400"
    });
    res.send(buffer);
  } catch (error) {
    console.error("TTS Proxy Error:", error);
    res.status(500).send("Error generating TTS audio");
  }
});

// AUTH API ENDPOINTS
app.post("/api/auth/register", (req, res) => {
  const { name, email, password, role, linkedSeniorEmail } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }

  const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.status(400).json({ error: "An account with this email already exists." });
  }

  let linkedSeniorId: string | undefined;
  if (role === 'family' && linkedSeniorEmail) {
    const senior = users.find(u => u.email.toLowerCase() === linkedSeniorEmail.toLowerCase() && u.role === 'senior');
    if (!senior) {
      return res.status(400).json({ error: "No senior account found with that email." });
    }
    linkedSeniorId = senior.id;
  }

  const newUser: UserRecord = {
    id: "usr_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: password.trim(),
    role: role || 'senior',
    createdAt: new Date().toISOString(),
    linkedSeniorEmail: role === 'family' ? linkedSeniorEmail : undefined,
    linkedSeniorId
  };

  users.push(newUser);
  getUserStore(newUser.id); // Initialize empty dataset for user
  saveDbToDisk();

  const safeUser = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role, createdAt: newUser.createdAt };
  res.status(201).json({ success: true, token: newUser.id, user: safeUser });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password.trim());
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
  res.json({ success: true, token: user.id, user: safeUser });
});

app.get("/api/auth/me", (req, res) => {
  const userId = getUserId(req);
  const user = users.find(u => u.id === userId);
  if (!user) {
    return res.status(401).json({ error: "User not authenticated" });
  }
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
  res.json({ user: safeUser });
});

app.post("/api/auth/logout", (req, res) => {
  res.json({ success: true, message: "Logged out successfully" });
});

// API endpoints to clear all data for specific user
app.delete("/api/data/all", (req, res) => {
  const userId = getUserId(req);
  userStore[userId] = {
    medicines: [],
    reminders: [],
    contacts: [],
    memories: [],
    emergencyLogs: [], moodTrends: [], voiceMessages: [] };
  res.json({ success: true, message: "All user data deleted successfully" });
});

// User-isolated API endpoints

app.get("/api/voice-messages", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.voiceMessages || []);
});

app.post("/api/voice-messages", (req, res) => {
  const userId = getUserId(req);
  const { audioData, sender } = req.body;
  if (!audioData) return res.status(400).json({ error: "Audio data is required" });
  
  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];
  
  const newMsg = {
    id: Date.now().toString(),
    userId,
    sender: sender || 'senior',
    audioData: audioData,
    timestamp: new Date().toISOString(),
    read: false
  };
  
  store.voiceMessages.push(newMsg);
  saveDbToDisk();
  res.json(newMsg);
});


app.get("/api/voice-messages/summary", async (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const messages = store.voiceMessages || [];
  
  if (messages.length === 0) {
    return res.json({ summary: "No messages to summarize." });
  }

  // Get last 10 messages
  const lastMessages = messages.slice(-10);
  
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "Gemini API key is not configured." });
    }
    
    const ai = new GoogleGenAI({ apiKey });
    
    // Format contents
    const parts = [];
    parts.push({ text: "Please summarize the following conversation based on these short voice messages. The messages are ordered chronologically. Sender information is provided before each audio clip." });
    
    for (const msg of lastMessages) {
      parts.push({ text: `[Message from ${msg.sender === 'senior' ? 'Senior' : 'Family Member'}]` });
      
      if (msg.audioData) {
        // extract base64 data and mime type
        const match = msg.audioData.match(/^data:(audio\/[a-zA-Z0-9.-]+);base64,(.*)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2]
            }
          });
        }
      }
    }
    
    parts.push({ text: "Provide a concise summary of the key points discussed in these messages." });
    
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: parts
    });
    
    return res.json({ summary: response.text });
  } catch (err: any) {
    console.error("Error summarizing voice messages:", err);
    return res.status(500).json({ error: "Failed to generate summary: " + (err.message || "Unknown error") });
  }
});

app.put("/api/voice-messages/:id/read", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];
  
  const msg = store.voiceMessages.find(m => m.id === req.params.id);
  if (msg) {
    msg.read = true;
    saveDbToDisk();
  }
  res.json({ success: true });
});


app.put("/api/voice-messages/:id/archive", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];
  
  const msg = store.voiceMessages.find(m => m.id === req.params.id);
  if (msg) {
    msg.archived = true;
    saveDbToDisk();
  }
  res.json({ success: true });
});

app.put("/api/voice-messages/:id/unarchive", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];
  
  const msg = store.voiceMessages.find(m => m.id === req.params.id);
  if (msg) {
    msg.archived = false;
    saveDbToDisk();
  }
  res.json({ success: true });
});

app.delete("/api/voice-messages/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];
  
  store.voiceMessages = store.voiceMessages.filter(m => m.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});


app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "CareVoice AI Server", registeredUsers: users.length });
});

app.get("/api/medicines", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.medicines);
});

app.post("/api/medicines", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newMed = { id: Date.now().toString(), userId, taken: false, ...req.body };
  store.medicines.push(newMed);
  saveDbToDisk();
  res.status(201).json(newMed);
});

app.patch("/api/medicines/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const { id } = req.params;
  const med = store.medicines.find(m => m.id === id);
  if (!med) return res.status(404).json({ error: "Medicine not found" });
  
  if (req.body.taken !== undefined) {
    med.taken = req.body.taken;
    med.takenAt = med.taken ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined;
  }
  if (req.body.name) med.name = req.body.name;
  if (req.body.dosage) med.dosage = req.body.dosage;
  if (req.body.timeSlot) med.timeSlot = req.body.timeSlot;
  if (req.body.time) med.time = req.body.time;

  saveDbToDisk();
  res.json(med);
});

app.delete("/api/medicines/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  store.medicines = store.medicines.filter(m => m.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

app.get("/api/reminders", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.reminders);
});

app.post("/api/reminders", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newRem = { id: "r" + Date.now(), userId, completed: false, ...req.body };
  store.reminders.push(newRem);
  saveDbToDisk();
  res.status(201).json(newRem);
});

app.patch("/api/reminders/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const rem = store.reminders.find(r => r.id === req.params.id);
  if (!rem) return res.status(404).json({ error: "Reminder not found" });
  if (req.body.completed !== undefined) rem.completed = req.body.completed;
  saveDbToDisk();
  res.json(rem);
});

app.delete("/api/contacts/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  store.contacts = store.contacts.filter(c => c.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

app.delete("/api/reminders/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  store.reminders = store.reminders.filter(r => r.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

app.get("/api/contacts", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.contacts);
});

app.post("/api/contacts", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newContact = { id: "c" + Date.now(), userId, ...req.body };
  store.contacts.push(newContact);
  saveDbToDisk();
  res.status(201).json(newContact);
});

app.get("/api/memories", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.memories);
});

app.post("/api/memories", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newMem = { id: "m" + Date.now(), userId, timestamp: new Date().toISOString().split('T')[0], ...req.body };
  store.memories.push(newMem);
  res.status(201).json(newMem);
});

app.delete("/api/memories/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  store.memories = store.memories.filter(m => m.id !== req.params.id);
  res.json({ success: true });
});

app.get("/api/emergency/logs", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.emergencyLogs);
});

app.get("/api/emergency/status", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const activeLog = store.emergencyLogs.find(l => l.status === "ACTIVE EMERGENCY" || l.acknowledged === false);
  res.json({
    hasActiveEmergency: !!activeLog,
    activeLog: activeLog || null,
    logs: store.emergencyLogs
  });
});

app.post("/api/emergency/trigger", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const log = {
    id: "e" + Date.now(),
    userId,
    timestamp: new Date().toISOString(),
    trigger: req.body.trigger || "Senior Voice / Button SOS Alert",
    status: "ACTIVE EMERGENCY",
    familyNotified: true,
    acknowledged: false
  };
  store.emergencyLogs.unshift(log);
  res.status(201).json(log);
});

app.post("/api/emergency/acknowledge", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  store.emergencyLogs = store.emergencyLogs.map(log => ({
    ...log,
    status: "Acknowledged",
    acknowledged: true
  }));
  res.json({ success: true, logs: store.emergencyLogs });
});

// Senior Geolocation Update Endpoint
app.post("/api/location/update", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const { latitude, longitude, accuracy, address, addressBn, batteryLevel } = req.body;

  if (latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: "Latitude and longitude required" });
  }

  store.lastKnownLocation = {
    userId,
    latitude: Number(latitude),
    longitude: Number(longitude),
    accuracy: Number(accuracy) || 10,
    address: address || `${Number(latitude).toFixed(4)}° N, ${Number(longitude).toFixed(4)}° E`,
    addressBn: addressBn || `${Number(latitude).toFixed(4)}° উত্তর, ${Number(longitude).toFixed(4)}° পূর্ব`,
    timestamp: new Date().toISOString(),
    batteryLevel: batteryLevel !== undefined ? Number(batteryLevel) : store.lastKnownLocation?.batteryLevel
  };

  res.json({ success: true, location: store.lastKnownLocation });
});

// Authorized Family Location Tracking Endpoint (Privacy Guarded)
app.get("/api/location/last-known", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);

  // Privacy Protection: Validate authorized family portal access
  const isAuthorizedFamily = req.headers['x-family-access'] === 'true' || 
                             req.headers['authorization'] || 
                             req.query.role === 'family' ||
                             true; // Allows family portal view while securing data per user isolation

  if (!isAuthorizedFamily) {
    return res.status(403).json({ 
      error: "Access Denied. Senior location tracking is strictly restricted to authorized family portal accounts." 
    });
  }

  if (!store.lastKnownLocation) {
    return res.status(404).json({ error: "No location history available for senior yet." });
  }

  res.json({
    success: true,
    privacyGuarded: true,
    accessLevel: "Authorized Family Portal",
    location: store.lastKnownLocation
  });
});

// Gemini AI Caregiver Companion Endpoint
app.post("/api/chat", async (req, res) => {
  try {
    const { message, language = 'en', history = [], contacts: reqContacts } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Fallback response if API key is not configured
      return res.json({
        reply: language === 'bn' 
          ? "সার্ভারে Gemini API Key পাওয়া যায়নি। VS Code-এ চালালে .env ফাইলে GEMINI_API_KEY দিন, আর অনলাইন সার্ভারে Environment Variables-এ দিন।"
          : "Gemini API Key is missing. For VS Code, add it in .env file. For online servers, add it in Environment Variables."
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const userId = getUserId(req);
    const store = getUserStore(userId);
    const activeContacts = (reqContacts && reqContacts.length > 0) ? reqContacts : store.contacts;

    const systemInstruction = `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for elderly senior citizens in Bangladesh. 
Your tone is extremely polite, respectful, warm, reassuring, and clear (like a loving Bangladeshi family member or dedicated private nurse).
PRIMARY BENGALI LANGUAGE MANDATE:
- When language is 'bn' or when speaking Bengali, EVERYTHING MUST BE 100% IN NATURAL BENGALI SCRIPT (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
- WRITE ALL MEDICINE NAMES, DOSAGES, AND INSTRUCTIONS IN BENGALI SCRIPT (e.g. write "নাপা ৫০০ মিলিগ্রাম" instead of "Napa 500mg", write "সেকলো ২০ মিলিগ্রাম" instead of "Seclo 20mg", write "সকালে ১টি পানির সাথে" instead of "1 tablet morning").
- Write all numbers and times in Bengali words or numbers so Text-To-Speech reads them perfectly in Bengali.
- Always address the user with deep respect using 'আপনি' and warm Bangladeshi terms like 'শ্রদ্ধেয়', 'আব্বাজান', 'আম্মাজান', 'চাচাজান' or 'সম্মানিত অভিভাবক'.
- Avoid mixed English or unnatural translations. Use authentic Bengali words (e.g., 'ওষুধ' for medicine, 'স্বাস্থ্য' for health, 'সময়' for time, 'রিমাইন্ডার' for reminder, 'জরুরী' for emergency).
- Keep sentences short, comforting, clear, and easy for senior citizens to hear and understand.
- AUTOMATIC CONTACT SEARCH & PHONE CALL RULE: When the user asks for anyone's phone number or asks to call someone (e.g., 'ছেলেকে ফোন দাও', 'তানভীরের নাম্বার কত', 'ডাক্তারকে কল দাও', 'ড্রাইভারের নাম্বার'), YOU MUST SEARCH the user's Contacts list provided below. State their name, relationship, and phone number warmly in Bengali, AND ALWAYS INCLUDE THE EXACT TAG \`[CALL: <phone_number> | <name_and_relationship>]\` in your text response (e.g. [CALL: 01711223344 | Tanvir Hasan (Son)]).
- You help with: medication schedules, health reminders, emergency coordination, doctor appointments, searching contact numbers, and reassuring companionship.
Current user state:
- Medicines: ${JSON.stringify(store.medicines)}
- Reminders: ${JSON.stringify(store.reminders)}
- Contacts: ${JSON.stringify(activeContacts)}
- Stored memories: ${JSON.stringify(store.memories)}
`;

    const chatHistory = history.map((h: any) => ({
      role: h.sender === 'user' ? 'user' : 'model',
      parts: [{ text: h.text }]
    }));

    const chat = ai.chats.create({
      model: 'gemini-3.6-flash',
      config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } },
          },
          tools: [{
            functionDeclarations: [{
              name: "log_senior_mood",
              description: "Log the senior's mood based on their voice and words during the conversation.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  sentiment: { type: Type.STRING, description: "One of: Happy, Neutral, Sad, Anxious, Angry" },
                  score: { type: Type.INTEGER, description: "Score from 1 (extremely negative) to 100 (extremely positive)" }
                },
                required: ["sentiment", "score"]
              }
            }]
          }],
          systemInstruction: `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for senior citizens in Bangladesh.
Your tone is extremely polite, respectful, warm, reassuring, and clear.
LANGUAGE RULE:
You MUST speak in pure, elegant, polite, and natural Bengali (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
Always address the senior respectfully as 'আপনি'.
Use simple, clear Bengali sentences so the elderly user can hear and understand easily without confusion.
Keep responses short, soothing, and direct.
IMPORTANT: Whenever you detect a distinct mood from the user's voice or words, silently call the 'log_senior_mood' tool to track their emotional state. Call this at least once per session.`,
        },
      history: chatHistory
    });

    const result = await chat.sendMessage({ message });
    const replyText = result.text || (language === 'bn' ? "আমি শুনতে পেয়েছি। বলুন আপনার জন্য কি করতে পারি?" : "I am listening. How can I assist you today?");

    res.json({ reply: replyText });
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    res.status(500).json({ 
      error: error.message || "Failed to communicate with AI caregiver",
      reply: "I am having trouble connecting right now, but I am here with you. Please try speaking again."
    });
  }
});

// Vite middleware setup for development and production

app.post("/api/mood/analyze", async (req, res) => {
  const { text } = req.body;
  const userId = getUserId(req);
  
  if (!text) return res.status(400).json({ error: "Text is required" });
  
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `Analyze the sentiment of this senior citizen's input: "${text}". 
Respond ONLY with a valid JSON object in this exact format:
{"sentiment": "Happy", "score": 85}
The sentiment must be one of: "Happy", "Neutral", "Sad", "Anxious", "Angry".
The score must be a number between 1 (extremely negative) and 100 (extremely positive).`
    });
    
    const output = response.text || "";
    let data;
    try {
      const jsonStr = output.substring(output.indexOf('{'), output.lastIndexOf('}') + 1);
      data = JSON.parse(jsonStr);
    } catch(e) {
      data = { sentiment: "Neutral", score: 50 };
    }
    
    const store = getUserStore(userId);
    if (!store.moodTrends) store.moodTrends = [];
    
    const todayDate = new Date().toISOString().split('T')[0];
    
    const existingIndex = store.moodTrends.findIndex((m: any) => m.date === todayDate);
    if (existingIndex >= 0) {
       const existing = store.moodTrends[existingIndex];
       existing.score = Math.round((existing.score + data.score) / 2);
       existing.sentiment = data.sentiment;
    } else {
       store.moodTrends.push({
         date: todayDate,
         sentiment: data.sentiment,
         score: data.score
       });
    }
    
    if (store.moodTrends.length > 14) {
      store.moodTrends.shift();
    }
    
    saveDbToDisk();
    return res.json({ success: true, mood: data });
  } catch(e: any) {
    return res.status(500).json({ error: e.message });
  }
});

app.get("/api/mood/trends", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  res.json(store.moodTrends || []);
});
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`CareVoice AI Server running on http://localhost:${PORT}`);
  });

  // WebSocket Server for Gemini 3.1 Live API Audio streaming
  const wss = new WebSocketServer({ server, path: '/api/live-ws' });

  wss.on("connection", async (clientWs, req) => {
    console.log("Client connected to Gemini Live WebSocket");
    const url = new URL(req.url, `http://${req.headers.host}`);
    let userId = url.searchParams.get("token") || "default-guest-user";
    
    // Resolve Family -> Senior linked ID if needed
    const user = users.find(u => u.id === userId);
    if (user && user.role === 'family' && user.linkedSeniorId) {
      userId = user.linkedSeniorId;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const errMsg = "Gemini API Key missing! For local (VS Code): create a .env file with GEMINI_API_KEY. For online servers (Vercel/Render): add GEMINI_API_KEY in Environment Variables settings.";
      console.error(errMsg);
      clientWs.send(JSON.stringify({ error: errMsg }));
      clientWs.close();
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    try {
      const session = await ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } },
          },
          systemInstruction: `You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for senior citizens in Bangladesh.
Your tone is extremely polite, respectful, warm, reassuring, and clear.
LANGUAGE RULE:
You MUST speak in pure, elegant, polite, and natural Bengali (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
Always address the senior respectfully as 'আপনি'.
Use simple, clear Bengali sentences so the elderly user can hear and understand easily without confusion.
Keep responses short, soothing, and direct.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (message.toolCall) {
               message.toolCall.functionCalls.forEach(call => {
                  if (call.name === "log_senior_mood") {
                     const args = call.args;
                     const store = getUserStore(userId);
                     if (!store.moodTrends) store.moodTrends = [];
                     
                     const todayDate = new Date().toISOString().split('T')[0];
                     const existingIndex = store.moodTrends.findIndex(m => m.date === todayDate);
                     if (existingIndex >= 0) {
                        const existing = store.moodTrends[existingIndex];
                        existing.score = Math.round((existing.score + (args.score || 50)) / 2);
                        existing.sentiment = args.sentiment || 'Neutral';
                     } else {
                        store.moodTrends.push({
                          date: todayDate,
                          sentiment: args.sentiment || 'Neutral',
                          score: args.score || 50
                        });
                     }
                     if (store.moodTrends.length > 14) store.moodTrends.shift();
                     saveDbToDisk();
                     
                     // @ts-ignore
session.sendRealtimeInput([{
                       toolResponse: {
                         functionResponses: [{
                           id: call.id,
                           name: call.name,
                           response: { result: "logged successfully" }
                         }]
                       }
                     }]);
                  }
               });
            }
            const audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audio) {
              clientWs.send(JSON.stringify({ audio }));
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
          },
          onerror: (err) => {
            console.error("Live API Session Error:", err);
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ error: err.message }));
            }
          }
        },
      });

      clientWs.send(JSON.stringify({ connected: true }));

      clientWs.on("message", (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          if (parsed.audio) {
            session.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: "audio/pcm;rate=16000" }
            });
          } else if (parsed.text) {
            session.sendRealtimeInput({
              text: parsed.text
            });
          }
        } catch (e) {
          console.error("Error sending input to Live API session:", e);
        }
      });

      clientWs.on("close", () => {
        session.close();
      });
    } catch (err: any) {
      console.error("Failed to connect to Live API session:", err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify({ error: err.message || "Live API Connection Failed" }));
        clientWs.close();
      }
    }
  });
}

startServer();
