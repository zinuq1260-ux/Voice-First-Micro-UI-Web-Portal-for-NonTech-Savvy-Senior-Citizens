const fs = require('fs');
let code = fs.readFileSync('src/components/FamilyPortal.tsx', 'utf8');

code = code.replace(
  "  onClearAllData: () => void;",
  "  onClearAllData: () => void;\n  unreadVoiceCount?: number;"
);

code = code.replace(
  "  onClearAllData\n}) => {",
  "  onClearAllData,\n  unreadVoiceCount = 0\n}) => {"
);

const oldVoiceTabBtn = `<button
          onClick={() => setActiveTab('messages')}
          className={\`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 \${activeTab === 'messages' ? 'bg-blue-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}\`}
        >
          <Mic className="w-4 h-4" />
          <span>{language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}</span>
        </button>`;

const newVoiceTabBtn = `<button
          onClick={() => setActiveTab('messages')}
          className={\`relative px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 \${activeTab === 'messages' ? 'bg-blue-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}\`}
        >
          <Mic className="w-4 h-4" />
          <span>{language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}</span>
          {unreadVoiceCount > 0 && (
             <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center border border-white dark:border-slate-800 animate-pulse">
               {unreadVoiceCount}
             </div>
          )}
        </button>`;

code = code.replace(oldVoiceTabBtn, newVoiceTabBtn);

fs.writeFileSync('src/components/FamilyPortal.tsx', code);
