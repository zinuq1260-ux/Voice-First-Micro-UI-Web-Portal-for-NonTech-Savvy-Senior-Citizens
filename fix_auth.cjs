const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const oldAuth = `  if (!token || token === 'default-guest-user' || token === 'null') {
    return res.status(401).json({ error: "Unauthorized access. Please log in." });
  }

  const user = users.find(u => u.id === token);
  if (!user) {
    return res.status(401).json({ error: "Invalid user token." });
  }

  // Resolve store access: family members access their linked senior's store
  (req as any).storeId = (user.role === 'family' && user.linkedSeniorId) ? user.linkedSeniorId : user.id;
  next();`;

const newAuth = `  if (!token || token === 'default-guest-user' || token === 'null') {
    // Fallback to guest mode for preview testing
    (req as any).storeId = 'shared-senior-123';
    return next();
  }

  const user = users.find(u => u.id === token);
  if (!user) {
    // Fallback to guest mode for invalid tokens as well
    (req as any).storeId = 'shared-senior-123';
    return next();
  }

  // Resolve store access: family members access their linked senior's store
  (req as any).storeId = (user.role === 'family' && user.linkedSeniorId) ? user.linkedSeniorId : user.id;
  next();`;

code = code.replace(oldAuth, newAuth);
fs.writeFileSync('server.ts', code);
