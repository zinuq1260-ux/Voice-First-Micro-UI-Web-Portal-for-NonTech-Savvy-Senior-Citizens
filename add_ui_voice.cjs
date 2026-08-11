const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

code = code.replace(
  "import { Mic, Square, Play, Check, CheckCheck, Clock, Send, Volume2 } from 'lucide-react';",
  "import { Mic, Square, Play, Check, CheckCheck, Clock, Send, Volume2, AlertCircle, RefreshCw } from 'lucide-react';"
);

const errorUI = `
      {/* Error Log */}
      {errorLog && (
        <div className="mx-4 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm font-medium flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1">
             <p>{language === 'bn' ? 'সমস্যা হয়েছে:' : 'Error:'} {errorLog}</p>
             <button onClick={() => setErrorLog(null)} className="text-xs font-bold underline mt-1 cursor-pointer hover:text-red-800">{language === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}</button>
          </div>
        </div>
      )}
      
      {/* Message List */}
`;

code = code.replace(
  "{/* Message List */}",
  errorUI
);

const failedMessagesUI = `
        {failedMessages.map(msg => (
          <div key={msg.id} className="flex justify-end opacity-80">
            <div className="max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-100">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    const audio = new Audio(msg.audioData);
                    audio.play();
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform bg-white dark:bg-slate-700 text-red-600"
                >
                  <Play className="w-5 h-5 ml-1" />
                </button>
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-bold text-red-700 dark:text-red-400">
                      {language === 'bn' ? 'পাঠানো ব্যর্থ হয়েছে' : 'Failed to send'}
                    </span>
                  </div>
                  <div className="text-xs opacity-70 mb-2 truncate max-w-[120px]">{msg.errorMsg}</div>
                </div>
              </div>
              <div className="flex justify-end mt-1 border-t border-red-200 dark:border-red-800/50 pt-2">
                <button 
                  onClick={() => sendVoiceMessage(msg.audioData)}
                  className="flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {language === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
                </button>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
`;

code = code.replace(
  "<div ref={messagesEndRef} />",
  failedMessagesUI
);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
