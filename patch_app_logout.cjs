const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(
  "  const checkEmergencyStatus = async () => {\n    try {",
  "  const checkEmergencyStatus = async () => {\n    if (!authToken) return;\n    try {"
);

code = code.replace(
  "  const updateSeniorLocation = async () => {\n    if (role !== 'senior') return;\n    try {",
  "  const updateSeniorLocation = async () => {\n    if (role !== 'senior' || !authToken) return;\n    try {"
);

code = code.replace(
  "  const fetchLastKnownLocation = async () => {\n    if (role !== 'family') return;\n    try {",
  "  const fetchLastKnownLocation = async () => {\n    if (role !== 'family' || !authToken) return;\n    try {"
);

code = code.replace(
  "  const loadUserData = (tokenToUse?: string) => {\n    const headers: Record<string, string> = {};",
  "  const loadUserData = (tokenToUse?: string) => {\n    const headers: Record<string, string> = {};\n    if (!tokenToUse && !authToken) return;"
);

code = code.replace(
  "    const checkVoiceMessages = async () => {\n      try {",
  "    const checkVoiceMessages = async () => {\n      if (!authToken) return;\n      try {"
);

const logoutReplacement = `  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error(err);
    }
    setUser(null);
    setAuthToken(null);
    localStorage.removeItem('carevoice_user');
    localStorage.removeItem('carevoice_token');
    setMedicines([]);
    setReminders([]);
    setContacts([]);
    setEmergencyLogs([]);
    setUnreadVoiceCount(0);
    setActiveEmergencyAlert(null);
    setLocationError(null);
    setLocationRecord(null);
  };`;

code = code.replace(
  /  const handleLogout = async \(\) => {[\s\S]*?  };/,
  logoutReplacement
);

fs.writeFileSync('src/App.tsx', code);
