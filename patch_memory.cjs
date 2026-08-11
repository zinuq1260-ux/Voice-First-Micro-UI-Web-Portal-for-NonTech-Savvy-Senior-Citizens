const fs = require('fs');
let code = fs.readFileSync('src/components/AIMemoryModal.tsx', 'utf8');

const getAuth = "const token = localStorage.getItem('carevoice_token');\n      const headers = token ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };"

code = code.replace(
  "fetch('/api/memories')",
  "const token = localStorage.getItem('carevoice_token');\n      fetch('/api/memories', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })"
);

code = code.replace(
  "headers: { 'Content-Type': 'application/json' }",
  "headers: { 'Content-Type': 'application/json', ...(localStorage.getItem('carevoice_token') ? { 'Authorization': `Bearer ${localStorage.getItem('carevoice_token')}` } : {}) }"
);

code = code.replace(
  "await fetch(`/api/memories/${id}`, { method: 'DELETE' });",
  "const token = localStorage.getItem('carevoice_token');\n      await fetch(`/api/memories/${id}`, { \n        method: 'DELETE',\n        headers: token ? { 'Authorization': `Bearer ${token}` } : {}\n      });"
);

fs.writeFileSync('src/components/AIMemoryModal.tsx', code);
