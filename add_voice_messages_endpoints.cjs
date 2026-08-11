const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// Add voiceMessages to UserDataStore
code = code.replace(
  'moodTrends: any[];',
  'moodTrends: any[];\n  voiceMessages: any[];'
);

code = code.replace(
  'moodTrends: [],',
  'moodTrends: [], voiceMessages: [],'
);

code = code.replace(
  'moodTrends: [] };',
  'moodTrends: [], voiceMessages: [] };'
);

// Add endpoints
const endpoints = `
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
    sender: sender || 'senior',
    audioData: audioData,
    timestamp: new Date().toISOString(),
    read: false
  };
  
  store.voiceMessages.push(newMsg);
  saveDbToDisk();
  res.json(newMsg);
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
`;

code = code.replace(
  '// User-isolated API endpoints',
  '// User-isolated API endpoints\n' + endpoints
);

fs.writeFileSync('server.ts', code);
