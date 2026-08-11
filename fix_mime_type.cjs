const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

code = code.replace(
  "const blob = new Blob(chunksRef.current, { type: 'audio/webm' });",
  "const blob = new Blob(chunksRef.current, { type: mediaRecorder.mimeType });"
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
