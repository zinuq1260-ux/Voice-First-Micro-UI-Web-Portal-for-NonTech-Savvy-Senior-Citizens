const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

// Replace state
code = code.replace(
  "const [messages, setMessages] = useState<VoiceMessage[]>([]);",
  `const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [failedMessages, setFailedMessages] = useState<{id: string, audioData: string, timestamp: string, errorMsg: string}[]>([]);
  const [errorLog, setErrorLog] = useState<string | null>(null);`
);

// Update sendVoiceMessage
code = code.replace(
  /const sendVoiceMessage = async \(audioData: string\) => \{[\s\S]*?catch \(err\) \{[\s\S]*?console.error\(err\);\n    \}\n  \};/,
  `const sendVoiceMessage = async (audioData: string) => {
    try {
      setErrorLog(null);
      if (!audioData) throw new Error("Audio data is empty");
      
      const token = localStorage.getItem('carevoice_token');
      const res = await fetch('/api/voice-messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': \`Bearer \${token}\` } : {})
        },
        body: JSON.stringify({ audioData, sender: role })
      });
      
      if (!res.ok) {
        let errMsg = \`HTTP Error \${res.status}\`;
        try {
           const errData = await res.json();
           if (errData.error) errMsg = errData.error;
        } catch(e) {}
        throw new Error(errMsg);
      }
      
      setFailedMessages(prev => prev.filter(m => m.audioData !== audioData));
      fetchMessages();
    } catch (err: any) {
      console.error("Send error:", err);
      setErrorLog(err.message || "Network error");
      setFailedMessages(prev => {
        if (prev.find(m => m.audioData === audioData)) return prev;
        return [...prev, {
          id: 'failed-' + Date.now(),
          audioData,
          timestamp: new Date().toISOString(),
          errorMsg: err.message || "Network error"
        }];
      });
    }
  };`
);

// Update startRecording error handling
code = code.replace(
  /alert\(language === 'bn' \? "মাইক্রোফোন অ্যাক্সেস করতে সমস্যা হয়েছে।" : "Could not access microphone."\);/,
  `setErrorLog(language === 'bn' ? "মাইক্রোফোন অ্যাক্সেস করতে সমস্যা হয়েছে: " + err.message : "Microphone access error: " + err.message);`
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
