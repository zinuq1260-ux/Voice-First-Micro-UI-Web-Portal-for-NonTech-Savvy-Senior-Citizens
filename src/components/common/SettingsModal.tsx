import React, { useState } from 'react';
import { X, Volume2, VolumeX, Type, Sun, Moon, Globe, Volume1, Sparkles, Check, Play, Shield, Sliders, UserCheck, User } from 'lucide-react';
import { Language, VoiceGender } from '../../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  setTextSize: (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => void;
  voiceVolume: number; // 1.0, 1.5, 2.0
  setVoiceVolume: (vol: number) => void;
  speechRate: number; // 0.8, 1.0, 1.2
  setSpeechRate: (rate: number) => void;
  highContrast: boolean;
  setHighContrast: (hc: boolean) => void;
  darkMode?: boolean;
  setDarkMode?: (dark: boolean) => void;
  voiceGender: VoiceGender;
  setVoiceGender: (gender: VoiceGender) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  language,
  setLanguage,
  textSize,
  setTextSize,
  voiceVolume,
  setVoiceVolume,
  speechRate,
  setSpeechRate,
  highContrast,
  setHighContrast,
  darkMode = false,
  setDarkMode,
  voiceGender,
  setVoiceGender
}) => {
  const [isPlayingTest, setIsPlayingTest] = useState(false);

  if (!isOpen) return null;

  // Test Speech Synthesis with configured volume, rate, and chosen gender voice
  const handleTestSpeech = (overrideGender?: VoiceGender) => {
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    setIsPlayingTest(true);

    const targetGender = overrideGender || voiceGender;
    const testPhrase = language === 'bn'
      ? targetGender === 'female' 
        ? `আসসালামু আলাইকুম! আমি কেয়ারভয়েস এআই এর নারী কণ্ঠ সহকারী। আপনার ওষুধ ও স্বাস্থ্যের খেয়াল রাখতে আমি সর্বদা প্রস্তুত।` 
        : `আসসালামু আলাইকুম! আমি কেয়ারভয়েস এআই এর পুরুষ কণ্ঠ সহকারী। আপনার সেবা ও ওষুধ সেবনে আমি সাহায্য করব।`
      : targetGender === 'female'
        ? `Hello! I am CareVoice AI female assistant. I am ready to care for your health and medicines.`
        : `Hello! I am CareVoice AI male assistant. I am ready to care for your health and medicines.`;

    const utterance = new SpeechSynthesisUtterance(testPhrase);
    utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
    utterance.volume = Math.min(voiceVolume, 1.0);
    utterance.rate = speechRate;
    utterance.pitch = targetGender === 'female' ? 1.1 : 0.85;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = language === 'bn' ? 'bn' : 'en';
    const langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));

    if (targetGender === 'female') {
      const fVoice = langVoices.find(v => 
        v.name.toLowerCase().includes('female') || 
        v.name.toLowerCase().includes('google bangla') || 
        v.name.toLowerCase().includes('zira') || 
        v.name.toLowerCase().includes('heera') ||
        v.name.toLowerCase().includes('samantha')
      ) || langVoices[0];
      if (fVoice) utterance.voice = fVoice;
    } else {
      const mVoice = langVoices.find(v => 
        v.name.toLowerCase().includes('male') || 
        v.name.toLowerCase().includes('david') || 
        v.name.toLowerCase().includes('ravi') || 
        v.name.toLowerCase().includes('hemant')
      ) || langVoices[1] || langVoices[0];
      if (mVoice) utterance.voice = mVoice;
    }

    utterance.onend = () => setIsPlayingTest(false);
    utterance.onerror = () => setIsPlayingTest(false);

    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden my-auto">
        
        {/* Modal Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-teal-700 to-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-md">
              <Sliders className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl sm:text-2xl font-black">
                {language === 'bn' ? 'সেটিংস ও ভয়েস কন্ট্রোল' : 'Settings & Voice Assistance'}
              </h3>
              <p className="text-xs text-teal-100 font-medium">
                {language === 'bn' ? 'ভলিউম বুস্ট ও ফন্ট সাইজ সহজে কাস্টমাইজ করুন' : 'Customize voice volume & font scale for senior care'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body Settings Content */}
        <div className="p-6 sm:p-8 space-y-8 max-h-[80vh] overflow-y-auto text-slate-800 dark:text-slate-100">
          
          {/* SECTION 1: VOICE VOLUME BOOST FOR HEARING IMPAIRMENT */}
          <div className="p-5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border-2 border-teal-500/40 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-teal-600 text-white">
                  <Volume2 className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === 'bn' ? 'শ্রবণশক্তির জন্য ভয়েস ভলিউম বুস্ট' : 'Senior Voice Volume Boost'}</span>
                    <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-teal-600 text-white uppercase">
                      {language === 'bn' ? 'শ্রবণ সহায়ক' : 'Hearing Care'}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {language === 'bn' ? 'বয়স্কদের স্পষ্ট শোনার সুবিধার্থে সাউন্ড বাড়ানো বা কমানো' : 'Amplify AI responses for seniors with hearing difficulties'}
                  </p>
                </div>
              </div>

              {/* Test Audio Button */}
              <button
                onClick={handleTestSpeech}
                disabled={isPlayingTest}
                className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow flex items-center gap-2 transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <Play className={`w-4 h-4 ${isPlayingTest ? 'animate-spin' : ''}`} />
                <span>{language === 'bn' ? 'ভলিউম টেস্ট করুন' : 'Test Sound'}</span>
              </button>
            </div>

            {/* Volume Presets */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <button
                onClick={() => setVoiceVolume(1.0)}
                className={`p-3.5 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                  voiceVolume === 1.0
                    ? 'bg-teal-600 text-white border-teal-600 shadow-lg font-black'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-teal-400 font-bold'
                }`}
              >
                <p className="text-base sm:text-lg">100%</p>
                <p className="text-[11px] opacity-90">{language === 'bn' ? 'স্বাভাবিক সাউন্ড' : 'Normal Volume'}</p>
              </button>

              <button
                onClick={() => setVoiceVolume(1.5)}
                className={`p-3.5 rounded-2xl border-2 text-center transition-all cursor-pointer relative ${
                  voiceVolume === 1.5
                    ? 'bg-teal-600 text-white border-teal-600 shadow-lg font-black'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-teal-400 font-bold'
                }`}
              >
                <span className="absolute -top-2 right-2 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black">
                  Recommended
                </span>
                <p className="text-base sm:text-lg">150%</p>
                <p className="text-[11px] opacity-90">{language === 'bn' ? 'উচ্চ ভলিউম' : 'High Boost'}</p>
              </button>

              <button
                onClick={() => setVoiceVolume(2.0)}
                className={`p-3.5 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                  voiceVolume === 2.0
                    ? 'bg-teal-600 text-white border-teal-600 shadow-lg font-black'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-teal-400 font-bold'
                }`}
              >
                <p className="text-base sm:text-lg">200%</p>
                <p className="text-[11px] opacity-90">{language === 'bn' ? 'সর্বোচ্চ বুস্ট' : 'Ultra Loud'}</p>
              </button>
            </div>

            {/* Speech Speed / Clarity Control */}
            <div className="pt-3 border-t border-teal-200/60 dark:border-teal-900/40">
              <label className="text-xs font-black uppercase text-slate-600 dark:text-slate-300 block mb-2">
                {language === 'bn' ? 'কথা বলার গতি (Speed & Clarity):' : 'Speech Speed & Clarity:'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { rate: 0.8, labelBn: 'ধীর ও স্পষ্ট (Slower)', labelEn: 'Slower (0.8x)' },
                  { rate: 1.0, labelBn: 'স্বাভাবিক (Normal)', labelEn: 'Normal (1.0x)' },
                  { rate: 1.2, labelBn: 'দ্রুত (Fast)', labelEn: 'Faster (1.2x)' }
                ].map((item) => (
                  <button
                    key={item.rate}
                    onClick={() => setSpeechRate(item.rate)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      speechRate === item.rate
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {language === 'bn' ? item.labelBn : item.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 1.5: VOICE GENDER SELECTOR (GIRL / BOY VOICE) */}
          <div className="p-5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border-2 border-purple-500/40 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-purple-600 text-white">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === 'bn' ? 'এআই ভয়েস কন্ঠ নির্বাচন (মেয়ে / ছেলে)' : 'AI Voice Selection (Female / Male)'}</span>
                    <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-purple-600 text-white uppercase">
                      {language === 'bn' ? 'কন্ঠ পছন্দ' : 'Voice Option'}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {language === 'bn' ? 'আপনার পছন্দের নারী বা পুরুষ কন্ঠে কথা শুনুন' : 'Select whether CareVoice AI speaks in a Female or Male voice'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => {
                  setVoiceGender('female');
                  handleTestSpeech('female');
                }}
                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all cursor-pointer ${
                  voiceGender === 'female'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xl font-black scale-102'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-purple-400 font-bold'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <p className="text-base sm:text-lg font-black">
                    {language === 'bn' ? 'মেয়ে / নারী কন্ঠ' : 'Female Voice'}
                  </p>
                  <p className="text-xs opacity-90">
                    {language === 'bn' ? 'মিষ্টি ও স্পষ্ট নারী কণ্ঠস্বর' : 'Clear Female Caregiver Voice'}
                  </p>
                </div>
              </button>

              <button
                onClick={() => {
                  setVoiceGender('male');
                  handleTestSpeech('male');
                }}
                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all cursor-pointer ${
                  voiceGender === 'male'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xl font-black scale-102'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-purple-400 font-bold'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-purple-500/15 flex items-center justify-center shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <p className="text-base sm:text-lg font-black">
                    {language === 'bn' ? 'ছেলে / পুরুষ কন্ঠ' : 'Male Voice'}
                  </p>
                  <p className="text-xs opacity-90">
                    {language === 'bn' ? 'গম্ভীর ও শান্ত পুরুষ কণ্ঠস্বর' : 'Steady Male Caregiver Voice'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* SECTION 1.6: BENGALI VOICE FEEDBACK TOGGLE & CONTROLS */}
          <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border-2 border-emerald-500/40 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-emerald-600 text-white">
                  <Volume1 className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === 'bn' ? 'বাংলা ভয়েস ফিডব্যাক (সব বাটনে ভয়েস)' : 'Bengali Touch Voice Feedback'}</span>
                    <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-emerald-600 text-white uppercase">
                      {language === 'bn' ? 'অ্যাক্সেসিবিলিটি' : 'Accessibility'}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {language === 'bn' ? 'যেকোনো বাটনে ক্লিক করলে তার নাম বাংলায় শুনাবে' : 'Automatically speaks visible text in Bengali when tapping any button or option'}
                  </p>
                </div>
              </div>

              {/* ON / OFF Switch */}
              <button
                onClick={() => {
                  const current = localStorage.getItem('carevoice_bengali_voice_enabled');
                  const nextState = current === null ? false : !JSON.parse(current);
                  localStorage.setItem('carevoice_bengali_voice_enabled', JSON.stringify(nextState));
                  // Trigger re-render by dispatching event
                  window.dispatchEvent(new Event('storage'));
                  // Force state update in modal
                  setIsPlayingTest(prev => !prev);
                  setTimeout(() => setIsPlayingTest(prev => !prev), 50);
                }}
                className={`w-14 h-8 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                  (localStorage.getItem('carevoice_bengali_voice_enabled') === null || JSON.parse(localStorage.getItem('carevoice_bengali_voice_enabled') || 'true'))
                    ? 'bg-emerald-600'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white transition-transform ${
                    (localStorage.getItem('carevoice_bengali_voice_enabled') === null || JSON.parse(localStorage.getItem('carevoice_bengali_voice_enabled') || 'true'))
                      ? 'translate-x-6'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Pitch & Speed adjustment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="text-xs font-black uppercase text-slate-600 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'পিচ / সাউন্ড হাইনেস (Pitch):' : 'Voice Pitch:'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { pitch: 0.85, label: 'গম্ভীর' },
                    { pitch: 1.0, label: 'স্বাভাবিক' },
                    { pitch: 1.15, label: 'উচ্চ' }
                  ].map(p => (
                    <button
                      key={p.pitch}
                      onClick={() => {
                        localStorage.setItem('carevoice_tts_pitch', p.pitch.toString());
                        window.dispatchEvent(new Event('storage'));
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        (localStorage.getItem('carevoice_tts_pitch') || '1.0') === p.pitch.toString()
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-black uppercase text-slate-600 dark:text-slate-300 block mb-1">
                  {language === 'bn' ? 'ভয়েসের গতি (Speed):' : 'Voice Speed:'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { rate: 0.8, label: 'ধীর' },
                    { rate: 1.0, label: 'স্বাভাবিক' },
                    { rate: 1.2, label: 'দ্রুত' }
                  ].map(r => (
                    <button
                      key={r.rate}
                      onClick={() => {
                        localStorage.setItem('carevoice_tts_rate', r.rate.toString());
                        window.dispatchEvent(new Event('storage'));
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        (localStorage.getItem('carevoice_tts_rate') || '1.0') === r.rate.toString()
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: TEXT & FONT SIZE CONTROL SYSTEM */}
          <div className="p-5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border-2 border-blue-500/40 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-600 text-white">
                <Type className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-lg font-black text-slate-900 dark:text-white">
                  {language === 'bn' ? 'লেখা ও টেক্সট সাইজ নিয়ন্ত্রণ (Font Size)' : 'Font & Text Size Control'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {language === 'bn' ? 'চোখের সুবিধার্থে বড় ও স্পষ্ট টেক্সট বাছাই করুন' : 'Adjust text scaling across all screens for optimal reading'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: 'normal', labelBn: 'স্বাভাবিক', labelEn: 'Normal', preview: 'A' },
                { key: 'large', labelBn: 'বড় (Large)', labelEn: 'Large', preview: 'A+' },
                { key: 'xlarge', labelBn: 'অনেক বড়', labelEn: 'Extra Large', preview: 'A++' },
                { key: 'ultra', labelBn: 'সর্বোচ্চ বড়', labelEn: 'Ultra Large', preview: 'A+++' }
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => setTextSize(item.key as any)}
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    textSize === item.key
                      ? 'bg-blue-600 text-white border-blue-600 shadow-lg font-black'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-400 font-bold'
                  }`}
                >
                  <span className="text-xl font-black">{item.preview}</span>
                  <span className="text-[11px]">{language === 'bn' ? item.labelBn : item.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 3: DISPLAY CONTRAST, THEME & LANGUAGE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* High Contrast Toggle */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Sun className="w-5 h-5 text-amber-500" />
                <div>
                  <h5 className="text-sm font-bold">{language === 'bn' ? 'উচ্চ বৈসাদৃশ্য (High Contrast)' : 'High Contrast Mode'}</h5>
                  <p className="text-[11px] text-slate-500">{language === 'bn' ? 'স্পষ্ট দেখার জন্য বিশেষ কালার' : 'Maximum visibility theme'}</p>
                </div>
              </div>
              <button
                onClick={() => setHighContrast(!highContrast)}
                className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                  highContrast ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  highContrast ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Dark Mode Toggle */}
            {setDarkMode && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Moon className="w-5 h-5 text-indigo-500" />
                  <div>
                    <h5 className="text-sm font-bold">{language === 'bn' ? 'ডার্ক থিম (Dark Mode)' : 'Dark Theme'}</h5>
                    <p className="text-[11px] text-slate-500">{language === 'bn' ? 'চোখের আরামের জন্য গাঢ় থিম' : 'Low-glare dark interface'}</p>
                  </div>
                </div>
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    darkMode ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    darkMode ? 'translate-x-5' : 'translate-x-0'
                  }`} />
                </button>
              </div>
            )}

            {/* Language Selection */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between sm:col-span-2">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-teal-600" />
                <div>
                  <h5 className="text-sm font-bold">{language === 'bn' ? 'অ্যাপের ভাষা' : 'App Language'}</h5>
                  <p className="text-[11px] text-slate-500">{language === 'bn' ? 'বাংলা ও ইংরেজি' : 'Bengali & English'}</p>
                </div>
              </div>
              <button
                onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
                className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold shadow-xs hover:bg-teal-700 cursor-pointer"
              >
                {language === 'en' ? 'বাংলা করুন' : 'English'}
              </button>
            </div>

          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <p className="text-xs text-slate-500 font-medium">
            CareVoice AI • Senior Health & Accessibility Controls
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-black shadow transition-transform active:scale-95 cursor-pointer"
          >
            {language === 'bn' ? 'সংরক্ষণ ও বন্ধ করুন' : 'Save & Close'}
          </button>
        </div>

      </div>
    </div>
  );
};
