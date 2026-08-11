const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  'app.get("/api/voice-messages", (req, res) => {\n  const userId = getUserId(req);\n  const store = getUserStore(userId);',
  'app.get("/api/voice-messages", (req, res) => {\n  const userId = getUserId(req);\n  const store = getUserStore("shared-senior-123");'
);

code = code.replace(
  'app.post("/api/voice-messages", (req, res) => {\n  const userId = getUserId(req);\n  const { audioData, sender } = req.body;\n  if (!audioData) return res.status(400).json({ error: "Audio data is required" });\n  \n  const store = getUserStore(userId);',
  'app.post("/api/voice-messages", (req, res) => {\n  const userId = getUserId(req);\n  const { audioData, sender } = req.body;\n  if (!audioData) return res.status(400).json({ error: "Audio data is required" });\n  \n  const store = getUserStore("shared-senior-123");'
);

code = code.replace(
  'app.put("/api/voice-messages/:id/read", (req, res) => {\n  const userId = getUserId(req);\n  const store = getUserStore(userId);',
  'app.put("/api/voice-messages/:id/read", (req, res) => {\n  const userId = getUserId(req);\n  const store = getUserStore("shared-senior-123");'
);

fs.writeFileSync('server.ts', code);
