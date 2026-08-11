const fs = require('fs');
let code = fs.readFileSync('src/components/SeniorDashboard.tsx', 'utf8');

code = code.replace(
  "  onCallContact: (contact: Contact) => void;",
  "  onCallContact: (contact: Contact) => void;\n  unreadVoiceCount?: number;"
);

code = code.replace(
  "  onCallContact\n}) => {",
  "  onCallContact,\n  unreadVoiceCount = 0\n}) => {"
);

const voiceBtnOld = `<button
             onClick={() => setShowVoiceMessages(true)}
             className={\`w-14 h-14 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg border-2 \${highContrast ? 'bg-yellow-400 text-black border-yellow-200' : 'bg-teal-500 text-white border-teal-400/50 hover:bg-teal-400'}\`}
          >
             <MessageCircle className={\`w-6 h-6 \${highContrast ? '' : 'fill-current'}\`} />
          </button>`;

const voiceBtnNew = `<button
             onClick={() => setShowVoiceMessages(true)}
             className={\`relative w-14 h-14 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-lg border-2 \${highContrast ? 'bg-yellow-400 text-black border-yellow-200' : 'bg-teal-500 text-white border-teal-400/50 hover:bg-teal-400'}\`}
          >
             <MessageCircle className={\`w-6 h-6 \${highContrast ? '' : 'fill-current'}\`} />
             {unreadVoiceCount > 0 && (
               <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center border-2 border-slate-900 animate-bounce">
                 {unreadVoiceCount}
               </div>
             )}
          </button>`;

code = code.replace(voiceBtnOld, voiceBtnNew);

fs.writeFileSync('src/components/SeniorDashboard.tsx', code);
