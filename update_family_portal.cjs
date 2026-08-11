const fs = require('fs');
let code = fs.readFileSync('src/components/FamilyPortal.tsx', 'utf8');

// Update imports
if (!code.includes('VoiceMessenger')) {
  code = code.replace(
    "import { Medicine, Contact, Reminder, EmergencyLog, LocationRecord, Language } from '../types';",
    "import { Medicine, Contact, Reminder, EmergencyLog, LocationRecord, Language } from '../types';\nimport { VoiceMessenger } from './VoiceMessenger';"
  );
  code = code.replace(
    "import { Users, Shield, Pill, Calendar, Phone, Plus, AlertTriangle, CheckCircle, Bell, FileText, Trash2, Edit3, Clock, HeartPulse, MapPin, Navigation, Locate, Lock, ShieldCheck, RefreshCw, ExternalLink, Compass, Volume2, VolumeX } from 'lucide-react';",
    "import { Users, Shield, Pill, Calendar, Phone, Plus, AlertTriangle, CheckCircle, Bell, FileText, Trash2, Edit3, Clock, HeartPulse, MapPin, Navigation, Locate, Lock, ShieldCheck, RefreshCw, ExternalLink, Compass, Volume2, VolumeX, Mic } from 'lucide-react';"
  );
}

// Add 'messages' to activeTab state
code = code.replace(
  "useState<'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts'>('overview');",
  "useState<'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts' | 'messages'>('overview');"
);

// Add tab button
const tabButton = `
          <button 
            onClick={() => setActiveTab('messages')}
            className={\`pb-4 px-2 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap \${activeTab === 'messages' ? 'border-teal-500 text-teal-600' : 'border-transparent text-slate-500 hover:text-slate-700'}\`}
          >
            <Mic className="w-4 h-4" />
            {language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}
          </button>
`;
code = code.replace(
  "</nav>\n        </div>\n      </div>",
  tabButton + "</nav>\n        </div>\n      </div>"
);

// Render VoiceMessenger when activeTab === 'messages'
const messagesView = `
      {/* Tab: Voice Messages */}
      {activeTab === 'messages' && (
        <div className="h-[600px] max-w-2xl mx-auto">
          <VoiceMessenger role="family" language={language} />
        </div>
      )}
`;

code = code.replace(
  "      {/* Tab 2: GPS Safety Location Tracker */}",
  messagesView + "\n      {/* Tab 2: GPS Safety Location Tracker */}"
);

fs.writeFileSync('src/components/FamilyPortal.tsx', code);
