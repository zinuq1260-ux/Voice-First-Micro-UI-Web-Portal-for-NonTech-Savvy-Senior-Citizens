const fs = require('fs');
let code = fs.readFileSync('src/components/FamilyPortal.tsx', 'utf8');

const stateInsertion = `
  const [moodTrends, setMoodTrends] = useState<any[]>([]);
  useEffect(() => {
    const token = localStorage.getItem('carevoice_token');
    fetch('/api/mood/trends', {
      headers: token ? { 'Authorization': \`Bearer \${token}\`, 'x-family-access': 'true' } : { 'x-family-access': 'true' }
    })
      .then(res => res.json())
      .then(data => setMoodTrends(data))
      .catch(err => console.error(err));
  }, []);
`;

code = code.replace(
  "const [activeTab, setActiveTab] = useState<'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts'>('overview');",
  "const [activeTab, setActiveTab] = useState<'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts'>('overview');" + stateInsertion
);

fs.writeFileSync('src/components/FamilyPortal.tsx', code);
