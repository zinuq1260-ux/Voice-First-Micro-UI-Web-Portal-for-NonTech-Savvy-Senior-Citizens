const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const oldWs = 'wss.on("connection", async (clientWs) => {\n    console.log("Client connected to Gemini Live WebSocket");';
const newWs = `wss.on("connection", async (clientWs, req) => {
    console.log("Client connected to Gemini Live WebSocket");
    const url = new URL(req.url, \`http://\${req.headers.host}\`);
    let userId = url.searchParams.get("token") || "default-guest-user";
    
    // Resolve Family -> Senior linked ID if needed
    const user = users.find(u => u.id === userId);
    if (user && user.role === 'family' && user.linkedSeniorId) {
      userId = user.linkedSeniorId;
    }
`;

code = code.replace(oldWs, newWs);
fs.writeFileSync('server.ts', code);
