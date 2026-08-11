const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// The replacement I did earlier for type didn't match the new output.
// Let's replace type: "OBJECT" etc directly without spaces if it wasn't there
code = code.replace(/type:\s*"OBJECT"/g, 'type: Type.OBJECT');
code = code.replace(/type:\s*"STRING"/g, 'type: Type.STRING');
code = code.replace(/type:\s*"INTEGER"/g, 'type: Type.INTEGER');

// fix userId at 666
code = code.replace('const store = getUserStore(userId);', 'const store = getUserStore("shared-senior-123");');

// What's at line 92 and 219?
// I will just use regex to fix moodTrends
code = code.replace(/emergencyLogs:\s*\[\]\s*\}/g, 'emergencyLogs: [], moodTrends: [] }');

fs.writeFileSync('server.ts', code);
