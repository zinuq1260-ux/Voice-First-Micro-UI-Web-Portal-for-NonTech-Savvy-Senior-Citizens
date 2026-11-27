import React, { useState } from 'react';
import { X, Plus, Trash2, Brain } from 'lucide-react';
import { AIMemory, Language } from '../../types';

interface AIMemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  memories?: AIMemory[];
  onAddMemory?: (mem: Pick<AIMemory, 'category' | 'fact' | 'factBn'>) => Promise<void> | void;
  onDeleteMemory?: (id: string) => Promise<void> | void;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
}

export const AIMemoryModal: React.FC<AIMemoryModalProps> = ({
  isOpen,
  onClose,
  language,
  memories = [],
  onAddMemory,
  onDeleteMemory,
  isAuthenticated = false,
  onRequireAuth
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState<'Health' | 'Medication' | 'Preference' | 'Doctor' | 'Family'>('Health');
  const [fact, setFact] = useState('');
  const [factBn, setFactBn] = useState('');

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fact) return;
    if (!isAuthenticated) {
      if (onRequireAuth) onRequireAuth();
      return;
    }

    try {
      if (onAddMemory) {
        await onAddMemory({ category, fact, factBn: factBn || fact });
      }
      setFact('');
      setFactBn('');
      setShowAdd(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAuthenticated) {
      if (onRequireAuth) onRequireAuth();
      return;
    }
    try {
      if (onDeleteMemory) {
        await onDeleteMemory(id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-amber-600 to-orange-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center">
              <Brain className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-black">
                {language === 'bn' ? 'এআই দীর্ঘমেয়াদী স্মৃতি (AI Memory)' : 'CareVoice AI Long-Term Memory'}
              </h3>
              <p className="text-xs text-amber-100">
                {language === 'bn' ? 'আপনার স্বাস্থ্য ও পছন্দসমূহ যা এআই মনে রাখে' : 'Health facts and preferences remembered securely'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          {!isAuthenticated && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {language === 'bn' ? 'স্মৃতি ক্লাউডে সংরক্ষণ করতে গুগল দিয়ে সাইন-ইন করুন।' : 'Sign in with Google to save and sync AI memories.'}
              </p>
              {onRequireAuth && (
                <button
                  onClick={onRequireAuth}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  {language === 'bn' ? 'সাইন-ইন' : 'Sign In'}
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {language === 'bn' ? 'আপনি যেকোনো সময় এই স্মৃতি দেখতে বা মুছে ফেলতে পারেন।' : 'You can view, add or delete what CareVoice AI remembers about you.'}
            </p>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{language === 'bn' ? 'যোগ করুন' : 'Add Memory'}</span>
            </button>
          </div>

          {showAdd && (
            <form onSubmit={handleAddMemory} className="p-5 rounded-2xl bg-amber-50 dark:bg-slate-800 border border-amber-200 dark:border-slate-700 space-y-4">
              <h4 className="font-bold text-slate-800 dark:text-white">Add New Memory Fact</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as any)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                >
                  <option value="Health">Health</option>
                  <option value="Medication">Medication</option>
                  <option value="Preference">Preference</option>
                  <option value="Doctor">Doctor</option>
                  <option value="Family">Family</option>
                </select>
                <input
                  type="text"
                  placeholder="English Fact (e.g. Allergic to penicillin)"
                  value={fact}
                  onChange={e => setFact(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                  required
                />
              </div>
              <input
                type="text"
                placeholder="Bengali Fact (optional)"
                value={factBn}
                onChange={e => setFactBn(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-white font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer"
                >
                  Save Fact
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {memories.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                {language === 'bn' ? 'এখনো কোনো মেমোরি যোগ করা হয়নি।' : 'No saved memories yet.'}
              </div>
            ) : (
              memories.map(mem => (
                <div key={mem.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                        {mem.category}
                      </span>
                      <span className="text-xs text-slate-400">{mem.timestamp}</span>
                    </div>
                    <p className="font-bold text-slate-800 dark:text-white text-base mt-1">{mem.fact}</p>
                    {mem.factBn && <p className="text-xs text-slate-500 dark:text-slate-400">{mem.factBn}</p>}
                  </div>
                  <button
                    onClick={() => handleDelete(mem.id)}
                    className="p-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-800 dark:text-slate-200 font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
