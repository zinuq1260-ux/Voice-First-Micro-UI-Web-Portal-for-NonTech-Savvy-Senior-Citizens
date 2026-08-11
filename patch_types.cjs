const fs = require('fs');
let code = fs.readFileSync('src/types.ts', 'utf8');
code = code.replace(
  "  read: boolean;\n}",
  "  read: boolean;\n  archived?: boolean;\n}"
);
fs.writeFileSync('src/types.ts', code);
