const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

code = code.replace(
  "Trash2 } from 'lucide-react';",
  "Trash2, Archive, ArchiveRestore } from 'lucide-react';"
);

const stateToAdd = `  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');`;

code = code.replace(
  "const [recordingTime, setRecordingTime] = useState(0);",
  "const [recordingTime, setRecordingTime] = useState(0);\n" + stateToAdd
);

const archiveFuncs = `
  const archiveMessage = async (id: string, archive: boolean) => {
    try {
      const token = localStorage.getItem('carevoice_token');
      await fetch(\`/api/voice-messages/\${id}/\${archive ? 'archive' : 'unarchive'}\`, {
        method: 'PUT',
        headers: token ? { 'Authorization': \`Bearer \${token}\` } : {}
      });
      fetchMessages();
    } catch (err) {
      console.error(err);
    }
  };
`;

code = code.replace(
  "const deleteMessage = async (id: string) => {",
  archiveFuncs + "\n  const deleteMessage = async (id: string) => {"
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
