const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const summaryEndpoint = `
app.get("/api/voice-messages/summary", async (req, res) => {
  const userId = getUserId(req);
  const store = getUserStore("shared-senior-123");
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
      parts.push({ text: \`[Message from \${msg.sender === 'senior' ? 'Senior' : 'Family Member'}]\` });
      
      if (msg.audioData) {
        // extract base64 data and mime type
        const match = msg.audioData.match(/^data:(audio\\/[a-zA-Z0-9.-]+);base64,(.*)$/);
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
      model: "gemini-3.1-pro-preview",
      contents: parts
    });
    
    return res.json({ summary: response.text });
  } catch (err: any) {
    console.error("Error summarizing voice messages:", err);
    return res.status(500).json({ error: "Failed to generate summary: " + (err.message || "Unknown error") });
  }
});
`;

code = code.replace(
  'app.put("/api/voice-messages/:id/read"',
  summaryEndpoint + '\napp.put("/api/voice-messages/:id/read"'
);

fs.writeFileSync('server.ts', code);
