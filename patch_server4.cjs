const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /store.lastKnownLocation = {\n    latitude:/g,
  "store.lastKnownLocation = {\n    userId,\n    latitude:"
);

fs.writeFileSync('server.ts', code);
