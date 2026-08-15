import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Phone, X, AlertTriangle, MapPin, CheckCircle, Volume2, VolumeX, BellRing, Sparkles } from 'lucide-react';
import { Contact, Language } from '../../types';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  contacts: Contact[];
  voiceVolume?: number;
  speechRate?: number;
}

export const BD_HELPLINES = [
  { id: 'bd_999', name: 'জাতীয় জরুরি সেবা (999)', nameEn: 'National Emergency (999)', phone: '999', desc: 'পুলিশ, ফায়ার সার্ভিস ও অ্যাম্বুলেন্স', descEn: 'Police, Fire Service & Ambulance', bg: 'bg-red-600 text-white' },
  { id: 'bd_16263', name: 'স্বাস্থ্য বাতায়ন (16263)', nameEn: 'Health Helpline (16263)', phone: '16263', desc: '২৪/৭ সরকারি ডাক্তার ও স্বাস্থ্য সেবা', descEn: '24/7 Doctor & Health Advice', bg: 'bg-emerald-600 text-white' },
  { id: 'bd_109', name: 'নারী ও শিশু সহায়তায় (109)', nameEn: 'Women & Child Helpline (109)', phone: '109', desc: 'নারী ও শিশু নির্যাতন প্রতিরোধ সেল', descEn: 'Helpline for Women & Children', bg: 'bg-purple-600 text-white' },
  { id: 'bd_333', name: 'জাতীয় তথ্য সেবা (333)', nameEn: 'National Information (333)', phone: '333', desc: 'সরকারি সেবা ও সহায়তা বাতায়ন', descEn: 'Government Info & Services', bg: 'bg-blue-600 text-white' },
  { id: 'bd_1090', name: 'দুর্যোগের আগাম বার্তা (1090)', nameEn: 'Disaster Early Warning (1090)', phone: '1090', desc: 'দুর্যোগ ব্যবস্থাপনা বাতায়ন', descEn: 'Disaster Management Helpline', bg: 'bg-amber-600 text-white' },
];

export const EmergencyModal: React.FC<EmergencyModalProps> = ({
  isOpen,
  onClose,
  language,
  contacts,
  voiceVolume = 1.5,
  speechRate = 1.0
}) => {
  const [countdown, setCountdown] = useState(5);
  const [sosTriggered, setSosTriggered] = useState(false);
  const [alertSent, setAlertSent] = useState(false);
  const [isSirenMuted, setIsSirenMuted] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sirenIntervalRef = useRef<any>(null);

  // Play High-Decibel Siren Sound
  const startSiren = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const playSirenPulse = () => {
        if (!audioCtxRef.current || isSirenMuted) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(900, now);
        osc.frequency.linearRampToValueAtTime(1400, now + 0.25);
        osc.frequency.linearRampToValueAtTime(900, now + 0.5);

        gain.gain.setValueAtTime(Math.min(0.4 * voiceVolume, 1.0), now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.5);
      };

      playSirenPulse();
      if (sirenIntervalRef.current) clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = setInterval(playSirenPulse, 600);

      if ('vibrate' in navigator) {
        navigator.vibrate([500, 200, 500, 200, 500]);
      }
    } catch (err) {
      console.error("Audio Context Siren Error:", err);
    }
  };

  const stopSiren = () => {
    if (sirenIntervalRef.current) {
      clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakEmergencyAnnouncement = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const text = language === 'bn'
        ? 'জরুরী অ্যালার্ট সক্রিয় করা হয়েছে! পরিবার ও বাংলাদেশ ৯৯৯ জাতীয় জরুরী সেবা হটলাইনে যোগাযোগ করা হচ্ছে।'
        : 'Emergency SOS activated! Contacting family and Bangladesh 999 helpline immediately.';
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      utterance.rate = speechRate;
      utterance.pitch = 1.2;
      utterance.volume = Math.min(voiceVolume, 1.0);

      const voices = window.speechSynthesis.getVoices();
      const langVoices = voices.filter(v => 
        v.lang.toLowerCase().startsWith(language === 'bn' ? 'bn' : 'en') || 
        (language === 'bn' && (v.name.toLowerCase().includes('bangla') || v.name.toLowerCase().includes('bengali') || v.lang.toLowerCase().includes('bn')))
      );

      if (language === 'bn') {
        const bdVoice = langVoices.find(v => v.lang.includes('bn') || v.name.toLowerCase().includes('bangla') || v.name.toLowerCase().includes('bengali')) || voices.find(v => v.lang.includes('bn'));
        if (bdVoice) utterance.voice = bdVoice;
      } else {
        if (langVoices[0]) utterance.voice = langVoices[0];
      }

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      window.speechSynthesis.speak(utterance);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setCountdown(5);
      setSosTriggered(false);
      setAlertSent(false);
      stopSiren();
      return;
    }

    // Trigger siren sound and announcement
    startSiren();
    speakEmergencyAnnouncement();

    // Trigger backend server emergency alert
    const token = localStorage.getItem('carevoice_token');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    fetch('/api/emergency/trigger', {
      method: 'POST',
      headers,
      body: JSON.stringify({ trigger: 'Senior SOS Emergency Pressed', timestamp: new Date().toISOString() })
    })
      .then(() => {
        window.dispatchEvent(new CustomEvent('emergency-sos-triggered', {
          detail: { trigger: 'Senior SOS Emergency Pressed', timestamp: new Date().toISOString() }
        }));
      })
      .catch(err => console.error(err));

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setSosTriggered(true);
          setAlertSent(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      stopSiren();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const familyEmergencyContacts = contacts.filter(c => c.isEmergency);

  return (
    <div className="fixed inset-0 z-50 bg-red-950/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn overflow-y-auto">
      {/* Background Pulsing Emergency Glow */}
      <div className="absolute inset-0 bg-red-600/20 animate-pulse pointer-events-none" />

      <div className="relative bg-red-900 border-4 border-red-500 w-full max-w-3xl rounded-3xl shadow-2xl p-6 sm:p-8 text-white text-center space-y-6 my-8 my-auto">
        
        {/* Top Header Controls */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => {
              if (isSirenMuted) {
                setIsSirenMuted(false);
                startSiren();
              } else {
                setIsSirenMuted(true);
                stopSiren();
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-red-950 hover:bg-red-900 text-xs font-bold flex items-center gap-2 border border-red-700 cursor-pointer"
          >
            {isSirenMuted ? <VolumeX className="w-4 h-4 text-yellow-300" /> : <Volume2 className="w-4 h-4 text-emerald-300 animate-pulse" />}
            <span>{isSirenMuted ? (language === 'bn' ? 'সাইরেন সাউন্ড চালু করুন' : 'Unmute Siren') : (language === 'bn' ? 'সাইরেন মিউট করুন' : 'Mute Siren')}</span>
          </button>

          <button
            onClick={() => {
              stopSiren();
              onClose();
            }}
            className="p-2 rounded-full bg-red-950 hover:bg-red-800 text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* SOS Animated Beacon Icon */}
        <div className="w-24 h-24 rounded-full bg-white text-red-600 flex items-center justify-center mx-auto shadow-2xl shadow-red-500/80 animate-bounce">
          <ShieldAlert className="w-14 h-14" />
        </div>

        {/* Title */}
        <div className="space-y-2">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
            {language === 'bn' ? '🚨 জরুরী অবস্থা SOS অ্যালার্ট সক্রিয়!' : '🚨 EMERGENCY SOS ALERT ACTIVE'}
          </h2>
          <p className="text-base sm:text-lg text-red-100 font-medium max-w-xl mx-auto">
            {language === 'bn'
              ? 'পরিবারের সদস্যদের ফোন অ্যালার্ট পাঠানো হচ্ছে এবং সরাসরি কল করার সুযোগ দেওয়া হলো।'
              : 'Alerting family members and displaying Bangladesh emergency national helplines.'}
          </p>
        </div>

        {/* Countdown Box */}
        {!sosTriggered ? (
          <div className="p-5 rounded-2xl bg-red-800/80 border border-red-400 space-y-3">
            <p className="text-sm font-bold">
              {language === 'bn' ? 'ভুলবশত হয়ে থাকলে বাতিল করতে নিচে চাপুন:' : 'Tap below to cancel if triggered by mistake:'}
            </p>
            <div className="text-5xl font-black text-amber-300 animate-pulse">{countdown}</div>
            <button
              onClick={() => {
                stopSiren();
                onClose();
              }}
              className="px-8 py-3.5 rounded-2xl bg-white text-red-800 font-black text-lg shadow-xl hover:bg-red-50 transition-transform active:scale-95 cursor-pointer"
            >
              {language === 'bn' ? 'আমি নিরাপদ, বাতিল করুন' : 'I am Safe - Cancel SOS'}
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-emerald-950 border border-emerald-500 space-y-2 text-emerald-100">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto animate-bounce" />
            <h3 className="text-xl font-bold">
              {language === 'bn' ? 'পরিবারের সকলের ফোনে সংকেত ও সাইরেন অ্যালার্ট পাঠানো হয়েছে!' : 'SOS Alert Transmitted to Family Dashboard!'}
            </h3>
          </div>
        )}

        {/* SECTION 1: Bangladesh National Emergency Helplines */}
        <div className="space-y-3 pt-4 border-t border-red-800 text-left">
          <div className="flex items-center justify-between">
            <h4 className="text-lg font-black text-amber-300 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" />
              <span>{language === 'bn' ? '🇧🇩 বাংলাদেশ সরকারি জরুরী হেল্পলাইনসমূহ:' : '🇧🇩 Bangladesh Emergency National Helplines:'}</span>
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BD_HELPLINES.map(item => (
              <a
                key={item.id}
                href={`tel:${item.phone}`}
                className={`p-3.5 rounded-2xl ${item.bg} font-bold flex items-center justify-between shadow-lg hover:brightness-110 transition-all border border-white/20`}
              >
                <div>
                  <p className="text-base font-black">{language === 'bn' ? item.name : item.nameEn}</p>
                  <p className="text-xs opacity-90">{language === 'bn' ? item.desc : item.descEn}</p>
                </div>
                <div className="flex items-center gap-2 bg-white/20 px-3 py-2 rounded-xl text-white font-black text-sm">
                  <Phone className="w-4 h-4 animate-bounce" />
                  <span>{item.phone}</span>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* SECTION 2: Family Emergency Contacts Added by Family */}
        <div className="space-y-3 pt-4 border-t border-red-800 text-left">
          <h4 className="text-lg font-black text-red-200 flex items-center gap-2">
            <Phone className="w-5 h-5 text-red-300" />
            <span>{language === 'bn' ? '👨‍👩‍👧 পরিবারের জরুরি যোগাযোগসমূহ (Family Contacts):' : '👨‍👩‍👧 Family Emergency Contacts:'}</span>
          </h4>

          {familyEmergencyContacts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {familyEmergencyContacts.map(c => (
                <a
                  key={c.id}
                  href={`tel:${c.phone}`}
                  className="p-3.5 rounded-2xl bg-white text-slate-900 font-bold flex items-center justify-between shadow-lg hover:bg-slate-100 transition-all border border-slate-200"
                >
                  <div>
                    <p className="text-base font-black text-slate-900">{c.name}</p>
                    <p className="text-xs text-red-600 font-bold">
                      {language === 'bn' ? c.relationshipBn || c.relationship : c.relationship} • {c.phone}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-red-600 text-white shadow">
                    <Phone className="w-5 h-5 animate-bounce" />
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-xs text-red-200 font-medium">
              {language === 'bn'
                ? 'পরিবার পোর্টাল (Family Portal) থেকে যেকোনো সময় নতুন জরুরী নম্বর যোগ করা যাবে।'
                : 'Additional custom emergency contact numbers can be added anytime by family members in Family Portal.'}
            </div>
          )}
        </div>

        {/* Bottom Close Button */}
        <div className="pt-2">
          <button
            onClick={() => {
              stopSiren();
              onClose();
            }}
            className="w-full py-3.5 rounded-2xl bg-red-950 hover:bg-red-950/80 text-red-200 font-bold text-base border border-red-800 transition-colors cursor-pointer"
          >
            {language === 'bn' ? 'অ্যালার্ট বন্ধ ও স্ক্রিন ক্লোজ করুন' : 'Stop Alert & Close Screen'}
          </button>
        </div>

      </div>
    </div>
  );
};
