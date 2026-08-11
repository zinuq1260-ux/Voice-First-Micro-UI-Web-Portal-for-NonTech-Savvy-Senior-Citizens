const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  "interface LocationRecord {\n  latitude: number;",
  "interface LocationRecord {\n  userId?: string;\n  latitude: number;"
);

fs.writeFileSync('server.ts', code);
