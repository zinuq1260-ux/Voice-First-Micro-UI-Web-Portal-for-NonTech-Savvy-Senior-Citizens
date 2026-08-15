import React, { useState, useRef, useEffect } from 'react';
import { Heart, Shield, Users, Mic, Settings, Globe, Sparkles, LogIn, LogOut, Menu, X, ChevronRight, User as UserIcon, Sliders, Type, Volume2, UserCheck, Clock, Droplets, Camera } from 'lucide-react';
import { Language, User, UserRole, VoiceGender, UserProfile } from '../../types';
import { userStorage } from '../../services/api';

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
  onOpenProfile: () => void;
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
  onOpenProfile,
  hasActiveEmergency
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    return userStorage.getItem<UserProfile>(user ? user.id : null, 'user_profile_data', null);
  });

  useEffect(() => {
    const syncProfile = () => {
      const saved = userStorage.getItem<UserProfile>(user ? user.id : null, 'user_profile_data', null);
      setUserProfile(saved);
    };
    syncProfile();

    window.addEventListener('user_profile_updated', syncProfile);
    return () => window.removeEventListener('user_profile_updated', syncProfile);
  }, [user]);

  const isSenior = role === 'senior';
  const themeBg = isSenior ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-500' : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-500';
  const themeText = isSenior ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400';
  const themePillBg = isSenior ? 'bg-emerald-50 dark:bg-slate-800/90 border-emerald-200/80 dark:border-slate-700/80' : 'bg-indigo-50 dark:bg-slate-800/90 border-indigo-200/80 dark:border-slate-700/80';
  const themePillText = isSenior ? 'text-emerald-950 dark:text-emerald-200' : 'text-indigo-950 dark:text-indigo-200';
  const themeIconColor = isSenior ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400';
  const themeLogoBg = isSenior ? 'from-emerald-600 to-teal-500' : 'from-indigo-600 to-blue-500';
  const themeAvatarBg = isSenior ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900' : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900';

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
              className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-white font-black text-xs sm:text-sm shadow-md flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer border ${themeBg}`}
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
                <div className="fixed top-14 left-2 sm:left-4 z-50 w-[calc(100vw-1rem)] sm:w-96 max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 max-h-[85vh] flex flex-col">
                  
                  {/* Menu Header / Account Info */}
                  <div 
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenProfile();
                    }}
                    className="p-4 bg-gradient-to-r from-emerald-900 via-teal-950 to-slate-900 text-white border-b border-slate-800 flex items-center justify-between shrink-0 cursor-pointer hover:bg-slate-900 transition-colors group"
                    title={language === 'bn' ? 'প্রোফাইল দেখুন ও পরিবর্তন করুন' : 'View & Edit Profile'}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full ring-2 ring-emerald-400/80 overflow-hidden bg-emerald-950 flex items-center justify-center shrink-0 shadow-md">
                        {userProfile?.avatarUrl ? (
                          <img src={userProfile.avatarUrl} alt="User Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-black text-base text-emerald-200">
                            {(userProfile?.name || user?.name || 'U').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-white line-clamp-1 group-hover:text-emerald-300 transition-colors">
                          {userProfile?.name || user?.name || (language === 'bn' ? 'আমার মেডিকেল প্রোফাইল' : 'My Medical Profile')}
                        </h4>
                        <p className="text-[11px] text-emerald-300 font-bold flex items-center gap-1.5">
                          <span className="px-1.5 py-0.2 rounded bg-red-600/80 text-white font-extrabold text-[10px]">
                            {userProfile?.bloodGroup || 'O+'}
                          </span>
                          <span>•</span>
                          <span className="underline hover:text-white transition-colors">
                            {language === 'bn' ? 'প্রোফাইল সম্পাদন' : 'Edit Profile'}
                          </span>
                        </p>
                      </div>
                    </div>
                    
                    {/* Logout or Login Button inside Menu Bar Header */}
                    {user ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMenuOpen(false);
                          onLogout();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-black shadow-xs flex items-center gap-1 transition-transform active:scale-95 cursor-pointer border border-red-400/30"
                        title={language === 'bn' ? 'লগআউট করুন' : 'Log Out'}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'লগআউট' : 'Logout'}</span>
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMenuOpen(false);
                          onOpenAuth();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow flex items-center gap-1 transition-transform active:scale-95 cursor-pointer border border-emerald-400/40"
                      >
                        <LogIn className="w-3.5 h-3.5 text-teal-100" />
                        <span>{language === 'bn' ? 'লগইন' : 'Login'}</span>
                      </button>
                    )}
                  </div>

                  {/* Scrollable Menu Options Group */}
                  <div className="p-4 space-y-3.5 text-slate-800 dark:text-slate-100 overflow-y-auto custom-scrollbar">
                    
                    {/* Option 1: Family Portal / Senior Dashboard Switcher */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 space-y-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                        {language === 'bn' ? 'ড্যাশবোর্ড মোড' : 'Dashboard Mode'}
                      </p>
                      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/40 dark:border-slate-800/40">
                        <button
                          onClick={() => {
                            setRole('senior');
                            setIsMenuOpen(false);
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            role === 'senior'
                              ? 'bg-teal-600 text-white shadow-sm font-black border border-teal-500'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          <span>👵</span>
                          <span>{language === 'bn' ? 'সিনিয়র ভিউ' : 'Senior View'}</span>
                        </button>
                        
                        <button
                          onClick={() => {
                            setRole('family');
                            setIsMenuOpen(false);
                          }}
                          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            role === 'family'
                              ? 'bg-blue-600 text-white shadow-sm font-black border border-blue-500'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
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
                      className="w-full p-3 rounded-2xl bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl border group-hover:scale-105 transition-transform ${
                          isSenior 
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-100/50 dark:border-emerald-900/50' 
                            : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-100/50 dark:border-indigo-900/50'
                        }`}>
                          <Settings className={`w-5 h-5 animate-spin-slow ${themeIconColor}`} />
                        </div>
                        <div>
                          <h5 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {language === 'bn' ? 'সেটিংস ও ভয়েস কন্ট্রোল' : 'Settings & Voice Assistance'}
                          </h5>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {language === 'bn' ? 'ভলিউম বুস্ট (150%-200%), ফন্ট ও সাউন্ড' : 'Voice volume boost, font size & speed'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                    </button>

                    {/* Option 3: AI Memory */}
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenMemory();
                      }}
                      className="w-full p-3 rounded-2xl bg-white hover:bg-slate-50 dark:bg-slate-900/50 dark:hover:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between transition-colors cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100/50 dark:border-amber-900/50 group-hover:scale-105 transition-transform">
                          <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-400" />
                        </div>
                        <div>
                          <h5 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {language === 'bn' ? 'এআই মেমোরি ও স্মারক' : 'AI Companion Memory'}
                          </h5>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {language === 'bn' ? 'স্মৃতি ও পছন্দসমূহ পর্যবেক্ষণ' : 'Saved notes, preferences & health context'}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                    </button>

                    {/* Option 4: Quick Language & Font Controls */}
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 space-y-3.5">
                      
                      {/* Language Switch */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                          <Globe className={`w-4 h-4 ${themeIconColor}`} />
                          <span>{language === 'bn' ? 'অ্যাপের ভাষা' : 'App Language'}</span>
                        </div>
                        <button
                          onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
                          className={`px-3 py-1 rounded-lg text-white text-xs font-extrabold shadow-sm cursor-pointer transition-colors border whitespace-nowrap ${themeBg}`}
                        >
                          {language === 'en' ? 'বাংলা করুন' : 'English'}
                        </button>
                      </div>

                      {/* Voice Gender Switch (Girl vs Boy voice) */}
                      <div className="flex items-center justify-between pt-3.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                          <UserCheck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <span>{language === 'bn' ? 'ভয়েস কন্ঠ' : 'Voice Persona'}</span>
                        </div>
                        <div className="flex bg-slate-200/80 dark:bg-slate-950 p-0.5 rounded-lg text-xs font-bold border border-slate-200/30 dark:border-slate-800/30">
                          <button
                            onClick={() => setVoiceGender('female')}
                            className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                              voiceGender === 'female'
                                ? 'bg-purple-600 text-white font-black shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            👧 {language === 'bn' ? 'মেয়ে' : 'Female'}
                          </button>
                          <button
                            onClick={() => setVoiceGender('male')}
                            className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                              voiceGender === 'male'
                                ? 'bg-purple-600 text-white font-black shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            👦 {language === 'bn' ? 'ছেলে' : 'Male'}
                          </button>
                        </div>
                      </div>

                      {/* Fast Font Size Picker */}
                      <div className="flex items-center justify-between pt-3.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                          <Type className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          <span>{language === 'bn' ? 'টেক্সট সাইজ' : 'Font Scale'}</span>
                        </div>
                        <div className="flex bg-slate-200/80 dark:bg-slate-950 p-0.5 rounded-lg text-xs font-bold border border-slate-200/30 dark:border-slate-800/30">
                          {[
                            { key: 'low', label: 'A-' },
                            { key: 'normal', label: 'A' },
                            { key: 'large', label: 'A+' },
                            { key: 'ultra', label: 'A++' }
                          ].map((item) => (
                            <button
                              key={item.key}
                              onClick={() => setTextSize(item.key as any)}
                              className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap ${
                                textSize === item.key
                                  ? `${isSenior ? 'bg-emerald-600 border-emerald-500' : 'bg-indigo-600 border-indigo-500'} text-white font-black shadow-xs`
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 text-center text-[11px] text-slate-500 font-bold border-t border-slate-100 dark:border-slate-800 shrink-0">
                    CareVoice AI • {language === 'bn' ? 'ডিজাইন করা হয়েছে জ্যেষ্ঠ নাগরিকদের সুরক্ষায়' : 'Designed for Senior Accessibility'}
                  </div>

                </div>
              </>
            )}
          </div>

          {/* User Profile Avatar Ring Button (No "Profile" text, picture only) */}
          <button
            onClick={onOpenProfile}
            className="w-10 h-10 sm:w-10 sm:h-10 rounded-full ring-2 ring-emerald-500 hover:ring-emerald-400 p-0.5 overflow-hidden transition-transform active:scale-95 shadow-md flex items-center justify-center bg-teal-800 shrink-0 cursor-pointer"
            title={language === 'bn' ? 'আমার মেডিকেল প্রোফাইল' : 'My Medical Profile'}
          >
            {userProfile?.avatarUrl ? (
              <img src={userProfile.avatarUrl} alt="User Avatar" className="w-full h-full rounded-full object-cover" />
            ) : user?.name || userProfile?.name ? (
              <div className="w-full h-full rounded-full bg-gradient-to-tr from-emerald-600 to-teal-600 text-white font-black flex items-center justify-center text-xs sm:text-sm">
                {(userProfile?.name || user?.name || 'U').charAt(0).toUpperCase()}
              </div>
            ) : (
              <UserIcon className="w-5 h-5 text-white" />
            )}
          </button>

        </div>

        {/* MIDDLE: Live Clock Indicator */}
        <div 
          className={`flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border shadow-xs shrink-0 select-none ${themePillBg} ${themePillText}`}
          title={language === 'bn' ? 'বর্তমান সময়' : 'Current Time'}
        >
          <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${themeIconColor}`} />
          <span className={`font-mono font-black text-xs sm:text-sm tracking-tight ${isSenior ? 'text-emerald-950 dark:text-emerald-200' : 'text-indigo-950 dark:text-indigo-200'}`}>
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

