const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const archiveEndpoint = `
app.put("/api/voice-messages/:id/archive", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore("shared-senior-123");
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
  const store = getUserStore("shared-senior-123");
  if (!store.voiceMessages) store.voiceMessages = [];
  
  const msg = store.voiceMessages.find(m => m.id === req.params.id);
  if (msg) {
    msg.archived = false;
    saveDbToDisk();
  }
  res.json({ success: true });
});
`;

code = code.replace(
  'app.delete("/api/voice-messages/:id", (req, res) => {',
  archiveEndpoint + '\napp.delete("/api/voice-messages/:id", (req, res) => {'
);
fs.writeFileSync('server.ts', code);
