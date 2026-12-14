import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Volume2, BellRing, CheckCircle2, Clock, X, VolumeX, Sparkles, AlertTriangle, Pill, Info } from 'lucide-react';
import { Medicine, Language, VoiceGender } from '../../types';
import { translateToBengaliText } from '../../utils/bengaliTranslator';

interface MedicineAlarmAlertProps {
  medicines: Medicine[];
  onToggleMedicine: (id: string, taken: boolean) => void;
  language: Language;
  voiceVolume?: number;
  speechRate?: number;
  voiceGender?: VoiceGender;
}

export const MedicineAlarmAlert: React.FC<MedicineAlarmAlertProps> = ({
  medicines,
  onToggleMedicine,
  language,
  voiceVolume = 1.5,
  speechRate = 1.0,
  voiceGender = 'female'
}) => {
  const [dueMedicine, setDueMedicine] = useState<Medicine | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<any>(null);
  const speechIntervalRef = useRef<any>(null);
  const snoozedMedsRef = useRef<Record<string, number>>({});

  // Web Audio Synth for Siren/Alarm Sound
  const startAlarmSound = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      setIsPlayingAudio(true);

      // Repeat siren pulse
      const playBeep = () => {
        if (!audioCtxRef.current) return;
        const now = ctx.currentTime;

        // Dual tone siren
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sine';

        osc1.frequency.setValueAtTime(880, now); // A5
        osc1.frequency.exponentialRampToValueAtTime(440, now + 0.3); // A4

        osc2.frequency.setValueAtTime(1200, now);
        osc2.frequency.exponentialRampToValueAtTime(600, now + 0.3);

        gain.gain.setValueAtTime(Math.min(0.3 * voiceVolume, 1.0), now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.35);
        osc2.stop(now + 0.35);
      };

      playBeep();
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(playBeep, 600);

      // Vibrate if supported
      if ('vibrate' in navigator) {
        navigator.vibrate([400, 200, 400, 200, 400]);
      }
    } catch (e) {
      console.error("Audio Context alarm error:", e);
    }
  };

  const stopAlarmSound = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (speechIntervalRef.current) {
      clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
  };

  const speakEmergencyNotice = (med: Medicine, isInterval: boolean = false) => {
    const nameBn = translateToBengaliText(med.name);
    const dosageBn = translateToBengaliText(med.dosage);
    const instBn = translateToBengaliText(med.instructions || '');

    let speechText = '';
    if (language === 'bn') {
      speechText = `জরুরী অ্যালার্ম! আপনার ${nameBn} ওষুধ খাওয়ার সময় হয়েছে। পরিমাণ ${dosageBn}। ${instBn ? 'নির্দেশনা: ' + instBn + '। ' : ''}অনুগ্রহ করে এখনই ওষুধ সেবন করুন।`;
    } else {
      speechText = `Emergency Medicine Alarm! It is time to take your medicine ${med.name}! Dosage: ${med.dosage}. ${med.instructions ? 'Instructions: ' + med.instructions + '. ' : ''}Please take it now.`;
    }

    // Try Web Speech API first if browser supports native Bengali voice
    let spokeViaBrowser = false;
    if ('speechSynthesis' in window) {
      try {
        if (!isInterval) {
          window.speechSynthesis.cancel();
        } else if (window.speechSynthesis.speaking) {
          return;
        }

        const voices = window.speechSynthesis.getVoices();
        const bnVoice = voices.find(v => v.lang.toLowerCase().startsWith('bn') || v.name.toLowerCase().includes('bangla') || v.name.toLowerCase().includes('bengali'));

        if (bnVoice) {
          const utterance = new SpeechSynthesisUtterance(speechText);
          utterance.voice = bnVoice;
          utterance.lang = bnVoice.lang;
          utterance.rate = speechRate;
          utterance.pitch = voiceGender === 'female' ? 1.15 : 0.85;
          window.speechSynthesis.speak(utterance);
          spokeViaBrowser = true;
        }
      } catch (e) {
        console.warn("Browser SpeechSynthesis failed, using server fallback:", e);
      }
    }

    // High quality audio fallback if browser does not have Bengali voice installed
    if (!spokeViaBrowser) {
      try {
        const audio = new Audio(`/api/tts?text=${encodeURIComponent(speechText)}&lang=bn`);
        audio.playbackRate = speechRate;
        audio.play().catch(err => console.error("Alarm audio play error:", err));
      } catch (e) {
        console.error("Alarm fallback TTS error:", e);
      }
    }
  };

  // Converts Bengali numerals (০-৯) to English numerals (0-9)
  const bnToEnNumbers = (str: string): string => {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    let result = str;
    for (let i = 0; i < 10; i++) {
      result = result.replaceAll(bnDigits[i], i.toString());
    }
    return result;
  };

  // Parses any medicine time string (e.g., "08:00 AM", "8:00am", "০৮:০০", "সকাল ৮:০০", "14:30")
  // returns total minutes from midnight (0..1439) or null
  const parseTimeToMinutes = (timeStr: string, timeSlot?: string): number | null => {
    if (!timeStr) return null;
    const normalized = bnToEnNumbers(timeStr.trim().toLowerCase());

    // Check for am/pm indicators or Bangla equivalents
    const isPM = normalized.includes('pm') || normalized.includes('রাত') || normalized.includes('দুপুর') || normalized.includes('সন্ধ্যা') || normalized.includes('বিকেল') || normalized.includes('night') || normalized.includes('evening') || normalized.includes('afternoon');
    const isAM = normalized.includes('am') || normalized.includes('সকাল') || normalized.includes('ভোর') || normalized.includes('morning');

    // Extract numbers: e.g. "8:00", "08:00", "14:30"
    const match = normalized.match(/(\d{1,2})\s*[:;.]\s*(\d{2})/);
    if (match) {
      let hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);

      if (isPM && hours < 12) {
        hours += 12;
      } else if (isAM && hours === 12) {
        hours = 0;
      }

      if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
        return hours * 60 + minutes;
      }
    }

    // Single number hour like "8 AM" or "8"
    const singleHourMatch = normalized.match(/(\d{1,2})\s*(am|pm|সকাল|রাত|দুপুর|বিকেল)?/);
    if (singleHourMatch && (isAM || isPM)) {
      let hours = parseInt(singleHourMatch[1], 10);
      if (isPM && hours < 12) hours += 12;
      if (isAM && hours === 12) hours = 0;
      if (hours >= 0 && hours < 24) return hours * 60;
    }

    // Fallback based on timeSlot
    const slot = (timeSlot || '').toLowerCase();
    if (slot.includes('morning') || slot.includes('সকাল')) return 8 * 60; // 8:00 AM
    if (slot.includes('noon') || slot.includes('midday') || slot.includes('দুপুর')) return 13 * 60; // 1:00 PM
    if (slot.includes('afternoon') || slot.includes('বিকেল')) return 17 * 60; // 5:00 PM
    if (slot.includes('night') || slot.includes('evening') || slot.includes('রাত')) return 20 * 60; // 8:00 PM

    return null;
  };

  const checkTimeMatch = (med: Medicine): boolean => {
    if (med.taken) return false;

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const scheduledMins = parseTimeToMinutes(med.time, med.timeSlot);

    if (scheduledMins === null) return false;

    // Direct match or overdue within 30 minutes on the same day
    const diff = currentMins - scheduledMins;
    if (diff >= 0 && diff <= 30) {
      return true;
    }

    return false;
  };

  // Check medicine schedules every 3 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const nowTs = Date.now();
      const untakenMeds = medicines.filter(m => !m.taken);

      for (const med of untakenMeds) {
        // Check if snoozed
        if (snoozedMedsRef.current[med.id] && nowTs < snoozedMedsRef.current[med.id]) {
          continue;
        }

        if (checkTimeMatch(med)) {
            if (!dueMedicine || dueMedicine.id !== med.id) {
              setDueMedicine(med);
              startAlarmSound();
              speakEmergencyNotice(med);

              // Repeat voice prompt every 15 seconds
              if (speechIntervalRef.current) clearInterval(speechIntervalRef.current);
              speechIntervalRef.current = setInterval(() => {
                speakEmergencyNotice(med, true);
              }, 15000);
            }
          break;
        }
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [medicines, dueMedicine, language]);

  // Clean up on unmount
  useEffect(() => {
    return () => stopAlarmSound();
  }, []);

  // Listen for global manual test trigger event
  useEffect(() => {
    const handleTestAlarmEvent = (e: CustomEvent) => {
      const testMed: Medicine = e.detail || {
        id: 'test_alarm_id',
        name: language === 'bn' ? 'জরুরী নাপা ৫০০ মিগ্রা' : 'Emergency Napa 500mg',
        dosage: '1 tablet',
        timeSlot: 'Morning',
        time: 'Now',
        instructions: language === 'bn' ? 'খাবার পর পানি দিয়ে সেবন করুন' : 'Take after meal with water',
        taken: false,
        color: 'red'
      };
      setDueMedicine(testMed);
      startAlarmSound();
      speakEmergencyNotice(testMed);

      if (speechIntervalRef.current) clearInterval(speechIntervalRef.current);
      speechIntervalRef.current = setInterval(() => {
        speakEmergencyNotice(testMed, true);
      }, 15000);
    };

    window.addEventListener('trigger-medicine-alarm' as any, handleTestAlarmEvent);
    return () => {
      window.removeEventListener('trigger-medicine-alarm' as any, handleTestAlarmEvent);
    };
  }, [language]);

  if (!dueMedicine) return null;

  const handleTakeMedicine = () => {
    stopAlarmSound();
    if (dueMedicine.id !== 'test_alarm_id') {
      onToggleMedicine(dueMedicine.id, true);
    }
    setDueMedicine(null);
  };

  const handleSnooze = () => {
    stopAlarmSound();
    // Snooze for 10 minutes
    snoozedMedsRef.current[dueMedicine.id] = Date.now() + 10 * 60 * 1000;
    setDueMedicine(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-red-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
      {/* Flashing Warning Glow Background */}
      <div className="absolute inset-0 bg-red-600/20 animate-pulse pointer-events-none" />

      <div className="relative bg-slate-900 border-4 border-red-500 w-full max-w-lg rounded-3xl p-6 sm:p-8 text-white text-center shadow-2xl shadow-red-600/60 overflow-hidden">
        
        {/* Top Emergency Beacon */}
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-red-600 flex items-center justify-center shadow-lg shadow-red-500/80 animate-bounce">
          <BellRing className="w-14 h-14 text-white animate-spin" />
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-500/30 border border-red-400 text-red-200 text-xs font-black uppercase tracking-wider mb-3">
          <AlertTriangle className="w-4 h-4 text-amber-300" />
          <span>{language === 'bn' ? 'জরুরী ওষুধ সতর্কবার্তা' : 'EMERGENCY MEDICINE ALARM'}</span>
        </div>

        <h3 className="text-3xl font-black text-white tracking-tight leading-tight">
          {language === 'bn' ? 'ওষুধ খাওয়ার সময় হয়েছে!' : 'Time to Take Your Medicine!'}
        </h3>

        <div className="my-6 p-5 rounded-2xl bg-slate-800/90 border border-red-500/50 text-left space-y-3 shadow-inner">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-400 uppercase tracking-wider">
              {language === 'bn' ? 'ওষুধের নাম' : 'Medicine Name'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
              <Clock className="w-3.5 h-3.5" />
              <span>{dueMedicine.time}</span>
            </span>
          </div>

          <p className="text-2xl font-black text-amber-300 flex items-center gap-2">
            <Pill className="w-6 h-6 shrink-0" />
            <span>{language === 'bn' ? translateToBengaliText(dueMedicine.name) : dueMedicine.name}</span>
          </p>

          <p className="text-sm font-medium text-slate-300">
            <span className="font-bold text-teal-300">{language === 'bn' ? 'মাত্রা: ' : 'Dosage: '}</span>
            {language === 'bn' ? translateToBengaliText(dueMedicine.dosage) : dueMedicine.dosage}
          </p>

          {dueMedicine.instructions && (
            <p className="text-xs text-slate-400 italic bg-slate-950 p-2.5 rounded-xl border border-slate-700 flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
              <span>{language === 'bn' ? translateToBengaliText(dueMedicine.instructions) : dueMedicine.instructions}</span>
            </p>
          )}
        </div>

        {/* Big Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={handleTakeMedicine}
            className="w-full py-5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black text-2xl shadow-xl shadow-emerald-500/40 transform active:scale-95 transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <CheckCircle2 className="w-8 h-8 text-slate-950" />
            <span>{language === 'bn' ? 'আমি ওষুধটি খেয়েছি' : 'I Have Taken Medicine'}</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleSnooze}
              className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold border border-slate-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-amber-400" />
              <span>{language === 'bn' ? '১০ মি. পরে (Snooze)' : 'Snooze 10 Min'}</span>
            </button>

            <button
              onClick={() => {
                stopAlarmSound();
                setDueMedicine(null);
              }}
              className="py-3 px-4 rounded-xl bg-red-950/60 hover:bg-red-900/80 text-red-300 text-sm font-bold border border-red-800 flex items-center justify-center gap-2 cursor-pointer"
            >
              <VolumeX className="w-4 h-4" />
              <span>{language === 'bn' ? 'অ্যালার্ম বন্ধ করুন' : 'Stop Ringing'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
