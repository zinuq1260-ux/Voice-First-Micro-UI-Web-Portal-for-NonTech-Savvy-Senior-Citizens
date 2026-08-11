const fs = require('fs');
let code = fs.readFileSync('src/components/SeniorDashboard.tsx', 'utf8');

const modalCode = `
      {showVoiceMessages && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg h-[80vh] relative bg-white dark:bg-slate-900 rounded-3xl shadow-2xl flex flex-col">
            <button
              onClick={() => setShowVoiceMessages(false)}
              className="absolute -top-4 -right-4 w-10 h-10 bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-full flex items-center justify-center shadow-xl border border-slate-200 dark:border-slate-700 z-10 cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
            <VoiceMessenger role="senior" language={language} />
          </div>
        </div>
      )}
    </div>
  );
};
`;

code = code.replace(
  '    </div>\n  );\n};',
  modalCode
);

fs.writeFileSync('src/components/SeniorDashboard.tsx', code);
