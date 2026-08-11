const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

code = code.replace(
  '      .catch(console.error);',
  '      .catch(err => {\n        console.error(err);\n        // Only set error if not already showing one to avoid spam\n        setErrorLog(prev => prev ? prev : "Failed to sync messages");\n      });'
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
