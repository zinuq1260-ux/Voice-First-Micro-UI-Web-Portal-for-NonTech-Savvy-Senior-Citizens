import React, { useState, useEffect } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import {
  LayoutDashboard,
  Shield,
  Pill,
  Calendar,
  Phone,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Bell,
  Trash2,
  HeartPulse,
  MapPin,
  Navigation,
  Locate,
  Lock,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Volume2,
  VolumeX,
  Mic
} from 'lucide-react';
import { Medicine, Contact, Reminder, EmergencyLog, LocationRecord, Language, VoiceMessage, MoodTrend, User } from '../../types';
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
  moodTrends?: MoodTrend[];
  voiceMessages?: VoiceMessage[];
  onSendVoiceMessage?: (audioData: string, sender: 'senior' | 'family') => Promise<void> | void;
  onMarkVoiceRead?: (id: string) => Promise<void> | void;
  onArchiveVoiceMessage?: (id: string, archive: boolean) => Promise<void> | void;
  onDeleteVoiceMessage?: (id: string) => Promise<void> | void;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
  user?: User | null;
}

type PortalTab = 'overview' | 'location' | 'medicines' | 'contacts' | 'reminders' | 'alerts' | 'messages';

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
  unreadVoiceCount = 0,
  moodTrends = [],
  voiceMessages = [],
  onSendVoiceMessage,
  onMarkVoiceRead,
  onArchiveVoiceMessage,
  onDeleteVoiceMessage,
  isAuthenticated = false,
  onRequireAuth,
  user
}) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const isBn = language === 'bn';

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

  const [simulatedAlert, setSimulatedAlert] = useState<EmergencyLog | null>(null);
  const [isSirenMuted, setIsSirenMuted] = useState(false);

  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const sirenIntervalRef = React.useRef<any>(null);

  const currentActiveAlert = activeEmergencyAlert || simulatedAlert;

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
      console.error('Family Portal Siren Audio Error:', err);
    }
  }, [isSirenMuted]);

  const stopSirenAlert = React.useCallback(() => {
    if (sirenIntervalRef.current) {
      clearInterval(sirenIntervalRef.current);
      sirenIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (currentActiveAlert && !isSirenMuted) {
      startSirenAlert();
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted') {
          new Notification('SENIOR SOS EMERGENCY ALERT', {
            body: `Emergency trigger: ${currentActiveAlert.trigger}. Immediate attention required.`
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
        trigger: 'Family Portal Manual Test Emergency SOS',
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

  // Medicine Form State
  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medTimeSlot, setMedTimeSlot] = useState<'Morning' | 'Afternoon' | 'Evening' | 'Night'>('Morning');
  const [medTime, setMedTime] = useState('08:00 AM');
  const [medInstructions, setMedInstructions] = useState('');

  // Contact Form State
  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [isEmergencyContact, setIsEmergencyContact] = useState(true);

  // Reminder Form State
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
      avatarBg: isEmergencyContact ? 'bg-red-600' : 'bg-indigo-600'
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

  const navItems: { id: PortalTab; label: string; icon: React.ReactNode; count?: number; highlight?: boolean }[] = [
    { id: 'overview', label: isBn ? 'ওভারভিউ' : 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'location', label: isBn ? 'জিপিএস নিরাপত্তা' : 'GPS Location', icon: <MapPin className="w-4 h-4" /> },
    { id: 'medicines', label: isBn ? 'ওষুধ নিয়ন্ত্রণ' : 'Medications', icon: <Pill className="w-4 h-4" />, count: medicines.length },
    { id: 'contacts', label: isBn ? 'জরুরি কন্টাক্ট' : 'Contacts', icon: <Phone className="w-4 h-4" />, count: contacts.length },
    { id: 'reminders', label: isBn ? 'রিমাইন্ডার' : 'Reminders', icon: <Calendar className="w-4 h-4" />, count: reminders.length },
    { id: 'alerts', label: isBn ? 'SOS ও সতর্কতা' : 'SOS & Alerts', icon: <Bell className="w-4 h-4" />, count: emergencyLogs.length, highlight: !!currentActiveAlert },
    { id: 'messages', label: isBn ? 'ভয়েস ইনবক্স' : 'Voice Inbox', icon: <Mic className="w-4 h-4" />, count: unreadVoiceCount }
  ];

  const activeNavLabel = navItems.find(n => n.id === activeTab)?.label || 'Overview';

  return (
    <div
      data-family-portal="true"
      id="family-portal-container"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20"
    >
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Sidebar Navigation (Desktop) */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col clinical-card p-4 space-y-6 sticky top-20">
          <div className="px-2 pt-1">
            <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
              {isBn ? 'পরিবার ও কেয়ার কনসোল' : 'Family Care Console'}
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {isBn ? 'রিমোট মনিটরিং' : 'Remote Control'}
            </h2>
          </div>

          <nav className="space-y-1">
            {navItems.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                        item.highlight
                          ? 'bg-red-600 text-white'
                          : isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Utility Controls */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <button
              onClick={toggleFamilyVoice}
              className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border transition-colors cursor-pointer ${
                familyVoiceEnabled
                  ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="flex items-center gap-2">
                {familyVoiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{isBn ? 'ভয়েস ফিডব্যাক' : 'Portal Voice'}</span>
              </span>
              <span>{familyVoiceEnabled ? (isBn ? 'চালু' : 'ON') : (isBn ? 'বন্ধ' : 'OFF')}</span>
            </button>

            <button
              onClick={() => {
                if (confirm(isBn ? 'আপনি কি সমস্ত ডেমো ডেটা মুছে ফেলতে চান?' : 'Are you sure you want to delete all demo data?')) {
                  onClearAllData();
                }
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-transparent hover:border-red-200 dark:hover:border-red-900 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{isBn ? 'ডেমো ডেটা মুছুন' : 'Clear Demo Data'}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {/* Mobile / Tablet Navigation Strip */}
          <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
            {navItems.map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono tabular-nums opacity-80">({item.count})</span>
                )}
              </button>
            ))}
          </div>

          {/* Workspace Top Bar */}
          <div className="clinical-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isBn ? 'পরিবার পোর্টাল' : 'Family Portal'} / {activeNavLabel}
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
                {isBn ? 'পরিবার পোর্টাল ও রিমোট কন্ট্রোল' : 'Family Care & Remote Control'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleTestSOS}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>{isBn ? 'টেস্ট SOS অ্যালার্ট' : 'Test SOS'}</span>
              </button>

              <button
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('trigger-medicine-alarm', {
                    detail: {
                      id: 'test_alarm_id',
                      name: isBn ? 'জরুরি টেস্ট ওষুধ ৫০০ মিগ্রা' : 'Emergency Test Medicine 500mg',
                      dosage: '1 tablet',
                      timeSlot: 'Morning',
                      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      instructions: isBn ? 'পানি দিয়ে সেবন করুন' : 'Take with water',
                      taken: false,
                      color: 'red'
                    }
                  }));
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-4 h-4" />
                <span>{isBn ? 'টেস্ট অ্যালার্ম' : 'Test Alarm'}</span>
              </button>

              <button
                onClick={toggleFamilyVoice}
                className="lg:hidden px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {familyVoiceEnabled ? <Volume2 className="w-4 h-4 text-teal-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                <span>{familyVoiceEnabled ? 'Voice ON' : 'Voice OFF'}</span>
              </button>
            </div>
          </div>

          {/* Active Emergency SOS Banner */}
          {currentActiveAlert && (
            <div className="rounded-2xl p-6 bg-red-600 text-white border border-red-700 shadow-lg space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-white text-red-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-xs font-mono font-bold uppercase tracking-wider text-red-100">
                      {isBn ? 'জরুরি SOS অ্যালার্ট সক্রিয়' : 'ACTIVE EMERGENCY SOS'} · {new Date(currentActiveAlert.timestamp).toLocaleTimeString()}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                      {isBn ? 'সিনিয়র সিটিজেনের জরুরি সংকেত এসেছে' : 'Senior Emergency SOS Signal Received'}
                    </h2>
                    <p className="text-sm text-red-100 mt-1">
                      {isBn ? `উৎস: ${currentActiveAlert.trigger}` : `Source: ${currentActiveAlert.trigger}`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setIsSirenMuted(!isSirenMuted)}
                    className="px-4 py-2.5 rounded-xl bg-red-900/70 hover:bg-red-900 text-white font-semibold text-xs flex items-center gap-2 border border-red-400/50 cursor-pointer"
                  >
                    {isSirenMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{isSirenMuted ? (isBn ? 'সাইরেন চালু' : 'Unmute Siren') : (isBn ? 'সাইরেন মিউট' : 'Mute Siren')}</span>
                  </button>

                  <button
                    onClick={handleAcknowledge}
                    className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-red-700 font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-teal-600" />
                    <span>{isBn ? 'গ্রহণ ও বন্ধ করুন' : 'Acknowledge & Clear'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-red-500/50">
                <div className="p-3.5 rounded-xl bg-red-700/60">
                  <p className="text-xs text-red-100 font-medium">{isBn ? 'বর্তমান অবস্থান' : 'Current Location'}</p>
                  <p className="text-sm font-semibold text-white mt-1 flex items-center gap-1.5 truncate">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="truncate">{locationRecord?.address || 'Dhaka, Bangladesh'}</span>
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-red-700/60">
                  <p className="text-xs text-red-100 font-medium">{isBn ? 'জরুরি কন্টাক্ট' : 'Emergency Contact'}</p>
                  {contacts.filter(c => c.isEmergency).length > 0 ? (
                    <a
                      href={`tel:${contacts.find(c => c.isEmergency)?.phone}`}
                      className="text-sm font-semibold text-white hover:underline mt-1 flex items-center gap-1.5"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span>{contacts.find(c => c.isEmergency)?.name} ({contacts.find(c => c.isEmergency)?.phone})</span>
                    </a>
                  ) : (
                    <p className="text-sm font-semibold text-white mt-1">National Helpline: 999</p>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-red-700/60 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-red-100 font-medium">{isBn ? 'জিপিএস ট্র্যাকিং' : 'GPS Map'}</p>
                    <p className="text-sm font-semibold text-white mt-1">{isBn ? 'লাইভ লোকেশন সক্রিয়' : 'Location Stream Active'}</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('location')}
                    className="px-3 py-1.5 rounded-lg bg-white text-red-700 font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{isBn ? 'ম্যাপ' : 'View Map'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="clinical-card p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isBn ? 'ওষুধ গ্রহণের হার' : 'Adherence Rate'}
                  </p>
                  <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
                    {adherenceRate}%
                  </p>
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{takenCount} of {medicines.length} {isBn ? 'সম্পন্ন' : 'taken'}</span>
                  </p>
                </div>

                <div className="clinical-card p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isBn ? 'SOS নিরাপত্তা অবস্থা' : 'SOS Status'}
                  </p>
                  <p className={`text-2xl sm:text-3xl font-bold mt-1.5 ${currentActiveAlert ? 'text-red-600' : 'text-teal-700 dark:text-teal-400'}`}>
                    {currentActiveAlert ? (isBn ? 'জরুরি' : 'Active') : (isBn ? 'স্বাভাবিক' : 'Nominal')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {currentActiveAlert ? (isBn ? 'তাৎক্ষণিক নজর দিন' : 'Attention required') : (isBn ? 'সবকিছু নিরাপদ' : 'All channels clear')}
                  </p>
                </div>

                <div className="clinical-card p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isBn ? 'সক্রিয় রিমাইন্ডার' : 'Active Reminders'}
                  </p>
                  <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
                    {reminders.length}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {isBn ? 'দৈনিক সময়সূচী' : 'Daily care tasks'}
                  </p>
                </div>

                <div className="clinical-card p-5">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isBn ? 'ভয়েস বার্তা' : 'Unread Voice Notes'}
                  </p>
                  <p className="text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-1.5">
                    {unreadVoiceCount}
                  </p>
                  <button
                    onClick={() => setActiveTab('messages')}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline mt-1 cursor-pointer"
                  >
                    {isBn ? 'ইনবক্স দেখুন' : 'Open Inbox'}
                  </button>
                </div>
              </div>

              {/* Operational Split Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Left 7 Cols: Today Adherence Table & Location Snapshot */}
                <div className="xl:col-span-7 space-y-6">
                  <div className="clinical-card overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Pill className="w-4 h-4 text-teal-600" />
                        <span>{isBn ? 'আজকের ওষুধ গ্রহণ তালিকা' : "Today's Medication Adherence"}</span>
                      </h3>
                      <button
                        onClick={() => setActiveTab('medicines')}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        {isBn ? 'পরিচালনা করুন' : 'Manage'}
                      </button>
                    </div>

                    {medicines.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        {isBn ? 'কোনো ওষুধ যোগ করা হয়নি।' : 'No medications configured yet.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {medicines.map(m => (
                          <div key={m.id} className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{m.name}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {m.timeSlot} · {m.time} · {m.dosage}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
                                m.taken ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {m.taken ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                              <span>{m.taken ? (isBn ? 'খাওয়া হয়েছে' : 'Taken') : (isBn ? 'বাকি' : 'Pending')}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* GPS Location Snapshot */}
                  <div className="clinical-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-teal-600" />
                        <span>{isBn ? 'বর্তমান অবস্থান' : 'Senior GPS Location'}</span>
                      </h3>
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{isBn ? 'সুরক্ষিত জোন' : 'Safe Zone'}</span>
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-start gap-2">
                        <Locate className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                        <span>
                          {isBn
                            ? (locationRecord?.addressBn || locationRecord?.address || 'ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)')
                            : (locationRecord?.address || 'Dhaka, Bangladesh (Home Area)')}
                        </span>
                      </p>
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>
                          {locationRecord
                            ? `${locationRecord.latitude.toFixed(4)}° N, ${locationRecord.longitude.toFixed(4)}° E`
                            : '23.8103° N, 90.4125° E'}
                        </span>
                        <span>{locationRecord ? `±${Math.round(locationRecord.accuracy)}m` : '±12m'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isBn ? 'শুধুমাত্র অনুমোদিত পরিবারের জন্য দৃশ্যমান' : 'Authorized family access only'}
                      </span>
                      <button
                        onClick={() => setActiveTab('location')}
                        className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isBn ? 'পূর্ণ ম্যাপ দেখুন' : 'View Full Map'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Health Overview & Care Alerts */}
                <div className="xl:col-span-5 space-y-6">
                  <div className="clinical-card p-6 space-y-4">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Shield className="w-4 h-4 text-indigo-600" />
                      <span>{isBn ? 'স্বাস্থ্য সারসংক্ষেপ' : 'Health Status Summary'}</span>
                    </h3>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{isBn ? 'রক্তচাপ' : 'Blood Pressure'}</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">120/80 mmHg · Normal</span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{isBn ? 'ব্লাড সুগার' : 'Blood Glucose'}</span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">5.8 mmol/L · Stable</span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">{isBn ? 'সিঙ্ক স্ট্যাটাস' : 'Last Synced'}</span>
                        <span className="font-semibold text-teal-700 dark:text-teal-400">{isBn ? 'সর্বশেষ আপডেট' : 'Active'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="clinical-card p-6 space-y-3">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-600" />
                      <span>{isBn ? 'কেয়ারভয়েস এআই সতর্কতা' : 'Caregiver Guidance'}</span>
                    </h3>
                    <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-1">
                      <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                        {isBn ? 'পানি পানের রিমাইন্ডার' : 'Hydration Reminder'}
                      </p>
                      <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                        {isBn
                          ? 'দুপুরের আগে পর্যাপ্ত পানি পান নিশ্চিত করতে একটি ভয়েস বার্তা পাঠাতে পারেন।'
                          : 'Consider sending a brief voice message reminding the senior to drink water.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-Width Mood Trend Chart */}
              <div className="clinical-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <HeartPulse className="w-4 h-4 text-rose-500" />
                      <span>{isBn ? 'সিনিয়রের প্রাত্যহিক মেজাজের ট্রেন্ড' : 'Senior Mood & Wellbeing Trend'}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isBn
                        ? 'ভয়েস ইন্টারঅ্যাকশন থেকে এআই দ্বারা বিশ্লেষিত স্কোর (১–১০০)'
                        : 'Sentiment wellbeing score analyzed from daily voice conversations (1–100)'}
                    </p>
                  </div>
                </div>

                <div className="h-64 w-full">
                  {moodTrends && moodTrends.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={moodTrends} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                        <defs>
                          <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0d9488" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)'
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#0d9488"
                          strokeWidth={2.5}
                          fill="url(#moodGradient)"
                          activeDot={{ r: 6, fill: '#0d9488', stroke: '#ffffff', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                      <p className="text-slate-500 text-sm">
                        {isBn
                          ? 'এখনও কোনো ডাটা নেই। এআই ভয়েস ব্যবহার করলে এখানে চার্ট দেখাবে।'
                          : 'No mood data recorded yet. Trends appear automatically after voice conversations.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VOICE MESSAGES */}
          {activeTab === 'messages' && (
            <div className="h-[620px] max-w-3xl mx-auto">
              <VoiceMessenger
                role="family"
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
          )}

          {/* TAB 3: GPS LOCATION */}
          {activeTab === 'location' && (
            <div className="space-y-6">
              {locationError && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 text-sm">
                  {locationError}
                </div>
              )}

              <div className="clinical-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center border border-teal-200/70 dark:border-teal-800">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      {isBn ? 'অনুমোদিত পরিবার ট্র্যাকিং নিরাপত্তা' : 'Authorized Family Safety Location'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isBn
                        ? 'এই লাইভ জিপিএস লোকেশন শুধুমাত্র অনুমোদিত পরিবার অ্যাকাউন্টের জন্য দৃশ্যমান।'
                        : 'Live coordinates are restricted to signed-in family members.'}
                    </p>
                  </div>
                </div>

                {onRefreshLocation && (
                  <button
                    onClick={onRefreshLocation}
                    className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{isBn ? 'লোকেশন রিফ্রেশ' : 'Refresh Location'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 clinical-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-red-600" />
                      <span>{isBn ? 'লাইভ জিপিএস ম্যাপ' : 'Live GPS Map View'}</span>
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {isBn ? 'সঠিকতা: ±১২ মিটার' : 'Accuracy: ±12m'}
                    </span>
                  </div>

                  <div className="relative w-full h-80 sm:h-96 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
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
                        className="w-full h-full"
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
                        className="w-full h-full"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isBn ? 'ম্যাপের পিনটি সর্বশেষ রেকর্ডকৃত অবস্থান নির্দেশ করছে।' : 'Pin indicates the last reported GPS coordinate.'}
                    </p>
                    {locationRecord && (
                      <a
                        href={`https://www.google.com/maps?q=${locationRecord.latitude},${locationRecord.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{isBn ? 'গুগল ম্যাপসে খুলুন' : 'Open in Google Maps'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="clinical-card p-6 space-y-5">
                  <h4 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <Locate className="w-4 h-4 text-teal-600" />
                    <span>{isBn ? 'অবস্থানের বিবরণী' : 'Location Telemetry'}</span>
                  </h4>

                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        {isBn ? 'বর্তমান ঠিকানা' : 'Current Address'}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                        {isBn
                          ? (locationRecord?.addressBn || locationRecord?.address || 'ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)')
                          : (locationRecord?.address || 'Dhaka, Bangladesh (Home Area)')}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'স্থানাঙ্ক' : 'Coordinates'}</p>
                        <p className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {locationRecord ? `${locationRecord.latitude.toFixed(4)}°, ${locationRecord.longitude.toFixed(4)}°` : '23.8103°, 90.4125°'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'সর্বশেষ সিগন্যাল' : 'Last Signal'}</p>
                        <p className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                          {locationRecord ? new Date(locationRecord.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just Now'}
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 flex items-center gap-3">
                      <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-teal-700 dark:text-teal-300">
                          {isBn ? 'সেফ জোন স্ট্যাটাস' : 'Geofence Status'}
                        </p>
                        <p className="text-sm font-bold text-teal-950 dark:text-teal-100">
                          {isBn ? 'হোম সেফ জোনের ভিতরে আছেন' : 'Inside Home Safe Zone'}
                        </p>
                      </div>
                    </div>

                    {contacts.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          {isBn ? 'দ্রুত যোগাযোগ' : 'Quick Emergency Assist'}
                        </p>
                        {contacts.slice(0, 2).map(c => (
                          <a
                            key={c.id}
                            href={`tel:${c.phone}`}
                            className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
                          >
                            <span className="text-xs font-semibold text-slate-900 dark:text-white">{c.name}</span>
                            <span className="text-xs font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">{c.phone}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MEDICINES CONTROL */}
          {activeTab === 'medicines' && (
            <div className="clinical-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {isBn ? 'প্রেসক্রিপশন ও ওষুধ নিয়ন্ত্রণ' : 'Prescription & Medication Control'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isBn ? 'এখানে যোগ বা মুছে ফেলা ওষুধ সরাসরি সিনিয়র স্ক্রিনে আপডেট হবে।' : 'Changes sync immediately to the Senior Portal.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowAddMed(!showAddMed)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isBn ? 'নতুন ওষুধ যোগ করুন' : 'Add Medicine'}</span>
                </button>
              </div>

              {showAddMed && (
                <form onSubmit={handleCreateMed} className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">
                      {isBn ? 'নতুন ওষুধের তথ্য' : 'New Medication Details'}
                    </h4>
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      {isBn ? 'সিনিয়র ড্যাশবোর্ডে সরাসরি যুক্ত হবে' : 'Live Sync Enabled'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                      {isBn ? 'দ্রুত বাছাই করুন:' : 'Quick Presets:'}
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
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-600 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                        >
                          + {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {isBn ? 'ওষুধের নাম *' : 'Medicine Name *'}
                      </label>
                      <input
                        type="text"
                        placeholder={isBn ? 'যেমন: নাপা ৫০০ মিগ্রা (Napa 500mg)' : 'e.g. Paracetamol 500mg'}
                        value={medName}
                        onChange={e => setMedName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {isBn ? 'পরিমাণ (Dosage)' : 'Dosage'}
                      </label>
                      <input
                        type="text"
                        placeholder={isBn ? 'যেমন: ১টি ট্যাবলেট' : 'e.g. 1 tablet'}
                        value={medDosage}
                        onChange={e => setMedDosage(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      {isBn ? 'ওষুধ খাওয়ার সময়কাল:' : 'Time Slot:'}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { id: 'Morning', labelBn: 'সকাল', labelEn: 'Morning', defaultTime: '08:00 AM' },
                        { id: 'Afternoon', labelBn: 'দুপুর', labelEn: 'Afternoon', defaultTime: '01:30 PM' },
                        { id: 'Evening', labelBn: 'সন্ধ্যা', labelEn: 'Evening', defaultTime: '06:30 PM' },
                        { id: 'Night', labelBn: 'রাত', labelEn: 'Night', defaultTime: '10:00 PM' }
                      ].map(slot => {
                        const isSelected = medTimeSlot === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => {
                              setMedTimeSlot(slot.id as any);
                              setMedTime(slot.defaultTime);
                            }}
                            className={`p-3 rounded-xl text-xs font-semibold flex flex-col items-center gap-0.5 transition-colors cursor-pointer border ${
                              isSelected
                                ? 'bg-teal-700 text-white border-teal-700'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                            }`}
                          >
                            <span>{isBn ? slot.labelBn : slot.labelEn}</span>
                            <span className={`font-mono tabular-nums ${isSelected ? 'text-teal-100' : 'text-slate-400'}`}>
                              {slot.defaultTime}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {isBn ? 'সুনির্দিষ্ট সময়' : 'Scheduled Time'}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 08:00 AM"
                        value={medTime}
                        onChange={e => setMedTime(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {isBn ? 'সেবনের নির্দেশনা' : 'Instructions'}
                      </label>
                      <input
                        type="text"
                        placeholder={isBn ? 'যেমন: খাবারের পর পানির সাথে' : 'e.g. Take after meal with water'}
                        value={medInstructions}
                        onChange={e => setMedInstructions(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddMed(false)}
                      className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-semibold text-sm cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                    >
                      <Pill className="w-4 h-4" />
                      <span>{isBn ? 'সংরক্ষণ করুন' : 'Save Medicine'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {medicines.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    {isBn ? 'কোনো ওষুধ যোগ করা হয়নি। উপরে "নতুন ওষুধ যোগ করুন" চাপুন।' : 'No medications listed. Click "Add Medicine" to create a schedule.'}
                  </div>
                ) : (
                  medicines.map(med => (
                    <div key={med.id} className="p-4 sm:p-5 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <div>
                        <div className="flex items-baseline gap-2.5 flex-wrap">
                          <h5 className="font-bold text-slate-900 dark:text-white text-base">{med.name}</h5>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">· {med.dosage}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                          {med.timeSlot} · {med.time} {med.instructions ? `· ${med.instructions}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`text-xs font-semibold flex items-center gap-1.5 ${med.taken ? 'text-teal-700 dark:text-teal-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          {med.taken ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          <span>{med.taken ? (isBn ? 'খাওয়া হয়েছে' : 'Taken') : (isBn ? 'বাকি' : 'Pending')}</span>
                        </span>
                        <button
                          onClick={() => onDeleteMedicine(med.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 text-red-700 dark:text-red-400 transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isBn ? 'মুছুন' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: CONTACTS */}
          {activeTab === 'contacts' && (
            <div className="clinical-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {isBn ? 'জরুরি ও পারিবারিক কন্টাক্ট' : 'Emergency & Family Contacts'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isBn ? 'যেকোনো সময় নতুন নম্বর যোগ বা ডিলিট করুন।' : 'Manage trusted contacts available on the Senior Portal.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowAddContact(!showAddContact)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isBn ? 'নতুন কন্টাক্ট' : 'Add Contact'}</span>
                </button>
              </div>

              {showAddContact && (
                <form onSubmit={handleCreateContact} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {isBn ? 'নতুন কন্টাক্ট তথ্য' : 'Contact Details'}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Full Name (e.g. Tanvir Hasan)"
                      value={contactName}
                      onChange={e => setContactName(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Relationship (e.g. Son, Doctor)"
                      value={contactRel}
                      onChange={e => setContactRel(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Phone Number (+880...)"
                      value={contactPhone}
                      onChange={e => setContactPhone(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono"
                      required
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isEmergencyContact}
                      onChange={e => setIsEmergencyContact(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded"
                    />
                    <span>{isBn ? 'জরুরি SOS কন্টাক্ট হিসেবে নির্ধারণ করুন' : 'Designate as Emergency SOS Contact'}</span>
                  </label>
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowAddContact(false)}
                      className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-semibold text-sm cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
                    >
                      {isBn ? 'সংরক্ষণ করুন' : 'Save Contact'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {contacts.map(c => (
                  <div key={c.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-4 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-11 h-11 rounded-xl ${c.avatarBg || 'bg-indigo-600'} text-white flex items-center justify-center font-bold text-base shrink-0`}>
                        {c.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h5 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">{c.name}</h5>
                          {c.isEmergency && (
                            <span className="text-xs font-bold text-red-600 dark:text-red-400">· SOS</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {c.relationship} · {c.phone}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onDeleteContact(c.id)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isBn ? 'মুছুন' : 'Delete'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: REMINDERS */}
          {activeTab === 'reminders' && (
            <div className="clinical-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {isBn ? 'রিমাইন্ডার নিয়ন্ত্রণ' : 'Reminders Control'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isBn ? 'সিনিয়রদের দৈনন্দিন কাজের রিমাইন্ডার তৈরি বা মুছুন।' : 'Create or manage daily wellness reminders.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowAddRem(!showAddRem)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isBn ? 'নতুন রিমাইন্ডার' : 'Add Reminder'}</span>
                </button>
              </div>

              {showAddRem && (
                <form onSubmit={handleCreateReminder} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {isBn ? 'রিমাইন্ডার বিবরণ' : 'Reminder Details'}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="English Title (e.g. Drink Water)"
                      value={remTitle}
                      onChange={e => setRemTitle(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Bangla Title (e.g. পানি পান করুন)"
                      value={remTitleBn}
                      onChange={e => setRemTitleBn(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Time (e.g. 10:30 AM)"
                      value={remTime}
                      onChange={e => setRemTime(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-mono"
                    />
                    <select
                      value={remType}
                      onChange={e => setRemType(e.target.value as any)}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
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
                      className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-semibold text-sm cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
                    >
                      {isBn ? 'সংরক্ষণ করুন' : 'Save Reminder'}
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {reminders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    {isBn ? 'কোনো রিমাইন্ডার নেই।' : 'No reminders configured yet.'}
                  </div>
                ) : (
                  reminders.map(rem => (
                    <div key={rem.id} className="p-4 sm:p-5 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
                      <div>
                        <h5 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                          {rem.title} {rem.titleBn && rem.titleBn !== rem.title ? `(${rem.titleBn})` : ''}
                        </h5>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          {rem.time} · {rem.type}
                        </p>
                      </div>
                      <button
                        onClick={() => onDeleteReminder(rem.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isBn ? 'মুছুন' : 'Delete'}</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 7: ALERTS & SOS HISTORY */}
          {activeTab === 'alerts' && (
            <div className="clinical-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {isBn ? 'জরুরি অবস্থা ও SOS অ্যালার্ট লগ' : 'Emergency & SOS Alert History'}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isBn ? 'বয়োজ্যেষ্ঠের প্রেরিত জরুরি অ্যালার্ট এবং লাইভ সাইরেন রেকর্ড।' : 'Chronological record of SOS triggers and acknowledgments.'}
                  </p>
                </div>

                <button
                  onClick={handleTestSOS}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>{isBn ? 'টেস্ট SOS সাইরেন' : 'Test SOS Siren'}</span>
                </button>
              </div>

              <div className="space-y-3">
                {emergencyLogs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-teal-600" />
                    <p className="text-base font-bold text-slate-900 dark:text-white">
                      {isBn ? 'কোনো সক্রিয় জরুরি অ্যালার্ট নেই।' : 'No emergency alerts recorded.'}
                    </p>
                    <p className="text-sm mt-1">
                      {isBn ? 'সবকিছু সম্পূর্ণ নিরাপদ রয়েছে।' : 'All safety indicators are nominal.'}
                    </p>
                  </div>
                ) : (
                  emergencyLogs.map(log => {
                    const isActive = log.status === 'ACTIVE EMERGENCY' || (currentActiveAlert && currentActiveAlert.id === log.id);
                    return (
                      <div
                        key={log.id}
                        className={`p-4 sm:p-5 rounded-xl flex flex-wrap items-center justify-between gap-4 border ${
                          isActive
                            ? 'bg-red-600 text-white border-red-700'
                            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isActive ? 'bg-white text-red-600' : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'}`}>
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                          <div>
                            <h5 className={`font-bold text-sm sm:text-base ${isActive ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                              {log.trigger}
                            </h5>
                            <p className={`text-xs font-mono tabular-nums ${isActive ? 'text-red-100' : 'text-slate-500 dark:text-slate-400'}`}>
                              {new Date(log.timestamp).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`text-xs font-bold ${isActive ? 'text-white' : 'text-teal-700 dark:text-teal-400'}`}>
                            {log.status}
                          </span>
                          {isActive && (
                            <button
                              onClick={handleAcknowledge}
                              className="px-3.5 py-1.5 rounded-lg bg-white text-red-700 font-bold text-xs hover:bg-slate-100 cursor-pointer"
                            >
                              {isBn ? 'বন্ধ করুন' : 'Clear Alert'}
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
      </div>
    </div>
  );
};
