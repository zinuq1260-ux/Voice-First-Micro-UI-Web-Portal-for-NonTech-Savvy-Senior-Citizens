const fs = require('fs');
let code = fs.readFileSync('src/components/VoiceMessenger.tsx', 'utf8');

const oldCheckmarks = `                  <div className="flex justify-end mt-1">
                    {isMine && (
                      msg.read ? <CheckCheck className="w-4 h-4 text-blue-500" /> : <Check className="w-4 h-4 opacity-50" />
                    )}
                  </div>`;

const newCheckmarksAndTrash = `                  <div className="flex justify-between items-center mt-2 border-t border-black/5 dark:border-white/5 pt-1">
                    <button
                      onClick={() => deleteMessage(msg.id)}
                      className="flex items-center gap-1 text-[10px] font-bold opacity-60 hover:opacity-100 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      {isMine ? (language === 'bn' ? 'আনসেন্ড করুন' : 'Unsend') : (language === 'bn' ? 'ডিলিট করুন' : 'Delete')}
                    </button>
                    <div className="flex items-center">
                      {isMine && (
                        msg.read ? <CheckCheck className="w-4 h-4 text-blue-500" /> : <Check className="w-4 h-4 opacity-50" />
                      )}
                    </div>
                  </div>`;

code = code.replace(oldCheckmarks, newCheckmarksAndTrash);
fs.writeFileSync('src/components/VoiceMessenger.tsx', code);
