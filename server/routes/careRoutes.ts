import express from "express";
import { getUserId } from "../middleware/auth";
import {
  getUserStore,
  resetUserStore,
  saveDbToDisk,
  UserRecord,
  users,
} from "../storage/localStore";

const router = express.Router();

// Health check
router.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "CareVoice AI Server", registeredUsers: users.length });
});

// Bengali & English TTS audio proxy
router.get("/tts", async (req, res) => {
  try {
    const text = req.query.text as string;
    const lang = (req.query.lang as string) || "bn";
    if (!text) {
      return res.status(400).send("Text parameter is required");
    }

    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
      text.substring(0, 200)
    )}&tl=${lang}&client=tw-ob`;

    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    if (!response.ok) {
      return res.status(500).send("Failed to fetch audio from speech engine");
    }

    const arrayBuffer = await response.arrayBuffer();
    res.set({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400",
    });
    res.send(Buffer.from(arrayBuffer));
  } catch (error) {
    console.error("TTS Proxy Error:", error);
    res.status(500).send("Error generating TTS audio");
  }
});

// Auth endpoints
router.post("/auth/register", (req, res) => {
  const { name, email, password, role, linkedSeniorEmail } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Name, email, and password are required." });
  }

  const existing = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.status(400).json({ error: "An account with this email already exists." });
  }

  let linkedSeniorId: string | undefined;
  if (role === "family" && linkedSeniorEmail) {
    const senior = users.find(
      (u) => u.email.toLowerCase() === linkedSeniorEmail.toLowerCase() && u.role === "senior"
    );
    if (!senior) {
      return res.status(400).json({ error: "No senior account found with that email." });
    }
    linkedSeniorId = senior.id;
  }

  const newUser: UserRecord = {
    id: "usr_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: password.trim(),
    role: role || "senior",
    createdAt: new Date().toISOString(),
    linkedSeniorEmail: role === "family" ? linkedSeniorEmail : undefined,
    linkedSeniorId,
  };

  users.push(newUser);
  getUserStore(newUser.id);
  saveDbToDisk();

  const safeUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
    createdAt: newUser.createdAt,
  };
  res.status(201).json({ success: true, token: newUser.id, user: safeUser });
});

router.post("/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password.trim()
  );
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
  res.json({ success: true, token: user.id, user: safeUser });
});

router.get("/auth/me", (req, res) => {
  const userId = getUserId(req);
  const user = users.find((u) => u.id === userId);
  if (!user) {
    return res.status(401).json({ error: "User not authenticated" });
  }
  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
  res.json({ user: safeUser });
});

router.post("/auth/logout", (_req, res) => {
  res.json({ success: true, message: "Logged out successfully" });
});

router.delete("/data/all", (req, res) => {
  const userId = getUserId(req);
  resetUserStore(userId);
  res.json({ success: true, message: "All user data deleted successfully" });
});

// Voice messages
router.get("/voice-messages", (req, res) => {
  const store = getUserStore(getUserId(req));
  res.json(store.voiceMessages || []);
});

router.post("/voice-messages", (req, res) => {
  const userId = getUserId(req);
  const { audioData, sender } = req.body;
  if (!audioData) return res.status(400).json({ error: "Audio data is required" });

  const store = getUserStore(userId);
  if (!store.voiceMessages) store.voiceMessages = [];

  const newMsg = {
    id: Date.now().toString(),
    userId,
    sender: sender || "senior",
    audioData,
    timestamp: new Date().toISOString(),
    read: false,
  };

  store.voiceMessages.push(newMsg);
  saveDbToDisk();
  res.json(newMsg);
});

router.put("/voice-messages/:id/read", (req, res) => {
  const store = getUserStore(getUserId(req));
  const msg = store.voiceMessages?.find((m) => m.id === req.params.id);
  if (msg) {
    msg.read = true;
    saveDbToDisk();
  }
  res.json({ success: true });
});

router.put("/voice-messages/:id/archive", (req, res) => {
  const store = getUserStore(getUserId(req));
  const msg = store.voiceMessages?.find((m) => m.id === req.params.id);
  if (msg) {
    msg.archived = true;
    saveDbToDisk();
  }
  res.json({ success: true });
});

router.put("/voice-messages/:id/unarchive", (req, res) => {
  const store = getUserStore(getUserId(req));
  const msg = store.voiceMessages?.find((m) => m.id === req.params.id);
  if (msg) {
    msg.archived = false;
    saveDbToDisk();
  }
  res.json({ success: true });
});

router.delete("/voice-messages/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.voiceMessages = (store.voiceMessages || []).filter((m) => m.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

// Medicines
router.get("/medicines", (req, res) => {
  res.json(getUserStore(getUserId(req)).medicines);
});

router.post("/medicines", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newMed = { id: Date.now().toString(), userId, taken: false, ...req.body };
  store.medicines.push(newMed);
  saveDbToDisk();
  res.status(201).json(newMed);
});

router.patch("/medicines/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  const med = store.medicines.find((m) => m.id === req.params.id);
  if (!med) return res.status(404).json({ error: "Medicine not found" });

  if (req.body.taken !== undefined) {
    med.taken = req.body.taken;
    med.takenAt = med.taken
      ? new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : undefined;
  }
  if (req.body.name) med.name = req.body.name;
  if (req.body.dosage) med.dosage = req.body.dosage;
  if (req.body.timeSlot) med.timeSlot = req.body.timeSlot;
  if (req.body.time) med.time = req.body.time;

  saveDbToDisk();
  res.json(med);
});

router.delete("/medicines/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.medicines = store.medicines.filter((m) => m.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

// Reminders
router.get("/reminders", (req, res) => {
  res.json(getUserStore(getUserId(req)).reminders);
});

router.post("/reminders", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newRem = { id: "r" + Date.now(), userId, completed: false, ...req.body };
  store.reminders.push(newRem);
  saveDbToDisk();
  res.status(201).json(newRem);
});

router.patch("/reminders/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  const rem = store.reminders.find((r) => r.id === req.params.id);
  if (!rem) return res.status(404).json({ error: "Reminder not found" });
  if (req.body.completed !== undefined) rem.completed = req.body.completed;
  saveDbToDisk();
  res.json(rem);
});

router.delete("/reminders/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.reminders = store.reminders.filter((r) => r.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

// Contacts
router.get("/contacts", (req, res) => {
  res.json(getUserStore(getUserId(req)).contacts);
});

router.post("/contacts", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newContact = { id: "c" + Date.now(), userId, ...req.body };
  store.contacts.push(newContact);
  saveDbToDisk();
  res.status(201).json(newContact);
});

router.delete("/contacts/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.contacts = store.contacts.filter((c) => c.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});

// Memories
router.get("/memories", (req, res) => {
  res.json(getUserStore(getUserId(req)).memories);
});

router.post("/memories", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const newMem = {
    id: "m" + Date.now(),
    userId,
    timestamp: new Date().toISOString().split("T")[0],
    ...req.body,
  };
  store.memories.push(newMem);
  res.status(201).json(newMem);
});

router.delete("/memories/:id", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.memories = store.memories.filter((m) => m.id !== req.params.id);
  res.json({ success: true });
});

// Emergency SOS
router.get("/emergency/logs", (req, res) => {
  res.json(getUserStore(getUserId(req)).emergencyLogs);
});

router.get("/emergency/status", (req, res) => {
  const store = getUserStore(getUserId(req));
  const activeLog = store.emergencyLogs.find(
    (l) => l.status === "ACTIVE EMERGENCY" || l.acknowledged === false
  );
  res.json({
    hasActiveEmergency: !!activeLog,
    activeLog: activeLog || null,
    logs: store.emergencyLogs,
  });
});

router.post("/emergency/trigger", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore(userId);
  const log = {
    id: "e" + Date.now(),
    userId,
    timestamp: new Date().toISOString(),
    trigger: req.body.trigger || "Senior Voice / Button SOS Alert",
    status: "ACTIVE EMERGENCY",
    familyNotified: true,
    acknowledged: false,
  };
  store.emergencyLogs.unshift(log);
  res.status(201).json(log);
});

router.post("/emergency/acknowledge", (req, res) => {
  const store = getUserStore(getUserId(req));
  store.emergencyLogs = store.emergencyLogs.map((log) => ({
    ...log,
    status: "Acknowledged",
    acknowledged: true,
  }));
  res.json({ success: true, logs: store.emergencyLogs });
});

// Location
router.post("/location/update", (req, res) => {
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
    addressBn:
      addressBn || `${Number(latitude).toFixed(4)}° উত্তর, ${Number(longitude).toFixed(4)}° পূর্ব`,
    timestamp: new Date().toISOString(),
    batteryLevel:
      batteryLevel !== undefined ? Number(batteryLevel) : store.lastKnownLocation?.batteryLevel,
  };

  res.json({ success: true, location: store.lastKnownLocation });
});

router.get("/location/last-known", (req, res) => {
  const store = getUserStore(getUserId(req));
  if (!store.lastKnownLocation) {
    return res.status(404).json({ error: "No location history available for senior yet." });
  }

  res.json({
    success: true,
    privacyGuarded: true,
    accessLevel: "Authorized Family Portal",
    location: store.lastKnownLocation,
  });
});

// Mood trends
router.get("/mood/trends", (req, res) => {
  const store = getUserStore(getUserId(req));
  res.json(store.moodTrends || []);
});

export default router;
