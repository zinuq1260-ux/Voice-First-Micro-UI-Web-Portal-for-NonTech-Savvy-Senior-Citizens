const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const deleteEndpoint = `
app.delete("/api/voice-messages/:id", (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore("shared-senior-123");
  if (!store.voiceMessages) store.voiceMessages = [];
  
  store.voiceMessages = store.voiceMessages.filter(m => m.id !== req.params.id);
  saveDbToDisk();
  res.json({ success: true });
});
`;

code = code.replace(
  '  res.json({ success: true });\n});',
  '  res.json({ success: true });\n});\n' + deleteEndpoint
);

fs.writeFileSync('server.ts', code);
