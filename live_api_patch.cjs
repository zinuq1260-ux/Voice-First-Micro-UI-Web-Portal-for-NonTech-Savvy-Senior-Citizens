const fs = require('fs');

let serverCode = fs.readFileSync('server.ts', 'utf8');

const liveApiConfigStart = serverCode.indexOf('config: {');
if (liveApiConfigStart !== -1) {
    const replacement = `config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } },
          },
          tools: [{
            functionDeclarations: [{
              name: "log_senior_mood",
              description: "Log the senior's mood based on their voice and words during the conversation.",
              parameters: {
                type: "OBJECT",
                properties: {
                  sentiment: { type: "STRING", description: "One of: Happy, Neutral, Sad, Anxious, Angry" },
                  score: { type: "INTEGER", description: "Score from 1 (extremely negative) to 100 (extremely positive)" }
                },
                required: ["sentiment", "score"]
              }
            }]
          }],
          systemInstruction: \`You are CareVoice AI, a compassionate, warm, human-like virtual caregiver for senior citizens in Bangladesh.
Your tone is extremely polite, respectful, warm, reassuring, and clear.
LANGUAGE RULE:
You MUST speak in pure, elegant, polite, and natural Bengali (বিশুদ্ধ, মার্জিত ও মিষ্টি বাংলা ভাষা).
Always address the senior respectfully as 'আপনি'.
Use simple, clear Bengali sentences so the elderly user can hear and understand easily without confusion.
Keep responses short, soothing, and direct.
IMPORTANT: Whenever you detect a distinct mood from the user's voice or words, silently call the 'log_senior_mood' tool to track their emotional state. Call this at least once per session.\`,
        },`;

    serverCode = serverCode.replace(/config: \{[\s\S]*?\},/m, replacement);
    
    // Now replace onmessage
    const onmessageRegex = /onmessage: \(message: LiveServerMessage\) => \{([\s\S]*?)\},/m;
    const onmessageMatch = serverCode.match(onmessageRegex);
    
    if (onmessageMatch) {
       const newOnMessage = `onmessage: (message: LiveServerMessage) => {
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
          },`;
          
       serverCode = serverCode.replace(onmessageRegex, newOnMessage);
    }
    
    fs.writeFileSync('server.ts', serverCode);
    console.log("Patched server.ts successfully");
}
