const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// replace the toolResponse part with ts-ignore
code = code.replace(
  'session.sendRealtimeInput([{',
  '// @ts-ignore\nsession.sendRealtimeInput([{'
);

code = code.replace(
  'emergencyLogs: [],',
  'emergencyLogs: [],\nmoodTrends: [],'
);

fs.writeFileSync('server.ts', code);
