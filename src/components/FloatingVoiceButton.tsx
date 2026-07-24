import React from 'react';
import { Mic } from 'lucide-react';
import { Language } from '../types';

interface FloatingVoiceButtonProps {
  onOpenVoice: () => void;
  language: Language;
}

export const FloatingVoiceButton: React.FC<FloatingVoiceButtonProps> = ({
  onOpenVoice,
  language
}) => {
  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center justify-center">
      {/* Massive Eye-Catching Circular Mic Icon Button for Senior Citizens */}
      <button
        onClick={onOpenVoice}
        aria-label={language === 'bn' ? 'মাইক্রোফোন - কথা বলুন' : 'Microphone - Talk to CareVoice'}
        title={language === 'bn' ? 'মাইক্রোফোন - কথা বলুন' : 'Microphone - Talk to CareVoice'}
        className="relative group flex items-center justify-center w-20 h-20 sm:w-28 sm:h-28 lg:w-32 lg:h-32 rounded-full bg-gradient-to-tr from-teal-600 via-emerald-500 to-teal-400 text-white shadow-2xl shadow-teal-500/70 hover:scale-110 active:scale-95 transition-all cursor-pointer border-4 sm:border-8 border-white dark:border-slate-800"
      >
        {/* Pulsing Outer Rings */}
        <span className="absolute -inset-2 sm:-inset-3 rounded-full bg-amber-400/50 animate-ping opacity-75" />
        <span className="absolute -inset-4 sm:-inset-5 rounded-full bg-emerald-500/30 animate-pulse" />
        
        {/* Massive Mic Icon */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          <Mic className="w-10 h-10 sm:w-14 sm:h-14 lg:w-16 lg:h-16 animate-pulse drop-shadow-2xl text-white" />
        </div>
      </button>
    </div>
  );
};
