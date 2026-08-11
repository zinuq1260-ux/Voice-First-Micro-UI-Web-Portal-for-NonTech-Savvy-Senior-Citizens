const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceCompanionModal.tsx', 'utf8');

code = code.replace(
  "const wsUrl = `${protocol}//${window.location.host}/api/live-ws`;",
  "const token = localStorage.getItem('carevoice_token');\n    const wsUrl = `${protocol}//${window.location.host}/api/live-ws?token=${token || ''}`;"
);

fs.writeFileSync('src/components/VoiceCompanionModal.tsx', code);
