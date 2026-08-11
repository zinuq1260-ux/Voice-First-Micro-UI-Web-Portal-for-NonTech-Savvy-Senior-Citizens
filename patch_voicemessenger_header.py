import re

with open('src/components/VoiceMessenger.tsx', 'r', encoding='utf-8') as f:
    code = f.read()

# Replace the header section
old_header = r"""      {/\* Header \*/}
      <div className={`p-4 sm:p-5 \${isSenior \? 'bg-teal-600' : 'bg-slate-50 dark:bg-slate-800'} border-b border-slate-200 dark:border-slate-700 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center \${isSenior \? 'bg-white/20' : 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400'}`}>
            <Volume2 className="w-5 h-5 text-current" />
          </div>
          <h3 className={`font-bold text-lg sm:text-xl \${isSenior \? 'text-white' : 'text-slate-800 dark:text-white'}`}>
            {language === 'bn' 
              \? (isSenior \? 'ভয়েস মেসেজ' : 'Family Voice Inbox') 
              : 'Voice Messages'}
          </h3>
        </div>
      </div>"""

new_header = """      {/* Header */}
      <div className={`p-4 sm:p-5 ${isSenior ? 'bg-teal-600' : 'bg-slate-50 dark:bg-slate-800'} border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isSenior ? 'bg-white/20' : 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400'}`}>
            <Volume2 className="w-5 h-5 text-current" />
          </div>
          <h3 className={`font-bold text-lg sm:text-xl ${isSenior ? 'text-white' : 'text-slate-800 dark:text-white'}`}>
            {language === 'bn' 
              ? (isSenior ? 'ভয়েস মেসেজ' : 'Family Voice Inbox') 
              : 'Voice Messages'}
          </h3>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Tabs for Active / Archived */}
          <div className="flex bg-black/10 dark:bg-white/10 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('active')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors ${viewMode === 'active' ? (isSenior ? 'bg-white text-teal-600 shadow-sm' : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm') : (isSenior ? 'text-white hover:bg-white/10' : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800')}`}
            >
              {language === 'bn' ? 'অ্যাক্টিভ' : 'Active'}
            </button>
            <button
              onClick={() => setViewMode('archived')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors flex items-center gap-1 ${viewMode === 'archived' ? (isSenior ? 'bg-white text-teal-600 shadow-sm' : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm') : (isSenior ? 'text-white hover:bg-white/10' : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800')}`}
            >
              <Archive className="w-4 h-4" />
              {language === 'bn' ? 'আর্কাইভ' : 'Archived'}
            </button>
          </div>
          
          <button
            onClick={generateSummary}
            disabled={isSummarizing || messages.length === 0}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-sm transition-all ${
              isSenior 
                ? 'bg-white/20 hover:bg-white/30 text-white'
                : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-900/50 dark:hover:bg-indigo-900/80 dark:text-indigo-300'
            } ${(isSummarizing || messages.length === 0) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}`}
          >
            <Sparkles className={`w-4 h-4 ${isSummarizing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {language === 'bn' ? (isSummarizing ? 'সারসংক্ষেপ...' : 'সারসংক্ষেপ') : (isSummarizing ? 'Summarizing...' : 'Summarize')}
            </span>
          </button>
        </div>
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
"""

if re.search(old_header, code):
    code = re.sub(old_header, new_header, code)
    print("Header replaced")
else:
    print("Header not found")

with open('src/components/VoiceMessenger.tsx', 'w', encoding='utf-8') as f:
    f.write(code)
