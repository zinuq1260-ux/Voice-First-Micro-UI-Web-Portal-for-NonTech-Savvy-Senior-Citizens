const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Insert state and effect
const stateToAdd = `  const [locationError, setLocationError] = useState<string | null>(null);

  const [unreadVoiceCount, setUnreadVoiceCount] = useState(0);

  useEffect(() => {
    let lastUnreadIds: string[] = [];
    let isInitialFetch = true;

    const checkVoiceMessages = async () => {
      try {
        const res = await fetch('/api/voice-messages', { headers: getAuthHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data)) {
          const unreadMsgs = data.filter(m => !m.read && m.sender !== role);
          setUnreadVoiceCount(unreadMsgs.length);
          
          const currentUnreadIds = unreadMsgs.map(m => m.id);
          const newIds = currentUnreadIds.filter(id => !lastUnreadIds.includes(id));
          
          if (!isInitialFetch && newIds.length > 0) {
             const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
             audio.play().catch(e => console.log('Audio play failed', e));
          }
          lastUnreadIds = currentUnreadIds;
          isInitialFetch = false;
        }
      } catch (err) {}
    };

    checkVoiceMessages();
    const interval = setInterval(checkVoiceMessages, 3000);
    return () => clearInterval(interval);
  }, [role, authToken]);
`;

code = code.replace("  const [locationError, setLocationError] = useState<string | null>(null);", stateToAdd);

// Update SeniorDashboard component
code = code.replace(
  "onCallContact={handleCallContact}",
  "onCallContact={handleCallContact}\n            unreadVoiceCount={unreadVoiceCount}"
);

// Update FamilyPortal component
code = code.replace(
  "onClearAllData={handleClearAllData}",
  "onClearAllData={handleClearAllData}\n            unreadVoiceCount={unreadVoiceCount}"
);

fs.writeFileSync('src/App.tsx', code);
