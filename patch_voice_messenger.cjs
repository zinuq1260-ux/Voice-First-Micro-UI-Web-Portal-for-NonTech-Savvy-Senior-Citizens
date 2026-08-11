const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

// Update imports
code = code.replace(
  "AlertCircle, RefreshCw, Sparkles } from 'lucide-react';",
  "AlertCircle, RefreshCw, Sparkles, Trash2 } from 'lucide-react';"
);

// Add deleteMessage function
const deleteFunc = `
  const deleteMessage = async (id: string) => {
    try {
      const token = localStorage.getItem('carevoice_token');
      await fetch(\`/api/voice-messages/\${id}\`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': \`Bearer \${token}\` } : {}
      });
      fetchMessages();
    } catch (err) {
      console.error(err);
    }
  };

  const playMessage = `;

code = code.replace("  const playMessage = ", deleteFunc);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
