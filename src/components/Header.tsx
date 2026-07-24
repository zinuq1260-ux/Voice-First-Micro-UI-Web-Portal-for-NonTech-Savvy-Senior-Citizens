import React, { useState, useRef, useEffect } from 'react';
import { Heart, Shield, Users, Mic, Settings, Globe, Sparkles, LogIn, LogOut, Menu, X, ChevronRight, User as UserIcon, Sliders, Type, Volume2, UserCheck, Clock } from 'lucide-react';
import { Language, User, UserRole, VoiceGender } from '../types';

interface HeaderProps {
  role: UserRole;
  setRole: (role: UserRole) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  setTextSize: (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => void;
  voiceVolume: number;
  highContrast: boolean;
  setHighContrast: (hc: boolean) => void;
  voiceGender: VoiceGender;
  setVoiceGender: (gender: VoiceGender) => void;
  user: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenSOS: () => void;
  onOpenVoice: () => void;
  onOpenMemory: () => void;
  onOpenSettings: () => void;
  hasActiveEmergency?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  role,
  setRole,
  language,
  setLanguage,
  textSize,
  setTextSize,
  voiceVolume,
  highContrast,
  setHighContrast,
  voiceGender,
  setVoiceGender,
  user,
  onOpenAuth,
  onLogout,
  onOpenSOS,
  onOpenVoice,
  onOpenMemory,
  onOpenSettings,
  hasActiveEmergency
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Battery and Live Clock State
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    // Clock interval
    const clockTimer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // Battery Status API
    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        const updateBattery = () => {
          setBatteryLevel(Math.round(battery.level * 100));
          setIsCharging(battery.charging);
        };
        updateBattery();

        battery.addEventListener('levelchange', updateBattery);
        battery.addEventListener('chargingchange', updateBattery);
      }).catch(() => {});
    }

    return () => clearInterval(clockTimer);
  }, []);

  const toBanglaDigits = (str: string) => {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return str.replace(/[0-9]/g, (w) => bnDigits[parseInt(w, 10)]);
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
    const timeStr = `${displayHours}:${displayMinutes} ${ampm}`;
    return language === 'bn' ? toBanglaDigits(timeStr) : timeStr;
  };

  const formatBattery = (level: number) => {
    const str = `${level}%`;
    return language === 'bn' ? toBanglaDigits(str) : str;
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className={`sticky top-0 z-40 border-b shadow-md transition-colors ${
      highContrast 
        ? 'bg-black text-yellow-300 border-yellow-500' 
        : 'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-800 border-slate-200 dark:border-slate-800'
    }`}>
      <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        
        {/* LEFT SIDE: Menu Button & Compact Logo */}
        <div className="flex items-center gap-2 shrink-0">
          
          {/* MAIN MENU BAR DROPDOWN BUTTON (LEFT SIDE) */}
          <div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(!isMenuOpen);
              }}
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs sm:text-sm shadow-md flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer border border-teal-400"
              title={language === 'bn' ? 'মেনু বার অপশন' : 'Menu Bar Options'}
            >
              {isMenuOpen ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              <span className="text-xs sm:text-sm font-bold">{language === 'bn' ? 'মেনু' : 'Menu'}</span>
            </button>

            {/* Menu Bar Fixed Overlay Drawer - High z-index & backdrop */}
            {isMenuOpen && (
              <>
                {/* Backdrop overlay */}
                <div 
                  className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50"
                  onClick={() => setIsMenuOpen(false)}
                />

                {/* Floating Drawer Card */}
                <div className="fixed top-14 left-2 sm:left-4 z-50 w-[calc(100vw-1rem)] sm:w-96 max-w-sm bg-white dark:bg-slate-900 border-2 border-teal-500/40 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 max-h-[85vh] flex flex-col">
                  
                  {/* Menu Header / Account Info */}
                  <div className="p-4 bg-gradient-to-r from-teal-700 to-emerald-700 text-white flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-white text-teal-800 flex items-center justify-center font-black text-lg shadow">
                        {user ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-6 h-6 text-teal-700" />}
                      </div>
                      <div>
                        <h4 className="text-sm font-black line-clamp-1">
                          {user ? user.name : (language === 'bn' ? 'মেহমান ব্যবহারকারী' : 'Guest Senior')}
                        </h4>
                        <p className="text-[11px] text-teal-100 font-medium">
                          {user ? user.email : (language === 'bn' ? 'স্বাস্থ্য সহায়িকা নেভিগেশন' : 'Elder Care Navigation')}
                        </p>
                      </div>
                    </div>
                    
                    {/* Logout or Login Button inside Menu Bar Header */}
                    {user ? (
                      <button
                        onClick={() => {
                          setIsMenuOpen(false);
                          onLogout();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-red-500/90 hover:bg-red-600 text-white text-xs font-black shadow flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
                        title={language === 'bn' ? 'লগআউট করুন' : 'Log Out'}
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{language === 'bn' ? 'লগআউট' : 'Logout'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setIsMenuOpen(false);
                          onOpenAuth();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white text-teal-900 hover:bg-amber-300 text-xs font-black shadow flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4 text-teal-700" />
                        <span>{language === 'bn' ? 'লগইন' : 'Login'}</span>
                      </button>
                    )}
                  </div>

                  {/* Scrollable Menu Options Group */}
                  <div className="p-3 space-y-2 text-slate-800 dark:text-slate-100 overflow-y-auto">
                    
                    {/* Option 1: Family Portal / Senior Dashboard Switcher */}
                    <div className="p-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1">
                      <p className="text-[11px] font-black uppercase text-slate-500 px-2 pt-1">
                        {language === 'bn' ? 'ড্যাশবোর্ড মোড (Switch Mode)' : 'Dashboard Mode'}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/60 dark:bg-slate-900 rounded-xl">
                        <button
                          onClick={() => {
                            setRole('senior');
                            setIsMenuOpen(false);
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            role === 'senior'
                              ? 'bg-teal-600 text-white shadow font-black'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                          }`}
                        >
                          <span>👴</span>
                          <span>{language === 'bn' ? 'সিনিয়র ড্যাশবোর্ড' : 'Senior View'}</span>
                        </button>
                        
                        <button
                          onClick={() => {
                            setRole('family');
                            setIsMenuOpen(false);
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            role === 'family'
                              ? 'bg-blue-600 text-white shadow font-black'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                          }`}
                        >
                          <Users className="w-4 h-4" />
                          <span>{language === 'bn' ? 'পরিবার পোর্টাল' : 'Family Portal'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Option 2: Settings & Voice Controls */}
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full p-3 rounded-2xl bg-teal-50/80 hover:bg-teal-100/80 dark:bg-teal-950/40 dark:hover:bg-teal-900/40 border border-teal-200 dark:border-teal-800 flex items-center justify-between transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-teal-600 text-white group-hover:scale-105 transition-transform">
                          <Settings className="w-5 h-5 animate-spin-slow" />
                        </div>
                        <div>
                          <h5 className="text-sm font-black text-slate-900 dark:text-white">
                            {language === 'bn' ? 'সেটিংস ও ভয়েস কন্ট্রোল' : 'Settings & Voice Assistance'}
                          </h5>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {language === 'bn' ? 'ভলিউম বুস্ট (150%-200%), ফন্ট ও সাউন্ড' : 'Voice volume boost, font size & speed'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-teal-600" />
                    </button>

                    {/* Option 3: AI Memory */}
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenMemory();
                      }}
                      className="w-full p-3 rounded-2xl bg-amber-50/80 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-900/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-amber-500 text-white group-hover:scale-105 transition-transform">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                          <h5 className="text-sm font-black text-slate-900 dark:text-white">
                            {language === 'bn' ? 'এআই মেমোরি ও স্মারক' : 'AI Companion Memory'}
                          </h5>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {language === 'bn' ? 'স্মৃতি ও পছন্দসমূহ পর্যবেক্ষণ' : 'Saved notes, preferences & health context'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-amber-600" />
                    </button>

                    {/* Option 4: Quick Language & Font Controls */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                      
                      {/* Language Switch */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <Globe className="w-4 h-4 text-teal-600" />
                          <span>{language === 'bn' ? 'অ্যাপের ভাষা' : 'App Language'}</span>
                        </div>
                        <button
                          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
                          className="px-3 py-1 rounded-xl bg-teal-600 text-white text-xs font-bold shadow hover:bg-teal-700 cursor-pointer"
                        >
                          {language === 'en' ? 'বাংলা করুন' : 'English'}
                        </button>
                      </div>

                      {/* Voice Gender Switch (Girl vs Boy voice) */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <UserCheck className="w-4 h-4 text-purple-600" />
                          <span>{language === 'bn' ? 'ভয়েস কন্ঠ' : 'Voice Persona'}</span>
                        </div>
                        <div className="flex bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded-lg text-xs font-bold">
                          <button
                            onClick={() => setVoiceGender('female')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                              voiceGender === 'female'
                                ? 'bg-purple-600 text-white font-black shadow'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            👧 {language === 'bn' ? 'মেয়ে' : 'Female'}
                          </button>
                          <button
                            onClick={() => setVoiceGender('male')}
                            className={`px-2.5 py-1 rounded transition-colors ${
                              voiceGender === 'male'
                                ? 'bg-purple-600 text-white font-black shadow'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            👦 {language === 'bn' ? 'ছেলে' : 'Male'}
                          </button>
                        </div>
                      </div>

                      {/* Fast Font Size Picker */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Type className="w-4 h-4 text-blue-600" />
                          <span>{language === 'bn' ? 'টেক্সট সাইজ' : 'Font Scale'}</span>
                        </div>
                        <div className="flex bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded-lg text-xs font-bold">
                          {[
                            { key: 'low', label: 'A-' },
                            { key: 'normal', label: 'A' },
                            { key: 'large', label: 'A+' },
                            { key: 'ultra', label: 'A++' }
                          ].map((item) => (
                            <button
                              key={item.key}
                              onClick={() => setTextSize(item.key as any)}
                              className={`px-2 py-0.5 rounded ${
                                textSize === item.key
                                  ? 'bg-teal-600 text-white font-black shadow'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                    </div>

                  </div>

                  {/* Footer status inside Menu Bar */}
                  <div className="p-3 bg-slate-100 dark:bg-slate-950 text-center text-[11px] text-slate-500 font-medium border-t border-slate-200 dark:border-slate-800 shrink-0">
                    CareVoice AI • {language === 'bn' ? 'ডিজাইন করা হয়েছে জ্যেষ্ঠ নাগরিকদের সুরক্ষায়' : 'Designed for Senior Accessibility'}
                  </div>

                </div>
              </>
            )}
          </div>

          {/* Compact Heart App Icon (No long text to avoid overflow) */}
          <div 
            onClick={() => setRole('senior')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-sm cursor-pointer hover:scale-105 transition-transform shrink-0"
            title={language === 'bn' ? 'হোম ড্যাশবোর্ড' : 'Home Dashboard'}
          >
            <Heart className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white animate-pulse" />
          </div>

        </div>

        {/* MIDDLE: Live Clock Indicator */}
        <div 
          className="flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-teal-50 dark:bg-slate-800/90 text-teal-900 dark:text-teal-100 border border-teal-200/80 dark:border-slate-700/80 shadow-xs shrink-0 select-none"
          title={language === 'bn' ? 'বর্তমান সময়' : 'Current Time'}
        >
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <span className="font-mono font-black text-xs sm:text-sm text-teal-900 dark:text-teal-200 tracking-tight">
            {formatTime(currentTime)}
          </span>
        </div>

        {/* RIGHT SIDE: SOS Emergency Button */}
        <div className="flex items-center shrink-0">
          <button
            onClick={onOpenSOS}
            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-black text-xs sm:text-sm shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer border shrink-0 ${
              hasActiveEmergency 
                ? 'animate-pulse ring-4 ring-red-500/50 shadow-red-500 border-red-500' 
                : 'shadow-red-600/30 border-red-400'
            }`}
            title={language === 'bn' ? 'জরুরি সাহায্য (SOS)' : 'Emergency Help (SOS)'}
          >
            <Shield className="w-4 h-4 animate-bounce shrink-0 text-yellow-300" />
            <span className="tracking-wide font-black">
              {language === 'bn' ? '🚨 SOS' : '🚨 SOS HELP'}
            </span>
          </button>
        </div>

      </div>
    </header>
  );
};

