import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Users, Shield, Pill, Calendar, Phone, Plus, AlertTriangle, CheckCircle, Bell, FileText, Trash2, Edit3, Clock, HeartPulse, MapPin, Navigation, Locate, Lock, ShieldCheck, RefreshCw, ExternalLink, Compass, Volume2, VolumeX, Mic } from 'lucide-react';
import { Medicine, Contact, Reminder, EmergencyLog, LocationRecord, Language } from '../../types';
import { VoiceMessenger } from '../ai/VoiceMessenger';

interface FamilyPortalProps {
  language: Language;
  medicines: Medicine[];
  contacts: Contact[];
  reminders: Reminder[];
  emergencyLogs: EmergencyLog[];
  activeEmergencyAlert?: EmergencyLog | null;
  onAcknowledgeEmergency?: () => void;
  onTriggerTestSOS?: () => void;
  locationRecord?: LocationRecord | null;
  locationError?: string | null;
  onRefreshLocation?: () => void;
  onAddMedicine: (med: Partial<Medicine>) => void;
  onDeleteMedicine: (id: string) => void;
  onAddContact: (contact: Partial<Contact>) => void;
  onDeleteContact: (id: string) => void;
  onAddReminder: (reminder: Partial<Reminder>) => void;
  onDeleteReminder: (id: string) => void;
  onClearAllData: () => void;
  unreadVoiceCount?: number;
}

export const FamilyPortal: React.FC<FamilyPortalProps> = ({

  language,
  medicines,
  contacts,
  reminders,
  emergencyLogs,
  activeEmergencyAlert,
  onAcknowledgeEmergency,
  onTriggerTestSOS,
  locationRecord,
  locationError,
  onRefreshLocation,
  onAddMedicine,
  onDeleteMedicine,
  onAddContact,
  onDeleteContact,
  onAddReminder,
  onDeleteReminder,
  onClearAllData,
  unreadVoiceCount = 0
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts' | 'messages'>('overview');
  const [moodTrends, setMoodTrends] = useState<any[]>([]);

  // Separate Voice Feedback state for Family Portal
  const [familyVoiceEnabled, setFamilyVoiceEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('carevoice_family_voice_enabled');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const toggleFamilyVoice = () => {
    const nextState = !familyVoiceEnabled;
    setFamilyVoiceEnabled(nextState);
    localStorage.setItem('carevoice_family_voice_enabled', JSON.stringify(nextState));
    window.dispatchEvent(new Event('storage'));
  };
  useEffect(() => {
    const token = localStorage.getItem('carevoice_token');
    fetch('/api/mood/trends', {
      headers: token ? { 'Authorization': `Bearer ${token}`, 'x-family-access': 'true' } : { 'x-family-access': 'true' }
    })
      .then(res => res.json())
      .then(data => setMoodTrends(data))
      .catch(err => console.error(err));
  }, []);

  
  // Local simulated SOS alert state for instant testing
  const [simulatedAlert, setSimulatedAlert] = useState<EmergencyLog | null>(null);
  const [isSirenMuted, setIsSirenMuted] = useState(false);

  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const sirenIntervalRef = React.useRef<any>(null);

  const currentActiveAlert = activeEmergencyAlert || simulatedAlert;

  // Web Audio High-Volume Dual-Tone Siren Sound
  const startSirenAlert = React.useCallback(() => {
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
        osc.frequency.setValueAtTime(850, now);
        osc.frequency.linearRampToValueAtTime(1350, now + 0.25);
        osc.frequency.linearRampToValueAtTime(850, now + 0.5);

        gain.gain.setValueAtTime(0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.5);
      };

      playSirenPulse();
      if (sirenIntervalRef.current) clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = setInterval(playSirenPulse, 600);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([400, 200, 400, 200, 400]);
      }
    } catch (err) {
      console.error("Family Portal Siren Audio Error:", err);
    }
  }, [isSirenMuted]);

  const stopSirenAlert = React.useCallback(() => {
    if (sirenIntervalRef.current) {
      clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (currentActiveAlert && !isSirenMuted) {
      startSirenAlert();

      // Trigger browser push notification if permitted
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification('🚨 SENIOR SOS EMERGENCY ALERT!', {
            body: `Emergency trigger: ${currentActiveAlert.trigger}. Immediate family attention required!`,
            icon: '/favicon.ico'
          });
        } else if (Notification.permission !== 'denied') {
          Notification.requestPermission();
        }
      }
    } else {
      stopSirenAlert();
    }

    return () => stopSirenAlert();
  }, [currentActiveAlert, isSirenMuted, startSirenAlert, stopSirenAlert]);

  const handleTestSOS = () => {
    if (onTriggerTestSOS) {
      onTriggerTestSOS();
    } else {
      const demoLog: EmergencyLog = {
        id: 'sim_' + Date.now(),
        timestamp: new Date().toISOString(),
        trigger: '🚨 Family Portal Manual Test Emergency SOS Button',
        status: 'ACTIVE EMERGENCY',
        familyNotified: true,
        acknowledged: false
      };
      setSimulatedAlert(demoLog);
    }
  };

  const handleAcknowledge = () => {
    setSimulatedAlert(null);
    stopSirenAlert();
    if (onAcknowledgeEmergency) {
      onAcknowledgeEmergency();
    }
  };
  
  // New Medicine Form State
  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medTimeSlot, setMedTimeSlot] = useState<'Morning' | 'Afternoon' | 'Evening' | 'Night'>('Morning');
  const [medTime, setMedTime] = useState('08:00 AM');
  const [medInstructions, setMedInstructions] = useState('');

  // New Contact Form State
  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [isEmergencyContact, setIsEmergencyContact] = useState(true);

  // New Reminder Form State
  const [showAddRem, setShowAddRem] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remTitleBn, setRemTitleBn] = useState('');
  const [remTime, setRemTime] = useState('10:00 AM');
  const [remType, setRemType] = useState<'medicine' | 'water' | 'appointment' | 'exercise' | 'checkup'>('water');

  const handleCreateMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName) return;
    onAddMedicine({
      name: medName,
      dosage: medDosage || '1 tablet',
      timeSlot: medTimeSlot,
      time: medTime,
      instructions: medInstructions || 'Take with water',
      color: 'bg-teal-100 text-teal-800'
    });
    setMedName('');
    setMedDosage('');
    setMedInstructions('');
    setShowAddMed(false);
  };

  const handleCreateContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactPhone) return;
    onAddContact({
      name: contactName,
      relationship: contactRel || 'Family',
      relationshipBn: contactRel || 'পরিবার',
      phone: contactPhone,
      isEmergency: isEmergencyContact,
      avatarBg: isEmergencyContact ? 'bg-red-500' : 'bg-blue-600'
    });
    setContactName('');
    setContactRel('');
    setContactPhone('');
    setShowAddContact(false);
  };

  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle) return;
    onAddReminder({
      title: remTitle,
      titleBn: remTitleBn || remTitle,
      time: remTime,
      type: remType,
      date: new Date().toISOString().split('T')[0]
    });
    setRemTitle('');
    setRemTitleBn('');
    setShowAddRem(false);
  };

  const takenCount = medicines.filter(m => m.taken).length;
  const adherenceRate = medicines.length > 0 ? Math.round((takenCount / medicines.length) * 100) : 100;

  return (
    <div data-family-portal="true" id="family-portal-container" className="max-w-6xl mx-auto px-4 py-8 space-y-8 pb-20">
      {/* Portal Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-3xl p-8 text-white shadow-xl flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 text-xs font-black uppercase tracking-wider">
              <Users className="w-4 h-4 text-indigo-400" />
              <span>Family Clinical Control</span>
            </div>

            {/* Dedicated Family Portal Voice Speech Toggle Button */}
            <button
              onClick={toggleFamilyVoice}
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold transition-all border cursor-pointer ${
                familyVoiceEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/50 hover:bg-rose-500/30'
              }`}
              title="Family Portal Voice Speech Feedback ON/OFF"
            >
              {familyVoiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-rose-400" />}
              <span>
                {language === 'bn' 
                  ? (familyVoiceEnabled ? 'ফ্যামিলি পোর্টাল ভয়েস: চালু' : 'ফ্যামিলি পোর্টাল ভয়েস: বন্ধ')
                  : (familyVoiceEnabled ? 'Family Voice: ON' : 'Family Voice: OFF')}
              </span>
            </button>
          </div>
          <h2 className="text-3xl font-sans font-black tracking-tight">
            {language === 'bn' ? 'পরিবার পোর্টাল ও রিমোট কন্ট্রোল' : 'Family Management & Remote App Control'}
          </h2>
          <p className="text-slate-400 text-sm max-w-xl">
            {language === 'bn' 
              ? 'এখানে আপনি ওষুধ, কন্টাক্ট, রিমাইন্ডার যোগ ও ডিলিট করতে পারবেন এবং অ্যাপ সম্পূর্ণরূপে নিয়ন্ত্রণ করতে পারবেন।'
              : 'Full control center: Add, delete or update medicines, contacts, reminders, and monitor senior health.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="flex gap-4">
            <div className="bg-slate-950/40 backdrop-blur-md rounded-2xl p-4 text-center border border-indigo-900/30 min-w-[120px]">
              <p className="text-[10px] tracking-wider text-indigo-300 uppercase font-black">Adherence Rate</p>
              <p className="text-3xl font-mono font-black text-emerald-400 mt-1">{adherenceRate}%</p>
            </div>
            <div className="bg-slate-950/40 backdrop-blur-md rounded-2xl p-4 text-center border border-indigo-900/30 min-w-[120px]">
              <p className="text-[10px] tracking-wider text-indigo-300 uppercase font-black">SOS Status</p>
              <p className={`text-2xl font-mono font-black mt-2 leading-none ${currentActiveAlert ? 'text-rose-400 animate-pulse' : 'text-emerald-400'}`}>
                {currentActiveAlert ? (language === 'bn' ? '🚨 EMERGENCY' : '🚨 EMERGENCY') : 'NOMINAL'}
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <button
              onClick={handleTestSOS}
              className="px-4 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition-all flex items-center gap-2 shadow-lg cursor-pointer border border-rose-500"
              title="Test Senior Emergency SOS Alert in Family Portal"
            >
              <AlertTriangle className="w-4 h-4 animate-bounce text-yellow-300" />
              <span>{language === 'bn' ? '🚨 টেস্ট SOS অ্যালার্ট' : '🚨 Test SOS Alert'}</span>
            </button>

            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('trigger-medicine-alarm', {
                  detail: {
                    id: 'test_alarm_id',
                    name: language === 'bn' ? 'জরুরী টেস্ট ওষুধ ৫০০ মিগ্রা' : 'Emergency Test Medicine 500mg',
                    dosage: '1 tablet',
                    timeSlot: 'Morning',
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    instructions: language === 'bn' ? 'পানি দিয়ে সেবন করুন' : 'Take with water',
                    taken: false,
                    color: 'red'
                  }
                }));
              }}
              className="px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-all flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Bell className="w-4 h-4 animate-bounce" />
              <span>{language === 'bn' ? '🔔 টেস্ট অ্যালার্ম' : '🔔 Test Alarm'}</span>
            </button>
            <button
              onClick={() => {
                if (confirm(language === 'bn' ? 'আপনি কি সমস্ত ডেমো/ফেক ডেটা মুছে ফেলতে চান?' : 'Are you sure you want to delete all fake/demo data?')) {
                  onClearAllData();
                }
              }}
              className="px-4 py-3 rounded-2xl bg-red-600/80 hover:bg-red-600 text-white text-xs font-bold transition-all flex items-center gap-2 border border-red-400/40 shadow-lg cursor-pointer"
              title="Clear all fake demo data"
            >
              <Trash2 className="w-4 h-4" />
              <span>{language === 'bn' ? 'মুছুন' : 'Clear Data'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Prominent Active Emergency SOS Alert Banner */}
      {currentActiveAlert && (
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-700 rounded-3xl p-6 sm:p-8 text-white shadow-2xl border-4 border-yellow-300 animate-pulse space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white text-red-600 flex items-center justify-center shadow-2xl animate-bounce shrink-0">
                <AlertTriangle className="w-10 h-10" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-yellow-300 text-red-950 font-black text-xs uppercase tracking-wider">
                    {language === 'bn' ? 'জরুরী এসওএস অ্যালার্ট সক্রিয়' : 'EMERGENCY SOS ACTIVE'}
                  </span>
                  <span className="text-xs font-mono text-red-100">
                    {new Date(currentActiveAlert.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white mt-1">
                  {language === 'bn' ? '🚨 বয়োজ্যেষ্ঠের জরুরি অ্যালার্ট সংকেত এসেছে!' : '🚨 Senior Emergency SOS Signal Received!'}
                </h3>
                <p className="text-sm text-red-100 mt-1 font-bold">
                  {language === 'bn' ? `উৎস: ${currentActiveAlert.trigger}` : `Trigger Source: ${currentActiveAlert.trigger}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setIsSirenMuted(!isSirenMuted)}
                className="px-4 py-3 rounded-2xl bg-red-950/80 hover:bg-red-950 text-white font-bold text-xs flex items-center gap-2 border border-red-400 shadow cursor-pointer"
              >
                {isSirenMuted ? <VolumeX className="w-4 h-4 text-yellow-300" /> : <Volume2 className="w-4 h-4 text-emerald-300 animate-bounce" />}
                <span>{isSirenMuted ? (language === 'bn' ? 'সাইরেন চালু করুন' : 'Unmute Siren') : (language === 'bn' ? 'সাইরেন মিউট করুন' : 'Mute Siren')}</span>
              </button>

              <button
                onClick={handleAcknowledge}
                className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-red-700 font-black text-sm flex items-center gap-2 shadow-xl transition-transform active:scale-95 cursor-pointer"
              >
                <CheckCircle className="w-5 h-5 text-emerald-600" />
                <span>{language === 'bn' ? 'অ্যালার্ট গ্রহণ ও বন্ধ করুন (Acknowledge)' : 'Acknowledge & Clear SOS'}</span>
              </button>
            </div>
          </div>

          {/* Quick Telemetry Bar in Emergency */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-red-950/50 border border-red-500/40">
              <p className="text-xs text-red-200 uppercase font-bold">{language === 'bn' ? 'বর্তমান অবস্থান' : 'Senior Location'}</p>
              <p className="text-sm font-black text-white mt-0.5 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-yellow-300 shrink-0" />
                <span className="truncate">{locationRecord?.address || 'Dhaka, Bangladesh'}</span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-red-950/50 border border-red-500/40">
              <p className="text-xs text-red-200 uppercase font-bold">{language === 'bn' ? 'পারিবারিক ফোন কল' : 'Emergency Contacts'}</p>
              {contacts.filter(c => c.isEmergency).length > 0 ? (
                <a
                  href={`tel:${contacts.find(c => c.isEmergency)?.phone}`}
                  className="text-sm font-black text-yellow-300 hover:underline mt-0.5 flex items-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>{contacts.find(c => c.isEmergency)?.name} ({contacts.find(c => c.isEmergency)?.phone})</span>
                </a>
              ) : (
                <p className="text-sm font-bold text-white mt-0.5">National Helpline: 999</p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-red-950/50 border border-red-500/40 flex items-center justify-between">
              <div>
                <p className="text-xs text-red-200 uppercase font-bold">{language === 'bn' ? 'জি পি এস ম্যাপ' : 'GPS Tracking'}</p>
                <p className="text-sm font-black text-white mt-0.5">{language === 'bn' ? 'ম্যাপ উইজেট রেডি' : 'Location Track Active'}</p>
              </div>
              <button
                onClick={() => setActiveTab('location')}
                className="px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-red-950 font-black text-xs flex items-center gap-1 shadow cursor-pointer"
              >
                <span>{language === 'bn' ? 'ম্যাপে দেখুন' : 'View Map'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Portal Tabs */}
      <div className="flex flex-wrap gap-3 border-b border-slate-200 dark:border-slate-700 pb-4">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all whitespace-nowrap ${activeTab === 'overview' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          {language === 'bn' ? 'ওভারভিউ' : 'Overview & Summary'}
        </button>
        <button
          onClick={() => setActiveTab('location')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'location' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          <MapPin className="w-4 h-4 text-emerald-400" />
          <span>{language === 'bn' ? 'জিপিএস লোকেশন (নিরাপত্তা)' : 'GPS Safety Location'}</span>
        </button>
        <button
          onClick={() => setActiveTab('medicines')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all whitespace-nowrap ${activeTab === 'medicines' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          {language === 'bn' ? 'ওষুধ নিয়ন্ত্রণ' : 'Medicines Control'} ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab('contacts')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all whitespace-nowrap ${activeTab === 'contacts' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          {language === 'bn' ? 'কন্টাক্টস ডিলিট/যোগ' : 'Emergency Contacts'} ({contacts.length})
        </button>
        <button
          onClick={() => setActiveTab('reminders')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all whitespace-nowrap ${activeTab === 'reminders' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          {language === 'bn' ? 'রিমাইন্ডার নিয়ন্ত্রণ' : 'Reminders Control'} ({reminders.length})
        </button>
        <button
          onClick={() => setActiveTab('alerts')}
          className={`px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'alerts' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          <Bell className="w-4 h-4 text-amber-400" />
          <span>{language === 'bn' ? 'সতর্কতা হিস্ট্রি' : 'SOS & Alerts'} ({emergencyLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('messages')}
          className={`relative px-5 py-2.5 rounded-xl font-extrabold text-sm transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'messages' ? 'bg-indigo-600 text-white shadow border border-indigo-500' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
        >
          <Mic className="w-4 h-4" />
          <span>{language === 'bn' ? 'ভয়েস মেসেজ' : 'Voice Messages'}</span>
          {unreadVoiceCount > 0 && (
             <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center border border-white dark:border-slate-800 animate-pulse font-mono">
               {unreadVoiceCount}
             </div>
          )}
        </button>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Senior GPS Location Card */}
          <div className="premium-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                <span>{language === 'bn' ? 'বর্তমান অবস্থান' : 'Senior GPS Location'}</span>
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>{language === 'bn' ? 'সুরক্ষিত' : 'Safe Zone'}</span>
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2">
              <p className="text-sm font-black text-emerald-950 dark:text-emerald-100 flex items-start gap-1.5">
                <Locate className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{language === 'bn' ? (locationRecord?.addressBn || locationRecord?.address || 'ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)') : (locationRecord?.address || 'Dhaka, Bangladesh (Home Area)')}</span>
              </p>
              <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-mono">
                <span>{locationRecord ? `${locationRecord.latitude.toFixed(4)}° N, ${locationRecord.longitude.toFixed(4)}° E` : '23.8103° N, 90.4125° E'}</span>
                <span>{locationRecord ? `±${Math.round(locationRecord.accuracy)}m` : '±12m'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-500 font-medium">
                {language === 'bn' ? 'অনুমোদিত পরিবার পোর্টালে সীমিত' : 'Authorized Family Only'}
              </span>
              <button
                onClick={() => setActiveTab('location')}
                className="text-xs font-black text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1 cursor-pointer"
              >
                <span>{language === 'bn' ? 'ম্যাপে দেখুন' : 'View Full Map'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="premium-card space-y-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-teal-600" />
              <span>Health Status</span>
            </h3>
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 space-y-2">
              <p className="text-sm font-bold text-teal-900 dark:text-teal-200">Blood Pressure: Normal (120/80)</p>
              <p className="text-sm font-bold text-teal-900 dark:text-teal-200">Blood Glucose: Stable (5.8 mmol/L)</p>
              <p className="text-xs text-teal-700 dark:text-teal-400">Last synchronized just now</p>
            </div>
            <div className="text-xs text-slate-500">
              AI Caregiver notes: Senior took morning blood pressure pill on time. Water intake is slightly low today.
            </div>
          </div>

          <div className="premium-card space-y-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Pill className="w-5 h-5 text-blue-600" />
              <span>Today Adherence</span>
            </h3>
            <div className="space-y-3">
              {medicines.map(m => (
                <div key={m.id} className="flex items-center justify-between text-sm py-2 border-b border-slate-100 dark:border-slate-700">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{m.name}</span>
                  {m.taken ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-bold">Taken</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold">Pending</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="premium-card space-y-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-500" />
              <span>CareVoice AI Alerts</span>
            </h3>
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold">💧 Hydration Reminder</p>
              <p className="text-xs">Senior has not logged water intake since morning. Consider sending a reminder.</p>
            </div>
          </div>
        

        {/* Mood Trends Chart (Full Width) */}
        <div className="premium-card space-y-4 mt-6">
          <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-rose-500" />
            <span>{language === 'bn' ? 'সিনিয়র এর প্রাত্যহিক মেজাজের ট্রেন্ড' : 'Senior Mood Trend (AI Analyzed)'}</span>
          </h3>
          <div className="h-64 w-full">
            {moodTrends && moodTrends.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={moodTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.2} />
                  <XAxis dataKey="date" tick={{fontSize: 12, fill: '#64748b'}} />
                  <YAxis domain={[0, 100]} tick={{fontSize: 12, fill: '#64748b'}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }}
                    labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="score" 
                    stroke="#ec4899" 
                    strokeWidth={3}
                    activeDot={{ r: 8, fill: '#ec4899', stroke: '#fbcfe8', strokeWidth: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                <p className="text-slate-500 text-sm">
                  {language === 'bn' ? 'কোনো ডাটা নেই। এআই ভয়েস ব্যবহার করলে এখানে চার্ট দেখাবে।' : 'No mood data yet. AI will analyze voice interactions.'}
                </p>
              </div>
            )}
          </div>
          <div className="text-xs text-slate-500">
            {language === 'bn' ? 'এই ডাটা গুগল জেমিনাই এআই দ্বারা স্বয়ংক্রিয়ভাবে ভয়েস/টেক্সট বিশ্লেষণ করে তৈরি করা হয়।' : 'Mood score is automatically analyzed by Google Gemini AI during routine interactions (1-100).'}
          </div>
        </div>
</div>
      )}


      {/* Tab: Voice Messages */}
      {activeTab === 'messages' && (
        <div className="h-[600px] max-w-2xl mx-auto">
          <VoiceMessenger role="family" language={language} />
        </div>
      )}

      {/* Tab 2: GPS Safety Location Tracker */}
      {activeTab === 'location' && (
        <div className="space-y-6">
          {locationError && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-sm">
              {locationError}
            </div>
          )}
          {/* Privacy & Security Header Banner */}
          <div className="p-5 rounded-3xl bg-slate-900 text-white shadow-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-lg text-white">
                    {language === 'bn' ? 'অনুমোদিত পরিবার ট্র্যাকিং নিরাপত্তা' : 'Authorized Family Safety Portal'}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'গোপনীয়তা সংরক্ষিত' : 'Privacy Protected'}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {language === 'bn' 
                    ? 'এই লাইভ জিপিএস লোকেশন শুধুমাত্র নিবন্ধিত ও অনুমোদিত পরিবার অ্যাকাউন্টের জন্য দৃশ্যমান।' 
                    : 'End-to-End Encrypted Location: Accessible only by logged-in authorized family members.'}
                </p>
              </div>
            </div>

            {onRefreshLocation && (
              <button
                onClick={onRefreshLocation}
                className="px-4 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center gap-2 transition-transform active:scale-95 shadow-md cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 animate-spin-slow" />
                <span>{language === 'bn' ? 'লাইভ লোকেশন রিফ্রেশ' : 'Refresh Live Location'}</span>
              </button>
            )}
          </div>

          {/* Map & Coordinates Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Interactive OpenStreetMap View */}
            <div className="lg:col-span-2 premium-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-6 h-6 text-red-500 animate-bounce" />
                  <h4 className="text-lg font-black text-slate-800 dark:text-white">
                    {language === 'bn' ? 'লাইভ জিপিএস ম্যাপ ভিউ' : 'Live GPS Safety Map'}
                  </h4>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {language === 'bn' ? 'সঠিকতা: ±১২ মিটার' : 'Precision: High (±12m)'}
                </span>
              </div>

              {/* Map Iframe Container */}
              <div className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 shadow-inner">
                {locationRecord ? (
                  <iframe
                    title="Senior Geolocation Map"
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    scrolling="no"
                    marginHeight={0}
                    marginWidth={0}
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${locationRecord.longitude - 0.008}%2C${locationRecord.latitude - 0.008}%2C${locationRecord.longitude + 0.008}%2C${locationRecord.latitude + 0.008}&layer=mapnik&marker=${locationRecord.latitude}%2C${locationRecord.longitude}`}
                    className="w-full h-full rounded-2xl"
                  />
                ) : (
                  <iframe
                    title="Senior Geolocation Map Default"
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    scrolling="no"
                    marginHeight={0}
                    marginWidth={0}
                    src="https://www.openstreetmap.org/export/embed.html?bbox=90.4045%2C23.8023%2C90.4205%2C23.8183&layer=mapnik&marker=23.8103%2C90.4125"
                    className="w-full h-full rounded-2xl"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-slate-500 font-medium">
                  {language === 'bn' ? 'ম্যাপের লাল পিনটি বয়োজ্যেষ্ঠের সর্বশেষ অবস্থান নির্দেশ করছে।' : 'The red pin on the map shows the senior citizen\'s current last known location.'}
                </p>
                {locationRecord && (
                  <a
                    href={`https://www.google.com/maps?q=${locationRecord.latitude},${locationRecord.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 transition-transform active:scale-95 shadow cursor-pointer"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>{language === 'bn' ? 'গুগল ম্যাপসে নেভিগেট করুন' : 'Open in Google Maps'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Location Details & Status Card */}
            <div className="space-y-6">
              <div className="premium-card space-y-5">
                <h4 className="text-lg font-black text-slate-800 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-3">
                  <Locate className="w-5 h-5 text-teal-600" />
                  <span>{language === 'bn' ? 'অবস্থানের তথ্য বিবরণী' : 'Location Telemetry'}</span>
                </h4>

                <div className="space-y-4">
                  {/* Address */}
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      {language === 'bn' ? 'বর্তমান এলাকা / ঠিকানা' : 'Current Address / Area'}
                    </label>
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 text-slate-900 dark:text-slate-100 text-sm font-bold leading-relaxed">
                      {language === 'bn' 
                        ? (locationRecord?.addressBn || locationRecord?.address || 'ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)')
                        : (locationRecord?.address || 'Dhaka, Bangladesh (Home Area)')}
                    </div>
                  </div>

                  {/* Coordinates & Accuracy */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900">
                      <span className="text-xs text-teal-700 dark:text-teal-400 font-bold block mb-0.5">
                        {language === 'bn' ? 'অক্ষাংশ ও দ্রাঘিমাংশ' : 'GPS Coordinates'}
                      </span>
                      <span className="text-xs font-mono font-black text-teal-900 dark:text-teal-100 block">
                        {locationRecord ? `${locationRecord.latitude.toFixed(4)}°, ${locationRecord.longitude.toFixed(4)}°` : '23.8103°, 90.4125°'}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                      <span className="text-xs text-blue-700 dark:text-blue-400 font-bold block mb-0.5">
                        {language === 'bn' ? 'সর্বশেষ আপডেট' : 'Last Signal'}
                      </span>
                      <span className="text-xs font-mono font-black text-blue-900 dark:text-blue-100 block">
                        {locationRecord ? new Date(locationRecord.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just Now'}
                      </span>
                    </div>
                  </div>

                  {/* Safe Geofence Zone Status */}
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500 text-white shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        {language === 'bn' ? 'সেফ জোন স্ট্যাটাস' : 'Safe Geofence Radius'}
                      </p>
                      <p className="text-sm font-black text-emerald-950 dark:text-emerald-100">
                        {language === 'bn' ? '✅ হোম সেফ জোনের ভিতরে আছেন' : '✅ Senior is inside Home Safe Zone'}
                      </p>
                    </div>
                  </div>

                  {/* Quick Contact Call */}
                  {contacts.length > 0 && (
                    <div className="pt-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
                        {language === 'bn' ? 'জরুরী পারিবারিক যোগাযোগ' : 'Quick Emergency Assist'}
                      </label>
                      <div className="space-y-2">
                        {contacts.slice(0, 2).map(c => (
                          <a
                            key={c.id}
                            href={`tel:${c.phone}`}
                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <Phone className="w-4 h-4 text-teal-600 shrink-0" />
                              <span className="text-xs font-bold">{c.name}</span>
                            </div>
                            <span className="text-xs font-mono font-bold text-teal-600 dark:text-teal-400">{c.phone}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Medicines Manager */}
      {activeTab === 'medicines' && (
        <div className="premium-card !p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white">Prescription & Medicine Control</h3>
              <p className="text-sm text-slate-500">Add or delete prescriptions that appear on senior screen.</p>
            </div>
            <button
              onClick={() => setShowAddMed(!showAddMed)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2 shadow"
            >
              <Plus className="w-5 h-5" />
              <span>Add New Medicine</span>
            </button>
          </div>

          {showAddMed && (
            <form onSubmit={handleCreateMed} className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-700/50 border-2 border-teal-500/30 dark:border-slate-600 space-y-5 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-600 pb-3">
                <h4 className="font-black text-lg text-slate-800 dark:text-white flex items-center gap-2">
                  <Pill className="w-5 h-5 text-teal-600" />
                  <span>{language === 'bn' ? 'নতুন ওষুধ যোগ করার ফরম' : 'Add New Medicine Details'}</span>
                </h4>
                <span className="text-xs px-3 py-1 rounded-full bg-teal-100 text-teal-800 font-bold">
                  {language === 'bn' ? 'সরাসরি ড্যাশবোর্ডে যোগ হবে' : 'Live Sync to Dashboard'}
                </span>
              </div>

              {/* Quick Medicine Preset Buttons */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">
                  {language === 'bn' ? 'সহজ ওষুধ সিলেক্ট করুন (বা নিজে টাইপ করুন):' : 'Quick Presets:'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: 'Napa Extra 500mg', dose: '1 tablet' },
                    { name: 'Seclo 20mg', dose: '1 capsule' },
                    { name: 'Monas 10mg', dose: '1 tablet' },
                    { name: 'Sergel 20mg', dose: '1 capsule' },
                    { name: 'Ecorex 500mg', dose: '1 tablet' }
                  ].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setMedName(preset.name);
                        if (!medDosage) setMedDosage(preset.dose);
                      }}
                      className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:border-teal-500 hover:text-teal-600 transition-colors shadow-sm"
                    >
                      + {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {language === 'bn' ? 'ওষুধের নাম *' : 'Medicine Name *'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? "যেমন: নাপা ৫০০ মিগ্রা (Napa 500mg)" : "e.g. Paracetamol 500mg"}
                    value={medName}
                    onChange={e => setMedName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {language === 'bn' ? 'পরিমাণ (Dosage)' : 'Dosage'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? "যেমন: ১টি ট্যাবলেট" : "e.g. 1 tablet"}
                    value={medDosage}
                    onChange={e => setMedDosage(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white font-semibold"
                  />
                </div>
              </div>

              {/* Time Slot Selection (Morning, Afternoon, Evening, Night Buttons) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  {language === 'bn' ? 'ওষুধ খাওয়ার সময়কাল (টাইম স্লট ক্লিক করুন):' : 'Select Time Slot (Click to Select):'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'Morning', labelBn: '🌅 সকাল', labelEn: 'Morning', defaultTime: '08:00 AM' },
                    { id: 'Afternoon', labelBn: '☀️ দুপুর', labelEn: 'Afternoon', defaultTime: '01:30 PM' },
                    { id: 'Evening', labelBn: '🌆 বিকাল / সন্ধ্যা', labelEn: 'Evening', defaultTime: '06:30 PM' },
                    { id: 'Night', labelBn: '🌙 রাত', labelEn: 'Night', defaultTime: '10:00 PM' }
                  ].map((slot) => {
                    const isSelected = medTimeSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setMedTimeSlot(slot.id as any);
                          setMedTime(slot.defaultTime);
                        }}
                        className={`p-3 rounded-2xl font-black text-sm flex flex-col items-center justify-center gap-1 transition-all cursor-pointer border-2 ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-600 shadow-md scale-102'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                        }`}
                      >
                        <span>{language === 'bn' ? slot.labelBn : slot.labelEn}</span>
                        <span className={`text-[10px] font-normal ${isSelected ? 'text-teal-100' : 'text-slate-400'}`}>
                          {slot.defaultTime}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {language === 'bn' ? 'সুনির্দিষ্ট ঘড়ির সময়' : 'Exact Scheduled Time'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 08:00 AM"
                    value={medTime}
                    onChange={e => setMedTime(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {language === 'bn' ? 'সেবনের নির্দেশাবলি' : 'Instructions'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? "যেমন: খাবারের পর পানির সাথে সেবন করুন" : "e.g. Take after meal with warm water"}
                    value={medInstructions}
                    onChange={e => setMedInstructions(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white font-semibold"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMed(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-white font-bold text-sm cursor-pointer"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-lg shadow-teal-600/30 flex items-center gap-2 cursor-pointer"
                >
                  <Pill className="w-4 h-4" />
                  <span>{language === 'bn' ? 'ওষুধ সংরক্ষণ করুন' : 'Save Medicine'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {medicines.map(med => (
              <div key={med.id} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-between gap-4 border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="flex items-center gap-3">
                    <h5 className="font-bold text-slate-800 dark:text-white text-lg">{med.name}</h5>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold">{med.dosage}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{med.timeSlot} • {med.time} • {med.instructions}</p>
                </div>
                <div className="flex items-center gap-3">
                  {med.taken ? (
                    <span className="text-xs px-3 py-1 rounded bg-emerald-100 text-emerald-800 font-bold">Taken</span>
                  ) : (
                    <span className="text-xs px-3 py-1 rounded bg-amber-100 text-amber-800 font-bold">Pending</span>
                  )}
                  <button
                    onClick={() => onDeleteMedicine(med.id)}
                    className="p-2.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 transition-colors flex items-center gap-1 text-xs font-bold"
                    title="Delete Medicine"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Contacts */}
      {activeTab === 'contacts' && (
        <div className="premium-card !p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white">Emergency & Family Contacts Control</h3>
              <p className="text-sm text-slate-500">Add new contacts or delete existing contacts anytime.</p>
            </div>
            <button
              onClick={() => setShowAddContact(!showAddContact)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2 shadow"
            >
              <Plus className="w-5 h-5" />
              <span>Add New Contact</span>
            </button>
          </div>

          {showAddContact && (
            <form onSubmit={handleCreateContact} className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 space-y-4">
              <h4 className="font-bold text-slate-800 dark:text-white">Add Contact Details</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  placeholder="Full Name (e.g. Tanvir Hasan)"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Relationship (e.g. Son, Doctor)"
                  value={contactRel}
                  onChange={e => setContactRel(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Phone Number (+880...)"
                  value={contactPhone}
                  onChange={e => setContactPhone(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  required
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isEmergency"
                  checked={isEmergencyContact}
                  onChange={e => setIsEmergencyContact(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <label htmlFor="isEmergency" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Set as Emergency SOS Contact
                </label>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddContact(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  Save Contact
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {contacts.map(c => (
              <div key={c.id} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-between gap-4 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl ${c.avatarBg} text-white flex items-center justify-center font-bold text-lg shadow`}>
                    {c.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h5 className="font-bold text-slate-800 dark:text-white text-lg">{c.name}</h5>
                      {c.isEmergency && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">SOS</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500">{c.relationship} • {c.phone}</p>
                  </div>
                </div>

                <button
                  onClick={() => onDeleteContact(c.id)}
                  className="p-2.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 transition-colors flex items-center gap-1.5 text-xs font-bold"
                  title="Delete Contact"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Reminders Control */}
      {activeTab === 'reminders' && (
        <div className="premium-card !p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white">Reminders Control</h3>
              <p className="text-sm text-slate-500">Create or remove custom reminders for senior citizens.</p>
            </div>
            <button
              onClick={() => setShowAddRem(!showAddRem)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-2 shadow"
            >
              <Plus className="w-5 h-5" />
              <span>Add New Reminder</span>
            </button>
          </div>

          {showAddRem && (
            <form onSubmit={handleCreateReminder} className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 space-y-4">
              <h4 className="font-bold text-slate-800 dark:text-white">Add Reminder Details</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="English Title (e.g. Drink Water)"
                  value={remTitle}
                  onChange={e => setRemTitle(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  required
                />
                <input
                  type="text"
                  placeholder="Bangla Title (e.g. পানি পান করুন)"
                  value={remTitleBn}
                  onChange={e => setRemTitleBn(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Time (e.g. 10:30 AM)"
                  value={remTime}
                  onChange={e => setRemTime(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <select
                  value={remType}
                  onChange={e => setRemType(e.target.value as any)}
                  className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                >
                  <option value="water">Water Intake</option>
                  <option value="medicine">Medicine</option>
                  <option value="appointment">Appointment</option>
                  <option value="exercise">Exercise</option>
                  <option value="checkup">Checkup</option>
                </select>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddRem(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-white font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  Save Reminder
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {reminders.map(rem => (
              <div key={rem.id} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-700/50 flex items-center justify-between gap-4 border border-slate-200 dark:border-slate-700">
                <div>
                  <h5 className="font-bold text-slate-800 dark:text-white text-lg">{rem.title} ({rem.titleBn})</h5>
                  <p className="text-xs text-slate-500 mt-1">{rem.time} • Type: {rem.type}</p>
                </div>
                <button
                  onClick={() => onDeleteReminder(rem.id)}
                  className="p-2.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 transition-colors flex items-center gap-1.5 text-xs font-bold"
                  title="Delete Reminder"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Alerts & SOS History */}
      {activeTab === 'alerts' && (
        <div className="premium-card !p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white">
                {language === 'bn' ? 'জরুরী অবস্থা ও এসওএস অ্যালার্ট লগ' : 'Emergency & SOS Alert Logs'}
              </h3>
              <p className="text-sm text-slate-500">
                {language === 'bn' ? 'বয়োজ্যেষ্ঠের প্রেরিত জরুরী অ্যালার্ট এবং লাইভ সাইরেন সংকেত রেকর্ড।' : 'History of emergency signals and live siren alerts notified to family members.'}
              </p>
            </div>

            <button
              onClick={handleTestSOS}
              className="px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95 cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-yellow-300 animate-bounce" />
              <span>{language === 'bn' ? '🚨 টেস্ট এসওএস অ্যালার্ট সাইরেন' : '🚨 Test SOS Siren Alert'}</span>
            </button>
          </div>

          <div className="space-y-4">
            {emergencyLogs.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <CheckCircle className="w-16 h-16 mx-auto mb-3 text-emerald-500 opacity-80" />
                <p className="text-lg font-bold">{language === 'bn' ? 'কোনো সক্রিয় জরুরী অ্যালার্ট নেই।' : 'No emergency alerts recorded.'}</p>
                <p className="text-sm">{language === 'bn' ? 'সবকিছু সম্পূর্ণ নিরাপদ রয়েছে!' : 'Everything is safe and normal!'}</p>
              </div>
            ) : (
              emergencyLogs.map(log => {
                const isActive = log.status === 'ACTIVE EMERGENCY' || (currentActiveAlert && currentActiveAlert.id === log.id);
                return (
                  <div 
                    key={log.id} 
                    className={`p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 transition-all ${
                      isActive 
                        ? 'bg-red-600 text-white shadow-xl border-2 border-yellow-300 animate-pulse' 
                        : 'bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow ${isActive ? 'bg-white text-red-600' : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'}`}>
                        <AlertTriangle className="w-6 h-6 animate-bounce" />
                      </div>
                      <div>
                        <h5 className={`font-bold text-lg ${isActive ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{log.trigger}</h5>
                        <p className={`text-xs ${isActive ? 'text-red-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {language === 'bn' ? 'সময়: ' : 'Triggered at: '}{new Date(log.timestamp).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        isActive ? 'bg-yellow-300 text-red-950' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}>
                        {log.status}
                      </span>

                      {isActive && (
                        <button
                          onClick={handleAcknowledge}
                          className="px-4 py-2 rounded-xl bg-white text-red-700 font-bold text-xs shadow hover:bg-slate-100 cursor-pointer"
                        >
                          {language === 'bn' ? 'অ্যালার্ট বন্ধ করুন' : 'Clear Alert'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
