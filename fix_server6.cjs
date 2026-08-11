const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// Fix Type import
if (!code.includes('import { GoogleGenAI, LiveServerMessage, Modality, Type }')) {
  code = code.replace(
    'import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";',
    'import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";'
  );
}

// Check if Type import is still missing (maybe there was another variant of it)
if (!code.includes('Type } from "@google/genai"')) {
   code = 'import { Type } from "@google/genai";\n' + code;
}

// Fix userId
code = code.replace(/const store = getUserStore\(userId\);/g, 'const store = getUserStore("shared-senior-123");');

// Fix moodTrends duplication at line 92
code = code.replace(/moodTrends:\s*\[\],\n\s*moodTrends:\s*\[\],/g, 'moodTrends: [],');
code = code.replace(/emergencyLogs:\s*\[\],moodTrends:\s*\[\],\n\s*moodTrends:\s*\[\],/g, 'emergencyLogs: [],\n      moodTrends: [],');

fs.writeFileSync('server.ts', code);
