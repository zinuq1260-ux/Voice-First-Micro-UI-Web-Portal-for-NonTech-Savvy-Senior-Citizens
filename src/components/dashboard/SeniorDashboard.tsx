import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Phone,
  Pill,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Circle,
  Volume2,
  Globe,
  Search,
  X,
  MessageCircle,
  ArrowRight
} from 'lucide-react';
import { Medicine, Reminder, Contact, Language, VoiceGender, User, VoiceMessage } from '../../types';
import { VoiceMessenger } from '../ai/VoiceMessenger';
import { translateToBengaliText } from '../../utils/bengaliTranslator';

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
  voiceMessages?: VoiceMessage[];
  onSendVoiceMessage?: (audioData: string, sender: 'senior' | 'family') => Promise<void> | void;
  onMarkVoiceRead?: (id: string) => Promise<void> | void;
  onArchiveVoiceMessage?: (id: string, archive: boolean) => Promise<void> | void;
  onDeleteVoiceMessage?: (id: string) => Promise<void> | void;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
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
  voiceMessages = [],
  onSendVoiceMessage,
  onMarkVoiceRead,
  onArchiveVoiceMessage,
  onDeleteVoiceMessage,
  isAuthenticated = false,
  onRequireAuth
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'morning' | 'afternoon' | 'evening' | 'night'>('all');
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [isVoiceSearchingContact, setIsVoiceSearchingContact] = useState(false);
  const [voiceSearchFeedback, setVoiceSearchFeedback] = useState<string | null>(null);
  const [showVoiceMessages, setShowVoiceMessages] = useState(false);

  const isBn = language === 'bn';

  const textScaleClass =
    textSize === 'ultra' ? 'text-xl sm:text-2xl' :
    textSize === 'xlarge' ? 'text-lg sm:text-xl' :
    textSize === 'large' ? 'text-base sm:text-lg' :
    textSize === 'normal' ? 'text-sm sm:text-base' : 'text-sm';

  const headingScaleClass =
    textSize === 'ultra' ? 'text-2xl sm:text-4xl font-bold' :
    textSize === 'xlarge' ? 'text-2xl sm:text-3xl font-bold' :
    textSize === 'large' ? 'text-xl sm:text-2xl font-bold' :
    textSize === 'normal' ? 'text-lg sm:text-xl font-bold' : 'text-base sm:text-lg font-bold';

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);

      const voices = window.speechSynthesis.getVoices();
      const langPrefix = language === 'bn' ? 'bn' : 'en';
      const langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));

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

  const recognitionRef = React.useRef<any>(null);

  const processVoiceContactSearch = (spokenText: string) => {
    const raw = spokenText.trim();
    if (!raw) return;

    let cleaned = raw.toLowerCase();

    const bnStopWords = [
      'ফোন নম্বর দাও', 'ফোন নম্বর কত', 'ফোন দাও', 'ফোন করো', 'ফোন কর', 'কল দাও', 'কল করো', 'কল কর',
      'নম্বর দাও', 'নম্বর বলো', 'নম্বর কত', 'খুঁজে দাও', 'খুঁজুন', 'ডায়াল করো', 'ডায়াল কর',
      'কে ফোন করো', 'কে কল করো', 'কে ডায়াল করো', 'কে', 'কাকে', 'আমার', 'একটু', 'দাও', 'বলো', 'বল'
    ];
    bnStopWords.forEach(w => { cleaned = cleaned.replaceAll(w, ''); });

    const enStopWords = [
      'show number for', 'get number of', 'find number for', 'what is number of', 'phone number of',
      'call to', 'call', 'dial', 'phone', 'find', 'search', 'contact for', 'contact', 'number for', 'who is', 'please', 'give me'
    ];
    enStopWords.forEach(w => { cleaned = cleaned.replaceAll(w, ''); });

    const searchQuery = cleaned.trim() || raw;
    setContactSearchQuery(searchQuery);

    const q = searchQuery.toLowerCase();

    let matches = contacts.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.relationship.toLowerCase().includes(q) ||
      (c.relationshipBn && c.relationshipBn.toLowerCase().includes(q)) ||
      c.phone.includes(q)
    );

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
      const rel = isBn ? (top.relationshipBn || top.relationship) : top.relationship;
      const resText = isBn
        ? `পাওয়া গেছে: ${top.name} (${rel}), ফোন নম্বর: ${top.phone}`
        : `Found ${top.name} (${rel}), phone number: ${top.phone}`;
      setVoiceSearchFeedback(resText);
      speakText(resText);
    } else {
      const noText = isBn
        ? `"${raw}" নামে কোনো পরিচিতি পাওয়া যায়নি।`
        : `No contact matching "${raw}" was found.`;
      setVoiceSearchFeedback(noText);
      speakText(noText);
    }
  };

  const handleToggleVoiceSearchContact = () => {
    if (isVoiceSearchingContact) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.error(e);
        }
      }
      setIsVoiceSearchingContact(false);
      const offMsg = isBn ? 'মাইক্রোফোন বন্ধ করা হয়েছে।' : 'Microphone turned off.';
      setVoiceSearchFeedback(offMsg);
      speakText(offMsg);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    setIsVoiceSearchingContact(true);
    const listeningMsg = isBn
      ? 'শুনছি — নাম বা সম্পর্ক বলুন (যেমন: ডাক্তার, ছেলে, মেয়ে)। বন্ধ করতে আবার চাপুন।'
      : 'Listening — say a contact name or relation (e.g., Doctor, Son). Tap again to stop.';
    setVoiceSearchFeedback(listeningMsg);
    speakText(isBn ? 'মাইক্রোফোন চালু হয়েছে। নাম বলুন।' : 'Microphone is active. Say contact name.');

    if (!SpeechRecognition) {
      setTimeout(() => {
        setIsVoiceSearchingContact(false);
        const promptName = prompt(
          isBn ? 'ব্রাউজারে ভয়েস সাপোর্ট নেই। নাম বা সম্পর্ক লিখুন:' : 'Speech recognition not available. Enter name:',
          isBn ? 'ডাক্তার' : 'Doctor'
        );
        if (promptName) {
          processVoiceContactSearch(promptName);
        }
      }, 400);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = isBn ? 'bn-BD' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        setIsVoiceSearchingContact(false);
        const raw = event.results[0][0].transcript || '';
        processVoiceContactSearch(raw);
      };

      recognition.onerror = () => {
        setIsVoiceSearchingContact(false);
        const promptName = prompt(
          isBn ? 'ভয়েস গ্রহণে সমস্যা হয়েছে। নাম লিখুন:' : 'Voice input unavailable. Enter name:',
          isBn ? 'ডাক্তার' : 'Doctor'
        );
        if (promptName) {
          processVoiceContactSearch(promptName);
        } else {
          setVoiceSearchFeedback(isBn ? 'ভয়েস অনুসন্ধান বন্ধ হয়েছে। আবার চেষ্টা করতে চাপুন।' : 'Voice search stopped. Tap mic to try again.');
        }
      };

      recognition.onend = () => {
        setIsVoiceSearchingContact(false);
      };

      recognition.start();
    } catch {
      setIsVoiceSearchingContact(false);
    }
  };

  const getBengaliMedicineSpeech = (med: Medicine) => {
    const nameBn = translateToBengaliText(med.name);
    const dosageBn = translateToBengaliText(med.dosage);
    const slotBn = translateToBengaliText(med.timeSlot);
    const timeBn = translateToBengaliText(med.time);
    const instBn = med.instructions ? translateToBengaliText(med.instructions) : '';
    const takenBn = med.takenAt ? `খাওয়া হয়েছে ${translateToBengaliText(med.takenAt)}-এ` : '';

    let speech = `${nameBn}। ${dosageBn}। ${slotBn}, ${timeBn}`;
    if (takenBn) speech += `। ${takenBn}`;
    if (instBn) speech += `। ${instBn}`;
    return speech;
  };

  const speakFullMedicineSchedule = () => {
    if (medicines.length === 0) {
      speakText(isBn ? 'আজকের দিনে কোনো ওষুধ নির্ধারণ করা নেই।' : 'No medicines scheduled for today.');
      return;
    }

    let speech = isBn ? 'আজকের ওষুধের তালিকা: ' : "Today's medicine list: ";

    medicines.forEach((med, index) => {
      let slotBn = 'সময়';
      if (med.timeSlot === 'Morning') slotBn = 'সকালে';
      else if (med.timeSlot === 'Afternoon') slotBn = 'দুপুরে';
      else if (med.timeSlot === 'Evening') slotBn = 'সন্ধ্যায়';
      else if (med.timeSlot === 'Night') slotBn = 'রাতে';

      const nameBn = translateToBengaliText(med.name);
      const dosageBn = translateToBengaliText(med.dosage);
      const timeBn = translateToBengaliText(med.time);
      const instBn = translateToBengaliText(med.instructions || 'পানির সাথে সেবন করুন');

      if (isBn) {
        speech += `${index + 1}: ${slotBn} ${timeBn}-এ ${nameBn}, ${dosageBn}, ${instBn}। `;
      } else {
        speech += `${index + 1}: ${med.timeSlot} ${med.time} ${med.name}, dosage ${med.dosage}, ${med.instructions || ''}. `;
      }
    });

    speakText(speech);
  };

  const todayMedicines = medicines;
  const takenCount = medicines.filter(m => m.taken).length;
  const progressPercent = medicines.length > 0 ? Math.round((takenCount / medicines.length) * 100) : 0;
  const nextPendingMed = medicines.find(m => !m.taken);

  const filteredContacts = contacts.filter(c => {
    if (!contactSearchQuery.trim()) return true;
    const q = contactSearchQuery.toLowerCase().trim();
    return (
      c.name.toLowerCase().includes(q) ||
      c.relationship.toLowerCase().includes(q) ||
      (c.relationshipBn && c.relationshipBn.toLowerCase().includes(q)) ||
      c.phone.includes(q)
    );
  });

  const filteredMedicines = todayMedicines.filter(m => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'morning') return m.timeSlot === 'Morning';
    if (selectedCategory === 'afternoon') return m.timeSlot === 'Afternoon';
    if (selectedCategory === 'evening') return m.timeSlot === 'Evening';
    if (selectedCategory === 'night') return m.timeSlot === 'Night';
    return true;
  });

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 pb-20">
      {/* Focal Voice Companion Hero */}
      <section className="clinical-card p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs sm:text-sm font-semibold text-teal-700 dark:text-teal-400">
              {isBn ? 'কেয়ারভয়েস এআই · ডিজিটাল স্বাস্থ্য সহকারী' : 'CareVoice Assistant · Voice-First Senior Care'}
            </p>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-display font-bold text-slate-900 dark:text-white tracking-tight leading-[1.15] [text-wrap:balance]">
              {isBn
                ? (user?.name ? `আসসালামু আলাইকুম, ${user.name.split(' ')[0]}। কীভাবে সাহায্য করতে পারি?` : 'আজ আপনাকে কীভাবে সাহায্য করতে পারি?')
                : (user?.name ? `Good day, ${user.name.split(' ')[0]}. How can I help you?` : 'How can I help you today?')}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {isVoiceOpen
                ? (isBn ? 'এআই ভয়েস সহকারী চালু আছে — কথা বলুন বা বন্ধ করতে মাইক্রোফোনে চাপ দিন।' : 'Voice assistant is active — speak naturally or tap the microphone to stop.')
                : (isBn ? 'কথা বলতে ডানপাশের মাইক্রোফোনে একবার চাপ দিন। ধরে রাখার প্রয়োজন নেই।' : 'Tap the microphone once to start a natural voice conversation in Bangla or English.')}
            </p>

            {/* Next Medication Status Bar */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 border border-teal-200/60 dark:border-teal-800">
                  <Pill className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {isBn ? 'পরবর্তী ওষুধের সময়সূচী' : 'Next Scheduled Medication'}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {nextPendingMed
                      ? `${isBn ? translateToBengaliText(nextPendingMed.name) : nextPendingMed.name} · ${isBn ? translateToBengaliText(nextPendingMed.time) : nextPendingMed.time}`
                      : medicines.length > 0
                      ? (isBn ? 'আজকের সব ওষুধ খাওয়া সম্পন্ন হয়েছে' : 'All scheduled medications completed today')
                      : (isBn ? 'কোনো ওষুধ নির্ধারিত নেই' : 'No medications scheduled yet')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={speakFullMedicineSchedule}
                  className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{isBn ? 'তালিকা শুনুন' : 'Read Schedule'}</span>
                </button>
                {onToggleLanguage && (
                  <button
                    onClick={onToggleLanguage}
                    className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Globe className="w-4 h-4 text-slate-500" />
                    <span>{isBn ? 'English' : 'বাংলা'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Single-Tap Voice Control Orb */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div
              className={`w-60 h-60 sm:w-64 sm:h-64 rounded-full flex items-center justify-center transition-colors duration-200 ${
                isVoiceOpen
                  ? 'bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900'
                  : 'bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/50'
              }`}
            >
              <div
                className={`w-48 h-48 sm:w-52 sm:h-52 rounded-full flex items-center justify-center transition-colors duration-200 ${
                  isVoiceOpen
                    ? 'bg-red-100/80 dark:bg-red-900/30'
                    : 'bg-teal-100/70 dark:bg-teal-900/30'
                }`}
              >
                <button
                  onClick={() => {
                    if (isVoiceOpen) {
                      if (onCloseVoice) onCloseVoice();
                    } else {
                      onOpenVoice();
                    }
                  }}
                  aria-label={isVoiceOpen ? 'Stop Voice Assistant' : 'Start Voice Assistant'}
                  className={`w-36 h-36 sm:w-40 sm:h-40 rounded-full flex flex-col items-center justify-center border-4 border-white dark:border-slate-900 shadow-lg transition-transform duration-200 active:scale-95 cursor-pointer ${
                    isVoiceOpen
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-teal-700 hover:bg-teal-800 text-white'
                  }`}
                >
                  {isVoiceOpen ? (
                    <MicOff className="w-11 h-11 mb-1.5" />
                  ) : (
                    <Mic className="w-11 h-11 mb-1.5" />
                  )}
                  <span className="text-xs sm:text-sm font-bold tracking-wide">
                    {isVoiceOpen
                      ? (isBn ? 'বন্ধ করুন' : 'Tap to Stop')
                      : (isBn ? 'কথা বলুন' : 'Tap to Speak')}
                  </span>
                </button>
              </div>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              {isVoiceOpen
                ? (isBn ? 'সক্রিয় ভয়েস সেশন' : 'Active voice session')
                : (isBn ? '১-ট্যাপ ভয়েস চালু / বন্ধ' : '1-Tap Toggle · Bangla & English')}
            </p>
          </div>
        </div>
      </section>

      {/* Symmetrical 4-Column Quick Action Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Medicines */}
        <div className="clinical-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center border border-teal-200/60 dark:border-teal-800">
                <Pill className="w-5 h-5" />
              </div>
              <span className="text-sm font-mono font-bold tabular-nums text-teal-700 dark:text-teal-300">
                {takenCount}/{medicines.length}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isBn ? 'আজকের ওষুধপত্র' : "Today's Medicines"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isBn ? `${progressPercent}% সম্পন্ন হয়েছে` : `${progressPercent}% completed today`}
            </p>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full mt-4 overflow-hidden">
              <div className="bg-teal-600 h-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
          <a
            href="#medicines-section"
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <span>{isBn ? 'তালিকা দেখুন' : 'View Schedule'}</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {/* Card 2: Voice Inbox */}
        <div className="clinical-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center border border-indigo-200/60 dark:border-indigo-800">
                <MessageCircle className="w-5 h-5" />
              </div>
              {unreadVoiceCount > 0 && (
                <span className="text-xs font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                  {unreadVoiceCount} {isBn ? 'নতুন' : 'unread'}
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isBn ? 'ভয়েস মেসেজ' : 'Family Voice Inbox'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {unreadVoiceCount > 0
                ? (isBn ? `${unreadVoiceCount}টি নতুন ভয়েস বার্তা এসেছে` : `${unreadVoiceCount} new family voice messages`)
                : (isBn ? 'পরিবারের ভয়েস বার্তা শুনুন ও পাঠান' : 'Listen and reply to family voice notes')}
            </p>
          </div>
          <button
            onClick={() => setShowVoiceMessages(true)}
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{isBn ? 'মেসেজ খুলুন' : 'Open Inbox'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Card 3: Call Family */}
        <div className="clinical-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center border border-blue-200/60 dark:border-blue-800">
                <Phone className="w-5 h-5" />
              </div>
              <span className="text-sm font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300">
                {contacts.length}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isBn ? 'পরিজন ও ডাক্তার' : 'Family & Doctor'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {contacts.length > 0
                ? contacts.slice(0, 2).map(c => (isBn ? c.relationshipBn : c.relationship)).join(' · ')
                : (isBn ? 'দ্রুত কল ও ভয়েস অনুসন্ধান' : 'Quick dial and voice contact search')}
            </p>
          </div>
          <a
            href="#contacts-section"
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <span>{isBn ? 'সকল পরিচিতি' : 'All Contacts'}</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {/* Card 4: Emergency SOS */}
        <div className="rounded-2xl p-6 bg-red-600 text-white border border-red-700 flex flex-col justify-between shadow-sm">
          <div>
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">
              {isBn ? 'জরুরি সহায়তা (SOS)' : 'Emergency SOS'}
            </h2>
            <p className="text-sm text-red-100 mt-1">
              {isBn ? 'অসুস্থ বোধ করলে বা সাহায্য লাগলে চাপুন' : 'Alert family and helplines immediately'}
            </p>
          </div>
          <button
            onClick={onOpenSOS}
            className="mt-5 w-full py-3 px-4 rounded-xl bg-white hover:bg-red-50 text-red-700 font-bold text-sm sm:text-base transition-colors cursor-pointer"
          >
            {isBn ? 'SOS সাহায্য নিন' : 'Trigger SOS Alert'}
          </button>
        </div>
      </section>

      {/* Main Content Split: Medications (7 cols) & Reminders/Contacts (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Medication Schedule */}
        <section id="medicines-section" className="lg:col-span-7 clinical-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div>
              <h2 className={`${headingScaleClass} text-slate-900 dark:text-white`}>
                {isBn ? 'আজকের ওষুধ তালিকা' : 'Medication Schedule'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {isBn ? 'যেকোনো ওষুধে চাপ দিলে পড়ে শোনাবে' : 'Tap any medication card to hear instructions aloud'}
              </p>
            </div>
            <button
              onClick={speakFullMedicineSchedule}
              className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 text-xs sm:text-sm font-semibold flex items-center gap-2 border border-teal-200/80 dark:border-teal-800 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span>{isBn ? 'সব শুনুন' : 'Listen All'}</span>
            </button>
          </div>

          {/* Segmented Time Slot Filter */}
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
            {[
              { id: 'all', labelBn: 'সব', labelEn: 'All' },
              { id: 'morning', labelBn: 'সকাল', labelEn: 'Morning' },
              { id: 'afternoon', labelBn: 'দুপুর', labelEn: 'Afternoon' },
              { id: 'evening', labelBn: 'বিকাল', labelEn: 'Evening' },
              { id: 'night', labelBn: 'রাত', labelEn: 'Night' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setSelectedCategory(tab.id as any)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  selectedCategory === tab.id
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isBn ? tab.labelBn : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {todayMedicines.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                <Pill className="w-10 h-10 text-slate-400 mx-auto" />
                <h3 className="text-base font-bold text-slate-800 dark:text-white">
                  {isBn ? 'কোনো ওষুধ যুক্ত করা নেই' : 'No Medicines Scheduled'}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {isBn
                    ? 'পরিবার পোর্টাল থেকে ওষুধ যোগ করলে এখানে স্বয়ংক্রিয়ভাবে দেখা যাবে।'
                    : 'Medicines added from the Family Portal will appear here automatically.'}
                </p>
              </div>
            ) : filteredMedicines.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {isBn ? 'এই সময়ে কোনো ওষুধ নির্ধারিত নেই।' : 'No medicines scheduled for this time slot.'}
                </p>
              </div>
            ) : (
              filteredMedicines.map((med) => {
                const phrase = isBn
                  ? getBengaliMedicineSpeech(med)
                  : `${med.name}, dosage ${med.dosage}, scheduled for ${med.timeSlot} at ${med.time}. ${med.instructions || ''}`;

                return (
                  <div
                    key={med.id}
                    onClick={() => speakText(phrase)}
                    className={`p-5 rounded-xl border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                      med.taken
                        ? 'bg-teal-50/40 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800/70'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-500'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleMedicine(med.id, !med.taken);
                        }}
                        aria-label={med.taken ? 'Mark as pending' : 'Mark as taken'}
                        className="w-12 h-12 rounded-xl flex items-center justify-center transition-colors shrink-0 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {med.taken ? (
                          <CheckCircle2 className="w-8 h-8 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <Circle className="w-8 h-8 text-slate-300 dark:text-slate-600 hover:text-teal-600" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <h3 className={`${textScaleClass} font-bold text-slate-900 dark:text-white ${med.taken ? 'line-through text-slate-400 dark:text-slate-500' : ''}`}>
                            {isBn ? translateToBengaliText(med.name) : med.name}
                          </h3>
                          <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                            · {isBn ? translateToBengaliText(med.dosage) : med.dosage}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 flex items-center gap-2 flex-wrap font-mono tabular-nums">
                          <span>
                            {isBn ? translateToBengaliText(med.timeSlot) : med.timeSlot} · {isBn ? translateToBengaliText(med.time) : med.time}
                          </span>
                          {med.takenAt && (
                            <span className="text-teal-700 dark:text-teal-400 font-sans font-semibold">
                              · {isBn ? `খাওয়া হয়েছে (${translateToBengaliText(med.takenAt)})` : `Taken at ${med.takenAt}`}
                            </span>
                          )}
                        </p>
                        {med.instructions && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {isBn ? translateToBengaliText(med.instructions) : med.instructions}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(phrase);
                      }}
                      className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-700 dark:text-slate-200 hover:text-teal-700 shrink-0 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                      title={isBn ? 'শুনতে চাপ দিন' : 'Read aloud'}
                    >
                      <Volume2 className="w-4 h-4" />
                      <span className="hidden sm:inline">{isBn ? 'শুনুন' : 'Listen'}</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right 5 Cols: Reminders & Contacts */}
        <div className="lg:col-span-5 space-y-6">
          {/* Today's Reminders */}
          <section className="clinical-card p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-teal-600" />
                <span>{isBn ? 'আজকের রিমাইন্ডার' : "Today's Reminders"}</span>
              </h2>
              <span className="text-xs font-mono font-semibold tabular-nums text-slate-500">
                {reminders.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {reminders.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center border border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isBn ? 'কোনো রিমাইন্ডার সেট করা নেই' : 'No reminders scheduled'}
                  </p>
                </div>
              ) : (
                reminders.map(rem => (
                  <div
                    key={rem.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                        {isBn ? rem.titleBn : rem.title}
                      </h3>
                      <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">{rem.time}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        rem.completed
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {rem.completed ? (isBn ? 'সম্পন্ন' : 'Done') : (isBn ? 'বাকি' : 'Pending')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Contacts & National Helplines */}
          <section id="contacts-section" className="clinical-card p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Phone className="w-5 h-5 text-teal-600" />
                <span>{isBn ? 'পরিজন ও জরুরি হটলাইন' : 'Family & National Helplines'}</span>
              </h2>
            </div>

            {/* National Helplines */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="tel:999"
                className="p-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{isBn ? '৯৯৯ জরুরি সেবা' : '999 Emergency'}</span>
              </a>
              <a
                href="tel:16263"
                className="p-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{isBn ? '১৬২৬৩ স্বাস্থ্য' : '16263 Health'}</span>
              </a>
            </div>

            {/* Voice Contact Finder */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isBn ? 'ভয়েস বা টেক্সটে নম্বর খুঁজুন' : 'Find Contact by Voice or Name'}
                </span>
                {contactSearchQuery && (
                  <button
                    onClick={() => {
                      setContactSearchQuery('');
                      setVoiceSearchFeedback(null);
                    }}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{isBn ? 'সব দেখুন' : 'Reset'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleToggleVoiceSearchContact}
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    isVoiceSearchingContact
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-teal-700 hover:bg-teal-800 text-white'
                  }`}
                  title={isVoiceSearchingContact ? (isBn ? 'মাইক্রোফোন বন্ধ করুন' : 'Stop listening') : (isBn ? 'কথা বলে খুঁজুন' : 'Tap to speak')}
                >
                  {isVoiceSearchingContact ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </button>
                <div className="flex-1 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    value={contactSearchQuery}
                    onChange={(e) => processVoiceContactSearch(e.target.value)}
                    placeholder={isBn ? 'নাম বা সম্পর্ক লিখুন...' : 'Search name, relation, phone...'}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </div>
              </div>

              {/* Quick Filter Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { labelBn: 'ডাক্তার', labelEn: 'Doctor', query: 'ডাক্তার' },
                  { labelBn: 'ছেলে', labelEn: 'Son', query: 'ছেলে' },
                  { labelBn: 'মেয়ে', labelEn: 'Daughter', query: 'মেয়ে' },
                  { labelBn: 'জরুরি', labelEn: 'Emergency', query: 'জরুরী' }
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => processVoiceContactSearch(chip.query)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                  >
                    {isBn ? chip.labelBn : chip.labelEn}
                  </button>
                ))}
              </div>

              {voiceSearchFeedback && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                  <span>{voiceSearchFeedback}</span>
                  <button
                    onClick={() => speakText(voiceSearchFeedback)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title={isBn ? 'আবার শুনুন' : 'Replay'}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Contacts List */}
            <div className="space-y-3">
              {filteredContacts.map(contact => (
                <div
                  key={contact.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-xl ${contact.avatarBg || 'bg-teal-700'} text-white flex items-center justify-center font-bold text-base shrink-0`}>
                      {contact.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                        {contact.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{isBn ? contact.relationshipBn : contact.relationship}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                          {contact.phone}
                        </span>
                      </p>
                    </div>
                  </div>
                  <a
                    href={`tel:${contact.phone}`}
                    onClick={() => onCallContact(contact)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shrink-0"
                  >
                    <Phone className="w-4 h-4" />
                    <span>{isBn ? 'কল করুন' : 'Call'}</span>
                  </a>
                </div>
              ))}

              {filteredContacts.length === 0 && (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    {contactSearchQuery
                      ? (isBn ? `"${contactSearchQuery}" নামে কোনো পরিচিতি পাওয়া যায়নি।` : `No contact found for "${contactSearchQuery}".`)
                      : (isBn ? 'এখনও কোনো পরিচিতি যোগ করা হয়নি।' : 'No contacts saved yet.')}
                  </p>
                  {contactSearchQuery && (
                    <button
                      onClick={() => {
                        setContactSearchQuery('');
                        setVoiceSearchFeedback(null);
                      }}
                      className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      {isBn ? 'সকল পরিচিতি দেখুন' : 'Show All Contacts'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Voice Messenger Modal */}
      {showVoiceMessages && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-lg h-[80vh] relative bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
            <button
              onClick={() => setShowVoiceMessages(false)}
              aria-label="Close voice messages"
              className="absolute -top-3 -right-3 w-10 h-10 bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-full flex items-center justify-center shadow-lg border border-slate-200 dark:border-slate-700 z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <VoiceMessenger
              role="senior"
              language={language}
              messages={voiceMessages}
              onSendMessage={onSendVoiceMessage}
              onMarkAsRead={onMarkVoiceRead}
              onArchiveMessage={onArchiveVoiceMessage}
              onDeleteMessage={onDeleteVoiceMessage}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
            />
          </div>
        </div>
      )}
    </div>
  );
};
