const fs = require('fs');
let code = fs.readFileSync('src/components/FamilyPortal.tsx', 'utf8');

const tabButton = `
        <button
          onClick={() => setActiveTab('messages')}
          className={\`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 \${activeTab === 'messages' ? 'bg-blue-600 text-white shadow' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}\`}
        >
          <Mic className="w-4 h-4" />
          <span>{language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}</span>
        </button>
      </div>`;

code = code.replace(
  "<span>{language === 'bn' ? 'সতর্কতা হিস্ট্রি' : 'SOS & Alerts'} ({emergencyLogs.length})</span>\n        </button>\n      </div>",
  "<span>{language === 'bn' ? 'সতর্কতা হিস্ট্রি' : 'SOS & Alerts'} ({emergencyLogs.length})</span>\n        </button>\n" + tabButton
);

fs.writeFileSync('src/components/FamilyPortal.tsx', code);
