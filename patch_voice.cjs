const fs = require('fs');

let voiceCode = fs.readFileSync('src/components/VoiceCompanionModal.tsx', 'utf8');

const targetStr = `    setLoading(true);

    // Immediate check on user query for quick response`;
    
const replacement = `    setLoading(true);

    // Mood tracking for text interactions
    if (query) {
      try {
        const token = localStorage.getItem('carevoice_token');
        fetch('/api/mood/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': \`Bearer \${token}\` } : {})
          },
          body: JSON.stringify({ text: query })
        }).catch(err => console.error("Mood analysis failed:", err));
      } catch(e) {}
    }

    // Immediate check on user query for quick response`;

voiceCode = voiceCode.replace(targetStr, replacement);
fs.writeFileSync('src/components/VoiceCompanionModal.tsx', voiceCode);
console.log("Patched VoiceCompanionModal.tsx");
