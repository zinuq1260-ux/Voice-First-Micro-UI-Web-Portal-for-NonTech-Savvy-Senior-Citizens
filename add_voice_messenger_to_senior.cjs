const fs = require('fs');
let code = fs.readFileSync('src/components/SeniorDashboard.tsx', 'utf8');

// Update imports
if (!code.includes('VoiceMessenger')) {
  code = code.replace(
    "import { Medicine, Reminder, Contact, Language, VoiceGender, User } from '../types';",
    "import { Medicine, Reminder, Contact, Language, VoiceGender, User } from '../types';\nimport { VoiceMessenger } from './VoiceMessenger';"
  );
  code = code.replace(
    "Globe, Search, X, PhoneCall",
    "Globe, Search, X, PhoneCall, MessageCircle"
  );
}

// Add state for VoiceMessenger
code = code.replace(
  "const [voiceSearchFeedback, setVoiceSearchFeedback] = useState<string | null>(null);",
  "const [voiceSearchFeedback, setVoiceSearchFeedback] = useState<string | null>(null);\n  const [showVoiceMessages, setShowVoiceMessages] = useState(false);"
);

// Add Button for Voice Messenger
const voiceMessagesButton = `
          {/* Voice Messages Button */}
          <button 
            onClick={() => setShowVoiceMessages(true)}
            className="p-3 sm:p-5 lg:p-6 rounded-3xl bg-blue-100 dark:bg-blue-900 border-2 border-blue-300 dark:border-blue-700 flex flex-col items-center justify-center gap-2 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors shadow-lg active:scale-95 group relative"
          >
            <div className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg animate-bounce">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div className="w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <MessageCircle className="w-6 h-6 sm:w-8 sm:h-8 lg:w-10 lg:h-10" />
            </div>
            <span className="font-bold text-center leading-tight text-blue-900 dark:text-blue-100">
              {language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}
            </span>
          </button>
`;

code = code.replace(
  "          {/* SOS Button */}",
  voiceMessagesButton + "\n          {/* SOS Button */}"
);

// Add Modal render
const voiceMessagesModal = `
      {/* Voice Messages Modal */}
      {showVoiceMessages && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6 backdrop-blur-sm animate-in fade-in zoom-in duration-300">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl h-[90vh] rounded-[32px] overflow-hidden flex flex-col shadow-2xl relative">
            <button 
              onClick={() => setShowVoiceMessages(false)}
              className="absolute top-4 right-4 z-50 w-12 h-12 rounded-full bg-red-100 text-red-600 hover:bg-red-200 flex items-center justify-center transition-colors shadow-lg"
            >
              <X className="w-6 h-6 font-bold" />
            </button>
            <div className="flex-1 overflow-hidden pt-12 p-4">
              <VoiceMessenger role="senior" language={language} />
            </div>
          </div>
        </div>
      )}
`;

code = code.replace(
  "      {/* Settings Modal */}",
  voiceMessagesModal + "\n      {/* Settings Modal */}"
);

fs.writeFileSync('src/components/SeniorDashboard.tsx', code);
