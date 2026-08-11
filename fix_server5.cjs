const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/emergencyLogs: \[\],moodTrends: \[\],\n      moodTrends: \[\],/, 'emergencyLogs: [],\n      moodTrends: [],');
fs.writeFileSync('server.ts', code);
