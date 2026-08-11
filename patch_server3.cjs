const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /const newMed = { id: Date.now\(\).toString\(\), taken: false, \.\.\.req.body };/g,
  "const newMed = { id: Date.now().toString(), userId, taken: false, ...req.body };"
);

code = code.replace(
  /const newRem = { id: "r" \+ Date.now\(\), completed: false, \.\.\.req.body };/g,
  "const newRem = { id: \"r\" + Date.now(), userId, completed: false, ...req.body };"
);

code = code.replace(
  /const newContact = { id: "c" \+ Date.now\(\), \.\.\.req.body };/g,
  "const newContact = { id: \"c\" + Date.now(), userId, ...req.body };"
);

code = code.replace(
  /const newMem = { id: "m" \+ Date.now\(\), timestamp: new Date\(\).toISOString\(\).split\('T'\)\[0\], \.\.\.req.body };/g,
  "const newMem = { id: \"m\" + Date.now(), userId, timestamp: new Date().toISOString().split('T')[0], ...req.body };"
);

code = code.replace(
  /const log = {\n    id: "e" \+ Date.now\(\),/g,
  "const log = {\n    id: \"e\" + Date.now(),\n    userId,"
);

code = code.replace(
  /const newMsg = {\n    id: Date.now\(\).toString\(\),/g,
  "const newMsg = {\n    id: Date.now().toString(),\n    userId,"
);

fs.writeFileSync('server.ts', code);
