const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/moodTrends: \[\],\nmoodTrends: \[\],/g, 'moodTrends: [],');
fs.writeFileSync('server.ts', code);
