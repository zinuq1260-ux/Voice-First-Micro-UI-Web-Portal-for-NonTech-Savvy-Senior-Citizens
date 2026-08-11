import React, { useState } from 'react';
import { Mic, Phone, Pill, Clock, ShieldAlert, CheckCircle2, Circle, Droplets, Volume2, Calendar, HeartPulse, UserCheck, Sparkles, AlertCircle, BellRing, Globe, Search, X, PhoneCall, MessageCircle, Lock, Sliders } from 'lucide-react';
import { Medicine, Reminder, Contact, Language, VoiceGender, User } from '../types';
import { VoiceMessenger } from './VoiceMessenger';
import { api } from '../services/api';

interface SeniorDashboardProps {
  user?: User | null;
  language: Language;
  onToggleLanguage?: () => void;
  textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  voiceVolume?: number;
  speechRate?: number;
  voiceGender?: VoiceGender;
  medicines: Medicine[];
  onToggleMedicine: (id: string, taken: boolean) => void;
  reminders: Reminder[];
  contacts: Contact[];
  onOpenVoice: () => void;
  isVoiceOpen?: boolean;
  onCloseVoice?: () => void;
  onOpenSOS: () => void;
  onCallContact: (contact: Contact) => void;
  unreadVoiceCount?: number;
  onChangeVoiceGender?: (gender: VoiceGender) => void;
  onChangeTextSize?: (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => void;
  onChangeVoiceVolume?: (vol: number) => void;
  onChangeSpeechRate?: (rate: number) => void;
}

export const SeniorDashboard: React.FC<SeniorDashboardProps> = ({
  user,
  language,
  onToggleLanguage,
  textSize,
  voiceVolume = 1.5,
  speechRate = 1.0,
  voiceGender = 'female',
  medicines,
  onToggleMedicine,
  reminders,
  contacts,
  onOpenVoice,
  isVoiceOpen = false,
  onCloseVoice,
  onOpenSOS,
  onCallContact,
  unreadVoiceCount = 0,
  onChangeVoiceGender,
  onChangeTextSize,
  onChangeVoiceVolume,
  onChangeSpeechRate
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'morning' | 'afternoon' | 'evening' | 'night'>('all');
  
  // AI Voice Command Filter State for Contacts
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [isVoiceSearchingContact, setIsVoiceSearchingContact] = useState(false);
  const [voiceSearchFeedback, setVoiceSearchFeedback] = useState<string | null>(null);
  const [showVoiceMessages, setShowVoiceMessages] = useState(false);

  const textScaleClass = 
    textSize === 'ultra' ? 'text-2xl sm:text-3xl' :
    textSize === 'xlarge' ? 'text-xl sm:text-2xl' :
    textSize === 'large' ? 'text-lg sm:text-xl' :
    textSize === 'normal' ? 'text-base sm:text-lg' : 'text-sm sm:text-base';

  const headingScaleClass = 
    textSize === 'ultra' ? 'text-3xl sm:text-5xl font-black' :
    textSize === 'xlarge' ? 'text-2xl sm:text-4xl font-black' :
    textSize === 'large' ? 'text-xl sm:text-3xl font-black' :
    textSize === 'normal' ? 'text-lg sm:text-2xl font-bold' : 'text-base sm:text-xl font-bold';

  // Helper for voice reading with volume boost & voice gender selection
  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      
      const voices = window.speechSynthesis.getVoices();
      const langPrefix = language === 'bn' ? 'bn' : 'en';
      const langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));
      
      // Determine best lang code based on available voices, or fallback
      if (language === 'bn') {
        const bdVoice = langVoices.find(v => v.lang === 'bn-BD');
        utterance.lang = bdVoice ? 'bn-BD' : 'bn-IN';
      } else {
        utterance.lang = 'en-US';
      }

      utterance.volume = Math.min(voiceVolume, 1.0);
      utterance.rate = speechRate;
      utterance.pitch = voiceGender === 'female' ? 1.1 : 0.85;

      if (voiceGender === 'female') {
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

      window.speechSynthesis.speak(utterance);
    }
  };

  // Voice Command Contact Filter Handler with Toggle ON/OFF support
  const recognitionRef = React.useRef<any>(null);

  const processVoiceContactSearch = (spokenText: string) => {
    const raw = spokenText.trim();
    if (!raw) return;

    // Clean voice command words
    let cleaned = raw.toLowerCase();

    // Bengali stop/command phrases
    const bnStopWords = [
      'ফোন নম্বর দাও', 'ফোন নম্বর কত', 'ফোন দাও', 'ফোন করো', 'ফোন কর', 'কল দাও', 'কল করো', 'কল কর',
      'নম্বর দাও', 'নম্বর বলো', 'নম্বর কত', 'খুঁজে দাও', 'খুঁজুন', 'ডায়াল করো', 'ডায়াল কর',
      'কে ফোন করো', 'কে কল করো', 'কে ডায়াল করো', 'কে', 'কাকে', 'আমার', 'একটু', 'দাও', 'বলো', 'বল'
    ];
    bnStopWords.forEach(w => { cleaned = cleaned.replaceAll(w, ''); });

    // English stop/command phrases
    const enStopWords = [
      'show number for', 'get number of', 'find number for', 'what is number of', 'phone number of',
      'call to', 'call', 'dial', 'phone', 'find', 'search', 'contact for', 'contact', 'number for', 'who is', 'please', 'give me'
    ];
    enStopWords.forEach(w => { cleaned = cleaned.replaceAll(w, ''); });

    const searchQuery = cleaned.trim() || raw;
    setContactSearchQuery(searchQuery);

    const q = searchQuery.toLowerCase();

    // 1. Exact or partial match
    let matches = contacts.filter(c => 
      c.name.toLowerCase().includes(q) ||
      c.relationship.toLowerCase().includes(q) ||
      (c.relationshipBn && c.relationshipBn.toLowerCase().includes(q)) ||
      c.phone.includes(q)
    );

    // 2. Synonym / Phonetic mapping if no direct match
    if (matches.length === 0) {
      const synonyms: Record<string, string[]> = {
        'doctor': ['dr', 'ডাক্তার', 'ডাঃ', 'চিকিৎসক', 'মেডিকেল', 'doc'],
        'son': ['ছেলে', 'পুত্র', 'chele', 'putro'],
        'daughter': ['মেয়ে', 'কন্যা', 'meye', 'konna'],
        'wife': ['স্ত্রী', 'বউ', 'stri', 'bou'],
        'brother': ['ভাই', 'bhai'],
        'sister': ['বোন', 'bon'],
        'emergency': ['জরুরী', 'জরুরি', 'হেল্পলাইন', 'পুলিশ', 'police', 'hospital', 'হাসপাতাল']
      };

      for (const [key, aliases] of Object.entries(synonyms)) {
        if (q.includes(key) || aliases.some(a => q.includes(a))) {
          matches = contacts.filter(c =>
            c.relationship.toLowerCase().includes(key) ||
            (c.relationshipBn && aliases.some(a => c.relationshipBn.includes(a) || c.relationshipBn.includes(key))) ||
            c.name.toLowerCase().includes(key) ||
            aliases.some(a => c.name.toLowerCase().includes(a))
          );
          if (matches.length > 0) break;
        }
      }
    }

    if (matches.length > 0) {
      const top = matches[0];
      const rel = language === 'bn' ? (top.relationshipBn || top.relationship) : top.relationship;
      const resText = language === 'bn'
        ? `পাওয়া গেছে! ${top.name} (${rel}), ফোন নম্বর হলো: ${top.phone}`
        : `Found ${top.name} (${rel}), phone number is: ${top.phone}`;
      setVoiceSearchFeedback(`✅ ${resText}`);
      speakText(resText);
    } else {
      const noText = language === 'bn'
        ? `"${raw}" নামে কোনো পরিচিতি পাওয়া যায়নি।`
        : `No contact matching "${raw}" was found.`;
      setVoiceSearchFeedback(`❌ ${noText}`);
      speakText(noText);
    }
  };

  const handleToggleVoiceSearchContact = () => {
    // If currently listening, turn it OFF
    if (isVoiceSearchingContact) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.error(e);
        }
      }
      setIsVoiceSearchingContact(false);
      const offMsg = language === 'bn' ? '⏹️ মাইক্রোফোন বন্ধ করা হয়েছে (OFF)' : '⏹️ Microphone turned OFF';
      setVoiceSearchFeedback(offMsg);
      speakText(language === 'bn' ? 'মাইক্রোফোন বন্ধ করা হলো।' : 'Microphone turned off.');
      return;
    }

    // Otherwise, turn it ON
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    setIsVoiceSearchingContact(true);
    const listeningMsg = language === 'bn' 
      ? '🎙️ [চালু আছে/ON] শুনছি... যার সাথে কথা বলতে চান নাম বলুন (যেমন: ডাক্তার, ছেলে, মেয়ে)... বন্ধ করতে মাইকে আবার চাপুন।' 
      : '🎙️ [ON] Listening... Say contact name (e.g. Doctor, Son, Daughter)... Tap mic again to stop.';
    setVoiceSearchFeedback(listeningMsg);
    
    speakText(language === 'bn' ? 'মাইক্রোফোন চালু হয়েছে। নাম বলুন।' : 'Microphone is ON. Say contact name.');

    if (!SpeechRecognition) {
      setTimeout(() => {
        setIsVoiceSearchingContact(false);
        const promptName = prompt(
          language === 'bn' ? 'ব্রাউজারে ভয়েস সাপোর্ট নেই। নাম বা সম্পর্ক লিখুন:' : 'Speech recognition not available. Type name:',
          'ডাক্তার'
        );
        if (promptName) {
          processVoiceContactSearch(promptName);
        }
      }, 500);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        setIsVoiceSearchingContact(false);
        const raw = event.results[0][0].transcript || '';
        processVoiceContactSearch(raw);
      };

      recognition.onerror = (err: any) => {
        setIsVoiceSearchingContact(false);
        const promptName = prompt(
          language === 'bn' ? 'ভয়েস গ্রহণে সমস্যা হয়েছে। নাম লিখুন:' : 'Voice input failed. Enter name:',
          language === 'bn' ? 'ডাক্তার' : 'Doctor'
        );
        if (promptName) {
          processVoiceContactSearch(promptName);
        } else {
          const errText = language === 'bn' ? 'ভয়েস বন্ধ হয়েছে। আবার বড় মাইকে চাপ দিন।' : 'Voice turned OFF. Tap big mic to try again.';
          setVoiceSearchFeedback(`⚠️ ${errText}`);
        }
      };

      recognition.onend = () => {
        setIsVoiceSearchingContact(false);
      };

      recognition.start();
    } catch (e) {
      setIsVoiceSearchingContact(false);
    }
  };

  const getBengaliMedicineSpeech = (med: Medicine) => {
    let slotBn = 'সময়';
    if (med.timeSlot === 'Morning') slotBn = 'সকালে';
    else if (med.timeSlot === 'Afternoon') slotBn = 'দুপুরে';
    else if (med.timeSlot === 'Evening') slotBn = 'সন্ধ্যায়';
    else if (med.timeSlot === 'Night') slotBn = 'রাতে';

    const engToBnDigits: { [key: string]: string } = {
      '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
      '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯'
    };

    const translateToBn = (text: string) => {
      if (!text) return '';
      let bn = text.toLowerCase();
      // med names
      bn = bn.replace(/napa/g, 'নাপা');
      bn = bn.replace(/extra/g, 'এক্সট্রা');
      bn = bn.replace(/plus/g, 'প্লাস');
      bn = bn.replace(/max/g, 'ম্যাক্স');
      bn = bn.replace(/seclo/g, 'সেকলো');
      bn = bn.replace(/monas/g, 'মোনাস');
      bn = bn.replace(/sergel/g, 'সারজেল');
      bn = bn.replace(/ecorex/g, 'ইকোরেক্স');
      bn = bn.replace(/azithromycin/g, 'অ্যাজিথ্রোমাইসিন');
      bn = bn.replace(/paracetamol/g, 'প্যারাসিটামল');
      // instructions
      bn = bn.replace(/take with water/g, 'পানির সাথে খাবেন');
      bn = bn.replace(/after meal/g, 'খাবার পর');
      bn = bn.replace(/before meal/g, 'খাবার আগে');
      bn = bn.replace(/after dinner/g, 'রাতের খাবারের পর');
      bn = bn.replace(/before dinner/g, 'রাতের খাবারের আগে');
      bn = bn.replace(/after lunch/g, 'দুপুরের খাবারের পর');
      bn = bn.replace(/before lunch/g, 'দুপুরের খাবারের আগে');
      bn = bn.replace(/after breakfast/g, 'সকালের নাস্তার পর');
      bn = bn.replace(/before breakfast/g, 'সকালের নাস্তার আগে');
      // dosages
      bn = bn.replace(/tablet/g, 'ট্যাবলেট');
      bn = bn.replace(/capsule/g, 'ক্যাপসুল');
      bn = bn.replace(/spoon/g, 'চামচ');
      bn = bn.replace(/pill/g, 'পিল');
      bn = bn.replace(/syrup/g, 'সিরাপ');
      bn = bn.replace(/mg/g, 'মিলিগ্রাম');
      bn = bn.replace(/ml/g, 'মিলিলিটার');
      // time
      bn = bn.replace(/am/g, 'এএম');
      bn = bn.replace(/pm/g, 'পিএম');
      // digits
      bn = bn.replace(/[0-9]/g, char => engToBnDigits[char] || char);
      return bn;
    };

    const nameBn = translateToBn(med.name);
    const dosageBn = translateToBn(med.dosage);
    const timeBn = translateToBn(med.time);
    const instBn = translateToBn(med.instructions || 'পানির সাথে সেবন করুন');

    return `আপনার ${slotBn}র ওষুধ: ${nameBn}, পরিমাণ: ${dosageBn}। সময়: ${timeBn}। নির্দেশ: ${instBn}`;
  };

  const todayMedicines = medicines;
  const takenCount = medicines.filter(m => m.taken).length;
  const progressPercent = medicines.length > 0 ? Math.round((takenCount / medicines.length) * 100) : 0;

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8 pb-20 overflow-x-hidden">
      {/* Voice Assistant Hero Banner (Matching Exact Custom UI Design) */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-50/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 p-6 sm:p-10 text-center shadow-xl backdrop-blur-md space-y-6">
        
        {/* Top Header Bar inside Card */}
        <div className="flex items-center justify-between flex-wrap gap-3 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 text-xs sm:text-sm font-bold border border-blue-200 dark:border-blue-800 shadow-xs">
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
            <span>{language === 'bn' ? 'আপনার ডিজিটাল স্বাস্থ্য সেবক প্রস্তুত' : 'CareVoice Digital Assistant'}</span>
          </div>

          {onToggleLanguage && (
            <button
              onClick={onToggleLanguage}
              className="px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md flex items-center gap-2 border-2 border-white transition-transform active:scale-95 cursor-pointer"
              title={language === 'bn' ? 'ইংরেজিতে পরিবর্তন করুন' : 'Switch to Bangla'}
            >
              <Globe className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950" />
              <span>{language === 'bn' ? '🌐 ENGLISH (ইংরেজি করুন)' : '🌐 বাংলা (বাংলা করুন)'}</span>
            </button>
          )}
        </div>

        {/* Main Title & Subtitle Matching Image */}
        <div className="max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
            {language === 'bn' 
              ? (user?.name ? `আপনাকে কীভাবে সাহায্য করতে পারি, ${user.name.split(' ')[0]}?` : 'আপনাকে কীভাবে সাহায্য করতে পারি?')
              : (user?.name ? `How can I help you, ${user.name.split(' ')[0]}?` : 'How can I help you today?')}
          </h2>
          <p className="text-base sm:text-xl font-medium text-slate-600 dark:text-slate-300">
            {isVoiceOpen
              ? (language === 'bn' ? '🔴 এআই সেবক চালু আছে - বন্ধ করতে আবার স্পিকারে চাপুন' : '🔴 AI Companion Active - Tap Speaker again to turn OFF')
              : (language === 'bn' ? 'কথা বলতে "হ্যালো কেয়ার" বলুন অথবা নিচে চাপ দিন' : 'Say "Hello Care" to talk to me')}
          </p>
        </div>

        {/* Big Concentric Layered SPEAK / MIC Toggle Button */}
        <div className="py-2 flex items-center justify-center">
          <div className={`w-60 h-60 sm:w-72 sm:h-72 rounded-full flex items-center justify-center shadow-xl relative transition-all duration-300 ${
            isVoiceOpen 
              ? 'bg-red-100/80 dark:bg-red-950/40 ring-8 ring-red-400/30' 
              : 'bg-blue-100/70 dark:bg-blue-900/30 hover:scale-105'
          }`}>
            {/* Middle Concentric Ring */}
            <div className={`w-44 h-44 sm:w-56 sm:h-56 rounded-full flex items-center justify-center shadow-inner transition-colors ${
              isVoiceOpen ? 'bg-red-200/80 dark:bg-red-900/50' : 'bg-blue-200/80 dark:bg-blue-800/40'
            }`}>
              {/* Inner Main SPEAK Button */}
              <button
                onClick={() => {
                  if (isVoiceOpen) {
                    if (onCloseVoice) onCloseVoice();
                  } else {
                    onOpenVoice();
                  }
                }}
                aria-label={isVoiceOpen ? "Turn Off Microphone" : "Speak Microphone"}
                title={
                  isVoiceOpen
                    ? (language === 'bn' ? 'মাইক্রোফোন বন্ধ করতে চাপুন' : 'Tap to turn OFF microphone')
                    : (language === 'bn' ? 'কথা বলতে চাপুন' : 'Tap to speak with AI')
                }
                className={`w-32 h-32 sm:w-40 sm:h-40 rounded-full flex flex-col items-center justify-center border-4 border-white shadow-2xl transition-all active:scale-95 cursor-pointer relative group ${
                  isVoiceOpen
                    ? 'bg-gradient-to-r from-red-600 via-amber-500 to-red-600 text-white animate-pulse scale-105'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {isVoiceOpen ? (
                  <span className="absolute -inset-2 rounded-full bg-red-500/50 animate-ping opacity-80" />
                ) : (
                  <span className="absolute -inset-2 rounded-full bg-blue-400/50 animate-ping opacity-75" />
                )}
                <Mic className={`w-12 h-12 sm:w-16 sm:h-16 text-white drop-shadow-md relative z-10 ${isVoiceOpen ? 'animate-bounce text-amber-200' : ''}`} />
                <span className="text-xs sm:text-sm font-black tracking-widest text-white mt-1 uppercase relative z-10">
                  {isVoiceOpen 
                    ? (language === 'bn' ? 'বন্ধ (OFF)' : 'OFF / STOP')
                    : (language === 'bn' ? 'বলুন (SPEAK)' : 'SPEAK')
                  }
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Auxiliary Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 max-w-2xl mx-auto">
          <button
            onClick={() => {
              const totalCount = medicines.length;
              if (totalCount === 0) {
                speakText(language === 'bn' ? 'আজকের জন্য কোনো ওষুধ যোগ করা হয়নি।' : 'No medicines added for today.');
              } else {
                speakText(language === 'bn' 
                  ? `আজকের দিনে আপনার ${totalCount} টির মধ্যে ${takenCount} টি ওষুধ খাওয়া সম্পন্ন হয়েছে।` 
                  : `You have taken ${takenCount} of ${totalCount} medicines today.`);
              }
            }}
            className="px-5 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm sm:text-base shadow-md flex items-center gap-2 border border-teal-500 cursor-pointer transition-transform active:scale-95"
          >
            <Volume2 className="w-5 h-5" />
            <span>{language === 'bn' ? 'অবস্থা শুনুন' : 'Listen Status'}</span>
          </button>

          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('trigger-medicine-alarm', {
                detail: {
                  id: 'test_alarm_id',
                  name: language === 'bn' ? 'জরুরী প্যারাসিটামল ৫০০ মিগ্রা' : 'Emergency Paracetamol 500mg',
                  dosage: '1 tablet',
                  timeSlot: 'Morning',
                  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  instructions: language === 'bn' ? 'পানি দিয়ে সেবন করুন' : 'Take with water after meal',
                  taken: false,
                  color: 'red'
                }
              }));
            }}
            className="px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm sm:text-base shadow-md flex items-center gap-2 border border-red-500 cursor-pointer transition-transform active:scale-95"
          >
            <BellRing className="w-5 h-5 text-yellow-300 animate-bounce" />
            <span>{language === 'bn' ? '🚨 জরুরী অ্যালার্ম টেস্ট' : '🚨 Test Alarm Siren'}</span>
          </button>
        </div>

      </div>

      {/* 4 Primary Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1: Medicines */}
        <div className="premium-card flex flex-col justify-between hover:border-teal-500">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 flex items-center justify-center mb-4">
              <Pill className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">
              {language === 'bn' ? 'আজকের ওষুধপত্র' : 'Today Medicines'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {takenCount} of {medicines.length} {language === 'bn' ? 'টি খাওয়া হয়েছে' : 'taken today'}
            </p>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-3 rounded-full mt-4 overflow-hidden">
              <div className="bg-teal-600 h-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
          <a
            href="#medicines-section"
            className="mt-6 w-full py-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200 font-bold text-center transition-colors block"
          >
            {language === 'bn' ? 'ওষুধগুলো দেখুন' : 'View Medicines'}
          </a>
        </div>

        {/* Card 2: Call Family */}
        <div className="premium-card flex flex-col justify-between hover:border-blue-500">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 flex items-center justify-center mb-4">
              <Phone className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">
              {language === 'bn' ? 'পরিজনকে কল করুন' : 'Call Family'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {language === 'bn' ? 'ছেলে, মেয়ে বা ডাক্তারের সাথে কথা বলুন' : 'Son, Daughter & Doctor'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {contacts.slice(0, 2).map(c => (
                <span key={c.id} className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200 font-semibold">
                  {language === 'bn' ? c.relationshipBn : c.relationship}
                </span>
              ))}
            </div>
          </div>
          <a
            href="#contacts-section"
            className="mt-6 w-full py-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200 font-bold text-center transition-colors block"
          >
            {language === 'bn' ? 'সকল পরিচিতি' : 'All Contacts'}
          </a>
        </div>

        {/* Card 3: AI Companion */}
        <div className="premium-card flex flex-col justify-between hover:border-emerald-500">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 flex items-center justify-center mb-4">
              <Mic className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">
              {language === 'bn' ? 'এআই সঙ্গী চ্যাট' : 'AI Voice Companion'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {language === 'bn' ? 'বাংলা বা ইংরেজিতে যেকোনো প্রশ্ন করুন' : 'Ask any health question naturally'}
            </p>
          </div>
          <button
            onClick={onOpenVoice}
            className="mt-6 w-full py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200 font-bold text-center transition-colors"
          >
            {language === 'bn' ? 'কথা বলা শুরু করুন' : 'Start Conversation'}
          </button>
        </div>


        {/* Voice Messages Button */}
        <div className="premium-card bg-gradient-to-br from-blue-500 to-indigo-600 border-none shadow-xl flex flex-col items-center justify-center p-6 sm:p-8 cursor-pointer transform transition-all active:scale-95 hover:scale-[1.02]"
             onClick={() => setShowVoiceMessages(true)}>
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/20 rounded-full flex items-center justify-center mb-4 relative">
             <div className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-indigo-600 animate-ping"></div>
             <div className="absolute top-0 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-indigo-600"></div>
             <MessageCircle className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white text-center">
            {language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}
          </h2>
          <p className="text-blue-100 font-bold mt-2 text-sm sm:text-base text-center">
            {language === 'bn' ? 'পরিবারের মেসেজ শুনুন' : 'Family Voice Inbox'}
          </p>
        </div>

        {/* Card 4: Emergency SOS */}
        <div className="bg-gradient-to-br from-red-500 to-rose-600 text-white rounded-[24px] p-6 shadow-[0_12px_40px_rgba(225,29,72,0.25)] flex flex-col justify-between border border-red-400">
          <div>
            <div className="w-14 h-14 rounded-2xl bg-white/20 text-white flex items-center justify-center mb-4 backdrop-blur-md">
              <ShieldAlert className="w-8 h-8 animate-pulse" />
            </div>
            <h3 className="text-2xl font-black">
              {language === 'bn' ? 'জরুরী সহায়তা SOS' : 'Emergency SOS'}
            </h3>
            <p className="text-sm text-red-100 mt-1 font-medium">
              {language === 'bn' ? 'পড়ে গেলে বা অসুস্থ বোধ করলে ট্যাপ করুন' : 'Tap immediately if you fell or need help'}
            </p>
          </div>
          <button
            onClick={onOpenSOS}
            className="mt-6 w-full py-4 rounded-2xl bg-white hover:bg-red-50 text-red-700 font-black text-xl shadow-xl transition-transform active:scale-95"
          >
            {language === 'bn' ? 'সহায়তা নিন (SOS)' : 'TRIGGER SOS'}
          </button>
        </div>
      </div>
      {/* Main Content Sections: Medicines & Reminders */}
      <div id="medicines-section" className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Medicine Schedule */}
        <div className="lg:col-span-2 premium-card !p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className={`${headingScaleClass} font-display font-black text-slate-800 dark:text-white flex items-center gap-3`}>
                <Pill className="w-8 h-8 text-teal-600" />
                <span>{language === 'bn' ? 'আজকের ওষুধ তালিকা' : 'Today Medication Schedule'}</span>
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                {language === 'bn' ? 'ওষুধ খাওয়ার পর ডানপাশের বক্সে টিক দিন' : 'Tap the circle when you take your medicine'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-700 p-1.5 rounded-2xl">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${selectedCategory === 'all' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {language === 'bn' ? 'সব' : 'All'}
              </button>
              <button
                onClick={() => setSelectedCategory('morning')}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${selectedCategory === 'morning' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {language === 'bn' ? '🌅 সকাল' : 'Morning'}
              </button>
              <button
                onClick={() => setSelectedCategory('afternoon')}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${selectedCategory === 'afternoon' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {language === 'bn' ? '☀️ দুপুর' : 'Afternoon'}
              </button>
              <button
                onClick={() => setSelectedCategory('evening')}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${selectedCategory === 'evening' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {language === 'bn' ? '🌆 বিকাল' : 'Evening'}
              </button>
              <button
                onClick={() => setSelectedCategory('night')}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${selectedCategory === 'night' ? 'bg-teal-600 text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {language === 'bn' ? '🌙 রাত' : 'Night'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {todayMedicines.length === 0 ? (
              <div className="p-8 rounded-2xl bg-teal-50/60 dark:bg-slate-700/40 border border-teal-100 dark:border-slate-600 text-center space-y-3">
                <Pill className="w-12 h-12 text-teal-600 mx-auto opacity-70" />
                <h4 className="text-lg font-bold text-slate-800 dark:text-white">
                  {language === 'bn' ? 'কোনো ওষুধ যুক্ত করা নেই' : 'No Medicines Listed'}
                </h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {language === 'bn'
                    ? 'আপনার পরিজন ফ্যামিলি পোর্টালে (Family Portal) গিয়ে ওষুধ যোগ করলে এখানে দেখতে পাবেন।'
                    : 'When your family adds medicines in the Family Portal, they will appear here.'}
                </p>
              </div>
            ) : (
              todayMedicines
                .filter(m => {
                  if (selectedCategory === 'all') return true;
                  if (selectedCategory === 'morning') return m.timeSlot === 'Morning';
                  if (selectedCategory === 'afternoon') return m.timeSlot === 'Afternoon';
                  if (selectedCategory === 'evening') return m.timeSlot === 'Evening';
                  if (selectedCategory === 'night') return m.timeSlot === 'Night';
                  return true;
                })
                .map((med) => (
                  <div
                    key={med.id}
                    className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between gap-4 ${
                      med.taken
                        ? 'bg-teal-50/50 border-teal-200 dark:bg-teal-950/20 dark:border-teal-800'
                        : 'bg-white border-slate-200 dark:bg-slate-800 dark:border-slate-700 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => onToggleMedicine(med.id, !med.taken)}
                        className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform active:scale-95"
                      >
                        {med.taken ? (
                          <CheckCircle2 className="w-10 h-10 text-teal-600 fill-teal-100" />
                        ) : (
                          <Circle className="w-10 h-10 text-slate-300 hover:text-teal-500" />
                        )}
                      </button>
                      <div>
                        <div className="flex items-center gap-3">
                          <h4 className={`${textScaleClass} font-bold text-slate-800 dark:text-white ${med.taken ? 'line-through text-slate-400' : ''}`}>
                            {med.name}
                          </h4>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${med.color}`}>
                            {med.dosage}
                          </span>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-teal-600" />
                          <span>{med.timeSlot} • {med.time}</span>
                          {med.takenAt && <span className="text-teal-600 font-semibold">• Taken at {med.takenAt}</span>}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 italic">
                          {med.instructions}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const phrase = language === 'bn' 
                          ? getBengaliMedicineSpeech(med)
                          : `${med.name}, dosage ${med.dosage}, scheduled for ${med.timeSlot} at ${med.time}. ${med.instructions || ''}`;
                        speakText(phrase);
                      }}
                      title={language === 'bn' ? 'বাংলায় কথা শুনুন' : 'Listen aloud'}
                      className="p-3 rounded-xl bg-slate-100 hover:bg-teal-100 text-slate-600 hover:text-teal-700 dark:bg-slate-700 dark:text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Volume2 className="w-6 h-6 text-teal-600 animate-pulse" />
                      <span className="text-xs font-black hidden sm:inline">{language === 'bn' ? 'শুনুন' : 'Listen'}</span>
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>

        {/* Right Col: Today Reminders & Contacts Quick Bar */}
        <div className="space-y-8">
          {/* Reminders Card */}
          <div className="premium-card !p-8 space-y-6">
            <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Clock className="w-6 h-6 text-teal-600" />
              <span>{language === 'bn' ? 'আজকের রিমাইন্ডার' : 'Today Reminders'}</span>
            </h3>
            <div className="space-y-3">
              {reminders.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/40 text-center border border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {language === 'bn' ? 'কোনো রিমাইন্ডার সেট করা নেই' : 'No Reminders Set'}
                  </p>
                </div>
              ) : (
                reminders.map(rem => (
                  <div key={rem.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-between gap-3 border border-slate-100 dark:border-slate-700">
                    <div className="flex items-center gap-3">
                      <span className="w-3 h-3 rounded-full bg-teal-500" />
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-white text-sm">
                          {language === 'bn' ? rem.titleBn : rem.title}
                        </h4>
                        <p className="text-xs text-slate-500">{rem.time}</p>
                      </div>
                    </div>
                    {rem.completed ? (
                      <span className="text-xs px-2 py-1 rounded bg-teal-100 text-teal-800 font-bold">Done</span>
                    ) : (
                      <span className="text-xs px-2 py-1 rounded bg-amber-100 text-amber-800 font-bold">Pending</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Contacts Card */}
          <div id="contacts-section" className="premium-card !p-8 space-y-6">
            <h3 className="text-xl font-display font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Phone className="w-6 h-6 text-blue-600" />
              <span>{language === 'bn' ? 'জরুরী পরিচিতি ও হটলাইন' : 'Family & National Helplines'}</span>
            </h3>

            {/* Bangladesh Helplines Bar */}
            <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-2">
              <p className="text-xs font-black text-red-700 dark:text-red-300 uppercase tracking-wider">
                {language === 'bn' ? '🇧🇩 বাংলাদেশ জরুরী হটলাইন' : '🇧🇩 Bangladesh Helplines'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="tel:999"
                  className="p-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow"
                >
                  <Phone className="w-3.5 h-3.5 animate-bounce" />
                  <span>৯৯৯ জাতীয় সেবা</span>
                </a>
                <a
                  href="tel:16263"
                  className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow"
                >
                  <Phone className="w-3.5 h-3.5 animate-bounce" />
                  <span>১৬২৬৩ স্বাস্থ্য সেবা</span>
                </a>
              </div>
            </div>

            {/* Human-Centered Voice Command Contact Search Box with Single Big Mic Toggle Button */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-blue-50 via-indigo-50 to-slate-50 dark:from-slate-800 dark:via-slate-800/90 dark:to-slate-900 border-2 border-blue-200 dark:border-blue-900 space-y-5 shadow-xl text-center">
              
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-blue-600" />
                  <span>{language === 'bn' ? 'ভয়েসে কথা বলে পরিচিতি নম্বর খুঁজুন' : 'Speak to Find Phone Number'}</span>
                </span>
                {contactSearchQuery && (
                  <button
                    onClick={() => {
                      setContactSearchQuery('');
                      setVoiceSearchFeedback(null);
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 cursor-pointer bg-white dark:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-600 shadow-xs"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'সকল নম্বর দেখুন' : 'Show All'}</span>
                  </button>
                )}
              </div>

              {/* Central Single Big Toggle Microphone Button */}
              <div className="flex flex-col items-center justify-center space-y-3 py-2">
                <button
                  onClick={handleToggleVoiceSearchContact}
                  className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all duration-300 transform active:scale-95 cursor-pointer shadow-2xl relative border-4 ${
                    isVoiceSearchingContact
                      ? 'bg-gradient-to-r from-red-500 via-amber-500 to-red-600 text-white border-white animate-pulse ring-8 ring-amber-400/50 scale-105'
                      : 'bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white border-amber-300 hover:scale-105'
                  }`}
                  title={
                    isVoiceSearchingContact
                      ? (language === 'bn' ? 'মাইক্রোফোন বন্ধ করতে চাপুন' : 'Tap to stop microphone')
                      : (language === 'bn' ? 'কথা বলতে চাপুন' : 'Tap to turn on microphone')
                  }
                >
                  {isVoiceSearchingContact && (
                    <span className="absolute -inset-3 rounded-full bg-red-400/40 animate-ping opacity-75" />
                  )}
                  <Mic className={`w-12 h-12 sm:w-14 sm:h-14 relative z-10 ${isVoiceSearchingContact ? 'animate-bounce text-white' : 'text-amber-300'}`} />
                </button>

                {/* ON/OFF Status Badge & Instruction */}
                <div className="space-y-1">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                    isVoiceSearchingContact
                      ? 'bg-red-500 text-white animate-pulse shadow-md'
                      : 'bg-blue-100 text-blue-900 dark:bg-blue-900/60 dark:text-blue-200'
                  }`}>
                    {isVoiceSearchingContact
                      ? (language === 'bn' ? '🔴 ভয়েস চালু (ON) - কথা বলুন' : '🔴 VOICE ON - Speaking')
                      : (language === 'bn' ? '⚪ ভয়েস বন্ধ (OFF) - চাপুন' : '⚪ VOICE OFF - Tap to Start')}
                  </span>
                  
                  <h4 className="text-base sm:text-lg font-black text-slate-800 dark:text-white pt-1">
                    {isVoiceSearchingContact
                      ? (language === 'bn' ? 'শুনছি... বন্ধ করতে আবার বড় মাইকে চাপুন' : 'Listening... Tap big mic to turn OFF')
                      : (language === 'bn' ? 'কথা বলতে বড় মাইকে চাপ দিন' : 'Tap the Big Mic to Speak Name')}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'bn' 
                      ? 'উদাহরণ: "ডাক্তার", "ছেলে", "মেয়ে", "নম্বর কত", "প্যারাসিটামল"'
                      : 'Say "Doctor", "Son", "Daughter" or contact name'}
                  </p>
                </div>
              </div>

              {/* Text Search input fallback */}
              <div className="relative max-w-md mx-auto">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  value={contactSearchQuery}
                  onChange={(e) => processVoiceContactSearch(e.target.value)}
                  placeholder={language === 'bn' ? 'অথবা লিখে সার্চ করুন (যেমন: রফিক, ডাক্তার)...' : 'Or type name or phone to search...'}
                  className="w-full pl-9 pr-4 py-2.5 rounded-2xl border border-blue-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
                />
              </div>

              {/* Quick Sample Voice Command Chips */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                  {language === 'bn' ? 'দ্রুত ক্লিক করুন:' : 'Quick Select:'}
                </span>

                {[
                  { labelBn: '👨‍⚕️ ডাক্তার', labelEn: '👨‍⚕️ Doctor', query: 'ডাক্তার' },
                  { labelBn: '👦 ছেলে', labelEn: '👦 Son', query: 'ছেলে' },
                  { labelBn: '👧 মেয়ে', labelEn: '👧 Daughter', query: 'মেয়ে' },
                  { labelBn: '🚨 জরুরী', labelEn: '🚨 Emergency', query: 'জরুরী' },
                  { labelBn: '🔄 সব পরিচিতি', labelEn: '🔄 Show All', query: '' }
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if (!chip.query) {
                        setContactSearchQuery('');
                        setVoiceSearchFeedback(null);
                      } else {
                        processVoiceContactSearch(chip.query);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 hover:bg-blue-100 dark:hover:bg-slate-700 text-xs font-bold text-blue-900 dark:text-blue-200 shadow-xs cursor-pointer transition-colors"
                  >
                    {language === 'bn' ? chip.labelBn : chip.labelEn}
                  </button>
                ))}
              </div>

              {/* Feedback Message */}
              {voiceSearchFeedback && (
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-blue-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2 shadow-md">
                  <span className="text-left font-bold">{voiceSearchFeedback}</span>
                  <button
                    onClick={() => speakText(voiceSearchFeedback.replace(/^[✅❌⚠️⏹️🎙️🔴⚪]\s*/, ''))}
                    className="p-2 rounded-xl bg-blue-50 dark:bg-slate-700 hover:bg-blue-100 text-blue-600 dark:text-blue-300 cursor-pointer shrink-0 border border-blue-200 dark:border-slate-600"
                    title={language === 'bn' ? 'ভয়েসে আবার শুনুন' : 'Replay Voice'}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {contacts
                .filter(c => {
                  if (!contactSearchQuery.trim()) return true;
                  const q = contactSearchQuery.toLowerCase().trim();
                  return (
                    c.name.toLowerCase().includes(q) ||
                    c.relationship.toLowerCase().includes(q) ||
                    (c.relationshipBn && c.relationshipBn.toLowerCase().includes(q)) ||
                    c.phone.includes(q)
                  );
                })
                .map(contact => (
                  <div key={contact.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-slate-200 dark:border-slate-700 shadow-sm transition-all hover:border-blue-400">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl ${contact.avatarBg} text-white flex items-center justify-center font-black text-lg shadow-md shrink-0`}>
                        {contact.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-800 dark:text-white text-base sm:text-lg">{contact.name}</h4>
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold">
                            {language === 'bn' ? contact.relationshipBn : contact.relationship}
                          </span>
                          <span className="text-base sm:text-lg font-black font-mono text-teal-700 dark:text-teal-400">
                            {contact.phone}
                          </span>
                        </div>
                      </div>
                    </div>
                    <a
                      href={`tel:${contact.phone}`}
                      onClick={(e) => {
                        onCallContact(contact);
                      }}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-sm sm:text-base shadow-md flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer border border-teal-500 shrink-0"
                    >
                      <Phone className="w-5 h-5 text-white animate-bounce" />
                      <span>{language === 'bn' ? '📞 ডায়াল করুন' : '📞 Dial'}</span>
                    </a>
                  </div>
                ))}

              {contacts.filter(c => {
                if (!contactSearchQuery.trim()) return true;
                const q = contactSearchQuery.toLowerCase().trim();
                return (
                  c.name.toLowerCase().includes(q) ||
                  c.relationship.toLowerCase().includes(q) ||
                  (c.relationshipBn && c.relationshipBn.toLowerCase().includes(q)) ||
                  c.phone.includes(q)
                );
              }).length === 0 && (
                <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-center space-y-2">
                  <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    {language === 'bn' ? `"${contactSearchQuery}" নামে কোনো পরিচিতি পাওয়া যায়নি।` : `No contact found for "${contactSearchQuery}".`}
                  </p>
                  <button
                    onClick={() => {
                      setContactSearchQuery('');
                      setVoiceSearchFeedback(null);
                    }}
                    className="text-xs font-black text-blue-600 hover:underline cursor-pointer"
                  >
                    {language === 'bn' ? 'সকল পরিচিতি আবার দেখুন' : 'Reset Search Filter'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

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

