const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

// Update imports
code = code.replace(
  "AlertCircle, RefreshCw } from 'lucide-react';",
  "AlertCircle, RefreshCw, Sparkles } from 'lucide-react';"
);

// Add states and generate function
const stateToAdd = `  const [failedMessages, setFailedMessages] = useState<{id: string, audioData: string, timestamp: string, errorMsg: string}[]>([]);
  const [errorLog, setErrorLog] = useState<string | null>(null);

  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);

  const generateSummary = async () => {
    try {
      setIsSummarizing(true);
      setErrorLog(null);
      const token = localStorage.getItem('carevoice_token');
      const res = await fetch('/api/voice-messages/summary', {
        headers: token ? { 'Authorization': \`Bearer \${token}\` } : {}
      });
      if (!res.ok) throw new Error("Failed to fetch summary");
      const data = await res.json();
      setSummary(data.summary);
    } catch (err: any) {
      setErrorLog(err.message || "Failed to summarize messages");
    } finally {
      setIsSummarizing(false);
    }
  };
`;

code = code.replace(
  "  const [failedMessages, setFailedMessages] = useState<{id: string, audioData: string, timestamp: string, errorMsg: string}[]>([]);\n  const [errorLog, setErrorLog] = useState<string | null>(null);",
  stateToAdd
);

// Add button to header and summary box below header
const headerTarget = `        </div>
      </div>
      
      {/* Error Log */}`;

const headerReplacement = `        </div>
        <button
          onClick={generateSummary}
          disabled={isSummarizing || messages.length === 0}
          className={\`flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-sm transition-all \${
            isSenior 
              ? 'bg-white/20 hover:bg-white/30 text-white'
              : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-900/50 dark:hover:bg-indigo-900/80 dark:text-indigo-300'
          } \${(isSummarizing || messages.length === 0) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}\`}
        >
          <Sparkles className={\`w-4 h-4 \${isSummarizing ? 'animate-spin' : ''}\`} />
          <span className="hidden sm:inline">
            {language === 'bn' ? (isSummarizing ? 'সারসংক্ষেপ তৈরি হচ্ছে...' : 'সারসংক্ষেপ') : (isSummarizing ? 'Summarizing...' : 'Summarize')}
          </span>
        </button>
      </div>

      {/* Summary Box */}
      {summary && (
        <div className="mx-4 mt-4 p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-100">
          <div className="flex items-center justify-between mb-2">
             <div className="flex items-center gap-2 font-bold">
               <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
               <span>{language === 'bn' ? 'এআই সারসংক্ষেপ' : 'AI Summary'}</span>
             </div>
             <button onClick={() => setSummary(null)} className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer">
               {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
             </button>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{summary}</p>
        </div>
      )}
      
      {/* Error Log */}`;

code = code.replace(headerTarget, headerReplacement);

fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
