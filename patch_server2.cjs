const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const oldAuth = `  if (!token || token === 'default-guest-user' || token === 'null') {
    // Fallback to guest mode for preview testing
    (req as any).storeId = 'shared-senior-123';
    return next();
  }

  const user = users.find(u => u.id === token);
  if (!user) {
    // Fallback to guest mode for invalid tokens as well
    (req as any).storeId = 'shared-senior-123';
    return next();
  }`;

const newAuth = `  if (!token || token === 'default-guest-user' || token === 'null') {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const user = users.find(u => u.id === token);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }`;

code = code.replace(oldAuth, newAuth);
fs.writeFileSync('server.ts', code);
